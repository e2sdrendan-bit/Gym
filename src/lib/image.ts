/** Outils image côté téléphone : rien n'est envoyé ailleurs. */

export async function loadImage(file: Blob): Promise<HTMLImageElement | ImageBitmap> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch {
      /* repli */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Redimensionne pour que le plus grand côté fasse au plus `max` px. */
export function toCanvas(img: HTMLImageElement | ImageBitmap, max: number, gray = false): HTMLCanvasElement {
  const w0 = 'naturalWidth' in img ? img.naturalWidth : img.width;
  const h0 = 'naturalHeight' in img ? img.naturalHeight : img.height;
  const k = Math.min(1, max / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * k);
  c.height = Math.round(h0 * k);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  if (gray) ctx.filter = 'grayscale(1) contrast(1.4)';
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export function canvasToJpegBase64(c: HTMLCanvasElement, quality = 0.8): string {
  return c.toDataURL('image/jpeg', quality).split(',')[1];
}

/** Petite vignette (≈ 5–10 Ko) gardée dans le journal, sur l'appareil seulement. */
export async function thumbnail(file: Blob): Promise<string> {
  const img = await loadImage(file);
  return toCanvas(img, 160).toDataURL('image/jpeg', 0.6);
}
