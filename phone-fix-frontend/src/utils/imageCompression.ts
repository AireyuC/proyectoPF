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
 * Comprime una imagen en el navegador usando Canvas y la convierte a WebP (o JPEG en iOS)
 * Redimensiona a un máximo de 1600px manteniendo proporción original (~120-180KB por foto)
 * preservando nitidez pericial y cuidando el espacio del VPS (< 100 GB).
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
      const img = new Image();
      img.onerror = () => reject(new Error("Error al procesar la imagen"));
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
          reject(new Error("No se pudo obtener el contexto 2D del canvas"));
          return;
        }

        // Calidad de dibujo alta
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, width, height);

        resolve(exportCanvasToCompressedDataUrl(canvas, quality));
      };

      img.src = reader.result as string;
    };

    reader.readAsDataURL(file);
  });
}
