/* Downloads a pack of frames and decodes the ones asked for, all away from the page so scrolling never waits. */
type Head = { n: number; first: number; order: number[]; sizes: number[]; w: number; h: number };
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);
const blobs: Blob[] = []; let wants: number[] = [], keys: number[] = [], busy = 0, head: Head | null = null;
async function pump() {
  while (busy < 3) {
    let i = -1, key = false; const k = wants.findIndex(x => blobs[x]); if (k >= 0) i = wants.splice(k, 1)[0]; else if (keys.length) { i = keys.shift()!; key = true; } if (i < 0) return;
    busy++; createImageBitmap(blobs[i], key ? { resizeWidth: Math.round(head!.w / 2), resizeQuality: 'medium' } : {}).then(b => post({ i, b, key }, [b]), () => post({ i, key })).finally(() => { busy--; void pump(); });
  }
}
self.onmessage = async (e: MessageEvent<{ url?: string; lite?: boolean; wants?: number[] }>) => {
  const d = e.data; if (d.wants) { wants = d.wants; void pump(); return; }
  try {
    const r = await fetch(d.url!); if (!r.ok || !r.body) throw new Error(`${d.url} ${r.status}`);
    const rd = r.body.getReader(); let parts: Uint8Array[] = [], have = 0, at = 0, need = 4, hl = 0;
    const take = (n: number) => { const o = new Uint8Array(n); let p = 0; while (p < n) { const c = parts[0], k = Math.min(c.length, n - p); o.set(c.subarray(0, k), p); p += k; if (k === c.length) parts.shift(); else parts[0] = c.subarray(k); } have -= n; return o; };
    for (;;) {
      const { done, value } = await rd.read(); if (done) break; parts.push(value); have += value.length;
      while (have >= need) {
        const b = take(need);
        if (!hl) { need = hl = new DataView(b.buffer).getUint32(0, true); }
        else if (!head) { head = JSON.parse(new TextDecoder().decode(b)) as Head; post({ head }); need = head.sizes[0]; }
        else { const i = head.order[at]; blobs[i] = new Blob([b as BlobPart], { type: 'image/webp' }); if (at < head.first) keys.push(i); at++; void pump(); if (at >= head.n) return; if (d.lite && at >= head.n / 2) { void rd.cancel(); return; } need = head.sizes[at]; }
      }
    }
  } catch (err) { post({ err: String(err) }); }
};
