from django.db import models

class Sale(models.Model):
    user = models.ForeignKey('staff.User', on_delete=models.PROTECT, verbose_name="Vendedor")
    payment_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Pago en Efectivo (Bs.)")
    payment_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Pago por QR (Bs.)")
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Descuento Aplicado (Bs.)")
    discount_notes = models.CharField(max_length=150, blank=True, null=True, verbose_name="Motivo de Descuento")
    total = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Total Cobrado (Bs.)")
    receipt_minio_key = models.CharField(max_length=255, blank=True, null=True, verbose_name="Comprobante en MinIO")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Fecha de Venta")

    class Meta:
        verbose_name = "Venta Mostrador"
        verbose_name_plural = "Ventas (POS)"
        ordering = ['-created_at']

    def __str__(self):
        return f"Venta #{self.id} - Bs. {self.total} ({self.created_at.strftime('%d/%m/%Y %H:%M')})"

class SaleItem(models.Model):
    sale = models.ForeignKey(Sale, related_name='items', on_delete=models.CASCADE, verbose_name="Venta")
    product = models.ForeignKey('inventory.Product', null=True, blank=True, on_delete=models.SET_NULL, verbose_name="Producto de Catálogo")
    
    # Soporte para Venta Libre / Al Aire (Exclusiva ADMIN)
    is_manual_entry = models.BooleanField(default=False, verbose_name="¿Es ítem manual fuera de catálogo?")
    custom_name = models.CharField(max_length=200, blank=True, null=True, verbose_name="Descripción manual")
    save_to_catalog = models.BooleanField(default=False, verbose_name="¿Poblar en catálogo futuro?")
    
    quantity = models.PositiveIntegerField(default=1, verbose_name="Cantidad")
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Precio Unitario (Bs.)")
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Costo Unitario Caja Chica (Bs.)")

    class Meta:
        verbose_name = "Ítem de Venta"
        verbose_name_plural = "Ítems de Venta"

    @property
    def item_name(self):
        # Prioriza snapshot histórico (custom_name) para que editar el nombre en Inventario no altere ventas pasadas
        if self.custom_name:
            return self.custom_name
        if self.product:
            return self.product.name
        return "Ítem sin nombre"

    @property
    def subtotal(self):
        return self.quantity * self.unit_price

    def __str__(self):
        return f"{self.item_name} x{self.quantity} - Bs. {self.subtotal}"

class CashClose(models.Model):
    date = models.DateField(auto_now_add=True, verbose_name="Fecha del Cierre")
    initial_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Base de Efectivo Inicial (Bs.)")
    
    # Entradas Efectivo vs QR
    sales_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Ventas Mostrador Efectivo (Bs.)")
    sales_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Ventas Mostrador QR (Bs.)")
    repairs_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Cobros Taller Efectivo (Bs.)")
    repairs_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Cobros Taller QR (Bs.)")
    
    # Salidas y Devoluciones
    expenses_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Gastos y Repuestos Caja Chica (Bs.)")
    deposit_refunds_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Señas Devueltas por Reparaciones Fallidas (Bs.)")
    
    # Arqueo Conciliado
    expected_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Efectivo en mano esperado (Bs.)")
    actual_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Efectivo físico contado (Bs.)")
    difference = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Diferencia (+/- Bs.)")
    
    expected_qr_total = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Total esperado en extracto banco QR (Bs.)")
    receipt_minio_key = models.CharField(max_length=255, blank=True, null=True, verbose_name="Foto / Comprobante de Cierre en MinIO")
    closed_by = models.ForeignKey('staff.User', on_delete=models.PROTECT, verbose_name="Cerrado por")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Cierre de Caja Diario"
        verbose_name_plural = "Cierres de Caja Diarios"
        ordering = ['-date']

    def calculate_expected_cash(self):
        """Cálculo automático de dinero en mano"""
        return (self.initial_cash + self.sales_cash + self.repairs_cash) - (self.expenses_cash + self.deposit_refunds_cash)

    def calculate_expected_qr(self):
        """Cálculo automático de dinero bancario"""
        return self.sales_qr + self.repairs_qr

    def __str__(self):
        return f"Cierre {self.date.strftime('%d/%m/%Y')} - Dif: Bs. {self.difference}"

