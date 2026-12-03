import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cache = join(root, '.photo-assets');
const publicDir = join(root, 'public', 'photo-models', 'v1');
const model = {
  url: 'https://huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX/resolve/9463a9c508a344c837ffefe9d724f3827bf2dc79/onnx/model_quantized.onnx',
  hash: '10921310ddef06557ec1598d1260470a0a4db53f70ffe0deb60b946dcad6d27a',
};

function matches(bytes, hash) {
  return createHash('sha256').update(bytes).digest('hex') === hash;
}

async function prepareModel() {
  const cached = join(cache, basename(model.url));
  let bytes = await readFile(cached).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!bytes || !matches(bytes, model.hash)) {
    const response = await fetch(model.url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw new Error(`TinyCLIP download failed (HTTP ${response.status})`);
    bytes = Buffer.from(await response.arrayBuffer());
    if (!matches(bytes, model.hash)) throw new Error('TinyCLIP model checksum did not match the pinned release');
    const temporary = `${cached}.${process.pid}.tmp`;
    await mkdir(cache, { recursive: true });
    await writeFile(temporary, bytes);
    await rename(temporary, cached);
  }
  await copyFile(cached, join(publicDir, 'meal.onnx'));
}

const files = [
  ['tesseract.js/LICENSE.md', 'ocr/Tesseract-LICENSE.txt'],
  ['tesseract.js-core/LICENSE', 'ocr/Tesseract-core-LICENSE.txt'],
  ['tesseract.js/dist/worker.min.js', 'ocr/worker.min.js'],
  ...['lstm', 'simd-lstm', 'relaxedsimd-lstm'].map(variant => {
    const file = `tesseract-core-${variant}.wasm.js`;
    return [`tesseract.js-core/${file}`, `ocr/${file}`];
  }),
  ...['chi_sim', 'eng'].map(lang => [
    `@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`, `ocr/${lang}.traineddata.gz`
  ]),
  ...['mjs', 'wasm'].map(extension => {
    const file = `ort-wasm-simd-threaded.${extension}`;
    return [`onnxruntime-web/dist/${file}`, `ort/${file}`];
  }),
];

await mkdir(publicDir, { recursive: true });
await Promise.all([prepareModel(), copyFile(join(root, 'THIRD_PARTY_NOTICES.md'), join(publicDir, 'LICENSES.txt')), ...files.map(async ([source, name]) => {
  const output = join(publicDir, name);
  await mkdir(dirname(output), { recursive: true });
  await copyFile(join(root, 'node_modules', source), output);
})]);
