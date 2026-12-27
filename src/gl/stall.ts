import * as THREE from 'three';
import { back, clamp, eio, lerp, seg, smooth, RM } from '../util';
import { canvasTex, spice, woodTexture } from './props';
import { MENU } from '../menu';

export type Format = 'kiosk' | 'takeaway' | 'dinein';
type V3 = [number, number, number];
type Spec = { p: V3; s?: V3 } | null;
interface Part { o: THREE.Group; from: V3; spin: V3; at: number; f: Record<Format, Spec>; cur: { p: THREE.Vector3; s: THREE.Vector3 } }

const AMBER = '#ffb300', SLATE = '#253642';

/** A Tea Bench outlet in parts. `build` 0..1 brings the parts together; `format` re-plans the floor. */
export class Stall {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(22, 1, 0.5, 80);
  format: Format = 'takeaway'; private parts: Part[] = []; private world = new THREE.Group(); private portrait = false;
  private px = 0; private lastBuild = -1; private settle = 1; private leaves: THREE.Mesh[] = [];
  constructor(env: THREE.Texture, logoLight: HTMLImageElement, logoDark: HTMLImageElement) {
    const s = this.scene; s.environment = env; s.environmentIntensity = 0.48; s.add(this.world);
    const sun = new THREE.DirectionalLight('#fff4e4', 2.35); sun.position.set(-4.5, 8, 6.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -4, near: 1, far: 22 }); s.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.15, color: '#16222b' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.121; ground.receiveShadow = true; this.world.add(ground);

