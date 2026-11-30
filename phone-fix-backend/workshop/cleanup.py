import os
from datetime import timedelta
from django.utils import timezone
from django.db.models import Q
from .models import PhotoUploadSession, DevicePhoto
from .media import delete_s3_photo, delete_s3_prefix

def discard_single_session(session_token: str) -> bool:
    """
    Descarta una sesión de fotos específica si no ha sido completada (ticket emitido):
    1. Elimina todos los archivos en MinIO de esa sesión.
    2. Elimina los registros DevicePhoto huérfanos (device=None).
    3. Marca la sesión como EXPIRADO.
    """
    if not session_token:
        return False

    session = PhotoUploadSession.objects.filter(token=session_token).first()
    if not session:
        return False

    # Si ya se emitió el ticket y las fotos están asignadas a una orden real, no descartar
    if session.status == PhotoUploadSession.Status.COMPLETO:
        return False

    # Borrar fotos que no tengan dispositivo asignado
    orphan_photos = session.photos.filter(device__isnull=True)
    for photo in orphan_photos:
        delete_s3_photo(photo.s3_key)
        photo.delete()

    # Limpiar carpeta completa en MinIO
    prefix = f"inspections/session_{session.token}/"
    delete_s3_prefix(prefix)

    session.status = PhotoUploadSession.Status.EXPIRADO
    session.expires_at = timezone.now()
    session.save(update_fields=['status', 'expires_at'])
    return True

def cleanup_orphaned_sessions(max_age_minutes: int = 30) -> dict:
    """
    Límite secundario automático para evitar fotos basura en MinIO:
    Busca sesiones de fotos que nunca llegaron a emitirse (status=PENDIENTE o EXPIRADO)
    y que superaron el tiempo de expiración o antigüedad máxima.
    Elimina los archivos en MinIO y los registros huérfanos en la BD.
    """
    now = timezone.now()
    threshold = now - timedelta(minutes=max_age_minutes)

    expired_sessions = PhotoUploadSession.objects.filter(
        Q(status=PhotoUploadSession.Status.PENDIENTE, expires_at__lte=now) |
        Q(status=PhotoUploadSession.Status.PENDIENTE, created_at__lte=threshold) |
        Q(status=PhotoUploadSession.Status.EXPIRADO, created_at__lte=threshold)
    ).exclude(status=PhotoUploadSession.Status.COMPLETO)

    cleaned_sessions = 0
    deleted_photos = 0

    for session in expired_sessions:
        orphan_photos = session.photos.filter(device__isnull=True)
        for photo in orphan_photos:
            delete_s3_photo(photo.s3_key)
            photo.delete()
            deleted_photos += 1

        prefix = f"inspections/session_{session.token}/"
        delete_s3_prefix(prefix)

        session.status = PhotoUploadSession.Status.EXPIRADO
        session.save(update_fields=['status'])
        cleaned_sessions += 1

    return {
        "cleaned_sessions": cleaned_sessions,
        "deleted_photos": deleted_photos
    }
