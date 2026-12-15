import strawberry
from typing import Optional, List
from decimal import Decimal
from datetime import datetime, date, timedelta
from django.utils import timezone
from django.db import transaction
from django.db.models import Sum, Q
from .models import Sale, SaleItem, CashClose, CashSession, CashMovement, assert_cash_session_open
from inventory.models import Product
from workshop.models import RepairOrder, RepairPartItem
from core.auth_graphql import get_user_from_jwt, require_auth, require_perm

def parse_date_range(start_str: Optional[str], end_str: Optional[str]):
    now = timezone.now()
    if start_str:
        try:
            start_d = datetime.strptime(start_str.strip(), "%Y-%m-%d").date()
            start_dt = timezone.make_aware(datetime.combine(start_d, datetime.min.time()))
        except Exception:
            start_dt = now - timedelta(days=30)
    else:
        start_dt = now - timedelta(days=30)

    if end_str:
        try:
            end_d = datetime.strptime(end_str.strip(), "%Y-%m-%d").date()
            end_dt = timezone.make_aware(datetime.combine(end_d, datetime.max.time()))
        except Exception:
            end_dt = now
    else:
        end_dt = now
    return start_dt, end_dt

@strawberry.type
class LedgerEntryType:
    id: str
    timestamp: str
    entry_type: str
    concept: str
    reference_code: str
    cash_in: float
    qr_in: float
    cash_out: float
    qr_out: float
    net_amount: float
    user_or_tech: str
    notes: Optional[str] = None

@strawberry.type
class LedgerSummaryType:
    total_cash_in: float
    total_qr_in: float
    total_cash_out: float
    total_qr_out: float
    total_revenue: float
    total_expenses: float
    net_cash: float
    net_qr: float
    net_profit: float
    total_entries_count: int

@strawberry.type
class AccountingLedgerType:
    start_date: str
    end_date: str
    summary: LedgerSummaryType
    entries: List[LedgerEntryType]

@strawberry.type
class SaleItemType:
    id: int
    item_name: str
    is_manual_entry: bool
    custom_name: Optional[str]
    quantity: int
    unit_price: float
    unit_cost: float
    subtotal: float

    @classmethod
    def from_model(cls, it: SaleItem) -> "SaleItemType":
        return cls(
            id=it.id,
            item_name=it.item_name,
            is_manual_entry=it.is_manual_entry,
            custom_name=it.custom_name,
            quantity=it.quantity,
            unit_price=float(it.unit_price),
            unit_cost=float(it.unit_cost),
            subtotal=float(it.subtotal)
        )

@strawberry.type
class SaleType:
    id: int
    user_name: str
    payment_cash: float
    payment_qr: float
    discount: float
    discount_notes: Optional[str]
    total: float
    receipt_minio_key: Optional[str]
    created_at: str
    items: List[SaleItemType]

    @classmethod
    def from_model(cls, s: Sale) -> "SaleType":
        return cls(
            id=s.id,
            user_name=s.user.username if s.user else "Anónimo",
            payment_cash=float(s.payment_cash),
            payment_qr=float(s.payment_qr),
            discount=float(getattr(s, 'discount', 0) or 0),
            discount_notes=getattr(s, 'discount_notes', None),
            total=float(s.total),
            receipt_minio_key=s.receipt_minio_key,
            created_at=s.created_at.isoformat() if s.created_at else "",
            items=[SaleItemType.from_model(it) for it in s.items.all()]
        )

@strawberry.type
class CashCloseType:
    id: int
    date: str
    initial_cash: float
    sales_cash: float
    sales_qr: float
    repairs_cash: float
    repairs_qr: float
    expenses_cash: float
    deposit_refunds_cash: float
    expected_cash: float
    actual_cash: float
    difference: float
    expected_qr_total: float
    receipt_minio_key: Optional[str]
    closed_by_name: str
    created_at: str

    @classmethod
    def from_model(cls, c: CashClose) -> "CashCloseType":
        return cls(
            id=c.id,
            date=c.date.isoformat() if c.date else "",
            initial_cash=float(c.initial_cash),
            sales_cash=float(c.sales_cash),
            sales_qr=float(c.sales_qr),
            repairs_cash=float(c.repairs_cash),
            repairs_qr=float(c.repairs_qr),
            expenses_cash=float(c.expenses_cash),
            deposit_refunds_cash=float(c.deposit_refunds_cash),
            expected_cash=float(c.expected_cash),
            actual_cash=float(c.actual_cash),
            difference=float(c.difference),
            expected_qr_total=float(c.expected_qr_total),
            receipt_minio_key=c.receipt_minio_key,
            closed_by_name=c.closed_by.username if c.closed_by else "Sistema",
            created_at=c.created_at.isoformat() if c.created_at else ""
        )

@strawberry.type
class CashSessionType:
    id: int
    status: str
    opened_at: str
    opened_by_name: str
    initial_cash: float
    initial_qr: float
    notes: Optional[str]
    closed_at: Optional[str]
    closed_by_name: Optional[str]
    close_notes: Optional[str]
    sales_cash: float
    sales_qr: float
    repairs_cash: float
    repairs_qr: float
    expenses_cash: float
    manual_expenses_cash: float
    expenses_qr: float
    manual_expenses_qr: float
    deposit_refunds_cash: float
    deposit_refunds_qr: float
    change_qr_out: float
    expected_cash: float
    actual_cash: float
    difference: float
    expected_qr_total: float
    actual_qr: float
    difference_qr: float
    receipt_minio_key: Optional[str]

    @classmethod
    def from_model(cls, s: CashSession) -> "CashSessionType":
        return cls(
            id=s.id,
            status=s.status,
            opened_at=s.opened_at.isoformat() if s.opened_at else "",
            opened_by_name=s.opened_by.username if s.opened_by else "Sistema",
            initial_cash=float(s.initial_cash),
            initial_qr=float(getattr(s, 'initial_qr', 0) or 0),
            notes=s.notes,
            closed_at=s.closed_at.isoformat() if s.closed_at else None,
            closed_by_name=s.closed_by.username if s.closed_by else None,
            close_notes=s.close_notes,
            sales_cash=float(s.sales_cash),
            sales_qr=float(s.sales_qr),
            repairs_cash=float(s.repairs_cash),
            repairs_qr=float(s.repairs_qr),
            expenses_cash=float(s.expenses_cash),
            manual_expenses_cash=float(getattr(s, 'manual_expenses_cash', 0) or 0),
            expenses_qr=float(getattr(s, 'expenses_qr', 0) or 0),
            manual_expenses_qr=float(getattr(s, 'manual_expenses_qr', 0) or 0),
            deposit_refunds_cash=float(s.deposit_refunds_cash),
            deposit_refunds_qr=float(getattr(s, 'deposit_refunds_qr', 0) or 0),
            change_qr_out=float(getattr(s, 'change_qr_out', 0) or 0),
            expected_cash=float(s.expected_cash),
            actual_cash=float(s.actual_cash),
            difference=float(s.difference),
            expected_qr_total=float(s.expected_qr_total),
            actual_qr=float(getattr(s, 'actual_qr', 0) or 0),
            difference_qr=float(getattr(s, 'difference_qr', 0) or 0),
            receipt_minio_key=s.receipt_minio_key
        )


