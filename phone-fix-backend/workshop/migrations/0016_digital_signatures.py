from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0015_repairorder_warranty_claims'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairorder',
            name='client_signature_s3_key',
            field=models.CharField(blank=True, max_length=255, null=True, verbose_name='Clave MinIO Firma Cliente'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='client_signed_at',
            field=models.DateTimeField(blank=True, null=True, verbose_name='Fecha y Hora Firma Cliente'),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='signature_token',
            field=models.CharField(blank=True, db_index=True, max_length=64, null=True, verbose_name='Token Firma Remota'),
        ),
        migrations.CreateModel(
            name='WorkshopSetting',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('official_signature_s3_key', models.CharField(blank=True, max_length=255, null=True, verbose_name='Clave MinIO Firma Oficial Taller')),
                ('official_signer_name', models.CharField(blank=True, default='Firma del Técnico', max_length=120, verbose_name='Nombre / Etiqueta del Firmante')),
                ('official_signature_updated_at', models.DateTimeField(blank=True, null=True, verbose_name='Actualización Firma Oficial')),
                ('active_kiosk_pushed_at', models.DateTimeField(blank=True, null=True, verbose_name='Hora Envío a Pantalla Mostrador')),
                ('active_kiosk_order', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='kiosk_signature_requests', to='workshop.repairorder', verbose_name='Orden Activa en Pantalla de Firma Mostrador')),
            ],
            options={
                'verbose_name': 'Configuración del Taller',
                'verbose_name_plural': 'Configuración del Taller',
            },
        ),
    ]
