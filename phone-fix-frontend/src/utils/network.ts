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

  // En producción bajo HTTPS (dominio real), si la URL apunta a localhost o al puerto 9000,
  // la redirigimos a través del proxy de Caddy en el mismo origen HTTPS
  if (window.location.protocol === 'https:' && url.startsWith('http')) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.port === '9000') {
        return `${window.location.origin}${parsed.pathname}${parsed.search}`;
      }
    } catch {
      // Ignorar error de parseo
    }
  }

  const currentHost = window.location.hostname;
  if (currentHost && currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
    return url
      .replace('://localhost:9000', `://${currentHost}:9000`)
      .replace('://127.0.0.1:9000', `://${currentHost}:9000`);
  }
  return url;
}
