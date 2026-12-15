import re
from collections import defaultdict
from datetime import datetime, timedelta, date
from decimal import Decimal
from typing import List, Optional

import strawberry
from django.utils import timezone

from core.auth_graphql import require_auth
from sales.models import Sale, CashMovement, CashSession
from workshop.models import RepairOrder, RepairPartItem


def _is_apple_brand(brand: str) -> bool:
    b = (brand or '').strip().lower()
    return 'apple' in b or 'iphone' in b


def _normalize_brand(brand: str) -> str:
    b = (brand or '').strip()
    if not b:
        return 'Sin marca'
    low = b.lower()
    if 'apple' in low or 'iphone' in low:
        return 'Apple'
    if 'samsung' in low:
        return 'Samsung'
    if 'xiaomi' in low or 'redmi' in low or 'poco' in low:
        return 'Xiaomi'
    if 'motorola' in low or 'moto' in low:
        return 'Motorola'
    if 'huawei' in low:
        return 'Huawei'
    if 'honor' in low:
        return 'Honor'
    if 'infinix' in low:
        return 'Infinix'
    if 'tecno' in low:
        return 'Tecno'
    if 'realme' in low:
        return 'Realme'
    return b.title()


def _normalize_iphone_model(model: str) -> str:
    m = re.sub(r'\s+', ' ', (model or '').strip())
    if not m:
        return 'iPhone (Sin especificar)'
    low = m.lower()
    if low.startswith('iphone'):
        rest = m[6:].strip()
        m = f"iPhone {rest}" if rest else "iPhone"
    elif re.match(r'^(\d{1,2}|x|xr|xs|se)\b', low):
        m = f"iPhone {m}"
    # Normalizar sufijos comunes (Pro Max, Pro, Plus, Air, Mini, SE, XR, XS)
    m = re.sub(r'\bpro\s*max\b', 'Pro Max', m, flags=re.IGNORECASE)
    m = re.sub(r'\bpro\b', 'Pro', m, flags=re.IGNORECASE)
    m = re.sub(r'\bplus\b', 'Plus', m, flags=re.IGNORECASE)
    m = re.sub(r'\bair\b', 'Air', m, flags=re.IGNORECASE)
    m = re.sub(r'\bmini\b', 'mini', m, flags=re.IGNORECASE)
    m = re.sub(r'\bxs\s*max\b', 'XS Max', m, flags=re.IGNORECASE)
    m = re.sub(r'\bxs\b', 'XS', m, flags=re.IGNORECASE)
    m = re.sub(r'\bxr\b', 'XR', m, flags=re.IGNORECASE)
    m = re.sub(r'\bse\b', 'SE', m, flags=re.IGNORECASE)
    return m


def _parse_date(val: Optional[str], fallback: date) -> date:
    if not val:
        return fallback
    try:
        return datetime.strptime(val.strip()[:10], "%Y-%m-%d").date()
    except Exception:
        return fallback


@strawberry.type
class ReportEvolutionPoint:
    label: str
    revenue: float
    net_profit: float


@strawberry.type
class ReportRankItem:
    name: str
    count: int
    is_apple: bool = False


@strawberry.type
class ReportSpeedBucket:
    label: str
    count: int
    color_key: str


@strawberry.type
class ReportTechnicianStat:
    name: str
    repaired_count: int
    delivered_count: int
    avg_repair_hours: float


@strawberry.type
class WorkshopReportsType:
    date_from: str
    date_to: str
    total_revenue: float
    workshop_revenue: float
    pos_revenue: float
    total_expenses: float
    net_profit: float
    margin_percent: float
    cash_total: float
    qr_total: float
    avg_repair_hours: float
    avg_repair_hours_apple: float
    avg_repair_hours_other: float
    delivered_count: int
    repaired_count: int
    unrepaired_count: int
    rejected_count: int
    abandoned_count: int
    success_rate: float
    avg_ticket: float
    pending_supplier_debt: float
    apple_share_percent: float
    same_day_percent: float
    evolution: List[ReportEvolutionPoint]
    top_brands: List[ReportRankItem]
    top_iphone_models: List[ReportRankItem]
    speed_buckets: List[ReportSpeedBucket]
    technicians: List[ReportTechnicianStat]