    const m = (c: string, r = 0.6, me = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me });
    const white = m('#f4ede3', 0.85), slate = m(SLATE, 0.6), amber = m(AMBER, 0.5), steel = m('#dadfe2', 0.18, 1), dark = m('#17232b', 0.5);
    const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.55 });
    const box = (w: number, h: number, d: number, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
    const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 40), mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
    const face = (w: number, h: number, t: THREE.Texture, glow = 0) => { const mt = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }); if (glow) { mt.emissive.set('#fff'); mt.emissiveMap = t; mt.emissiveIntensity = glow; } const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); o.receiveShadow = true; return o; };
    const add = (from: V3, spin: V3, at: number, f: Record<Format, Spec>, ...c: THREE.Object3D[]) => { const o = new THREE.Group(); o.add(...c); this.world.add(o); const i = f[this.format]; this.parts.push({ o, from, spin, at, f, cur: { p: new THREE.Vector3(...(i?.p ?? [0, 0, 0])), s: new THREE.Vector3(...(i ? i.s ?? [1, 1, 1] : [0, 0, 0])) } }); };

    // floor
    const tile = canvasTex(512, 512, g => { g.fillStyle = '#e2d8ca'; g.fillRect(0, 0, 512, 512); let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 1500; i++) { g.fillStyle = ['#b9b4aa', '#f3f1ec', '#8f98a0', '#e6b04a'][Math.floor(r() * 4)]; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 2.5, r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#c4c0b6'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512); g.strokeRect(0, 0, 256, 256); g.strokeRect(256, 256, 256, 256); });
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(3, 2); const edge = slate;
    add([0, -1.4, 0], [0, 0.2, 0], 0, { kiosk: { p: [0, -0.06, 0.1], s: [0.62, 1, 0.72] }, takeaway: { p: [0, -0.06, 0], s: [0.86, 1, 1] }, dinein: { p: [0, -0.06, 0.15], s: [1.18, 1, 1.18] } }, box(4.4, 0.12, 2.7, [edge, edge, new THREE.MeshStandardMaterial({ map: tile, roughness: 0.35 }), edge, edge, edge]));
    // walls
    add([0, 1.2, -2.6], [0.25, 0, 0], 0.10, { kiosk: { p: [0, 0, -0.78], s: [0.60, 0.92, 1] }, takeaway: { p: [0, 0, -1.28], s: [0.86, 1, 1] }, dinein: { p: [0, 0, -1.38], s: [1.18, 1, 1] } }, box(4.4, 2.6, 0.08, white, 0, 1.3, 0), box(4.4, 0.1, 0.12, slate, 0, 0.05, 0.03));
    add([-2.8, 0.6, 0], [0, -0.35, 0], 0.14, { kiosk: null, takeaway: { p: [-1.86, 0, -0.3], s: [1, 1, 0.74] }, dinein: { p: [-2.56, 0, -0.2], s: [1, 1, 0.9] } }, box(0.08, 2.6, 2.7, white, 0, 1.3, 0), box(0.12, 0.1, 2.7, slate, 0.02, 0.05, 0));
    // foam boards, as they hang in the outlets
    const board = canvasTex(1400, 700, g => {
      g.fillStyle = '#10181d'; g.fillRect(0, 0, 1400, 700); g.fillStyle = '#fbae12'; g.fillRect(18, 18, 1364, 664); g.fillStyle = '#3a1f08'; g.textBaseline = 'alphabetic';
      MENU.forEach((c, i) => { const x = 60 + (i % 3) * 445, y = 95 + Math.floor(i / 3) * 325; g.font = '700 46px "DM Sans Variable", sans-serif'; g.fillText(c.name.toUpperCase(), x, y); g.font = '500 35px "DM Sans Variable", sans-serif'; c.items.forEach((t, k) => { g.fillText(t, x, y + 56 + k * 47); g.fillRect(x + g.measureText(t).width + 12, y + 50 + k * 47, Math.max(0, 345 - g.measureText(t).width), 2.5); }); });
    });
    add([1.5, 1.6, 1.6], [0, 0.4, 0.1], 0.40, { kiosk: { p: [0, 1.72, -0.72], s: [0.86, 0.86, 1] }, takeaway: { p: [0.72, 1.72, -1.22] }, dinein: { p: [-0.95, 1.72, -1.32] } }, box(1.9, 0.96, 0.04, dark), (() => { const f = face(1.86, 0.93, board, 0.35); f.position.z = 0.024; return f; })());
    const sip = canvasTex(1024, 640, g => {
      g.fillStyle = '#fbae12'; g.fillRect(0, 0, 1024, 640); g.strokeStyle = '#1b262e'; g.fillStyle = '#fff'; g.beginPath(); g.arc(512, 320, 218, 0, 7); g.fill();
      for (let i = 0; i < 26; i++) { g.globalAlpha = 0.75; g.lineWidth = 3 + (i * 7 % 11); g.beginPath(); g.ellipse(512 + Math.sin(i) * 7, 320 + Math.cos(i * 2) * 7, 226 + (i % 7) * 4, 222 + (i % 5) * 5, i * 0.7, 0.3, 5.7 + (i % 3) * 0.2); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = '#1b262e'; g.textAlign = 'center'; g.font = '800 96px "Plus Jakarta Sans Variable"'; g.fillText('A', 512, 232); g.font = '800 90px "Plus Jakarta Sans Variable"'; g.fillText('Healthy', 512, 340); g.fillText('Sip!', 512, 440);
      g.fillStyle = '#4f9a34'; for (let i = 0; i < 34; i++) { const x = 760 + (i * 97 % 250), y = 20 + (i * 61 % 270) * (1 - (1010 - x) / 420); g.save(); g.translate(x, y); g.rotate(i); g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, 7); g.fill(); g.restore(); }
    });
    add([-1.6, 1.5, 0.6], [0, 0.7, -0.15], 0.44, { kiosk: null, takeaway: { p: [-1.80, 1.62, -0.42], s: [1, 1, 1] }, dinein: { p: [1.40, 1.68, -1.32], s: [1, 1, 1] } }, (() => { const g = new THREE.Group(); const f = face(1.44, 0.9, sip, 0.12); f.position.z = 0.03; g.add(box(1.5, 0.96, 0.04, dark), f); this.sip = g; return g; })());
    // counter
    add([0.4, 0.4, 2.6], [0, -0.4, 0], 0.22, { kiosk: { p: [0, 0, 0.42], s: [1, 1, 0.9] }, takeaway: { p: [-0.45, 0, 0.42] }, dinein: { p: [-1.25, 0, 0.40] } },
      box(2.3, 0.88, 0.56, wood, 0, 0.44, 0), box(2.42, 0.06, 0.68, slate, 0, 0.91, 0.02), box(2.3, 0.08, 0.58, dark, 0, 0.04, 0), (() => { const f = box(1.5, 0.5, 0.03, amber, 0, 0.50, 0.29); return f; })(), (() => { const c = canvasTex(816, 192, g => { g.imageSmoothingQuality = 'high'; g.drawImage(logoDark, 0, 0, 816, 192); }); const o = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.282), new THREE.MeshStandardMaterial({ map: c, transparent: true, roughness: 0.6 })); o.position.set(0, 0.50, 0.309); return o; })());
    // machinery and equipment: boiler, kettle, display case, glasses
    const boiler = new THREE.Group(); boiler.add(cyl(0.2, 0.2, 0.44, steel, 0, 0.30, 0), cyl(0.225, 0.225, 0.05, dark, 0, 0.055, 0), cyl(0.02, 0.21, 0.13, steel, 0, 0.585, 0), cyl(0.032, 0.032, 0.05, dark, 0, 0.67, 0), cyl(0.205, 0.205, 0.03, amber, 0, 0.44, 0)); const tap = cyl(0.018, 0.018, 0.14, steel, 0, 0.17, 0.25); tap.rotation.x = Math.PI / 2; boiler.add(tap, cyl(0.014, 0.014, 0.08, dark, 0, 0.19, 0.31));
    add([-0.7, 2.6, 1.2], [0, 2.5, 0.4], 0.52, { kiosk: { p: [-0.70, 0.94, 0.36] }, takeaway: { p: [-1.15, 0.94, 0.36] }, dinein: { p: [-1.98, 0.94, 0.34] } }, boiler);
    const casing = new THREE.Group(), gl = new THREE.MeshPhysicalMaterial({ color: '#dfeef2', roughness: 0.04, transparent: true, opacity: 0.20, depthWrite: false }); const cg = box(0.72, 0.52, 0.42, gl, 0, 0.29, 0); cg.castShadow = false; casing.add(box(0.76, 0.05, 0.46, dark, 0, 0.025, 0), box(0.76, 0.03, 0.46, dark, 0, 0.565, 0), box(0.68, 0.012, 0.38, steel, 0, 0.29, 0), cg);
    const bun = m('#c97c2c', 0.55); for (let i = 0; i < 10; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 12), bun); b.scale.y = 0.72; b.position.set(-0.25 + (i % 5) * 0.125, i < 5 ? 0.09 : 0.335, 0.05); b.castShadow = true; casing.add(b); }
    add([1.0, 2.2, 1.6], [0.3, -1.6, 0.2], 0.56, { kiosk: { p: [0.62, 0.94, 0.40], s: [0.86, 0.9, 0.9] }, takeaway: { p: [0.20, 0.94, 0.42] }, dinein: { p: [-0.58, 0.94, 0.40] } }, casing);
    const tray = new THREE.Group(), tea = m('#b4622a', 0.35), gm = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.05, transparent: true, opacity: 0.25 }); tray.add(cyl(0.21, 0.19, 0.02, steel, 0, 0.012, 0)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; tray.add(cyl(0.040, 0.030, 0.085, tea, Math.cos(a) * 0.125, 0.07, Math.sin(a) * 0.125), cyl(0.046, 0.034, 0.12, gm, Math.cos(a) * 0.125, 0.083, Math.sin(a) * 0.125)); }
    add([0.2, 3.0, 2.0], [0.2, 3, 0], 0.62, { kiosk: { p: [-0.14, 0.94, 0.52] }, takeaway: { p: [-0.58, 0.94, 0.54] }, dinein: { p: [-1.40, 0.94, 0.54] } }, tray);
    // light board and awning
    const posts = [box(0.07, 2.5, 0.07, slate, -1.18, 1.25, 0), box(0.07, 2.5, 0.07, slate, 1.18, 1.25, 0)];
    add([0, 2.4, 0.4], [0, 0, 0], 0.28, { kiosk: { p: [0, 0, 0.72], s: [1.05, 0.94, 1] }, takeaway: { p: [0, 0, 0.98], s: [1.55, 1, 1] }, dinein: { p: [0, 0, 1.36], s: [2.12, 1, 1] } }, ...posts);
    add([0, 2.0, 1.4], [0.5, 0, 0], 0.32, { kiosk: { p: [0, 2.42, 0.72], s: [0.60, 1, 1] }, takeaway: { p: [0, 2.58, 0.98], s: [0.86, 1, 1] }, dinein: { p: [0, 2.58, 1.36], s: [1.18, 1, 1] } }, box(4.4, 0.5, 0.12, slate), box(4.4, 0.035, 0.14, amber, 0, -0.25, 0));
    const lg = canvasTex(1632, 384, g => { g.imageSmoothingQuality = 'high'; g.drawImage(logoLight, 0, 0, 1632, 384); }); const lm = new THREE.MeshBasicMaterial({ map: lg, transparent: true, toneMapped: false });
    add([0, 2.0, 1.4], [0.5, 0, 0], 0.32, { kiosk: { p: [0, 2.43, 0.79], s: [0.92, 0.92, 1] }, takeaway: { p: [0, 2.59, 1.05] }, dinein: { p: [0, 2.59, 1.43] } }, new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.405), lm));
    const stripes = canvasTex(1024, 128, g => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : AMBER; g.fillRect(i * 64, 0, 64, 128); } }); const am = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.75, side: THREE.DoubleSide });
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.74), am); aw.rotation.x = -1.02; aw.position.set(0, -0.19, 0.31); aw.castShadow = aw.receiveShadow = true;
    const sh = new THREE.Shape(); sh.moveTo(-2.2, 0); for (let i = 0; i < 16; i++) { const x = -2.2 + i * 0.275; sh.absarc(x + 0.1375, -0.04, 0.1375, Math.PI, 0, false); } sh.lineTo(2.2, 0); const vg = new THREE.ShapeGeometry(sh, 8), uv = vg.attributes.uv, vp = vg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, vp.getX(i) / 4.4 + 0.5, 0.5); const va = new THREE.Mesh(vg, am); va.position.set(0, -0.385, 0.625); va.castShadow = true;
    add([0, 1.7, 2.6], [-0.7, 0, 0], 0.74, { kiosk: { p: [0, 2.14, 0.76], s: [0.62, 1, 0.9] }, takeaway: { p: [0, 2.30, 1.02], s: [0.88, 1, 1] }, dinein: { p: [0, 2.30, 1.40], s: [1.20, 1, 1] } }, aw, va);
    // seating: the bench from the logo
    const bench = (l: number) => { const g = new THREE.Group(); g.add(box(l, 0.05, 0.15, wood, 0, 0.44, 0.09), box(l, 0.05, 0.15, wood, 0, 0.44, -0.09), box(0.06, 0.42, 0.28, slate, -l * 0.36, 0.21, 0), box(0.06, 0.42, 0.28, slate, l * 0.36, 0.21, 0)); return g; };
    const table = () => { const g = new THREE.Group(); g.add(cyl(0.34, 0.34, 0.04, wood, 0, 0.72, 0), cyl(0.03, 0.03, 0.7, slate, 0, 0.36, 0), cyl(0.2, 0.22, 0.03, slate, 0, 0.015, 0), cyl(0.042, 0.032, 0.10, tea, 0.08, 0.79, 0.05), cyl(0.042, 0.032, 0.10, tea, -0.1, 0.79, -0.04)); return g; };
    add([2.4, 0.2, 2.2], [0, 1.2, 0.3], 0.80, { kiosk: { p: [1.95, -0.12, 0.95], s: [0.8, 1, 1] }, takeaway: { p: [1.05, 0, 0.66], s: [0.95, 1, 1] }, dinein: { p: [1.42, 0, -0.86], s: [1.3, 1, 1] } }, bench(1.2));
    const none = { kiosk: null, takeaway: null };
    add([2.4, 1, 1], [0, 0, 0], 0.82, { ...none, dinein: { p: [1.02, 0, -0.30] } }, table()); add([2.6, 1, 1], [0, 0, 0], 0.84, { ...none, dinein: { p: [1.95, 0, -0.30] } }, table()); add([2.4, 1, 2], [0, 0, 0], 0.86, { ...none, dinein: { p: [1.48, 0, 0.30], s: [1.3, 1, 1] } }, bench(1.2));
    for (let i = 0; i < 16; i++) { const l = spice('leaf'); l.scale.setScalar(0.05 + (i % 4) * 0.014); this.world.add(l); this.leaves.push(l); }
  }
  private sip!: THREE.Group;
  setFormat(f: Format) { if (f !== this.format) { this.format = f; this.settle = 0; } }
  resize(w: number, h: number) { this.portrait = w / h < 0.9; this.cam.aspect = w / h; }
  update(gl: THREE.WebGLRenderer, build: number, turn: number, now: number, dt: number, px: number, w: number, h: number, aside: number) {
    const t = RM ? 0 : now / 1000; this.px += (px - this.px) * Math.min(1, dt * 4); this.settle = Math.min(1, this.settle + dt / 1.1);
    const k = 1 - Math.exp(-dt * 7), moving = Math.abs(build - this.lastBuild) > 1e-4 || this.settle < 1 || build < 1;
    this.parts.forEach((p, i) => {
      const s = p.f[this.format], tp = s?.p ?? p.f.takeaway?.p ?? p.f.dinein!.p, ts = s ? s.s ?? [1, 1, 1] : [0, 0, 0];
      if (RM) { p.cur.p.set(...(tp as V3)); p.cur.s.set(...(ts as V3)); } else { p.cur.p.lerp(new THREE.Vector3(...(tp as V3)), k); p.cur.s.lerp(new THREE.Vector3(...(ts as V3)), k); }
      const q = seg(build, p.at * 0.86, p.at * 0.86 + 0.15), e = q < 1 ? back(q) : 1, off = 1 - e, fl = (1 - smooth(q)) * Math.sin(t * 0.8 + i * 1.3) * 0.06;
      p.o.position.set(p.cur.p.x + p.from[0] * off * 0.60, p.cur.p.y + p.from[1] * off * 0.40 + fl, p.cur.p.z + p.from[2] * off * 0.52); p.o.rotation.set(p.spin[0] * off, p.spin[1] * off, p.spin[2] * off); p.o.scale.set(Math.max(1e-3, p.cur.s.x), Math.max(1e-3, p.cur.s.y), Math.max(1e-3, p.cur.s.z)); p.o.visible = p.cur.s.x > 0.02;
    });
    const side = this.format === 'dinein' ? 0 : Math.PI / 2; this.sip.rotation.y += (side - this.sip.rotation.y) * k;
    this.leaves.forEach((l, i) => { const q = (i * 0.137 + t * 0.05) % 1, a = i * 2.4 + t * 0.12, r = 1.6 + (i % 5) * 0.45; l.visible = build < 0.98; l.position.set(Math.cos(a) * r, 3.9 - q * 4.0, Math.sin(a) * r * 0.7); l.rotation.set(t * 0.8 + i, t * 0.6 + i * 2, i); l.scale.setScalar((0.05 + (i % 4) * 0.014) * Math.sin(Math.PI * q) * (1 - smooth(seg(build, 0.8, 0.97)))); });
    const wide = { kiosk: 0.84, takeaway: 0.96, dinein: 1.12 }[this.format], yaw = lerp(0.62, 0.36, eio(build)) - turn * 0.12 + this.px * 0.10, d = (this.portrait ? 25.5 : lerp(14, 16.2, seg(turn, 0, 0.35))) * lerp(1.22, 1, build) * lerp(1, wide, build);
    this.dist += (d - this.dist) * (RM ? 1 : Math.min(1, dt * 5));
    this.cam.position.set(Math.sin(yaw) * this.dist, 1.2 + this.dist * lerp(0.30, 0.20, build), Math.cos(yaw) * this.dist); this.cam.lookAt(0, lerp(1.45, 1.22, build), 0);
    // the outlet steps aside for whichever caption is showing
    this.sx += ((this.portrait ? 0 : aside) - this.sx) * (RM ? 1 : Math.min(1, dt * 4)); this.cam.setViewOffset(w, h, -this.sx * w, -0.045 * h, w, h);
    if (this.portrait) this.frame(w, h, k, lerp(0.86, 1, eio(build)));
    if (moving || this.lastBuild < 0) gl.shadowMap.needsUpdate = true; this.lastBuild = build; void clamp;
  }
  /** Upright screens: fill the space the page leaves free (px from the top of the stage), whatever the phone's shape. */
  free: [number, number] | null = null; fill = 0.93; private at: [number, number] | null = null; private half: V3 | null = null; private v = new THREE.Vector3();
  private frame(w: number, h: number, k: number, grow: number) {
    const cam = this.cam, want: V3 = { kiosk: [1.4, 0.95, 1.4], takeaway: [1.95, 1.36, 1.66], dinein: [2.66, 1.6, 2.04] }[this.format] as V3, right = this.format === 'kiosk' ? 2.45 : want[0], f = this.free ?? [h * 0.3, h * 0.75];
    if (!this.half || !this.at || RM) { this.half = [right, want[1], want[2]]; this.at = [...f]; } else { [right, want[1], want[2]].forEach((x, i) => (this.half![i] += (x - this.half![i]) * k)); this.at[0] += (f[0] - this.at[0]) * k; this.at[1] += (f[1] - this.at[1]) * k; }
    const [x1, z, awn] = this.half, x0 = -Math.min(x1, want[0]); cam.clearViewOffset(); cam.updateMatrixWorld();
    let l = 1e9, r = -1e9, t = 1e9, b = -1e9;
    for (const [x, y, d] of [[x0, -0.12, -z], [x1, -0.12, -z], [x0, -0.12, z], [x1, -0.12, z], [x0, 2.84, -z], [x1, 2.62, -z], [x0, 2.84, z * 0.78], [x1, 2.84, z * 0.78], [x0, 1.75, awn], [x1, 1.75, awn]]) { this.v.set(x, y, d).project(cam); const X = (this.v.x + 1) / 2 * w, Y = (1 - this.v.y) / 2 * h; l = Math.min(l, X); r = Math.max(r, X); t = Math.min(t, Y); b = Math.max(b, Y); }
    const s = Math.min(w * this.fill / (r - l), (this.at[1] - this.at[0]) / (b - t)) * grow; cam.setViewOffset(w, h, (l + r) / 2 - w / 2 / s, (t + b) / 2 - (this.at[0] + this.at[1]) / 2 / s, w / s, h / s);
  }
  private dist = 17; private sx = 0;
}