class CashSession(models.Model):
    class Status(models.TextChoices):
        ABIERTA = 'ABIERTA', 'Abierta'
        CERRADA = 'CERRADA', 'Cerrada'

    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ABIERTA, verbose_name="Estado de Caja")
    opened_at = models.DateTimeField(auto_now_add=True, verbose_name="Fecha y Hora de Apertura")
    opened_by = models.ForeignKey('staff.User', on_delete=models.PROTECT, related_name='opened_cash_sessions', verbose_name="Abierta por")
    initial_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Efectivo Inicial en Caja (Bs.)")
    initial_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Fondo / Saldo Inicial en Banco QR (Bs.)")
    notes = models.TextField(blank=True, null=True, verbose_name="Notas de Apertura")

    closed_at = models.DateTimeField(null=True, blank=True, verbose_name="Fecha y Hora de Cierre")
    closed_by = models.ForeignKey('staff.User', on_delete=models.PROTECT, null=True, blank=True, related_name='closed_cash_sessions', verbose_name="Cerrada por")
    close_notes = models.TextField(blank=True, null=True, verbose_name="Notas de Cierre")

    # Resumen acumulado de la sesión al cierre
    sales_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Ventas Efectivo (Bs.)")
    sales_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Ventas QR (Bs.)")
    repairs_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Taller Efectivo (Bs.)")
    repairs_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Taller QR (Bs.)")
    expenses_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Egresos y Repuestos Caseta (Bs.)")
    manual_expenses_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Gastos Operativos Manuales Efectivo al Cierre (Bs.)")
    expenses_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Egresos y Repuestos por QR (Bs.)")
    manual_expenses_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Gastos Operativos Manuales QR al Cierre (Bs.)")
    deposit_refunds_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Señas Devueltas (Bs.)")
    deposit_refunds_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Señas Devueltas por QR (Bs.)")
    change_qr_out = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Cambio Entregado por QR (Bs.)")

    expected_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Efectivo Esperado (Bs.)")
    actual_cash = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Efectivo Físico Arqueado (Bs.)")
    difference = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Diferencia (+/- Bs.)")
    expected_qr_total = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Total QR Bancario Esperado (Bs.)")
    actual_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Monto Real en Banco QR (Bs.)")
    difference_qr = models.DecimalField(max_digits=10, decimal_places=2, default=0, verbose_name="Diferencia Banco QR (+/- Bs.)")
    receipt_minio_key = models.CharField(max_length=255, blank=True, null=True, verbose_name="Foto / Comprobante Cierre en MinIO")

    class Meta:
        verbose_name = "Sesión de Caja"
        verbose_name_plural = "Sesiones de Caja"
        ordering = ['-opened_at']

    @classmethod
    def get_active_session(cls):
        """Devuelve la sesión activa actualmente abierta si existe, o None"""
        return cls.objects.filter(status=cls.Status.ABIERTA).order_by('-opened_at').first()

    @classmethod
    def assert_open(cls):
        """Valida que la caja esté abierta. Si está cerrada, lanza excepción bloqueante."""
        session = cls.get_active_session()
        if not session:
            raise PermissionError("OPERACIÓN BLOQUEADA: La caja diaria se encuentra CERRADA. Debe realizar la Apertura de Caja antes de recibir o mover dinero circulante (ventas, compras o recepciones).")
        return session

    def calculate_expected_cash(self):
        from decimal import Decimal
        qr_to_cash = sum(
            (m.amount for m in self.movements.filter(movement_type='TRASPASO_QR_A_EFECTIVO')),
            Decimal('0')
        ) if self.pk else Decimal('0')
        cash_to_qr = sum(
            (m.amount for m in self.movements.filter(movement_type='TRASPASO_EFECTIVO_A_QR')),
            Decimal('0')
        ) if self.pk else Decimal('0')
        return (self.initial_cash + self.sales_cash + self.repairs_cash + qr_to_cash) - (self.expenses_cash + self.deposit_refunds_cash + cash_to_qr)

    def calculate_expected_qr(self):
        from decimal import Decimal
        qr_to_cash = sum(
            (m.amount for m in self.movements.filter(movement_type='TRASPASO_QR_A_EFECTIVO')),
            Decimal('0')
        ) if self.pk else Decimal('0')
        cash_to_qr = sum(
            (m.amount for m in self.movements.filter(movement_type='TRASPASO_EFECTIVO_A_QR')),
            Decimal('0')
        ) if self.pk else Decimal('0')
        return (self.initial_qr + self.sales_qr + self.repairs_qr + cash_to_qr) - (self.expenses_qr + self.deposit_refunds_qr + self.change_qr_out + qr_to_cash)

    def __str__(self):
        return f"Sesión Caja #{self.id} [{self.status}] - Apertura: {self.opened_at.strftime('%d/%m/%Y %H:%M')}"


class CashMovement(models.Model):
    class MovementType(models.TextChoices):
        GASTO = 'GASTO', 'Gasto del Día (Caja Chica)'
        TRASPASO_QR_A_EFECTIVO = 'TRASPASO_QR_A_EFECTIVO', 'Traspaso Banco QR → Caja Efectivo'
        TRASPASO_EFECTIVO_A_QR = 'TRASPASO_EFECTIVO_A_QR', 'Traspaso Caja Efectivo → Banco QR'

    cash_session = models.ForeignKey(
        CashSession,
        on_delete=models.CASCADE,
        related_name='movements',
        verbose_name="Sesión de Caja"
    )
    movement_type = models.CharField(
        max_length=30,
        choices=MovementType.choices,
        default=MovementType.GASTO,
        verbose_name="Tipo de Movimiento"
    )
    payment_method = models.CharField(
        max_length=10,
        choices=[('EFECTIVO', 'Efectivo'), ('QR', 'QR / Banco')],
        default='EFECTIVO',
        verbose_name="Canal (para Gastos)"
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2, verbose_name="Monto (Bs.)")
    description = models.CharField(max_length=255, verbose_name="Descripción / Motivo")
    created_by = models.ForeignKey('staff.User', on_delete=models.PROTECT, verbose_name="Registrado por")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Fecha y Hora")

    class Meta:
        verbose_name = "Movimiento de Caja Chica"
        verbose_name_plural = "Movimientos de Caja Chica (Gastos y Traspasos)"
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.get_movement_type_display()}] Bs. {self.amount} - {self.description}"


def assert_cash_session_open():
    return CashSession.assert_open()


