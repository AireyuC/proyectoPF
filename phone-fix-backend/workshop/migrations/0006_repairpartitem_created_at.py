# Generated manually for PhoneFix business logic consistency

import django.utils.timezone
from django.db import migrations, models


def backfill_part_created_at(apps, schema_editor):
    RepairPartItem = apps.get_model('workshop', 'RepairPartItem')
    for part in RepairPartItem.objects.select_related('repair_order').all():
        if part.repair_order_id and part.repair_order.created_at:
            part.created_at = part.repair_order.created_at
            part.save(update_fields=['created_at'])


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0005_photouploadsession_devicephoto'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairpartitem',
            name='created_at',
            field=models.DateTimeField(default=django.utils.timezone.now, verbose_name='Fecha de Registro / Compra'),
        ),
        migrations.RunPython(backfill_part_created_at, migrations.RunPython.noop),
    ]
