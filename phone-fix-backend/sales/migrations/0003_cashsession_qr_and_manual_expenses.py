# Generated manually for PhoneFix cash session reconciliation

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('sales', '0002_cashsession'),
    ]

    operations = [
        migrations.AddField(
            model_name='cashsession',
            name='deposit_refunds_qr',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Señas Devueltas por QR (Bs.)'),
        ),
        migrations.AddField(
            model_name='cashsession',
            name='expenses_qr',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Egresos y Repuestos por QR (Bs.)'),
        ),
        migrations.AddField(
            model_name='cashsession',
            name='manual_expenses_cash',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Gastos Operativos Manuales al Cierre (Bs.)'),
        ),
    ]
