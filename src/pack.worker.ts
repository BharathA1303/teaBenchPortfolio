/* Downloads a pack of frames and decodes the ones asked for, all away from the page so scrolling never waits. */
type Head = { n: number; first: number; order: number[]; sizes: number[]; w: number; h: number };
type Ask = { url?: string; lite?: boolean; wants?: number[]; at?: number; dir?: number; how?: string; lanes?: number };
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t), sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const blobs: Blob[] = []; let wants: number[] = [], keys: number[] = [], busy = 0, head: Head | null = null, lanes = 3, how = 'keys', at = 0, dir = 1; const now = new Set<number>();
async function pump() {
  while (busy < lanes) {
    let i = -1, key = false; const k = wants.findIndex(x => blobs[x] && !now.has(x)); if (k >= 0) i = wants.splice(k, 1)[0]; else if (keys.length) { i = keys.shift()!; key = true; } if (i < 0) return;
    busy++; if (!key) now.add(i); createImageBitmap(blobs[i], key ? { resizeWidth: Math.round(head!.w / 2), resizeQuality: 'medium' } : {}).then(b => post({ i, b, key }, [b]), () => post({ i, key })).finally(() => { busy--; if (!key) now.delete(i); void pump(); });
  }
}
/** the whole file, front to back */
async function stream(r: Response, lite?: boolean) {
  if (!r.ok || !r.body) throw new Error(`${r.url} ${r.status}`);
  const rd = r.body.getReader(), parts: Uint8Array[] = []; let have = 0, n = 0, need = 4, hl = 0, h: Head | null = null;
  const take = (n: number) => { const o = new Uint8Array(n); let p = 0; while (p < n) { const c = parts[0], k = Math.min(c.length, n - p); o.set(c.subarray(0, k), p); p += k; if (k === c.length) parts.shift(); else parts[0] = c.subarray(k); } have -= n; return o; };
  for (;;) {
    const { done, value } = await rd.read(); if (done) throw new Error('download cut short'); parts.push(value); have += value.length;
    while (have >= need) {
      const b = take(need);
      if (!hl) need = hl = new DataView(b.buffer).getUint32(0, true);
      else if (!h) { h = JSON.parse(new TextDecoder().decode(b)) as Head; if (!head) { head = h; post({ head }); } need = h.sizes[0]; }
      else { const i = h.order[n]; if (!blobs[i]) { blobs[i] = new Blob([b as BlobPart], { type: 'image/webp' }); if (how === 'all') wants.push(i); else if (how === 'keys' && n < h.first) keys.push(i); void pump(); } n++; if (n >= h.n || (lite && n >= h.n / 2)) { void rd.cancel(); return; } need = h.sizes[n]; }
    }
  }
}
/** in small pieces, always the ones nearest to where the visitor is */
async function nearest(url: string) {
  const part = (a: number, b: number) => fetch(url, { headers: { Range: `bytes=${a}-${b - 1}` } }), r = await part(0, 16384); if (r.status !== 206) return stream(r);
  let b = await r.arrayBuffer(); const hl = new DataView(b).getUint32(0, true); if (b.byteLength < hl + 4) b = await (await part(0, hl + 4)).arrayBuffer();
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))) as Head, from = [hl + 4], N = 6, AHEAD = 30, todo = new Set<number>(); h.sizes.forEach((s, i) => from.push(from[i] + s)); for (let c = 0; c * N < h.n; c++) if (!blobs[c * N]) todo.add(c); if (!head) { head = h; post({ head }); }
  const next = () => { const c = Math.floor(at / N); let best = -1, d = 1e9; for (const t of todo) { const q = (t - c) * dir, e = q < 0 ? -q * 3 : q; if (e < d) { d = e; best = t; } } return d > AHEAD && best >= 0 ? -2 : best; }; // the rest waits until the visitor gets closer
  const lane = async () => {
    for (let c = next(), fails = 0; c !== -1; c = next()) {
      if (c < 0) { await sleep(120); continue; }
      todo.delete(c); const a = c * N, z = Math.min(h.n, a + N);
      try { const r = await part(from[a], from[z]); if (r.status !== 206) throw new Error(String(r.status)); const b = await r.arrayBuffer(); for (let i = a; i < z; i++) blobs[i] = new Blob([new Uint8Array(b, from[i] - from[a], h.sizes[i])], { type: 'image/webp' }); fails = 0; void pump(); }
      catch (e) { todo.add(c); if (++fails > 5) throw e; await sleep(600 * fails); }
    }
  };
  await Promise.all([lane(), lane()]);
}
self.onmessage = async (e: MessageEvent<Ask>) => {
  const d = e.data; if (d.wants) { wants = d.wants; at = d.at ?? at; dir = d.dir ?? dir; void pump(); return; }
  lanes = d.lanes ?? 3; how = d.how ?? 'keys';
  for (let t = 1; ; t++) try { await (how === 'near' ? nearest(d.url!) : stream(await fetch(d.url!), d.lite)); post({ done: true }); return; } catch (err) { if (t > 5) { post({ err: String(err) }); return; } await sleep(700 * t); }
};
