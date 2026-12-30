import math
import strawberry
from typing import Optional, List
from datetime import timedelta
from django.db.models import Q, Count
from django.utils import timezone
from .models import Client
from core.auth_graphql import require_auth

@strawberry.type
class ClientType:
    id: int
    full_name: str
    ci: Optional[str]
    phone_primary: str
    phone_reference: Optional[str]
    address: Optional[str]
    email: Optional[str]
    is_vip: bool
    notes: Optional[str]
    created_at: str
    repairs_count: int = 0
    is_recurrent: bool = False

    @classmethod
    def from_model(cls, c: Client) -> "ClientType":
        annotated = getattr(c, 'annotated_repairs_count', None)
        rep_count = int(annotated) if annotated is not None else (c.repairs.count() if hasattr(c, 'repairs') else 0)
        return cls(
            id=c.id,
            full_name=c.full_name,
            ci=c.ci,
            phone_primary=c.phone_primary,
            phone_reference=c.phone_reference,
            address=getattr(c, 'address', None),
            email=c.email,
            is_vip=c.is_vip,
            notes=c.notes,
            created_at=c.created_at.isoformat() if c.created_at else "",
            repairs_count=rep_count,
            is_recurrent=(rep_count >= 2)
        )

@strawberry.input
class ClientInput:
    full_name: str
    phone_primary: str
    ci: Optional[str] = None
    phone_reference: Optional[str] = None
    address: Optional[str] = None
    email: Optional[str] = None
    is_vip: bool = False
    notes: Optional[str] = None

@strawberry.type
class PaginatedClientsType:
    items: List[ClientType]
    total_count: int
    page: int
    page_size: int
    total_pages: int
    counts_all: int
    counts_recurrent: int
    counts_vip: int
    counts_recent: int


def _apply_client_search(qs, search: Optional[str]):
    if search and search.strip():
        tokens = [t.strip() for t in search.strip().split() if t.strip()]
        for tok in tokens:
            qs = qs.filter(
                Q(full_name__icontains=tok) |
                Q(phone_primary__icontains=tok) |
                Q(phone_reference__icontains=tok) |
                Q(ci__icontains=tok)
            )
    return qs


@strawberry.type
class ClientQuery:
    @strawberry.field
    def clients(self, info: strawberry.Info, search: Optional[str] = None) -> List[ClientType]:
        require_auth(info)
        qs = Client.objects.annotate(annotated_repairs_count=Count('repairs')).order_by("-created_at")
        qs = _apply_client_search(qs, search)
        return [ClientType.from_model(c) for c in qs]

    @strawberry.field
    def clients_paginated(
        self,
        info: strawberry.Info,
        search: Optional[str] = None,
        segment: Optional[str] = "ALL",
        page: int = 1,
        page_size: int = 12,
    ) -> PaginatedClientsType:
        """Directorio paginado por secciones (ALL, RECURRENT, VIP, RECENT) con búsqueda multi-palabra."""
        require_auth(info)
        safe_page_size = max(6, min(int(page_size or 12), 100))
        safe_page = max(1, int(page or 1))
        recent_cutoff = timezone.now() - timedelta(days=30)

        base_qs = Client.objects.annotate(annotated_repairs_count=Count('repairs')).order_by("-created_at")
        base_qs = _apply_client_search(base_qs, search)

        counts_all = base_qs.count()
        counts_recurrent = base_qs.filter(annotated_repairs_count__gte=2).count()
        counts_vip = base_qs.filter(is_vip=True).count()
        counts_recent = base_qs.filter(created_at__gte=recent_cutoff).count()

        norm_seg = (segment or "ALL").strip().upper()
        if norm_seg == "RECURRENT":
            filtered_qs = base_qs.filter(annotated_repairs_count__gte=2)
        elif norm_seg == "VIP":
            filtered_qs = base_qs.filter(is_vip=True)
        elif norm_seg == "RECENT":
            filtered_qs = base_qs.filter(created_at__gte=recent_cutoff)
        else:
            filtered_qs = base_qs

        total_count = filtered_qs.count()
        total_pages = max(1, math.ceil(total_count / safe_page_size))
        if safe_page > total_pages:
            safe_page = total_pages

        offset = (safe_page - 1) * safe_page_size
        page_items = list(filtered_qs[offset: offset + safe_page_size])

        return PaginatedClientsType(
            items=[ClientType.from_model(c) for c in page_items],
            total_count=total_count,
            page=safe_page,
            page_size=safe_page_size,
            total_pages=total_pages,
            counts_all=counts_all,
            counts_recurrent=counts_recurrent,
            counts_vip=counts_vip,
            counts_recent=counts_recent,
        )

    @strawberry.field
    def client(self, info: strawberry.Info, id: int) -> Optional[ClientType]:
        require_auth(info)
        c = Client.objects.prefetch_related('repairs').filter(id=id).first()
        return ClientType.from_model(c) if c else None

