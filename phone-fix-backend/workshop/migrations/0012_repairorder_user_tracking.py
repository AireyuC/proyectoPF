from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0011_repairpartitem_paid_tracking'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='repairorder',
            name='received_by',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='orders_received',
                to=settings.AUTH_USER_MODEL,
                verbose_name='Recibido por',
            ),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='diagnosed_by',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='orders_diagnosed',
                to=settings.AUTH_USER_MODEL,
                verbose_name='Diagnosticado por',
            ),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='repaired_by',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='orders_repaired',
                to=settings.AUTH_USER_MODEL,
                verbose_name='Reparado por',
            ),
        ),
        migrations.AddField(
            model_name='repairorder',
            name='delivered_by',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='orders_delivered',
                to=settings.AUTH_USER_MODEL,
                verbose_name='Entregado / Cobrado por',
            ),
        ),
    ]
