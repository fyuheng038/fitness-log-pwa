import assert from 'node:assert/strict';
import test from 'node:test';
import { videoCache } from '../scripts/video-cache.ts';

const url = 'https://example.org/exercise-media/Pushups/coach.mp4';
const requestFor = (range, src = url) => new Request(src, { headers: { Range: range } });
const clip = () => new Response('0123456789', { headers: { 'Content-Length': '10' } });

test('首次播放与离线播放都能按字节读取视频，缓存保留完整文件', async () => {
  for (const [range, bytes, expected] of [
    ['0-1', '01', '0-1'],
    ['2-', '23456789', '2-9'],
    ['-3', '789', '7-9'],
    ['4-99', '456789', '4-9'],
  ]) {
    const request = requestFor('bytes=' + range);
    const download = await videoCache.requestWillFetch({ request });
    assert.equal(download.headers.get('Range'), null);
    const response = await videoCache.handlerWillRespond({ request, response: clip() });
    assert.equal(response.status, 206);
    assert.equal(response.headers.get('Content-Range'), 'bytes ' + expected + '/10');
    assert.equal(response.headers.get('Content-Length'), String(bytes.length));
    assert.equal(await response.text(), bytes);
  }
  const invalid = await videoCache.handlerWillRespond({ request: requestFor('bytes=10-'), response: clip() });
  assert.equal(invalid.status, 416);
  assert.equal(invalid.headers.get('Content-Range'), 'bytes */10');
});

test('播放可以在视频下载结束前读取首批字节', { timeout: 2000 }, async () => {
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();
  const response = new Response(stream.readable, { headers: { 'Content-Length': '4' } });
  const result = await videoCache.handlerWillRespond({ request: requestFor('bytes=0-'), response });
  const reader = result.body.getReader();
  const first = writer.write(new Uint8Array([1, 2]));
  assert.deepEqual((await reader.read()).value, new Uint8Array([1, 2]));
  await first;
  const last = writer.write(new Uint8Array([3, 4]));
  assert.deepEqual((await reader.read()).value, new Uint8Array([3, 4]));
  await last;
  await writer.close();
});

test('普通请求、关键帧和错误响应原样返回', async () => {
  for (const [request, response] of [
    [new Request(url), clip()],
    [requestFor('bytes=0-1', url.replace('coach.mp4', 'steps.webp')), clip()],
    [requestFor('bytes=0-1'), new Response(null, { status: 503 })],
  ]) {
    assert.equal(await videoCache.handlerWillRespond({ request, response }), response);
  }
});
