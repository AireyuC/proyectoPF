// src/utils/imageCompression.ts

/**
 * Exporta un elemento Canvas a DataURL WebP ligero (con fallback seguro a JPEG para iOS/Safari,
 * evitando caer nunca a PNG sin comprimir).
 */
export function exportCanvasToCompressedDataUrl(
  canvas: HTMLCanvasElement,
  quality: number = 0.78
): string {
  let dataUrl = canvas.toDataURL("image/webp", quality);
  if (!dataUrl.startsWith("data:image/webp")) {
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  return dataUrl;
}

/**
 * Detecta si un archivo o DataURL corresponde a formato HEIC / HEIF
 * (Samsung Galaxy S23/S24/S25, iPhone en modo Alta Eficiencia).
 */
export function isHeicFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  return (
    mime.includes("heic") ||
    mime.includes("heif") ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

export function isHeicDataUrl(dataUrl: string): boolean {
  const head = (dataUrl || "").slice(0, 40).toLowerCase();
  return head.includes("image/heic") || head.includes("image/heif") || head.includes("application/octet-stream");
}

/**
 * Comprime una imagen en el navegador usando Canvas y la convierte a WebP (o JPEG en iOS).
 * Redimensiona a un máximo de 1600px manteniendo proporción original (~120-180KB por foto)
 * preservando nitidez pericial y cuidando el espacio del VPS (< 100 GB).
 *
 * Para archivos HEIC/HEIF en navegadores que no pueden decodificarlos en <img>/<canvas>
 * (como Chrome en Android / Samsung S23 Ultra o navegadores de PC), devuelve el DataURL
 * original para que el backend (Pillow + pillow-heif) realice la conversión a WebP.
 */
export async function compressImageToWebP(
  file: File,
  maxDimension: number = 1600,
  quality: number = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(new Error("Error al leer el archivo de imagen"));

    reader.onload = () => {
      const dataUrl = reader.result as string;
      const heic = isHeicFile(file);

      const img = new Image();
      img.onerror = () => {
        // Fallback seguro: si el navegador no soporta decodificar HEIC/HEIF (o formato de galería móvil),
        // enviamos el archivo al backend para que pillow-heif lo convierta a WebP sin fallar en el celular.
        if (heic || file.size <= 22 * 1024 * 1024) {
          resolve(dataUrl);
          return;
        }
        reject(new Error("Error al procesar la imagen (formato no soportado o archivo demasiado pesado)"));
      };
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Calcular nueva resolución manteniendo relación de aspecto
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        // Calidad de dibujo alta
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);

        resolve(exportCanvasToCompressedDataUrl(canvas, quality));
      };

      img.src = dataUrl;
    };

    reader.readAsDataURL(file);
  });
}
