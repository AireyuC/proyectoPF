from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0013_repairorder_ready_at'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairorder',
            name='is_quick_service',
            field=models.BooleanField(default=False, verbose_name='¿Servicio Rápido / Limpieza?'),
        ),
    ]
