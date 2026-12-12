from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('sales', '0007_alter_cashsession_expected_qr_total_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='sale',
            name='discount',
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10, verbose_name='Descuento Aplicado (Bs.)'),
        ),
        migrations.AddField(
            model_name='sale',
            name='discount_notes',
            field=models.CharField(blank=True, max_length=150, null=True, verbose_name='Motivo de Descuento'),
        ),
    ]
