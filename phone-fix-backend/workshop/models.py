from decimal import Decimal
from django.db import models
from django.utils import timezone
from datetime import timedelta

class Supplier(models.Model):
    """Directorio de proveedores y casetas (Montero, Chiriguano, La Ramada, etc.)"""
    name = models.CharField(max_length=100, unique=True, verbose_name="Nombre de la Tienda / Proveedor (Obligatorio)")
    is_internal = models.BooleanField(default=False, verbose_name="¿Es stock propio de PhoneFix?")
    market_place = models.CharField(max_length=100, blank=True, null=True, verbose_name="Lugar o Mercado (Ej: Comercial Chiriguano)")
    booth_number = models.CharField(max_length=50, blank=True, null=True, verbose_name="Nº de Caseta / Pasillo")
    address = models.CharField(max_length=150, blank=True, null=True, verbose_name="Dirección física")
    contact_name = models.CharField(max_length=100, blank=True, null=True, verbose_name="Nombre del Técnico / Encargado")
    phone_reference = models.CharField(max_length=20, blank=True, null=True, verbose_name="Celular / WhatsApp de Referencia")
    notes = models.TextField(blank=True, null=True, verbose_name="Especialidad o Notas (Ej: Pantallas OLED)")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Proveedor / Caseta"
        verbose_name_plural = "Directorio de Proveedores"
        ordering = ['name']

    def __str__(self):
        place = f" ({self.market_place})" if self.market_place else ""
        booth = f" - Caseta {self.booth_number}" if self.booth_number else ""
        return f"{self.name}{place}{booth}"

class Device(models.Model):
    brand = models.CharField(max_length=50, verbose_name="Marca")
    model = models.CharField(max_length=100, verbose_name="Modelo")
    color = models.CharField(max_length=50, blank=True, null=True, verbose_name="Color")
    
    # IMEI: Opcional por definición del negocio
    imei = models.CharField(max_length=30, blank=True, null=True, verbose_name="IMEI (Opcional)")
    imei_printed = models.CharField(max_length=30, blank=True, null=True, verbose_name="IMEI Impreso")
    
    passcode = models.CharField(max_length=100, blank=True, null=True, verbose_name="Patrón de 9 puntos o PIN")
    physical_condition = models.JSONField(default=list, verbose_name="Detalles físicos (Pantalla rota, mojado...)")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Dispositivo"
        verbose_name_plural = "Dispositivos"

    def __str__(self):
        return f"{self.brand} {self.model} ({self.color or 'Sin color'})"

