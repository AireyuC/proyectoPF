from decimal import Decimal
from django.contrib import admin
from .models import Supplier, Device, RepairOrder, RepairPartItem, DevicePhoto, PhotoUploadSession
from .invoices import generate_repair_invoice_pdf

class DevicePhotoInline(admin.TabularInline):
    model = DevicePhoto
    extra = 0
    readonly_fields = ('side', 's3_key', 'created_at')

class RepairPartItemInline(admin.TabularInline):
    model = RepairPartItem
    extra = 1
    readonly_fields = ('created_at',)

@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ('name', 'is_internal', 'market_place', 'booth_number', 'contact_name', 'phone_reference')
    list_filter = ('is_internal', 'market_place')
    search_fields = ('name', 'market_place', 'booth_number', 'contact_name', 'phone_reference')

@admin.register(Device)
class DeviceAdmin(admin.ModelAdmin):
    list_display = ('brand', 'model', 'color', 'imei', 'created_at')
    search_fields = ('brand', 'model', 'imei')
    inlines = [DevicePhotoInline]

@admin.register(PhotoUploadSession)
class PhotoUploadSessionAdmin(admin.ModelAdmin):
    list_display = ('token', 'reserved_ticket_number', 'status', 'created_by', 'expires_at', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('token', 'reserved_ticket_number')
    inlines = [DevicePhotoInline]

@admin.register(DevicePhoto)
class DevicePhotoAdmin(admin.ModelAdmin):
    list_display = ('id', 'device', 'upload_session', 'side', 's3_key', 'created_at')
    list_filter = ('side', 'created_at')

@admin.register(RepairOrder)
class RepairOrderAdmin(admin.ModelAdmin):
    list_display = ('ticket_number', 'client', 'device', 'status', 'warranty', 'estimated_total', 'cost_cash_out', 'profit', 'received_by', 'delivered_by', 'is_abandoned', 'created_at')
    list_filter = ('status', 'warranty', 'is_abandoned', 'created_at')
    search_fields = ('ticket_number', 'client__full_name', 'client__ci', 'device__brand', 'device__model')
    inlines = [RepairPartItemInline]
    date_hierarchy = 'created_at'

    def save_related(self, request, form, formsets, change):
        """Recalcula automáticamente cost_cash_out, profit y regenera el PDF del recibo si se editan repuestos o montos desde Django Admin."""
        super().save_related(request, form, formsets, change)
        obj = form.instance
        total_parts_cost = sum((p.cost for p in obj.parts.all()), Decimal('0'))
        obj.cost_cash_out = total_parts_cost
        obj.profit = obj.calculate_profit()
        obj.save(update_fields=['cost_cash_out', 'profit'])
        if obj.invoice_pdf_key:
            try:
                generate_repair_invoice_pdf(obj)
            except Exception as e:
                print(f"Aviso: no se pudo regenerar PDF tras edición en Admin de {obj.ticket_number}: {e}")
