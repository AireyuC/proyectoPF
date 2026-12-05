from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0009_repairorder_change_fields'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairpartitem',
            name='adds_to_total',
            field=models.BooleanField(default=False, verbose_name='¿Suma al total a cobrar al cliente?'),
        ),
    ]
