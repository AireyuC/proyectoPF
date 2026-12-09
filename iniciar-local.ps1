<#
===============================================================================
 PHONEFIX - GUÍA Y ATAJOS DE COMANDOS (LOCAL OFFLINE vs. PRODUCCIÓN VPS)
===============================================================================
 Puedes ejecutar cualquiera de estos comandos línea por línea en PowerShell,
 o usar los atajos de este script:  .\iniciar-local.ps1 <accion>

 -----------------------------------------------------------------------------
 1) EN TU PC LOCAL / OFFLINE (Rama: Dev/local)
 -----------------------------------------------------------------------------
 # Primera vez (con internet, descarga imágenes y construye contenedores):
 docker compose -f docker-compose.yml -f docker-compose.local.yml up -d --build

 # Arrancar en el día a día (funciona 100% OFFLINE tras el primer build):
 docker compose -f docker-compose.yml -f docker-compose.local.yml up -d

 # Detener contenedores locales:
 docker compose -f docker-compose.yml -f docker-compose.local.yml down

 # Reiniciar backend y frontend local:
 docker compose -f docker-compose.yml -f docker-compose.local.yml restart backend_pfix frontend_pfix

 # Ver logs del backend en vivo:
 docker compose -f docker-compose.yml -f docker-compose.local.yml logs -f backend_pfix

 # Aplicar migraciones en local:
 docker compose -f docker-compose.yml -f docker-compose.local.yml exec backend_pfix python manage.py migrate

 # Crear roles/permisos RBAC y usuario admin (solo primera vez en BD local):
 docker compose -f docker-compose.yml -f docker-compose.local.yml exec backend_pfix python manage.py seed_rbac
 docker compose -f docker-compose.yml -f docker-compose.local.yml exec backend_pfix python manage.py createsuperuser

 # URLs Locales:
 #   App React:     http://localhost:5173
 #   Django Admin:  http://localhost:8000/admin/
 #   Consola MinIO: http://localhost:9001

 -----------------------------------------------------------------------------
 2) PASAR TUS CAMBIOS DE LOCAL (Dev/local) A PRODUCCIÓN (Dev/aireyu)
 -----------------------------------------------------------------------------
 git push origin Dev/local
 git checkout Dev/aireyu
 git merge Dev/local
 git push origin Dev/aireyu
 git checkout Dev/local

 -----------------------------------------------------------------------------
 3) EN TU VPS PRODUCCIÓN POR PUTTY (Rama: Dev/aireyu) — NO USA .local.yml
 -----------------------------------------------------------------------------
 git pull origin Dev/aireyu
 sudo docker compose exec backend_pfix python manage.py migrate
 sudo docker compose restart backend_pfix frontend_pfix

 # Si alguna vez necesitas levantar todo en la VPS desde cero:
 sudo docker compose up -d
===============================================================================
#>

param(
    [Parameter(Position = 0)]
    [ValidateSet("up", "build", "down", "restart", "logs", "migrate", "seed", "superuser", "status", "help")]
    [string]$Accion = "help"
)

$ComposeArgs = @("-f", "docker-compose.yml", "-f", "docker-compose.local.yml")

switch ($Accion) {
    "build" {
        Write-Host "Construyendo y levantando PhoneFix Local (requiere internet solo la 1ra vez)..." -ForegroundColor Cyan
        docker compose @ComposeArgs up -d --build
    }
    "up" {
        Write-Host "Iniciando PhoneFix Local (modo Offline compatible)..." -ForegroundColor Green
        docker compose @ComposeArgs up -d
        Write-Host "`nApp:    http://localhost:5173" -ForegroundColor Cyan
        Write-Host "Admin:  http://localhost:8000/admin/" -ForegroundColor Cyan
        Write-Host "MinIO:  http://localhost:9001`n" -ForegroundColor Cyan
    }
    "down" {
        Write-Host "Deteniendo contenedores locales de PhoneFix..." -ForegroundColor Yellow
        docker compose @ComposeArgs down
    }
    "restart" {
        Write-Host "Reiniciando backend y frontend locales..." -ForegroundColor Cyan
        docker compose @ComposeArgs restart backend_pfix frontend_pfix
    }
    "logs" {
        docker compose @ComposeArgs logs -f --tail=50 backend_pfix
    }
    "migrate" {
        docker compose @ComposeArgs exec backend_pfix python manage.py migrate
    }
    "seed" {
        docker compose @ComposeArgs exec backend_pfix python manage.py seed_rbac
    }
    "superuser" {
        docker compose @ComposeArgs exec backend_pfix python manage.py createsuperuser
    }
    "status" {
        docker compose @ComposeArgs ps
    }
    default {
        Write-Host ""
        Write-Host "PHONEFIX - Comandos de Entorno Local (Docker Desktop)" -ForegroundColor Cyan
        Write-Host "Uso: .\iniciar-local.ps1 <accion>" -ForegroundColor White
        Write-Host ""
        Write-Host "  build      -> 1ra vez: descarga/construye contenedores locales"
        Write-Host "  up         -> Levanta el sistema en local (funciona 100% offline)"
        Write-Host "  down       -> Detiene todos los contenedores locales"
        Write-Host "  restart    -> Reinicia backend_pfix y frontend_pfix"
        Write-Host "  logs       -> Muestra logs en vivo del backend"
        Write-Host "  migrate    -> Ejecuta python manage.py migrate"
        Write-Host "  seed       -> Ejecuta python manage.py seed_rbac"
        Write-Host "  superuser  -> Crea un superusuario en la BD local"
        Write-Host "  status     -> Muestra el estado de los contenedores"
        Write-Host ""
        Write-Host "Nota: Abre este archivo para copiar linea por linea tambien los comandos de Git y VPS." -ForegroundColor DarkGray
        Write-Host ""
    }
}
