from django.db import models
from django.core.exceptions import ValidationError


class InventoryCategory(models.Model):
    """Categoría principal de inventario (base + dinámicas creadas por el Administrador)"""
    code = models.CharField(max_length=40, unique=True, verbose_name="Código Interno")
    name = models.CharField(max_length=80, unique=True, verbose_name="Nombre de Categoría")
    is_system = models.BooleanField(default=False, verbose_name="¿Es categoría base del sistema?")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Categoría de Inventario"
        verbose_name_plural = "Categorías de Inventario"
        ordering = ['name']

    def __str__(self):
        return self.name


class InventorySubcategory(models.Model):
    """Subcategoría dependiente de una categoría (ej. Accesorio -> Cargador, Vidrio Templado)"""
    category = models.ForeignKey(
        InventoryCategory,
        related_name='subcategories',
        on_delete=models.CASCADE,
        verbose_name="Categoría Padre"
    )
    name = models.CharField(max_length=80, verbose_name="Nombre de Subcategoría")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "Subcategoría de Inventario"
        verbose_name_plural = "Subcategorías de Inventario"
        unique_together = ('category', 'name')
        ordering = ['name']

    def __str__(self):
        return f"{self.category.name} › {self.name}"


class Product(models.Model):
    class Category(models.TextChoices):
        REPUESTO = 'REPUESTO', 'Repuesto'
        ACCESORIO = 'ACCESORIO', 'Accesorio'
        HERRAMIENTA = 'HERRAMIENTA', 'Herramienta'
        SERVICIO = 'SERVICIO', 'Servicio Técnico Express'
        OTRO = 'OTRO', 'Otro'

    name = models.CharField(max_length=200, verbose_name="Nombre del Producto / Repuesto")
    # Código sincronizado automáticamente con category_ref (mantiene 100% compatibilidad con POS y Taller)
    category = models.CharField(
        max_length=40,
        default=Category.ACCESORIO,
        verbose_name="Categoría (Código)"
    )
    category_ref = models.ForeignKey(
        InventoryCategory,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='products',
        verbose_name="Categoría"
    )
    subcategory_ref = models.ForeignKey(
        InventorySubcategory,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='products',
        verbose_name="Subcategoría"
    )
    cost_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        verbose_name="Precio de Costo (Caja Chica - Privado)"
    )
    sale_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        verbose_name="Precio de Venta al Público (Bs.)"
    )

    # Flags para Inventario Progresivo (Bypass de Stock inicial)
    is_stock_managed = models.BooleanField(
        default=False,
        verbose_name="¿Controlar existencias estrictas?"
    )
    stock = models.IntegerField(default=0, verbose_name="Existencias actuales")
    min_stock = models.IntegerField(default=2, verbose_name="Alerta de Stock Mínimo")
    location = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        verbose_name="Ubicación física en tienda (Estante / Casillero)"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Producto / Repuesto"
        verbose_name_plural = "Inventario de Productos"
        ordering = ['name']

    def save(self, *args, **kwargs):
        # Auto-sincronizar category <-> category_ref para mantener compatibilidad con save_to_catalog y abandono
        if self.category_ref_id:
            if self.category_ref:
                self.category = self.category_ref.code
        elif self.category:
            cat_obj = InventoryCategory.objects.filter(code=self.category.upper()).first()
            if cat_obj:
                self.category_ref = cat_obj
                self.category = cat_obj.code

        # Validar coherencia de subcategoría con su categoría padre
        if self.subcategory_ref_id:
            sub = self.subcategory_ref
            if self.category_ref_id and sub and sub.category_id != self.category_ref_id:
                raise ValidationError("La subcategoría seleccionada no pertenece a la categoría elegida.")
            if not self.category_ref_id and sub:
                self.category_ref = sub.category
                self.category = sub.category.code

        super().save(*args, **kwargs)

    @property
    def is_low_stock(self):
        if not self.is_stock_managed:
            return False
        return self.stock <= self.min_stock

    def __str__(self):
        cat_label = self.category_ref.name if self.category_ref_id else self.category
        if self.subcategory_ref_id:
            cat_label = f"{cat_label} › {self.subcategory_ref.name}"
        return f"{self.name} ({cat_label}) - Bs. {self.sale_price}"
