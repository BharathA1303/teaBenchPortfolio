/* Draws the 3D outlet once into PNG frames, so phones and the enquiry form can play it without a 3D engine.
   node tools/outlet-frames.mjs <site url> <out dir>   then   python tools/pack.py  */
import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const [url, out] = process.argv.slice(2), W = 1680, H = 1180, TOP = 170, LOW = 1100, BUILD = 84, TURN = 8, MORPH = 14; mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const g = await b.newPage(); await g.setViewport({ width: 800, height: 600 }); await g.goto(url, { waitUntil: 'load' });
await g.evaluate(async (W, H, TOP, LOW) => {
  const { createOutlet } = await import('/src/gl/outlet.ts'), c = document.createElement('canvas'), s = await createOutlet(c); s.resize(W, H, 1); s.stall.portrait = true; s.stall.free = [TOP, LOW]; s.stall.fill = 1116 / W;
  const r = { left: 0, top: 0, width: W, height: H, right: W, bottom: H }, o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d');
  window.shot = (build, turn, now, dt, times = 1) => { for (let i = 0; i < times; i++) s.draw(r, build, turn, now, dt, 0, 0);
    x.globalCompositeOperation = 'copy'; x.drawImage(c, 0, 0);
    return o.toDataURL('image/png'); };
  window.fmt = f => s.stall.setFormat(f);
}, W, H, TOP, LOW);
let n = 0; const save = async (...a) => writeFileSync(`${out}/${String(n++).padStart(3, '0')}.png`, Buffer.from((await g.evaluate((...a) => window.shot(...a), ...a)).split(',')[1], 'base64'));
for (let i = 0; i < BUILD; i++) await save(i / (BUILD - 1), 0, i * 60, 1, 6);
for (let i = 1; i <= TURN; i++) await save(1, i / TURN, 6000, 1, 6);
for (const f of ['kiosk', 'dinein']) { await g.evaluate(() => { window.fmt('takeaway'); for (let i = 0; i < 12; i++) window.shot(1, 1, 6000, 1); }); await g.evaluate(f => window.fmt(f), f); for (let i = 0; i < MORPH; i++) await save(1, 1, 6000, i === MORPH - 1 ? 1 : 0.055, i === MORPH - 1 ? 8 : 1); }
console.log(n, 'frames'); await b.close();
