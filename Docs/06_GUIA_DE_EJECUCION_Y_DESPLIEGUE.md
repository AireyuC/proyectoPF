# 06. Guía de Ejecución y Despliegue

Instrucciones para levantar el proyecto localmente mediante Docker Compose (con PostgreSQL, MinIO, Django y Vite) y notas sobre la infraestructura.

---

## 1. Requisitos Previos

* **Docker Desktop** (con Docker Compose v2 instalado y en ejecución).
* O alternativamente para ejecución nativa en la máquina host:
  * **Python** 3.11 o superior.
  * **Node.js** v20 o superior y **npm**.
  * **PostgreSQL** 15 instalado localmente.

---

## 2. Ejecución con Docker Compose (Recomendado)

Todo el ecosistema se gestiona a través del archivo centralizado [`.env`](file:///d:/proyectoPF/.env) en la raíz del proyecto.

### A. Iniciar y Reconstruir los Contenedores
Para compilar y aplicar cualquier cambio en caliente de forma limpia y garantizada en Docker:

```bash
# Opción recomendada directa:
docker compose up -d --build

# O en caso de requerir un reinicio completamente limpio de red y procesos:
docker compose down
docker compose up -d --build
```

Esto levantará automáticamente los 4 servicios interconectados:
1. `db_pfix`: Servidor PostgreSQL 15 en el puerto `5432`.
2. `minio_pfix`: Servidor MinIO Object Storage (API S3 en `:9000` y Consola Web en `:9001`).
3. `backend_pfix`: Servidor Django 5 + Strawberry GraphQL en el puerto `8000`.
4. `frontend_pfix`: Servidor de desarrollo Vite + React 19 en el puerto `5173`.

---

### B. Credenciales de Acceso y Usuario Administrador

#### 1. Credencial de Desarrollo Preconfigurada:
* **Usuario:** `aireyu`
* **Contraseña:** `admin123`
* **Rol:** `ADMIN` (acceso irrestricto a taller, inventario, ventas, libro contable y auditoría).

#### 2. Crear Superusuario Adicional o Alternativo:
Si se requiere generar un nuevo administrador desde la consola Docker:

```bash
# Ejecución directa en el contenedor backend_pfix:
docker compose exec backend_pfix python manage.py createsuperuser
```

Y para asignarle rol administrativo en el modelo de negocio:
```bash
docker compose exec backend_pfix python manage.py shell
```
```python
from staff.models import User
u = User.objects.get(username="tu_nuevo_usuario")
u.role = User.Roles.ADMIN
u.save()
exit()
```

#### 3. Ejecutar Migraciones de Base de Datos:
Cuando se introduzcan nuevos campos o modelos Django:
```bash
docker compose exec backend_pfix python manage.py migrate
```

---

### C. URLs de Acceso Local y en Red Móvil (Wi-Fi)
* **Aplicación Web (Desktop local):** [http://localhost:5173](http://localhost:5173)
* **Aplicación Web (Dispositivos Móviles / Red Local):** `http://<IP_LOCAL>:5173` (ejemplo: `http://192.168.0.117:5173`)
  > [!TIP]
  > El cliente Apollo (`src/lib/apolloClient.ts`) detecta automáticamente el host del navegador cuando se accede desde un teléfono o tablet en la misma red Wi-Fi, redirigiendo las peticiones GraphQL hacia `http://<IP_LOCAL>:8000/graphql/` sin requerir modificar configuraciones manuales.
* **GraphQL Playground / Strawberry:** [http://localhost:8000/graphql/](http://localhost:8000/graphql/)
* **Django Admin Panel:** [http://localhost:8000/admin/](http://localhost:8000/admin/)
* **MinIO Web Console (S3 Storage):** [http://localhost:9001](http://localhost:9001)  
  * *Usuario:* `admin`
  * *Password:* `minioadmin123`

---

### D. Configuración para Pruebas en Dispositivos Móviles (Wi-Fi)
Para que otros dispositivos (celulares, tablets en mesa de trabajo o laptops) en la misma red Wi-Fi puedan abrir la aplicación:
1. **Perfil de Red en Windows:**
   * La conexión Wi-Fi en la computadora host debe estar configurada como **"Red Privada"** (en *Configuración > Red e Internet > Wi-Fi > Propiedades > Red Privada*). Si está en "Red Pública", el Firewall de Windows bloquea conexiones entrantes de otros dispositivos.
2. **Regla de Firewall (si es requerida):**
   * En una terminal de PowerShell con privilegios de Administrador:
     ```powershell
     netsh advfirewall firewall add rule name="PhoneFix Dev" dir=in action=allow protocol=TCP localport=5173,8000
     ```
3. **URL en el Navegador Móvil:**
   * En el celular, escribir explícitamente `http://` (ej. `http://192.168.0.117:5173`). Evitar escribir `https://` en desarrollo local.

---

## 3. Configuración Maestra de Variables de Entorno (`.env`)

El archivo `.env` en la raíz del repositorio gobierna todos los contenedores:

```properties
# Django Backend Core
DEBUG=True
SECRET_KEY=django-insecure-super-secret-key-for-dev-only
ALLOWED_HOSTS=*
TIME_ZONE=America/La_Paz

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000,http://192.168.0.117:5173,http://95.111.245.9:5173

# Base de Datos PostgreSQL
DB_NAME=postgres
DB_USER=postgres
DB_PASSWORD=postgres
DB_HOST=db_pfix
DB_PORT=5432

# MinIO Object Storage
MINIO_ROOT_USER=admin
MINIO_ROOT_PASSWORD=minioadmin123
MINIO_ENDPOINT=http://minio_pfix:9000
MINIO_PUBLIC_ENDPOINT=http://localhost:9000
MINIO_BUCKET_NAME=phonefix-media

# Frontend Vite
VITE_API_URL=http://localhost:8000/graphql/
VITE_MINIO_URL=http://localhost:9000
```

---

## 4. Requisitos y Estrategia de Puesta en Producción

Para pasar del entorno de desarrollo local actual a un despliegue en servidor real (VPS) o staging sin interrumpir el desarrollo:

### A. Requisitos de Infraestructura Recomendada
* **Servidor VPS:** Ubuntu 22.04 / 24.04 LTS (Hetzner, DigitalOcean, Contabo, AWS, etc.).
* **Especificaciones mínimas:** 2 vCPUs, **3 GB a 4 GB RAM** (o 2 GB RAM + 2 GB de SWAP), 30-50 GB SSD.
* **Dominio / DNS:** Registros Tipo A apuntando a la IP pública del VPS (ej: `app.phonefix.com`).
* **Seguridad de Red (UFW / Firewall):**
  * Solo 3 puertos abiertos al público: `22` (SSH), `80` (HTTP) y `443` (HTTPS).
  * Los puertos `5432` (Postgres), `8000` (Django), `9000` y `9001` (MinIO) deben operar **exclusivamente dentro de la red interna de Docker**.

### B. Ajustes Arquitectónicos de Producción
1. **Backend:**
   * Cambiar `runserver` por servidor WSGI multicapa (**Gunicorn** con 3 workers).
   * Configurar `DEBUG=False` en las variables de entorno del servidor.
   * Restringir `ALLOWED_HOSTS` y `CORS_ALLOWED_ORIGINS` exclusivamente al dominio de producción.
   * Servir estáticos de Django Admin mediante WhiteNoise o Nginx tras ejecutar `collectstatic`.
2. **Frontend:**
   * En lugar del servidor de desarrollo Vite (`npm run dev`), generar compilado optimizado con `npm run build`.
   * Servir los archivos estáticos en producción mediante **Nginx** en un contenedor multi-etapa (*multi-stage Docker build*).
3. **Gateway y Cifrado:**
   * Nginx Reverse Proxy gestionando certificados SSL automáticos con **Let's Encrypt / Certbot**.
4. **Respaldos Automatizados:**
   * Tarea programada en cron para volcar la base de datos PostgreSQL diariamente:
     ```bash
     docker compose exec -T db_pfix pg_dump -U postgres postgres | gzip > /backups/db_$(date +%F).sql.gz
     ```
