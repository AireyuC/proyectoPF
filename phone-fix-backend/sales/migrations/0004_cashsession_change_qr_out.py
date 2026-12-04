from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('sales', '0003_cashsession_qr_and_manual_expenses'),
    ]

    operations = [
        migrations.AddField(
            model_name='cashsession',
            name='change_qr_out',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Cambio Entregado por QR (Bs.)'),
        ),
    ]
