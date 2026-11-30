import os
import io
import base64
from urllib.parse import urlsplit, urlunsplit
import socket
import boto3
from .invoices import get_s3_client, ensure_bucket_exists, get_public_url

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
    Decodifica base64 (con o sin prefijo data:image/...;base64,) y lo sube a MinIO S3.
    Retorna (s3_key, public_url).
    """
    if "," in image_base64:
        header, encoded = image_base64.split(",", 1)
        if "jpeg" in header or "jpg" in header:
            content_type = "image/jpeg"
        elif "png" in header:
            content_type = "image/png"
        else:
            content_type = "image/webp"
    else:
        encoded = image_base64
        content_type = "image/webp"

    data = base64.b64decode(encoded)
    return upload_photo_bytes(data, s3_key, content_type=content_type)
