// terdien.com Worker — 정적 자산은 그대로 내보내고, 영상(/scenes/video/*)만 Range 요청을 206 으로 잘라 준다.
// Workers 정적 자산은 Range 를 무시하고 200 전체를 돌려주는데, iOS 사파리는 206 이 없으면 영상을 재생하지 않는다.
// wrangler.jsonc 의 run_worker_first 로 영상 경로에서만 이 코드가 돈다(나머지는 자산 서버가 바로 응답).
export default {
  async fetch(req, env) {
    const res = await env.ASSETS.fetch(req);
    if (res.status !== 200) return res;
    const h = new Headers(res.headers);
    h.set('Accept-Ranges', 'bytes');
    const range = req.headers.get('Range'), m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!m || (m[1] === '' && m[2] === '')) return new Response(res.body, { status: 200, headers: h });
    // 길이를 모르면(자산 응답에 Content-Length 가 없을 때) 한 번 읽어 길이를 잰다 — 영상은 수 MB라 감당할 만하다
    let size = Number(res.headers.get('Content-Length')), buf = null;
    if (!Number.isFinite(size) || size <= 0) { buf = new Uint8Array(await res.arrayBuffer()); size = buf.byteLength; }
    let start, end;
    if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
    else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
    if (start >= size || start > end) { if (!buf) res.body?.cancel(); return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } }); }
    h.set('Content-Range', `bytes ${start}-${end}/${size}`);
    h.set('Content-Length', String(end - start + 1));
    return new Response(buf ? buf.slice(start, end + 1) : slice(res.body, start, end), { status: 206, headers: h });
  },
};

// 본문을 다 읽어 들이지 않고 [start, end] 바이트만 흘려보낸다
function slice(body, start, end) {
  const reader = body.getReader();
  let pos = 0;
  return new ReadableStream({
    async pull(ctrl) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) { ctrl.close(); return; }
        const s = pos, e = pos + value.byteLength;
        pos = e;
        if (e <= start) continue;
        ctrl.enqueue(value.subarray(Math.max(0, start - s), Math.min(value.byteLength, end + 1 - s)));
        if (e > end) { reader.cancel(); ctrl.close(); }
        return;
      }
    },
    cancel() { reader.cancel(); },
  });
}
