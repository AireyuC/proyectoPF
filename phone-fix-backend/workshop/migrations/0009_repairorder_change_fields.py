from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0008_repairorder_accessories_notes'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairorder',
            name='change_amount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Cambio / Vuelto Entregado (Bs.)'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='change_method',
            field=models.CharField(choices=[('EFECTIVO', 'Efectivo'), ('QR', 'QR / Banco')], default='EFECTIVO', max_length=10, verbose_name='Canal de Cambio Entregado'),
        ),
        migrations.AlterField(
            model_name='repairorder',
            name='final_payment_cash',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Saldo Final Efectivo Recibido (Bs.)'),
        ),
        migrations.AlterField(
            model_name='repairorder',
            name='final_payment_qr',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Saldo Final QR Recibido (Bs.)'),
        ),
    ]