@strawberry.type
class ReportsQuery:
    @strawberry.field
    def workshop_reports(
        self,
        info: strawberry.Info,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
        channel: str = "ALL",
        apple_only: bool = False,
    ) -> WorkshopReportsType:
        require_auth(info)

        now_local = timezone.localtime(timezone.now())
        today = now_local.date()
        default_from = today.replace(day=1)

        d_from = _parse_date(date_from, default_from)
        d_to = _parse_date(date_to, today)
        if d_from > d_to:
            d_from, d_to = d_to, d_from

        tz = timezone.get_current_timezone()
        start_dt = timezone.make_aware(datetime.combine(d_from, datetime.min.time()), tz)
        end_dt = timezone.make_aware(datetime.combine(d_to, datetime.max.time()), tz)

        norm_channel = (channel or "ALL").strip().upper()
        if norm_channel not in ("ALL", "EFECTIVO", "QR"):
            norm_channel = "ALL"

        total_days = (d_to - d_from).days + 1

        # Preparar buckets de evolución temporal
        if total_days == 1:
            bucket_labels = ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"]
            def _bucket_key(dt):
                h = timezone.localtime(dt).hour
                if h < 10:
                    return "08:00"
                elif h < 12:
                    return "10:00"
                elif h < 14:
                    return "12:00"
                elif h < 16:
                    return "14:00"
                elif h < 18:
                    return "16:00"
                elif h < 20:
                    return "18:00"
                return "20:00"
        elif total_days <= 14:
            bucket_labels = [
                (d_from + timedelta(days=i)).strftime("%d/%m")
                for i in range(total_days)
            ]
            def _bucket_key(dt):
                return timezone.localtime(dt).strftime("%d/%m")
        else:
            num_weeks = max(1, (total_days + 6) // 7)
            bucket_labels = [f"Sem {i + 1}" for i in range(num_weeks)]
            def _bucket_key(dt):
                day_idx = (timezone.localtime(dt).date() - d_from).days
                w = max(0, min(num_weeks - 1, day_idx // 7))
                return f"Sem {w + 1}"

        rev_by_bucket = defaultdict(Decimal)
        exp_by_bucket = defaultdict(Decimal)

        workshop_cash = Decimal("0")
        workshop_qr = Decimal("0")
        pos_cash = Decimal("0")
        pos_qr = Decimal("0")
        expenses_cash = Decimal("0")
        expenses_qr = Decimal("0")

        # 1. Órdenes relevantes para flujo de dinero (depósitos y entregas en el período)
        orders_qs = RepairOrder.objects.select_related(
            'device', 'repaired_by', 'delivered_by'
        ).all()

        # Recorremos órdenes filtrando en memoria las que caen en el rango por creación, depósito o entrega
        created_orders_in_range = []
        delivered_orders_in_range = []

        for o in orders_qs:
            is_app = _is_apple_brand(o.device.brand if o.device_id else '')
            if apple_only and not is_app:
                continue

            if start_dt <= o.created_at <= end_dt:
                created_orders_in_range.append(o)

            # Depósito / Seña
            dep_dt = o.deposit_date or o.created_at
            if start_dt <= dep_dt <= end_dt:
                dc = o.deposit_cash or Decimal("0")
                dq = o.deposit_qr or Decimal("0")
                if dc > 0:
                    workshop_cash += dc
                    if norm_channel in ("ALL", "EFECTIVO"):
                        rev_by_bucket[_bucket_key(dep_dt)] += dc
                if dq > 0:
                    workshop_qr += dq
                    if norm_channel in ("ALL", "QR"):
                        rev_by_bucket[_bucket_key(dep_dt)] += dq

            # Entrega / Saldo final / Cambio / Devoluciones de Seña (alineado al centavo con Libro Contable)
            if o.delivered_at and start_dt <= o.delivered_at <= end_dt:
                delivered_orders_in_range.append(o)
                fc = o.final_payment_cash or Decimal("0")
                fq = o.final_payment_qr or Decimal("0")
                chg = o.change_amount or Decimal("0")
                ref = o.deposit_refunded or Decimal("0")

                net_c = fc - (chg if o.change_method == 'EFECTIVO' else Decimal("0"))
                net_q = fq - (chg if o.change_method == 'QR' else Decimal("0"))

                workshop_cash += net_c
                workshop_qr += net_q

                if norm_channel in ("ALL", "EFECTIVO"):
                    rev_by_bucket[_bucket_key(o.delivered_at)] += net_c
                if norm_channel in ("ALL", "QR"):
                    rev_by_bucket[_bucket_key(o.delivered_at)] += net_q

                # Devoluciones de seña y reembolsos por garantía se contabilizan en egresos (igual que accounting_ledger)
                if ref > 0:
                    if getattr(o, 'deposit_refund_method', 'EFECTIVO') == 'QR':
                        expenses_qr += ref
                        if norm_channel in ("ALL", "QR"):
                            exp_by_bucket[_bucket_key(o.delivered_at)] += ref
                    else:
                        expenses_cash += ref
                        if norm_channel in ("ALL", "EFECTIVO"):
                            exp_by_bucket[_bucket_key(o.delivered_at)] += ref

                w_ref = getattr(o, 'warranty_refund_amount', Decimal("0")) or Decimal("0")
                if w_ref > 0:
                    if getattr(o, 'warranty_refund_method', 'EFECTIVO') == 'QR':
                        expenses_qr += w_ref
                        if norm_channel in ("ALL", "QR"):
                            exp_by_bucket[_bucket_key(o.delivered_at)] += w_ref
                    else:
                        expenses_cash += w_ref
                        if norm_channel in ("ALL", "EFECTIVO"):
                            exp_by_bucket[_bucket_key(o.delivered_at)] += w_ref

        # 2. Ventas de mostrador (POS) — solo cuando no está activo el filtro "Solo Apple"
        if not apple_only:
            sales_qs = Sale.objects.filter(created_at__gte=start_dt, created_at__lte=end_dt)
            for s in sales_qs:
                sc = s.payment_cash or Decimal("0")
                sq = s.payment_qr or Decimal("0")
                pos_cash += sc
                pos_qr += sq
                if norm_channel in ("ALL", "EFECTIVO"):
                    rev_by_bucket[_bucket_key(s.created_at)] += sc
                if norm_channel in ("ALL", "QR"):
                    rev_by_bucket[_bucket_key(s.created_at)] += sq

        # 3. Egresos: Repuestos externos pagados en el período
        parts_qs = RepairPartItem.objects.select_related('repair_order', 'repair_order__device').filter(
            source_type=RepairPartItem.SourceType.EXTERNAL,
            is_paid=True,
        )
        for p in parts_qs:
            if apple_only and not _is_apple_brand(p.repair_order.device.brand if p.repair_order and p.repair_order.device_id else ''):
                continue
            p_dt = p.paid_at or p.created_at
            if not p_dt or not (start_dt <= p_dt <= end_dt):
                continue
            cost = p.cost or Decimal("0")
            if p.payment_method == 'QR':
                expenses_qr += cost
                if norm_channel in ("ALL", "QR"):
                    exp_by_bucket[_bucket_key(p_dt)] += cost
            else:
                expenses_cash += cost
                if norm_channel in ("ALL", "EFECTIVO"):
                    exp_by_bucket[_bucket_key(p_dt)] += cost

        # 4. Salidas menores / gastos operativos de caja (en vivo + cierres manuales)
        if not apple_only:
            movs_qs = CashMovement.objects.filter(
                movement_type=CashMovement.MovementType.GASTO,
                created_at__gte=start_dt,
                created_at__lte=end_dt,
            )
            for m in movs_qs:
                amt = m.amount or Decimal("0")
                if m.payment_method == 'QR':
                    expenses_qr += amt
                    if norm_channel in ("ALL", "QR"):
                        exp_by_bucket[_bucket_key(m.created_at)] += amt
                else:
                    expenses_cash += amt
                    if norm_channel in ("ALL", "EFECTIVO"):
                        exp_by_bucket[_bucket_key(m.created_at)] += amt

            # Salidas menores manuales registradas al cierre de caja (igual que accounting_ledger)
            closed_sessions_qs = CashSession.objects.filter(
                status=CashSession.Status.CERRADA,
                closed_at__gte=start_dt,
                closed_at__lte=end_dt,
            )
            for cs in closed_sessions_qs:
                mc = getattr(cs, 'manual_expenses_cash', Decimal("0")) or Decimal("0")
                mq = getattr(cs, 'manual_expenses_qr', Decimal("0")) or Decimal("0")
                if mc > 0:
                    expenses_cash += mc
                    if norm_channel in ("ALL", "EFECTIVO") and cs.closed_at:
                        exp_by_bucket[_bucket_key(cs.closed_at)] += mc
                if mq > 0:
                    expenses_qr += mq
                    if norm_channel in ("ALL", "QR") and cs.closed_at:
                        exp_by_bucket[_bucket_key(cs.closed_at)] += mq

        # Totales respetando canal seleccionado
        if norm_channel == "EFECTIVO":
            workshop_rev = workshop_cash
            pos_rev = pos_cash
            total_expenses = expenses_cash
        elif norm_channel == "QR":
            workshop_rev = workshop_qr
            pos_rev = pos_qr
            total_expenses = expenses_qr
        else:
            workshop_rev = workshop_cash + workshop_qr
            pos_rev = pos_cash + pos_qr
            total_expenses = expenses_cash + expenses_qr

        total_revenue = workshop_rev + pos_rev
        net_profit = total_revenue - total_expenses
        margin_percent = float((net_profit / total_revenue) * 100) if total_revenue > 0 else 0.0

        # Deuda pendiente actual a casetas externas
        unpaid_qs = RepairPartItem.objects.filter(
            source_type=RepairPartItem.SourceType.EXTERNAL,
            is_paid=False,
        )
        pending_debt = sum((p.cost or Decimal("0")) for p in unpaid_qs)

        # 5. Marcas y Modelos iPhone (sobre órdenes creadas en el período sin filtro apple_only para calcular cuota real)
        all_created_in_range = RepairOrder.objects.select_related('device').filter(
            created_at__gte=start_dt, created_at__lte=end_dt
        )
        brand_counts = defaultdict(int)
        iphone_model_counts = defaultdict(int)
        total_created_all = 0
        apple_created_count = 0

        for o in all_created_in_range:
            total_created_all += 1
            b_norm = _normalize_brand(o.device.brand if o.device_id else '')
            brand_counts[b_norm] += 1
            if b_norm == 'Apple':
                apple_created_count += 1
                m_norm = _normalize_iphone_model(o.device.model if o.device_id else '')
                iphone_model_counts[m_norm] += 1

        apple_share_percent = round((apple_created_count / total_created_all) * 100, 1) if total_created_all > 0 else 0.0

        sorted_brands = sorted(brand_counts.items(), key=lambda x: (-x[1], x[0]))
        top_brands = [
            ReportRankItem(name=k, count=v, is_apple=(k == 'Apple'))
            for k, v in sorted_brands[:5]
        ]

        sorted_iphones = sorted(iphone_model_counts.items(), key=lambda x: (-x[1], x[0]))
        top_iphone_models = [
            ReportRankItem(name=k, count=v, is_apple=True)
            for k, v in sorted_iphones[:6]
        ]

        # 6. Tiempos de reparación (Ingreso -> Listo para Retiro, fallback a delivered_at en órdenes antiguas)
        # + Estados finales / no concretados / rechazados
        repaired_count = 0
        unrepaired_count = 0
        rejected_count = 0
        abandoned_count = 0

        hours_all = []
        hours_apple = []
        hours_other = []
        speed_express = 0   # < 4 h
        speed_sameday = 0   # 4 - 24 h
        speed_1_3d = 0      # 24 - 72 h
        speed_gt3d = 0      # > 72 h

        tech_stats = defaultdict(lambda: {"repaired": 0, "delivered": 0, "hours": []})

        # Evaluamos órdenes con actividad de cierre o creadas en el período
        evaluated_ids = set()
        for o in delivered_orders_in_range + created_orders_in_range:
            if o.id in evaluated_ids:
                continue
            evaluated_ids.add(o.id)

            if o.status == RepairOrder.Status.ENTREGADO_REPARADO:
                repaired_count += 1
            elif o.status in (RepairOrder.Status.NO_REPARABLE_ESPERA, RepairOrder.Status.ENTREGADO_SIN_REPARAR):
                unrepaired_count += 1
            elif o.status == RepairOrder.Status.RECHAZADO_ESPERA:
                rejected_count += 1
            elif o.status == RepairOrder.Status.DECLARADO_ABANDONO or o.is_abandoned:
                abandoned_count += 1

            # Tiempo real hasta Listo para Retiro (excluyendo servicios rápidos de 10 min para no distorsionar el promedio de taller)
            end_time = o.ready_at or (o.delivered_at if o.status in (RepairOrder.Status.ENTREGADO_REPARADO, RepairOrder.Status.ENTREGADO_SIN_REPARAR) else None)
            if not getattr(o, 'is_quick_service', False) and end_time and o.created_at and end_time >= o.created_at:
                hrs = (end_time - o.created_at).total_seconds() / 3600.0
                hours_all.append(hrs)
                if _is_apple_brand(o.device.brand if o.device_id else ''):
                    hours_apple.append(hrs)
                else:
                    hours_other.append(hrs)

                if hrs < 4:
                    speed_express += 1
                elif hrs <= 24:
                    speed_sameday += 1
                elif hrs <= 72:
                    speed_1_3d += 1
                else:
                    speed_gt3d += 1

                if o.repaired_by_id:
                    t_name = o.repaired_by.get_full_name().strip() or o.repaired_by.username
                    tech_stats[t_name]["hours"].append(hrs)

            if o.repaired_by_id and o.status in (
                RepairOrder.Status.REPARADO_ESPERA,
                RepairOrder.Status.ENTREGADO_REPARADO,
            ):
                t_name = o.repaired_by.get_full_name().strip() or o.repaired_by.username
                tech_stats[t_name]["repaired"] += 1

            if o.delivered_by_id and o.delivered_at and start_dt <= o.delivered_at <= end_dt:
                d_name = o.delivered_by.get_full_name().strip() or o.delivered_by.username
                tech_stats[d_name]["delivered"] += 1

        delivered_count = len(delivered_orders_in_range)
        closed_total = repaired_count + unrepaired_count + rejected_count
        success_rate = round((repaired_count / closed_total) * 100, 1) if closed_total > 0 else 0.0
        avg_ticket = float(workshop_rev / delivered_count) if delivered_count > 0 else 0.0

        avg_hours = round(sum(hours_all) / len(hours_all), 1) if hours_all else 0.0
        avg_hours_apple = round(sum(hours_apple) / len(hours_apple), 1) if hours_apple else 0.0
        avg_hours_other = round(sum(hours_other) / len(hours_other), 1) if hours_other else 0.0

        timed_total = speed_express + speed_sameday + speed_1_3d + speed_gt3d
        same_day_percent = round(((speed_express + speed_sameday) / timed_total) * 100, 1) if timed_total > 0 else 0.0

        speed_buckets = [
            ReportSpeedBucket(label="Express (< 4 hrs)", count=speed_express, color_key="emerald"),
            ReportSpeedBucket(label="Mismo día (4–24 hrs)", count=speed_sameday, color_key="cyan"),
            ReportSpeedBucket(label="1 a 3 días", count=speed_1_3d, color_key="amber"),
            ReportSpeedBucket(label="Más de 3 días", count=speed_gt3d, color_key="rose"),
        ]

        evolution = [
            ReportEvolutionPoint(
                label=lbl,
                revenue=round(float(rev_by_bucket[lbl]), 2),
                net_profit=round(float(rev_by_bucket[lbl] - exp_by_bucket[lbl]), 2),
            )
            for lbl in bucket_labels
        ]

        technicians = [
            ReportTechnicianStat(
                name=t_name,
                repaired_count=st["repaired"],
                delivered_count=st["delivered"],
                avg_repair_hours=round(sum(st["hours"]) / len(st["hours"]), 1) if st["hours"] else 0.0,
            )
            for t_name, st in sorted(tech_stats.items(), key=lambda x: (-x[1]["repaired"], -x[1]["delivered"]))
        ]

        return WorkshopReportsType(
            date_from=d_from.isoformat(),
            date_to=d_to.isoformat(),
            total_revenue=round(float(total_revenue), 2),
            workshop_revenue=round(float(workshop_rev), 2),
            pos_revenue=round(float(pos_rev), 2),
            total_expenses=round(float(total_expenses), 2),
            net_profit=round(float(net_profit), 2),
            margin_percent=round(margin_percent, 1),
            cash_total=round(float(workshop_cash + pos_cash), 2),
            qr_total=round(float(workshop_qr + pos_qr), 2),
            avg_repair_hours=avg_hours,
            avg_repair_hours_apple=avg_hours_apple,
            avg_repair_hours_other=avg_hours_other,
            delivered_count=delivered_count,
            repaired_count=repaired_count,
            unrepaired_count=unrepaired_count,
            rejected_count=rejected_count,
            abandoned_count=abandoned_count,
            success_rate=success_rate,
            avg_ticket=round(avg_ticket, 2),
            pending_supplier_debt=round(float(pending_debt), 2),
            apple_share_percent=apple_share_percent,
            same_day_percent=same_day_percent,
            evolution=evolution,
            top_brands=top_brands,
            top_iphone_models=top_iphone_models,
            speed_buckets=speed_buckets,
            technicians=technicians,
        )
