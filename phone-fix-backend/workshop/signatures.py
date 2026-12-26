import os
import io
import base64
from typing import Optional, Tuple
from PIL import Image as PILImage, ImageOps

try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass

from .invoices import get_s3_client, ensure_bucket_exists, get_public_url


def normalize_signature_to_png_bytes(image_base64: str, max_w: int = 640, max_h: int = 240) -> bytes:
    """
    Normaliza una firma digital (dibujada en canvas o subida desde foto/imagen) a un PNG
    de trazo negro nítido sobre fondo transparente, recortando márgenes vacíos para que
    encaje limpio en el Recibo PDF ecotinta.
    """
    if not image_base64 or not image_base64.strip():
        raise ValueError("La imagen de firma está vacía.")

    if "," in image_base64:
        _, encoded = image_base64.split(",", 1)
    else:
        encoded = image_base64

    raw_bytes = base64.b64decode(encoded)

    with PILImage.open(io.BytesIO(raw_bytes)) as img:
        img = ImageOps.exif_transpose(img).convert("RGBA")
        pixels = img.getdata()
        cleaned = []
        has_ink = False

        # Si el PNG viene de canvas transparente (alpha < 20), lo dejamos transparente;
        # si viene de foto sobre papel blanco/gris claro (luminancia > 205), lo hacemos transparente.
        for r, g, b, a in pixels:
            if a < 20:
                cleaned.append((0, 0, 0, 0))
            else:
                lum = int(0.299 * r + 0.587 * g + 0.114 * b)
                if lum > 205:
                    cleaned.append((0, 0, 0, 0))
                else:
                    # Trazo negro nítido proporcional a la opacidad/oscuridad
                    ink_alpha = min(255, int(a * (255 - lum) / 140))
                    if ink_alpha < 25:
                        cleaned.append((0, 0, 0, 0))
                    else:
                        has_ink = True
                        cleaned.append((12, 16, 24, ink_alpha))

        if not has_ink:
            raise ValueError("No se detectó ningún trazo en la firma. Dibuja tu firma antes de guardar.")

        img.putdata(cleaned)

        # Recortar márgenes vacíos dejando un pequeño respiro
        bbox = img.getbbox()
        if bbox:
            pad = 12
            left = max(0, bbox[0] - pad)
            top = max(0, bbox[1] - pad)
            right = min(img.width, bbox[2] + pad)
            bottom = min(img.height, bbox[3] + pad)
            img = img.crop((left, top, right, bottom))

        img.thumbnail((max_w, max_h), PILImage.Resampling.LANCZOS)

        out = io.BytesIO()
        img.save(out, format="PNG", optimize=True)
        return out.getvalue()


def upload_signature_base64(image_base64: str, s3_key: str) -> Tuple[str, str]:
    """Normaliza y sube la firma PNG a MinIO, retornando (s3_key, public_url)."""
    png_bytes = normalize_signature_to_png_bytes(image_base64)
    s3 = get_s3_client()
    bucket_name = os.environ.get("MINIO_BUCKET_NAME", "phonefix-media")
    ensure_bucket_exists(s3, bucket_name)

    s3.put_object(
        Bucket=bucket_name,
        Key=s3_key,
        Body=png_bytes,
        ContentType="image/png",
        CacheControl="no-cache, no-store, must-revalidate",
    )
    return s3_key, get_public_url(s3_key)


def download_signature_bytes(s3_key: Optional[str]) -> Optional[bytes]:
    """Descarga los bytes PNG de una firma desde MinIO para incrustarla en el PDF."""
    if not s3_key:
        return None
    try:
        s3 = get_s3_client()
        bucket_name = os.environ.get("MINIO_BUCKET_NAME", "phonefix-media")
        obj = s3.get_object(Bucket=bucket_name, Key=s3_key)
        return obj["Body"].read()
    except Exception as e:
        print(f"Aviso descargando firma MinIO ({s3_key}): {e}")
        return None
