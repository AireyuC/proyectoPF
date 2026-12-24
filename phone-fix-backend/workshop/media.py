import os
import io
import base64
from urllib.parse import urlsplit, urlunsplit
import socket
import boto3
from PIL import Image as PILImage, ImageOps
try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass
from .invoices import get_s3_client, ensure_bucket_exists, get_public_url

def optimize_image_to_webp_bytes(raw_bytes: bytes, max_dim: int = 1600, quality: int = 78) -> bytes:
    """
    Normaliza orientación EXIF de cámaras móviles, limita resolución a 1600px máx.
    y codifica siempre a WebP real (~120-180 KB por foto) para ahorrar disco en VPS (<100 GB).
    """
    try:
        with PILImage.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode == "RGBA":
                bg = PILImage.new("RGB", img.size, (8, 11, 17))
                bg.paste(img, mask=img.split()[3])
                img = bg
            elif img.mode != "RGB":
                img = img.convert("RGB")

            w, h = img.size
            if w > max_dim or h > max_dim:
                img.thumbnail((max_dim, max_dim), PILImage.Resampling.LANCZOS)

            out = io.BytesIO()
            img.save(out, format="WEBP", quality=quality, method=4)
            return out.getvalue()
    except Exception as e:
        print(f"Aviso optimizando imagen con Pillow (se usará original): {e}")
        return raw_bytes

def upload_photo_bytes(data: bytes, s3_key: str, content_type: str = "image/webp") -> tuple[str, str]:
    """Sube bytes de una imagen a MinIO en el bucket phonefix-media y retorna (s3_key, public_url)"""
    s3 = get_s3_client()
    bucket_name = os.environ.get('MINIO_BUCKET_NAME', 'phonefix-media')
    ensure_bucket_exists(s3, bucket_name)

    s3.put_object(
        Bucket=bucket_name,
        Key=s3_key,
        Body=data,
        ContentType=content_type,
        CacheControl="no-cache, no-store, must-revalidate"
    )

    public_url = get_public_url(s3_key)
    return s3_key, public_url

def delete_s3_photo(s3_key: str) -> bool:
    """Elimina físicamente un objeto de MinIO para garantizar que no queden archivos huérfanos o cacheados"""
    if not s3_key:
        return False
    try:
        s3 = get_s3_client()
        bucket_name = os.environ.get('MINIO_BUCKET_NAME', 'phonefix-media')
        s3.delete_object(Bucket=bucket_name, Key=s3_key)
        return True
    except Exception as e:
        print(f"Aviso al eliminar objeto de MinIO {s3_key}: {e}")
        return False

def delete_s3_prefix(prefix: str) -> int:
    """Elimina en bloque todos los objetos en MinIO que comiencen con el prefijo especificado (ej. carpeta de sesión huérfana)"""
    if not prefix:
        return 0
    try:
        s3 = get_s3_client()
        bucket_name = os.environ.get('MINIO_BUCKET_NAME', 'phonefix-media')
        paginator = s3.get_paginator('list_objects_v2')
        deleted_count = 0
        for page in paginator.paginate(Bucket=bucket_name, Prefix=prefix):
            objects_to_delete = [{'Key': obj['Key']} for obj in page.get('Contents', [])]
            if objects_to_delete:
                s3.delete_objects(Bucket=bucket_name, Delete={'Objects': objects_to_delete})
                deleted_count += len(objects_to_delete)
        return deleted_count
    except Exception as e:
        print(f"Aviso al eliminar prefijo MinIO {prefix}: {e}")
        return 0

def upload_base64_photo(image_base64: str, s3_key: str) -> tuple[str, str]:
    """
    Decodifica base64 (con o sin prefijo data:image/...;base64,), lo optimiza a WebP ligero
    con Pillow y lo sube a MinIO S3. Retorna (s3_key, public_url).
    """
    if "," in image_base64:
        _, encoded = image_base64.split(",", 1)
    else:
        encoded = image_base64

    raw_data = base64.b64decode(encoded)
    webp_data = optimize_image_to_webp_bytes(raw_data, max_dim=1600, quality=78)
    return upload_photo_bytes(webp_data, s3_key, content_type="image/webp")
