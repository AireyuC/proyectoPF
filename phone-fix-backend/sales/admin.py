from django.contrib import admin
from .models import Sale, SaleItem, CashClose, CashSession, CashMovement

class SaleItemInline(admin.TabularInline):
    model = SaleItem
    extra = 1

@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'total', 'payment_cash', 'payment_qr', 'created_at')
    list_filter = ('created_at', 'user')
    inlines = [SaleItemInline]
    date_hierarchy = 'created_at'

@admin.register(CashClose)
class CashCloseAdmin(admin.ModelAdmin):
    list_display = ('date', 'initial_cash', 'expected_cash', 'actual_cash', 'difference', 'expected_qr_total', 'closed_by')
    list_filter = ('date', 'closed_by')
    ordering = ('-date',)

@admin.register(CashSession)
class CashSessionAdmin(admin.ModelAdmin):
    list_display = ('id', 'status', 'opened_at', 'opened_by', 'initial_cash', 'initial_qr', 'closed_at', 'closed_by', 'actual_cash', 'difference', 'actual_qr', 'difference_qr')
    list_filter = ('status', 'opened_at')
    ordering = ('-opened_at',)

@admin.register(CashMovement)
class CashMovementAdmin(admin.ModelAdmin):
    list_display = ('id', 'cash_session', 'movement_type', 'payment_method', 'amount', 'description', 'created_by', 'created_at')
    list_filter = ('movement_type', 'payment_method', 'created_at')
    search_fields = ('description',)
    ordering = ('-created_at',)
