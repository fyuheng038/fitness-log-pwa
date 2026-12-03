import { parseNutritionLabel } from './nutritionLabel';

async function readImage(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new Error('无法打开这张照片，请重新拍摄或选择 JPG、PNG 图片。');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('无法读取照片，请重新拍摄。');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  return { canvas, context };
}

function runWithSignal<T>(signal: AbortSignal, task: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
    const finish = () => signal.removeEventListener('abort', abort);
    task.then(value => { finish(); resolve(value); }, error => { finish(); reject(error); });
  });
}

export async function scanMealPhoto(file: File, signal: AbortSignal): Promise<string[]> {
  const image = await readImage(file);
  signal.throwIfAborted();
  const size = 224;
  const crop = Math.min(image.naturalWidth, image.naturalHeight);
  const { context } = makeCanvas(size, size);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, (image.naturalWidth - crop) / 2, (image.naturalHeight - crop) / 2, crop, crop, 0, 0, size, size);
  const rgba = context.getImageData(0, 0, size, size).data;
  const area = size * size;
  const rgb = new Float32Array(area * 3);
  const means = [0.48145466, 0.4578275, 0.40821073];
  const deviations = [0.26862954, 0.26130258, 0.27577711];
  for (let channel = 0; channel < 3; channel++) {
    for (let pixel = 0; pixel < area; pixel++) {
      rgb[channel * area + pixel] = (rgba[pixel * 4 + channel] / 255 - means[channel]) / deviations[channel];
    }
  }
  const worker = new Worker(new URL('./mealPhoto.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await runWithSignal(signal, new Promise<string[]>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<{ candidates: string[] } | { error: string }>) => {
        if ('error' in event.data) reject(new Error(event.data.error));
        else resolve(event.data.candidates);
      };
      worker.onerror = () => reject(new Error('无法启动餐盘识别，请换用支持 WebAssembly 的手机浏览器。'));
      worker.postMessage(rgb, [rgb.buffer]);
    }));
  } finally {
    worker.terminate();
  }
}

type CoordinateWord = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } };
function tableRows(words: CoordinateWord[]) {
  const rows: { center: number; height: number; words: CoordinateWord[] }[] = [];
  const center = (word: CoordinateWord) => (word.bbox.y0 + word.bbox.y1) / 2;
  for (const word of [...words].sort((a, b) => center(a) - center(b))) {
    const height = word.bbox.y1 - word.bbox.y0;
    const location = center(word);
    const current = rows.at(-1);
    if (current && Math.abs(current.center - location) <= Math.max(5, Math.min(height, current.height) * 0.48)) {
      current.words.push(word);
    } else {
      rows.push({ center: location, height, words: [word] });
    }
  }
  return rows.map(row => row.words.sort((a, b) => a.bbox.x0 - b.bbox.x0).map(word => word.text).join(' ')).join('\n');
}

export async function scanNutritionLabel(file: File, signal: AbortSignal) {
  const image = await readImage(file);
  signal.throwIfAborted();
  const scale = Math.min(1, 1900 / Math.max(image.naturalWidth, image.naturalHeight));
  const { canvas, context } = makeCanvas(Math.max(1, Math.round(image.naturalWidth * scale)), Math.max(1, Math.round(image.naturalHeight * scale)));
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { createWorker, OEM, PSM } = await import('tesseract.js');
  signal.throwIfAborted();
  const assets = new URL('/photo-models/v1/ocr/', location.origin);
  // Initialization may finish after cancellation. Once the worker is ready, always release it.
  const worker = await createWorker('chi_sim', OEM.LSTM_ONLY, {
    workerPath: new URL('worker.min.js', assets).href,
    corePath: assets.href,
    langPath: assets.href.slice(0, -1),
    workerBlobURL: false,
    errorHandler: () => {},
  });
  try {
    signal.throwIfAborted();
    // Wide table columns are often separate OCR lines. Rejoin them by their vertical position.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: '1' });
    const { data } = await runWithSignal(signal, worker.recognize(canvas, {}, { text: true, blocks: true }));
    const words = data.blocks?.flatMap(block => block.paragraphs.flatMap(paragraph =>
      paragraph.lines.flatMap(line => line.words))) ?? [];
    const label = parseNutritionLabel(`${tableRows(words)}\n${data.text}`);
    if (!label.basis || Object.values(label.values).some(value => value === null)) {
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
      const fallback = await runWithSignal(signal, worker.recognize(canvas));
      const alternate = parseNutritionLabel(fallback.data.text);
      if (label.basis !== null && alternate.basis !== null && label.basis !== alternate.basis) return label;
      if (!label.basis && alternate.basis) {
        // Reinterpret the first pass against the detected units so the same bounds apply to both passes.
        const reference = alternate.basis === 'serving' ? '每份' : `每100${alternate.basis}`;
        Object.assign(label, parseNutritionLabel(`${reference}\n${tableRows(words)}\n${data.text}`));
      }
      label.packageAmount ??= alternate.packageAmount;
      if (label.values.energy === null && alternate.values.energy !== null) {
        label.values.energy = alternate.values.energy;
        label.energyUnit = alternate.energyUnit;
      }
      label.values.protein ??= alternate.values.protein;
      label.values.carbs ??= alternate.values.carbs;
      label.values.fat ??= alternate.values.fat;
    }
    if (Object.values(label.values).every(value => value === null)) {
      await runWithSignal(signal, worker.reinitialize('eng'));
      const english = await runWithSignal(signal, worker.recognize(canvas));
      return parseNutritionLabel(english.data.text);
    }
    return label;
  } finally {
    await worker.terminate();
  }
}
