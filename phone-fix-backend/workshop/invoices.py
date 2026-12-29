import os
import io
import json
import socket
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
from xml.sax.saxutils import escape

import boto3
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import (
    Flowable,
    HRFlowable,
    Image,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def get_s3_client():
    """Retorna cliente S3 compatible con MinIO resolviendo hostnames para evitar rechazo RFC de botocore"""
    endpoint = os.environ.get('MINIO_ENDPOINT', 'http://minio_pfix:9000')
    try:
        parts = urlsplit(endpoint)
        if parts.hostname and '_' in parts.hostname:
            ip = socket.gethostbyname(parts.hostname)
            netloc = f"{ip}:{parts.port}" if parts.port else ip
            endpoint = urlunsplit((parts.scheme, netloc, parts.path, parts.query, parts.fragment))
    except Exception:
        pass

    return boto3.client(
        's3',
        endpoint_url=endpoint,
        aws_access_key_id=os.environ.get('MINIO_ROOT_USER', 'admin'),
        aws_secret_access_key=os.environ.get('MINIO_ROOT_PASSWORD', 'minioadmin123'),
        region_name='us-east-1'
    )


def ensure_bucket_exists(s3_client=None, bucket_name=None):
    if not s3_client:
        s3_client = get_s3_client()
    if not bucket_name:
        bucket_name = os.environ.get('MINIO_BUCKET_NAME', 'phonefix-media')

    try:
        buckets = [b['Name'] for b in s3_client.list_buckets().get('Buckets', [])]
        if bucket_name not in buckets:
            s3_client.create_bucket(Bucket=bucket_name)

        policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Sid": "PublicReadInvoices",
                    "Effect": "Allow",
                    "Principal": "*",
                    "Action": ["s3:GetObject"],
                    "Resource": [f"arn:aws:s3:::{bucket_name}/*"]
                }
            ]
        }
        s3_client.put_bucket_policy(Bucket=bucket_name, Policy=json.dumps(policy))
    except Exception as e:
        print(f"Advertencia al verificar bucket MinIO: {e}")


def get_public_url(s3_key: str) -> str:
    public_base = os.environ.get('MINIO_PUBLIC_ENDPOINT', 'http://localhost:9000')
    bucket_name = os.environ.get('MINIO_BUCKET_NAME', 'phonefix-media')
    return f"{public_base.rstrip('/')}/{bucket_name}/{s3_key.lstrip('/')}"


class EcoCheckbox(Flowable):
    """Casilla vectorial sin relleno (0 % gasto de tinta extra) compatible con cualquier visor/impresora."""

    def __init__(self, checked: bool = False, size: float = 8.0):
        super().__init__()
        self.checked = bool(checked)
        self.size = size
        self.width = size
        self.height = size

    def draw(self):
        c = self.canv
        c.saveState()
        c.setStrokeColor(colors.black)
        c.setLineWidth(0.65)
        c.rect(0, 0, self.size, self.size, stroke=1, fill=0)
        if self.checked:
            c.setLineWidth(1.0)
            pad = 1.4
            c.line(pad, pad, self.size - pad, self.size - pad)
            c.line(pad, self.size - pad, self.size - pad, pad)
        c.restoreState()


def _safe_text(val: str | None, max_len: int = 220) -> str:
    if not val:
        return ""
    cleaned = " ".join(str(val).split())
    if len(cleaned) > max_len:
        cleaned = cleaned[: max_len - 3].rstrip() + "..."
    return escape(cleaned)


def _format_dt_12h(dt):
    """Retorna (date_str 'DD / MM / YYYY', time_str 'HH : MM', is_am, is_pm) en hora local."""
    if not dt:
        return "___ / ___ / _____", "___ : ___", False, False
    local_dt = timezone.localtime(dt) if timezone.is_aware(dt) else dt
    date_str = local_dt.strftime("%d / %m / %Y")
    hour_24 = local_dt.hour
    is_am = hour_24 < 12
    is_pm = hour_24 >= 12
    hour_12 = hour_24 % 12
    if hour_12 == 0:
        hour_12 = 12
    time_str = f"{hour_12:02d} : {local_dt.minute:02d}"
    return date_str, time_str, is_am, is_pm


