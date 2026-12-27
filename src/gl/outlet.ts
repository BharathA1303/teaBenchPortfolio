import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Stall } from './stall';
const img = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
/** The outlet scene, loaded only when the visitor gets near it. */
export async function createOutlet(canvas: HTMLCanvasElement) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  gl.setClearColor(0, 0); gl.toneMapping = THREE.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
  const rest = (ms = 30) => new Promise<void>(r => setTimeout(r, ms)); await rest();
  const env = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.03).texture;
  const [dark, light] = await Promise.all([img('/img/logo-dark.png'), img('/img/logo-light.png'), document.fonts.load('800 40px "Plus Jakarta Sans Variable"'), document.fonts.load('700 40px "DM Sans Variable"')]);
  const stall = new Stall(env, light, dark); let W = 1, H = 1;
  // compile shaders in the background and upload everything at a tiny size, so the first visible frame does not stall
  await rest(); await gl.compileAsync(stall.scene, stall.cam); await rest(); gl.setSize(64, 36, false); stall.resize(64, 36);
  // the first draw of each material is the slow part: do them one at a time with a pause between, so scrolling stays smooth
  const all: [THREE.Object3D, number][] = [], kinds = new Map<unknown, THREE.Object3D[]>();
  stall.scene.traverse(o => { const m = (o as THREE.Mesh).material; if (!m) return; all.push([o, o.layers.mask]); const k = Array.isArray(m) ? m[0] : m; kinds.set(k, [...(kinds.get(k) ?? []), o]); o.layers.mask = 0; });
  stall.update(gl, 1, 0, 0, 0.016, 0, 64, 36, 0);
  for (const group of kinds.values()) { group.forEach(o => o.layers.set(0)); gl.shadowMap.needsUpdate = true; gl.render(stall.scene, stall.cam); group.forEach(o => (o.layers.mask = 0)); await rest(8); }
  all.forEach(([o, m]) => (o.layers.mask = m));
  for (const b of [0.02, 0.5, 1]) { stall.update(gl, b, 0, 0, 0.016, 0, 64, 36, 0); gl.shadowMap.needsUpdate = true; await gl.compileAsync(stall.scene, stall.cam); gl.render(stall.scene, stall.cam); await rest(); }
  return {
    stall,
    resize(w: number, h: number, pr: number) { W = w; H = h; gl.setPixelRatio(pr); gl.setSize(w, h, false); stall.resize(w, h); },
    draw(r: DOMRect, build: number, turn: number, now: number, dt: number, mx: number, aside: number) {
      stall.update(gl, build, turn, now, dt, mx, W, H, aside); gl.setScissorTest(false); gl.clear(); gl.setScissorTest(true); gl.setViewport(r.left, H - r.bottom, r.width, r.height); gl.setScissor(0, H - Math.min(H, r.bottom), W, Math.min(H, r.bottom) - Math.max(0, r.top)); gl.render(stall.scene, stall.cam);
    }
  };
}
