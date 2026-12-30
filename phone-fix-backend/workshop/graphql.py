import os
import uuid
import strawberry
from typing import Optional, List
from decimal import Decimal
from datetime import datetime, date, timedelta
from django.utils import timezone
from django.db import transaction
from django.db.models import Q
from .models import Supplier, Device, RepairOrder, RepairPartItem, DevicePhoto, PhotoUploadSession, WorkshopSetting
from clients.models import Client
from inventory.models import Product
from core.auth_graphql import get_user_from_jwt, require_auth, require_perm
from sales.models import assert_cash_session_open
from .invoices import generate_repair_invoice_pdf, render_receipt_png_base64, get_public_url
from .media import upload_base64_photo, delete_s3_photo
from .signatures import upload_signature_base64
from .cleanup import discard_single_session, cleanup_orphaned_sessions

@strawberry.type
class BrandPresetType:
    brand: str
    models: List[str]

@strawberry.type
class SupplierType:
    id: int
    name: str
    is_internal: bool
    market_place: Optional[str]
    booth_number: Optional[str]
    address: Optional[str]
    contact_name: Optional[str]
    phone_reference: Optional[str]
    notes: Optional[str]

    @classmethod
    def from_model(cls, s: Supplier) -> "SupplierType":
        return cls(
            id=s.id,
            name=s.name,
            is_internal=s.is_internal,
            market_place=s.market_place,
            booth_number=s.booth_number,
            address=s.address,
            contact_name=s.contact_name,
            phone_reference=s.phone_reference,
            notes=s.notes
        )

@strawberry.type
class DevicePhotoType:
    id: int
    side: str
    s3_key: str
    public_url: str
    created_at: str
    file_name: str
    format: str

    @classmethod
    def from_model(cls, p: DevicePhoto) -> "DevicePhotoType":
        fname = os.path.basename(p.s3_key) if p.s3_key else f"{p.side.upper()}.webp"
        fmt = fname.split('.')[-1].upper() if '.' in fname else 'WEBP'
        return cls(
            id=p.id,
            side=p.side,
            s3_key=p.s3_key,
            public_url=p.public_url,
            created_at=p.created_at.isoformat() if p.created_at else "",
            file_name=fname,
            format=fmt
        )

def _allocate_next_ticket_number(now=None) -> str:
    """
    Calcula y reserva el menor correlativo libre del mes (PF-YYMM-XXXX) verificando
    tanto las órdenes ya emitidas (RepairOrder) como las recepciones paralelas activas (PhotoUploadSession).
    Debe ejecutarse dentro de transaction.atomic().
    """
    if now is None:
        now = timezone.now()
    local_now = timezone.localtime(now)
    prefix = f"PF-{local_now.strftime('%y%m')}"

    used_orders = set(
        RepairOrder.objects.select_for_update()
        .filter(ticket_number__startswith=f"{prefix}-")
        .values_list("ticket_number", flat=True)
    )
    used_reservations = set(
        PhotoUploadSession.objects.select_for_update()
        .filter(
            reserved_ticket_number__startswith=f"{prefix}-",
            status__in=[PhotoUploadSession.Status.PENDIENTE, PhotoUploadSession.Status.LISTO_RECEPCION],
            expires_at__gt=now,
        )
        .values_list("reserved_ticket_number", flat=True)
    )
    occupied = used_orders | used_reservations

    seq = 1
    candidate = f"{prefix}-{seq:04d}"
    while candidate in occupied:
        seq += 1
        candidate = f"{prefix}-{seq:04d}"
    return candidate


@strawberry.type
class PhotoUploadSessionType:
    token: str
    reserved_ticket_number: Optional[str]
    created_by_name: Optional[str]
    status: str
    is_expired: bool
    expires_at: str
    photos: List[DevicePhotoType]

    @classmethod
    def from_model(cls, s: PhotoUploadSession) -> "PhotoUploadSessionType":
        return cls(
            token=s.token,
            reserved_ticket_number=s.reserved_ticket_number,
            created_by_name=s.created_by.username if s.created_by else None,
            status=s.status,
            is_expired=s.is_expired(),
            expires_at=s.expires_at.isoformat() if s.expires_at else "",
            photos=[DevicePhotoType.from_model(p) for p in s.photos.all().order_by('created_at')]
        )

@strawberry.type
class DeviceType:
    id: int
    brand: str
    model: str
    color: Optional[str]
    imei: Optional[str]
    imei_printed: Optional[str]
    passcode: Optional[str]
    physical_condition: List[str]
    photos: List[DevicePhotoType]

    @classmethod
    def from_model(cls, d: Device) -> "DeviceType":
        return cls(
            id=d.id,
            brand=d.brand,
            model=d.model,
            color=d.color,
            imei=d.imei,
            imei_printed=d.imei_printed,
            passcode=d.passcode,
            physical_condition=d.physical_condition if isinstance(d.physical_condition, list) else [],
            photos=[DevicePhotoType.from_model(p) for p in d.photos.all().order_by('created_at')]
        )

@strawberry.type
class RepairPartItemType:
    id: int
    name: str
    source_type: str
    cost: float
    price: float
    is_paid: bool
    paid_at: Optional[str]
    paid_by_name: Optional[str]
    adds_to_total: bool
    payment_method: str
    supplier_id: Optional[int]
    supplier_name: Optional[str]
    product_name: Optional[str]
    created_at: str

    @classmethod
    def from_model(cls, p: RepairPartItem) -> "RepairPartItemType":
        return cls(
            id=p.id,
            name=p.name,
            source_type=p.source_type,
            cost=float(p.cost),
            price=float(p.price),
            is_paid=p.is_paid,
            paid_at=p.paid_at.isoformat() if getattr(p, 'paid_at', None) else None,
            paid_by_name=p.paid_by.username if getattr(p, 'paid_by', None) else None,
            adds_to_total=bool(getattr(p, 'adds_to_total', False)),
            payment_method=getattr(p, 'payment_method', 'EFECTIVO') or 'EFECTIVO',
            supplier_id=p.supplier_id,
            supplier_name=p.supplier.name if p.supplier else None,
            product_name=p.product.name if p.product else None,
            created_at=p.created_at.isoformat() if getattr(p, 'created_at', None) else ""
        )


@strawberry.type
class SupplierPartDebtType:
    id: int
    ticket_number: str
    order_status: str
    order_status_display: str
    client_name: str
    device_label: str
    name: str
    source_type: str
    cost: float
    price: float
    supplier_id: Optional[int]
    supplier_name: Optional[str]
    payment_method: str
    is_paid: bool
    adds_to_total: bool
    created_at: str
    paid_at: Optional[str]
    paid_by_name: Optional[str]

    @classmethod
    def from_model(cls, p: RepairPartItem) -> "SupplierPartDebtType":
        o = p.repair_order
        dev = o.device if o else None
        dev_label = f"{dev.brand} {dev.model}".strip() if dev else "Equipo"
        return cls(
            id=p.id,
            ticket_number=o.ticket_number if o else "",
            order_status=o.status if o else "",
            order_status_display=o.get_status_display() if o else "",
            client_name=o.client.full_name if (o and o.client) else "",
            device_label=dev_label,
            name=p.name,
            source_type=p.source_type,
            cost=float(p.cost),
            price=float(p.price),
            supplier_id=p.supplier_id,
            supplier_name=p.supplier.name if p.supplier else "Sin Caseta Asignada",
            payment_method=getattr(p, 'payment_method', 'EFECTIVO') or 'EFECTIVO',
            is_paid=bool(p.is_paid),
            adds_to_total=bool(getattr(p, 'adds_to_total', False)),
            created_at=p.created_at.isoformat() if getattr(p, 'created_at', None) else "",
            paid_at=p.paid_at.isoformat() if getattr(p, 'paid_at', None) else None,
            paid_by_name=p.paid_by.username if getattr(p, 'paid_by', None) else None,
        )