def _parse_intake_details(order):
    """
    Separa limpiamente el Problema Reportado por el Cliente, las casillas de Estado Físico
    al Recibir y las Observaciones de ingreso a partir de RepairOrder y Device.
    """
    raw_issue = order.issue_description or ""
    reported_problem = raw_issue
    intake_obs = ""

    if "SOLICITUD:" in raw_issue:
        segments = [seg.strip() for seg in raw_issue.split("|")]
        req_parts = []
        for seg in segments:
            if seg.upper().startswith("SOLICITUD:"):
                req_parts.append(seg[len("SOLICITUD:"):].strip())
            elif seg.upper().startswith("INGRESO:"):
                # Buscar si hay sub-segmento Obs:
                ing_body = seg[len("INGRESO:"):].strip()
                if "Obs:" in ing_body:
                    _, obs_part = ing_body.split("Obs:", 1)
                    intake_obs = obs_part.strip()
            elif seg.upper().startswith("OBS:"):
                extra = seg[len("OBS:"):].strip()
                intake_obs = f"{intake_obs}; {extra}".strip("; ") if intake_obs else extra
            elif seg.startswith("[Promesa:"):
                req_parts.append(seg.replace("[Promesa:", "[Entrega estimada:", 1))
        if req_parts:
            reported_problem = " — ".join(req_parts)

    raw_conditions = []
    if order.device and isinstance(order.device.physical_condition, list):
        raw_conditions = [str(x).strip() for x in order.device.physical_condition if str(x).strip()]

    checks = {
        "pantalla": False,
        "tapa": False,
        "golpes": False,
        "mojado": False,
        "camara": False,
        "no_enciende": False,
        "buen_estado": False,
    }
    otros_list = []

    for item in raw_conditions:
        low = item.lower()
        if any(k in low for k in ("pantalla", "quebrada", "glass", "display")):
            checks["pantalla"] = True
        elif any(k in low for k in ("tapa trasera", "tapa rota")):
            checks["tapa"] = True
        elif any(k in low for k in ("golpe", "abolladura", "chasis", "marco", "rayad")):
            checks["golpes"] = True
        elif any(k in low for k in ("mojado", "humedad", "agua", "sulfat")):
            checks["mojado"] = True
        elif any(k in low for k in ("cámara", "camara", "lente")):
            checks["camara"] = True
        elif any(k in low for k in ("no enciende", "apagado", "muerto")):
            checks["no_enciende"] = True
        elif any(k in low for k in ("buen estado", "óptimo", "optimo", "sin detalles", "intacto")):
            checks["buen_estado"] = True
        else:
            otros_list.append(item)

    return reported_problem, checks, ", ".join(otros_list), intake_obs


def _warranty_days_label(order) -> str:
    mapping = {
        "3_SEMANAS": "21",
        "2_SEMANAS": "14",
        "1_MES": "30",
        "3_MESES": "90",
        "SIN_GARANTIA": "0 (Sin garantía)",
    }
    if order.warranty == "PERSONALIZADO":
        return _safe_text(order.warranty_custom_notes or "Personalizada", 28)
    return mapping.get(order.warranty, "21")


def _checkbox_row(checked: bool, label_html: str, style: ParagraphStyle, col_width: float) -> Table:
    tbl = Table(
        [[EcoCheckbox(checked=checked, size=7.5), Paragraph(label_html, style)]],
        colWidths=[11, col_width - 11],
    )
    tbl.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 2),
        ('TOPPADDING', (0, 0), (-1, -1), 1),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 1),
    ]))
    return tbl


def _section_header_box(title: str, width: float, title_style: ParagraphStyle) -> Table:
    """Encabezado de sección Eco-Tinta: borde negro fino sobre fondo 100 % blanco."""
    t = Table([[Paragraph(f"<b>{escape(title)}</b>", title_style)]], colWidths=[width])
    t.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.85, colors.black),
        ('BACKGROUND', (0, 0), (-1, -1), colors.white),
        ('TOPPADDING', (0, 0), (-1, -1), 2.5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2.5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]))
    return t


