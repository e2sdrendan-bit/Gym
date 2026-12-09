/**
 * Lecture d'étiquette sur le téléphone (Tesseract, WebAssembly).
 * Les fichiers sont servis par l'app elle-même (dossier /ocr/), aucun CDN externe.
 * Premier usage : ≈ 8 Mo téléchargés une fois, puis gardés en cache (hors ligne ensuite).
 */
import { loadImage, toCanvas } from './image';

type TWorker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>;
let workerPromise: Promise<TWorker> | null = null;

function getWorker(onProgress?: (p: number) => void): Promise<TWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const base = `${import.meta.env.BASE_URL}ocr/`;
      const abs = new URL(base, location.href).href;
      const w = await createWorker(['eng', 'fra'], 1, {
        workerPath: `${abs}worker.min.js`,
        corePath: abs,
        langPath: `${abs}lang`,
        gzip: true,
        workerBlobURL: false,
        logger: (m: { status: string; progress: number }) => {
          if (onProgress && m.status === 'recognizing text') onProgress(m.progress);
        },
      });
      // PSM 4 = une colonne de lignes de tailles variables : la forme d'un tableau de valeur nutritive.
      await w.setParameters({ tessedit_pageseg_mode: '4' as never });
      return w;
    })();
    workerPromise.catch(() => (workerPromise = null));
  }
  return workerPromise;
}

export async function readLabel(file: Blob, onProgress?: (p: number) => void): Promise<string> {
  const img = await loadImage(file);
  const canvas = toCanvas(img, 2000);
  const w = await getWorker(onProgress);
  const res = await w.recognize(canvas);
  return res.data.text;
}