@strawberry.type
class CashMovementType:
    id: int
    cash_session_id: int
    movement_type: str
    payment_method: str
    amount: float
    description: str
    created_by_name: str
    created_at: str

    @classmethod
    def from_model(cls, m: CashMovement) -> "CashMovementType":
        return cls(
            id=m.id,
            cash_session_id=m.cash_session_id,
            movement_type=m.movement_type,
            payment_method=m.payment_method,
            amount=float(m.amount),
            description=m.description,
            created_by_name=m.created_by.username if m.created_by else "Sistema",
            created_at=m.created_at.isoformat() if m.created_at else "",
        )


@strawberry.type
class DrawerSummaryType:
    date: str
    initial_cash: float
    initial_qr: float
    today_sales_cash: float
    today_sales_qr: float
    today_repairs_cash: float
    today_repairs_qr: float
    today_expenses_cash: float
    today_expenses_qr: float
    today_movements_expenses_cash: float
    today_movements_expenses_qr: float
    today_transfer_qr_to_cash: float
    today_transfer_cash_to_qr: float
    today_refunds_cash: float
    today_refunds_qr: float
    today_change_qr: float
    expected_drawer_cash: float
    expected_bank_qr: float

@strawberry.input
class SaleItemInput:
    product_id: Optional[int] = None
    is_manual_entry: bool = False
    custom_name: Optional[str] = None
    save_to_catalog: bool = False
    quantity: int = 1
    unit_price: float = 0.0
    unit_cost: float = 0.0

@strawberry.input
class CreateSaleInput:
    payment_cash: float
    payment_qr: float
    items: List[SaleItemInput]
    discount: float = 0.0
    discount_notes: Optional[str] = None
    receipt_minio_key: Optional[str] = None

@strawberry.input
class CreateCashCloseInput:
    initial_cash: float
    actual_cash: float
    expenses_cash: float = 0.0
    receipt_minio_key: Optional[str] = None