@strawberry.type
class RepairOrderType:
    id: int
    ticket_number: str
    client_id: int
    client_name: str
    client_ci: Optional[str]
    client_phone: str
    client_phone_reference: Optional[str]
    device: DeviceType
    issue_description: str
    technician_notes: Optional[str]
    authorized_work: Optional[str]
    tech_observations: Optional[str]
    accessories_notes: Optional[str]
    status: str
    status_display: str
    is_quick_service: bool
    is_warranty_claim: bool
    is_warranty_of_warranty: bool
    parent_ticket_number: Optional[str]
    parent_diagnosis: Optional[str]
    parent_work: Optional[str]
    parent_parts_summary: Optional[str]
    parent_warranty_expires_at: Optional[str]
    parent_total_collected: float
    warranty_claim_reason: Optional[str]
    warranty_check_no_crack: bool
    warranty_check_no_impact: bool
    warranty_check_no_moisture: bool
    warranty_refund_amount: float
    warranty_refund_method: str
    warranty_discount_applied: bool
    warranty_claims_count: int
    warranty: str
    warranty_display: str
    warranty_custom_notes: Optional[str]
    warranty_expires_at: Optional[str]
    supplier_name: Optional[str]
    
    estimated_total: float
    deposit_cash: float
    deposit_qr: float
    deposit_refunded: float
    deposit_refund_method: str
    deposit_date: Optional[str]
    final_payment_cash: float
    final_payment_qr: float
    change_amount: float
    change_method: str
    total_collected: float
    remaining_balance: float
    cost_cash_out: float
    profit: float

    is_abandoned: bool
    abandoned_at: Optional[str]
    abandonment_sale_price: Optional[float]
    initial_photo_key: Optional[str]
    payment_qr_receipt_key: Optional[str]
    delivery_promise_date: Optional[str]
    created_at: str
    delivered_at: Optional[str]
    days_in_workshop: int
    is_abandonment_eligible: bool
    invoice_pdf_key: Optional[str]
    invoice_number: Optional[str]
    invoice_pdf_url: Optional[str]
    invoice_generated_at: Optional[str]
    client_signature_url: Optional[str]
    client_signed_at: Optional[str]
    signature_token: Optional[str]
    received_by_name: Optional[str]
    diagnosed_by_name: Optional[str]
    repaired_by_name: Optional[str]
    delivered_by_name: Optional[str]
    parts: List[RepairPartItemType]
    photos: List[DevicePhotoType]

    @classmethod
    def from_model(cls, o: RepairOrder) -> "RepairOrderType":
        now = timezone.now()
        days = (now - o.created_at).days if o.created_at else 0
        is_abandonment_eligible = bool(days >= 90 and not o.delivered_at and not o.is_abandoned)
        parent = getattr(o, 'parent_order', None)
        parent_parts_txt = None
        if parent:
            p_items = [
                f"{p.name} ({p.supplier.name if p.supplier else 'Stock Propio'} · Bs. {float(p.cost):.0f})"
                for p in parent.parts.all()
            ]
            parent_parts_txt = ", ".join(p_items) if p_items else None
        claims_count = o.warranty_claims.count() if o.pk else 0
        is_w_of_w = bool(
            parent and (
                getattr(parent, 'is_warranty_claim', False)
                or getattr(parent, 'parent_order_id', None) is not None
                or parent.warranty_claims.exclude(pk=o.pk).exists()
            )
        )
        return cls(
            id=o.id,
            ticket_number=o.ticket_number,
            client_id=o.client.id,
            client_name=o.client.full_name,
            client_ci=o.client.ci,
            client_phone=o.client.phone_primary,
            client_phone_reference=o.client.phone_reference,
            device=DeviceType.from_model(o.device),
            issue_description=o.issue_description,
            technician_notes=o.technician_notes,
            authorized_work=o.authorized_work,
            tech_observations=o.tech_observations,
            accessories_notes=getattr(o, 'accessories_notes', None),
            status=o.status,
            status_display=o.get_status_display(),
            is_quick_service=bool(getattr(o, 'is_quick_service', False)),
            is_warranty_claim=bool(getattr(o, 'is_warranty_claim', False)),
            is_warranty_of_warranty=is_w_of_w,
            parent_ticket_number=parent.ticket_number if parent else None,
            parent_diagnosis=parent.technician_notes if parent else None,
            parent_work=(parent.authorized_work or parent.issue_description) if parent else None,
            parent_parts_summary=parent_parts_txt,
            parent_warranty_expires_at=parent.warranty_expires_at.isoformat() if (parent and parent.warranty_expires_at) else None,
            parent_total_collected=float(parent.total_collected) if parent else 0.0,
            warranty_claim_reason=getattr(o, 'warranty_claim_reason', None),
            warranty_check_no_crack=bool(getattr(o, 'warranty_check_no_crack', True)),
            warranty_check_no_impact=bool(getattr(o, 'warranty_check_no_impact', True)),
            warranty_check_no_moisture=bool(getattr(o, 'warranty_check_no_moisture', True)),
            warranty_refund_amount=float(getattr(o, 'warranty_refund_amount', 0) or 0),
            warranty_refund_method=getattr(o, 'warranty_refund_method', 'EFECTIVO') or 'EFECTIVO',
            warranty_discount_applied=bool(getattr(o, 'warranty_discount_applied', False)),
            warranty_claims_count=claims_count,
            warranty=o.warranty,
            warranty_display=o.get_warranty_display(),
            warranty_custom_notes=o.warranty_custom_notes,
            warranty_expires_at=o.warranty_expires_at.isoformat() if o.warranty_expires_at else None,
            supplier_name=o.supplier.name if o.supplier else None,
            estimated_total=float(o.estimated_total),
            deposit_cash=float(o.deposit_cash),
            deposit_qr=float(o.deposit_qr),
            deposit_refunded=float(o.deposit_refunded),
            deposit_refund_method=getattr(o, 'deposit_refund_method', 'EFECTIVO') or 'EFECTIVO',
            deposit_date=o.deposit_date.isoformat() if o.deposit_date else None,
            final_payment_cash=float(o.final_payment_cash),
            final_payment_qr=float(o.final_payment_qr),
            change_amount=float(getattr(o, 'change_amount', 0) or 0),
            change_method=getattr(o, 'change_method', 'EFECTIVO') or 'EFECTIVO',
            total_collected=float(o.total_collected),
            remaining_balance=float(o.remaining_balance),
            cost_cash_out=float(o.cost_cash_out),
            profit=float(o.profit),
            is_abandoned=o.is_abandoned,
            abandoned_at=o.abandoned_at.isoformat() if o.abandoned_at else None,
            abandonment_sale_price=float(o.abandonment_sale_price) if o.abandonment_sale_price is not None else None,
            initial_photo_key=o.initial_photo_key,
            payment_qr_receipt_key=o.payment_qr_receipt_key,
            delivery_promise_date=o.delivery_promise_date.isoformat() if o.delivery_promise_date else None,
            created_at=o.created_at.isoformat() if o.created_at else "",
            delivered_at=o.delivered_at.isoformat() if o.delivered_at else None,
            days_in_workshop=days,
            is_abandonment_eligible=is_abandonment_eligible,
            invoice_pdf_key=o.invoice_pdf_key,
            invoice_number=o.invoice_number,
            invoice_pdf_url=get_public_url(o.invoice_pdf_key) if o.invoice_pdf_key else None,
            invoice_generated_at=o.invoice_generated_at.isoformat() if o.invoice_generated_at else None,
            client_signature_url=get_public_url(o.client_signature_s3_key) if getattr(o, 'client_signature_s3_key', None) else None,
            client_signed_at=o.client_signed_at.isoformat() if getattr(o, 'client_signed_at', None) else None,
            signature_token=getattr(o, 'signature_token', None),
            received_by_name=o.received_by.username if getattr(o, 'received_by', None) else None,
            diagnosed_by_name=o.diagnosed_by.username if getattr(o, 'diagnosed_by', None) else None,
            repaired_by_name=o.repaired_by.username if getattr(o, 'repaired_by', None) else None,
            delivered_by_name=o.delivered_by.username if getattr(o, 'delivered_by', None) else None,
            parts=[RepairPartItemType.from_model(p) for p in o.parts.all()],
            photos=[DevicePhotoType.from_model(p) for p in o.device.photos.all().order_by('created_at')] if o.device else []
        )

@strawberry.type
class OfficialSignatureType:
    has_signature: bool
    signature_url: Optional[str]
    signer_name: str
    updated_at: Optional[str]


@strawberry.type
class SignatureRequestType:
    ticket_number: str
    token: str
    client_name: str
    device_label: str
    work_summary: str
    estimated_total: float
    total_collected: float
    remaining_balance: float
    warranty_display: str
    is_signed: bool
    signed_at: Optional[str]
    client_signature_url: Optional[str]
    invoice_pdf_url: Optional[str]

    @classmethod
    def from_order(cls, o: RepairOrder) -> "SignatureRequestType":
        return cls(
            ticket_number=o.ticket_number,
            token=o.signature_token or "",
            client_name=o.client.full_name if o.client else "Cliente",
            device_label=f"{o.device.brand} {o.device.model}".strip() if o.device else "Dispositivo",
            work_summary=(o.authorized_work or o.technician_notes or o.issue_description or "Servicio técnico")[:180],
            estimated_total=float(o.estimated_total or 0),
            total_collected=float(o.total_collected or 0),
            remaining_balance=float(o.remaining_balance or 0),
            warranty_display=o.get_warranty_display(),
            is_signed=bool(o.client_signature_s3_key),
            signed_at=o.client_signed_at.isoformat() if o.client_signed_at else None,
            client_signature_url=get_public_url(o.client_signature_s3_key) if o.client_signature_s3_key else None,
            invoice_pdf_url=get_public_url(o.invoice_pdf_key) if o.invoice_pdf_key else None,
        )


@strawberry.input
class CreateQuickServiceInput:
    client_name: str
    client_ci: str
    brand: str
    model: str
    service_description: str
    notes: Optional[str] = None
    estimated_total: float = 0.0
    photo_session_token: Optional[str] = None
    # Accesorio / componente opcional (Propia Caseta o Compra Externa)
    item_source_type: Optional[str] = None  # 'INTERNAL' | 'EXTERNAL' | None
    product_id: Optional[int] = None
    supplier_id: Optional[int] = None
    item_name: Optional[str] = None
    item_cost: float = 0.0
    item_price: float = 0.0
    item_is_paid: bool = False
    item_payment_method: str = "EFECTIVO"


@strawberry.input
class ConvertQuickServiceInput:
    ticket_number: str
    client_phone: str
    client_phone_reference: Optional[str] = None
    client_address: Optional[str] = None
    brand: str
    model: str
    color: Optional[str] = None
    imei: Optional[str] = None
    passcode: Optional[str] = None
    physical_condition: List[str] = strawberry.field(default_factory=list)
    issue_description: str = ""
    authorized_work: Optional[str] = None
    estimated_total: float = 0.0
    deposit_cash: float = 0.0
    deposit_qr: float = 0.0
    delivery_promise_date: Optional[str] = None
    photo_session_token: Optional[str] = None


@strawberry.input
class CreateWarrantyClaimInput:
    parent_ticket_number: str
    issue_description: str
    check_no_crack: bool = True
    check_no_impact: bool = True
    check_no_moisture: bool = True
    passcode: Optional[str] = None
    photo_session_token: Optional[str] = None


@strawberry.input
class ResolveWarrantyClaimInput:
    ticket_number: str
    resolution: str  # 'COVERED' | 'NEW_WORK' | 'REFUND' | 'RETURN'
    warranty_claim_reason: Optional[str] = None
    technician_notes: Optional[str] = None
    authorized_work: Optional[str] = None
    new_estimated_total: float = 0.0
    delivery_promise_date: Optional[str] = None
    apply_fifty_percent_discount: bool = False
    refund_amount: float = 0.0
    refund_method: str = "EFECTIVO"
    void_parent_warranty: bool = False


@strawberry.input
class SupplierInput:
    name: str
    is_internal: bool = False
    market_place: Optional[str] = None
    booth_number: Optional[str] = None
    address: Optional[str] = None
    contact_name: Optional[str] = None
    phone_reference: Optional[str] = None
    notes: Optional[str] = None

@strawberry.input
class CreateRepairOrderInput:
    client_id: int
    brand: str
    model: str
    color: Optional[str] = None
    imei: Optional[str] = None
    passcode: Optional[str] = None
    physical_condition: List[str] = strawberry.field(default_factory=list)
    issue_description: str = ""
    authorized_work: Optional[str] = None
    accessories_notes: Optional[str] = None
    estimated_total: float = 0.0
    deposit_cash: float = 0.0
    deposit_qr: float = 0.0
    delivery_promise_date: Optional[str] = None
    initial_photo_key: Optional[str] = None
    photo_session_token: Optional[str] = None

@strawberry.input
class AddRepairPartInput:
    ticket_number: str
    source_type: str = "INTERNAL"
    product_id: Optional[int] = None
    name: str = ""
    cost: float = 0.0
    price: float = 0.0
    supplier_id: Optional[int] = None
    is_paid: bool = False
    payment_method: str = "EFECTIVO"
    adds_to_total: bool = False