def generate_repair_invoice_pdf(order) -> tuple[str, str]:
    """
    Genera el RECIBO / ORDEN DE TRABAJO de PhoneFix en formato Eco-Tinta (1 página Carta,
    fondo 100 % blanco, sin bloques oscuros ni marcas de agua, conservando únicamente el logo
    cuadrado oficial y replicando la estructura completa del formulario físico).
    Retorna (s3_key, public_url).
    """
    buffer = io.BytesIO()

    # Página Carta: 612 x 792 pt -> ancho útil = 612 - 52 = 560 pt (2 columnas de 275 pt + 10 pt separación)
    PAGE_W = 560.0
    COL_W = 275.0
    GAP_W = 10.0

    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=26,
        rightMargin=26,
        topMargin=20,
        bottomMargin=18,
    )

    styles = getSampleStyleSheet()
    black = colors.black
    line_gray = colors.HexColor("#222222")
    soft_rule = colors.HexColor("#555555")

    brand_title_st = ParagraphStyle(
        'BrandTitle', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=16, leading=18, textColor=black
    )
    brand_sub_st = ParagraphStyle(
        'BrandSub', parent=styles['Normal'], fontName='Helvetica', fontSize=8, leading=10, textColor=black
    )
    contact_right_st = ParagraphStyle(
        'ContactRight', parent=styles['Normal'], fontName='Helvetica', fontSize=8, leading=10.5, textColor=black, alignment=2
    )
    doc_main_st = ParagraphStyle(
        'DocMain', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=12.8, leading=15, textColor=black
    )
    doc_sub_st = ParagraphStyle(
        'DocSub', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=8, leading=10, textColor=line_gray
    )
    sec_hdr_st = ParagraphStyle(
        'SecHdr', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=8.2, leading=10, textColor=black
    )
    tiny_hdr_st = ParagraphStyle(
        'TinyHdr', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=6.7, leading=8, textColor=black, alignment=1
    )
    tiny_hdr_left_st = ParagraphStyle(
        'TinyHdrL', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=6.8, leading=8.5, textColor=black
    )
    ticket_big_st = ParagraphStyle(
        'TicketBig', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=10.5, leading=12, textColor=black, alignment=1
    )
    center_val_st = ParagraphStyle(
        'CenterVal', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=8.5, leading=11, textColor=black, alignment=1
    )
    field_st = ParagraphStyle(
        'FieldSt', parent=styles['Normal'], fontName='Helvetica', fontSize=8, leading=10.5, textColor=black
    )
    check_lbl_st = ParagraphStyle(
        'CheckLbl', parent=styles['Normal'], fontName='Helvetica', fontSize=7.4, leading=9.2, textColor=black
    )
    money_val_st = ParagraphStyle(
        'MoneyVal', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=9, leading=11, textColor=black
    )
    sig_lbl_st = ParagraphStyle(
        'SigLbl', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=7.3, leading=9, textColor=black, alignment=1
    )
    footer_left_st = ParagraphStyle(
        'FooterL', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=7.8, leading=9.5, textColor=black
    )
    footer_right_st = ParagraphStyle(
        'FooterR', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=7.8, leading=9.5, textColor=black, alignment=2
    )
    legal_tiny_st = ParagraphStyle(
        'LegalTiny', parent=styles['Normal'], fontName='Helvetica', fontSize=6.5, leading=8, textColor=line_gray
    )

    story = []

    # =========================================================================
    # 1. ENCABEZADO SUPERIOR (SOLO LOGO CUADRADO + TEXTO LIMPIO, CERO RELLENOS)
    # =========================================================================
    logo_path = Path(__file__).resolve().parent / 'assets' / 'logo_phonefix.jpg'
    logo_el = ""
    if logo_path.exists():
        try:
            logo_el = Image(str(logo_path), width=0.76 * inch, height=0.76 * inch)
        except Exception:
            logo_el = ""

    clean_ticket = order.ticket_number.replace('#', '').strip()
    receipt_num = f"REC-{clean_ticket}"

    brand_center = [
        Paragraph("<b>PHONE FIX</b>", brand_title_st),
        Paragraph("SERVICIO TÉCNICO ESPECIALIZADO", brand_sub_st),
        Spacer(1, 3),
        Paragraph(
            "Calidad Garantizada  •  Repuestos de Calidad  •  Garantía por Escrito  •  Atención Profesional",
            ParagraphStyle('PillLine', parent=brand_sub_st, fontSize=7, leading=9)
        ),
    ]

    contact_right = [
        Paragraph("<b>¡ESCRÍBENOS!</b>", contact_right_st),
        Paragraph("WhatsApp / Cel: <b>71070269</b>", contact_right_st),
        Paragraph("Síguenos en TikTok: <b>Phone Fix</b>", contact_right_st),
        Paragraph(f"Control: <b>{escape(receipt_num)}</b>", contact_right_st),
    ]

    if logo_el != "":
        top_hdr = Table([[logo_el, brand_center, contact_right]], colWidths=[62, 338, 160])
    else:
        top_hdr = Table([[brand_center, contact_right]], colWidths=[400, 160])

    top_hdr.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
    ]))
    story.append(top_hdr)
    story.append(HRFlowable(width="100%", thickness=0.8, color=black, spaceBefore=2, spaceAfter=5))

    # =========================================================================
    # 2. BARRA DE TÍTULO (RECIBO / ORDEN DE TRABAJO) + CAJA FECHA / HORA / AM-PM
    # =========================================================================
    rec_date_str, rec_time_str, rec_am, rec_pm = _format_dt_12h(order.created_at)

    ampm_rec_tbl = Table(
        [
            [_checkbox_row(rec_am, "AM", check_lbl_st, 42)],
            [_checkbox_row(rec_pm, "PM", check_lbl_st, 42)],
        ],
        colWidths=[42],
    )
    ampm_rec_tbl.setStyle(TableStyle([
        ('LEFTPADDING', (0, 0), (-1, -1), 3),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))

    control_box = Table(
        [
            [
                Paragraph("Nº DE RECIBO / ORDEN", tiny_hdr_st),
                Paragraph("FECHA DE RECEPCIÓN", tiny_hdr_st),
                Paragraph("HORA", tiny_hdr_st),
                Paragraph("TURNO", tiny_hdr_st),
            ],
            [
                Paragraph(f"#{escape(clean_ticket)}", ticket_big_st),
                Paragraph(rec_date_str, center_val_st),
                Paragraph(rec_time_str, center_val_st),
                ampm_rec_tbl,
            ],
        ],
        colWidths=[116, 114, 72, 50],
    )
    control_box.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.75, black),
        ('INNERGRID', (0, 0), (-1, -1), 0.5, soft_rule),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, 0), 2),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
        ('TOPPADDING', (0, 1), (-1, 1), 3),
        ('BOTTOMPADDING', (0, 1), (-1, 1), 3),
    ]))

    title_left = [
        Paragraph("<b>RECIBO — ORDEN DE TRABAJO</b>", doc_main_st),
        Paragraph("RECEPCIÓN Y ENTREGA DE EQUIPOS", doc_sub_st),
    ]

    title_bar = Table([[title_left, control_box]], colWidths=[208, 352])
    title_bar.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(title_bar)
    story.append(Spacer(1, 6))

    # =========================================================================
    # 3. FILA 1: DATOS DEL CLIENTE (IZQ) | DATOS DEL EQUIPO (DER)
    # =========================================================================
    client = order.client
    device = order.device

    phone_txt = _safe_text(client.phone_primary, 40)
    if getattr(client, 'phone_reference', None):
        phone_txt += f"  (Ref: {_safe_text(client.phone_reference, 30)})"

    ci_txt = _safe_text(client.ci, 40) or "____________________________________"
    addr_txt = _safe_text(getattr(client, 'address', None), 65) or "____________________________________"

    client_rows = Table(
        [
            [_section_header_box("DATOS DEL CLIENTE", COL_W - 2, sec_hdr_st)],
            [Paragraph(f"<b>Nombre Completo:</b>  {_safe_text(client.full_name, 55)}", field_st)],
            [Paragraph(f"<b>Teléfono / WhatsApp:</b>  {phone_txt}", field_st)],
            [Paragraph(f"<b>C.I.:</b>  {ci_txt}", field_st)],
            [Paragraph(f"<b>Dirección (Opcional):</b>  {addr_txt}", field_st)],
        ],
        colWidths=[COL_W],
    )
    client_rows.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.75, black),
        ('LINEBELOW', (0, 1), (0, 3), 0.4, soft_rule),
        ('LEFTPADDING', (0, 0), (-1, 0), 0),
        ('RIGHTPADDING', (0, 0), (-1, 0), 0),
        ('TOPPADDING', (0, 0), (-1, 0), 0),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
        ('LEFTPADDING', (0, 1), (-1, -1), 6),
        ('RIGHTPADDING', (0, 1), (-1, -1), 6),
        ('TOPPADDING', (0, 1), (-1, -1), 3.5),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 3.5),
    ]))

    brand_txt = _safe_text(device.brand if device else "", 28)
    model_txt = _safe_text(device.model if device else "", 36)
    color_txt = _safe_text(device.color if device else "", 28) or "No especificado"
    imei_val = (device.imei or device.imei_printed) if device else ""
    imei_txt = _safe_text(imei_val, 45) or "____________________________________"
    promise_txt = (
        order.delivery_promise_date.strftime("%d / %m / %Y")
        if order.delivery_promise_date
        else "Por confirmar"
    )

    brand_model_inner = Table(
        [[
            Paragraph(f"<b>Marca:</b>  {brand_txt}", field_st),
            Paragraph(f"<b>Modelo:</b>  {model_txt}", field_st),
        ]],
        colWidths=[(COL_W - 12) * 0.45, (COL_W - 12) * 0.55],
    )
    brand_model_inner.setStyle(TableStyle([
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 2),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))

    device_rows = Table(
        [
            [_section_header_box("DATOS DEL EQUIPO", COL_W - 2, sec_hdr_st)],
            [brand_model_inner],
            [Paragraph(f"<b>IMEI / Serial:</b>  {imei_txt}", field_st)],
            [Paragraph(f"<b>Color:</b>  {color_txt}", field_st)],
            [Paragraph(f"<b>Tiempo Estimado de Entrega:</b>  {promise_txt}", field_st)],
        ],
        colWidths=[COL_W],
    )
    device_rows.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.75, black),
        ('LINEBELOW', (0, 1), (0, 3), 0.4, soft_rule),
        ('LEFTPADDING', (0, 0), (-1, 0), 0),
        ('RIGHTPADDING', (0, 0), (-1, 0), 0),
        ('TOPPADDING', (0, 0), (-1, 0), 0),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
        ('LEFTPADDING', (0, 1), (-1, -1), 6),
        ('RIGHTPADDING', (0, 1), (-1, -1), 6),
        ('TOPPADDING', (0, 1), (-1, -1), 3.5),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 3.5),
    ]))

    row1 = Table([[client_rows, "", device_rows]], colWidths=[COL_W, GAP_W, COL_W])
    row1.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(row1)
    story.append(Spacer(1, 6))

    # =========================================================================
    # 4. FILA 2: PROBLEMA REPORTADO (IZQ) | ESTADO FÍSICO AL RECIBIR (DER)
    # =========================================================================
    reported_problem, checks, otros_str, intake_obs = _parse_intake_details(order)
    otros_display = f"Otros: <u>{_safe_text(otros_str, 26)}</u>" if otros_str else "Otros: _____________"

    problem_box = Table(
        [
            [_section_header_box("PROBLEMA REPORTADO POR EL CLIENTE", COL_W - 2, sec_hdr_st)],
            [Paragraph(_safe_text(reported_problem, 260) or "&nbsp;", field_st)],
            [Paragraph("&nbsp;", field_st)],
            [Paragraph("&nbsp;", field_st)],
            [Paragraph("&nbsp;", field_st)],
        ],
        colWidths=[COL_W],
        rowHeights=[None, None, 17, 17, 17],
    )
    problem_box.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.75, black),
        ('LINEBELOW', (0, 1), (0, 3), 0.4, soft_rule),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, 0), 0),
        ('RIGHTPADDING', (0, 0), (-1, 0), 0),
        ('TOPPADDING', (0, 0), (-1, 0), 0),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
        ('LEFTPADDING', (0, 1), (-1, -1), 6),
        ('RIGHTPADDING', (0, 1), (-1, -1), 6),
        ('TOPPADDING', (0, 1), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 4),
    ]))

    half_chk_w = (COL_W - 14) / 2.0
    chk_grid = Table(
        [
            [
                _checkbox_row(checks["pantalla"], "Pantalla rota / quebrada", check_lbl_st, half_chk_w),
                _checkbox_row(checks["camara"], "Cámara dañada", check_lbl_st, half_chk_w),
            ],
            [
                _checkbox_row(checks["tapa"], "Tapa trasera rota", check_lbl_st, half_chk_w),
                _checkbox_row(checks["no_enciende"], "No enciende", check_lbl_st, half_chk_w),
            ],
            [
                _checkbox_row(checks["golpes"], "Golpes / Abolladuras", check_lbl_st, half_chk_w),
                _checkbox_row(checks["buen_estado"], "Equipo en buen estado", check_lbl_st, half_chk_w),
            ],
            [
                _checkbox_row(checks["mojado"], "Equipo mojado / Humedad", check_lbl_st, half_chk_w),
                _checkbox_row(bool(otros_str), otros_display, check_lbl_st, half_chk_w),
            ],
        ],
        colWidths=[half_chk_w, half_chk_w],
    )
    chk_grid.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 1),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 1),
    ]))

    obs_intake_txt = _safe_text(intake_obs, 90) or "____________________________________"
    cond_box = Table(
        [
            [_section_header_box("ESTADO FÍSICO AL RECIBIR", COL_W - 2, sec_hdr_st)],
            [chk_grid],
            [Paragraph(f"<b>Observaciones:</b>  {obs_intake_txt}", field_st)],
        ],
        colWidths=[COL_W],
    )
    cond_box.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.75, black),
        ('LINEABOVE', (0, 2), (0, 2), 0.4, soft_rule),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, 0), 0),
        ('RIGHTPADDING', (0, 0), (-1, 0), 0),
        ('TOPPADDING', (0, 0), (-1, 0), 0),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
        ('LEFTPADDING', (0, 1), (-1, -1), 6),
        ('RIGHTPADDING', (0, 1), (-1, -1), 6),
        ('TOPPADDING', (0, 1), (-1, -1), 3.5),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 3.5),
    ]))

    row2 = Table([[problem_box, "", cond_box]], colWidths=[COL_W, GAP_W, COL_W])
    row2.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(row2)
    story.append(Spacer(1, 6))

    # =========================================================================
    # 5. FILA 3: ACCESORIOS ADQUIRIDOS (IZQ) | DETALLE TÉCNICO PHONE FIX (DER)
    # =========================================================================
    # Desglose financiero seguro (usa SIEMPRE part.price al cliente, NUNCA part.cost privado de caseta)
    parts_list = list(order.parts.all())
    extra_items = [p for p in parts_list if getattr(p, 'adds_to_total', False)]
    repair_parts = [p for p in parts_list if not getattr(p, 'adds_to_total', False)]

    manual_acc = (getattr(order, 'accessories_notes', None) or '').strip()
    extra_acc_str = ", ".join(
        f"{p.name} (Bs. {p.price:.2f})" if p.price > 0 else p.name
        for p in extra_items if p.name
    )
    combined_acc = " | ".join(x for x in (manual_acc, extra_acc_str) if x)
    acc_txt = _safe_text(combined_acc, 320)

    parts_names = ", ".join(p.name for p in repair_parts if p.name)
    est_total = order.estimated_total or Decimal('0')
    extras_total = sum((p.price for p in extra_items), Decimal('0'))
    repair_only_total = max(Decimal('0'), est_total - extras_total)
    initial_dep = (order.deposit_cash or Decimal('0')) + (order.deposit_qr or Decimal('0'))
    total_paid = order.total_collected
    rem_balance = order.remaining_balance

    reparacion_bs_str = f"Bs. {repair_only_total:.2f}"
    accesorios_bs_str = f"Bs. {extras_total:.2f}" if extras_total > Decimal('0') else "No aplica"
    total_cobrado_bs_str = f"Bs. {total_paid:.2f}"

    # Resumen de anticipo/saldo (y cambio si aplica) para respaldo ante el cliente
    change_amt = getattr(order, 'change_amount', None) or Decimal('0')
    change_mtd = getattr(order, 'change_method', 'EFECTIVO') or 'EFECTIVO'
    change_extra = (
        f"   |   <b>Cambio ({'QR' if change_mtd == 'QR' else 'Ef.'}):</b> Bs. {change_amt:.2f}"
        if change_amt > 0
        else ""
    )
    payment_summary_lines = [
        Paragraph(
            f"<b>Presupuesto Cotizado:</b> Bs. {est_total:.2f}   |   "
            f"<b>Anticipo/Seña:</b> Bs. {initial_dep:.2f}   |   "
            f"<b>Saldo Pendiente:</b> Bs. {rem_balance:.2f}{change_extra}",
            ParagraphStyle('PaySub', parent=field_st, fontSize=7.0, leading=9.0),
        )
    ]

    acc_box = Table(
        [
            [_section_header_box("ACCESORIOS ADQUIRIDOS", COL_W - 2, sec_hdr_st)],
            [Paragraph("<b>Descripción:</b>", field_st)],
            [Paragraph(acc_txt or "&nbsp;", field_st)],
            [payment_summary_lines[0]],
        ],
        colWidths=[COL_W],
        rowHeights=[None, 16, 94, None],
    )
    acc_box.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.75, black),
        ('LINEABOVE', (0, 3), (0, 3), 0.4, soft_rule),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, 0), 0),
        ('RIGHTPADDING', (0, 0), (-1, 0), 0),
        ('TOPPADDING', (0, 0), (-1, 0), 0),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
        ('LEFTPADDING', (0, 1), (-1, -1), 6),
        ('RIGHTPADDING', (0, 1), (-1, -1), 6),
        ('TOPPADDING', (0, 1), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 3.5),
    ]))

    diag_txt = _safe_text(order.technician_notes, 110) or "_________________________________________"
    work_txt = _safe_text(order.authorized_work, 100) or "_________________________________________"
    parts_txt = _safe_text(parts_names, 100) or "_________________________________________"

    sub_w = (COL_W - 14) / 3.0
    money_boxes = Table(
        [
            [
                Paragraph("TOTAL REPARACIÓN:", tiny_hdr_left_st),
                Paragraph("TOTAL ACCESORIOS:", tiny_hdr_left_st),
                Paragraph("TOTAL COBRADO:", tiny_hdr_left_st),
            ],
            [
                Paragraph(reparacion_bs_str, money_val_st),
                Paragraph(accesorios_bs_str, money_val_st),
                Paragraph(total_cobrado_bs_str, money_val_st),
            ],
        ],
        colWidths=[sub_w, sub_w, sub_w],
    )
    money_boxes.setStyle(TableStyle([
        ('BOX', (0, 0), (0, 1), 0.6, black),
        ('BOX', (1, 0), (1, 1), 0.6, black),
        ('BOX', (2, 0), (2, 1), 0.6, black),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ('TOPPADDING', (0, 0), (-1, 0), 2),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 1),
        ('TOPPADDING', (0, 1), (-1, 1), 1),
        ('BOTTOMPADDING', (0, 1), (-1, 1), 3),
    ]))

    no_warranty = (
        order.warranty == "SIN_GARANTIA"
        or order.status == "ENTREGADO_SIN_REPARAR"
    )
    w_days = _warranty_days_label(order)
    vence_str = (
        "No aplica"
        if no_warranty
        else (
            order.warranty_expires_at.strftime("%d / %m / %Y")
            if order.warranty_expires_at
            else "___ / ___ / _____"
        )
    )
    if no_warranty:
        warranty_label_html = "<b>GARANTÍA:</b> No aplica"
    elif order.warranty == "PERSONALIZADO":
        warranty_label_html = f"<b>GARANTÍA:</b> {w_days}"
    else:
        warranty_label_html = f"<b>GARANTÍA:</b>  <u>&nbsp;{w_days}&nbsp;</u>  DÍAS"

    w_half = (COL_W - 14) / 2.0
    warranty_row = Table(
        [[
            Paragraph(warranty_label_html, field_st),
            Paragraph(f"<b>VENCE:</b>  {vence_str}", field_st),
        ]],
        colWidths=[w_half, w_half],
    )
    warranty_row.setStyle(TableStyle([
        ('LINEAFTER', (0, 0), (0, 0), 0.5, soft_rule),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (0, 0), 0),
        ('LEFTPADDING', (1, 0), (1, 0), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 2),
        ('TOPPADDING', (0, 0), (-1, -1), 2),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 1),
    ]))

    tech_box = Table(
        [
            [_section_header_box("DETALLE TÉCNICO — PHONE FIX", COL_W - 2, sec_hdr_st)],
            [Paragraph(f"<b>DIAGNÓSTICO TÉCNICO:</b>  {diag_txt}", field_st)],
            [Paragraph(f"<b>REPARACIÓN A REALIZAR:</b>  {work_txt}", field_st)],
            [Paragraph(f"<b>REPUESTO UTILIZADO:</b>  {parts_txt}", field_st)],
            [money_boxes],
            [warranty_row],
        ],
        colWidths=[COL_W],
    )
    tech_box.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.75, black),
        ('LINEBELOW', (0, 1), (0, 3), 0.4, soft_rule),
        ('LINEABOVE', (0, 5), (0, 5), 0.4, soft_rule),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, 0), 0),
        ('RIGHTPADDING', (0, 0), (-1, 0), 0),
        ('TOPPADDING', (0, 0), (-1, 0), 0),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 2),
        ('LEFTPADDING', (0, 1), (-1, -1), 6),
        ('RIGHTPADDING', (0, 1), (-1, -1), 6),
        ('TOPPADDING', (0, 1), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 1), (-1, -1), 3),
    ]))

    row3 = Table([[acc_box, "", tech_box]], colWidths=[COL_W, GAP_W, COL_W])
    row3.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(row3)
    story.append(Spacer(1, 6))

    # =========================================================================
    # 6. FILA 4 INFERIOR: ENTREGA, CONFORMIDAD Y FIRMAS (ANCHO COMPLETO 560 PT)
    # =========================================================================
    del_date_str, del_time_str, del_am, del_pm = _format_dt_12h(order.delivered_at)
    is_delivered_ok = order.status == "ENTREGADO_REPARADO"
    is_delivered_unfixed = order.status == "ENTREGADO_SIN_REPARAR"
    del_obs_txt = _safe_text(order.tech_observations, 95) or "____________________________"

    del_ampm_inline = Table(
        [[
            Paragraph(f"<b>HORA:</b> {del_time_str}", field_st),
            _checkbox_row(del_am, "AM", check_lbl_st, 34),
            _checkbox_row(del_pm, "PM", check_lbl_st, 34),
        ]],
        colWidths=[62, 34, 34],
    )
    del_ampm_inline.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))

    col_del_date = [
        Paragraph("<b>FECHA DE ENTREGA:</b>", tiny_hdr_left_st),
        Spacer(1, 3),
        Paragraph(del_date_str, field_st),
        Spacer(1, 6),
        del_ampm_inline,
    ]

    sino_tbl = Table(
        [[
            _checkbox_row(is_delivered_ok, "<b>SÍ</b>", check_lbl_st, 45),
            _checkbox_row(is_delivered_unfixed, "<b>NO</b>", check_lbl_st, 45),
        ]],
        colWidths=[55, 55],
    )
    sino_tbl.setStyle(TableStyle([
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 2),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 2),
    ]))

    col_del_cond = [
        Paragraph("<b>EQUIPO ENTREGADO EN ÓPTIMAS CONDICIONES:</b>", tiny_hdr_left_st),
        sino_tbl,
        Spacer(1, 2),
        Paragraph(f"<b>OBSERVACIONES:</b> {del_obs_txt}", ParagraphStyle('DObs', parent=field_st, fontSize=7.3, leading=9)),
    ]

    def _build_sig_box(s3_key, max_w=104.0, max_h=24.0):
        inner = Spacer(1, max_h)
        if s3_key:
            try:
                from .signatures import download_signature_bytes
                from PIL import Image as PILImg
                raw = download_signature_bytes(s3_key)
                if raw:
                    with PILImg.open(io.BytesIO(raw)) as pil_im:
                        pw, ph = pil_im.size
                    if pw > 0 and ph > 0:
                        scale = min(max_w / float(pw), max_h / float(ph))
                        img_el = Image(io.BytesIO(raw), width=pw * scale, height=ph * scale)
                        img_el.hAlign = 'CENTER'
                        inner = img_el
            except Exception as e:
                print(f"Aviso incrustando firma en PDF ({s3_key}): {e}")

        box = Table([[inner]], colWidths=[114], rowHeights=[max_h + 2])
        box.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'BOTTOM'),
            ('LEFTPADDING', (0, 0), (-1, -1), 0),
            ('RIGHTPADDING', (0, 0), (-1, -1), 0),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 1),
        ]))
        return box

    col_sig_client = [
        Paragraph("RECIBÍ CONFORME:", sig_lbl_st),
        _build_sig_box(getattr(order, 'client_signature_s3_key', None)),
        Paragraph("___________________________<br/><b>Firma del Cliente</b>", sig_lbl_st),
    ]

    official_sig_key = None
    official_signer_label = "Firma del Técnico"
    try:
        from .models import WorkshopSetting
        ws = WorkshopSetting.get_solo()
        official_sig_key = ws.official_signature_s3_key
        if ws.official_signer_name and ws.official_signer_name.strip():
            official_signer_label = escape(ws.official_signer_name.strip())
    except Exception:
        pass

    col_sig_tech = [
        Paragraph("ENTREGADO POR:", sig_lbl_st),
        _build_sig_box(official_sig_key),
        Paragraph(f"___________________________<br/><b>{official_signer_label}</b>", sig_lbl_st),
    ]

    delivery_bar = Table(
        [[col_del_date, col_del_cond, col_sig_client, col_sig_tech]],
        colWidths=[136, 176, 124, 124],
    )
    delivery_bar.setStyle(TableStyle([
        ('BOX', (0, 0), (-1, -1), 0.75, black),
        ('LINEAFTER', (0, 0), (2, 0), 0.5, soft_rule),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('ALIGN', (2, 0), (3, 0), 'CENTER'),
        ('LEFTPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]))
    story.append(delivery_bar)
    story.append(Spacer(1, 4))

    # =========================================================================
    # 7. NOTA DE GARANTÍA DINÁMICA Y PIE DE PÁGINA ECO-TINTA (SIN BARRA NEGRA)
    # =========================================================================
    if no_warranty:
        conditions_html = (
            "<b>Garantía: No aplica.</b> "
            "Equipos no retirados pasados 90 días desde su ingreso quedan sujetos a política de abandono del taller."
        )
    elif order.warranty == "PERSONALIZADO":
        conditions_html = (
            f"<b>Condiciones (Garantía: {w_days}):</b> La garantía cubre únicamente defectos de la pieza instalada o servicio realizado con sellos intactos. "
            "No cubre golpes, presión, roturas posteriores, humedad ni equipos no retirados pasados 90 días."
        )
    else:
        conditions_html = (
            f"<b>Condiciones (Garantía de {w_days} días):</b> La garantía cubre únicamente defectos de la pieza instalada o servicio realizado con sellos intactos. "
            "No cubre golpes, presión, roturas posteriores, humedad ni equipos no retirados pasados 90 días."
        )

    story.append(Paragraph(conditions_html, legal_tiny_st))
    story.append(HRFlowable(width="100%", thickness=0.75, color=black, spaceBefore=3, spaceAfter=3))

    footer_tbl = Table(
        [[
            Paragraph("Montero, Santa Cruz – Bolivia   |   Cel / WhatsApp: 71070269", footer_left_st),
            Paragraph("CUIDAMOS TU EQUIPO COMO SI FUERA NUESTRO — PHONE FIX", footer_right_st),
        ]],
        colWidths=[280, 280],
    )
    footer_tbl.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 0),
        ('RIGHTPADDING', (0, 0), (-1, -1), 0),
        ('TOPPADDING', (0, 0), (-1, -1), 0),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
    ]))
    story.append(footer_tbl)

    # Construir PDF en memoria
    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()

    # Subir a MinIO S3 (eliminando clave previa distinta si existía para ahorrar almacenamiento)
    s3 = get_s3_client()
    bucket_name = os.environ.get('MINIO_BUCKET_NAME', 'phonefix-media')
    ensure_bucket_exists(s3, bucket_name)

    old_key = order.invoice_pdf_key
    safe_ticket = clean_ticket.replace('/', '_').replace('-', '_')
    s3_key = f"receipts/recibo_{safe_ticket}.pdf"

    if old_key and old_key != s3_key:
        try:
            s3.delete_object(Bucket=bucket_name, Key=old_key)
        except Exception:
            pass

    s3.put_object(
        Bucket=bucket_name,
        Key=s3_key,
        Body=pdf_bytes,
        ContentType='application/pdf',
        CacheControl='no-cache, no-store, must-revalidate',
    )

    order.invoice_pdf_key = s3_key
    order.invoice_number = receipt_num
    order.invoice_generated_at = timezone.now()
    order.save(update_fields=['invoice_pdf_key', 'invoice_number', 'invoice_generated_at'])

    public_url = get_public_url(s3_key)
    return s3_key, public_url


