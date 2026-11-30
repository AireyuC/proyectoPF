// src/utils/network.ts

/**
 * Normaliza las URLs públicas de MinIO para que funcionen tanto en PC (localhost)
 * como en teléfonos móviles conectados a la red local (Wi-Fi).
 * Si la URL contiene localhost o 127.0.0.1 y estamos navegando desde una IP real,
 * reemplaza el host manteniendo el puerto de MinIO (9000).
 */
export function normalizeMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (typeof window === 'undefined') return url;

  const currentHost = window.location.hostname;
  if (currentHost && currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
    return url
      .replace('://localhost:9000', `://${currentHost}:9000`)
      .replace('://127.0.0.1:9000', `://${currentHost}:9000`);
  }
  return url;
}