@strawberry.type
class WorkshopQuery:
    @strawberry.field
    def repair_orders(
        self, 
        info: strawberry.Info,
        status: Optional[str] = None, 
        search: Optional[str] = None,
        client_id: Optional[int] = None,
        limit: Optional[int] = None
    ) -> List[RepairOrderType]:
        require_auth(info)
        qs = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'parts__supplier', 'parts__product', 'parts__paid_by', 'parent_order__parts', 'parent_order__parts__supplier', 'device__photos').all()
        if client_id is not None:
            qs = qs.filter(client_id=client_id)
        if status:
            qs = qs.filter(status=status)
        if search and search.strip():
            # Búsqueda multi-palabra eficiente: cada término debe coincidir en ticket, cliente, CI, equipo o falla
            tokens = [t.strip().lstrip('#') for t in search.strip().split() if t.strip()]
            for tok in tokens:
                qs = qs.filter(
                    Q(ticket_number__icontains=tok) |
                    Q(client__full_name__icontains=tok) |
                    Q(client__ci__icontains=tok) |
                    Q(client__phone_primary__icontains=tok) |
                    Q(client__phone_reference__icontains=tok) |
                    Q(device__brand__icontains=tok) |
                    Q(device__model__icontains=tok) |
                    Q(device__color__icontains=tok) |
                    Q(device__imei__icontains=tok) |
                    Q(issue_description__icontains=tok)
                )
        if limit is not None and limit > 0:
            qs = qs[:limit]
        return [RepairOrderType.from_model(o) for o in qs]

    @strawberry.field
    def repair_order(self, info: strawberry.Info, ticket_number: str) -> Optional[RepairOrderType]:
        require_auth(info)
        o = RepairOrder.objects.filter(ticket_number=ticket_number).select_related(
            'client', 'device', 'supplier', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'parts__supplier', 'parts__product', 'parts__paid_by', 'device__photos').first()
        return RepairOrderType.from_model(o) if o else None

    @strawberry.field
    def suppliers(self, info: strawberry.Info, search: Optional[str] = None) -> List[SupplierType]:
        require_auth(info)
        qs = Supplier.objects.all().order_by("name")
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(market_place__icontains=search) | Q(contact_name__icontains=search))
        return [SupplierType.from_model(s) for s in qs]

    @strawberry.field
    def supplier_parts_ledger(
        self,
        info: strawberry.Info,
        supplier_id: Optional[int] = None,
        is_paid: Optional[bool] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[SupplierPartDebtType]:
        """Listado de compras/repuestos externos por caseta con fecha/hora de adquisición y estado de pago (Deudas)"""
        require_auth(info)
        qs = (
            RepairPartItem.objects
            .select_related('repair_order', 'repair_order__client', 'repair_order__device', 'supplier', 'paid_by')
            .filter(source_type=RepairPartItem.SourceType.EXTERNAL)
            .order_by('is_paid', '-created_at')
        )
        if supplier_id is not None:
            qs = qs.filter(supplier_id=supplier_id)
        if is_paid is not None:
            qs = qs.filter(is_paid=is_paid)
        if start_date:
            try:
                sd = datetime.strptime(start_date.strip(), "%Y-%m-%d").date()
                qs = qs.filter(created_at__gte=timezone.make_aware(datetime.combine(sd, datetime.min.time())))
            except Exception:
                pass
        if end_date:
            try:
                ed = datetime.strptime(end_date.strip(), "%Y-%m-%d").date()
                qs = qs.filter(created_at__lte=timezone.make_aware(datetime.combine(ed, datetime.max.time())))
            except Exception:
                pass
        if search and search.strip():
            q = search.strip()
            qs = qs.filter(
                Q(name__icontains=q)
                | Q(repair_order__ticket_number__icontains=q)
                | Q(repair_order__client__full_name__icontains=q)
                | Q(repair_order__device__brand__icontains=q)
                | Q(repair_order__device__model__icontains=q)
                | Q(supplier__name__icontains=q)
            )
        return [SupplierPartDebtType.from_model(p) for p in qs]

    @strawberry.field
    def abandonment_candidates(self, info: strawberry.Info) -> List[RepairOrderType]:
        """Dispositivos en taller con más de 90 días sin retirar ni declarados abandono aún"""
        require_auth(info)
        threshold = timezone.now() - timedelta(days=90)
        qs = RepairOrder.objects.filter(
            created_at__lte=threshold,
            delivered_at__isnull=True,
            is_abandoned=False
        ).select_related('client', 'device')
        return [RepairOrderType.from_model(o) for o in qs]

    @strawberry.field
    def photo_upload_session(self, token: str) -> Optional[PhotoUploadSessionType]:
        session = PhotoUploadSession.objects.filter(token=token).prefetch_related('photos').first()
        if not session:
            return None
        return PhotoUploadSessionType.from_model(session)

    @strawberry.field
    def official_workshop_signature(self, info: strawberry.Info) -> OfficialSignatureType:
        """Retorna la firma oficial única del taller (Admin/Técnico) para los recibos."""
        require_auth(info)
        ws = WorkshopSetting.get_solo()
        return OfficialSignatureType(
            has_signature=bool(ws.official_signature_s3_key),
            signature_url=get_public_url(ws.official_signature_s3_key) if ws.official_signature_s3_key else None,
            signer_name=ws.official_signer_name or "Firma del Técnico",
            updated_at=ws.official_signature_updated_at.isoformat() if ws.official_signature_updated_at else None,
        )

    @strawberry.field
    def signature_request_by_token(self, token: str) -> Optional[SignatureRequestType]:
        """Consulta pública (sin login) para pantalla de firma remota vía QR (/firma/:token)."""
        clean = (token or "").strip()
        if not clean:
            return None
        order = RepairOrder.objects.select_related('client', 'device').filter(signature_token=clean).first()
        if not order:
            return None
        return SignatureRequestType.from_order(order)

    @strawberry.field
    def active_kiosk_signature_request(self) -> Optional[SignatureRequestType]:
        """Consulta para la tablet/pantalla dedicada de mostrador (/firma-mostrador)."""
        ws = WorkshopSetting.get_solo()
        if not ws.active_kiosk_order_id or not ws.active_kiosk_pushed_at:
            return None
        # Expira automáticamente después de 15 minutos sin usarse
        if timezone.now() - ws.active_kiosk_pushed_at > timedelta(minutes=15):
            ws.active_kiosk_order = None
            ws.active_kiosk_pushed_at = None
            ws.save(update_fields=['active_kiosk_order', 'active_kiosk_pushed_at'])
            return None
        order = RepairOrder.objects.select_related('client', 'device').filter(id=ws.active_kiosk_order_id).first()
        if not order:
            return None
        if not order.signature_token:
            order.signature_token = uuid.uuid4().hex
            order.save(update_fields=['signature_token'])
        return SignatureRequestType.from_order(order)

    @strawberry.field
    def device_brand_presets(self, info: strawberry.Info) -> List[BrandPresetType]:
        """Catálogo maestro de marcas y modelos populares en Montero, Santa Cruz"""
        require_auth(info)
        return [
            BrandPresetType(brand="Samsung", models=["Galaxy A12", "Galaxy A13", "Galaxy A14", "Galaxy A03 Core", "Galaxy A04", "Galaxy A22", "Galaxy A32", "Galaxy A52", "Galaxy A54", "Galaxy S21", "Galaxy S22", "Galaxy S23"]),
            BrandPresetType(brand="Apple", models=["iPhone 7", "iPhone 8", "iPhone X", "iPhone XR", "iPhone 11", "iPhone 11 Pro", "iPhone 12", "iPhone 12 Pro", "iPhone 13", "iPhone 13 Pro", "iPhone 14", "iPhone 15"]),
            BrandPresetType(brand="Xiaomi", models=["Redmi 9", "Redmi 9A", "Redmi 10", "Redmi 10C", "Redmi 12", "Redmi Note 8", "Redmi Note 9", "Redmi Note 10", "Redmi Note 11", "Redmi Note 12", "Poco X3 Pro", "Poco X5"]),
            BrandPresetType(brand="Motorola", models=["Moto E7", "Moto E20", "Moto E22", "Moto G20", "Moto G22", "Moto G30", "Moto G31", "Moto G52", "Moto G60", "Moto G84"]),
            BrandPresetType(brand="Infinix", models=["Hot 10", "Hot 10 Lite", "Hot 11", "Hot 12", "Hot 20", "Hot 30", "Hot 40", "Smart 6", "Smart 7", "Note 12", "Note 30"]),
            BrandPresetType(brand="Tecno Mobile", models=["Spark 6", "Spark 7", "Spark 8", "Spark 9", "Spark 10", "Spark 20", "Pova 4", "Pova 5", "Camon 19", "Camon 20"]),
            BrandPresetType(brand="Honor", models=["Honor X6", "Honor X7", "Honor X8", "Honor 50", "Honor 70", "Honor 90", "Honor Magic 5 Lite"]),
            BrandPresetType(brand="Huawei", models=["Y6", "Y7", "Y9", "Y9 Prime", "Nova 9", "Nova 10", "P30 Lite", "P40 Lite"]),
            BrandPresetType(brand="Realme", models=["Realme C11", "Realme C21", "Realme C35", "Realme C53", "Realme C55", "Realme 8", "Realme 9"]),
        ]

@strawberry.type
class WorkshopMutation:
    @strawberry.mutation
    def create_supplier(self, info: strawberry.Info, input: SupplierInput) -> SupplierType:
        require_auth(info)
        clean_name = input.name.strip()
        if Supplier.objects.filter(name__iexact=clean_name).exists():
            raise ValueError(f"Ya existe un proveedor o caseta con el nombre '{clean_name}'.")
        s = Supplier.objects.create(
            name=clean_name,
            is_internal=input.is_internal,
            market_place=input.market_place,
            booth_number=input.booth_number,
            address=input.address,
            contact_name=input.contact_name,
            phone_reference=input.phone_reference,
            notes=input.notes
        )
        return SupplierType.from_model(s)

    @strawberry.mutation
    def update_supplier(self, info: strawberry.Info, id: int, input: SupplierInput) -> Optional[SupplierType]:
        require_auth(info)
        supplier = Supplier.objects.filter(id=id).first()
        if not supplier:
            return None
        supplier.name = input.name.strip()
        supplier.is_internal = input.is_internal
        supplier.market_place = input.market_place
        supplier.booth_number = input.booth_number
        supplier.address = input.address
        supplier.contact_name = input.contact_name
        supplier.phone_reference = input.phone_reference
        supplier.notes = input.notes
        supplier.save()
        return SupplierType.from_model(supplier)

    @strawberry.mutation
    def delete_supplier(self, info: strawberry.Info, id: int) -> bool:
        require_auth(info)
        supplier = Supplier.objects.filter(id=id).first()
        if not supplier:
            return False
        supplier.delete()
        return True

    @strawberry.mutation
    def create_repair_order(self, info: strawberry.Info, input: CreateRepairOrderInput) -> RepairOrderType:
        user = require_auth(info)
        assert_cash_session_open()
        if input.estimated_total < 0 or input.deposit_cash < 0 or input.deposit_qr < 0:
            raise ValueError("Los montos de presupuesto o anticipo no pueden ser negativos.")

        client = Client.objects.get(id=input.client_id)
        
        with transaction.atomic():
            device = Device.objects.create(
                brand=input.brand.strip(),
                model=input.model.strip(),
                color=input.color,
                imei=input.imei,
                passcode=input.passcode,
                physical_condition=input.physical_condition
            )

            now = timezone.now()
            session = None
            ticket_number = None

            if input.photo_session_token:
                session = (
                    PhotoUploadSession.objects.select_for_update()
                    .filter(token=input.photo_session_token)
                    .first()
                )
                if (
                    session
                    and session.reserved_ticket_number
                    and not RepairOrder.objects.filter(ticket_number=session.reserved_ticket_number).exists()
                ):
                    ticket_number = session.reserved_ticket_number

            if not ticket_number:
                ticket_number = _allocate_next_ticket_number(now)

            deposit_cash = Decimal(str(input.deposit_cash))
            deposit_qr = Decimal(str(input.deposit_qr))
            has_deposit = (deposit_cash + deposit_qr) > 0
            deposit_date = now if has_deposit else None

            promise_date = None
            if input.delivery_promise_date:
                try:
                    promise_date = datetime.strptime(input.delivery_promise_date, "%Y-%m-%d").date()
                except Exception:
                    pass

            order = RepairOrder.objects.create(
                ticket_number=ticket_number,
                client=client,
                device=device,
                issue_description=input.issue_description,
                authorized_work=input.authorized_work or "",
                accessories_notes=input.accessories_notes.strip() if input.accessories_notes and input.accessories_notes.strip() else None,
                estimated_total=Decimal(str(input.estimated_total)),
                deposit_cash=deposit_cash,
                deposit_qr=deposit_qr,
                deposit_date=deposit_date,
                delivery_promise_date=promise_date,
                initial_photo_key=input.initial_photo_key,
                warranty=RepairOrder.WarrantyPeriod.THREE_WEEKS,
                received_by=user,
            )

            # Asociar las fotos tomadas en esa sesión al nuevo dispositivo y liberar el campo de reserva temporal
            if session:
                session.photos.all().update(device=device)
                session.status = PhotoUploadSession.Status.COMPLETO
                session.reserved_ticket_number = None
                session.expires_at = now
                session.save(update_fields=['status', 'reserved_ticket_number', 'expires_at'])

        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def update_repair_status(
        self,
        info: strawberry.Info,
        ticket_number: str,
        status: str,
        technician_notes: Optional[str] = None,
        authorized_work: Optional[str] = None,
        tech_observations: Optional[str] = None,
        accessories_notes: Optional[str] = None
    ) -> Optional[RepairOrderType]:
        user = require_auth(info)
        order = RepairOrder.objects.filter(ticket_number=ticket_number).first()
        if not order:
            return None
        
        if order.status in [RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO]:
            raise PermissionError("Esta orden ya ha sido entregada y cerrada. Los datos de reparación son inmutables.")

        order.status = status
        if technician_notes is not None:
            order.technician_notes = technician_notes
            if technician_notes.strip() and not order.diagnosed_by_id:
                order.diagnosed_by = user
        if authorized_work is not None:
            order.authorized_work = authorized_work
        if tech_observations is not None:
            order.tech_observations = tech_observations
        if accessories_notes is not None:
            order.accessories_notes = accessories_notes.strip() or None

        if status in [RepairOrder.Status.DIAGNOSTICO, RepairOrder.Status.ESPERA_CLIENTE]:
            order.diagnosed_by = user
        elif status in [RepairOrder.Status.EN_PROCESO, RepairOrder.Status.REPARADO_ESPERA, RepairOrder.Status.NO_REPARABLE_ESPERA]:
            if not order.diagnosed_by_id:
                order.diagnosed_by = user
            order.repaired_by = user

        if status in [
            RepairOrder.Status.REPARADO_ESPERA,
            RepairOrder.Status.NO_REPARABLE_ESPERA,
            RepairOrder.Status.RECHAZADO_ESPERA,
        ] and not order.ready_at:
            order.ready_at = timezone.now()

        order.save()
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def add_repair_part(self, info: strawberry.Info, input: AddRepairPartInput) -> RepairPartItemType:
        user = require_auth(info)
        if input.cost < 0 or input.price < 0:
            raise ValueError("El costo y el precio del repuesto no pueden ser negativos.")
        # Solo exige caja abierta si realmente sale dinero ahora (pagado al contado con costo > 0)
        if input.is_paid and input.cost > 0:
            assert_cash_session_open()
        order = RepairOrder.objects.get(ticket_number=input.ticket_number)
        if order.status in [RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO]:
            raise PermissionError("Esta orden ya ha sido entregada y cerrada. No se pueden agregar repuestos adicionales.")

        supplier = Supplier.objects.filter(id=input.supplier_id).first() if input.supplier_id else None
        now = timezone.now()

        with transaction.atomic():
            product = Product.objects.select_for_update().filter(id=input.product_id).first() if input.product_id else None

            norm_source = (
                RepairPartItem.SourceType.EXTERNAL
                if (input.source_type or "").upper() == "EXTERNAL"
                else RepairPartItem.SourceType.INTERNAL
            )

            # Si es stock interno y tiene control estricto, validar y descontar
            if product and norm_source == RepairPartItem.SourceType.INTERNAL and product.is_stock_managed:
                if product.stock <= 0:
                    raise ValueError(f"Stock agotado en almacén para '{product.name}'.")
                product.stock = product.stock - 1
                product.save(update_fields=['stock'])

            is_paid_flag = bool(input.is_paid)
            part = RepairPartItem.objects.create(
                repair_order=order,
                source_type=norm_source,
                product=product,
                name=input.name or (product.name if product else "Pieza"),
                cost=Decimal(str(input.cost)),
                price=Decimal(str(input.price)),
                supplier=supplier,
                payment_method="QR" if (input.payment_method or "").upper() == "QR" else "EFECTIVO",
                is_paid=is_paid_flag,
                paid_at=now if is_paid_flag else None,
                paid_by=user if is_paid_flag else None,
                adds_to_total=bool(input.adds_to_total),
                created_at=now
            )

            # Si es un accesorio o extra adicional al presupuesto, sumar su precio al total a cobrar
            if part.adds_to_total and part.price > 0:
                order.estimated_total = (order.estimated_total or Decimal('0')) + part.price

            # Recalcular costo de caja chica y ganancia de la orden
            total_parts_cost = sum((p.cost for p in order.parts.all()), Decimal('0'))
            order.cost_cash_out = total_parts_cost
            order.profit = order.calculate_profit()
            order.save(update_fields=['estimated_total', 'cost_cash_out', 'profit'])

        return RepairPartItemType.from_model(part)

    @strawberry.mutation
    def remove_repair_part(self, info: strawberry.Info, part_id: int) -> RepairOrderType:
        """Elimina un repuesto cargado por error, restaura stock interno y recalcula costos de la orden"""
        user = require_auth(info)
        part = RepairPartItem.objects.select_related('repair_order', 'product').filter(id=part_id).first()
        if not part:
            raise ValueError("El repuesto indicado ya no existe.")

        order = part.repair_order
        if order.status in [RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO]:
            raise PermissionError("Esta orden ya fue entregada y cerrada. Los repuestos son inmutables.")

        if part.source_type == RepairPartItem.SourceType.EXTERNAL and part.is_paid and part.cost > 0:
            active_session = assert_cash_session_open()
            part_ts = part.paid_at if getattr(part, 'paid_at', None) else (part.created_at if getattr(part, 'created_at', None) else order.created_at)
            if part_ts < active_session.opened_at and not user.is_admin():
                raise PermissionError("Este gasto en repuesto pertenece a una sesión de caja anterior ya cerrada. Solo el Administrador puede anularlo.")

        with transaction.atomic():
            if part.product_id and part.source_type == RepairPartItem.SourceType.INTERNAL:
                locked_prod = Product.objects.select_for_update().filter(id=part.product_id).first()
                if locked_prod and locked_prod.is_stock_managed:
                    locked_prod.stock = locked_prod.stock + 1
                    locked_prod.save(update_fields=['stock'])

            was_added_to_total = bool(getattr(part, 'adds_to_total', False))
            part_price = part.price or Decimal('0')

            part.delete()

            if was_added_to_total and part_price > 0:
                order.estimated_total = max(Decimal('0'), (order.estimated_total or Decimal('0')) - part_price)

            total_parts_cost = sum((p.cost for p in order.parts.all()), Decimal('0'))
            order.cost_cash_out = total_parts_cost
            order.profit = order.calculate_profit()
            order.save(update_fields=['estimated_total', 'cost_cash_out', 'profit'])

        order.refresh_from_db()
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def pay_repair_parts(
        self,
        info: strawberry.Info,
        part_ids: List[int],
        payment_method: str = "EFECTIVO"
    ) -> List[SupplierPartDebtType]:
        """Liquida uno o varios repuestos pendientes a caseta/proveedor (Efectivo o QR) registrando el egreso en la sesión activa"""
        user = require_perm(info, "taller.deudas.gestionar")
        assert_cash_session_open()
        if not part_ids:
            raise ValueError("Debe seleccionar al menos un repuesto pendiente para liquidar.")

        norm_method = "QR" if (payment_method or "").upper() == "QR" else "EFECTIVO"
        now = timezone.now()

        with transaction.atomic():
            parts = list(
                RepairPartItem.objects.select_for_update(of=('self',))
                .select_related('repair_order', 'repair_order__client', 'repair_order__device', 'supplier', 'paid_by')
                .filter(id__in=part_ids, source_type=RepairPartItem.SourceType.EXTERNAL, is_paid=False)
            )
            if not parts:
                raise ValueError("Los repuestos seleccionados ya fueron pagados o no existen.")
            for p in parts:
                p.is_paid = True
                p.paid_at = now
                p.paid_by = user
                p.payment_method = norm_method
                p.save(update_fields=['is_paid', 'paid_at', 'paid_by', 'payment_method'])

        return [SupplierPartDebtType.from_model(p) for p in parts]

    @strawberry.mutation
    def deliver_repair_order(
        self,
        info: strawberry.Info,
        ticket_number: str,
        final_payment_cash: float,
        final_payment_qr: float,
        is_fixed: bool = True,
        warranty: Optional[str] = "3_SEMANAS",
        warranty_custom_notes: Optional[str] = None,
        accessories_notes: Optional[str] = None,
        change_amount: float = 0.0,
        change_method: Optional[str] = "EFECTIVO"
    ) -> Optional[RepairOrderType]:
        user = require_auth(info)
        if final_payment_cash < 0 or final_payment_qr < 0 or change_amount < 0:
            raise ValueError("Los montos de pago o cambio no pueden ser negativos.")
        if final_payment_cash > 0 or final_payment_qr > 0 or change_amount > 0:
            assert_cash_session_open()

        cash_dec = Decimal(str(final_payment_cash))
        qr_dec = Decimal(str(final_payment_qr))
        change_dec = Decimal(str(change_amount or 0))
        norm_change_method = "QR" if (change_method or "").upper() == "QR" else "EFECTIVO"

        if change_dec > (cash_dec + qr_dec):
            raise ValueError(
                f"El cambio a devolver (Bs. {change_dec:.2f}) no puede ser mayor al monto total entregado por el cliente (Bs. {(cash_dec + qr_dec):.2f})."
            )

        with transaction.atomic():
            order = RepairOrder.objects.select_for_update().filter(ticket_number=ticket_number).first()
            if not order:
                return None
            if order.status in [RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO]:
                raise PermissionError("Esta orden ya fue entregada y cerrada previamente.")

            order.final_payment_cash = cash_dec
            order.final_payment_qr = qr_dec
            order.change_amount = change_dec
            order.change_method = norm_change_method
            if accessories_notes is not None:
                order.accessories_notes = accessories_notes.strip() or None
            
            if is_fixed:
                order.status = RepairOrder.Status.ENTREGADO_REPARADO
                if warranty:
                    order.warranty = warranty
                if warranty_custom_notes:
                    order.warranty_custom_notes = warranty_custom_notes
            else:
                order.status = RepairOrder.Status.ENTREGADO_SIN_REPARAR
                order.warranty = RepairOrder.WarrantyPeriod.NO_WARRANTY

            order.delivered_by = user
            order.set_delivered()

        try:
            order = RepairOrder.objects.select_related(
                'client', 'device', 'supplier', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
            ).prefetch_related('parts').get(pk=order.pk)
            generate_repair_invoice_pdf(order)
            order.refresh_from_db()
        except Exception as e:
            print(f"Aviso al generar recibo PDF tras entrega de {ticket_number}: {e}")

        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def refund_repair_deposit(
        self,
        info: strawberry.Info,
        ticket_number: str,
        refund_cash: float,
        refund_method: Optional[str] = "EFECTIVO",
        reason: Optional[str] = None
    ) -> Optional[RepairOrderType]:
        user = require_auth(info)
        if refund_cash < 0:
            raise ValueError("El monto de devolución no puede ser negativo.")
        if refund_cash > 0:
            assert_cash_session_open()

        with transaction.atomic():
            order = RepairOrder.objects.select_for_update().filter(ticket_number=ticket_number).first()
            if not order:
                return None
            if order.status in [RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO]:
                raise PermissionError("Esta orden ya fue cerrada previamente. No se puede procesar otra devolución.")

            refund_dec = Decimal(str(refund_cash))
            max_refundable = order.deposit_cash + order.deposit_qr
            if refund_dec > max_refundable:
                raise ValueError(f"El monto a devolver (Bs. {refund_dec:.2f}) no puede superar la seña dejada por el cliente (Bs. {max_refundable:.2f}).")

            order.deposit_refunded = refund_dec
            order.deposit_refund_method = refund_method or "EFECTIVO"
            order.status = RepairOrder.Status.ENTREGADO_SIN_REPARAR
            order.warranty = RepairOrder.WarrantyPeriod.NO_WARRANTY
            order.delivered_at = timezone.now()
            order.delivered_by = user
            method_label = "QR / Banco" if order.deposit_refund_method == "QR" else "Efectivo"
            if reason:
                order.tech_observations = f"Devolución seña ({method_label}): {reason}"
            else:
                order.tech_observations = f"Devolución seña ({method_label})"
            order.profit = order.calculate_profit()
            order.save()

        try:
            order = RepairOrder.objects.select_related(
                'client', 'device', 'supplier', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
            ).prefetch_related('parts').get(pk=order.pk)
            generate_repair_invoice_pdf(order)
            order.refresh_from_db()
        except Exception as e:
            print(f"Aviso al generar recibo PDF tras devolución de {ticket_number}: {e}")

        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def declare_repair_abandonment(
        self,
        info: strawberry.Info,
        ticket_number: str,
        sale_price: Optional[float] = None,
        add_to_inventory: bool = False
    ) -> Optional[RepairOrderType]:
        """Exclusivo ADMIN: Absorbe el equipo abandonado (> 3 meses) como activo para venta o uso personal, con opción de ingresarlo a Inventario."""
        user = require_auth(info)
        if not user.is_admin():
            raise PermissionError("Solo el Administrador puede declarar abandono y absorber equipos.")

        with transaction.atomic():
            order = RepairOrder.objects.select_for_update().select_related('device').filter(ticket_number=ticket_number).first()
            if not order:
                return None
            if order.status in [RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO]:
                raise PermissionError("Esta orden ya fue cerrada o declarada en abandono previamente.")

            order.status = RepairOrder.Status.DECLARADO_ABANDONO
            order.is_abandoned = True
            order.abandoned_at = timezone.now()
            order.abandoned_authorized_by = user
            if sale_price is not None:
                order.abandonment_sale_price = Decimal(str(max(0.0, sale_price)))
            else:
                order.abandonment_sale_price = Decimal('0')
            order.save()

            if add_to_inventory and (sale_price or 0) > 0:
                dev_label = f"{order.device.brand} {order.device.model}".strip() if order.device else "Equipo"
                Product.objects.create(
                    name=f"{dev_label} (Activo #{order.ticket_number})",
                    category=Product.Category.OTRO,
                    cost_price=order.cost_cash_out or Decimal('0'),
                    sale_price=Decimal(str(sale_price)),
                    is_stock_managed=True,
                    stock=1,
                    min_stock=0,
                    location="Vitrina Activos"
                )
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def update_repair_quote(
        self,
        info: strawberry.Info,
        ticket_number: str,
        estimated_total: float,
        technician_notes: Optional[str] = None,
        authorized_work: Optional[str] = None,
        tech_observations: Optional[str] = None,
        accessories_notes: Optional[str] = None,
        delivery_promise_date: Optional[str] = None,
        status: Optional[str] = None
    ) -> Optional[RepairOrderType]:
        """Permite fijar o actualizar el presupuesto cotizado, fecha prometida y notas internas tras el diagnóstico"""
        user = require_auth(info)
        if estimated_total < 0:
            raise ValueError("El presupuesto cotizado no puede ser negativo.")
        order = RepairOrder.objects.filter(ticket_number=ticket_number).select_related(
            'client', 'device', 'supplier', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts').first()
        if not order:
            return None

        if order.status in [RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO]:
            raise PermissionError("Esta orden ya ha sido entregada y cerrada. Los datos de reparación son inmutables.")

        order.estimated_total = Decimal(str(estimated_total))
        if technician_notes is not None:
            order.technician_notes = technician_notes
            if technician_notes.strip() and not order.diagnosed_by_id:
                order.diagnosed_by = user
        if authorized_work is not None:
            order.authorized_work = authorized_work
        if tech_observations is not None:
            order.tech_observations = tech_observations
        if accessories_notes is not None:
            order.accessories_notes = accessories_notes.strip() or None
        if delivery_promise_date is not None:
            if delivery_promise_date.strip():
                try:
                    order.delivery_promise_date = datetime.strptime(delivery_promise_date.strip(), "%Y-%m-%d").date()
                except Exception:
                    pass
            else:
                order.delivery_promise_date = None
        if status:
            order.status = status
            if status in [RepairOrder.Status.DIAGNOSTICO, RepairOrder.Status.ESPERA_CLIENTE]:
                order.diagnosed_by = user
            elif status in [RepairOrder.Status.EN_PROCESO, RepairOrder.Status.REPARADO_ESPERA, RepairOrder.Status.NO_REPARABLE_ESPERA]:
                if not order.diagnosed_by_id:
                    order.diagnosed_by = user
                order.repaired_by = user
            if status in [
                RepairOrder.Status.REPARADO_ESPERA,
                RepairOrder.Status.NO_REPARABLE_ESPERA,
                RepairOrder.Status.RECHAZADO_ESPERA,
            ] and not order.ready_at:
                order.ready_at = timezone.now()
        order.save()
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def generate_repair_invoice(self, info: strawberry.Info, ticket_number: str) -> Optional[RepairOrderType]:
        """Genera comprobante oficial con logo PhoneFix, sube a MinIO y actualiza la orden"""
        require_auth(info)
        order = RepairOrder.objects.filter(ticket_number=ticket_number).select_related(
            'client', 'device', 'supplier', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts').first()
        if not order:
            return None

        generate_repair_invoice_pdf(order)
        order.refresh_from_db()
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def create_photo_upload_session(self, info: strawberry.Info) -> PhotoUploadSessionType:
        """Inicia una sesión de recepción reservando un Nº de Ticket exclusivo para evitar choques paralelos"""
        user = require_auth(info)
        # Limpiar sesiones expiradas previas para liberar sus números de ticket reservados
        try:
            cleanup_orphaned_sessions(max_age_minutes=60)
        except Exception as e:
            print(f"Aviso en limpieza automática de sesiones huérfanas: {e}")

        now = timezone.now()
        with transaction.atomic():
            reserved_ticket = _allocate_next_ticket_number(now)
            session = PhotoUploadSession.objects.create(
                token=uuid.uuid4().hex,
                reserved_ticket_number=reserved_ticket,
                created_by=user,
                expires_at=now + timedelta(minutes=60),
                status=PhotoUploadSession.Status.PENDIENTE
            )
        return PhotoUploadSessionType.from_model(session)

    @strawberry.mutation
    def reopen_photo_upload_session(self, info: strawberry.Info, session_token: str) -> PhotoUploadSessionType:
        """Reactiva el estado PENDIENTE cuando la PC abre el modal QR para esperar confirmación desde cámara externa"""
        require_auth(info)
        session = PhotoUploadSession.objects.prefetch_related('photos').filter(token=session_token).first()
        if not session or session.status == PhotoUploadSession.Status.COMPLETO:
            raise ValueError("La sesión de recepción no es válida o ya fue emitida.")

        now = timezone.now()
        with transaction.atomic():
            if not session.reserved_ticket_number:
                session.reserved_ticket_number = _allocate_next_ticket_number(now)
            session.status = PhotoUploadSession.Status.PENDIENTE
            session.expires_at = now + timedelta(minutes=60)
            session.save(update_fields=['reserved_ticket_number', 'status', 'expires_at'])
        return PhotoUploadSessionType.from_model(session)

    @strawberry.mutation
    def finish_photo_upload_session(self, session_token: str) -> PhotoUploadSessionType:
        """Llamada desde el celular externo (QR) al presionar 'Listo': destraba y cierra automáticamente el modal QR en la PC"""
        session = PhotoUploadSession.objects.prefetch_related('photos').filter(token=session_token).first()
        if not session:
            raise ValueError("Sesión de captura no encontrada.")
        if session.status == PhotoUploadSession.Status.COMPLETO or session.is_expired():
            raise ValueError("La sesión de captura ya fue completada o expiró.")

        session.status = PhotoUploadSession.Status.LISTO_RECEPCION
        session.expires_at = timezone.now() + timedelta(minutes=60)
        session.save(update_fields=['status', 'expires_at'])
        return PhotoUploadSessionType.from_model(session)

    @strawberry.mutation
    def rotate_photo_session_token(self, info: strawberry.Info, session_token: str) -> Optional[PhotoUploadSessionType]:
        """Invalida el enlace QR del celular anterior generando un nuevo token, pero manteniendo intacto el ticket reservado y las fotos ya subidas."""
        require_auth(info)
        with transaction.atomic():
            session = (
                PhotoUploadSession.objects.select_for_update()
                .prefetch_related('photos')
                .filter(token=session_token)
                .first()
            )
            if not session or session.status == PhotoUploadSession.Status.COMPLETO:
                return None

            now = timezone.now()
            session.token = uuid.uuid4().hex
            session.status = PhotoUploadSession.Status.PENDIENTE
            session.expires_at = now + timedelta(minutes=60)
            session.save(update_fields=['token', 'status', 'expires_at'])
        return PhotoUploadSessionType.from_model(session)

    @strawberry.mutation
    def discard_photo_upload_session(self, info: strawberry.Info, session_token: str) -> bool:
        """Descarta la recepción en curso, libera el ticket reservado y borra las fotos temporales de MinIO"""
        require_auth(info)
        return discard_single_session(session_token)

    @strawberry.mutation
    def upload_session_photo(self, session_token: str, side: str, image_base64: str) -> DevicePhotoType:
        session = PhotoUploadSession.objects.filter(token=session_token).first()
        if not session:
            raise Exception("Sesión de carga no válida o no encontrada")
        if session.status == PhotoUploadSession.Status.COMPLETO or session.is_expired():
            raise Exception("La sesión de captura ha sido completada o ha expirado. Por favor inicia una nueva recepción.")

        valid_sides = [choice[0] for choice in DevicePhoto.Side.choices]
        if side not in valid_sides:
            raise Exception(f"Lado no válido: {side}. Opciones: {valid_sides}")

        existing = session.photos.filter(side=side).first()
        old_key = existing.s3_key if existing else None

        now = timezone.now()
        timestamp_str = now.strftime("%Y%m%d_%H%M%S")
        ticket_tag = f"{session.reserved_ticket_number}_" if session.reserved_ticket_number else ""
        filename = f"{ticket_tag}{side.upper()}_{timestamp_str}.webp"
        s3_key = f"inspections/session_{session.token}/{filename}"
        s3_key, _ = upload_base64_photo(image_base64, s3_key)

        # Si ya existía una foto previa en este ángulo, asegurar reemplazo en MinIO eliminando el objeto anterior
        if old_key and old_key != s3_key:
            delete_s3_photo(old_key)

        if existing:
            existing.s3_key = s3_key
            existing.created_at = now
            existing.save(update_fields=['s3_key', 'created_at'])
            photo = existing
        else:
            photo = DevicePhoto.objects.create(
                upload_session=session,
                side=side,
                s3_key=s3_key
            )

        # Renovar vigencia de la sesión en cada foto subida para evitar expiraciones en plena toma
        session.expires_at = now + timedelta(minutes=60)
        session.save(update_fields=['expires_at'])

        return DevicePhotoType.from_model(photo)

    @strawberry.mutation
    def upload_device_photo(self, info: strawberry.Info, ticket_number: str, side: str, image_base64: str) -> DevicePhotoType:
        require_auth(info)
        order = RepairOrder.objects.filter(ticket_number=ticket_number).select_related('device').first()
        if not order or not order.device:
            raise Exception("Orden de reparación o dispositivo no encontrado")

        valid_sides = [choice[0] for choice in DevicePhoto.Side.choices]
        if side not in valid_sides:
            raise Exception(f"Lado no válido: {side}. Opciones: {valid_sides}")

        existing = order.device.photos.filter(side=side).first()
        old_key = existing.s3_key if existing else None

        clean_ticket = ticket_number.replace('#', '').strip()
        timestamp_str = timezone.now().strftime("%Y%m%d_%H%M%S")
        filename = f"TICKET_{clean_ticket}_{side.upper()}_{timestamp_str}.webp"
        s3_key = f"inspections/dev_{order.device.id}/{filename}"
        s3_key, _ = upload_base64_photo(image_base64, s3_key)

        # Si ya existía una foto previa, asegurar reemplazo en MinIO eliminando el objeto anterior
        if old_key and old_key != s3_key:
            delete_s3_photo(old_key)

        if existing:
            existing.s3_key = s3_key
            existing.created_at = timezone.now()
            existing.save(update_fields=['s3_key', 'created_at'])
            photo = existing
        else:
            photo = DevicePhoto.objects.create(
                device=order.device,
                side=side,
                s3_key=s3_key
            )
        return DevicePhotoType.from_model(photo)

    @strawberry.mutation
    def create_quick_service_order(self, info: strawberry.Info, input: CreateQuickServiceInput) -> RepairOrderType:
        """Registra un Servicio Rápido / Limpieza en curso (EN_PROCESO) sin bloquear Recepción."""
        user = require_auth(info)
        assert_cash_session_open()

        clean_name = input.client_name.strip()
        clean_ci = input.client_ci.strip()
        if not clean_name or not clean_ci:
            raise ValueError("Debes ingresar el Nombre del Cliente y su Carnet de Identidad (CI).")
        if not input.brand.strip() or not input.model.strip():
            raise ValueError("Debes ingresar la Marca y el Modelo del dispositivo.")
        if input.estimated_total < 0 or input.item_cost < 0 or input.item_price < 0:
            raise ValueError("Los montos no pueden ser negativos.")

        now = timezone.now()

        with transaction.atomic():
            # Buscar cliente existente por CI para evitar duplicados, o crear nuevo sin teléfono todavía
            client = Client.objects.filter(ci__iexact=clean_ci).first()
            if not client:
                client = Client.objects.create(
                    full_name=clean_name,
                    ci=clean_ci,
                    phone_primary=""
                )
            elif not client.full_name:
                client.full_name = clean_name
                client.save(update_fields=['full_name'])

            device = Device.objects.create(
                brand=input.brand.strip(),
                model=input.model.strip(),
                physical_condition=[]
            )

            session = None
            ticket_number = None
            if input.photo_session_token:
                session = (
                    PhotoUploadSession.objects.select_for_update()
                    .filter(token=input.photo_session_token)
                    .first()
                )
                if (
                    session
                    and session.reserved_ticket_number
                    and not RepairOrder.objects.filter(ticket_number=session.reserved_ticket_number).exists()
                ):
                    ticket_number = session.reserved_ticket_number

            if not ticket_number:
                ticket_number = _allocate_next_ticket_number(now)

            issue_txt = input.service_description.strip() or "Servicio Rápido"
            if input.notes and input.notes.strip():
                issue_txt = f"{issue_txt} — {input.notes.strip()}"

            order = RepairOrder.objects.create(
                ticket_number=ticket_number,
                client=client,
                device=device,
                issue_description=issue_txt,
                authorized_work=input.service_description.strip(),
                estimated_total=Decimal(str(input.estimated_total)),
                status=RepairOrder.Status.EN_PROCESO,
                is_quick_service=True,
                warranty=RepairOrder.WarrantyPeriod.NO_WARRANTY,
                received_by=user,
                repaired_by=user,
            )

            # Registrar accesorio/componente si se seleccionó Propia Caseta o Otra Caseta
            if input.item_source_type in ('INTERNAL', 'EXTERNAL'):
                is_ext = input.item_source_type == 'EXTERNAL'
                item_cost_dec = Decimal(str(input.item_cost or 0))
                item_price_dec = Decimal(str(input.item_price or 0))
                product = Product.objects.select_for_update().filter(id=input.product_id).first() if (not is_ext and input.product_id) else None
                supplier = Supplier.objects.filter(id=input.supplier_id).first() if (is_ext and input.supplier_id) else None

                if product and product.is_stock_managed:
                    if product.stock < 1:
                        raise ValueError(f"Sin stock disponible para '{product.name}'.")
                    product.stock -= 1
                    product.save(update_fields=['stock'])

                effective_is_paid = bool(input.item_is_paid) if is_ext else False
                RepairPartItem.objects.create(
                    repair_order=order,
                    source_type=RepairPartItem.SourceType.EXTERNAL if is_ext else RepairPartItem.SourceType.INTERNAL,
                    product=product,
                    supplier=supplier,
                    name=(input.item_name or (product.name if product else input.service_description)).strip(),
                    cost=item_cost_dec,
                    price=item_price_dec,
                    payment_method=input.item_payment_method if input.item_payment_method in ('EFECTIVO', 'QR') else 'EFECTIVO',
                    is_paid=effective_is_paid,
                    paid_at=now if effective_is_paid else None,
                    paid_by=user if effective_is_paid else None,
                    adds_to_total=False,
                )

                if is_ext:
                    order.cost_cash_out = item_cost_dec
                    order.save(update_fields=['cost_cash_out'])

            if session:
                session.status = PhotoUploadSession.Status.COMPLETO
                session.reserved_ticket_number = None
                session.expires_at = now
                session.save(update_fields=['status', 'reserved_ticket_number', 'expires_at'])

        order = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'device__photos').get(id=order.id)
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def complete_quick_service_order(
        self,
        info: strawberry.Info,
        ticket_number: str,
        total_price: float,
        payment_cash: float = 0.0,
        payment_qr: float = 0.0,
    ) -> RepairOrderType:
        """Cobra y finaliza un Servicio Rápido en curso -> ENTREGADO_REPARADO."""
        user = require_auth(info)
        assert_cash_session_open()

        if total_price < 0 or payment_cash < 0 or payment_qr < 0:
            raise ValueError("Los montos de cobro no pueden ser negativos.")

        now = timezone.now()
        with transaction.atomic():
            order = RepairOrder.objects.select_for_update().select_related('client', 'device').prefetch_related('parts').get(ticket_number=ticket_number)
            if order.status in (RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO):
                raise ValueError("Esta orden ya fue cerrada previamente.")

            total_dec = Decimal(str(total_price))
            cash_dec = Decimal(str(payment_cash))
            qr_dec = Decimal(str(payment_qr))
            if (cash_dec + qr_dec) < total_dec:
                raise ValueError(f"El monto cobrado (Bs. {cash_dec + qr_dec}) es menor al total (Bs. {total_dec}).")

            change_dec = (cash_dec + qr_dec) - total_dec
            ext_cost = sum((p.cost for p in order.parts.all() if p.source_type == RepairPartItem.SourceType.EXTERNAL), Decimal("0"))
            int_cost = sum((p.cost for p in order.parts.all() if p.source_type == RepairPartItem.SourceType.INTERNAL), Decimal("0"))

            order.estimated_total = total_dec
            order.final_payment_cash = cash_dec
            order.final_payment_qr = qr_dec
            order.change_amount = change_dec
            order.change_method = 'EFECTIVO'
            order.cost_cash_out = ext_cost
            order.profit = total_dec - (ext_cost + int_cost)
            order.status = RepairOrder.Status.ENTREGADO_REPARADO
            order.ready_at = order.ready_at or now
            order.delivered_at = now
            order.delivered_by = user
            order.repaired_by = order.repaired_by or user
            order.save()

        order = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'device__photos').get(id=order.id)
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def dismiss_quick_service_order(
        self,
        info: strawberry.Info,
        ticket_number: str,
        reason: Optional[str] = None,
    ) -> RepairOrderType:
        """Cierra un Servicio Rápido sin solución ni cobro, devolviendo stock interno si aplica."""
        user = require_auth(info)
        now = timezone.now()
        with transaction.atomic():
            order = RepairOrder.objects.select_for_update().select_related('client', 'device').prefetch_related('parts__product').get(ticket_number=ticket_number)
            if order.status in (RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO):
                raise ValueError("Esta orden ya fue cerrada previamente.")

            # Devolver stock interno y limpiar el ítem interno huérfano si se descontó algún accesorio propio
            for p in list(order.parts.all()):
                if p.source_type == RepairPartItem.SourceType.INTERNAL:
                    if p.product and p.product.is_stock_managed:
                        p.product.stock += 1
                        p.product.save(update_fields=['stock'])
                    p.delete()

            order.estimated_total = Decimal("0")
            order.profit = Decimal("0")
            order.status = RepairOrder.Status.ENTREGADO_SIN_REPARAR
            order.ready_at = order.ready_at or now
            order.delivered_at = now
            order.delivered_by = user
            if reason and reason.strip():
                order.tech_observations = reason.strip()[:255]
            order.save()

        order = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'device__photos').get(id=order.id)
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def convert_quick_service_to_normal(self, info: strawberry.Info, input: ConvertQuickServiceInput) -> RepairOrderType:
        """Convierte un Servicio Rápido abierto en una Orden Normal completa (DIAGNOSTICO) manteniendo el mismo #PF."""
        user = require_auth(info)
        assert_cash_session_open()

        if not input.client_phone.strip():
            raise ValueError("Debes ingresar el número de teléfono/WhatsApp del cliente para ingresar el equipo a taller.")
        if input.estimated_total < 0 or input.deposit_cash < 0 or input.deposit_qr < 0:
            raise ValueError("Los montos no pueden ser negativos.")

        now = timezone.now()
        with transaction.atomic():
            order = RepairOrder.objects.select_for_update().select_related('client', 'device').get(ticket_number=input.ticket_number)
            if order.status in (RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR, RepairOrder.Status.DECLARADO_ABANDONO):
                raise ValueError("No se puede convertir una orden ya cerrada.")

            # Actualizar datos completos del cliente
            client = order.client
            client.phone_primary = input.client_phone.strip()
            if input.client_phone_reference is not None and input.client_phone_reference.strip():
                client.phone_reference = input.client_phone_reference.strip()
            if input.client_address is not None and input.client_address.strip():
                client.address = input.client_address.strip()
            client.save()

            # Actualizar datos completos del dispositivo
            device = order.device
            device.brand = input.brand.strip()
            device.model = input.model.strip()
            device.color = input.color
            device.imei = input.imei
            device.passcode = input.passcode
            device.physical_condition = input.physical_condition or []
            device.save()

            # Adjuntar fotos de la sesión si se tomaron
            if input.photo_session_token:
                session = PhotoUploadSession.objects.select_for_update().filter(token=input.photo_session_token).first()
                if session:
                    session.photos.all().update(device=device)
                    session.status = PhotoUploadSession.Status.COMPLETO
                    session.reserved_ticket_number = None
                    session.expires_at = now
                    session.save(update_fields=['status', 'reserved_ticket_number', 'expires_at'])

            deposit_cash = Decimal(str(input.deposit_cash or 0))
            deposit_qr = Decimal(str(input.deposit_qr or 0))
            promise_date = None
            if input.delivery_promise_date:
                try:
                    promise_date = datetime.strptime(input.delivery_promise_date, "%Y-%m-%d").date()
                except Exception:
                    pass

            order.issue_description = input.issue_description.strip() or order.issue_description
            order.authorized_work = (input.authorized_work or "").strip()
            order.estimated_total = Decimal(str(input.estimated_total or 0))
            order.deposit_cash = deposit_cash
            order.deposit_qr = deposit_qr
            order.deposit_date = now if (deposit_cash + deposit_qr) > 0 else None
            order.delivery_promise_date = promise_date
            order.warranty = RepairOrder.WarrantyPeriod.THREE_WEEKS
            order.is_quick_service = False
            order.status = RepairOrder.Status.DIAGNOSTICO
            order.diagnosed_by = user
            order.save()

        order = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'device__photos').get(id=order.id)
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def create_warranty_claim_order(self, info: strawberry.Info, input: CreateWarrantyClaimInput) -> RepairOrderType:
        """Crea una orden de reingreso por garantía vinculada a la orden original (clonando Device para no pisar fotos previas)."""
        user = require_auth(info)
        assert_cash_session_open()

        parent = RepairOrder.objects.select_related('client', 'device').filter(
            ticket_number=input.parent_ticket_number.strip()
        ).first()
        if not parent:
            raise ValueError(f"No se encontró la orden original '{input.parent_ticket_number}'.")

        active_claim = RepairOrder.objects.filter(parent_order=parent).exclude(
            status__in=[
                RepairOrder.Status.ENTREGADO_REPARADO,
                RepairOrder.Status.ENTREGADO_SIN_REPARAR,
                RepairOrder.Status.DECLARADO_ABANDONO,
            ]
        ).first()
        if active_claim:
            raise ValueError(
                f"Ya existe un reingreso por garantía activo (#{active_claim.ticket_number}) para la orden #{parent.ticket_number}."
            )

        clean_issue = (input.issue_description or "").strip()
        if not clean_issue:
            raise ValueError("Debes describir el problema reportado por el cliente para el reingreso por garantía.")

        now = timezone.now()
        with transaction.atomic():
            orig_dev = parent.device
            phys_flags = []
            if not input.check_no_crack:
                phys_flags.append("Presenta fisura / rotura al reingresar")
            if not input.check_no_impact:
                phys_flags.append("Presenta golpes al reingresar")
            if not input.check_no_moisture:
                phys_flags.append("Presenta señales de humedad al reingresar")

            new_device = Device.objects.create(
                brand=orig_dev.brand,
                model=orig_dev.model,
                color=orig_dev.color,
                imei=orig_dev.imei,
                imei_printed=orig_dev.imei_printed,
                passcode=(input.passcode.strip() if input.passcode and input.passcode.strip() else orig_dev.passcode),
                physical_condition=phys_flags,
            )

            session = None
            ticket_number = None
            if input.photo_session_token:
                session = (
                    PhotoUploadSession.objects.select_for_update()
                    .filter(token=input.photo_session_token)
                    .first()
                )
                if (
                    session
                    and session.reserved_ticket_number
                    and not RepairOrder.objects.filter(ticket_number=session.reserved_ticket_number).exists()
                ):
                    ticket_number = session.reserved_ticket_number

            if not ticket_number:
                ticket_number = _allocate_next_ticket_number(now)

            order = RepairOrder.objects.create(
                ticket_number=ticket_number,
                client=parent.client,
                device=new_device,
                parent_order=parent,
                is_warranty_claim=True,
                warranty_check_no_crack=bool(input.check_no_crack),
                warranty_check_no_impact=bool(input.check_no_impact),
                warranty_check_no_moisture=bool(input.check_no_moisture),
                issue_description=clean_issue,
                authorized_work="",
                estimated_total=Decimal("0"),
                status=RepairOrder.Status.DIAGNOSTICO,
                warranty=parent.warranty,
                warranty_expires_at=parent.warranty_expires_at,
                received_by=user,
                diagnosed_by=user,
            )

            if session:
                session.photos.all().update(device=new_device)
                session.status = PhotoUploadSession.Status.COMPLETO
                session.reserved_ticket_number = None
                session.expires_at = now
                session.save(update_fields=['status', 'reserved_ticket_number', 'expires_at'])

        order = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'parent_order__parts', 'parent_order__parts__supplier', 'device__photos').get(id=order.id)
        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def resolve_warranty_claim(self, info: strawberry.Info, input: ResolveWarrantyClaimInput) -> RepairOrderType:
        """Resuelve un reingreso por garantía: COVERED (Bs.0), NEW_WORK (con opción 50% desc.), REFUND o RETURN."""
        user = require_auth(info)
        res_mode = (input.resolution or "").strip().upper()
        if res_mode not in ("COVERED", "NEW_WORK", "REFUND", "RETURN"):
            raise ValueError("Resolución de garantía no válida. Usa COVERED, NEW_WORK, REFUND o RETURN.")

        if res_mode == "REFUND":
            assert_cash_session_open()

        now = timezone.now()
        with transaction.atomic():
            order = RepairOrder.objects.select_for_update(of=('self',)).select_related('client', 'device', 'parent_order').get(
                ticket_number=input.ticket_number
            )
            if order.status in (
                RepairOrder.Status.ENTREGADO_REPARADO,
                RepairOrder.Status.ENTREGADO_SIN_REPARAR,
                RepairOrder.Status.DECLARADO_ABANDONO,
            ):
                raise PermissionError("Esta orden ya fue cerrada previamente.")

            if input.warranty_claim_reason:
                order.warranty_claim_reason = input.warranty_claim_reason.strip()
            if input.technician_notes is not None:
                order.technician_notes = input.technician_notes.strip()
            if input.authorized_work is not None:
                order.authorized_work = input.authorized_work.strip()
            order.diagnosed_by = user

            parent = order.parent_order

            if res_mode == "COVERED":
                order.estimated_total = Decimal("0")
                order.status = RepairOrder.Status.EN_PROCESO
                order.repaired_by = user
                order.save()

            elif res_mode == "NEW_WORK":
                new_total = Decimal(str(input.new_estimated_total or 0))
                if new_total <= 0:
                    raise ValueError("Para Nuevo Trabajo (fuera de garantía) debes ingresar un presupuesto mayor a Bs. 0.")
                order.estimated_total = new_total
                order.is_warranty_claim = False
                order.warranty_discount_applied = bool(input.apply_fifty_percent_discount)
                if input.apply_fifty_percent_discount:
                    note_tag = " [50% descuento aplicado por garantía previa]"
                    if note_tag not in (order.authorized_work or ""):
                        order.authorized_work = ((order.authorized_work or "") + note_tag).strip()
                if input.delivery_promise_date and input.delivery_promise_date.strip():
                    try:
                        order.delivery_promise_date = datetime.strptime(input.delivery_promise_date.strip(), "%Y-%m-%d").date()
                    except Exception:
                        pass
                order.status = RepairOrder.Status.ESPERA_CLIENTE
                order.save()

            elif res_mode == "REFUND":
                ref_dec = Decimal(str(input.refund_amount or 0))
                if ref_dec <= 0:
                    raise ValueError("Debes ingresar un monto de reembolso mayor a Bs. 0.")
                if parent and ref_dec > parent.total_collected:
                    raise ValueError(
                        f"El reembolso (Bs. {ref_dec:.2f}) no puede superar el monto cobrado en la orden original (Bs. {parent.total_collected:.2f})."
                    )
                norm_method = "QR" if (input.refund_method or "").upper() == "QR" else "EFECTIVO"
                order.warranty_refund_amount = ref_dec
                order.warranty_refund_method = norm_method
                order.estimated_total = Decimal("0")
                order.warranty = RepairOrder.WarrantyPeriod.NO_WARRANTY
                order.warranty_expires_at = None
                order.status = RepairOrder.Status.ENTREGADO_SIN_REPARAR
                order.ready_at = order.ready_at or now
                order.delivered_at = now
                order.delivered_by = user
                order.save()

                if parent:
                    parent.warranty = RepairOrder.WarrantyPeriod.NO_WARRANTY
                    parent.warranty_expires_at = None
                    parent.save(update_fields=['warranty', 'warranty_expires_at'])

            elif res_mode == "RETURN":
                order.estimated_total = Decimal("0")
                order.status = RepairOrder.Status.ENTREGADO_SIN_REPARAR
                order.ready_at = order.ready_at or now
                order.delivered_at = now
                order.delivered_by = user
                if input.void_parent_warranty:
                    order.warranty = RepairOrder.WarrantyPeriod.NO_WARRANTY
                    order.warranty_expires_at = None
                    if parent:
                        parent.warranty = RepairOrder.WarrantyPeriod.NO_WARRANTY
                        parent.warranty_expires_at = None
                        parent.save(update_fields=['warranty', 'warranty_expires_at'])
                order.save()

        order = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'parent_order__parts', 'parent_order__parts__supplier', 'device__photos').get(id=order.id)
        return RepairOrderType.from_model(order)

    # =========================================================================
    # FIRMAS DIGITALES (OFICIAL ÚNICA DEL TALLER + FIRMA CLIENTE EN ENTREGA)
    # =========================================================================
    @strawberry.mutation
    def save_official_workshop_signature(
        self,
        info: strawberry.Info,
        image_base64: str,
        signer_name: Optional[str] = None,
    ) -> OfficialSignatureType:
        """Guarda o actualiza la firma oficial única del taller (solo Administrador)."""
        user = require_auth(info)
        if not (user.is_admin() or user.has_perm_code("seguridad.usuarios.ver")):
            raise PermissionError("Solo el Administrador puede configurar la firma oficial del taller.")

        s3_key = "signatures/official_workshop_signature.png"
        _, public_url = upload_signature_base64(image_base64, s3_key)
        now = timezone.now()

        ws = WorkshopSetting.get_solo()
        ws.official_signature_s3_key = s3_key
        ws.official_signature_updated_at = now
        if signer_name is not None and signer_name.strip():
            ws.official_signer_name = signer_name.strip()[:120]
        ws.save()

        return OfficialSignatureType(
            has_signature=True,
            signature_url=public_url,
            signer_name=ws.official_signer_name or "Firma del Técnico",
            updated_at=now.isoformat(),
        )

    @strawberry.mutation
    def delete_official_workshop_signature(self, info: strawberry.Info) -> OfficialSignatureType:
        """Elimina físicamente la firma oficial del taller de MinIO (solo Administrador)."""
        user = require_auth(info)
        if not (user.is_admin() or user.has_perm_code("seguridad.usuarios.ver")):
            raise PermissionError("Solo el Administrador puede eliminar la firma oficial del taller.")

        ws = WorkshopSetting.get_solo()
        if ws.official_signature_s3_key:
            delete_s3_photo(ws.official_signature_s3_key)
        ws.official_signature_s3_key = None
        ws.official_signature_updated_at = None
        ws.save(update_fields=['official_signature_s3_key', 'official_signature_updated_at'])

        return OfficialSignatureType(
            has_signature=False,
            signature_url=None,
            signer_name=ws.official_signer_name or "Firma del Técnico",
            updated_at=None,
        )

    @strawberry.mutation
    def create_order_signature_token(
        self,
        info: strawberry.Info,
        ticket_number: str,
        force_new: bool = False,
    ) -> SignatureRequestType:
        """Genera (o rota si force_new=True) el token de firma remota para mostrar QR desde Entrega y Cobro."""
        require_auth(info)
        order = RepairOrder.objects.select_related('client', 'device').get(ticket_number=ticket_number)
        if force_new or not order.signature_token:
            order.signature_token = uuid.uuid4().hex
            order.save(update_fields=['signature_token'])
        return SignatureRequestType.from_order(order)

    @strawberry.mutation
    def clear_order_client_signature(self, info: strawberry.Info, ticket_number: str) -> RepairOrderType:
        """Elimina físicamente la firma anterior del cliente, invalida el QR previo y regenera el Recibo PDF."""
        require_auth(info)
        order = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'device__photos').get(ticket_number=ticket_number)

        if order.client_signature_s3_key:
            delete_s3_photo(order.client_signature_s3_key)

        order.client_signature_s3_key = None
        order.client_signed_at = None
        order.signature_token = uuid.uuid4().hex  # Invalida cualquier enlace/QR anterior
        order.save(update_fields=['client_signature_s3_key', 'client_signed_at', 'signature_token'])

        try:
            generate_repair_invoice_pdf(order)
            order.refresh_from_db()
        except Exception as e:
            print(f"Aviso regenerando PDF tras quitar firma cliente ({order.ticket_number}): {e}")

        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def push_order_to_signature_kiosk(self, info: strawberry.Info, ticket_number: str) -> SignatureRequestType:
        """Envía una orden a la pantalla dedicada de firma en mostrador (/firma-mostrador)."""
        require_auth(info)
        order = RepairOrder.objects.select_related('client', 'device').get(ticket_number=ticket_number)
        if not order.signature_token:
            order.signature_token = uuid.uuid4().hex
            order.save(update_fields=['signature_token'])
        ws = WorkshopSetting.get_solo()
        ws.active_kiosk_order = order
        ws.active_kiosk_pushed_at = timezone.now()
        ws.save(update_fields=['active_kiosk_order', 'active_kiosk_pushed_at'])
        return SignatureRequestType.from_order(order)

    @strawberry.mutation
    def clear_signature_kiosk(self, info: strawberry.Info) -> bool:
        """Limpia la orden activa en la pantalla dedicada de firma en mostrador."""
        require_auth(info)
        ws = WorkshopSetting.get_solo()
        ws.active_kiosk_order = None
        ws.active_kiosk_pushed_at = None
        ws.save(update_fields=['active_kiosk_order', 'active_kiosk_pushed_at'])
        return True

    @strawberry.mutation
    def save_order_client_signature(
        self,
        info: strawberry.Info,
        ticket_number: str,
        image_base64: str,
    ) -> RepairOrderType:
        """Guarda la firma digital del cliente desde la misma pantalla y regenera el Recibo PDF."""
        require_auth(info)
        order = RepairOrder.objects.select_related(
            'client', 'device', 'supplier', 'parent_order', 'received_by', 'diagnosed_by', 'repaired_by', 'delivered_by'
        ).prefetch_related('parts', 'device__photos').get(ticket_number=ticket_number)

        s3_key = f"signatures/orders/{order.ticket_number}_client.png"
        upload_signature_base64(image_base64, s3_key)
        order.client_signature_s3_key = s3_key
        order.client_signed_at = timezone.now()
        order.save(update_fields=['client_signature_s3_key', 'client_signed_at'])

        # Limpiar kiosco si esta orden era la activa
        ws = WorkshopSetting.get_solo()
        if ws.active_kiosk_order_id == order.id:
            ws.active_kiosk_order = None
            ws.active_kiosk_pushed_at = None
            ws.save(update_fields=['active_kiosk_order', 'active_kiosk_pushed_at'])

        # Regenerar Recibo PDF automáticamente con ambas firmas incrustadas
        try:
            generate_repair_invoice_pdf(order)
            order.refresh_from_db()
        except Exception as e:
            print(f"Aviso regenerando PDF tras firma cliente ({order.ticket_number}): {e}")

        return RepairOrderType.from_model(order)

    @strawberry.mutation
    def submit_remote_client_signature(
        self,
        token: str,
        image_base64: str,
    ) -> SignatureRequestType:
        """Mutación pública (sin login) usada por /firma/:token y /firma-mostrador para firmar."""
        clean = (token or "").strip()
        if not clean:
            raise ValueError("Token de firma no válido.")
        order = RepairOrder.objects.select_related('client', 'device').prefetch_related('parts').filter(
            signature_token=clean
        ).first()
        if not order:
            raise ValueError("Enlace de firma expirado o no encontrado.")

        s3_key = f"signatures/orders/{order.ticket_number}_client.png"
        upload_signature_base64(image_base64, s3_key)
        order.client_signature_s3_key = s3_key
        order.client_signed_at = timezone.now()
        order.save(update_fields=['client_signature_s3_key', 'client_signed_at'])

        ws = WorkshopSetting.get_solo()
        if ws.active_kiosk_order_id == order.id:
            ws.active_kiosk_order = None
            ws.active_kiosk_pushed_at = None
            ws.save(update_fields=['active_kiosk_order', 'active_kiosk_pushed_at'])

        try:
            generate_repair_invoice_pdf(order)
            order.refresh_from_db()
        except Exception as e:
            print(f"Aviso regenerando PDF tras firma remota ({order.ticket_number}): {e}")

        return SignatureRequestType.from_order(order)

    @strawberry.mutation
    def render_receipt_image(self, info: strawberry.Info, ticket_number: str) -> str:
        """Renderiza al vuelo el Recibo PDF de la orden como imagen PNG Base64 (0 bytes extra en MinIO)."""
        require_auth(info)
        order = RepairOrder.objects.select_related('client', 'device').prefetch_related('parts').get(
            ticket_number=ticket_number
        )
        return render_receipt_png_base64(order, dpi=180)