def render_receipt_png_base64(order, dpi: int = 180) -> str:
    """
    Convierte al vuelo el Recibo PDF de la orden a una imagen PNG nítida en Base64
    (0 bytes adicionales en MinIO) lista para copiar al portapapeles o enviar por WhatsApp
    sin exponer ninguna URL del servidor.
    """
    import base64
    try:
        import fitz  # PyMuPDF
    except ImportError as exc:
        raise RuntimeError(
            "PyMuPDF no está instalado en el contenedor backend. Ejecuta 'docker compose up -d --build' para instalar pymupdf."
        ) from exc

    # Verificar si hace falta regenerar el PDF (sin PDF previo, o si cambió la firma cliente/oficial después)
    needs_regen = not order.invoice_pdf_key
    if not needs_regen and order.invoice_generated_at:
        if getattr(order, 'client_signed_at', None) and order.client_signed_at > order.invoice_generated_at:
            needs_regen = True
        else:
            try:
                from .models import WorkshopSetting
                ws = WorkshopSetting.get_solo()
                if ws.official_signature_updated_at and ws.official_signature_updated_at > order.invoice_generated_at:
                    needs_regen = True
            except Exception:
                pass

    if needs_regen:
        generate_repair_invoice_pdf(order)
        order.refresh_from_db()

    s3 = get_s3_client()
    bucket_name = os.environ.get('MINIO_BUCKET_NAME', 'phonefix-media')
    try:
        obj = s3.get_object(Bucket=bucket_name, Key=order.invoice_pdf_key)
        pdf_bytes = obj['Body'].read()
    except Exception:
        # Si no estaba en MinIO, regenerar y leer de nuevo
        generate_repair_invoice_pdf(order)
        order.refresh_from_db()
        obj = s3.get_object(Bucket=bucket_name, Key=order.invoice_pdf_key)
        pdf_bytes = obj['Body'].read()

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    try:
        page = doc.load_page(0)
        zoom = dpi / 72.0
        pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
        png_bytes = pix.tobytes("png")
    finally:
        doc.close()

    encoded = base64.b64encode(png_bytes).decode("ascii")
    return f"data:image/png;base64,{encoded}"
