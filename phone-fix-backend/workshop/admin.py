from django.contrib import admin
from .models import Supplier, Device, RepairOrder, RepairPartItem, DevicePhoto, PhotoUploadSession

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
    list_display = ('ticket_number', 'client', 'device', 'status', 'warranty', 'estimated_total', 'profit', 'is_abandoned', 'created_at')
    list_filter = ('status', 'warranty', 'is_abandoned', 'created_at')
    search_fields = ('ticket_number', 'client__full_name', 'client__ci', 'device__brand', 'device__model')
    inlines = [RepairPartItemInline]
    date_hierarchy = 'created_at'
