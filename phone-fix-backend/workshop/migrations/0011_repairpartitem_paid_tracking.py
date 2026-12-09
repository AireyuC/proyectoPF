from django.conf import settings
from django.db import migrations, models
from django.db.models import F
import django.db.models.deletion


def mark_historical_external_parts_paid(apps, schema_editor):
    RepairPartItem = apps.get_model('workshop', 'RepairPartItem')
    RepairPartItem.objects.filter(
        source_type='EXTERNAL',
        cost__gt=0,
        paid_at__isnull=True,
    ).update(is_paid=True, paid_at=F('created_at'))


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('workshop', '0010_repairpartitem_adds_to_total'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairpartitem',
            name='paid_at',
            field=models.DateTimeField(blank=True, null=True, verbose_name='Fecha y Hora de Pago al Proveedor'),
        ),
        migrations.AddField(
            model_name='repairpartitem',
            name='paid_by',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='paid_parts', to=settings.AUTH_USER_MODEL, verbose_name='Pagado por'),
        ),
        migrations.RunPython(mark_historical_external_parts_paid, migrations.RunPython.noop),
    ]
