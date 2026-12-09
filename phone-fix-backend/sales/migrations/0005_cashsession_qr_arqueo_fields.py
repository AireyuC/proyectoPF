from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('sales', '0004_cashsession_change_qr_out'),
    ]

    operations = [
        migrations.AddField(
            model_name='cashsession',
            name='initial_qr',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Fondo / Saldo Inicial en Banco QR (Bs.)'),
        ),
        migrations.AddField(
            model_name='cashsession',
            name='manual_expenses_qr',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Gastos Operativos Manuales QR al Cierre (Bs.)'),
        ),
        migrations.AddField(
            model_name='cashsession',
            name='actual_qr',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Monto Real en Banco QR (Bs.)'),
        ),
        migrations.AddField(
            model_name='cashsession',
            name='difference_qr',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Diferencia Banco QR (+/- Bs.)'),
        ),
    ]