@strawberry.type
class ClientMutation:
    @strawberry.mutation
    def create_client(self, info: strawberry.Info, input: ClientInput) -> ClientType:
        require_auth(info)
        clean_name = input.full_name.strip()
        clean_phone = input.phone_primary.strip()
        clean_ci = input.ci.strip() if input.ci and input.ci.strip() else None

        # 1. Comprobar si ya existe cliente por C.I. (identificador único de persona)
        if clean_ci:
            existing = Client.objects.filter(ci__iexact=clean_ci).first()
            if existing:
                if clean_name:
                    existing.full_name = clean_name
                if clean_phone:
                    existing.phone_primary = clean_phone
                if input.phone_reference:
                    existing.phone_reference = input.phone_reference.strip()
                if input.address and input.address.strip():
                    existing.address = input.address.strip()
                if input.email:
                    existing.email = input.email.strip()
                if input.notes:
                    existing.notes = f"{existing.notes}\n{input.notes}" if existing.notes else input.notes
                if input.is_vip:
                    existing.is_vip = True
                existing.save()
                return ClientType.from_model(existing)

        # 2. Si no tiene CI pero coincide celular Y nombre (evita sobrescribir familiares que comparten celular)
        if clean_phone and clean_name:
            existing = Client.objects.filter(
                phone_primary=clean_phone,
                full_name__iexact=clean_name
            ).first()
            if existing:
                if clean_ci and not existing.ci:
                    existing.ci = clean_ci
                if input.phone_reference:
                    existing.phone_reference = input.phone_reference.strip()
                if input.address and input.address.strip():
                    existing.address = input.address.strip()
                if input.is_vip:
                    existing.is_vip = True
                existing.save()
                return ClientType.from_model(existing)

        # 3. Crear nuevo cliente
        c = Client.objects.create(
            full_name=clean_name,
            phone_primary=clean_phone,
            ci=clean_ci,
            phone_reference=input.phone_reference.strip() if input.phone_reference else None,
            address=input.address.strip() if input.address and input.address.strip() else None,
            email=input.email.strip() if input.email else None,
            is_vip=input.is_vip,
            notes=input.notes.strip() if input.notes else None
        )
        return ClientType.from_model(c)

    @strawberry.mutation
    def update_client(self, info: strawberry.Info, id: int, input: ClientInput) -> Optional[ClientType]:
        require_auth(info)
        c = Client.objects.filter(id=id).first()
        if not c:
            return None
        c.full_name = input.full_name.strip()
        c.phone_primary = input.phone_primary.strip()
        c.ci = input.ci.strip() if input.ci else None
        c.phone_reference = input.phone_reference.strip() if input.phone_reference else None
        c.address = input.address.strip() if input.address and input.address.strip() else None
        c.email = input.email.strip() if input.email else None
        c.is_vip = input.is_vip
        c.notes = input.notes.strip() if input.notes else None
        c.save()
        return ClientType.from_model(c)
