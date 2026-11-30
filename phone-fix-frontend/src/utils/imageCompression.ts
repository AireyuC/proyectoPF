// src/utils/imageCompression.ts

/**
 * Comprime una imagen en el navegador usando Canvas y la convierte a WebP o JPEG
 * Redimensiona a un máximo de 1920px manteniendo la proporción original
 * y reduce el tamaño de ~10MB a ~150-250KB manteniendo alta nitidez para inspección de rayas/golpes.
 */
export async function compressImageToWebP(
  file: File,
  maxDimension: number = 1920,
  quality: number = 0.82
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

        // Intentar exportar a WebP
        let dataUrl = canvas.toDataURL("image/webp", quality);

        // Fallback a JPEG si el navegador no soporta webp export
        if (!dataUrl.startsWith("data:image/webp")) {
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        resolve(dataUrl);
      };

      img.src = reader.result as string;
    };

    reader.readAsDataURL(file);
  });
}
