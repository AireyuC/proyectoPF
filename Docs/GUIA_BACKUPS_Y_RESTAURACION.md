   # Guía de Backups (Respaldos) y Restauración — PhoneFix

Este documento explica cómo funcionan los respaldos automáticos, manuales y en Google Drive del sistema **PhoneFix**, y cómo restaurar el sistema en caso de emergencia.

---

## 1. Pregunta clave: ¿Importa si la caja diaria está abierta?
- **No bloquea ni corrompe datos:** PostgreSQL realiza respaldos con *snapshot* consistente (`pg_dump`), por lo que puedes respaldar incluso en horario laboral con la caja abierta.
- **Mejor práctica operativa:** programar el respaldo automático a las **`02:00 AM`**, cuando el taller está cerrado y la caja del día ya se cerró.

---

## 2. Frecuencia y Retención Recomendada

| Tipo de Respaldo | Frecuencia | Retención | Peso aproximado |
|---|---|---|---|
| **Base de datos PostgreSQL (`.sql.gz`)** | Diario `02:00 AM` | Últimos **14 días** + copia **mensual** (día 1) | < 20 MB / año |
| **Firmas y Recibos PDF de MinIO (`.tar.gz`)** | Semanal (Domingos `03:00 AM`) | Últimas **4 copias** | ~20–150 MB |
| **Copia fuera del VPS (Google Drive / PC Admin)** | Diario vía `rclone` o Manual desde Panel Web | Permanente en tu Drive | < 20 MB / año |

---

## 3. Respaldo Manual desde el Panel Web (Solo Administrador)

1. Entra a **Administración → Personal & Roles** (`/usuarios`).
2. En la tarjeta **Respaldo de Base de Datos (Manual)** verás si la caja está abierta o cerrada.
3. Haz clic en **"Descargar Backup Ahora (.json.gz)"**.
4. El archivo se descargará directamente a tu PC o celular (copia fuera del VPS). Puedes subirlo a tu Google Drive o guardarlo en una carpeta sincronizada.

---

## 4. Respaldo Automático en el Servidor VPS (`crontab`)

El script oficial está en [`scripts/backup_phonefix.sh`](../scripts/backup_phonefix.sh) y guarda los respaldos en `/home/phonefix/backups/` (ignorado por Git en `.gitignore`).

### Probarlo manualmente por consola
```bash
# Solo base de datos (rápido, 1 segundo)
sudo bash /home/phonefix/scripts/backup_phonefix.sh

# Base de datos + firmas digitales y recibos PDF de MinIO
sudo bash /home/phonefix/scripts/backup_phonefix.sh --with-media
```

### Activar programación automática (`crontab`)
Ejecuta `sudo crontab -e` en el VPS y agrega al final:
```cron
# Backup diario de Base de Datos a las 02:00 AM
0 2 * * * /bin/bash /home/phonefix/scripts/backup_phonefix.sh >> /home/phonefix/backups/backup.log 2>&1

# Backup semanal (Domingos 03:00 AM) incluyendo firmas y recibos PDF de MinIO
0 3 * * 0 /bin/bash /home/phonefix/scripts/backup_phonefix.sh --with-media >> /home/phonefix/backups/backup.log 2>&1
```

Verificar logs de respaldo:
```bash
tail -n 30 /home/phonefix/backups/backup.log
```

---

## 5. Sincronización Automática a Google Drive (con `rclone`)

El script `backup_phonefix.sh` ya detecta automáticamente si `rclone` tiene un remoto llamado `gdrive:`. Para vincularlo una sola vez en el VPS:

1. **Instalar `rclone` en el servidor:**
   ```bash
   sudo apt-get update && sudo apt-get install -y rclone
   ```
2. **Vincular tu cuenta de Google Drive:**
   ```bash
   sudo rclone config
   ```
   - Elige `n` (New remote) → Nombre: **`gdrive`** → Storage: **`drive`** (Google Drive).
   - Deja `client_id` y `client_secret` vacíos (Enter) → Scope: `1` (Full access) → `Use auto config?`: **`n`** (porque es un VPS sin navegador).
   - En tu PC con Windows abre una terminal con `rclone authorize "drive"`, inicia sesión en Google y pega el token resultante en el VPS.
3. **Probar conexión y subida:**
   ```bash
   sudo rclone lsd gdrive:
   sudo bash /home/phonefix/scripts/backup_phonefix.sh
   ```
   Desde ese momento, cada madrugada a las `02:00 AM` se subirá automáticamente a la carpeta **`PhoneFix_Backups/`** de tu Google Drive.

---

## 6. Cómo Restaurar un Backup en Emergencia

### A. Restaurar desde backup `.sql.gz` del servidor (PostgreSQL completo)
```bash
# 1. Detener backend para evitar escrituras mientras restauras
sudo docker compose stop backend_pfix

# 2. Restaurar el archivo elegido (reemplaza el nombre del archivo)
gunzip -c /home/phonefix/backups/db/phonefix_db_2026-12-31_0200.sql.gz | \
  sudo docker exec -i phonefix_db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'

# 3. Volver a levantar el backend
sudo docker compose start backend_pfix
```

### B. Restaurar desde backup manual web (`.json.gz`)
```bash
# 1. Copiar el archivo al contenedor backend
gunzip -c phonefix_backup_2026-12-31.json.gz > /tmp/restore.json
sudo docker cp /tmp/restore.json phonefix_backend:/tmp/restore.json

# 2. Cargar datos en Django (sobre una BD vacía y migrada)
sudo docker exec phonefix_backend python manage.py loaddata /tmp/restore.json
rm -f /tmp/restore.json
```
