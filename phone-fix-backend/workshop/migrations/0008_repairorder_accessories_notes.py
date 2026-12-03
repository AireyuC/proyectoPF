from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0007_photouploadsession_ticket_reservation'),
    ]

    operations = [
        migrations.AddField(
            model_name='repairorder',
            name='accessories_notes',
            field=models.TextField(blank=True, null=True, verbose_name='Accesorios Adquiridos / Incluidos'),
        ),
        migrations.AlterField(
            model_name='repairorder',
            name='invoice_pdf_key',
            field=models.CharField(blank=True, max_length=255, null=True, verbose_name='Clave MinIO Recibo PDF'),
        ),
        migrations.AlterField(
            model_name='repairorder',
            name='invoice_number',
            field=models.CharField(blank=True, max_length=50, null=True, verbose_name='Nº de Recibo / Orden'),
        ),
        migrations.AlterField(
            model_name='repairorder',
            name='invoice_generated_at',
            field=models.DateTimeField(blank=True, null=True, verbose_name='Fecha de Generación de Recibo'),
        ),
    ]