class RepairOrder(models.Model):
    class Status(models.TextChoices):
        RECIBIDO = 'RECIBIDO', 'Recibido en Recepción'
        DIAGNOSTICO = 'DIAGNOSTICO', 'En Diagnóstico'
        ESPERA_CLIENTE = 'ESPERA_CLIENTE', 'Esperando Autorización de Presupuesto'
        EN_PROCESO = 'EN_PROCESO', 'En Reparación'
        REPARADO_ESPERA = 'REPARADO_ESPERA', 'Reparado (En Espera de Retiro)'
        NO_REPARABLE_ESPERA = 'NO_REPARABLE_ESPERA', 'Sin Solución (En Espera de Retiro)'
        RECHAZADO_ESPERA = 'RECHAZADO_ESPERA', 'Presupuesto Rechazado (En Espera de Retiro)'
        ENTREGADO_REPARADO = 'ENTREGADO_REPARADO', 'Entregado al Cliente (Reparado)'
        ENTREGADO_SIN_REPARAR = 'ENTREGADO_SIN_REPARAR', 'Devuelto al Cliente (Sin Reparar)'
        DECLARADO_ABANDONO = 'DECLARADO_ABANDONO', 'Declarado Abandono (> 3 Meses - Activo del Taller)'

    class WarrantyPeriod(models.TextChoices):
        THREE_WEEKS = '3_SEMANAS', '3 Semanas (Estándar)'
        TWO_WEEKS = '2_SEMANAS', '2 Semanas'
        ONE_MONTH = '1_MES', '1 Mes'
        THREE_MONTHS = '3_MESES', '3 Meses (Pantallas OLED / Original)'
        NO_WARRANTY = 'SIN_GARANTIA', 'Sin Garantía'
        CUSTOM = 'PERSONALIZADO', 'Personalizado'

    ticket_number = models.CharField(max_length=20, unique=True, verbose_name="Nº de Ticket Correlativo")
    client = models.ForeignKey('clients.Client', on_delete=models.PROTECT, related_name='repairs', verbose_name="Cliente")
    device = models.OneToOneField(Device, on_delete=models.CASCADE, verbose_name="Dispositivo")
    
    # Falla, Diagnóstico, Autorización y Observaciones
    issue_description = models.TextField(verbose_name="Falla declarada por cliente")
    technician_notes = models.TextField(blank=True, null=True, verbose_name="Diagnóstico técnico / Hallazgos de laboratorio")
    authorized_work = models.TextField(blank=True, null=True, verbose_name="Trabajo autorizado por el cliente")
    tech_observations = models.CharField(max_length=255, blank=True, null=True, verbose_name="Observaciones Técnicas (Ej: Transplante de EPROM)")
    accessories_notes = models.TextField(blank=True, null=True, verbose_name="Accesorios Adquiridos / Incluidos")

    # Garantía (3 semanas por defecto si se repara, corre desde fecha de retiro)
    warranty = models.CharField(max_length=20, choices=WarrantyPeriod.choices, default=WarrantyPeriod.THREE_WEEKS, verbose_name="Garantía")
    warranty_custom_notes = models.CharField(max_length=100, blank=True, null=True, verbose_name="Detalle de Garantía Personalizada")
    warranty_expires_at = models.DateField(blank=True, null=True, verbose_name="Fecha de Vencimiento de Garantía")

    # Proveedor del repuesto principal
    supplier = models.ForeignKey(Supplier, on_delete=models.SET_NULL, null=True, blank=True, verbose_name="Proveedor Principal")

    # --- Finanzas Trazables (Diferenciando Seña de Saldo Final) ---
    estimated_total = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Presupuesto Total Cotizado (Bs.)")
    
    # Anticipo / Seña (Al ingresar)
    deposit_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Seña en Efectivo (Bs.)")
    deposit_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Seña por QR (Bs.)")
    deposit_refunded = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Seña Devuelta si falló (Bs.)")
    deposit_refund_method = models.CharField(max_length=10, choices=[('EFECTIVO', 'Efectivo'), ('QR', 'QR / Banco')], default='EFECTIVO', verbose_name="Canal de Devolución de Seña")
    deposit_date = models.DateTimeField(blank=True, null=True, verbose_name="Fecha del Pago de Seña")

    # Saldo Final (Al retirar) y Cambio / Vuelto Entregado por la Tienda
    final_payment_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Saldo Final Efectivo Recibido (Bs.)")
    final_payment_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Saldo Final QR Recibido (Bs.)")
    change_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Cambio / Vuelto Entregado (Bs.)")
    change_method = models.CharField(max_length=10, choices=[('EFECTIVO', 'Efectivo'), ('QR', 'QR / Banco')], default='EFECTIVO', verbose_name="Canal de Cambio Entregado")

    # Costos de Caja Chica y Ganancia Neta
    cost_cash_out = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Salida de Caja Chica / Costo Repuesto (Bs.)")
    profit = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Ganancia Neta (Bs.)")

    status = models.CharField(max_length=30, choices=Status.choices, default=Status.RECIBIDO, verbose_name="Estado Operativo")
    is_quick_service = models.BooleanField(default=False, verbose_name="¿Servicio Rápido / Limpieza?")

    # --- Garantías y Reingresos Vinculados ---
    parent_order = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='warranty_claims',
        verbose_name="Orden Original (Garantía)"
    )
    is_warranty_claim = models.BooleanField(default=False, verbose_name="¿Reingreso por Garantía?")
    warranty_claim_reason = models.CharField(
        max_length=40,
        blank=True,
        null=True,
        verbose_name="Causa Técnica de Garantía"
    )
    warranty_check_no_crack = models.BooleanField(default=True, verbose_name="Reingreso: Sin fisura / rotura")
    warranty_check_no_impact = models.BooleanField(default=True, verbose_name="Reingreso: Sin golpes")
    warranty_check_no_moisture = models.BooleanField(default=True, verbose_name="Reingreso: Sin humedad")
    warranty_refund_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Reembolso por Garantía (Bs.)")
    warranty_refund_method = models.CharField(
        max_length=10,
        choices=[('EFECTIVO', 'Efectivo'), ('QR', 'QR / Banco')],
        default='EFECTIVO',
        verbose_name="Canal de Reembolso Garantía"
    )
    warranty_discount_applied = models.BooleanField(default=False, verbose_name="¿Aplicó 50% descuento (Garantía de Garantía)?")

    # --- Política de Abandono (> 3 Meses / 90 Días) ---
    is_abandoned = models.BooleanField(default=False, verbose_name="¿Declarado en abandono?")
    abandoned_at = models.DateTimeField(blank=True, null=True, verbose_name="Fecha de Declaración de Abandono")
    abandoned_authorized_by = models.ForeignKey(
        'staff.User', 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True, 
        related_name='abandoned_authorizations',
        verbose_name="Admin que autorizó absorción"
    )
    abandonment_sale_price = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True, verbose_name="Precio de Venta como Activo")
    
    # --- Referencias MinIO (S3 Keys) ---
    initial_photo_key = models.CharField(max_length=255, blank=True, null=True, verbose_name="Clave MinIO Foto Recepción")
    payment_qr_receipt_key = models.CharField(max_length=255, blank=True, null=True, verbose_name="Clave MinIO Comprobante QR")
    invoice_pdf_key = models.CharField(max_length=255, blank=True, null=True, verbose_name="Clave MinIO Recibo PDF")
    invoice_number = models.CharField(max_length=50, blank=True, null=True, verbose_name="Nº de Recibo / Orden")
    invoice_generated_at = models.DateTimeField(blank=True, null=True, verbose_name="Fecha de Generación de Recibo")
    client_signature_s3_key = models.CharField(max_length=255, blank=True, null=True, verbose_name="Clave MinIO Firma Cliente")
    client_signed_at = models.DateTimeField(blank=True, null=True, verbose_name="Fecha y Hora Firma Cliente")
    signature_token = models.CharField(max_length=64, blank=True, null=True, db_index=True, verbose_name="Token Firma Remota")

    delivery_promise_date = models.DateField(blank=True, null=True, verbose_name="Fecha prometida de entrega")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Fecha de Ingreso")
    ready_at = models.DateTimeField(blank=True, null=True, verbose_name="Fecha y Hora Listo para Retiro")
    delivered_at = models.DateTimeField(blank=True, null=True, verbose_name="Fecha y Hora Real de Retiro / Entrega")

    # --- Trazabilidad de Usuarios por Etapa ---
    received_by = models.ForeignKey(
        'staff.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='orders_received',
        verbose_name="Recibido por"
    )
    diagnosed_by = models.ForeignKey(
        'staff.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='orders_diagnosed',
        verbose_name="Diagnosticado por"
    )
    repaired_by = models.ForeignKey(
        'staff.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='orders_repaired',
        verbose_name="Reparado por"
    )
    delivered_by = models.ForeignKey(
        'staff.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='orders_delivered',
        verbose_name="Entregado / Cobrado por"
    )

    class Meta:
        verbose_name = "Orden de Servicio / Reparación"
        verbose_name_plural = "Órdenes de Reparación"
        ordering = ['-created_at']

    @property
    def total_collected(self):
        """Total neto efectivamente pagado por el cliente (descontando devoluciones, reembolsos de garantía y cambio entregado)"""
        return (
            (self.deposit_cash + self.deposit_qr + self.final_payment_cash + self.final_payment_qr)
            - self.deposit_refunded
            - self.warranty_refund_amount
            - self.change_amount
        )

    @property
    def remaining_balance(self):
        """Saldo pendiente por cobrar al entregar (0 si la orden ya fue entregada/cerrada)"""
        if self.status in (
            self.Status.ENTREGADO_REPARADO,
            self.Status.ENTREGADO_SIN_REPARAR,
            self.Status.DECLARADO_ABANDONO,
        ):
            return Decimal('0')
        paid = (
            (self.deposit_cash + self.deposit_qr + self.final_payment_cash + self.final_payment_qr)
            - self.deposit_refunded
            - self.change_amount
        )
        return max(Decimal('0'), self.estimated_total - paid)

    def calculate_profit(self):
        """Ganancia neta: Total cobrado - Costo pagado en caja chica"""
        return self.total_collected - self.cost_cash_out

    def set_delivered(self):
        """Al entregar al cliente: registra la fecha y calcula vencimiento de garantía"""
        if not self.delivered_at:
            self.delivered_at = timezone.now()
        
        # Calcular garantía si fue reparado con éxito
        if self.status == self.Status.ENTREGADO_REPARADO and self.warranty != self.WarrantyPeriod.NO_WARRANTY:
            delivery_date = timezone.localdate(self.delivered_at)
            if self.warranty == self.WarrantyPeriod.THREE_WEEKS:
                self.warranty_expires_at = delivery_date + timedelta(weeks=3)
            elif self.warranty == self.WarrantyPeriod.TWO_WEEKS:
                self.warranty_expires_at = delivery_date + timedelta(weeks=2)
            elif self.warranty == self.WarrantyPeriod.ONE_MONTH:
                self.warranty_expires_at = delivery_date + timedelta(days=30)
            elif self.warranty == self.WarrantyPeriod.THREE_MONTHS:
                self.warranty_expires_at = delivery_date + timedelta(days=90)
        
        self.profit = self.calculate_profit()
        self.save()

    def __str__(self):
        return f"Ticket #{self.ticket_number} - {self.device.brand} {self.device.model} ({self.get_status_display()})"

