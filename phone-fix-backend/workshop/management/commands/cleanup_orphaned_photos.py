from django.core.management.base import BaseCommand
from workshop.cleanup import cleanup_orphaned_sessions

class Command(BaseCommand):
    help = "Limpia sesiones de fotos y archivos huérfanos en MinIO y base de datos que no llegaron a emitirse en un ticket"

    def add_arguments(self, parser):
        parser.add_argument(
            '--max-age',
            type=int,
            default=30,
            help='Edad máxima en minutos antes de considerar una sesión pendiente como huérfana/abandonada (por defecto: 30)'
        )

    def handle(self, *args, **options):
        max_age = options['max_age']
        self.stdout.write(f"Iniciando limpieza de fotos huérfanas en MinIO (antigüedad > {max_age} minutos)...")
        res = cleanup_orphaned_sessions(max_age_minutes=max_age)
        self.stdout.write(
            self.style.SUCCESS(
                f"Limpieza completada: {res['cleaned_sessions']} sesiones descartadas, {res['deleted_photos']} fotos eliminadas de MinIO."
            )
        )
