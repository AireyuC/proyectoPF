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

/**
 * Determina si el navegador actual corre en entorno local (localhost / IP privada)
 * o en un dominio público de producción (ej. https://phonefix-montero.duckdns.org).
 */
export function isLocalNetworkHost(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.startsWith('192.168.') ||
    h.startsWith('10.') ||
    h.startsWith('172.')
  );
}

/**
 * Construye una URL pública alcanzable desde un teléfono móvil (para QR de fotos o firmas).
 * - En producción (dominio HTTPS): usa window.location.origin directamente.
 * - En local (localhost): sustituye localhost por la IP LAN detectada o configurada.
 */
export function buildMobileReachableUrl(
  path: string,
  lanIp?: string | null
): string {
  if (typeof window === 'undefined') return path;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (!isLocalNetworkHost()) {
    return `${window.location.origin}${cleanPath}`;
  }
  const effectiveIp =
    (lanIp || '').trim() ||
    (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
      ? window.location.hostname
      : '192.168.0.117');
  const port = window.location.port ? `:${window.location.port}` : ':5173';
  const proto = window.location.protocol || 'http:';
  return `${proto}//${effectiveIp}${port}${cleanPath}`;
}
