from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('clients', '0002_client_address'),
    ]

    operations = [
        migrations.AlterField(
            model_name='client',
            name='phone_primary',
            field=models.CharField(blank=True, default='', max_length=20, verbose_name='Celular Principal (WhatsApp)'),
        ),
    ]
