// Workbox serializes the callbacks into sw.js, so keep them self-contained.
// Store the complete clip for offline use. Pages may ignore Range headers,
// but Safari needs a 206 even for its initial two-byte probe.
export const videoCache = {
  requestWillFetch: async ({ request }: { request: Request }) =>
    request.headers.has('range') && new URL(request.url).pathname.endsWith('.mp4')
      ? new Request(request.url)
      : request,

  handlerWillRespond: async ({ request, response }: { request: Request; response: Response }) => {
    if (!new URL(request.url).pathname.endsWith('.mp4')) return response;
    const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('range') || '');
    if (!range || (!range[1] && !range[2]) || response.status !== 200 || !response.body) return response;

    let size = Number(response.headers.get('content-length'));
    let body = response.body;
    if (!size || response.headers.has('content-encoding')) {
      const file = await response.blob();
      size = file.size;
      body = file.stream();
    }
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
    if (start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
    }

    // A normal bytes=0- request can pass the stream straight through.
    if (start !== 0 || end !== size - 1) {
      let offset = 0;
      body = body.pipeThrough(
        new TransformStream({
          transform(chunk, controller) {
            const next = offset + chunk.byteLength;
            if (next > start)
              controller.enqueue(chunk.subarray(Math.max(0, start - offset), end + 1 - offset));
            offset = next;
            if (offset > end) controller.terminate();
          },
        }),
      );
    }
    return new Response(body, {
      status: 206,
      headers: {
        'Accept-Ranges': 'bytes',
        'Content-Type': 'video/mp4',
        'Content-Length': String(end - start + 1),
        'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
      },
    });
  },
};
