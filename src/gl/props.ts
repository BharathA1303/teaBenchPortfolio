import * as THREE from 'three';

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Straight-grained walnut, the colour of the outlets' counters. */
export function woodTexture(base = '#6a4028', dark = '#3d2214', seed = 3) {
  return canvasTex(1024, 256, g => {
    let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = base; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 210; i++) {
      const y = r() * 256, a = 2 + r() * 7, p = r() * 6;
      g.strokeStyle = r() > 0.35 ? dark : '#8a5a38'; g.globalAlpha = 0.05 + r() * 0.2; g.lineWidth = 0.6 + r() * 2.2;
      g.beginPath();
      for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * 0.006 + p) * a + Math.sin(x * 0.017 + p * 2) * a * 0.3);
      g.stroke();
    }
  });
}

export function blobShadow(w: number, d: number, alpha = 0.55, color = '40,18,4') {
  const t = canvasTex(256, 256, g => {
    const r = g.createRadialGradient(128, 128, 20, 128, 128, 126);
    r.addColorStop(0, `rgba(${color},${alpha})`); r.addColorStop(0.45, `rgba(${color},${alpha * 0.55})`); r.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* ---------- things that go in the pot: tea leaf, cardamom, cinnamon, pepper ---------- */
function leafGeo() {
  const g = new THREE.PlaneGeometry(1, 2, 8, 16), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const v = (p.getY(i) + 1) / 2, u = p.getX(i) * 2, w = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.8)), 0.9) * 0.42 * (1 + 0.05 * Math.sin(v * 60));
    p.setXYZ(i, u * w, (v - 0.5) * 2, Math.abs(u) * w * 0.45 + Math.sin(v * 2.6) * 0.32);
  }
  g.computeVertexNormals(); return g;
}
function cardamomGeo() {
  const g = new THREE.SphereGeometry(0.5, 30, 22), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = 1 - Math.pow(Math.abs(y) * 2, 3) * 0.35;
    const k = (0.92 + 0.10 * Math.abs(Math.cos(a * 1.5)) + 0.03 * Math.cos(a * 18)) * t;
    p.setXYZ(i, x * k, y * 1.9, z * k);
  }
  g.computeVertexNormals(); return g;
}
function cinnamonGeo() {
  const s = new THREE.Shape(); const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 3.4, r = 0.30 - i / 40 * 0.17; pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 40; i >= 0; i--) { const a = i / 40 * Math.PI * 3.4, r = 0.26 - i / 40 * 0.17; pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
  s.setFromPoints(pts);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false, steps: 1 }); g.translate(0, 0, -1.2); return g;
}
function pepperGeo() {
  const g = new THREE.IcosahedronGeometry(0.5, 4), p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.10 * Math.abs(Math.sin(x * 11 + Math.sin(y * 9) * 1.6) * Math.cos(z * 10 + x * 5));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals(); return g;
}
export type Spice = 'leaf' | 'cardamom' | 'cinnamon' | 'pepper';
const cache = new Map<Spice, [THREE.BufferGeometry, THREE.Material]>();
export function spice(kind: Spice) {
  if (!cache.has(kind)) {
    const std = (color: string, roughness: number) => new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
    cache.set(kind, kind === 'leaf' ? [leafGeo(), std('#3f8f2f', 0.42)] : kind === 'cardamom' ? [cardamomGeo(), std('#93a845', 0.6)]
      : kind === 'cinnamon' ? [cinnamonGeo(), std('#8a4520', 0.75)] : [pepperGeo(), std('#2a1c16', 0.65)]);
  }
  const [g, m] = cache.get(kind)!;
  return new THREE.Mesh(g, m);
}
