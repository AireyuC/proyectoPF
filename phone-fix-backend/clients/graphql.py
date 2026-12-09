import strawberry
from typing import Optional, List
from django.db.models import Q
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
        rep_count = c.repairs.count() if hasattr(c, 'repairs') else 0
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
class ClientQuery:
    @strawberry.field
    def clients(self, info: strawberry.Info, search: Optional[str] = None) -> List[ClientType]:
        require_auth(info)
        qs = Client.objects.prefetch_related('repairs').all().order_by("-created_at")
        if search:
            qs = qs.filter(
                Q(full_name__icontains=search) | 
                Q(phone_primary__icontains=search) |
                Q(ci__icontains=search)
            )
        return [ClientType.from_model(c) for c in qs]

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