@strawberry.type
class SalesQuery:
    @strawberry.field
    def current_cash_session(self, info: strawberry.Info) -> Optional[CashSessionType]:
        require_auth(info)
        session = CashSession.get_active_session()
        if not session:
            return None
        return CashSessionType.from_model(session)

    @strawberry.field
    def cash_sessions(self, info: strawberry.Info, limit: Optional[int] = 30) -> List[CashSessionType]:
        require_auth(info)
        qs = CashSession.objects.select_related('opened_by', 'closed_by').all().order_by('-opened_at')[:limit]
        return [CashSessionType.from_model(s) for s in qs]

    @strawberry.field
    def cash_movements(self, info: strawberry.Info, session_id: Optional[int] = None) -> List[CashMovementType]:
        require_auth(info)
        if session_id:
            qs = CashMovement.objects.select_related('created_by').filter(cash_session_id=session_id).order_by('-created_at')
        else:
            active = CashSession.get_active_session()
            if not active:
                return []
            qs = CashMovement.objects.select_related('created_by').filter(cash_session=active).order_by('-created_at')
        return [CashMovementType.from_model(m) for m in qs]

    @strawberry.field
    def sales(self, info: strawberry.Info, limit: Optional[int] = 50) -> List[SaleType]:
        require_auth(info)
        qs = Sale.objects.select_related('user').prefetch_related('items').all().order_by('-created_at')[:limit]
        return [SaleType.from_model(s) for s in qs]

    @strawberry.field
    def cash_closes(self, info: strawberry.Info, limit: Optional[int] = 30) -> List[CashCloseType]:
        require_auth(info)
        qs = CashClose.objects.select_related('closed_by').all().order_by('-date')[:limit]
        return [CashCloseType.from_model(c) for c in qs]

    @strawberry.field
    def active_drawer_summary(
        self,
        info: strawberry.Info,
        initial_cash: Optional[float] = None,
        initial_qr: Optional[float] = None
    ) -> DrawerSummaryType:
        require_auth(info)
        today = timezone.localdate()
        active_session = CashSession.get_active_session()
        
        if active_session:
            start_dt = active_session.opened_at
            init_decimal = active_session.initial_cash if initial_cash is None else Decimal(str(initial_cash))
            init_qr_decimal = getattr(active_session, 'initial_qr', Decimal('0')) if initial_qr is None else Decimal(str(initial_qr))
        else:
            start_dt = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
            init_decimal = Decimal(str(initial_cash or 0))
            init_qr_decimal = Decimal(str(initial_qr or 0))

        # 1. Ventas del período de sesión
        today_sales = Sale.objects.filter(created_at__gte=start_dt)
        sales_cash = sum((s.payment_cash for s in today_sales), Decimal('0'))
        sales_qr = sum((s.payment_qr for s in today_sales), Decimal('0'))

        # 2. Taller - Señas ingresadas en la sesión
        today_repairs_deposits = RepairOrder.objects.filter(
            Q(deposit_date__gte=start_dt) |
            Q(deposit_date__isnull=True, created_at__gte=start_dt)
        ).filter(Q(deposit_cash__gt=0) | Q(deposit_qr__gt=0))
        deposits_cash = sum((r.deposit_cash for r in today_repairs_deposits), Decimal('0'))
        deposits_qr = sum((r.deposit_qr for r in today_repairs_deposits), Decimal('0'))

        # 3. Taller - Saldos finales cobrados en la sesión y Cambio entregado (Efectivo vs QR)
        today_deliveries = RepairOrder.objects.filter(delivered_at__gte=start_dt)
        deliveries_cash_gross = sum((r.final_payment_cash for r in today_deliveries), Decimal('0'))
        deliveries_qr = sum((r.final_payment_qr for r in today_deliveries), Decimal('0'))
        change_cash_out = sum(
            (r.change_amount for r in today_deliveries if getattr(r, 'change_amount', 0) > 0 and getattr(r, 'change_method', 'EFECTIVO') == 'EFECTIVO'),
            Decimal('0')
        )
        change_qr_out = sum(
            (r.change_amount for r in today_deliveries if getattr(r, 'change_amount', 0) > 0 and getattr(r, 'change_method', 'EFECTIVO') == 'QR'),
            Decimal('0')
        )
        deliveries_cash = deliveries_cash_gross - change_cash_out
        
        # 4. Taller - Devoluciones de seña y reembolsos por garantía (Efectivo vs QR)
        refunds_cash = sum(
            (r.deposit_refunded for r in today_deliveries if r.deposit_refunded > 0 and getattr(r, 'deposit_refund_method', 'EFECTIVO') == 'EFECTIVO'),
            Decimal('0')
        ) + sum(
            (r.warranty_refund_amount for r in today_deliveries if getattr(r, 'warranty_refund_amount', 0) > 0 and getattr(r, 'warranty_refund_method', 'EFECTIVO') == 'EFECTIVO'),
            Decimal('0')
        )
        refunds_qr = sum(
            (r.deposit_refunded for r in today_deliveries if r.deposit_refunded > 0 and getattr(r, 'deposit_refund_method', 'EFECTIVO') == 'QR'),
            Decimal('0')
        ) + sum(
            (r.warranty_refund_amount for r in today_deliveries if getattr(r, 'warranty_refund_amount', 0) > 0 and getattr(r, 'warranty_refund_method', 'EFECTIVO') == 'QR'),
            Decimal('0')
        )

        # 5. Compras de Repuestos a Casetas / Proveedores Externos PAGADAS en esta sesión (filtradas por paid_at)
        parts_session_qs = RepairPartItem.objects.filter(
            source_type=RepairPartItem.SourceType.EXTERNAL,
            is_paid=True,
            cost__gt=0,
        ).filter(
            Q(paid_at__gte=start_dt) | Q(paid_at__isnull=True, created_at__gte=start_dt)
        )
        expenses_cash = sum((p.cost for p in parts_session_qs if getattr(p, 'payment_method', 'EFECTIVO') == 'EFECTIVO'), Decimal('0'))
        expenses_qr = sum((p.cost for p in parts_session_qs if getattr(p, 'payment_method', 'EFECTIVO') == 'QR'), Decimal('0'))

        # 6. Movimientos de Caja Chica de la sesión activa (Gastos del Día y Traspasos QR <-> Efectivo)
        if active_session:
            session_movements = list(CashMovement.objects.filter(cash_session=active_session))
        else:
            session_movements = []

        mov_exp_cash = sum(
            (m.amount for m in session_movements if m.movement_type == CashMovement.MovementType.GASTO and m.payment_method == 'EFECTIVO'),
            Decimal('0')
        )
        mov_exp_qr = sum(
            (m.amount for m in session_movements if m.movement_type == CashMovement.MovementType.GASTO and m.payment_method == 'QR'),
            Decimal('0')
        )
        transfer_qr_to_cash = sum(
            (m.amount for m in session_movements if m.movement_type == CashMovement.MovementType.TRASPASO_QR_A_EFECTIVO),
            Decimal('0')
        )
        transfer_cash_to_qr = sum(
            (m.amount for m in session_movements if m.movement_type == CashMovement.MovementType.TRASPASO_EFECTIVO_A_QR),
            Decimal('0')
        )

        total_repairs_cash = deposits_cash + deliveries_cash
        total_repairs_qr = deposits_qr + deliveries_qr

        expected_cash = (init_decimal + sales_cash + total_repairs_cash + transfer_qr_to_cash) - (expenses_cash + mov_exp_cash + refunds_cash + transfer_cash_to_qr)
        expected_qr = (init_qr_decimal + sales_qr + total_repairs_qr + transfer_cash_to_qr) - (expenses_qr + mov_exp_qr + refunds_qr + change_qr_out + transfer_qr_to_cash)

        return DrawerSummaryType(
            date=today.isoformat(),
            initial_cash=float(init_decimal),
            initial_qr=float(init_qr_decimal),
            today_sales_cash=float(sales_cash),
            today_sales_qr=float(sales_qr),
            today_repairs_cash=float(total_repairs_cash),
            today_repairs_qr=float(total_repairs_qr),
            today_expenses_cash=float(expenses_cash),
            today_expenses_qr=float(expenses_qr),
            today_movements_expenses_cash=float(mov_exp_cash),
            today_movements_expenses_qr=float(mov_exp_qr),
            today_transfer_qr_to_cash=float(transfer_qr_to_cash),
            today_transfer_cash_to_qr=float(transfer_cash_to_qr),
            today_refunds_cash=float(refunds_cash),
            today_refunds_qr=float(refunds_qr),
            today_change_qr=float(change_qr_out),
            expected_drawer_cash=float(expected_cash),
            expected_bank_qr=float(expected_qr)
        )

    @strawberry.field
    def accounting_ledger(
        self,
        info: strawberry.Info,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None
    ) -> AccountingLedgerType:
        """Libro Contable General Inmutable: Consolida ingresos y egresos de mostrador y taller"""
        request = info.context.request
        user = get_user_from_jwt(request)
        if not user or not (user.is_admin() or user.has_perm_code("caja.movimientos.ver")):
            raise PermissionError("Acceso denegado: Se requiere rol de Administrador para auditar el Libro Contable General.")

        start_dt, end_dt = parse_date_range(start_date, end_date)
        entries: List[LedgerEntryType] = []

        # 1. Ventas de Mostrador (Sale)
        sales_qs = Sale.objects.filter(
            created_at__gte=start_dt,
            created_at__lte=end_dt
        ).select_related('user').prefetch_related('items')

        for s in sales_qs:
            c_in = float(s.payment_cash)
            q_in = float(s.payment_qr)
            entries.append(LedgerEntryType(
                id=f"SALE-{s.id}",
                timestamp=s.created_at.isoformat(),
                entry_type="VENTA_MOSTRADOR",
                concept=f"Venta de Mostrador POS #{s.id}",
                reference_code=f"VTA-{s.id}",
                cash_in=c_in,
                qr_in=q_in,
                cash_out=0.0,
                qr_out=0.0,
                net_amount=c_in + q_in,
                user_or_tech=s.user.username if s.user else "Cajero",
                notes=(
                    f"{s.items.count()} producto(s) • Desc: -Bs. {float(s.discount):.2f}"
                    + (f" ({s.discount_notes})" if getattr(s, 'discount_notes', None) else "")
                    if float(getattr(s, 'discount', 0) or 0) > 0
                    else f"{s.items.count()} producto(s)"
                )
            ))

        # 2. Señas de Taller (RepairOrder)
        deposits_qs = RepairOrder.objects.filter(
            Q(deposit_date__gte=start_dt, deposit_date__lte=end_dt) |
            Q(deposit_date__isnull=True, created_at__gte=start_dt, created_at__lte=end_dt)
        ).filter(
            Q(deposit_cash__gt=0) | Q(deposit_qr__gt=0)
        ).select_related('client', 'device', 'received_by')

        for r in deposits_qs:
            ts = r.deposit_date if r.deposit_date else r.created_at
            c_in = float(r.deposit_cash)
            q_in = float(r.deposit_qr)
            entries.append(LedgerEntryType(
                id=f"REP-DEP-{r.ticket_number}",
                timestamp=ts.isoformat(),
                entry_type="SEÑA_TALLER",
                concept=f"Seña Inicial - Orden {r.ticket_number} ({r.device.brand} {r.device.model} - {r.client.full_name})",
                reference_code=r.ticket_number,
                cash_in=c_in,
                qr_in=q_in,
                cash_out=0.0,
                qr_out=0.0,
                net_amount=c_in + q_in,
                user_or_tech=r.received_by.username if getattr(r, 'received_by', None) else "Recepción",
                notes=r.issue_description
            ))

        # 3. Liquidaciones Finales de Taller y Cambios Entregados (Efectivo / QR)
        deliveries_qs = RepairOrder.objects.filter(
            delivered_at__gte=start_dt,
            delivered_at__lte=end_dt
        ).filter(
            Q(final_payment_cash__gt=0) | Q(final_payment_qr__gt=0) | Q(change_amount__gt=0)
        ).select_related('client', 'device', 'delivered_by')

        for r in deliveries_qs:
            raw_c_in = float(r.final_payment_cash)
            raw_q_in = float(r.final_payment_qr)
            chg = float(getattr(r, 'change_amount', 0) or 0)
            chg_method = getattr(r, 'change_method', 'EFECTIVO') or 'EFECTIVO'
            base_note = r.technician_notes or "Entrega final de equipo reparado"
            delivery_actor = r.delivered_by.username if getattr(r, 'delivered_by', None) else "Taller / Entrega"

            if chg > 0 and chg_method == 'EFECTIVO' and raw_c_in >= chg:
                # Cambio entregado desde la misma gaveta sobre billete en efectivo: registrar ingreso neto en caja
                net_c_in = raw_c_in - chg
                if net_c_in > 0 or raw_q_in > 0:
                    entries.append(LedgerEntryType(
                        id=f"REP-FIN-{r.ticket_number}",
                        timestamp=r.delivered_at.isoformat(),
                        entry_type="ENTREGA_TALLER",
                        concept=f"Liquidación Final - Orden {r.ticket_number} ({r.device.brand} {r.device.model} - {r.client.full_name})",
                        reference_code=r.ticket_number,
                        cash_in=net_c_in,
                        qr_in=raw_q_in,
                        cash_out=0.0,
                        qr_out=0.0,
                        net_amount=net_c_in + raw_q_in,
                        user_or_tech=delivery_actor,
                        notes=f"Recibido Ef: Bs. {raw_c_in:.2f} | Cambio Ef: Bs. {chg:.2f} — {base_note}"
                    ))
            else:
                if raw_c_in > 0 or raw_q_in > 0:
                    chg_label = f" (Cambio de Bs. {chg:.2f} dado por {'QR / Banco' if chg_method == 'QR' else 'Efectivo'})" if chg > 0 else ""
                    entries.append(LedgerEntryType(
                        id=f"REP-FIN-{r.ticket_number}",
                        timestamp=r.delivered_at.isoformat(),
                        entry_type="ENTREGA_TALLER",
                        concept=f"Liquidación Final - Orden {r.ticket_number} ({r.device.brand} {r.device.model} - {r.client.full_name})",
                        reference_code=r.ticket_number,
                        cash_in=raw_c_in,
                        qr_in=raw_q_in,
                        cash_out=0.0,
                        qr_out=0.0,
                        net_amount=raw_c_in + raw_q_in,
                        user_or_tech=delivery_actor,
                        notes=f"{base_note}{chg_label}"
                    ))
                if chg > 0:
                    is_chg_qr = (chg_method == 'QR')
                    entries.append(LedgerEntryType(
                        id=f"REP-CHG-{r.ticket_number}",
                        timestamp=r.delivered_at.isoformat(),
                        entry_type="CAMBIO_CLIENTE",
                        concept=f"Cambio / Vuelto por {'QR / Banco' if is_chg_qr else 'Efectivo'} - Orden {r.ticket_number} ({r.client.full_name})",
                        reference_code=r.ticket_number,
                        cash_in=0.0,
                        qr_in=0.0,
                        cash_out=0.0 if is_chg_qr else chg,
                        qr_out=chg if is_chg_qr else 0.0,
                        net_amount=-chg,
                        user_or_tech=delivery_actor,
                        notes=f"Vuelto devuelto vía {'QR / Banco' if is_chg_qr else 'Efectivo'} sobre pago recibido de Bs. {(raw_c_in + raw_q_in):.2f}"
                    ))

        # 4. Compras de Repuestos a Casetas / Proveedores Externos PAGADAS (por fecha real de pago paid_at)
        parts_qs = RepairPartItem.objects.filter(
            source_type=RepairPartItem.SourceType.EXTERNAL,
            is_paid=True,
            cost__gt=0,
        ).filter(
            Q(paid_at__gte=start_dt, paid_at__lte=end_dt)
            | Q(paid_at__isnull=True, created_at__gte=start_dt, created_at__lte=end_dt)
        ).select_related('repair_order', 'supplier', 'paid_by')

        for p in parts_qs:
            c_out = float(p.cost)
            is_qr = (getattr(p, 'payment_method', 'EFECTIVO') == 'QR')
            cash_out_val = 0.0 if is_qr else c_out
            qr_out_val = c_out if is_qr else 0.0
            part_ts = p.paid_at if getattr(p, 'paid_at', None) else (p.created_at if getattr(p, 'created_at', None) else p.repair_order.created_at)
            payer = p.paid_by.username if getattr(p, 'paid_by', None) else (p.supplier.name if p.supplier else "Caseta Externa")
            entries.append(LedgerEntryType(
                id=f"REP-PART-{p.id}",
                timestamp=part_ts.isoformat(),
                entry_type="COMPRA_REPUESTO_CASETA",
                concept=f"Pago Repuesto: {p.name} (Orden {p.repair_order.ticket_number})",
                reference_code=p.repair_order.ticket_number,
                cash_in=0.0,
                qr_in=0.0,
                cash_out=cash_out_val,
                qr_out=qr_out_val,
                net_amount=-c_out,
                user_or_tech=payer,
                notes=f"Proveedor: {p.supplier.name if p.supplier else 'Caseta local'} - Pago: {'QR / Banco' if is_qr else 'Efectivo (Caja Chica)'}"
            ))

        # 5. Devoluciones de Señas
        refunds_qs = RepairOrder.objects.filter(
            delivered_at__gte=start_dt,
            delivered_at__lte=end_dt,
            deposit_refunded__gt=0
        ).select_related('client', 'device', 'delivered_by')

        for r in refunds_qs:
            c_out = float(r.deposit_refunded)
            is_qr = (getattr(r, 'deposit_refund_method', 'EFECTIVO') == 'QR')
            cash_out_val = 0.0 if is_qr else c_out
            qr_out_val = c_out if is_qr else 0.0
            entries.append(LedgerEntryType(
                id=f"REP-REF-{r.ticket_number}",
                timestamp=r.delivered_at.isoformat(),
                entry_type="DEVOLUCION_SEÑA",
                concept=f"Devolución de Seña - Orden {r.ticket_number} ({r.client.full_name})",
                reference_code=r.ticket_number,
                cash_in=0.0,
                qr_in=0.0,
                cash_out=cash_out_val,
                qr_out=qr_out_val,
                net_amount=-c_out,
                user_or_tech=r.delivered_by.username if getattr(r, 'delivered_by', None) else "Caja / Recepción",
                notes=f"Devolución vía {'QR / Banco' if is_qr else 'Efectivo'}: {r.tech_observations or 'Devolución de seña'}"
            ))

        # 5b. Reembolsos por Garantía
        w_refunds_qs = RepairOrder.objects.filter(
            delivered_at__gte=start_dt,
            delivered_at__lte=end_dt,
            warranty_refund_amount__gt=0
        ).select_related('client', 'device', 'delivered_by')

        for r in w_refunds_qs:
            c_out = float(r.warranty_refund_amount)
            is_qr = (getattr(r, 'warranty_refund_method', 'EFECTIVO') == 'QR')
            entries.append(LedgerEntryType(
                id=f"REP-WREF-{r.ticket_number}",
                timestamp=r.delivered_at.isoformat(),
                entry_type="DEVOLUCION_GARANTIA",
                concept=f"Reembolso por Garantía - Orden {r.ticket_number} ({r.client.full_name})",
                reference_code=r.ticket_number,
                cash_in=0.0,
                qr_in=0.0,
                cash_out=0.0 if is_qr else c_out,
                qr_out=c_out if is_qr else 0.0,
                net_amount=-c_out,
                user_or_tech=r.delivered_by.username if getattr(r, 'delivered_by', None) else "Caja / Garantía",
                notes=f"Reembolso garantía vía {'QR / Banco' if is_qr else 'Efectivo'}: {r.technician_notes or 'Sin solución en garantía'}"
            ))

        # 6. Salidas Operativas Menores Registradas al Cierre de Caja (Efectivo y/o QR)
        manual_sessions_qs = CashSession.objects.filter(
            status=CashSession.Status.CERRADA,
            closed_at__gte=start_dt,
            closed_at__lte=end_dt,
        ).filter(
            Q(manual_expenses_cash__gt=0) | Q(manual_expenses_qr__gt=0)
        ).select_related('closed_by')

        for cs in manual_sessions_qs:
            m_cash = float(getattr(cs, 'manual_expenses_cash', 0) or 0)
            m_qr = float(getattr(cs, 'manual_expenses_qr', 0) or 0)
            m_total = m_cash + m_qr
            canal_parts = []
            if m_cash > 0:
                canal_parts.append(f"Efectivo: Bs. {m_cash:.2f}")
            if m_qr > 0:
                canal_parts.append(f"QR: Bs. {m_qr:.2f}")
            canal_str = " | ".join(canal_parts)
            entries.append(LedgerEntryType(
                id=f"CASH-EXP-{cs.id}",
                timestamp=cs.closed_at.isoformat(),
                entry_type="GASTO_OPERATIVO_CAJA",
                concept=f"Salidas Menores / Gastos Operativos - Cierre Caja #{cs.id}",
                reference_code=f"CAJA-{cs.id}",
                cash_in=0.0,
                qr_in=0.0,
                cash_out=m_cash,
                qr_out=m_qr,
                net_amount=-m_total,
                user_or_tech=cs.closed_by.username if cs.closed_by else "Caja",
                notes=f"{canal_str} — {cs.close_notes}" if cs.close_notes else f"Salidas menores al cierre ({canal_str})"
            ))

        # 7. Movimientos de Caja Chica en Vivo (Gastos del Día y Traspasos QR <-> Efectivo)
        cash_movs_qs = CashMovement.objects.filter(
            created_at__gte=start_dt,
            created_at__lte=end_dt,
        ).select_related('created_by', 'cash_session')

        for m in cash_movs_qs:
            amt = float(m.amount)
            if m.movement_type == CashMovement.MovementType.GASTO:
                is_qr = (m.payment_method == 'QR')
                entries.append(LedgerEntryType(
                    id=f"MOV-GASTO-{m.id}",
                    timestamp=m.created_at.isoformat(),
                    entry_type="GASTO_OPERATIVO_CAJA",
                    concept=f"Gasto del Día: {m.description}",
                    reference_code=f"CAJA-{m.cash_session_id}",
                    cash_in=0.0,
                    qr_in=0.0,
                    cash_out=0.0 if is_qr else amt,
                    qr_out=amt if is_qr else 0.0,
                    net_amount=-amt,
                    user_or_tech=m.created_by.username if m.created_by else "Caja",
                    notes=f"Gasto de Caja Chica vía {'QR / Banco' if is_qr else 'Efectivo'} (Sesión #{m.cash_session_id})"
                ))
            elif m.movement_type == CashMovement.MovementType.TRASPASO_QR_A_EFECTIVO:
                entries.append(LedgerEntryType(
                    id=f"MOV-TRASP-{m.id}",
                    timestamp=m.created_at.isoformat(),
                    entry_type="TRASPASO_INTERNO",
                    concept=f"Traspaso QR → Efectivo: {m.description}",
                    reference_code=f"TRASP-{m.id}",
                    cash_in=amt,
                    qr_in=0.0,
                    cash_out=0.0,
                    qr_out=amt,
                    net_amount=0.0,
                    user_or_tech=m.created_by.username if m.created_by else "Caja",
                    notes=f"Movimiento interno (no afecta ganancia): -Bs. {amt:.2f} Banco QR / +Bs. {amt:.2f} Caja Efectivo"
                ))
            elif m.movement_type == CashMovement.MovementType.TRASPASO_EFECTIVO_A_QR:
                entries.append(LedgerEntryType(
                    id=f"MOV-TRASP-{m.id}",
                    timestamp=m.created_at.isoformat(),
                    entry_type="TRASPASO_INTERNO",
                    concept=f"Traspaso Efectivo → QR: {m.description}",
                    reference_code=f"TRASP-{m.id}",
                    cash_in=0.0,
                    qr_in=amt,
                    cash_out=amt,
                    qr_out=0.0,
                    net_amount=0.0,
                    user_or_tech=m.created_by.username if m.created_by else "Caja",
                    notes=f"Movimiento interno (no afecta ganancia): -Bs. {amt:.2f} Caja Efectivo / +Bs. {amt:.2f} Banco QR"
                ))

        # Ordenar por timestamp descendente
        entries.sort(key=lambda e: e.timestamp, reverse=True)

        tot_cash_in = sum(e.cash_in for e in entries)
        tot_qr_in = sum(e.qr_in for e in entries)
        tot_cash_out = sum(e.cash_out for e in entries)
        tot_qr_out = sum(e.qr_out for e in entries)
        tot_change_out = sum((e.cash_out + e.qr_out) for e in entries if e.entry_type == "CAMBIO_CLIENTE")
        tot_transfer_in = sum((e.cash_in + e.qr_in) for e in entries if e.entry_type == "TRASPASO_INTERNO")
        tot_transfer_out = sum((e.cash_out + e.qr_out) for e in entries if e.entry_type == "TRASPASO_INTERNO")
        tot_revenue = (tot_cash_in + tot_qr_in) - tot_change_out - tot_transfer_in
        tot_expenses = (tot_cash_out + tot_qr_out) - tot_change_out - tot_transfer_out
        net_prof = tot_revenue - tot_expenses
        net_c = tot_cash_in - tot_cash_out
        net_q = tot_qr_in - tot_qr_out

        summary = LedgerSummaryType(
            total_cash_in=tot_cash_in,
            total_qr_in=tot_qr_in,
            total_cash_out=tot_cash_out,
            total_qr_out=tot_qr_out,
            total_revenue=tot_revenue,
            total_expenses=tot_expenses,
            net_cash=net_c,
            net_qr=net_q,
            net_profit=net_prof,
            total_entries_count=len(entries)
        )

        return AccountingLedgerType(
            start_date=start_dt.date().isoformat(),
            end_date=end_dt.date().isoformat(),
            summary=summary,
            entries=entries
        )

