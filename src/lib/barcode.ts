/** Lecture de code-barres à partir d'une photo, sur le téléphone. */
import { loadImage, toCanvas } from './image';

export async function readBarcode(file: Blob): Promise<string | null> {
  const zx = await import('@zxing/library');
  const hints = new Map();
  hints.set(zx.DecodeHintType.POSSIBLE_FORMATS, [zx.BarcodeFormat.EAN_13, zx.BarcodeFormat.UPC_A, zx.BarcodeFormat.EAN_8, zx.BarcodeFormat.UPC_E]);
  hints.set(zx.DecodeHintType.TRY_HARDER, true);
  const reader = new zx.MultiFormatReader();
  reader.setHints(hints);
  const img = await loadImage(file);
  // Plusieurs tailles : les photos d'iPhone sont grandes, le code peut être petit dans l'image.
  for (const size of [1600, 1000, 2400]) {
    const canvas = toCanvas(img, size);
    for (const rotate of [false, true]) {
      const c = rotate ? rotated(canvas) : canvas;
      try {
        const bmp = new zx.BinaryBitmap(new zx.HybridBinarizer(new zx.HTMLCanvasElementLuminanceSource(c)));
        const r = reader.decode(bmp, hints);
        return normalizeBarcode(r.getText());
      } catch {
        /* essai suivant */
      }
    }
  }
  return null;
}

function rotated(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.height;
  c.height = src.width;
  const ctx = c.getContext('2d')!;
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

export function validBarcode(code: string): boolean {
  return /^\d{8}$|^\d{12,14}$/.test(code);
}

/** UPC-A (12 chiffres) → EAN-13 avec un 0 devant : même produit, format utilisé par Open Food Facts. */
export function normalizeBarcode(code: string): string {
  const c = code.replace(/\D/g, '');
  return c.length === 12 ? `0${c}` : c;
}