class RepairPartItem(models.Model):
    class SourceType(models.TextChoices):
        INTERNAL = 'INTERNAL', 'Almacén PhoneFix'
        EXTERNAL = 'EXTERNAL', 'Compra Externa (Caseta/Proveedor)'

    repair_order = models.ForeignKey(RepairOrder, related_name='parts', on_delete=models.CASCADE, verbose_name="Orden")
    source_type = models.CharField(max_length=10, choices=SourceType.choices, default=SourceType.INTERNAL, verbose_name="Origen")
    product = models.ForeignKey('inventory.Product', null=True, blank=True, on_delete=models.SET_NULL, verbose_name="Producto de Almacén")
    name = models.CharField(max_length=150, verbose_name="Descripción de la pieza / Servicio")
    cost = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Costo Caja Chica (Bs.)")
    price = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Precio Cobrado al Cliente (Bs.)")
    supplier = models.ForeignKey(Supplier, on_delete=models.SET_NULL, null=True, blank=True, verbose_name="Proveedor Externo")
    payment_method = models.CharField(max_length=10, choices=[('EFECTIVO', 'Efectivo (Caja Chica)'), ('QR', 'Transferencia / QR')], default='EFECTIVO', verbose_name="Canal de Egreso / Pago")
    is_paid = models.BooleanField(default=False, verbose_name="¿Ya se pagó al proveedor?")
    paid_at = models.DateTimeField(null=True, blank=True, verbose_name="Fecha y Hora de Pago al Proveedor")
    paid_by = models.ForeignKey('staff.User', null=True, blank=True, on_delete=models.SET_NULL, related_name='paid_parts', verbose_name="Pagado por")
    adds_to_total = models.BooleanField(default=False, verbose_name="¿Suma al total a cobrar al cliente?")
    created_at = models.DateTimeField(default=timezone.now, verbose_name="Fecha de Registro / Compra")

    class Meta:
        verbose_name = "Repuesto Imputado"
        verbose_name_plural = "Repuestos de la Reparación"

    def __str__(self):
        return f"{self.name} - Bs. {self.price}"

