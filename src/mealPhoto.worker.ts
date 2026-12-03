import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import prompts from './mealPhotoPrompts.json';

env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL('/photo-models/v1/ort/', self.location.origin).href;

self.onmessage = async (event: MessageEvent<Float32Array<ArrayBuffer>>) => {
  let session: InferenceSession | undefined;
  try {
    const model = new URL('/photo-models/v1/meal.onnx', self.location.origin);
    session = await InferenceSession.create(model.href, { executionProviders: ['wasm'] });
    const shape = [prompts.length, prompts[0].ids.length];
    const result = await session.run({
      input_ids: new Tensor('int64', BigInt64Array.from(prompts.flatMap(row => row.ids).map(BigInt)), shape),
      attention_mask: new Tensor('int64', BigInt64Array.from(prompts.flatMap(row => row.mask).map(BigInt)), shape),
      pixel_values: new Tensor('float32', event.data, [1, 3, 224, 224]),
    }, ['logits_per_image']);
    const scores = new Map<string, number>();
    prompts.forEach(({ id }, index) => {
      const score = Number(result.logits_per_image.data[index]);
      if (Number.isFinite(score)) scores.set(id, Math.max(score, scores.get(id) ?? -Infinity));
    });
    const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
    const best = ranked.find(([id]) => id !== 'other')?.[1] ?? -Infinity;
    const other = scores.get('other') ?? -Infinity;
    const candidates = other > best + 1 ? [] : ranked
      .filter(([id, score]) => id !== 'other' && score >= best - 3 && score >= other - 1)
      .slice(0, 3).map(([id]) => id);
    self.postMessage({ candidates });
  } catch {
    self.postMessage({ error: '餐盘识别暂时失败。首次使用请检查网络，再试一次。' });
  } finally {
    await session?.release();
  }
};
