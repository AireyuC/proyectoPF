#!/usr/bin/env bash
# =============================================================================
# PhoneFix — Script de Respaldo Automático y Manual (PostgreSQL + MinIO + Drive)
# Uso manual:
#   sudo bash scripts/backup_phonefix.sh              # Solo Base de Datos (.sql.gz)
#   sudo bash scripts/backup_phonefix.sh --with-media # Base de Datos + Firmas/Recibos MinIO
#
# Programación recomendada en crontab (todos los días a las 02:00 AM):
#   0 2 * * * /bin/bash /home/phonefix/scripts/backup_phonefix.sh >> /home/phonefix/backups/backup.log 2>&1
#   0 3 * * 0 /bin/bash /home/phonefix/scripts/backup_phonefix.sh --with-media >> /home/phonefix/backups/backup.log 2>&1
# =============================================================================

set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-/home/phonefix}"
BACKUP_ROOT="${BACKUP_ROOT:-$PROJECT_DIR/backups}"
DB_DIR="$BACKUP_ROOT/db"
MONTHLY_DIR="$BACKUP_ROOT/monthly"
MEDIA_DIR="$BACKUP_ROOT/media"
DB_CONTAINER="${DB_CONTAINER:-phonefix_db}"
MINIO_CONTAINER="${MINIO_CONTAINER:-phonefix_minio}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
RCLONE_REMOTE="${RCLONE_REMOTE:-gdrive:PhoneFix_Backups}"

TIMESTAMP="$(date +%F_%H%M)"
DAY_OF_MONTH="$(date +%d)"
WITH_MEDIA=false

for arg in "$@"; do
  if [[ "$arg" == "--with-media" ]]; then
    WITH_MEDIA=true
  fi
done

mkdir -p "$DB_DIR" "$MONTHLY_DIR" "$MEDIA_DIR"

echo "[$(date '+%F %T')] === Iniciando respaldo PhoneFix ==="

# 1. Respaldo consistente de PostgreSQL comprimido (.sql.gz)
# Nota: pg_dump usa snapshot MVCC; seguro incluso si la caja diaria está abierta.
DB_FILE="$DB_DIR/phonefix_db_${TIMESTAMP}.sql.gz"
docker exec "$DB_CONTAINER" sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip -9 > "$DB_FILE"

if [[ ! -s "$DB_FILE" ]]; then
  echo "[ERROR] El archivo de respaldo de BD resultó vacío: $DB_FILE"
  rm -f "$DB_FILE"
  exit 1
fi
echo "[OK] Base de datos respaldada: $DB_FILE ($(du -h "$DB_FILE" | cut -f1))"

# 2. Copia mensual automática el día 1 de cada mes (no se borra con la rotación de 14 días)
if [[ "$DAY_OF_MONTH" == "01" ]]; then
  MONTHLY_FILE="$MONTHLY_DIR/phonefix_db_mensual_$(date +%Y-%m).sql.gz"
  cp "$DB_FILE" "$MONTHLY_FILE"
  echo "[OK] Copia mensual guardada: $MONTHLY_FILE"
fi

# 3. Rotación automática: borrar respaldos diarios con más de RETENTION_DAYS días
find "$DB_DIR" -type f -name "phonefix_db_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "[OK] Rotación aplicada (conservando últimos ${RETENTION_DAYS} días en $DB_DIR)"

# 4. Respaldo opcional de archivos críticos de MinIO (firmas digitales y recibos PDF)
if [[ "$WITH_MEDIA" == true ]]; then
  MEDIA_FILE="$MEDIA_DIR/phonefix_media_${TIMESTAMP}.tar.gz"
  docker exec "$MINIO_CONTAINER" sh -c 'tar -czf - -C /data/phonefix-media signatures receipts 2>/dev/null || tar -czf - -C /data .' > "$MEDIA_FILE" || true
  if [[ -s "$MEDIA_FILE" ]]; then
    echo "[OK] Archivos MinIO respaldados: $MEDIA_FILE ($(du -h "$MEDIA_FILE" | cut -f1))"
    # Conservar solo las últimas 4 copias de media para cuidar espacio del VPS
    ls -1t "$MEDIA_DIR"/phonefix_media_*.tar.gz 2>/dev/null | tail -n +5 | xargs -r rm -f
  fi
fi

# 5. Subida automática a Google Drive si rclone está instalado y configurado con el remoto
if command -v rclone >/dev/null 2>&1; then
  REMOTE_NAME="${RCLONE_REMOTE%%:*}:"
  if rclone listremotes 2>/dev/null | grep -q "^${REMOTE_NAME}$"; then
    echo "[INFO] Subiendo respaldos a Google Drive ($RCLONE_REMOTE)..."
    rclone copy "$DB_DIR" "$RCLONE_REMOTE/db" --max-age 15d
    rclone copy "$MONTHLY_DIR" "$RCLONE_REMOTE/monthly"
    if [[ "$WITH_MEDIA" == true ]]; then
      rclone copy "$MEDIA_DIR" "$RCLONE_REMOTE/media"
    fi
    echo "[OK] Sincronización con Google Drive completada."
  else
    echo "[AVISO] rclone está instalado pero el remoto '${REMOTE_NAME}' no está configurado aún."
  fi
else
  echo "[INFO] rclone no instalado (respaldo guardado solo localmente en $BACKUP_ROOT)."
fi

echo "[$(date '+%F %T')] === Respaldo finalizado correctamente ==="
