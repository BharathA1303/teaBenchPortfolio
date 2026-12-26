/* Pulls every frame out of the film so scroll can scrub it in both directions without video seeking. */
import { createFile, DataStream, Endianness, MP4BoxBuffer } from 'mp4box';
const FPS = 25, post = (m: unknown) => (self as unknown as Worker).postMessage(m);
self.onmessage = async (e: MessageEvent<{ url: string; w: number; h: number }>) => {
  try {
    const { url, w, h } = e.data, r = await fetch(url); if (!r.ok) throw new Error('film ' + r.status);
    const buf = MP4BoxBuffer.fromArrayBuffer(await r.arrayBuffer(), 0), mp4 = createFile(); let tr: any; const samples: any[] = [];
    mp4.onReady = (i: any) => { tr = i.videoTracks[0]; mp4.setExtractionOptions(tr.id, null, { nbSamples: 100000 }); mp4.start(); };
    mp4.onSamples = (_: number, __: unknown, s: any[]) => { for (const x of s) samples.push(x); };
    mp4.appendBuffer(buf); mp4.flush();
    const entry: any = (mp4.getTrackById(tr.id) as any).mdia.minf.stbl.stsd.entries[0], ds = new DataStream(undefined, 0, Endianness.BIG_ENDIAN); entry.avcC.write(ds);
    const oc = new OffscreenCanvas(w, h), x = oc.getContext('2d')!; const jobs: Promise<void>[] = [];
    const dec = new VideoDecoder({
      output: f => { const i = Math.round(f.timestamp / 1e6 * FPS); x.drawImage(f, 0, 0, w, h); f.close(); jobs.push(oc.convertToBlob({ type: 'image/jpeg', quality: 0.9 }).then(blob => post({ i, blob }))); },
      error: err => post({ err: String(err) })
    });
    dec.configure({ codec: tr.codec, codedWidth: tr.video.width, codedHeight: tr.video.height, description: new Uint8Array(ds.buffer as ArrayBuffer, 8) });
    for (const s of samples) {
      while (dec.decodeQueueSize > 12) await new Promise(ok => setTimeout(ok, 8));
      dec.decode(new EncodedVideoChunk({ type: s.is_sync ? 'key' : 'delta', timestamp: s.cts * 1e6 / s.timescale, duration: s.duration * 1e6 / s.timescale, data: s.data }));
    }
    await dec.flush(); await Promise.all(jobs); dec.close(); post({ done: true });
  } catch (err) { post({ err: String(err) }); }
};
