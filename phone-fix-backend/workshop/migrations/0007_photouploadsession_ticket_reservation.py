# Generated manually for parallel ticket reservation and QR sync status

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('workshop', '0006_repairpartitem_created_at'),
    ]

    operations = [
        migrations.AddField(
            model_name='photouploadsession',
            name='reserved_ticket_number',
            field=models.CharField(blank=True, db_index=True, max_length=20, null=True, unique=True, verbose_name='Nº de Ticket Reservado'),
        ),
        migrations.AlterField(
            model_name='photouploadsession',
            name='status',
            field=models.CharField(
                choices=[
                    ('PENDIENTE', 'Pendiente'),
                    ('LISTO_RECEPCION', 'Fotos Listas para Recepción'),
                    ('COMPLETO', 'Completo'),
                    ('EXPIRADO', 'Expirado'),
                ],
                default='PENDIENTE',
                max_length=20,
                verbose_name='Estado de Sesión',
            ),
        ),
    ]
