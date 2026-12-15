from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0014_repairorder_is_quick_service'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairorder',
            name='parent_order',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='warranty_claims',
                to='workshop.repairorder',
                verbose_name='Orden Original (Garantía)',
            ),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='is_warranty_claim',
            field=models.BooleanField(default=False, verbose_name='¿Reingreso por Garantía?'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='warranty_claim_reason',
            field=models.CharField(blank=True, max_length=40, null=True, verbose_name='Causa Técnica de Garantía'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='warranty_check_no_crack',
            field=models.BooleanField(default=True, verbose_name='Reingreso: Sin fisura / rotura'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='warranty_check_no_impact',
            field=models.BooleanField(default=True, verbose_name='Reingreso: Sin golpes'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='warranty_check_no_moisture',
            field=models.BooleanField(default=True, verbose_name='Reingreso: Sin humedad'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='warranty_refund_amount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Reembolso por Garantía (Bs.)'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='warranty_refund_method',
            field=models.CharField(
                choices=[('EFECTIVO', 'Efectivo'), ('QR', 'QR / Banco')],
                default='EFECTIVO',
                max_length=10,
                verbose_name='Canal de Reembolso Garantía',
            ),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='warranty_discount_applied',
            field=models.BooleanField(default=False, verbose_name='¿Aplicó 50% descuento (Garantía de Garantía)?'),
        ),
    ]