class PhotoUploadSession(models.Model):
    class Status(models.TextChoices):
        PENDIENTE = 'PENDIENTE', 'Pendiente'
        LISTO_RECEPCION = 'LISTO_RECEPCION', 'Fotos Listas para Recepción'
        COMPLETO = 'COMPLETO', 'Completo'
        EXPIRADO = 'EXPIRADO', 'Expirado'

    token = models.CharField(max_length=64, unique=True, db_index=True, verbose_name="Token de Sesión Móvil")
    reserved_ticket_number = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True,
        db_index=True,
        verbose_name="Nº de Ticket Reservado"
    )
    created_by = models.ForeignKey('staff.User', on_delete=models.SET_NULL, null=True, blank=True, verbose_name="Iniciado por")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDIENTE, verbose_name="Estado de Sesión")
    expires_at = models.DateTimeField(verbose_name="Fecha/Hora de Expiración")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Sesión de Carga de Fotos"
        verbose_name_plural = "Sesiones de Carga de Fotos"
        ordering = ['-created_at']

    def is_expired(self):
        return timezone.now() > self.expires_at

    def __str__(self):
        return f"Sesión Foto #{self.token[:8]} ({self.status})"

class DevicePhoto(models.Model):
    class Side(models.TextChoices):
        FRONTAL = 'FRONTAL', 'Frontal (Pantalla)'
        TRASERA = 'TRASERA', 'Trasera (Tapa y Cámaras)'
        SUPERIOR = 'SUPERIOR', 'Borde Superior'
        INFERIOR = 'INFERIOR', 'Borde Inferior (Puerto Carga)'
        IZQUIERDO = 'IZQUIERDO', 'Borde Izquierdo'
        DERECHO = 'DERECHO', 'Borde Derecho'

    device = models.ForeignKey(Device, related_name='photos', on_delete=models.CASCADE, null=True, blank=True, verbose_name="Dispositivo")
    upload_session = models.ForeignKey(PhotoUploadSession, related_name='photos', on_delete=models.SET_NULL, null=True, blank=True, verbose_name="Sesión Temporal")
    side = models.CharField(max_length=20, choices=Side.choices, verbose_name="Ángulo / Cara")
    s3_key = models.CharField(max_length=255, verbose_name="Clave en MinIO S3")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Fotografía de Dispositivo"
        verbose_name_plural = "Fotografías de Dispositivos"
        ordering = ['created_at']

    @property
    def public_url(self):
        from .invoices import get_public_url
        return get_public_url(self.s3_key)

    def __str__(self):
        dev = str(self.device) if self.device else f"Sesión {self.upload_session_id}"
        return f"Foto {self.side} - {dev}"


class WorkshopSetting(models.Model):
    """Configuración global única del taller (firma oficial única y terminal de firma en mostrador)"""
    official_signature_s3_key = models.CharField(
        max_length=255, blank=True, null=True, verbose_name="Clave MinIO Firma Oficial Taller"
    )
    official_signer_name = models.CharField(
        max_length=120, blank=True, default="Firma del Técnico", verbose_name="Nombre / Etiqueta del Firmante"
    )
    official_signature_updated_at = models.DateTimeField(
        blank=True, null=True, verbose_name="Actualización Firma Oficial"
    )
    active_kiosk_order = models.ForeignKey(
        RepairOrder,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='kiosk_signature_requests',
        verbose_name="Orden Activa en Pantalla de Firma Mostrador"
    )
    active_kiosk_pushed_at = models.DateTimeField(
        blank=True, null=True, verbose_name="Hora Envío a Pantalla Mostrador"
    )

    class Meta:
        verbose_name = "Configuración del Taller"
        verbose_name_plural = "Configuración del Taller"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return f"Configuración PhoneFix ({self.official_signer_name})"

