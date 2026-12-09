from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('sales', '0005_cashsession_qr_arqueo_fields'),
    ]

    operations = [
        migrations.CreateModel(
            name='CashMovement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('movement_type', models.CharField(choices=[('GASTO', 'Gasto del Día (Caja Chica)'), ('TRASPASO_QR_A_EFECTIVO', 'Traspaso Banco QR → Caja Efectivo'), ('TRASPASO_EFECTIVO_A_QR', 'Traspaso Caja Efectivo → Banco QR')], default='GASTO', max_length=30, verbose_name='Tipo de Movimiento')),
                ('payment_method', models.CharField(choices=[('EFECTIVO', 'Efectivo'), ('QR', 'QR / Banco')], default='EFECTIVO', max_length=10, verbose_name='Canal (para Gastos)')),
                ('amount', models.DecimalField(decimal_places=2, max_digits=10, verbose_name='Monto (Bs.)')),
                ('description', models.CharField(max_length=255, verbose_name='Descripción / Motivo')),
                ('created_at', models.DateTimeField(auto_now_add=True, verbose_name='Fecha y Hora')),
                ('cash_session', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='movements', to='sales.cashsession', verbose_name='Sesión de Caja')),
                ('created_by', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, to=settings.AUTH_USER_MODEL, verbose_name='Registrado por')),
            ],
            options={
                'verbose_name': 'Movimiento de Caja Chica',
                'verbose_name_plural': 'Movimientos de Caja Chica (Gastos y Traspasos)',
                'ordering': ['-created_at'],
            },
        ),
    ]