@strawberry.type
class SalesMutation:
    @strawberry.mutation
    def open_cash_session(
        self,
        info: strawberry.Info,
        initial_cash: float,
        initial_qr: float = 0.0,
        notes: Optional[str] = None
    ) -> CashSessionType:
        user = require_perm(info, "caja.movimientos.ver", "caja.cierre.realizar")
        if initial_cash < 0 or (initial_qr is not None and initial_qr < 0):
            raise ValueError("El monto inicial de efectivo o fondo QR no puede ser negativo.")

        active = CashSession.get_active_session()
        if active:
            raise ValueError(f"Ya existe una caja abierta (Sesión #{active.id} abierta el {active.opened_at.strftime('%d/%m/%Y %H:%M')}). Debe cerrarla antes de abrir una nueva sesión.")

        session = CashSession.objects.create(
            status=CashSession.Status.ABIERTA,
            opened_by=user,
            initial_cash=Decimal(str(initial_cash)),
            initial_qr=Decimal(str(initial_qr or 0)),
            notes=notes
        )
        return CashSessionType.from_model(session)

    @strawberry.mutation
    def close_cash_session(
        self,
        info: strawberry.Info,
        actual_cash: float,
        expenses_cash: float = 0.0,
        actual_qr: Optional[float] = None,
        expenses_qr: float = 0.0,
        close_notes: Optional[str] = None,
        receipt_minio_key: Optional[str] = None
    ) -> CashSessionType:
        user = require_perm(info, "caja.cierre.realizar", "caja.movimientos.ver")
        if (
            actual_cash < 0
            or (expenses_cash is not None and expenses_cash < 0)
            or (actual_qr is not None and actual_qr < 0)
            or (expenses_qr is not None and expenses_qr < 0)
        ):
            raise ValueError("Los montos contados o salidas menores (Efectivo/QR) no pueden ser negativos.")

        session = CashSession.get_active_session()
        if not session:
            raise ValueError("No hay ninguna sesión de caja abierta actualmente para cerrar.")

        now = timezone.now()
        start_dt = session.opened_at

        # Sumar operaciones ocurridas exactamente durante la sesión abierta
        session_sales = Sale.objects.filter(created_at__gte=start_dt, created_at__lte=now)
        sales_cash = sum((s.payment_cash for s in session_sales), Decimal('0'))
        sales_qr = sum((s.payment_qr for s in session_sales), Decimal('0'))

        session_repairs_deposits = RepairOrder.objects.filter(
            Q(deposit_date__gte=start_dt, deposit_date__lte=now) |
            Q(deposit_date__isnull=True, created_at__gte=start_dt, created_at__lte=now)
        ).filter(Q(deposit_cash__gt=0) | Q(deposit_qr__gt=0))
        deposits_cash = sum((r.deposit_cash for r in session_repairs_deposits), Decimal('0'))
        deposits_qr = sum((r.deposit_qr for r in session_repairs_deposits), Decimal('0'))

        session_deliveries = RepairOrder.objects.filter(delivered_at__gte=start_dt, delivered_at__lte=now)
        deliveries_cash_gross = sum((r.final_payment_cash for r in session_deliveries), Decimal('0'))
        deliveries_qr = sum((r.final_payment_qr for r in session_deliveries), Decimal('0'))
        change_cash_out = sum(
            (r.change_amount for r in session_deliveries if getattr(r, 'change_amount', 0) > 0 and getattr(r, 'change_method', 'EFECTIVO') == 'EFECTIVO'),
            Decimal('0')
        )
        change_qr_out = sum(
            (r.change_amount for r in session_deliveries if getattr(r, 'change_amount', 0) > 0 and getattr(r, 'change_method', 'EFECTIVO') == 'QR'),
            Decimal('0')
        )
        deliveries_cash = deliveries_cash_gross - change_cash_out
        refunds_cash = sum(
            (r.deposit_refunded for r in session_deliveries if r.deposit_refunded > 0 and getattr(r, 'deposit_refund_method', 'EFECTIVO') == 'EFECTIVO'),
            Decimal('0')
        ) + sum(
            (r.warranty_refund_amount for r in session_deliveries if getattr(r, 'warranty_refund_amount', 0) > 0 and getattr(r, 'warranty_refund_method', 'EFECTIVO') == 'EFECTIVO'),
            Decimal('0')
        )
        refunds_qr = sum(
            (r.deposit_refunded for r in session_deliveries if r.deposit_refunded > 0 and getattr(r, 'deposit_refund_method', 'EFECTIVO') == 'QR'),
            Decimal('0')
        ) + sum(
            (r.warranty_refund_amount for r in session_deliveries if getattr(r, 'warranty_refund_amount', 0) > 0 and getattr(r, 'warranty_refund_method', 'EFECTIVO') == 'QR'),
            Decimal('0')
        )

        # Egresos por compras de repuestos a casetas PAGADAS en la sesión (por fecha real de pago paid_at)
        parts_session_qs = RepairPartItem.objects.filter(
            source_type=RepairPartItem.SourceType.EXTERNAL,
            is_paid=True,
            cost__gt=0,
        ).filter(
            Q(paid_at__gte=start_dt, paid_at__lte=now)
            | Q(paid_at__isnull=True, created_at__gte=start_dt, created_at__lte=now)
        )
        auto_expenses_cash = sum((p.cost for p in parts_session_qs if getattr(p, 'payment_method', 'EFECTIVO') == 'EFECTIVO'), Decimal('0'))
        auto_expenses_qr = sum((p.cost for p in parts_session_qs if getattr(p, 'payment_method', 'EFECTIVO') == 'QR'), Decimal('0'))
        # Gastos del día registrados durante la sesión en CashMovement
        session_movements = list(CashMovement.objects.filter(cash_session=session))
        mov_exp_cash = sum(
            (m.amount for m in session_movements if m.movement_type == CashMovement.MovementType.GASTO and m.payment_method == 'EFECTIVO'),
            Decimal('0')
        )
        mov_exp_qr = sum(
            (m.amount for m in session_movements if m.movement_type == CashMovement.MovementType.GASTO and m.payment_method == 'QR'),
            Decimal('0')
        )

        manual_exp = Decimal(str(expenses_cash or 0))
        manual_exp_qr = Decimal(str(expenses_qr or 0))
        total_expenses = auto_expenses_cash + mov_exp_cash + manual_exp
        total_expenses_qr = auto_expenses_qr + mov_exp_qr + manual_exp_qr

        repairs_cash = deposits_cash + deliveries_cash
        repairs_qr = deposits_qr + deliveries_qr

        session.sales_cash = sales_cash
        session.sales_qr = sales_qr
        session.repairs_cash = repairs_cash
        session.repairs_qr = repairs_qr
        session.manual_expenses_cash = manual_exp
        session.expenses_cash = total_expenses
        session.manual_expenses_qr = manual_exp_qr
        session.expenses_qr = total_expenses_qr
        session.deposit_refunds_cash = refunds_cash
        session.deposit_refunds_qr = refunds_qr
        session.change_qr_out = change_qr_out

        actual_c = Decimal(str(actual_cash))
        session.actual_cash = actual_c
        session.expected_cash = session.calculate_expected_cash()
        session.difference = session.actual_cash - session.expected_cash
        session.expected_qr_total = session.calculate_expected_qr()
        actual_q = session.expected_qr_total if actual_qr is None else Decimal(str(actual_qr))
        session.actual_qr = actual_q
        session.difference_qr = session.actual_qr - session.expected_qr_total
        session.receipt_minio_key = receipt_minio_key
        session.close_notes = close_notes
        session.closed_at = now
        session.closed_by = user
        session.status = CashSession.Status.CERRADA
        session.save()

        # Registro en CashClose para retrocompatibilidad
        CashClose.objects.create(
            initial_cash=session.initial_cash,
            sales_cash=session.sales_cash,
            sales_qr=session.sales_qr,
            repairs_cash=session.repairs_cash,
            repairs_qr=session.repairs_qr,
            expenses_cash=session.expenses_cash,
            deposit_refunds_cash=session.deposit_refunds_cash,
            expected_cash=session.expected_cash,
            actual_cash=session.actual_cash,
            difference=session.difference,
            expected_qr_total=session.expected_qr_total,
            receipt_minio_key=receipt_minio_key,
            closed_by=user
        )

        return CashSessionType.from_model(session)

    @strawberry.mutation
    def create_cash_movement(
        self,
        info: strawberry.Info,
        movement_type: str,
        amount: float,
        description: str,
        payment_method: Optional[str] = "EFECTIVO"
    ) -> CashMovementType:
        """Registra un Gasto del Día (Efectivo o QR) o un Traspaso Interno (QR <-> Efectivo) en la sesión abierta"""
        user = require_auth(info)
        session = assert_cash_session_open()

        if amount <= 0:
            raise ValueError("El monto debe ser mayor a Bs. 0.00.")
        clean_desc = (description or "").strip()
        if not clean_desc:
            raise ValueError("Debe ingresar una descripción o motivo para este movimiento.")

        valid_types = {
            CashMovement.MovementType.GASTO,
            CashMovement.MovementType.TRASPASO_QR_A_EFECTIVO,
            CashMovement.MovementType.TRASPASO_EFECTIVO_A_QR,
        }
        norm_type = (movement_type or "").strip().upper()
        if norm_type not in valid_types:
            raise ValueError("Tipo de movimiento de caja no válido.")

        norm_method = "QR" if (payment_method or "").upper() == "QR" else "EFECTIVO"
        if norm_type == CashMovement.MovementType.TRASPASO_QR_A_EFECTIVO:
            norm_method = "QR"
        elif norm_type == CashMovement.MovementType.TRASPASO_EFECTIVO_A_QR:
            norm_method = "EFECTIVO"

        mov = CashMovement.objects.create(
            cash_session=session,
            movement_type=norm_type,
            payment_method=norm_method,
            amount=Decimal(str(amount)),
            description=clean_desc,
            created_by=user
        )
        return CashMovementType.from_model(mov)

    @strawberry.mutation
    def delete_cash_movement(self, info: strawberry.Info, movement_id: int) -> bool:
        """Elimina un gasto o traspaso cargado por error mientras la sesión de caja sigue abierta"""
        require_auth(info)
        mov = CashMovement.objects.select_related('cash_session').filter(id=movement_id).first()
        if not mov:
            return False
        if mov.cash_session.status != CashSession.Status.ABIERTA:
            raise PermissionError("No se puede eliminar un movimiento perteneciente a una sesión de caja ya cerrada.")
        mov.delete()
        return True

    @strawberry.mutation
    def create_sale(self, info: strawberry.Info, input: CreateSaleInput) -> SaleType:
        user = require_perm(info, "ventas.pos.vender", "ventas.pos.venta_libre")
        assert_cash_session_open()

        if input.payment_cash < 0 or input.payment_qr < 0 or (input.discount or 0) < 0:
            raise ValueError("Los montos de pago o descuento no pueden ser negativos.")
        if not input.items:
            raise ValueError("Debe agregar al menos un producto para registrar la venta.")

        payment_cash = Decimal(str(input.payment_cash))
        payment_qr = Decimal(str(input.payment_qr))
        discount = Decimal(str(input.discount or 0))
        total = payment_cash + payment_qr

        items_expected_total = sum(
            (Decimal(str(it.unit_price)) * Decimal(str(it.quantity)) for it in input.items),
            Decimal('0')
        )
        if discount > items_expected_total:
            raise ValueError(f"El descuento (Bs. {discount:.2f}) no puede superar el subtotal (Bs. {items_expected_total:.2f}).")

        expected_net = items_expected_total - discount
        if abs(total - expected_net) > Decimal('0.05'):
            raise ValueError(f"El pago total (Bs. {total:.2f}) no coincide con el neto a cobrar (Bs. {expected_net:.2f}).")

        with transaction.atomic():
            sale = Sale.objects.create(
                user=user,
                payment_cash=payment_cash,
                payment_qr=payment_qr,
                discount=discount,
                discount_notes=input.discount_notes.strip() if input.discount_notes and input.discount_notes.strip() else None,
                total=total,
                receipt_minio_key=input.receipt_minio_key
            )

            for item_in in input.items:
                if item_in.quantity <= 0:
                    raise ValueError("La cantidad de cada ítem debe ser mayor a 0.")
                product = None
                if item_in.product_id:
                    product = Product.objects.select_for_update().filter(id=item_in.product_id).first()

                # Venta libre (al aire): Validar si no es admin ni tiene permiso
                if item_in.is_manual_entry:
                    if not (user.is_admin() or user.has_perm_code("ventas.pos.venta_libre")):
                        raise PermissionError("Solo el Administrador tiene permiso para venta libre / fuera de catálogo.")

                    # Poblamiento orgánico del catálogo si se marcó la casilla
                    if item_in.save_to_catalog and item_in.custom_name:
                        product, _ = Product.objects.get_or_create(
                            name=item_in.custom_name.strip(),
                            defaults={
                                "sale_price": Decimal(str(item_in.unit_price)),
                                "cost_price": Decimal(str(item_in.unit_cost)),
                                "is_stock_managed": False,
                                "category": Product.Category.ACCESORIO
                            }
                        )

                # Control estricto y descuento de stock si aplica
                if product and product.is_stock_managed:
                    if product.stock < item_in.quantity:
                        raise ValueError(f"Stock insuficiente para '{product.name}' (disponible: {product.stock} un.).")
                    product.stock = product.stock - item_in.quantity
                    product.save(update_fields=['stock'])

                SaleItem.objects.create(
                    sale=sale,
                    product=product,
                    is_manual_entry=item_in.is_manual_entry,
                    custom_name=(item_in.custom_name.strip() if item_in.custom_name else (product.name if product else None)),
                    save_to_catalog=item_in.save_to_catalog,
                    quantity=item_in.quantity,
                    unit_price=Decimal(str(item_in.unit_price)),
                    unit_cost=Decimal(str(item_in.unit_cost))
                )

        return SaleType.from_model(sale)

    @strawberry.mutation
    def create_cash_close(self, info: strawberry.Info, input: CreateCashCloseInput) -> CashCloseType:
        user = require_perm(info, "caja.cierre.realizar", "caja.movimientos.ver")

        today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
        
        # Calcular sumatorias del día
        today_sales = Sale.objects.filter(created_at__gte=today_start)
        sales_cash = sum((s.payment_cash for s in today_sales), Decimal('0'))
        sales_qr = sum((s.payment_qr for s in today_sales), Decimal('0'))

        today_repairs_deposits = RepairOrder.objects.filter(deposit_date__gte=today_start)
        deposits_cash = sum((r.deposit_cash for r in today_repairs_deposits), Decimal('0'))
        deposits_qr = sum((r.deposit_qr for r in today_repairs_deposits), Decimal('0'))

        today_deliveries = RepairOrder.objects.filter(delivered_at__gte=today_start)
        deliveries_cash_gross = sum((r.final_payment_cash for r in today_deliveries), Decimal('0'))
        deliveries_qr = sum((r.final_payment_qr for r in today_deliveries), Decimal('0'))
        change_cash_out = sum(
            (r.change_amount for r in today_deliveries if getattr(r, 'change_amount', 0) > 0 and getattr(r, 'change_method', 'EFECTIVO') == 'EFECTIVO'),
            Decimal('0')
        )
        change_qr_out = sum(
            (r.change_amount for r in today_deliveries if getattr(r, 'change_amount', 0) > 0 and getattr(r, 'change_method', 'EFECTIVO') == 'QR'),
            Decimal('0')
        )
        deliveries_cash = deliveries_cash_gross - change_cash_out
        refunds_cash = sum((r.deposit_refunded for r in today_deliveries if r.deposit_refunded > 0), Decimal('0'))

        repairs_cash = deposits_cash + deliveries_cash
        repairs_qr = deposits_qr + deliveries_qr

        init_cash = Decimal(str(input.initial_cash))
        actual_cash = Decimal(str(input.actual_cash))
        expenses_cash = Decimal(str(input.expenses_cash))

        close = CashClose(
            initial_cash=init_cash,
            sales_cash=sales_cash,
            sales_qr=sales_qr,
            repairs_cash=repairs_cash,
            repairs_qr=repairs_qr,
            expenses_cash=expenses_cash,
            deposit_refunds_cash=refunds_cash,
            actual_cash=actual_cash,
            expected_qr_total=(sales_qr + repairs_qr) - change_qr_out,
            receipt_minio_key=input.receipt_minio_key,
            closed_by=user
        )
        close.expected_cash = close.calculate_expected_cash()
        close.difference = close.actual_cash - close.expected_cash
        close.save()

        return CashCloseType.from_model(close)
