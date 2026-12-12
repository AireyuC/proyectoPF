from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0012_repairorder_user_tracking'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairorder',
            name='ready_at',
            field=models.DateTimeField(blank=True, null=True, verbose_name='Fecha y Hora Listo para Retiro'),
        ),
    ]
