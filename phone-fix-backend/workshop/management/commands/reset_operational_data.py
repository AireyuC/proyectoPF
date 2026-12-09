import os
from django.contrib.admin.models import LogEntry
from django.contrib.contenttypes.models import ContentType
from django.core.management.base import BaseCommand
from django.db import connection, transaction

from clients.models import Client
from inventory.models import Product
from sales.models import CashClose, CashMovement, CashSession, Sale, SaleItem
from staff.models import Role, User
from workshop.invoices import ensure_bucket_exists, get_s3_client
from workshop.models import (
    Device,
    DevicePhoto,
    PhotoUploadSession,
    RepairOrder,
    RepairPartItem,
    Supplier,
)


class Command(BaseCommand):
    help = (
        "Trunca de forma limpia todos los datos operativos/pruebas "
        "(Órdenes, Dispositivos, Fotos/PDFs en MinIO, Clientes, Ventas y Caja), "
        "reiniciando contadores a 1 y conservando Usuarios, Roles, Inventario y Proveedores."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--confirm",
            action="store_true",
            help="Ejecuta la limpieza directamente sin pedir confirmación interactiva.",
        )
        parser.add_argument(
            "--include-catalog",
            action="store_true",
            help="Opcional: incluye también Inventario de Productos y Directorio de Proveedores en el TRUNCATE.",
        )

    def _purge_minio_bucket(self) -> int:
        bucket_name = os.environ.get("MINIO_BUCKET_NAME", "phonefix-media")
        s3 = get_s3_client()
        ensure_bucket_exists(s3, bucket_name)

        paginator = s3.get_paginator("list_objects_v2")
        deleted_total = 0

        for page in paginator.paginate(Bucket=bucket_name):
            contents = page.get("Contents", [])
            if not contents:
                continue
            objects_to_delete = [{"Key": obj["Key"]} for obj in contents]
            s3.delete_objects(Bucket=bucket_name, Delete={"Objects": objects_to_delete})
            deleted_total += len(objects_to_delete)

        return deleted_total

    def handle(self, *args, **options):
        include_catalog = options["include_catalog"]

        operational_models = [
            RepairPartItem,
            DevicePhoto,
            PhotoUploadSession,
            RepairOrder,
            Device,
            SaleItem,
            Sale,
            CashMovement,
            CashClose,
            CashSession,
            Client,
        ]
        if include_catalog:
            operational_models.extend([Product, Supplier])

        self.stdout.write(self.style.WARNING("=== RESUMEN ACTUAL ANTES DE TRUNCATE ==="))
        for model in operational_models:
            self.stdout.write(
                f"  - {model._meta.verbose_name_plural} ({model._meta.db_table}): {model.objects.count()} registro(s)"
            )

        self.stdout.write(self.style.MIGRATE_HEADING("\n=== DATOS QUE SE CONSERVARÁN INTACTOS ==="))
        self.stdout.write(f"  - Usuarios ({User._meta.db_table}): {User.objects.count()}")
        self.stdout.write(f"  - Roles ({Role._meta.db_table}): {Role.objects.count()}")
        if not include_catalog:
            self.stdout.write(f"  - Inventario de Productos ({Product._meta.db_table}): {Product.objects.count()}")
            self.stdout.write(f"  - Proveedores ({Supplier._meta.db_table}): {Supplier.objects.count()}")

        if not options["confirm"]:
            self.stdout.write(
                self.style.WARNING(
                    "\nADVERTENCIA: Esta acción eliminará permanentemente los registros listados arriba "
                    "y todos los archivos (fotos y PDFs) del bucket en MinIO."
                )
            )
            answer = input("Escriba exactamente LIMPIAR para continuar: ").strip()
            if answer != "LIMPIAR":
                self.stdout.write(self.style.ERROR("Operación cancelada. No se modificó ningún dato."))
                return

        # 1. Vaciar bucket MinIO (fotos de inspección, sesiones QR, facturas PDF, comprobantes)
        self.stdout.write("\n[1/2] Limpiando archivos en MinIO S3...")
        deleted_files = self._purge_minio_bucket()
        self.stdout.write(self.style.SUCCESS(f"  -> {deleted_files} archivo(s) eliminado(s) de MinIO."))

        # 2. TRUNCATE TABLE ... RESTART IDENTITY sobre las tablas operativas exactas
        self.stdout.write("[2/2] Ejecutando TRUNCATE ... RESTART IDENTITY en PostgreSQL...")
        quoted_tables = ", ".join(
            connection.ops.quote_name(model._meta.db_table) for model in operational_models
        )

        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(f"TRUNCATE TABLE {quoted_tables} RESTART IDENTITY;")

            # Limpiar historial reciente del panel Django Admin solo para los modelos truncados
            cts = [ContentType.objects.get_for_model(m) for m in operational_models]
            LogEntry.objects.filter(content_type__in=cts).delete()

        self.stdout.write(
            self.style.SUCCESS(
                "\nSistema limpio con éxito:\n"
                "  - Tablas operativas truncadas y secuencias de ID reiniciadas a 1.\n"
                "  - Próximo ticket de recepción iniciará en #PF-AAMM-0001.\n"
                "  - Usuarios, Roles/Permisos"
                + ("" if include_catalog else ", Inventario y Proveedores")
                + " conservados intactos."
            )
        )
