/* The 3D battlefield: ground, towers, balloons, shots and pops. Reads a Board and draws it, never changes it. */
import * as T from './three.js';
import { COLS, ROWS, DT, MAPS, MONSTERS, TOWERS, stats } from './engine.js';
import heroes from './heroes.js';
const GAP = 0.7; // the wall between the two sides

const X = c => c + 0.5 - COLS / 2, Z = r => r + 0.5 - ROWS / 2, gx = x => x - COLS / 2, gz = y => y - ROWS / 2;
const STONE = 0xb9bfd0, STONE2 = 0x8c93ab, WOOD = 0xa8683a, WOOD2 = 0x7c4826, IRON = 0x3b4157, GOLD = 0xffc42e, BLUE = 0x2f7dff, SKIN = 0xffffff;

/* ---- tiny modelling kit: every model is one merged mesh with painted corners ---- */
/* roughness and metal are painted per corner too, so gold and iron shine next to matte wood in one draw call */
const paint = (o, rim = 0) => { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...o }); m.onBeforeCompile = q => {
  q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mr; varying vec2 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = mr;');
  q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMR;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vMR.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vMR.y;')
    .replace('#include <opaque_fragment>', `outgoingLight += (diffuseColor.rgb + 0.12) * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6) * ${rim.toFixed(2)};\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'p' + rim; return m; };
const mat = paint({}, 0.18), gloss = paint({ roughness: 0.42 }, 0.75);
const sick = paint({ roughness: 0.5, color: 0xb8ff8a, emissive: 0x1d5a10 }, 0.75);
const cold = paint({ roughness: 0.2, color: 0xa8e4ff, emissive: 0x1c5f86 }, 1);
const ghosty = paint({ roughness: 0.6, transparent: true, opacity: 0.38, depthWrite: false }, 0.75);
const flatM = new T.MeshLambertMaterial({ vertexColors: true });
const METAL = { 0xffc42e: 0.3, 0xffe27a: 0.32, 0xffec9e: 0.3, 0x3b4157: 0.36, 0x646d8c: 0.32, 0xe8eefc: 0.22, 0xe8edfa: 0.22, 0xdfe6f5: 0.3, 0x707a94: 0.34, 0x4a5270: 0.32 };
const GEM = new Set([0x8fdcff, 0x4cc3ff, 0xe2f8ff, 0xc56bff, 0xff3d6e, 0x9ff4ff, 0x7dff3a, 0xb6ff7a, 0x1b1433, 0xd6f4ff, 0x4de3ff]);
function bake(parts, lo = 0.62, hi = 0.55) {
  const gs = parts.map(([g, col, p = [0, 0, 0], r = [0, 0, 0], s = 1]) => {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const o = new T.Object3D(); o.position.set(...p); o.rotation.set(...r); typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); o.updateMatrix(); g.applyMatrix4(o.matrix);
    const c = new T.Color(col), P = g.attributes.position, n = P.count, a = new Float32Array(n * 3), e = new Float32Array(n * 2), me = METAL[col], ro = me || (GEM.has(col) ? 0.25 : 0.78);
    for (let i = 0; i < n; i++) { const k = lo + (1 - lo) * Math.min(1, Math.max(0, P.getY(i) / hi)); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; e[i * 2] = ro; e[i * 2 + 1] = me ? 0.55 : 0; }
    g.setAttribute('color', new T.BufferAttribute(a, 3)); g.setAttribute('mr', new T.BufferAttribute(e, 2)); return g;
  });
  return T.mergeGeometries(gs);
}
/* a little studio of soft lights that shiny things reflect */
function studio(r) { const S = new T.Scene(), add = (x, y, z, w, h, d, c, k) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); S.add(m); };
  add(0, 0, 0, 30, 30, 30, 0x9cc4f0, 0.75); add(0, -8, 0, 28, 1, 28, 0x8fb060, 0.6); add(-6, 10, 4, 7, 0.4, 5, 0xfff0d0, 16); add(7, 7, 6, 2, 6, 2, 0xffffff, 7); add(0, 9, -9, 12, 2, 0.5, 0xbfe0ff, 5);
  const g = new T.PMREMGenerator(r), t = g.fromScene(S, 0.03).texture; g.dispose(); return t; }
/* soft round smudge used for contact shadows */
function smudge() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.5, 'rgba(255,255,255,.62)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
/* pointy burst for pops and muzzle light */
function burst() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); for (const [R, r, f] of [[62, 34, 'rgba(255,255,255,.75)'], [48, 26, '#fff']]) { g.fillStyle = f; g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, q = i % 2 ? r : R; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } return new T.CanvasTexture(c); }
const box = (w, h, d, r = 0.04) => new T.RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), cyl = (a, b, h, n = 14) => new T.CylinderGeometry(a, b, h, n), ball = (r, n = 14) => new T.SphereGeometry(r, n, Math.round(n * 0.7)), cone = (r, h, n = 14) => new T.ConeGeometry(r, h, n), ring = (r, t, n = 16) => new T.TorusGeometry(r, t, 6, n), H = Math.PI / 2;
const eye = (x, y, z, s, look = 0) => [[ball(s, 12), 0xffffff, [x, y, z], [0, 0, 0], [0.6, 1.1, 0.9]], [ball(s * 0.55, 10), 0x1b1433, [x + s * 0.42, y - s * 0.05, z + look], [0, 0, 0], [0.6, 1, 0.9]]];
const brow = (x, y, z, s, a) => [box(s * 0.5, s * 0.42, s * 2), 0x1b1433, [x, y, z], [a, 0, 0]];
const HERO = heroes({ T, box, cyl, ball, cone, ring, eye, brow, H });
const shape = (() => { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; p.push(new T.Vector2(Math.sin(a) * 0.27 * (1 + 0.1 * Math.cos(a)), -Math.cos(a) * 0.31 + (i < 4 ? 0.02 : 0))); } return new T.LatheGeometry(p, 16); })();
const smile = (x, y, w = 0.05) => [new T.TorusGeometry(w, 0.013, 5, 10, Math.PI), 0x1b1433, [x, y, 0], [0, H, Math.PI]], shine = (x, y, z, k = 1) => [ball(0.06 * k, 8), 0xffffff, [x, y, z], [0, 0.9, 0.5], [0.45, 1.25, 0.7]];
const knot = (c, y = 0.36) => [[cone(0.05, 0.08, 10), c, [0, y, 0]], [cyl(0.008, 0.008, 0.3, 5), 0xf4f4f4, [0, y - 0.17, 0]]];
const face = (x = 0.235, y = 0.74, e = 0.062) => [...eye(x, y, 0.085, e), ...eye(x, y, -0.085, e)], plain = c => [[shape, c, [0, 0.7, 0]], smile(0.255, 0.635), shine(0.12, 0.88, 0.15), ...knot(c), ...face()];
const hoop = (y, c, th = 0.03) => [ring(Math.sqrt(Math.max(0.02, 1 - ((y - 0.7) / 0.32) ** 2)) * 0.262, th, 20), c, [0, y, 0], [H, 0, 0], [1, 1, 1.5]];
const mad = (y = 0.85) => [brow(0.27, y, 0.09, 0.05, 0.4), brow(0.27, y, -0.09, 0.05, -0.4)];
const ship = (hull, trim, extra = []) => [[ball(0.42, 22), hull, [0, 0.98, 0], [0, 0, 0], [1.6, 1, 1]], [ring(0.41, 0.045, 26), trim, [0.18, 0.98, 0], [0, H, 0]], [ring(0.36, 0.045, 26), trim, [-0.3, 0.98, 0], [0, H, 0]], [box(0.26, 0.34, 0.05), trim, [-0.62, 1.22, 0], [0, 0, 0.4]], [box(0.26, 0.05, 0.34), trim, [-0.62, 1.0, 0.26], [0.2, 0, 0]], [box(0.26, 0.05, 0.34), trim, [-0.62, 1.0, -0.26], [-0.2, 0, 0]], [box(0.5, 0.18, 0.26, 0.07), WOOD, [0, 0.5, 0]], [box(0.52, 0.05, 0.28), trim, [0, 0.58, 0]], ...eye(0.5, 1.08, 0.19, 0.12), ...eye(0.5, 1.08, -0.19, 0.12), brow(0.56, 1.25, 0.19, 0.1, 0.45), brow(0.56, 1.25, -0.19, 0.1, -0.45), ...[-2, -1, 0, 1, 2].map(i => [cone(0.045, 0.12, 4), 0xffffff, [0.6 - Math.abs(i) * 0.03, 0.84, i * 0.08], [Math.PI, 0, 0.3]]), ...extra];
const TINT = { red: 0xff3b3b, orange: 0xff8a1f, yellow: 0xffd21f, green: 0x35c653, blue: 0x2f8bff, soot: 0x2b2d3a, frost: 0xeef7ff, metal: 0x8b96b4, stripe: 0xf4f4f8, prism: 0xff5bb0, stone: 0xb98a5a, blimp: 0xd62a3c, warship: 0x2456c8, colossus: 0x5a2a9c };
const BALLOON = {
  red: () => plain(TINT.red), orange: () => plain(TINT.orange), yellow: () => plain(TINT.yellow), green: () => plain(TINT.green), blue: () => plain(TINT.blue),
  soot: () => [[shape, TINT.soot, [0, 0.7, 0]], ...[0, 1, 2, 3, 4].map(i => [ball(0.05, 6), 0xff7a1a, [Math.cos(i * 1.4 + 1) * 0.24, 0.55 + (i % 3) * 0.13, Math.sin(i * 1.4 + 1) * 0.24], [0, 0, 0], 0.7]), ...knot(0x2b2d3a), ...face(), ...mad()],
  frost: () => [[shape, TINT.frost, [0, 0.7, 0]], ...[0, 1, 2, 3, 4].map(i => [new T.OctahedronGeometry(0.075), 0x8fdcff, [Math.cos(i * 1.257) * 0.15, 0.99, Math.sin(i * 1.257) * 0.15], [0, 0, 0], [0.8, 1.8, 0.8]]), hoop(0.56, 0x8fdcff, 0.026), ...knot(0x8fdcff), ...face()],
  metal: () => [[shape, 0x8b96b4, [0, 0.78, 0], [0, 0, 0], 1.35], [ring(0.36, 0.045), IRON, [0, 0.8, 0], [H, 0, 0]], [ring(0.365, 0.04), IRON, [0, 0.8, 0]], ...[0, 1, 2, 3, 4, 5].map(i => [cone(0.06, 0.15, 8), 0xe8edfa, [Math.cos(i * 1.047 + 0.52) * 0.4, 0.8, Math.sin(i * 1.047 + 0.52) * 0.4], [Math.sin(i * 1.047 + 0.52) * H, 0, -Math.cos(i * 1.047 + 0.52) * H]]), [cone(0.08, 0.2, 8), 0xe8edfa, [0, 1.25, 0]], ...knot(IRON, 0.34), ...eye(0.3, 0.93, 0.11, 0.075), ...eye(0.3, 0.93, -0.11, 0.075), brow(0.34, 1.03, 0.11, 0.06, 0.45), brow(0.34, 1.03, -0.11, 0.06, -0.45)],
  stripe: () => [[shape, TINT.stripe, [0, 0.7, 0]], ...[0.52, 0.66, 0.88].map(y => hoop(y, 0x1b1433, 0.034)), ...knot(0x1b1433), ...face(0.24, 0.77), ...mad(0.87)],
  prism: () => [[shape, TINT.prism, [0, 0.7, 0], [0, 0, 0], 1.06], hoop(0.46, 0x2f8bff, 0.036), hoop(0.53, 0x35c653, 0.036), hoop(0.6, 0xffd21f, 0.036), hoop(0.67, 0xff8a1f, 0.034), hoop(0.92, 0xa04cff, 0.03), ...knot(0x2f8bff), ...face(0.25, 0.79)],
  stone: () => [[shape, TINT.stone, [0, 0.74, 0], [0, 0, 0], 1.16], ...Array.from({ length: 9 }, (_, i) => { const y = 0.98 - i * 0.055, a = i * 2.4 + 0.9, q = Math.sqrt(Math.max(0.02, 1 - ((y - 0.74) / 0.36) ** 2)) * 0.29; return [new T.DodecahedronGeometry(0.085), i % 2 ? 0x8a5f38 : 0xd9ab78, [Math.cos(a) * q, y, Math.sin(a) * q], [i, i, 0]]; }), ...knot(0x8a5f38), ...face(0.27, 0.8, 0.07), ...mad(0.91)],
  blimp: () => ship(TINT.blimp, GOLD),
  warship: () => ship(TINT.warship, 0xe8eefc, [-1, 1].flatMap(z => [[cyl(0.07, 0.08, 0.36, 10), IRON, [0.2, 0.72, z * 0.4], [0, 0, H]], [ball(0.13, 10), 0xe8eefc, [-0.1, 0.72, z * 0.4], [0, 0, 0], [2, 1, 1]]])),
  colossus: () => ship(TINT.colossus, GOLD, [...[-0.4, -0.15, 0.1, 0.35].map(x => [cone(0.07, 0.24, 6), GOLD, [x, 1.46 - x * x * 0.5, 0]]), ...[-1, 1].flatMap(z => [[cone(0.07, 0.24, 6), GOLD, [0.1, 1.05, z * 0.5], [z * H, 0, 0]], [cone(0.07, 0.24, 6), GOLD, [-0.25, 1.05, z * 0.48], [z * H, 0, 0]]]), [ball(0.09, 10), 0xff3d6e, [0.62, 1.33, 0]]]),
};
const spots = () => Array.from({ length: 11 }, (_, i) => { const y = 0.95 - i * 0.05, a = i * 2.4 + 0.9, q = Math.sqrt(Math.max(0.02, 1 - ((y - 0.7) / 0.33) ** 2)) * 0.275; return [ball(0.085, 7), [0x33451f, 0x7d8f4a, 0x24331a][i % 3], [Math.cos(a) * q, y, Math.sin(a) * q], [0, -a, 0], [0.3, 0.8, 1.15]]; });
const sprout = [[cyl(0.014, 0.014, 0.12, 5), 0x1f7a2c, [0, 1.06, 0]], [ball(0.075, 8), 0x7dff3a, [0, 1.13, 0.07], [0.5, 0, 0], [0.6, 0.35, 1.2]], [ball(0.075, 8), 0x7dff3a, [0, 1.13, -0.07], [-0.5, 0, 0], [0.6, 0.35, 1.2]]];
const balloonGeo = (k, c, r) => G('m' + k + (c ? 'c' : '') + (r ? 'r' : ''), () => [...BALLOON[k](), ...(c ? spots() : []), ...(r ? sprout : [])]);
const SIZE = { stone: 1.12, metal: 1, blimp: 1.12, warship: 1.42, colossus: 1.75 };
const CREAM = 0xf0ead8, CREAM2 = 0xcfc6b0, ROOF = 0x2a6df0, GLOW = 0xffe9a0;
const MAR = 0xf3f1ec, MAR2 = 0xd9d6d0;
const roofG = () => { const g = new T.BufferGeometry(), x = 0.66, z = 0.74, y = 0.42, v = [[-x, 0, z], [x, 0, z], [0, y, z], [x, 0, -z], [-x, 0, -z], [0, y, -z]], f = [[0, 1, 2], [3, 4, 5], [1, 3, 5], [1, 5, 2], [4, 0, 2], [4, 2, 5]]; g.setAttribute('position', new T.BufferAttribute(new Float32Array(f.flat().flatMap(i => v[i])), 3)); g.computeVertexNormals(); return g; };
/* the temple you defend: marble steps, columns and a tiled roof in your colour */
const KEEP = c => [
  [box(1.62, 0.12, 1.72, 0.03), MAR2, [0, 0.06, 0]], [box(1.44, 0.12, 1.54, 0.03), MAR, [0, 0.17, 0]], [box(1.28, 0.1, 1.38, 0.03), MAR2, [0, 0.27, 0]], [box(0.62, 0.92, 0.72, 0.03), 0xcfc6e0, [0, 0.76, -0.06]], [box(0.34, 0.66, 0.05, 0.02), 0x3a2a5c, [0, 0.64, 0.31]], [box(0.4, 0.06, 0.07, 0.02), GOLD, [0, 0.99, 0.32]],
  ...[[-0.5, 0.56], [-0.17, 0.56], [0.17, 0.56], [0.5, 0.56], [-0.5, 0.19], [0.5, 0.19], [-0.5, -0.19], [0.5, -0.19], [-0.5, -0.56], [0.5, -0.56], [0, -0.56]].flatMap(([x, z]) => [[cyl(0.075, 0.09, 0.84, 10), MAR, [x, 0.74, z]], [box(0.22, 0.07, 0.22, 0.02), GOLD, [x, 1.17, z]], [box(0.21, 0.06, 0.21, 0.02), MAR2, [x, 0.34, z]]]),
  [box(1.28, 0.15, 1.4, 0.02), MAR, [0, 1.27, 0]], [box(1.33, 0.045, 1.46, 0.01), GOLD, [0, 1.36, 0]], [roofG(), MAR, [0, 1.38, 0]],
  ...[-1, 1].flatMap(s => [[box(0.84, 0.05, 1.42, 0.01), c, [s * 0.345, 1.615, 0], [0, 0, -s * 0.567]], ...[-2, -1, 0, 1, 2].map(i => [box(0.86, 0.04, 0.05, 0.01), 0xffffff, [s * 0.352, 1.638, i * 0.31], [0, 0, -s * 0.567]])]),
  [cyl(0.05, 0.05, 1.56, 8), GOLD, [0, 1.83, 0], [H, 0, 0]], [cyl(0.13, 0.13, 0.05, 16), GOLD, [0, 1.55, 0.76], [H, 0, 0]], [ball(0.07, 8), 0xff3d6e, [0, 1.55, 0.78]], ...[-1, 1].flatMap(s => [[cone(0.07, 0.22, 5), GOLD, [s * 0.68, 1.47, 0.72]], [cone(0.07, 0.22, 5), GOLD, [s * 0.68, 1.47, -0.72]]]),
  ...[-1, 1].flatMap(s => [[cyl(0.13, 0.07, 0.12, 10), GOLD, [s * 0.7, 0.36, 0.8]], [cyl(0.05, 0.08, 0.3, 8), MAR2, [s * 0.7, 0.17, 0.8]], [cone(0.09, 0.26, 6), 0xff8a1f, [s * 0.7, 0.53, 0.8]], [cone(0.05, 0.17, 6), 0xffe14a, [s * 0.7, 0.52, 0.84]]]), [cyl(0.018, 0.018, 0.6, 6), GOLD, [0, 2.1, 0]],
];
const flagG = () => [[box(0.36, 0.2, 0.02, 0.008), 0xff4d5e, [0.19, 0, 0]], [box(0.36, 0.05, 0.026, 0.008), GOLD, [0.19, 0, 0]]];
const sc = (f, s) => f.map(([g, c, p = [0, 0, 0], r = [0, 0, 0], k = 1]) => [g, c, p.map(v => v * s), r, typeof k === 'number' ? k * s : k.map(v => v * s)]);
const tree = (s, c1, c2) => sc([[cyl(0.07, 0.11, 0.35, 7), WOOD2, [0, 0.17, 0]], [cone(0.46, 0.55, 8), c1, [0, 0.5, 0]], [cone(0.38, 0.5, 8), c2, [0.02, 0.8, 0], [0, 0.4, 0]], [cone(0.28, 0.46, 8), c1, [0, 1.08, 0], [0, 0.8, 0]], [cone(0.16, 0.32, 8), c2, [0, 1.35, 0]]], s);
const oak = (s, c1, c2) => sc([[cyl(0.08, 0.13, 0.5, 7), WOOD2, [0, 0.25, 0]], [ball(0.38, 9), c1, [0, 0.72, 0], [0, 0, 0], [1, 0.85, 1]], [ball(0.27, 8), c2, [0.2, 0.92, 0.1]], [ball(0.24, 8), c2, [-0.24, 0.82, 0.12]], [ball(0.22, 8), c2, [0, 1.06, -0.05]]], s);
const bush = c => [[ball(0.26, 9), c, [0, 0.16, 0]], [ball(0.2, 8), c, [0.22, 0.12, 0.06]], [ball(0.18, 8), c, [-0.2, 0.11, 0.08]], [ball(0.035, 5), 0xff6f91, [0.05, 0.38, 0.14]], [ball(0.035, 5), 0xffffff, [-0.16, 0.26, 0.2]], [ball(0.035, 5), 0xff6f91, [0.25, 0.28, 0.17]]];
const rock = [[new T.DodecahedronGeometry(0.24), STONE2, [0, 0.12, 0], [0.3, 0.5, 0]], [new T.DodecahedronGeometry(0.15), STONE, [0.25, 0.08, 0.1], [1, 0.2, 0]]];
const ruin = [[box(0.4, 0.1, 0.4, 0.03), MAR2, [0, 0.05, 0]], [cyl(0.13, 0.15, 0.6, 10), MAR, [0, 0.38, 0]], [cyl(0.13, 0.13, 0.42, 10), MAR, [0.38, 0.13, 0.12], [H, 0, 0.7]], [box(0.1, 0.06, 0.12, 0.02), GOLD, [0.02, 0.7, 0]]];
const shroom = [[cyl(0.05, 0.07, 0.2, 7), 0xfff3dc, [0, 0.1, 0]], [ball(0.16, 9), 0xe8413c, [0, 0.2, 0], [0, 0, 0], [1, 0.7, 1]], [ball(0.035, 5), 0xffffff, [0.05, 0.3, 0.05]], [ball(0.03, 5), 0xffffff, [-0.08, 0.26, 0.08]], [cyl(0.03, 0.04, 0.12, 6), 0xfff3dc, [0.19, 0.06, 0.06]], [ball(0.09, 8), 0xe8413c, [0.19, 0.12, 0.06], [0, 0, 0], [1, 0.7, 1]]];
const lamp = [[box(0.24, 0.12, 0.24, 0.03), MAR2, [0, 0.03, 0]], [cyl(0.06, 0.075, 0.4, 8), MAR, [0, 0.27, 0]], [cyl(0.14, 0.07, 0.1, 10), GOLD, [0, 0.5, 0]], [cone(0.1, 0.26, 6), 0xff8a1f, [0, 0.66, 0]], [cone(0.055, 0.18, 6), 0xffe14a, [0, 0.65, 0.05]]];
const LOOK = [
  { a: '#86cc3a', b: '#70b92c', lip: '#a9e552', deep: '#3f8420', road: '#efcf93', wall: '#9a6636', dot: '#d3a866', out: 0x74c23c, tree: [0x1f8a4a, 0x3fb556], oak: [0x4aa831, 0x7fd148], bush: 0x46b03c, cliff: 0xa9764a, cliff2: 0x8a5a36, water: '#2fb3e8', foam: '#c9f4ff', bud: [0xffffff, 0xffd84a, 0xff7fb0] },
  { a: '#efc66c', b: '#e2b354', lip: '#ffe9ac', deep: '#b98436', road: '#cf8c55', wall: '#8a4f2c', dot: '#b9784a', out: 0xeec26a, tree: [0x4d9a3c, 0x7cc04a], oak: [0xd9762f, 0xf3a043], bush: 0x8fb845, cliff: 0xc9844c, cliff2: 0xa86436, water: '#24c2bf', foam: '#d8fff6', bud: [0xff6f61, 0xffffff, 0xff9d2e] },
  { a: '#dcebfa', b: '#c6dcf2', lip: '#ffffff', deep: '#7fa3cc', road: '#7f90bd', wall: '#5d6f9c', dot: '#7a8cb8', out: 0xd2e4f6, tree: [0x2f7f7c, 0xeaf7ff], oak: [0x5b8fd0, 0xf4fbff], bush: 0xb7d6ee, cliff: 0x8b9cc4, cliff2: 0x6d7eaa, water: '#3f8fe0', foam: '#e4f6ff', bud: [0x7fc4ff, 0xffffff, 0xb79bff] },
  { a: '#f7dd9a', b: '#eccb7c', lip: '#fff3c9', deep: '#c79a4e', road: '#c9965a', wall: '#8f6236', dot: '#a87a45', out: 0xf4d88f, tree: [0x2e9e5b, 0x5cc46a], oak: [0x3fae5a, 0x8fdc6a], bush: 0x5fbf5a, cliff: 0xd8a662, cliff2: 0xb98546, water: '#19c3d8', foam: '#e2fffb', bud: [0xff6f61, 0xffffff, 0xffb02e] },
  { a: '#3f9f86', b: '#338a76', lip: '#7fe0bd', deep: '#1e5a55', road: '#cdb98f', wall: '#6a5a4a', dot: '#a8946c', out: 0x2f8873, tree: [0x17665c, 0x2f9a7a], oak: [0x2a7f9a, 0x5cc0c4], bush: 0x2fa07a, cliff: 0x5f7a8c, cliff2: 0x486072, water: '#2a63d8', foam: '#bfe4ff', bud: [0xff8ad8, 0x9ff4ff, 0xffe27a] },
  { a: '#a5d65a', b: '#92c748', lip: '#d3f58a', deep: '#5c8f2c', road: '#f3b8c4', wall: '#b0607c', dot: '#dd93a6', out: 0x9bd052, tree: [0x3aa85a, 0x7ed36a], oak: [0xf08ab4, 0xffc2da], bush: 0xe77fae, cliff: 0xb98a9c, cliff2: 0x9a6a80, water: '#6aa8ff', foam: '#f2f8ff', bud: [0xffffff, 0xff5f9a, 0xffe14a] },
];
const look = w => { let d = -(w.a || 0) + H; d = Math.atan2(Math.sin(d), Math.cos(d)); return -H + Math.max(-0.8, Math.min(0.8, d)); };
const lvl = w => Math.max(w.A || 0, w.B || 0), top4 = w => (w.A || 0) > 3 || (w.B || 0) > 3;
const geo = {}; const G = (id, f) => geo[id] || (geo[id] = bake(f()));
const SWAP = { [GOLD]: 0xe8eefc, 0xff3d6e: 0xc56bff, 0x4de3ff: 0xff9bf0, 0xffe27a: 0xdfe6f5 }, sway = (p, alt) => alt ? p.map(q => SWAP[q[1]] ? [q[0], SWAP[q[1]], ...q.slice(2)] : q) : p;
const mesh = (g, m = mat, shadow = true) => { const o = new T.Mesh(g, m); o.castShadow = shadow; return o; };
/* a hero leans back a little so you see the face from above. turn = the part that aims */
const PURE = new Set(['trident', 'shadow', 'frosty', 'titan', 'laser']), LEAN = 0.5, NOLEAN = new Set(['heli', 'plane', 'argo', 'tack', 'mines']);
function towerModel(k, l, alt = false) { const o = new T.Group(), f = HERO[k](l), id = 'h' + k + l + (alt ? 'b' : ''); o.add(mesh(G(id, () => sway(f[0], alt)))); const p = new T.Group(), h = mesh(G(id + 't', () => sway(f[1], alt)), mat); p.add(h); o.add(p); if (!NOLEAN.has(k)) { p.rotation.x = -LEAN; p.position.set(0, 0.12, 0.12); } const z = { titan: 1.22, zapper: 1.1, argo: 1.3, mines: 1.15, tack: 1.1 }[k]; if (z) p.scale.setScalar(z); o.head = h; o.lean = p; return o; }
/* things that move on their own */
const twister = () => [[new T.CylinderGeometry(0.4, 0.05, 1.15, 12, 1, true), 0x8fb6dc, [0, 0.62, 0]], ...[0, 1, 2, 3, 4, 5, 6].map(i => [ring(0.09 + i * 0.062, 0.05, 14), i % 2 ? 0xffffff : 0x6f9fd0, [Math.sin(i * 1.3) * 0.05, 0.1 + i * 0.18, Math.cos(i * 1.3) * 0.05], [H + Math.sin(i) * 0.16, Math.cos(i) * 0.16, 0]]), ...[0, 1, 2, 3, 4].map(i => [ball(0.1, 7), 0xe6ddc8, [Math.cos(i * 1.257) * 0.28, 0.06, Math.sin(i * 1.257) * 0.28]])];
const feather = (l, w) => new T.SphereGeometry(1, 8, 5).scale(l, 0.03, w);
const phoenix = () => [[ball(0.17), 0xff8a1f, [0, 0, 0], [0, 0, 0], [1.7, 0.95, 0.95]], [ball(0.12), 0xffd84a, [0.04, 0.07, 0], [0, 0, 0], [1.7, 0.9, 0.9]], [ball(0.13), 0xffb02e, [0.33, 0.1, 0]], [cone(0.05, 0.17, 6), 0xfff3b0, [0.5, 0.08, 0], [0, 0, -H]], ...eye(0.42, 0.16, 0.065, 0.045), ...eye(0.42, 0.16, -0.065, 0.045),
  ...[-1, 1].flatMap(z => [0, 1, 2, 3, 4, 5].flatMap(i => { const a = z * (0.15 + i * 0.3), len = 0.44 - i * 0.03, x = 0.14 - i * 0.07, q = 0.62 - i * 0.075; return [[feather(len, 0.085), i % 2 ? 0xff7a1a : 0xff4a12, [x - Math.sin(Math.abs(a)) * q * 0.55, 0.1 + 0.02 * i, z * (0.08 + Math.cos(a) * q)], [0, z * H + a * 0.85, 0]], [feather(len * 0.6, 0.05), 0xffd23f, [x - Math.sin(Math.abs(a)) * q * 0.4, 0.14 + 0.02 * i, z * (0.05 + Math.cos(a) * q * 0.72)], [0, z * H + a * 0.85, 0]]]; })),
  ...[-2, -1, 0, 1, 2].map(i => [feather(0.36 - Math.abs(i) * 0.04, 0.06), i % 2 ? 0xffc42e : 0xff4a12, [-0.55, 0.02, i * 0.11], [0, i * 0.22, 0]]), ...[-1, 0, 1].map(i => [cone(0.035, 0.18, 5), 0xffe27a, [0.27 - Math.abs(i) * 0.05, 0.28, i * 0.055], [i * 0.4, 0, 0.4]])];
const guard = () => [[cyl(0.2, 0.24, 0.12, 10), 0x8f98b3, [0, 0.06, 0]], [box(0.24, 0.26, 0.28, 0.07), 0xc9803c, [0, 0.28, 0]], [ball(0.13, 10), GOLD, [0, 0.52, 0]], [box(0.05, 0.05, 0.16, 0.02), 0x1b1433, [0.1, 0.53, 0]], [cyl(0.04, 0.05, 0.3, 8), 0x9a5f2c, [0.22, 0.3, 0], [0, 0, H]]];
const orbiter = () => [-1.4, 1.4].flatMap(x => [[cyl(0.24, 0.24, 0.06, 16), 0x2f6fd0, [x, 0.62, 0]], [ring(0.24, 0.04, 18), GOLD, [x, 0.62, 0], [H, 0, 0]], [ball(0.09, 8), GOLD, [x, 0.66, 0]]]);

const FAST = { flame: 60, beam: 60, beam2: 60, beam3: 60, fist: 70, laser: 70, blaze: 70, sun: 60, sand: 200, saw: 150, orbit: 1e9 };
const SAWP = () => [[ball(0.1, 8), 0x8dff4a], ...[0, 1, 2].map(i => [cone(0.05, 0.24, 5), 0xf4f7ff, [Math.cos(i * 2.09) * 0.14, 0, Math.sin(i * 2.09) * 0.14], [Math.sin(i * 2.09) * H, 0, -Math.cos(i * 2.09) * H]])];
/* one player's half: its board, towers, balloons and effects live in one group that can be moved and mirrored */
class Side {
  constructor(W) {
    const s = this.scene = new T.Group(); this.W = W; this.cam = W.cam; W.scene.add(s);
    const disc = (g, c, o) => { const m = new T.Mesh(g.rotateX(-H), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); m.visible = false; s.add(m); return m; };
    this.disc = disc(new T.CircleGeometry(1, 48), 0xffffff, 0.24); this.rim = disc(new T.RingGeometry(0.97, 1, 64), 0xffffff, 0.95); this.spot = disc(new T.CircleGeometry(0.5, 32), 0x35e05a, 0.6);
    this.BAR = 90; const bar = (c, w) => { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, toneMapped: false }), this.BAR); m.frustumCulled = false; m.renderOrder = w; s.add(m); return m; };
    this.barA = bar(0x1b1433, 5); this.barB = bar(0xffffff, 6);
    this.BITS = 260; this.bits = []; const bm = this.bitMesh = new T.InstancedMesh(new T.BoxGeometry(0.105, 0.035, 0.075), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 }), this.BITS); bm.frustumCulled = false; s.add(bm); for (let i = 0; i < this.BITS; i++) bm.setColorAt(i, new T.Color(1, 1, 1));
    const inst = (g, m, n, z) => { const q = new T.InstancedMesh(g, m, n); q.frustumCulled = false; q.renderOrder = z; q.count = 0; s.add(q); return q; }, W1 = new T.Color(1, 1, 1);
    this.blob = inst(new T.PlaneGeometry(1, 1).rotateX(-H), new T.MeshBasicMaterial({ map: smudge(), color: 0x14202e, transparent: true, opacity: 0.5, depthWrite: false }), 260, 1);
    this.PUFF = 90; this.puffs = []; this.puffMesh = inst(new T.SphereGeometry(0.5, 9, 7), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555555 }), this.PUFF, 2);
    this.STAR = 60; this.stars = []; this.starMesh = inst(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: burst(), transparent: true, depthWrite: false, toneMapped: false }), this.STAR, 4);
    this.clouds = [0, 1].map(() => { const q = new T.Mesh(new T.PlaneGeometry(5, 3.4).rotateX(-H), new T.MeshBasicMaterial({ map: this.blob.material.map, color: 0x10304a, transparent: true, opacity: 0.17, depthWrite: false })); q.position.y = 0.02; s.add(q); return q; });
    for (let i = 0; i < this.PUFF; i++) this.puffMesh.setColorAt(i, W1); for (let i = 0; i < this.STAR; i++) this.starMesh.setColorAt(i, W1);
    this.spike = inst(bake([...[0, 1, 2, 3, 4, 5].map(i => [box(0.4, 0.018, 0.022, 0.005), 0xffffff, [0, 0.05, 0], [0, i * 0.524, 0]]), ...[0.07, 0.13, 0.185].map(r => [new T.TorusGeometry(r, 0.011, 4, 12), 0xf4e8ff, [0, 0.055, 0], [H, 0, 0]]), ...[0, 1, 2].map(i => [cone(0.03, 0.17, 5), 0xff5fa8, [Math.cos(i * 2.09) * 0.1, 0.12, Math.sin(i * 2.09) * 0.1]])], 0.95, 0.2), mat, 200, 1);
    this.shots = []; this.o = new T.Object3D(); this.col = new T.Color(); this.towers = new Map(); this.mons = new Map(); this.spare = []; this.seen = new Set(); this.pool = {}; this.shake = 0; this.movers = new Map();
  }
  setBoard(b) {
    this.b = b; for (const m of [this.towers, this.mons]) { for (const o of m.values()) this.scene.remove(o); m.clear(); } for (const s of this.shots) this.scene.remove(s.o); for (const o of this.movers.values()) this.scene.remove(o); this.movers.clear(); this.shots = []; this.bits = []; this.puffs = []; this.stars = []; this.seen = new WeakSet(); this.setGhost(null);
    const duo = this.W.duo, mk0 = b.mapId + (duo ? 'd' : ''); if (this.mapKey === mk0) return; this.mapKey = mk0; if (this.map) { this.scene.remove(this.map); this.map.traverse(o => { if (o.own) o.geometry.dispose(); if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } }); }
    const L = LOOK[b.mapId], M = this.map = new T.Group(); this.W.scene.background = new T.Color(L.out);
    const P = 144, mk = () => { const c = document.createElement('canvas'); c.width = COLS * P; c.height = ROWS * P; const g = c.getContext('2d'); g.scale(P, P); return [c, g]; }, [cv, g] = mk(); let sd = 7; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const trace = (g, w, col, dy = 0) => { g.beginPath(); b.line.forEach(([x, y]) => g.lineTo(x, y + dy)); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
    const off = (x, y) => { let m = 99; for (const [a, c] of b.line) m = Math.min(m, (x - a) ** 2 + (y - c) ** 2); return Math.sqrt(m); };
    g.lineCap = g.lineJoin = 'round'; g.fillStyle = L.b; g.fillRect(0, 0, COLS, ROWS);
    for (let i = 0; i < 46; i++) { const x = R() * COLS, y = R() * ROWS; g.fillStyle = L.a; g.globalAlpha = 0.35 + R() * 0.4; g.beginPath(); g.ellipse(x, y, 0.4 + R() * 0.9, 0.25 + R() * 0.5, R() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
    for (let i = 0; i < 26; i++) { const x = R() * COLS, y = R() * ROWS, q = 0.5 + R(), f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, i % 2 ? 'rgba(255,255,190,.2)' : 'rgba(20,80,60,.13)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); }
    for (let i = 0; i < 620; i++) { const x = R() * COLS, y = R() * ROWS; g.strokeStyle = i % 3 ? L.lip : L.deep; g.globalAlpha = i % 3 ? 0.6 : 0.28; g.lineWidth = 0.022; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 0.02, y - 0.08); g.moveTo(x + 0.04, y); g.lineTo(x + 0.05, y - 0.1); g.moveTo(x + 0.08, y); g.lineTo(x + 0.11, y - 0.06); g.stroke(); } g.globalAlpha = 1;
    /* the road is cut into the grass: bright lip, earth wall on the far side, shade, then sand */
    trace(g, 1.02, L.deep, 0.02); trace(g, 0.97, L.lip, -0.012);
    const [rc, q2] = mk(); q2.lineCap = q2.lineJoin = 'round'; trace(q2, 0.86, L.wall); q2.globalCompositeOperation = 'source-atop'; trace(q2, 0.86, 'rgba(50,25,10,.35)', 0.07); trace(q2, 0.84, L.road, 0.13); q2.globalAlpha = 0.2; trace(q2, 0.5, '#fff3d0', 0.1); q2.globalAlpha = 1; trace(q2, 0.36, L.road, 0.08);
    for (let d = 0; d < b.len; d += 0.09) { const q = b.pos(d), x = q.x + (R() - 0.5) * 0.7, y = q.y + 0.08 + (R() - 0.5) * 0.66; q2.fillStyle = i2(R(), L); q2.beginPath(); q2.ellipse(x, y, 0.02 + R() * 0.045, 0.015 + R() * 0.025, R() * 3, 0, 7); q2.fill(); }
    g.drawImage(rc, 0, 0, COLS, ROWS);
    for (let d = 0; d < b.len; d += 0.11) { const q = b.pos(d), a = R() * 6.28, x = q.x + Math.cos(a) * 0.45, y = q.y + Math.sin(a) * 0.45, m = off(x, y); if (m < 0.41 || m > 0.5) continue; g.strokeStyle = L.lip; g.lineWidth = 0.035; g.beginPath(); g.moveTo(x - 0.04, y); g.lineTo(x - 0.05, y + 0.07); g.moveTo(x + 0.02, y); g.lineTo(x + 0.03, y + 0.09); g.stroke(); }
    // ponds: a sandy bank, then deep water
    const ponds = MAPS[b.mapId].ponds, inPond = (x, y, q) => ponds.some(([a, c, w, h]) => ((x - a) / (w + q)) ** 2 + ((y - c) / (h + q)) ** 2 < 1);
    for (const [x, y, w, h] of ponds) { const el = (q, c, dy = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y + dy, w + q, h + q, 0, 0, 7); g.fill(); }; el(0.07, L.deep, 0.02); el(0.045, L.lip, -0.01); el(0, L.wall); }
    { const f = g.createRadialGradient(COLS / 2, ROWS / 2, 2.4, COLS / 2, ROWS / 2, 6.6); f.addColorStop(0, 'rgba(255,240,170,.08)'); f.addColorStop(0.55, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(10,50,60,.28)'); g.fillStyle = f; g.fillRect(0, 0, COLS, ROWS); }
    // arrows on the road show which way balloons go
    for (let d = 2.5; d < b.len - 1; d += 3) { const q = b.pos(d), n = b.pos(d + 0.1), a = Math.atan2(n.y - q.y, n.x - q.x); g.save(); g.translate(q.x, q.y + 0.05); g.rotate(a); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.11; g.beginPath(); g.moveTo(-0.09, -0.17); g.lineTo(0.09, 0); g.lineTo(-0.09, 0.17); g.stroke(); g.restore(); }
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const top = new T.Mesh(new T.PlaneGeometry(COLS, ROWS).rotateX(-H), new T.MeshLambertMaterial({ map: tx })); top.receiveShadow = true; top.own = 1; M.add(top);
    // moat: painted ripples that drift
    const wc = document.createElement('canvas'); wc.width = wc.height = 256; const wg = wc.getContext('2d'); wg.fillStyle = L.water; wg.fillRect(0, 0, 256, 256); wg.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = R() * 256, y = R() * 256, w = 14 + R() * 26; wg.strokeStyle = L.foam; wg.globalAlpha = 0.25 + R() * 0.4; wg.lineWidth = 2 + R() * 3; for (const [e, f] of [[0, 0], [256, 0], [-256, 0]]) { wg.beginPath(); wg.moveTo(x + e, y + f); wg.quadraticCurveTo(x + w / 2 + e, y - 7 + f, x + w + e, y + f); wg.stroke(); } }
    const wt = this.water = new T.CanvasTexture(wc); wt.colorSpace = T.SRGBColorSpace; wt.wrapS = wt.wrapT = 1000; wt.repeat.set(5, 7);
    const clip = duo ? COLS / 2 + GAP / 2 : COLS / 2 + 2, seaW = clip + COLS / 2 + 2;
    const sea = new T.Mesh(new T.PlaneGeometry(seaW, ROWS + 4).rotateX(-H), new T.MeshLambertMaterial({ map: wt })); sea.position.set(clip - seaW / 2, -0.34, 0); sea.receiveShadow = true; sea.own = 1; M.add(sea);
    this.glow = new T.Group(); this.glow.visible = false; for (const [x, y, w, h] of ponds) { const q = new T.CircleGeometry(1, 40), u = q.attributes.uv, p = q.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) * w / 12, p.getY(i) * h / 16); const o = new T.Mesh(q.rotateX(-H), new T.MeshLambertMaterial({ map: wt, emissive: 0x0a2a44 })); o.scale.set(w - 0.03, 1, h - 0.03); o.position.set(gx(x), 0.012, gz(y) + 0.03); o.receiveShadow = true; o.own = 1; M.add(o);
      const r = new T.Mesh(new T.RingGeometry(0.93, 1.06, 48).rotateX(-H), new T.MeshBasicMaterial({ color: 0xffe14a, toneMapped: false })); r.scale.set(w, 1, h); r.position.set(gx(x), 0.03, gz(y)); r.own = 1; this.glow.add(r); } M.add(this.glow);
    const props = [], put = (f, x, z, s = 1, a = 0) => props.push(...f.map(([q, c, p = [0, 0, 0], r = [0, 0, 0], k = 1]) => { const e = new T.Object3D(); e.position.set(...p); e.rotation.set(...r); typeof k === 'number' ? e.scale.setScalar(k) : e.scale.set(...k); const h = new T.Object3D(); h.position.set(x, 0, z); h.rotation.y = a; h.scale.setScalar(s); h.add(e); h.updateMatrixWorld(true); const gg = (q.index ? q.toNonIndexed() : q.clone()).applyMatrix4(e.matrixWorld); return [gg, c]; }));
    const ex = gx(b.line[0][0]), hw = COLS / 2, hh = ROWS / 2, BX = hw + 0.75, BZ = hh + 0.85;
    // the arena is an island on a rocky cliff, with a shore and forest all around
    const land = [[box(COLS + 0.3, 0.8, ROWS + 0.3, 0.05), L.cliff, [0, -0.415, 0]], [box(COLS + 0.78, 0.03, ROWS + 0.78, 0.01), new T.Color(L.foam).getHex(), [0, -0.33, 0]]]; const ww = duo ? 22 + clip : 44, wx = duo ? (clip - 22) / 2 : 0; for (const e of [-1, 1]) { if (e < 0 || !duo) land.push([box(20, 1, 44, 0.12), L.out, [e * (BX + 10), -0.56, 0]], [box(20, 0.7, 40, 0.1), L.cliff2, [e * (BX + 9.95), -0.52, 0]]); land.push([box(ww, 1, 20, 0.01), L.out, [wx, -0.56, e * (BZ + 10)]], [box(ww, 0.7, 20, 0.01), L.cliff2, [wx, -0.52, e * (BZ + 9.95)]]); }
    const lm = mesh(bake(land, 0.8, 0.01), flatM, false); lm.receiveShadow = true; lm.own = 1; M.add(lm);
    const rim = (x, z, a, w) => props.push([box(w, 0.17, 0.17, 0.045).applyMatrix4(new T.Object3D().matrix), R() < 0.5 ? 0xc9cfde : 0xaeb6ca, [x, 0.02 + R() * 0.025, z], [0, a + (R() - 0.5) * 0.08, 0]]);
    for (let x = -hw + 0.2; x < hw; x += 0.4) for (const e of [-1, 1]) if (e > 0 || Math.abs(x - ex) > 0.75) rim(x, e * (hh + 0.09), 0, 0.37); for (let z = -hh + 0.2; z < hh; z += 0.4) for (const e of [-1, 1]) rim(e * (hw + 0.09), z, H, 0.37);
    for (const x of [-1, 1]) for (const z of [-1, 1]) if (z > 0 || Math.abs(x * hw - ex) > 1) put(lamp, x * (hw + 0.1), z * (hh + 0.1));
    for (let i = 0; i < 70; i++) { const s = R() < 0.5, e = R() < 0.5 ? -1 : 1, x = s ? e * (hw + 0.2 + R() * 0.12) : (R() - 0.5) * COLS, z = s ? (R() - 0.5) * ROWS : e * (hh + 0.2 + R() * 0.12); props.push([new T.DodecahedronGeometry(0.1 + R() * 0.1), R() < 0.5 ? L.cliff : L.cliff2, [x, -0.34 + R() * 0.1, z], [R() * 3, R() * 3, 0]]); }
    for (const [x, y, w, h] of ponds) { const n = Math.round((w + h) * 9); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * 0.1; props.push([new T.DodecahedronGeometry(0.075 + R() * 0.04), [0xc9cfde, 0xaeb6ca, 0xe2e6f0][i % 3], [gx(x) + Math.cos(a) * (w + 0.03), 0.02, gz(y) + Math.sin(a) * (h + 0.03)], [R() * 3, R() * 3, 0], [1.25, 0.8, 1]]); } for (const [a, s] of [[2.5, 0.13], [2.9, 0.1], [5.8, 0.12]]) props.push([cyl(s, s, 0.02, 10), 0x3fae4a, [gx(x) + Math.cos(a) * w * 0.82, 0.03, gz(y) + Math.sin(a) * h * 0.82]], [ball(0.045, 6), 0xffb3d4, [gx(x) + Math.cos(a) * w * 0.82, 0.06, gz(y) + Math.sin(a) * h * 0.82], [0, 0, 0], [1, 0.7, 1]]); }
    // flowers, tufts and pebbles where squares meet, stones along the road
    for (let c = 0; c <= COLS; c++) for (let r = 0; r <= ROWS; r++) { const x = c + (R() - 0.5) * 0.12, y = r + (R() - 0.5) * 0.12; if (off(x, y) < 0.56 || inPond(x, y, 0.16) || x < 0.1 || y < 0.1 || x > COLS - 0.1 || y > ROWS - 0.1) continue; const k = R(), px = x - hw, pz = y - hh; if (k < 0.55) for (let i = 0; i < 3; i++) { const fx = px + (R() - 0.5) * 0.24, fz = pz + (R() - 0.5) * 0.24, c2 = L.bud[Math.floor(R() * 3)]; props.push([cone(0.05, 0.13, 4), L.bush, [fx, 0.05, fz]], [ball(0.048, 6), c2, [fx, 0.13, fz], [0, 0, 0], [1, 0.6, 1]], [ball(0.02, 5), 0xffd84a, [fx, 0.165, fz]]); } else if (k < 0.8) for (let i = 0; i < 4; i++) props.push([cone(0.035, 0.2, 4), L.bush, [px + (i - 1.5) * 0.05, 0.08, pz + (R() - 0.5) * 0.06], [0, 0, (1.5 - i) * 0.25]]); else props.push([new T.DodecahedronGeometry(0.075), STONE, [px, 0.03, pz], [R(), R(), 0]], [new T.DodecahedronGeometry(0.05), 0xd6dbe8, [px + 0.1, 0.02, pz + 0.03], [R(), R(), 0]]); }
    for (let d = 0.2; d < b.len - 0.6; d += 0.3) { const q = b.pos(d), n = b.pos(d + 0.05), l = Math.hypot(n.x - q.x, n.y - q.y) || 1; for (const e of [-1, 1]) { if (R() < 0.45) continue; const x = q.x - (n.y - q.y) / l * 0.465 * e, y = q.y + (n.x - q.x) / l * 0.465 * e; if (off(x, y) < 0.44 || y < 0) continue; props.push([new T.DodecahedronGeometry(0.055 + R() * 0.035), [0xc9cfde, 0xaeb6ca, 0xe2e6f0][Math.floor(R() * 3)], [x - hw, 0.02, y - hh], [R() * 3, R() * 3, 0], [1.2, 0.8, 1]]); } }
    for (let i = 0; i < 350; i++) { const x = (R() - 0.5) * (i % 2 ? 12 : 24), z = (R() - 0.5) * (i % 2 ? 16 : 24); if (Math.abs(x) < BX + 0.3 && Math.abs(z) < BZ + 0.3 || z > BZ + 6.5 || duo && x > hw - 0.3) continue; if (Math.abs(x - ex) < 1 && z < 0 && z > -hh - 3) continue; const k = R(), s0 = props.length; put(k < 0.36 ? tree(0.85 + R() * 0.55, ...L.tree) : k < 0.62 ? oak(0.8 + R() * 0.5, ...L.oak) : k < 0.8 ? bush(L.bush) : k < 0.85 ? shroom : k < 0.93 ? ruin : rock, x, z, 0.9 + R() * 0.3, R() * 6); }
    // wooden bridge from the forest to the gate
    props.push([box(1.3, 0.5, 0.5, 0.05), L.cliff, [ex, -0.27, -hh - 0.3]]); for (let i = 0; i < 6; i++) props.push([box(1.05, 0.08, 0.15, 0.02), i % 2 ? WOOD : 0xb9784a, [ex, -0.03, -hh - 0.55 - i * 0.165]]);
    // stone gate where balloons come in
    put([[box(0.95, 0.95, 0.1), 0x241a3a, [0, 0.5, -0.1]], ...[-0.6, 0.6].flatMap(x => [[cyl(0.13, 0.15, 1.05, 12), MAR, [x, 0.6, 0]], [box(0.38, 0.14, 0.42, 0.03), MAR2, [x, 0.07, 0]], [box(0.36, 0.1, 0.4, 0.03), GOLD, [x, 1.16, 0]], [cyl(0.13, 0.07, 0.12, 10), GOLD, [x, 1.5, 0]], [cone(0.1, 0.28, 6), 0xff8a1f, [x, 1.68, 0]], [cone(0.055, 0.18, 6), 0xffe14a, [x, 1.67, 0.05]]]), [box(1.62, 0.2, 0.44, 0.03), MAR, [0, 1.31, 0]], [box(1.66, 0.05, 0.48, 0.01), GOLD, [0, 1.42, 0]], [cyl(0.15, 0.15, 0.06, 16), GOLD, [0, 1.31, 0.23], [H, 0, 0]], [ball(0.08, 8), 0xff3d6e, [0, 1.31, 0.26]]], ex, -ROWS / 2 - 0.28);
    const pm = mesh(bake(props)); pm.receiveShadow = true; pm.own = 1; M.add(pm);
    const [cx, cy] = b.end; const k = this.keep = mesh(G('keep' + (this === this.W.right ? 1 : 0), () => KEEP(this === this.W.right ? 0xe2403d : 0x2f7dff))); k.receiveShadow = true; k.position.set(gx(cx), 0, gz(cy)); M.add(k); const fl = this.flag = mesh(G('flag', flagG), mat, false); fl.position.y = 2.3; k.add(fl); this.scene.add(M);
  }
  setGhost(g) {
    const k = g && g.k; if (this.gk !== k) { if (this.ghost) this.scene.remove(this.ghost); this.ghost = null; if (k) { this.ghost = towerModel(k, 0); this.ghost.scale.setScalar(1.12); this.scene.add(this.ghost); } this.gk = k; } this.gh = g; if (this.glow) this.glow.visible = !!(k && TOWERS[k].extra.water);
    if (g) { this.ghost.position.set(X(g.c), 0.12, Z(g.r)); this.spot.position.set(X(g.c), 0.03, Z(g.r)); this.spot.material.color.set(g.ok ? 0x35e05a : 0xff3b3b); }
  }
  spray(x, y, z, col, n, v = 2.4, s = 1) { for (let i = 0; i < n; i++) { if (this.bits.length >= this.BITS) this.bits.shift(); const a = Math.random() * 6.28, u = Math.random(); this.bits.push({ x, y, z, vx: Math.cos(a) * v * u, vy: 1.4 + Math.random() * v, vz: Math.sin(a) * v * u, t: 0, life: 0.35 + Math.random() * 0.3, col, s: s * (0.6 + Math.random() * 0.8) }); } }
  puff(x, y, z, col, n, s = 0.4, v = 0.7) { for (let i = 0; i < n; i++) { if (this.puffs.length >= this.PUFF) this.puffs.shift(); const a = Math.random() * 6.28; this.puffs.push({ x, y, z, vx: Math.cos(a) * v * Math.random(), vy: 0.3 + Math.random() * 0.5, vz: Math.sin(a) * v * Math.random(), t: 0, life: 0.35 + Math.random() * 0.25, col, s: s * (0.6 + Math.random() * 0.6) }); } }
  star(x, y, z, col, s, life = 0.16) { if (this.stars.length >= this.STAR) this.stars.shift(); this.stars.push({ x, y, z, col, s, t: 0, life, r: Math.random() * 3 }); }
  bolt(a, b, col, th, life, jag = 0) {
    const p = [], N = jag ? 6 : 1; let q = a; for (let i = 1; i <= N; i++) { const u = i / N, e = i < N ? jag : 0, n = a.map((v, j) => v + (b[j] - v) * u + (Math.random() - 0.5) * e * (j === 1 ? 1 : 2)), v = new T.Vector3(n[0] - q[0], n[1] - q[1], n[2] - q[2]), o = new T.Object3D(); o.position.set((q[0] + n[0]) / 2, (q[1] + n[1]) / 2, (q[2] + n[2]) / 2); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize()); o.scale.set(1, v.length(), 1); o.updateMatrix(); p.push(new T.CylinderGeometry(th, th, 1, 6).applyMatrix4(o.matrix)); q = n; }
    const M = this.boltM || (this.boltM = {}), o = new T.Mesh(T.mergeGeometries(p), M[col] || (M[col] = new T.MeshBasicMaterial({ color: col }))); this.scene.add(o); this.shots.push({ o, t: 0, life, zap: 1 });
  }
  // throw something from a to b: end says what happens when it lands
  fly(id, parts, a, b, life, o = {}) { const q = mesh(G('shot' + id, parts), o.gloss ? gloss : mat, false); q.rotation.y = -Math.atan2(b[2] - a[2], b[0] - a[0]); this.scene.add(q); this.shots.push({ o: q, a, b, t: 0, life, arc: o.arc || 0, k: o.end || '', spin: o.spin }); }
  halo(x, y, z, R, n, col, s, v = 5) { for (let i = 0; i < n; i++) { const q = i / n * 6.283; if (this.bits.length >= this.BITS) this.bits.shift(); this.bits.push({ x, y, z, vx: Math.cos(q) * R * v, vy: 0.9, vz: Math.sin(q) * R * v, t: 0, life: 1 / v, col: Array.isArray(col) ? col[i % col.length] : col, s }); } }
  shoot(f) {
    const px = gx(f.x), pz = gz(f.y), l = Math.hypot((f.tx ?? f.x) - f.x, (f.ty ?? f.y) - f.y) || 1, ux = ((f.tx ?? f.x) - f.x) / l, uz = ((f.ty ?? f.y) - f.y) / l, e = [gx(f.tx ?? f.x), 0.7, gz(f.ty ?? f.y)], a = [px + ux * 0.3, 0.75, pz + uz * 0.3], k = f.k;
    // very fast weapons only draw some of their shots
    if (FAST[k]) { const id = k + f.x + '_' + f.y, now = performance.now(), L = this.lastShot || (this.lastShot = {}); if (now - (L[id] || 0) < FAST[k]) return; L[id] = now; }
    switch (k) {
      case 'dart': case 'arrow': return this.fly('spear', () => [[cyl(0.022, 0.022, 0.5, 6), WOOD, [0, 0, 0], [0, 0, H]], [cone(0.06, 0.18, 4), 0xe8eefc, [0.32, 0, 0], [0, 0, -H]]], a, e, 0.12, { arc: 0.12 });
      case 'bolt': this.star(...a, 0xffffff, 0.6, 0.12); return this.fly('gspear', () => [[cyl(0.045, 0.045, 1.1, 8), WOOD2, [0, 0, 0], [0, 0, H]], [cone(0.13, 0.4, 4), GOLD, [0.7, 0, 0], [0, 0, -H]], [ball(0.08, 8), 0xff4d5e, [0.45, 0, 0]]], a, e, 0.26);
      case 'nails': this.halo(px, 0.6, pz, f.R, 12, [0x8dff4a, 0xf4f7ff], 1.4); return this.halo(px, 0.9, pz, f.R * 0.7, 6, 0x35b58f, 1.6);
      case 'firering': this.halo(px, 0.5, pz, f.R, 18, [0xff5a1a, 0xffc42e, 0xff8a1f], 2.2, 4); return this.star(px, 0.5, pz, 0xff9a2e, f.R * 1.5, 0.16);
      case 'saw': for (let i = 0; i < 5; i++) { const q = i * 1.257 + Math.random(); this.fly('saw', SAWP, [px, 0.6, pz], [px + Math.cos(q) * f.R, 0.6, pz + Math.sin(q) * f.R], 0.22, { spin: 1 }); } return;
      case 'sawspin': for (const s of [0, Math.PI]) for (const u of [0.45, 0.95]) this.fly('saw', SAWP, [px + Math.cos(f.a + s) * f.R * u, 0.6, pz + Math.sin(f.a + s) * f.R * u], [px + Math.cos(f.a + s + 0.9) * f.R * u, 0.6, pz + Math.sin(f.a + s + 0.9) * f.R * u], 0.13, { spin: 1 }); return;
      case 'snipe': this.bolt([px, 1.05, pz], e, 0xfff6c8, 0.016, 0.1); this.fly('garrow', () => [[cyl(0.022, 0.022, 0.6, 6), GOLD, [0, 0, 0], [0, 0, H]], [cone(0.075, 0.2, 4), 0xffe27a, [0.38, 0, 0], [0, 0, -H]], [box(0.14, 0.14, 0.015), 0xffffff, [-0.26, 0, 0]], [box(0.14, 0.015, 0.14), 0xffffff, [-0.26, 0, 0]]], [px, 1.05, pz], e, 0.09); return this.spray(...e, 0xffe27a, 8, 2.4);
      case 'bomb': this.puff(...a, 0xe8e4e0, 2, 0.24, 0.6); return this.fly('rock', () => [[new T.DodecahedronGeometry(0.17), 0x6d7388], [new T.DodecahedronGeometry(0.1), 0x8d94ab, [0.09, 0.06, 0.05]]], a, e, 0.2, { arc: 0.7, end: 'boom', spin: 1 });
      case 'rocket': case 'missile': { const big = k === 'missile'; if (big) { this.quake(0.3); return this.fly('mount', () => [[new T.DodecahedronGeometry(0.62), 0x6d7388], [new T.DodecahedronGeometry(0.42), 0x8d94ab, [0.3, 0.28, 0.1]], [cone(0.34, 0.5, 7), 0xffffff, [0, 0.6, 0]], [ball(0.3, 8), 0x5cc45a, [-0.35, 0.2, 0.25]]], [px, 1.2, pz], e, 0.55, { arc: 3, end: 'huge' }); } return this.fly('farrow', () => [[cyl(0.03, 0.03, 0.42, 6), GOLD, [0, 0, 0], [0, 0, H]], [ball(0.09, 8), 0xffe14a, [0.24, 0, 0], [0, 0, 0], [1.4, 1, 1]], [cone(0.11, 0.36, 7), 0xff7a1a, [0.02, 0, 0], [0, 0, H]]], a, e, 0.2, { arc: 0.4, end: 'boom', gloss: 1 }); }
      case 'blast': return this.land('boom', e);
      case 'frags': return this.halo(px, 0.7, pz, 1.1, 8, 0x3b4157, 1.5, 6);
      case 'bomblets': for (let i = 0; i < 5; i++) { const q = i * 1.257, b = [px + Math.cos(q) * 0.75, 0.6, pz + Math.sin(q) * 0.75]; this.star(...b, 0xffa53a, 0.7, 0.16); } return this.halo(px, 0.7, pz, 1.2, 10, [0xff7a1a, 0x3b4157], 1.5, 6);
      case 'ice': this.star(px, 0.5, pz, 0x9fe4ff, f.R * 1.7, 0.24); return this.halo(px, 0.6, pz, f.R, 14, 0xbfeeff, 1.8);
      case 'wind': return this.halo(px, 0.5, pz, f.R, 12, 0xeafaff, 1, 2);
      case 'goo': return this.fly('goo', () => [[ball(0.13, 10), 0x7dff3a]], a, e, 0.18, { arc: 0.5, end: 'goo', gloss: 1 });
      case 'glaive': case 'hotglaive': this.chain(f, k === 'glaive' ? 0xbfe0ff : 0xffb02e, 0.02); return this.fly(k, () => [[cyl(0.2, 0.2, 0.05, 16), k === 'glaive' ? 0x2f6fd0 : 0xff7a1a], [ring(0.2, 0.035, 18), GOLD, [0, 0, 0], [H, 0, 0]], [ball(0.07, 8), GOLD, [0, 0.03, 0]], ...[0, 1, 2, 3].map(i => [cone(0.035, 0.12, 4), 0xe8eefc, [Math.cos(i * H) * 0.25, 0, Math.sin(i * H) * 0.25], [Math.sin(i * H) * H, 0, -Math.cos(i * H) * H]])], a, e, 0.18, { spin: 1 });
      case 'star': return this.fly('soul', () => [[ball(0.09, 8), 0x9ff4ff], [cone(0.085, 0.32, 7), 0x2f8bff, [-0.16, 0, 0], [0, 0, H]]], a, e, 0.12, { gloss: 1 });
      case 'smoke': return this.fly('smokeb', () => [[ball(0.14, 10), 0x5a2a9c], [ball(0.05, 6), 0x4de3ff, [0.1, 0.03, 0.05]], [ball(0.05, 6), 0x4de3ff, [0.1, 0.03, -0.05]]], a, e, 0.2, { arc: 0.6, end: 'smoke' });
      case 'magic': this.star(px + 0.16, 1.3, pz + 0.26, 0x9fc0ff, 0.45, 0.12); return this.fly('magic', () => [[new T.OctahedronGeometry(0.12), 0x4de3ff], [ball(0.06, 8), 0xffffff, [-0.14, 0, 0]], [ball(0.04, 6), 0x9ff4ff, [-0.24, 0, 0]]], [a[0], 1.1, a[2]], e, 0.17, { gloss: 1, end: 'spark' });
      case 'fireball': return this.fly('fireb', () => [[ball(0.17, 10), 0xff5a1a], [ball(0.12, 8), 0xffc42e, [0.07, 0.03, 0]], [cone(0.12, 0.32, 8), 0xff8a1f, [-0.22, 0, 0], [0, 0, H]]], [a[0], 1.1, a[2]], e, 0.22, { arc: 0.25, end: 'fire', gloss: 1 });
      case 'lightning': case 'zap': case 'skybolt': { const c = k === 'lightning' ? 0xbfe0ff : 0xe6b3ff, top = k === 'skybolt' ? [e[0] + 0.5, 6, e[2] - 1] : [px, k === 'zap' ? 1.1 : 1.3, pz]; this.bolt(top, e, c, k === 'skybolt' ? 0.07 : 0.045, 0.17, k === 'skybolt' ? 0.4 : 0.18); this.bolt(top, e, 0xffffff, 0.02, 0.17, 0.12); this.star(...top, c, 0.7, 0.14); this.star(...e, c, k === 'skybolt' ? 1.8 : 0.9, 0.16); this.spray(...e, c, k === 'skybolt' ? 12 : 6, 2.2); return this.chain(f, c, 0.034, 0.12); }
      case 'sparks': for (let i = 0; i < 4; i++) { const q = Math.random() * 6.28; this.bolt([px, 1, pz], [px + Math.cos(q) * f.R, 0.4, pz + Math.sin(q) * f.R], 0xe6b3ff, 0.02, 0.14, 0.2); } return;
      case 'flame': { const y = f.high ? 1.7 : 0.95; for (let i = 0; i < 5; i++) { if (this.puffs.length >= this.PUFF) this.puffs.shift(); const v = 5.5 + Math.random() * 2, q = (Math.random() - 0.5) * 0.35; this.puffs.push({ x: px + ux * 0.25, y, z: pz + uz * 0.25, vx: (ux + q * uz) * v, vy: (0.55 - y) * 3, vz: (uz - q * ux) * v, t: 0, life: 0.16 + l * 0.09, col: [0xff4a12, 0xff8a1f, 0xffd23f][i % 3], s: 0.26 + Math.random() * 0.2 }); } return; }
      case 'beam': case 'beam2': case 'beam3': { const c = { beam: 0xffa21a, beam2: 0xffc42e, beam3: 0xffe14a }[k], th = { beam: 0.045, beam2: 0.075, beam3: 0.15 }[k], p = [px + ux * 0.35, 0.76, pz + uz * 0.35]; this.bolt(p, e, c, th, 0.13); return this.bolt(p, e, 0xffffff, th * 0.4, 0.13); }
      case 'shell': this.puff(px, 1.2, pz, 0xe8e4e0, 3, 0.3, 0.6); return this.fly('world', () => [[ball(0.26, 14), 0x3f9fe0], ...[[0.14, 0.16, 0.08], [-0.16, 0.05, 0.14], [0.02, -0.1, -0.2], [-0.05, 0.2, -0.1]].map(p => [ball(0.12, 7), 0x5cc45a, p])], [px, 1.6, pz], e, 0.42, { arc: 2.4, end: 'boom', spin: 1 });
      case 'air': case 'airbomb': { const q = this.towers.get(f.id), p = q ? [px + q.head.position.x * 1.12, 2, pz + q.head.position.z * 1.12] : [px, 2, pz]; return k === 'air' ? this.fly('feather', () => [[ball(1, 8), 0xffffff, [0, 0, 0], [0, 0, 0], [0.19, 0.025, 0.055]], [cone(0.03, 0.12, 4), GOLD, [0.2, 0, 0], [0, 0, -H]]], p, e, 0.2) : this.fly('starb', () => [[new T.OctahedronGeometry(0.2), 0xffe14a], [new T.OctahedronGeometry(0.2), GOLD, [0, 0, 0], [0.7, 0.7, 0]]], p, e, 0.3, { end: 'boom', spin: 1 }); }
      case 'gust': { const q = Math.atan2(uz, ux); for (let i = 0; i < 16; i++) { if (this.bits.length >= this.BITS) this.bits.shift(); const r = q + (Math.random() - 0.5) * 1.5, v = 4 + Math.random() * 3; this.bits.push({ x: px, y: 0.6, z: pz, vx: Math.cos(r) * v, vy: 1 + Math.random(), vz: Math.sin(r) * v, t: 0, life: 0.35, col: 0xd8f1ff, s: 1.6 }); } return; }
      case 'sand': return this.halo(px, 0.4, pz, f.R, 14, [0xe8c27a, 0xc9954a], 1.4, 4);
      case 'fist': case 'laser': case 'blaze': case 'sun': { const c = { fist: 0xffe14a, laser: 0xffd23f, blaze: 0x7fd4ff, sun: 0xfff0a0 }[k], th = { fist: 0.022, laser: 0.03, blaze: 0.04, sun: 0.055 }[k]; this.side = -(this.side || 1); const p = [px + ux * 0.4 - uz * 0.42 * this.side, 1.35, pz + uz * 0.4 + ux * 0.42 * this.side]; this.bolt(p, e, c, th, 0.1, 0.16); this.bolt(p, e, 0xffffff, th * 0.45, 0.1, 0.05); return this.star(...e, c, k === 'sun' ? 1.1 : 0.7, 0.1); }
      case 'mines': return this.fly('silk', () => [[ball(0.1, 8), 0xffffff], [ring(0.12, 0.02, 10), 0xff5fa8, [0, 0, 0], [H, 0, 0]]], [px, 0.9, pz], [e[0], 0.05, e[2]], 0.25, { arc: 0.6 });
      case 'wave': for (let i = 0; i < 9; i++) { if (this.puffs.length >= this.PUFF) this.puffs.shift(); const q = (i - 4) * 0.075; this.puffs.push({ x: px + ux * 0.3 - uz * q, y: 0.45, z: pz + uz * 0.3 + ux * q, vx: ux * 7, vy: 0.4, vz: uz * 7, t: 0, life: 0.42, col: [0xffffff, 0x4cc3ff, 0x2aa8e8][i % 3], s: 0.34 }); } return;
      case 'pool': this.halo(px, 0.3, pz, f.R, 14, [0x4cc3ff, 0xffffff], 1.5, 3); return;
      case 'kraken': return this.kraken(e);
      case 'twist': return this.puff(px, 1, pz, 0xffffff, 5, 0.3, 1);
      case 'power': return this.special(f, px, pz);
    }
  }
  chain(f, c, th, jag = 0) { let p = [gx(f.tx), 0.7, gz(f.ty)]; for (const [x, y] of f.also || []) { const q = [gx(x), 0.7, gz(y)]; this.bolt(p, q, c, th, 0.16, jag); p = q; } }
  quake(v) { this.W.quake = Math.max(this.W.quake, v); }
  // eight arms come up, close around the blimp and pull it under
  kraken(e) { const S = this.scene, g = new T.Group(); this.quake(0.6); this.spray(...e, 0x4cc3ff, 40, 4.5, 2); this.puff(...e, 0xffffff, 18, 0.8, 2.6); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, q = new T.Group(), m = mesh(G('arm', () => Array.from({ length: 22 }, (_, n) => { const u = n / 21, x = 1.05 - Math.sin(u * 2.6) * 0.7, r = 0.3 - u * 0.22; return [[ball(r, 9), 0x8a3fb8, [x, u * 2.1, 0]], ...(n % 2 ? [[ball(r * 0.4, 6), 0xffc2e8, [x - r * 0.85, u * 2.1, 0]]] : [])]; }).flat()), gloss, false); m.rotation.y = a; q.add(m); g.add(q); } g.position.set(e[0], -2, e[2]); S.add(g); this.shots.push({ o: g, zap: 2, t: 0, life: 1.5 }); }
  // the big moment when a super power goes off
  special(f, px, pz) {
    const b = this.b, along = (n, fn) => { for (let i = 0; i < n; i++) { const p = b.pos(b.len * (i + 0.5) / n); fn(gx(p.x), gz(p.y), i); } }; this.star(px, 1, pz, 0xffe27a, 3, 0.35); this.halo(px, 0.6, pz, 2, 18, [GOLD, 0xffffff], 1.8, 3);
    if (f.id === 'nuke' || f.id === 'doom') { this.quake(0.7); if (f.id === 'doom') { this.star(px, 0.8, pz, 0xffffff, 8, 0.4); this.puff(px, 0.6, pz, 0xffd9a0, 24, 1, 4); this.halo(px, 0.5, pz, 3, 40, [0xff5a1a, 0xffe27a], 2.4, 3); } else along(9, (x, z) => { this.star(x, 0.8, z, 0xffc04a, 3.4, 0.4); this.puff(x, 0.6, z, 0xffd9a0, 8, 0.9, 2.4); }); }
    else if (f.id === 'iceage') along(12, (x, z) => { this.star(x, 0.6, z, 0x9fe4ff, 2, 0.4); this.spray(x, 0.6, z, 0xd6f4ff, 6, 2, 1.3); });
    else if (f.id === 'flood') along(12, (x, z) => { this.puff(x, 0.5, z, 0x8dff4a, 5, 0.5, 1.4); this.spray(x, 0.6, z, 0x8dff4a, 5, 2, 1.2); });
    else if (f.id === 'smoke') { const p = b.pos(1); this.puff(gx(p.x), 0.6, gz(p.y), 0x7a5fc0, 26, 1, 2.4); }
    else if (f.id === 'gale') along(12, (x, z) => this.puff(x, 0.6, z, 0xffffff, 5, 0.5, 3));
    else if (f.id === 'gold') { this.fly('deer', () => [[ball(0.26, 12), GOLD, [0, 0.55, 0], [0, 0, 0], [1.5, 0.9, 0.8]], [cyl(0.09, 0.12, 0.36, 8), GOLD, [0.36, 0.82, 0], [0, 0, -0.4]], [ball(0.13, 10), 0xffe27a, [0.48, 1.03, 0], [0, 0, 0], [1.4, 0.9, 0.9]], ...[-1, 1].flatMap(z => [[cyl(0.02, 0.03, 0.42, 5), 0xffe27a, [0.4, 1.28, z * 0.12], [z * 0.5, 0, 0]], [cyl(0.016, 0.02, 0.22, 5), 0xffe27a, [0.48, 1.3, z * 0.16], [z * 0.3, 0, -0.9]], [cyl(0.04, 0.035, 0.42, 6), GOLD, [0.22, 0.2, z * 0.12]], [cyl(0.04, 0.035, 0.42, 6), GOLD, [-0.24, 0.2, z * 0.12]]])], [px + 0.7, 5, pz], [px + 0.7, 0.05, pz], 0.8, { end: 'gold' }); }
    else if (f.id === 'touch') along(14, (x, z) => { this.spray(x, 0.8, z, [GOLD, 0xffe27a][Math.random() < 0.5 ? 0 : 1], 6, 2.6, 1.4); this.star(x, 0.7, z, 0xffe14a, 1.6, 0.4); });
    else if (f.id === 'tide') { this.quake(0.4); along(16, (x, z) => { this.puff(x, 0.5, z, 0x4cc3ff, 5, 0.7, 2.6); this.puff(x, 0.8, z, 0xffffff, 2, 0.5, 2); this.spray(x, 0.6, z, 0x9fe4ff, 4, 3, 1.4); }); }
    else if (f.id === 'rain') along(14, (x, z) => this.spray(x, 1.6, z, 0xe8eefc, 4, 1, 1.4));
  }
  land(k, b) {
    if (k === 'boom') { this.spray(...b, 0xff9a2e, 9, 2.6, 1.3); this.star(...b, 0xffc04a, 1.5, 0.18); this.puff(...b, 0xe9e4de, 5, 0.38, 1.4); this.quake(0.05); }
    else if (k === 'huge') { this.spray(...b, 0xff9a2e, 40, 4, 2); this.star(...b, 0xffffff, 5, 0.35); this.puff(...b, 0xffd9a0, 20, 0.9, 3); this.quake(0.6); }
    else if (k === 'fire') { this.spray(...b, 0xff7a1a, 10, 2.4, 1.4); this.star(...b, 0xffa53a, 1.7, 0.2); this.puff(...b, 0xff8a3a, 6, 0.42, 1.3); }
    else if (k === 'smoke') { this.star(...b, 0xffffff, 1.6, 0.16); this.puff(...b, 0x9a7fe0, 9, 0.55, 1.6); }
    else if (k === 'goo') { this.spray(...b, 0x8dff4a, 10, 2.2, 1.2); this.puff(...b, 0xa6f56a, 5, 0.45, 1); }
    else if (k === 'spark') this.spray(...b, 0x9ff4ff, 5, 1.8);
    else if (k === 'gold') { this.spray(...b, GOLD, 40, 4, 1.6); this.star(...b, 0xffe27a, 2.4, 0.3); }
  }
  draw(dt, ui = {}) {
    const b = this.b, S = this.scene, t = b.t, now = performance.now() / 1000, o = this.o;
    /* towers */
    const live = new Set(); let nk = 0; const blob = (x, z, w) => { if (nk < 260) { o.quaternion.identity(); o.position.set(x + 0.05, 0.012, z - 0.02); o.scale.set(w, 1, w); o.updateMatrix(); this.blob.setMatrixAt(nk++, o.matrix); } };
    for (const w of b.towers) {
      blob(X(w.c), Z(w.r), 1.3); const id = w.id, key = w.k + (w.A || 0) + (w.B || 0); live.add(id); let m = this.towers.get(id);
      if (!m || m.key !== key) { if (m) S.remove(m); const up = !!m; m = towerModel(w.k, lvl(w), (w.B || 0) > (w.A || 0) && !PURE.has(w.k)); if (stats(w).W.some(q => q.look === 'orbit')) { m.orb = mesh(G('orbiter', orbiter)); m.add(m.orb); } m.key = key; m.lv4 = top4(w); m.born = now; m.position.set(X(w.c), 0, Z(w.r)); m.head.rotation.y = look(w); S.add(m); this.towers.set(id, m); this.spray(m.position.x, 0.2, m.position.z, up ? GOLD : 0xffffff, up ? 22 : 8, up ? 3 : 1.8, 1.1); this.puff(m.position.x, 0.1, m.position.z, 0xf4ead6, 10, 0.34, 1.9); if (up) this.star(m.position.x, 0.9, m.position.z, 0xffe27a, 1.5, 0.3); m.up = up; }
      const e = Math.min(1, (now - m.born) / 0.28), q = 1 + Math.sin(e * Math.PI) * 0.25 - (1 - e) * 0.5; m.scale.set(1, 1, 1).multiplyScalar(q * (w.k === 'titan' ? 1.12 : 1.02) * (1 + Math.max(w.A || 0, w.B || 0) * 0.035) * (w.hero > t ? 1.25 : 1)); m.scale.y *= 1 + Math.sin(e * Math.PI) * 0.15; m.position.y = m.up ? 0 : (1 - e) * (1 - e) * 1.6;
      if (m.orb) m.orb.rotation.y = -now * 5; if ((w.hero > t || w.call > t || w.on > t || b.boostT > t) && Math.random() < dt * 9) this.spray(m.position.x, 0.9, m.position.z, w.hero > t ? 0x4de3ff : GOLD, 1, 1, 1.3);
      const h = m.head; if (w.k === 'heli') { const x = (w.fx ?? w.c + 0.5) - w.c - 0.5, z = (w.fy ?? w.r + 0.5) - w.r - 0.5, s = m.scale.x || 1; h.position.x += (x / s - h.position.x) * Math.min(1, dt * 12); h.position.z += (z / s - h.position.z) * Math.min(1, dt * 12); h.position.y = 0.55 + Math.sin(now * 3 + w.c) * 0.07; let d = look(w) - h.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); h.rotation.y += d * Math.min(1, dt * 12); blob(m.position.x + h.position.x * s, m.position.z + h.position.z * s, 0.8); } else if (w.k === 'plane') { const q = now * 1.5 + w.c, r = 1.5; h.position.set(Math.cos(q) * r, 1.75 + Math.sin(now * 2) * 0.08, Math.sin(q) * r); h.rotation.set(0.35, -q - H, 0, 'YXZ'); blob(m.position.x + h.position.x, m.position.z + h.position.z, 0.8); } else if (w.k === 'tack') h.rotation.y += dt * (0.5 + 9 * Math.max(0, 1 - (t - (w.shot || -9)) / 0.3)); else {
        // they turn to look at their target but never show you their back, and lunge a little with every hit
        const free = w.k === 'argo' || w.k === 'mines'; let d = (free ? -(w.a || 0) : look(w)) - h.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); h.rotation.y += d * Math.min(1, dt * (free ? 5 : 16)); const k = Math.max(0, 1 - (t - (w.shot || -9)) / 0.2), a = w.a || 0; h.position.set(Math.cos(a) * k * 0.1, (w.k === 'argo' || w.k === 'trident' ? Math.sin(now * 2 + w.c) * 0.03 : Math.sin(now * 2.2 + w.c * 3) * 0.012) + k * 0.05, Math.sin(a) * k * 0.1); if (w.k === 'argo') h.rotation.z = Math.sin(now * 1.6 + w.r) * 0.05; }
    }
    for (const [id, m] of this.towers) if (!live.has(id)) { S.remove(m); this.towers.delete(id); this.spray(m.position.x, 0.3, m.position.z, GOLD, 12); }
    /* balloons */
    const ids = new Set(); let nb = 0; const a = Math.min(1, ui.alpha || 0);
    for (const m of b.mons) {
      ids.add(m.id); let v = this.mons.get(m.id); const M = MONSTERS[m.k], p = b.pos(Math.min(b.len, m.d + (m.stunT > t || m.ride > t ? 0 : b.speed(m) * DT * a))), side = M.big ? 0 : ((m.id % 5) - 2) * 0.075, x = gx(p.x), z = gz(p.y) + side, key = m.k + (m.camo ? 'c' : '') + (m.regrow ? 'r' : '');
      if (!v) { v = this.spare.pop() || mesh(G('mred', BALLOON.red), gloss, false); v.position.set(x + side, 0, z); v.yaw = -H; v.hp = m.hp; v.pop = -9; v.key = ''; S.add(v); this.mons.set(m.id, v); }
      if (v.key !== key) { v.key = key; v.kind = m.k; v.tint = TINT[m.k]; v.geometry = balloonGeo(m.k, m.camo, m.regrow); v.hp = m.hp; v.castShadow = !!M.big; }
      const f = 1 - Math.exp(-dt * 16), ox = v.position.x, oz = v.position.z, sz = SIZE[m.k] || 1; v.position.x += (x + side - ox) * f; v.position.z += (z - oz) * f; v.position.y = 0.05 + Math.sin(now * 3 + m.id) * 0.05; blob(v.position.x, v.position.z, M.big ? 1.6 * sz : 0.75);
      const n = b.pos(Math.min(b.len, m.d + 0.35)), ya = -Math.atan2(n.y - p.y, n.x - p.x || 1e-4); let d = ya - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (n.x !== p.x || n.y !== p.y) v.yaw += d * Math.min(1, dt * 9); v.rotation.set(0, v.yaw, Math.sin(now * 2.6 + m.id) * 0.07);
      if (m.hp < v.hp) { v.pop = now; v.hp = m.hp; } const k = Math.max(0, 1 - (now - v.pop) / 0.14); v.scale.setScalar(sz * (1 + k * (M.big ? 0.06 : 0.18)));
      const c = m.cold > t ? cold : m.toxT > t || m.gooT > t ? sick : m.camo && !b.towers.some(w => stats(w).camo || w.sight) ? ghosty : gloss; if (v.material !== c) v.material = c;
      if (m.hp < m.max && nb < this.BAR && (M.big || now - v.pop < 0.6)) { const w = M.big ? sz : 0.62, y = (M.big ? 1.62 * sz : 1.35) + (m.id % 3) * 0.16, q = Math.max(0.02, m.hp / m.max); o.quaternion.copy(this.cam.quaternion); o.position.set(v.position.x, y, v.position.z); o.scale.set(w + 0.07, 0.17, 1); o.updateMatrix(); this.barA.setMatrixAt(nb, o.matrix); o.position.x -= w * (1 - q) / 2; o.scale.set(w * q, 0.1, 1); o.updateMatrix(); this.barB.setMatrixAt(nb, o.matrix); this.barB.setColorAt(nb, this.col.set(m.src >= 0 ? 0xff4a4a : 0x4fe05a)); nb++; }
    }
    for (const [id, v] of this.mons) if (!ids.has(id)) {
      S.remove(v); this.mons.delete(id); if (this.spare.length < 80) this.spare.push(v); const B = MONSTERS[v.kind].big, K = v.kind === 'stone' || v.kind === 'metal', busy = this.mons.size > 50; this.star(v.position.x, 0.8, v.position.z, 0xffffff, B ? 3 : K ? 1.4 : 1.05, B ? 0.3 : 0.17); if (B || !busy) this.puff(v.position.x, 0.75, v.position.z, B ? 0xffd9a0 : 0xffffff, B ? 16 : 2, B ? 0.8 : 0.3, B ? 2.6 : 0.8);
      if (B) { this.spray(v.position.x, 0.8, v.position.z, GOLD, 24, 2.4, 0.8); this.quake(0.4); } this.spray(v.position.x, 0.75, v.position.z, v.tint, B ? 46 : busy ? 4 : 9, B ? 4.5 : 2.6, B ? 1.8 : 1.1);
    }
    let ns = 0; for (const q of b.mines) if (ns < 197) for (let i = 0; i < Math.min(3, 1 + Math.floor(q.n / 4)); i++) { o.position.set(gx(q.x) + (i - 1) * 0.16 * (q.id % 2 ? 1 : -1), 0, gz(q.y) + ((q.id + i) % 3 - 1) * 0.15); o.rotation.set(0, q.id + i, 0); o.scale.setScalar(1.1); o.updateMatrix(); this.spike.setMatrixAt(ns++, o.matrix); } this.spike.count = ns; this.spike.instanceMatrix.needsUpdate = true;
    blob(this.keep.position.x, this.keep.position.z, 1.9); 
    this.barA.count = this.barB.count = nb; this.barA.instanceMatrix.needsUpdate = this.barB.instanceMatrix.needsUpdate = true; if (this.barB.instanceColor) this.barB.instanceColor.needsUpdate = true;
    /* new things that happened */
    for (const f of b.fx) if (!this.seen.has(f)) { this.seen.add(f); if (t - f.t > 0.3) continue; if (f.k === 'ouch') { this.shake = 0.35; this.spray(this.keep.position.x, 1, this.keep.position.z, 0xff4a4a, 16, 3); } else if (f.k === 'boost') { for (const w of b.towers) this.spray(X(w.c), 0.8, Z(w.r), GOLD, 5, 2, 1.4); } else if (f.k !== 'pop' && f.k !== 'pay' && f.k !== 'round' && (this.shots.length < 90 || f.k === 'power')) this.shoot(f); if (ui.on) ui.on(f); }
    this.shots = this.shots.filter(s => { s.t += dt; const u = s.t / s.life; if (u >= 1) { S.remove(s.o); if (s.zap === 1) s.o.geometry.dispose(); else if (s.zap) { this.puff(s.o.position.x, 0.3, s.o.position.z, 0xffffff, 14, 0.6, 2); } else if (s.k) this.land(s.k, s.b); return false; } if (s.spin) s.o.rotation.y = now * 28; if (s.zap === 2) { s.o.position.y = -2 + 2 * Math.min(1, u * 5) - 2.2 * Math.max(0, (u - 0.6) / 0.4) ** 2; const q = 1.15 - 0.4 * Math.min(1, u * 2); s.o.scale.set(q, 1, q); s.o.rotation.y = u * 1.4; } if (!s.zap) s.o.position.set(s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u + Math.sin(u * Math.PI) * s.arc, s.a[2] + (s.b[2] - s.a[2]) * u); return true; });
    // an ice age keeps snowing until it ends
    if (b.iceT > t) for (let k = 0; k < 2; k++) { const p = b.pos(Math.random() * b.len); this.spray(gx(p.x), 0.5, gz(p.y), 0xe8faff, 2, 1.2, 1.5); this.star(gx(p.x), 0.25, gz(p.y), 0x9fe4ff, 1.1, 0.3); }
    /* tornadoes and the fire bird */
    { const alive = new Set(); for (const q of b.movers) { alive.add(q.id); let v = this.movers.get(q.id); if (!v) { v = mesh(G(q.k, q.k === 'bird' ? phoenix : q.k === 'guard' ? guard : twister), q.k === 'bird' ? gloss : mat, false); S.add(v); this.movers.set(q.id, v); v.position.set(gx(q.x), 0, gz(q.y)); } const f = 1 - Math.exp(-dt * 14); v.position.x += (gx(q.x) - v.position.x) * f; v.position.z += (gz(q.y) - v.position.z) * f; if (q.k === 'guard') { v.scale.setScalar(0.8 * Math.max(0.01, Math.min(1, (q.end - t) * 3))); let e = -q.a - v.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); v.rotation.y += e * Math.min(1, dt * 10); blob(v.position.x, v.position.z, 0.6); } else if (q.k === 'bird') { v.position.y = 1.7 + Math.sin(now * 4) * 0.12; { let e = -q.a - v.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); v.rotation.y += e * Math.min(1, dt * 8); } const s = Math.max(0.01, Math.min(1, (q.end - t) * 2)) * 1.75; v.scale.set(s, s, s * (0.86 + Math.sin(now * 10) * 0.2)); if (Math.random() < dt * 10) this.star(v.position.x, 1.5, v.position.z, 0xffa53a, 1.6, 0.3); if (Math.random() < dt * 50) this.puff(v.position.x - Math.cos(q.a) * 0.8, 1.6, v.position.z - Math.sin(q.a) * 0.8, [0xff4a12, 0xff8a1f, 0xffd23f][Math.random() * 3 | 0], 1, 0.4, 0.5); blob(v.position.x, v.position.z, 1.1); } else { v.rotation.set(-0.55, now * 14, 0); if (Math.random() < dt * 20) this.puff(v.position.x, 0.15, v.position.z, 0xe6ddc8, 1, 0.3, 1.2); v.scale.setScalar(q.s * 1.15 * Math.min(1, (q.end - t) * 4 + 0.2)); } } for (const [id, v] of this.movers) if (!alive.has(id)) { this.puff(v.position.x, 0.6, v.position.z, 0xffffff, 6, 0.4, 1.4); S.remove(v); this.movers.delete(id); } }
    this.bits = this.bits.filter(q => (q.t += dt) < q.life); let i = 0; o.quaternion.identity(); for (const q of this.bits) { q.vy -= 9 * dt; q.x += q.vx * dt; q.y = Math.max(0.05, q.y + q.vy * dt); q.z += q.vz * dt; o.position.set(q.x, q.y, q.z); o.rotation.set(q.t * 14 + i, q.t * 9, i); o.scale.setScalar(q.s * Math.min(1, (1 - q.t / q.life) * 1.8) * 1.15); o.updateMatrix(); this.bitMesh.setMatrixAt(i, o.matrix); this.bitMesh.setColorAt(i++, this.col.set(q.col)); } this.bitMesh.count = i; this.bitMesh.instanceMatrix.needsUpdate = true; this.bitMesh.instanceColor.needsUpdate = true;
    i = 0; o.quaternion.identity(); this.puffs = this.puffs.filter(q => (q.t += dt) < q.life); for (const q of this.puffs) { const u = q.t / q.life; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 1 - 3 * dt; q.vz *= 1 - 3 * dt; o.position.set(q.x, q.y, q.z); o.scale.setScalar(q.s * Math.sin(Math.PI * (0.25 + u * 0.75)) * 1.1); o.updateMatrix(); this.puffMesh.setMatrixAt(i, o.matrix); this.puffMesh.setColorAt(i++, this.col.set(q.col)); } this.puffMesh.count = i; this.puffMesh.instanceMatrix.needsUpdate = this.puffMesh.instanceColor.needsUpdate = true;
    i = 0; this.stars = this.stars.filter(q => (q.t += dt) < q.life); for (const q of this.stars) { const u = q.t / q.life; o.position.set(q.x, q.y, q.z); o.quaternion.copy(this.cam.quaternion); o.rotateZ(q.r); o.scale.setScalar(q.s * (u < 0.35 ? 0.5 + u * 1.43 : 1.54 * (1 - u))); o.updateMatrix(); this.starMesh.setMatrixAt(i, o.matrix); this.starMesh.setColorAt(i++, this.col.set(q.col)); } this.starMesh.count = i; this.starMesh.instanceMatrix.needsUpdate = this.starMesh.instanceColor.needsUpdate = true;
    for (let j = 0; j < 2; j++) this.clouds[j].position.set((now * 0.28 + j * 7) % 14 - 7, 0.02, j * 4.4 - 2.4);
    if (this.water) { this.water.offset.x = now * 0.012 % 1; this.water.offset.y = Math.sin(now * 0.5) * 0.015; } if (this.flag) this.flag.rotation.set(0, Math.sin(now * 2.2) * 0.35, Math.sin(now * 3.1) * 0.06);
    this.blob.count = nk; this.blob.instanceMatrix.needsUpdate = true;
    /* build helpers */
    const g = this.gh, q = g || ui.sel, R = q ? (x => x > 6 ? 0 : x)(b.range(g ? { k: g.k } : q)) : 0; this.spot.visible = !!g || !!this.force; if (this.ghost) this.ghost.visible = !!g;
    this.disc.visible = this.rim.visible = R > 0.5; if (R > 0.5) for (const m of [this.disc, this.rim]) { m.position.set(q.fx === undefined ? X(q.c) : gx(q.fx), m === this.rim ? 0.05 : 0.04, q.fy === undefined ? Z(q.r) : gz(q.fy)); m.scale.setScalar(R); m.material.color.set(g && !g.ok ? 0xff6a6a : 0xffffff); }
    if (this.keep) { this.shake = Math.max(0, this.shake - dt); this.keep.position.x = gx(b.end[0]) + Math.sin(now * 60) * this.shake * 0.18; { const k = b.mapId === 2 ? 0.68 : 0.78; this.keep.scale.set(k, b.dead ? 0.32 : k, k); } }
  }
}

/* the camera, the light and the two halves */
export class World {
  constructor(cv) {
    this.cv = cv; const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.outputColorSpace = T.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.06;
    const s = this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, 1, 80);
    s.environment = this.env = studio(r); s.environmentIntensity = 0.5; s.add(new T.HemisphereLight(0xb9dcff, 0x7d8a4a, 0.48)); const d = this.sun = new T.DirectionalLight(0xffe0b0, 2.95); d.position.set(-6.5, 10, 3); d.castShadow = true; d.shadow.mapSize.set(1024, 1024);
    Object.assign(d.shadow.camera, { left: -7, right: 7, top: 8, bottom: -8, near: 1, far: 30 }); d.shadow.radius = 3; d.shadow.intensity = 0.95; d.shadow.bias = -0.0015; d.shadow.normalBias = 0.03; s.add(d);
    this.ray = new T.Raycaster(); this.flat = new T.Plane(new T.Vector3(0, 1, 0), 0); this.tmp = new T.Vector3();
    this.quake = 0; this.quality = 1; this.duo = false; this.left = new Side(this); this.right = new Side(this); this.right.scene.scale.x = -1; this.right.scene.visible = false;
    const wall = []; for (let i = 0; i < 17; i++) wall.push([box(0.44, 0.34, 0.5, 0.05), i % 2 ? 0xb9bfd0 : 0xa3abc2, [0, 0.0, (i - 8) * 0.52]], ...(i % 4 === 0 ? [[cyl(0.17, 0.2, 0.5, 8), 0xd6dbe8, [0, 0.12, (i - 8) * 0.52]], [ball(0.12, 10), GOLD, [0, 0.46, (i - 8) * 0.52]]] : [])); wall.push([box(0.2, 0.05, 8.9, 0.02), GOLD, [0, 0.18, 0]]);
    this.wall = mesh(bake(wall, 0.7, 0.4)); this.wall.receiveShadow = true; this.wall.visible = false; s.add(this.wall);
  }
  /* one board in the menus, both sides in a battle */
  setBoards(a, b) { const duo = !!b; if (duo !== this.duo) { this.duo = duo; this.key = ''; const L = this.sun.shadow.camera; L.left = duo ? -9.5 : -7; L.right = duo ? 9.5 : 7; L.updateProjectionMatrix(); } const x = duo ? (COLS + GAP) / 2 : 0; this.left.scene.position.x = -x; this.right.scene.position.x = x; this.right.scene.visible = this.wall.visible = duo; if (this.left.b !== a) this.left.setBoard(a); else if (this.left.mapKey !== a.mapId + (duo ? 'd' : '')) this.left.setBoard(a); if (b && this.right.b !== b) this.right.setBoard(b); }
  setGhost(g) { this.left.setGhost(g); }
  get spot() { return this.left.spot; }
  set force(v) { this.left.force = v; }
  /* fit everything inside the free part of the screen */
  resize(w, h, r) {
    const dpr = Math.min(2, devicePixelRatio || 1) * this.quality, key = [w, h, r.x, r.y, r.w, r.h, dpr, this.duo].join(); if (key === this.key) return; this.key = key; this.w = w; this.h = h;
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); const c = this.cam; c.aspect = w / h; c.clearViewOffset(); c.updateProjectionMatrix();
    const hx = this.duo ? COLS + GAP / 2 + 0.12 : COLS / 2 + 0.04, tilt = this.duo ? 0.36 : 0.6, dir = new T.Vector3(0, Math.cos(tilt), Math.sin(tilt)), pts = []; for (const x of [-hx, hx]) for (const z of [-ROWS / 2 - 0.12, ROWS / 2 + 0.14]) pts.push([x, 0, z]); pts.push([0, 0.85, -ROWS / 2]);
    let lo = 6, hi = 90, bb; const tmp = this.tmp, measure = d => { c.position.copy(dir).multiplyScalar(d); c.lookAt(0, 0, 0); c.updateMatrixWorld(); let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const p of pts) { tmp.set(...p).project(c); const x = (tmp.x + 1) / 2 * w, y = (1 - tmp.y) / 2 * h; a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, y); f = Math.max(f, y); } return { x: a, y: e, w: b - a, h: f - e }; };
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; bb = measure(m); bb.w > r.w || bb.h > r.h ? lo = m : hi = m; } bb = measure(hi);
    c.setViewOffset(w, h, bb.x + bb.w / 2 - (r.x + r.w / 2), bb.y + bb.h / 2 - (r.y + r.h / 2), w, h); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.home = c.position.clone();
  }
  // from your half of the map to the screen and back. right = the rival's half
  project(c, r, y = 0, right = false) { const S = (right ? this.right : this.left).scene; const v = this.tmp.set(X(c) * S.scale.x + S.position.x, y, Z(r)).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  tileAt(x, y) { this.ray.setFromCamera(new T.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.cam); const p = this.ray.ray.intersectPlane(this.flat, new T.Vector3()); if (!p) return { c: -9, r: -9 }; return { c: p.x - this.left.scene.position.x + COLS / 2 - 0.5, r: p.z + ROWS / 2 - 0.5, right: this.duo && p.x > 0 }; }
  draw(dt, ui = {}, ui2 = {}) {
    this.left.draw(dt, ui); if (this.duo) this.right.draw(dt, ui2); const c = this.cam, S = this.scene, now = performance.now() / 1000;
    if (this.quake > 0 && this.home) { this.quake = Math.max(0, this.quake - dt); c.position.x += Math.sin(now * 71) * this.quake * 0.16; c.position.z += Math.cos(now * 57) * this.quake * 0.16; c.updateMatrixWorld(); this.r.render(S, c); c.position.copy(this.home); c.updateMatrixWorld(); } else this.r.render(S, c);
  }
  // the picture of one hero exactly as upgraded
  portrait(w) {
    const l = Math.max(w.A || 0, w.B || 0), alt = (w.B || 0) > (w.A || 0) && !PURE.has(w.k), id = w.k + l + alt, P = this.pics = this.pics || {}; if (P[id]) return P[id];
    return P[id] = this.icons(168, w.k, l, alt)[w.k];
  }
  /* small pictures of each model for the cards */
  icons(px = 168, only, lv, alt) {
    const out = {}, S = new T.Scene(), c = new T.PerspectiveCamera(24, 1, 0.1, 20); S.environment = this.env; S.environmentIntensity = 0.75; S.add(new T.HemisphereLight(0xdcecff, 0xb0a080, 1.1)); const d = new T.DirectionalLight(0xffe8c0, 3.1); d.position.set(-2, 5, 4); S.add(d);
    const r = this.r, pr = r.getPixelRatio(), sz = r.getSize(new T.Vector2()); r.setPixelRatio(1); r.setSize(px, px, false); r.setClearColor(0, 0);
    const cv = document.createElement('canvas'); cv.width = cv.height = px; const g = cv.getContext('2d');
    for (const k of only ? [only] : [...Object.keys(TOWERS), ...Object.keys(MONSTERS), 'camo', 'regrow']) {
      const tw = TOWERS[k], big = MONSTERS[k] && MONSTERS[k].big, o = tw ? towerModel(k, only ? lv : k === 'titan' ? 2 : 1, alt) : new T.Mesh(k === 'camo' ? balloonGeo('green', 1) : k === 'regrow' ? balloonGeo('yellow', 0, 1) : balloonGeo(k), gloss); if (o.lean) { o.lean.rotation.x = 0; o.lean.position.set(0, 0.12, 0); } if (k === 'plane') o.head.position.set(0, 0.85, 0); o.rotation.y = tw ? -1.15 : big ? -0.75 : -1.05; S.add(o);
      const [y, z] = { tack: [0.78, 3.5], mines: [0.86, 3.4], plane: [0.86, 3.9], argo: [0.78, 4.3], titan: [1.02, 3.9], mage: [1.04, 3.3], mortar: [1.18, 3.7], shadow: [1, 3.3], poison: [0.98, 3.2], laser: [0.98, 3.2], zapper: [0.94, 3.3], metal: [0.75, 3], stone: [0.68, 2.6] }[k] || (tw ? [0.94, 3] : big ? [0.92, 4.1] : [0.64, 2.4]); c.position.set(0, y + 0.95 * z / 2.7, z); c.lookAt(0, y, 0); r.render(S, c); g.clearRect(0, 0, px, px); g.drawImage(r.domElement, 0, 0); out[k] = cv.toDataURL(); S.remove(o);
    }
    r.setPixelRatio(pr); r.setSize(sz.x, sz.y, false); this.key = ''; return out;
  }
}
function i2(v, L) { return v < 0.6 ? L.dot : 'rgba(255,255,255,.28)'; }
export { towerModel };
