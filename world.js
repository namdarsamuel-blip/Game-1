/* The 3D battlefield: ground, towers, balloons, shots and pops. Reads a Board and draws it, never changes it. */
import * as T from './three.js';
import { COLS, ROWS, DT, MONSTERS, stats } from './engine.js';

const X = c => c + 0.5 - COLS / 2, Z = r => r + 0.5 - ROWS / 2, gx = x => x - COLS / 2, gz = y => y - ROWS / 2;
const STONE = 0xb9bfd0, STONE2 = 0x8c93ab, WOOD = 0xa8683a, WOOD2 = 0x7c4826, IRON = 0x3b4157, GOLD = 0xffc42e, BLUE = 0x2f7dff, SKIN = 0xffffff;

/* ---- tiny modelling kit: every model is one merged mesh with painted corners ---- */
const mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 30, specular: 0x222222 });
const gloss = new T.MeshPhongMaterial({ vertexColors: true, shininess: 95, specular: 0x9a9a9a });
const sick = new T.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x88ff66, color: 0xb8ff8a, emissive: 0x1d5a10 });
const cold = new T.MeshPhongMaterial({ vertexColors: true, shininess: 95, specular: 0xffffff, color: 0xa8e4ff, emissive: 0x1c5f86 });
const ghosty = new T.MeshPhongMaterial({ vertexColors: true, shininess: 40, transparent: true, opacity: 0.38, depthWrite: false });
function bake(parts) {
  const gs = parts.map(([g, col, p = [0, 0, 0], r = [0, 0, 0], s = 1]) => {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const o = new T.Object3D(); o.position.set(...p); o.rotation.set(...r); typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); o.updateMatrix(); g.applyMatrix4(o.matrix);
    const c = new T.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
  });
  return T.mergeGeometries(gs);
}
const box = (w, h, d, r = 0.04) => new T.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), cyl = (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n), ball = (r, n = 18) => new T.SphereGeometry(r, n, Math.round(n * 0.7)), cone = (r, h, n = 18) => new T.ConeGeometry(r, h, n), ring = (r, t, n = 20) => new T.TorusGeometry(r, t, 8, n), H = Math.PI / 2;
const eye = (x, y, z, s, look = 0) => [[ball(s, 12), 0xffffff, [x, y, z], [0, 0, 0], [0.6, 1.1, 0.9]], [ball(s * 0.55, 10), 0x1b1433, [x + s * 0.42, y - s * 0.05, z + look], [0, 0, 0], [0.6, 1, 0.9]]];
const brow = (x, y, z, s, a) => [box(s * 0.5, s * 0.42, s * 2), 0x1b1433, [x, y, z], [a, 0, 0]];
const base = l => [[cyl(0.4, 0.45, 0.16, 8), STONE2, [0, 0.08, 0], [0, 0.39, 0]], [cyl(0.36, 0.4, 0.12, 8), STONE, [0, 0.21, 0], [0, 0.39, 0]], ...(l ? [[ring(0.385, 0.035, 8), l > 1 ? GOLD : 0xdfe6f5, [0, 0.2, 0], [H, 0, 0.39]]] : []), ...(l > 1 ? [0, 1, 2, 3].map(i => [ball(0.06, 8), GOLD, [Math.cos(i * H + 0.78) * 0.4, 0.27, Math.sin(i * H + 0.78) * 0.4]]) : [])];

/* towers: [part that stands still, part that turns to aim]. They aim along +x */
const TOWER = {
  popper: l => [[...base(l), [cyl(0.2, 0.26, 0.3, 12), WOOD, [0, 0.4, 0]], [ring(0.225, 0.03), IRON, [0, 0.42, 0], [H, 0, 0]]],
    [[box(0.62 + l * 0.05, 0.11, 0.14), WOOD2, [0.05, 0.62, 0]], [new T.TorusGeometry(0.33 + l * 0.04, 0.045, 8, 16, Math.PI), l > 1 ? GOLD : BLUE, [0.2, 0.64, 0], [H, 0, -H]], [cyl(0.02, 0.02, 0.5, 6), 0xf4ead2, [0.13, 0.71, 0], [0, 0, H]], [cone(0.055, 0.15, 8), 0xe8eefc, [0.43, 0.71, 0], [0, 0, -H]], [cyl(0.012, 0.012, 0.64 + l * 0.08, 5), 0xffffff, [0.19, 0.64, 0], [H, 0, 0]], ...(l ? [[box(0.16, 0.16, 0.3), BLUE, [-0.22, 0.66, 0]]] : [])]],
  boomer: l => [[...base(l), [box(0.5, 0.12, 0.46), WOOD2, [0, 0.33, 0]]],
    [[box(0.42, 0.18, 0.1), WOOD, [-0.02, 0.45, 0.2]], [box(0.42, 0.18, 0.1), WOOD, [-0.02, 0.45, -0.2]], ...(l > 1 ? [-0.11, 0.11] : [0]).flatMap(z => [[cyl(l > 1 ? 0.11 : 0.15 + l * 0.02, l > 1 ? 0.13 : 0.19 + l * 0.02, 0.56, 16), IRON, [0.14, 0.58, z], [0, 0, -H + 0.14]], [ring(l > 1 ? 0.115 : 0.155 + l * 0.02, 0.035), l ? GOLD : 0x646d8c, [0.41, 0.62, z], [0, H, 0]], [cyl(0.08, 0.08, 0.02, 14), 0x0e0f18, [0.425, 0.622, z], [0, 0, -H + 0.14]]]), [ball(0.19), IRON, [-0.13, 0.54, 0]], [ball(0.05, 8), l ? GOLD : 0x646d8c, [-0.33, 0.52, 0]]]],
  scout: l => [[...base(l), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [cyl(0.035, 0.045, 0.62, 6), WOOD2, [x * 0.19, 0.55, z * 0.19], [z * -0.12, 0, x * 0.12]]), [box(0.52, 0.07, 0.52), WOOD, [0, 0.86, 0]], [ring(0.27, 0.03, 4), l > 1 ? GOLD : 0x2f9a3e, [0, 0.98, 0], [H, 0, 0.785]]],
    [[cyl(0.07, 0.07, 0.2, 10), IRON, [0, 0.98, 0]], [cyl(0.13 + l * 0.02, 0.08, 0.5, 14), 0x2f9a3e, [0.06, 1.12, 0], [0, 0, -H]], [ring(0.135 + l * 0.02, 0.03), GOLD, [0.31, 1.12, 0], [0, H, 0]], [cyl(0.115 + l * 0.02, 0.115 + l * 0.02, 0.02, 16), 0x9ff4ff, [0.315, 1.12, 0], [0, 0, H]]]],
  frosty: l => [[...base(l), [cyl(0.3, 0.34, 0.08, 12), 0xeaf8ff, [0, 0.29, 0]], ...[0, 1, 2, 3, 4].map(i => [new T.OctahedronGeometry(0.1 + (i % 2) * 0.03), 0x8fdcff, [Math.cos(i * 1.257) * 0.24, 0.38, Math.sin(i * 1.257) * 0.24], [0.3 * Math.sin(i * 2), i, 0.3 * Math.cos(i)], [0.8, 1.8, 0.8]])],
    [[new T.OctahedronGeometry(0.2 + l * 0.03), 0x4cc3ff, [0, 0.72, 0], [0, 0.4, 0], [0.85, 1.6, 0.85]], [new T.OctahedronGeometry(0.13), 0xe2f8ff, [0, 0.74, 0], [0, 1.1, 0], [1.3, 1.7, 1.3]], ...(l ? [[ring(0.3, 0.03), l > 1 ? GOLD : 0xffffff, [0, 0.68, 0], [H, 0, 0]]] : [])]],
  zapper: l => [[...base(l), [cyl(0.13, 0.25, 0.62, 10), 0x5b3fb0, [0, 0.55, 0]], ...[0, 1, 2].map(i => [ring(0.235 - i * 0.03, 0.04), l > 1 ? GOLD : 0xff9b3d, [0, 0.42 + i * 0.15, 0], [H, 0, 0]])],
    [[ball(0.17 + l * 0.025), 0xc56bff, [0, 1.0, 0]], [ball(0.1), 0xf6dcff, [0.06, 1.08, 0.07]], ...(l ? [0, 1, 2].map(i => [cone(0.045, 0.2, 8), GOLD, [Math.cos(i * 2.09) * 0.2, 1.02, Math.sin(i * 2.09) * 0.2], [Math.sin(i * 2.09) * 1.4, 0, -Math.cos(i * 2.09) * 1.4]]) : [])]],
  tack: l => [[...base(l), [cyl(0.24, 0.29, 0.2, 14), IRON, [0, 0.36, 0]]],
    [[cyl(0.21, 0.23, 0.14, 14), l > 1 ? GOLD : 0xe2483d, [0, 0.52, 0]], [ball(0.13), 0xffe27a, [0, 0.6, 0]], ...Array.from({ length: 8 }, (_, i) => [cone(0.055, 0.26 + l * 0.04, 8), 0xe8eefc, [Math.cos(i * 0.785) * 0.32, 0.52, Math.sin(i * 0.785) * 0.32], [Math.sin(i * 0.785) * H, 0, -Math.cos(i * 0.785) * H]])]],
  poison: l => [[...base(l), [cyl(0.05, 0.05, 0.3, 6), WOOD2, [0.2, 0.36, 0.2]], [cyl(0.05, 0.05, 0.3, 6), WOOD2, [-0.2, 0.36, 0.2]], [cyl(0.05, 0.05, 0.3, 6), WOOD2, [0, 0.36, -0.26]]],
    [[ball(0.29), 0x3b3350, [0, 0.6, 0], [0, 0, 0], [1, 0.85, 1]], [ring(0.24, 0.045), l > 1 ? GOLD : 0x5d5478, [0, 0.79, 0], [H, 0, 0]], [cyl(0.23, 0.23, 0.04, 18), 0x7dff3a, [0, 0.79, 0]], [ball(0.09, 10), 0xb6ff7a, [0.07, 0.86, 0.04]], [ball(0.06, 10), 0x7dff3a, [-0.1, 0.88, -0.05]], [ball(0.045, 8), 0xb6ff7a, [0.02, 0.97, -0.08]]]],
  sniper: l => [[...base(l), [cyl(0.2, 0.27, 0.5, 8), 0x6f7d4c, [0, 0.52, 0]], [cyl(0.29, 0.25, 0.08, 8), 0x55613a, [0, 0.8, 0]]],
    [[box(0.34, 0.13, 0.13), WOOD2, [-0.16, 0.93, 0]], [cyl(0.035, 0.045, 0.78 + l * 0.08, 10), IRON, [0.32, 0.95, 0], [0, 0, H]], [cyl(0.055, 0.055, 0.1, 10), l > 1 ? GOLD : 0x646d8c, [0.68 + l * 0.04, 0.95, 0], [0, 0, H]], [cyl(0.05, 0.05, 0.24, 10), 0x23273a, [0.02, 1.07, 0], [0, 0, H]], [cyl(0.043, 0.043, 0.02, 10), 0xff5a4a, [0.145, 1.07, 0], [0, 0, H]]]],
  laser: l => [[...base(l), [cyl(0.17, 0.25, 0.3, 6), 0xdfe6f5, [0, 0.42, 0]]],
    [[box(0.44, 0.24, 0.28, 0.07), 0xf4f7ff, [-0.04, 0.68, 0]], [box(0.3, 0.05, 0.3), l > 1 ? GOLD : 0xe2305f, [-0.06, 0.81, 0]], [cyl(0.09, 0.12, 0.2, 14), 0x4a5270, [0.26, 0.68, 0], [0, 0, -H]], [ball(0.085, 12), 0xff3d6e, [0.37, 0.68, 0]], ...[-1, 1].map(z => [box(0.2, 0.26, 0.04), 0xe2305f, [-0.17, 0.7, z * 0.18], [z * 0.3, 0, 0.3]])]],
  fan: l => [[...base(l), [cyl(0.05, 0.08, 0.36, 10), 0xdfe6f5, [0, 0.42, 0]]],
    [[cyl(0.1, 0.1, 0.16, 14), 0x2f7dff, [0, 0.76, 0], [0, 0, H]], [ring(0.33, 0.03, 24), l > 1 ? GOLD : 0xffffff, [0.07, 0.76, 0], [0, H, 0]], ...[0, 1, 2, 3].map(i => [box(0.03, 0.27, 0.13, 0.015), i % 2 ? 0x7fd0ff : 0x4aa6ff, [0.08, 0.76 + Math.cos(i * H + 0.4) * 0.16, Math.sin(i * H + 0.4) * 0.16], [i * H + 0.4, 0.5, 0]]), [ball(0.06, 10), 0xffd23f, [0.12, 0.76, 0]]]],
  banner: l => [[...base(l), [cyl(0.3, 0.26, 0.36, 18), 0xd8352f, [0, 0.46, 0]], [ring(0.3, 0.035), GOLD, [0, 0.63, 0], [H, 0, 0]], [ring(0.265, 0.035), GOLD, [0, 0.3, 0], [H, 0, 0]], [cyl(0.285, 0.285, 0.03, 18), 0xfff3d6, [0, 0.645, 0]], [cyl(0.02, 0.02, 0.9, 6), WOOD2, [-0.3, 0.75, -0.22]], [box(0.03, 0.26, 0.34, 0.01), l > 1 ? GOLD : BLUE, [-0.3, 1.04, -0.04]]],
    [[cyl(0.022, 0.022, 0.34, 6), WOOD, [0.12, 0.78, 0.09], [0, 0, 0.9]], [ball(0.055, 10), 0xfff3d6, [-0.01, 0.68, 0.09]], [cyl(0.022, 0.022, 0.34, 6), WOOD, [0.12, 0.82, -0.09], [0, 0, 0.7]], [ball(0.055, 10), 0xfff3d6, [0.01, 0.7, -0.09]]]],
  goldie: l => [[...base(l), [box(0.52, 0.26, 0.38), WOOD, [0, 0.4, 0]], [box(0.55, 0.06, 0.41), GOLD, [0, 0.52, 0]], [box(0.52, 0.3, 0.07, 0.03), WOOD, [0, 0.66, -0.2], [-0.35, 0, 0]], [box(0.09, 0.31, 0.42), GOLD, [-0.18, 0.41, 0]], [box(0.09, 0.31, 0.42), GOLD, [0.18, 0.41, 0]], ...Array.from({ length: 7 + l * 4 }, (_, i) => [cyl(0.075, 0.075, 0.03, 12), i % 3 ? GOLD : 0xffe27a, [Math.sin(i * 2.4) * 0.17, 0.56 + (i % 3) * 0.035 + l * 0.02, Math.cos(i * 3.1) * 0.1], [Math.sin(i) * 0.4, 0, Math.cos(i * 2) * 0.4]])],
    [[cyl(0.17 + l * 0.02, 0.17 + l * 0.02, 0.05, 20), GOLD, [0, 0.98, 0], [H, 0, 0]], [cyl(0.11, 0.11, 0.065, 5), 0xffec9e, [0, 0.98, 0], [H, 0, 0]]]],
};
const shape = (() => { const p = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI; p.push(new T.Vector2(Math.sin(a) * 0.27 * (1 + 0.1 * Math.cos(a)), -Math.cos(a) * 0.31 + (i < 6 ? 0.02 : 0))); } return new T.LatheGeometry(p, 22); })();
const knot = (c, y = 0.36) => [[cone(0.05, 0.08, 10), c, [0, y, 0]], [cyl(0.008, 0.008, 0.3, 5), 0xf4f4f4, [0, y - 0.17, 0]]];
const TIER = [0xff3b3b, 0x2f8bff, 0x2fc653, 0xffc21f, 0xff5bb0, 0xa04cff];
const BALLOON = {
  goo: v => [[shape, TIER[v], [0, 0.7, 0]], ...knot(TIER[v]), ...eye(0.235, 0.74, 0.085, 0.065), ...eye(0.235, 0.74, -0.085, 0.065)],
  runner: () => [[shape, 0xff7a1a, [0, 0.66, 0], [0, 0, -1.25], [0.85, 1.15, 0.85]], [cone(0.12, 0.26, 4), 0xffe14d, [-0.3, 0.72, 0], [0, 0, 1.1], [1, 1, 0.25]], [cone(0.11, 0.24, 4), 0xffe14d, [-0.1, 0.68, 0.23], [1.2, 0, 0.7], [1, 1, 0.3]], [cone(0.11, 0.24, 4), 0xffe14d, [-0.1, 0.68, -0.23], [-1.2, 0, 0.7], [1, 1, 0.3]], ...eye(0.25, 0.76, 0.09, 0.065), ...eye(0.25, 0.76, -0.09, 0.065), brow(0.27, 0.85, 0.09, 0.05, 0.4), brow(0.27, 0.85, -0.09, 0.05, -0.4)],
  camo: () => [[shape, 0x5d7a3a, [0, 0.7, 0], [0, 0, 0], 1.06], ...Array.from({ length: 13 }, (_, i) => { const y = 0.95 - i * 0.045, a = i * 2.4 + 0.9, q = Math.sqrt(Math.max(0.02, 1 - ((y - 0.7) / 0.33) ** 2)) * 0.27; return [ball(0.085, 8), [0x33451f, 0xa8955a, 0x24331a][i % 3], [Math.cos(a) * q, y, Math.sin(a) * q], [0, -a, 0], [0.28, 0.8, 1.15]]; }), ...knot(0x33451f), ...eye(0.25, 0.76, 0.085, 0.065), ...eye(0.25, 0.76, -0.085, 0.065)],
  brute: () => [[shape, 0x707a94, [0, 0.78, 0], [0, 0, 0], 1.35], [ring(0.36, 0.045), IRON, [0, 0.8, 0], [H, 0, 0]], [ring(0.365, 0.04), IRON, [0, 0.8, 0]], ...[0, 1, 2, 3, 4, 5].map(i => [cone(0.06, 0.15, 8), 0xe8edfa, [Math.cos(i * 1.047 + 0.52) * 0.4, 0.8, Math.sin(i * 1.047 + 0.52) * 0.4], [Math.sin(i * 1.047 + 0.52) * H, 0, -Math.cos(i * 1.047 + 0.52) * H]]), [cone(0.08, 0.2, 8), 0xe8edfa, [0, 1.25, 0]], ...knot(IRON, 0.34), ...eye(0.3, 0.93, 0.11, 0.075), ...eye(0.3, 0.93, -0.11, 0.075), brow(0.34, 1.03, 0.11, 0.06, 0.45), brow(0.34, 1.03, -0.11, 0.06, -0.45)],
  boss: () => [[ball(0.42, 26), 0xd62a3c, [0, 0.98, 0], [0, 0, 0], [1.6, 1, 1]], [ring(0.41, 0.045, 26), GOLD, [0.18, 0.98, 0], [0, H, 0]], [ring(0.36, 0.045, 26), GOLD, [-0.3, 0.98, 0], [0, H, 0]], [box(0.26, 0.34, 0.05), GOLD, [-0.62, 1.22, 0], [0, 0, 0.4]], [box(0.26, 0.05, 0.34), GOLD, [-0.62, 1.0, 0.26], [0.2, 0, 0]], [box(0.26, 0.05, 0.34), GOLD, [-0.62, 1.0, -0.26], [-0.2, 0, 0]], [box(0.5, 0.18, 0.26, 0.07), WOOD, [0, 0.5, 0]], [box(0.52, 0.05, 0.28), GOLD, [0, 0.58, 0]], ...eye(0.5, 1.08, 0.19, 0.12), ...eye(0.5, 1.08, -0.19, 0.12), brow(0.56, 1.25, 0.19, 0.1, 0.45), brow(0.56, 1.25, -0.19, 0.1, -0.45), ...[-2, -1, 0, 1, 2].map(i => [cone(0.045, 0.12, 4), 0xffffff, [0.6 - Math.abs(i) * 0.03, 0.84, i * 0.08], [Math.PI, 0, 0.3]])],
};
const KEEP = [
  [box(1.02, 0.18, 1.02, 0.05), STONE2, [0, 0.09, 0]], [box(0.76, 0.72, 0.76, 0.04), STONE, [0, 0.5, 0]], ...[-1, 0, 1].flatMap(i => [[box(0.17, 0.15, 0.13, 0.02), 0xd3d8e6, [i * 0.28, 0.92, 0.34]], [box(0.17, 0.15, 0.13, 0.02), 0xd3d8e6, [i * 0.28, 0.92, -0.34]]]),
  ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([x, z]) => [[cyl(0.17, 0.19, 0.92, 12), 0xd3d8e6, [x * 0.4, 0.55, z * 0.4]], [cone(0.25, 0.4, 12), BLUE, [x * 0.4, 1.2, z * 0.4]], [ball(0.045, 8), GOLD, [x * 0.4, 1.42, z * 0.4]]]),
  [cyl(0.23, 0.25, 0.5, 14), 0xd3d8e6, [0, 1.1, 0]], [cone(0.34, 0.55, 14), BLUE, [0, 1.6, 0]], [ball(0.07, 10), GOLD, [0, 1.91, 0]],
  [box(0.3, 0.42, 0.06, 0.03), WOOD2, [0, 0.36, 0.38]], [cyl(0.15, 0.15, 0.06, 16), WOOD2, [0, 0.56, 0.38], [H, 0, 0]], [box(0.32, 0.03, 0.08), GOLD, [0, 0.36, 0.385]], [box(0.12, 0.24, 0.03), GOLD, [-0.28, 0.66, 0.385]], [box(0.12, 0.24, 0.03), GOLD, [0.28, 0.66, 0.385]],
];
const tree = (s, c1, c2) => [[cyl(0.07, 0.1, 0.35, 8), WOOD2, [0, 0.17, 0]], [cone(0.42, 0.6, 9), c1, [0, 0.55, 0]], [cone(0.34, 0.52, 9), c2, [0, 0.88, 0]], [cone(0.22, 0.42, 9), c1, [0, 1.2, 0]]].map(p => [p[0], p[1], p[2].map(v => v * s), [0, 0, 0], s]);
const bush = c => [[ball(0.26, 10), c, [0, 0.16, 0]], [ball(0.2, 10), c, [0.22, 0.12, 0.06]], [ball(0.18, 10), c, [-0.2, 0.11, 0.08]]];
const rock = [[new T.DodecahedronGeometry(0.24), STONE2, [0, 0.12, 0], [0.3, 0.5, 0]], [new T.DodecahedronGeometry(0.15), STONE, [0.25, 0.08, 0.1], [1, 0.2, 0]]];
const LOOK = [
  { a: '#8ed64b', b: '#82cb41', road: '#e9c98a', edge: '#b98a4e', dot: '#d9b26c', out: 0x5fae38, tree: [0x2f9a3e, 0x49b84a], bush: 0x3fae3f },
  { a: '#f2cf7c', b: '#ecc56d', road: '#c98f5e', edge: '#94603a', dot: '#b67c4c', out: 0xdcae55, tree: [0x5fa63a, 0x7fc04a], bush: 0x86b544 },
  { a: '#eaf5ff', b: '#dcecfa', road: '#a9b7d6', edge: '#7484ab', dot: '#97a6c8', out: 0xcfe2f3, tree: [0x3b8f86, 0xf2fbff], bush: 0xbfd9ec },
];
const lvl = w => (w.u || '').length > 2 ? 2 : (w.u || '').length ? 1 : 0;
const geo = {}; const G = (id, f) => geo[id] || (geo[id] = bake(f()));
const mesh = (g, m = mat, shadow = true) => { const o = new T.Mesh(g, m); o.castShadow = shadow; return o; };
function towerModel(k, l) { const o = new T.Group(), f = TOWER[k]; o.add(mesh(G(k + l, () => f(l)[0]))); const h = mesh(G(k + l + 't', () => f(l)[1]), k === 'frosty' || k === 'zapper' || k === 'goldie' || k === 'poison' || k === 'laser' ? gloss : mat); o.add(h); o.head = h; return o; }

export class World {
  constructor(cv) {
    this.cv = cv; const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.outputColorSpace = T.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    const s = this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, 1, 80);
    s.add(new T.HemisphereLight(0xe8f4ff, 0x9a8a5a, 1.9)); const d = this.sun = new T.DirectionalLight(0xfff0d2, 2.7); d.position.set(-5, 11, 5); d.castShadow = true; d.shadow.mapSize.set(1024, 1024);
    Object.assign(d.shadow.camera, { left: -7, right: 7, top: 8, bottom: -8, near: 1, far: 30 }); d.shadow.bias = -0.002; d.shadow.normalBias = 0.03; s.add(d);
    this.ray = new T.Raycaster(); this.flat = new T.Plane(new T.Vector3(0, 1, 0), 0); this.tmp = new T.Vector3();
    // squares you can build on, the range circle, bars, bits
    const tile = new T.InstancedMesh(new T.PlaneGeometry(0.86, 0.86).rotateX(-H), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }), COLS * ROWS); this.tiles = tile; tile.frustumCulled = false; s.add(tile);
    const disc = (g, c, o) => { const m = new T.Mesh(g.rotateX(-H), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.visible = false; s.add(m); return m; };
    this.disc = disc(new T.CircleGeometry(1, 48), 0xffffff, 0.24); this.rim = disc(new T.RingGeometry(0.97, 1, 64), 0xffffff, 0.95); this.spot = disc(new T.PlaneGeometry(0.94, 0.94), 0x35e05a, 0.75);
    this.BAR = 90; const bar = (c, w) => { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true }), this.BAR); m.frustumCulled = false; m.renderOrder = w; s.add(m); return m; };
    this.barA = bar(0x1b1433, 5); this.barB = bar(0xffffff, 6);
    this.BITS = 260; this.bits = []; const bm = this.bitMesh = new T.InstancedMesh(new T.DodecahedronGeometry(0.06), new T.MeshLambertMaterial({ color: 0xffffff }), this.BITS); bm.frustumCulled = false; s.add(bm); for (let i = 0; i < this.BITS; i++) bm.setColorAt(i, new T.Color(1, 1, 1));
    this.shots = []; this.o = new T.Object3D(); this.col = new T.Color(); this.towers = new Map(); this.mons = new Map(); this.seen = new Set(); this.pool = {}; this.shake = 0; this.rect = null; this.quality = 1;
  }
  setBoard(b) {
    this.b = b; for (const m of [this.towers, this.mons]) { for (const o of m.values()) this.scene.remove(o); m.clear(); } for (const s of this.shots) this.scene.remove(s.o); this.shots = []; this.bits = []; this.seen = new WeakSet(); this.setGhost(null);
    if (this.mapId === b.mapId) return; this.mapId = b.mapId; if (this.map) { this.scene.remove(this.map); this.map.traverse(o => { if (o.own) o.geometry.dispose(); if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } }); }
    const L = LOOK[b.mapId], M = this.map = new T.Group(); this.scene.background = new T.Color(L.out);
    const P = 128, cv = document.createElement('canvas'); cv.width = COLS * P; cv.height = ROWS * P; const g = cv.getContext('2d'); g.scale(P, P); let sd = 7; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { g.fillStyle = (c + r) % 2 ? L.a : L.b; g.fillRect(c, r, 1.01, 1.01); }
    g.lineCap = 'round'; for (let i = 0; i < 260; i++) { const x = R() * COLS, y = R() * ROWS; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(40,70,20,.13)'; g.lineWidth = 0.025; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.03, y - 0.09); g.moveTo(x + 0.06, y); g.lineTo(x + 0.08, y - 0.07); g.stroke(); }
    g.lineJoin = 'round'; for (const [w, c] of [[0.98, 'rgba(40,30,10,.18)'], [0.9, L.edge], [0.76, L.road]]) { g.beginPath(); b.way.forEach(([c, r]) => g.lineTo(c + 0.5, r + 0.5)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
    for (let d = 0; d < b.len; d += 0.16) { const q = b.pos(d), x = q.x + (R() - 0.5) * 0.6, y = q.y + (R() - 0.5) * 0.6; g.fillStyle = i2(R(), L); g.beginPath(); g.ellipse(x, y, 0.03 + R() * 0.05, 0.025 + R() * 0.03, R() * 3, 0, 7); g.fill(); }
    // arrows on the road show which way balloons go
    for (let d = 2.5; d < b.len - 1; d += 3) { const q = b.pos(d), n = b.pos(d + 0.1), a = Math.atan2(n.y - q.y, n.x - q.x); g.save(); g.translate(q.x, q.y); g.rotate(a); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.11; g.beginPath(); g.moveTo(-0.09, -0.17); g.lineTo(0.09, 0); g.lineTo(-0.09, 0.17); g.stroke(); g.restore(); }
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
    const top = new T.Mesh(new T.PlaneGeometry(COLS, ROWS).rotateX(-H), new T.MeshLambertMaterial({ map: tx })); top.receiveShadow = true; top.own = 1; M.add(top);
    const out = new T.Mesh(new T.PlaneGeometry(70, 60).rotateX(-H), new T.MeshLambertMaterial({ color: L.out })); out.position.y = -0.03; out.receiveShadow = true; out.own = 1; M.add(out);
    const props = [], put = (f, x, z, s = 1, a = 0) => props.push(...f.map(([q, c, p = [0, 0, 0], r = [0, 0, 0], k = 1]) => { const e = new T.Object3D(); e.position.set(...p); e.rotation.set(...r); typeof k === 'number' ? e.scale.setScalar(k) : e.scale.set(...k); const h = new T.Object3D(); h.position.set(x, 0, z); h.rotation.y = a; h.scale.setScalar(s); h.add(e); h.updateMatrixWorld(true); const gg = (q.index ? q.toNonIndexed() : q.clone()).applyMatrix4(e.matrixWorld); return [gg, c]; }));
    const ex = X(b.way[0][0]);
    for (let i = 0; i < 420; i++) { const x = (R() - 0.5) * (i % 2 ? 11 : 32), z = (R() - 0.5) * (i % 2 ? 15 : 26); if (Math.abs(x) < COLS / 2 + 0.55 && z > -ROWS / 2 - 0.6 && z < ROWS / 2 + 0.75) continue; if (Math.abs(x - ex) < 0.9 && z < 0) continue; const k = R(); put(k < 0.62 ? tree(0.8 + R() * 0.5, ...L.tree) : k < 0.85 ? bush(L.bush) : rock, x, z, 0.9 + R() * 0.3, R() * 6); }
    // stone gate where balloons come in
    put([[box(0.24, 1.1, 0.34), STONE, [-0.6, 0.55, 0]], [box(0.24, 1.1, 0.34), STONE, [0.6, 0.55, 0]], [box(1.6, 0.26, 0.4), STONE2, [0, 1.2, 0]], [box(0.95, 0.95, 0.1), 0x241a3a, [0, 0.5, -0.1]], [cone(0.12, 0.3, 6), 0xd62a3c, [-0.6, 1.48, 0]], [cone(0.12, 0.3, 6), 0xd62a3c, [0.6, 1.48, 0]]], ex, -ROWS / 2 - 0.28);
    const pm = mesh(bake(props)); pm.receiveShadow = true; pm.own = 1; M.add(pm);
    const [cx, cy] = b.way[b.way.length - 1]; const k = this.keep = mesh(G('keep', () => KEEP)); k.receiveShadow = true; k.position.set(X(cx), 0, Z(cy)); M.add(k); this.scene.add(M);
  }
  /* fit the whole map inside the free part of the screen */
  resize(w, h, r) {
    const dpr = Math.min(2, devicePixelRatio || 1) * this.quality, key = [w, h, r.x, r.y, r.w, r.h, dpr].join(); if (key === this.key) return; this.key = key; this.w = w; this.h = h;
    this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); const c = this.cam; c.aspect = w / h; c.clearViewOffset(); c.updateProjectionMatrix();
    const tilt = 0.6, dir = new T.Vector3(0, Math.cos(tilt), Math.sin(tilt)), pts = []; for (const x of [-COLS / 2 - 0.04, COLS / 2 + 0.04]) for (const z of [-ROWS / 2 - 0.05, ROWS / 2 + 0.05]) pts.push([x, 0, z]); pts.push([0, 0.55, -ROWS / 2]);
    let lo = 6, hi = 70, bb; const measure = d => { c.position.copy(dir).multiplyScalar(d); c.lookAt(0, 0, 0); c.updateMatrixWorld(); let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const p of pts) { this.tmp.set(...p).project(c); const x = (this.tmp.x + 1) / 2 * w, y = (1 - this.tmp.y) / 2 * h; a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, y); f = Math.max(f, y); } return { x: a, y: e, w: b - a, h: f - e }; };
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; bb = measure(m); bb.w > r.w || bb.h > r.h ? lo = m : hi = m; } bb = measure(hi);
    c.setViewOffset(w, h, bb.x + bb.w / 2 - (r.x + r.w / 2), bb.y + bb.h / 2 - (r.y + r.h / 2), w, h); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.home = c.position.clone();
  }
  project(c, r, y = 0) { const v = this.tmp.set(X(c), y, Z(r)).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  tileAt(x, y) { this.ray.setFromCamera(new T.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.cam); const p = this.ray.ray.intersectPlane(this.flat, new T.Vector3()); return p ? { c: Math.floor(p.x + COLS / 2), r: Math.floor(p.z + ROWS / 2) } : { c: -1, r: -1 }; }
  setGhost(g) {
    const k = g && g.k; if (this.gk !== k) { if (this.ghost) this.scene.remove(this.ghost); this.ghost = null; if (k) { this.ghost = towerModel(k, 0); this.scene.add(this.ghost); } this.gk = k; } this.gh = g;
    if (g) { this.ghost.position.set(X(g.c), 0.12, Z(g.r)); this.spot.position.set(X(g.c), 0.03, Z(g.r)); this.spot.material.color.set(g.ok ? 0x35e05a : 0xff3b3b); }
  }
  spray(x, y, z, col, n, v = 2.4, s = 1) { for (let i = 0; i < n; i++) { if (this.bits.length >= this.BITS) this.bits.shift(); const a = Math.random() * 6.28, u = Math.random(); this.bits.push({ x, y, z, vx: Math.cos(a) * v * u, vy: 1.4 + Math.random() * v, vz: Math.sin(a) * v * u, t: 0, life: 0.35 + Math.random() * 0.3, col, s: s * (0.6 + Math.random() * 0.8) }); } }
  bolt(a, b, col, th, life, jag = 0) {
    const p = [], N = jag ? 6 : 1; let q = a; for (let i = 1; i <= N; i++) { const u = i / N, e = i < N ? jag : 0, n = a.map((v, j) => v + (b[j] - v) * u + (Math.random() - 0.5) * e * (j === 1 ? 1 : 2)), v = new T.Vector3(n[0] - q[0], n[1] - q[1], n[2] - q[2]), o = new T.Object3D(); o.position.set((q[0] + n[0]) / 2, (q[1] + n[1]) / 2, (q[2] + n[2]) / 2); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize()); o.scale.set(1, v.length(), 1); o.updateMatrix(); p.push(new T.CylinderGeometry(th, th, 1, 6).applyMatrix4(o.matrix)); q = n; }
    const M = this.boltM || (this.boltM = {}), o = new T.Mesh(T.mergeGeometries(p), M[col] || (M[col] = new T.MeshBasicMaterial({ color: col }))); this.scene.add(o); this.shots.push({ o, t: 0, life, zap: 1 });
  }
  shoot(f) {
    if (f.k === 'tack') { for (let i = 0; i < 12; i++) { const q = i * 0.524, x = gx(f.x), z = gz(f.y); this.bits.push({ x, y: 0.55, z, vx: Math.cos(q) * f.R * 5, vy: 0.9, vz: Math.sin(q) * f.R * 5, t: 0, life: 0.2, col: 0xf4f7ff, s: 1.3 }); } while (this.bits.length > this.BITS) this.bits.shift(); return; }
    if (f.k === 'fan') { const q = Math.atan2(f.ty - f.y, f.tx - f.x); for (let i = 0; i < 16; i++) { const e = q + (Math.random() - 0.5) * 1.5, v = 4 + Math.random() * 3; this.bits.push({ x: gx(f.x), y: 0.8, z: gz(f.y), vx: Math.cos(e) * v, vy: 1 + Math.random(), vz: Math.sin(e) * v, t: 0, life: 0.35, col: 0xd8f1ff, s: 1.6 }); } while (this.bits.length > this.BITS) this.bits.shift(); return; }
    if (f.k === 'laser') { const p = [gx(f.x), 0.76, gz(f.y)], e = [gx(f.tx), 0.7, gz(f.ty)]; this.bolt(p, e, 0xff2d62, 0.055, 0.13); this.bolt(p, e, 0xffd9e4, 0.022, 0.13); return; }
    if (f.k === 'sniper') { const e = [gx(f.tx), 0.7, gz(f.ty)]; this.bolt([gx(f.x), 1.05, gz(f.y)], e, 0xfff6c8, 0.018, 0.09); this.spray(...e, 0xffe27a, 8, 2.4); return; }
    if (f.also) for (const [x, y] of f.also) this.bolt([gx(f.tx), 0.7, gz(f.ty)], [gx(x), 0.7, gz(y)], 0xf3d2ff, 0.028, 0.16, 0.12);
    const a = [gx(f.x), 0.7, gz(f.y)], b = [gx(f.tx), 0.7, gz(f.ty)];
    if (f.k === 'zapper') { a[1] = 1.0; const p = []; let q = a; for (let i = 1; i <= 6; i++) { const u = i / 6, e = i < 6 ? 0.16 : 0, n = [a[0] + (b[0] - a[0]) * u + (Math.random() - 0.5) * e * 2, a[1] + (b[1] - a[1]) * u + (Math.random() - 0.5) * e, a[2] + (b[2] - a[2]) * u + (Math.random() - 0.5) * e * 2], v = new T.Vector3(n[0] - q[0], n[1] - q[1], n[2] - q[2]), o = new T.Object3D(); o.position.set((q[0] + n[0]) / 2, (q[1] + n[1]) / 2, (q[2] + n[2]) / 2); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize()); o.scale.set(1, v.length(), 1); o.updateMatrix(); p.push(new T.CylinderGeometry(0.035, 0.035, 1, 5).applyMatrix4(o.matrix)); q = n; } const o = new T.Mesh(T.mergeGeometries(p), this.zapM || (this.zapM = new T.MeshBasicMaterial({ color: 0xf3d2ff }))); this.scene.add(o); this.shots.push({ o, t: 0, life: 0.14, zap: 1 }); this.spray(...b, 0xd9a0ff, 7, 2); return; }
    const o = mesh(G('shot' + f.k, () => f.k === 'popper' ? [[cyl(0.025, 0.025, 0.34, 6), 0xf4ead2, [0, 0, 0], [0, 0, H]], [cone(0.06, 0.14, 8), 0xffffff, [0.2, 0, 0], [0, 0, -H]]] : f.k === 'boomer' ? [[ball(0.12, 12), 0x23273a]] : f.k === 'poison' ? [[ball(0.12, 10), 0x7dff3a]] : [[new T.OctahedronGeometry(0.11), 0xd6f4ff]]), mat, false);
    o.rotation.y = -Math.atan2(b[2] - a[2], b[0] - a[0]); this.scene.add(o); this.shots.push({ o, a, b, t: 0, life: f.k === 'popper' ? 0.1 : 0.17, arc: f.k === 'boomer' || f.k === 'poison' ? 0.5 : 0, k: f.k });
  }
  draw(dt, ui = {}) {
    const b = this.b, S = this.scene, t = b.t, now = performance.now() / 1000, o = this.o;
    /* towers */
    const live = new Set();
    for (const w of b.towers) {
      const id = w.c + ',' + w.r, key = w.k + lvl(w); live.add(id); let m = this.towers.get(id);
      if (!m || m.key !== key) { if (m) S.remove(m); const up = !!m; m = towerModel(w.k, lvl(w)); m.key = key; m.big = (w.u || '').length > 2 ? 1.1 : 1; m.born = now; m.position.set(X(w.c), 0, Z(w.r)); m.head.rotation.y = -(w.a || 0); S.add(m); this.towers.set(id, m); this.spray(m.position.x, 0.2, m.position.z, up ? GOLD : 0xffffff, up ? 18 : 12, 1.8, 1.2); }
      const e = Math.min(1, (now - m.born) / 0.28), q = 1 + Math.sin(e * Math.PI) * 0.25 - (1 - e) * 0.5; m.scale.set(1, 1, 1).multiplyScalar(q * 1.12 * m.big); m.scale.y *= 1 + Math.sin(e * Math.PI) * 0.15;
      const h = m.head; if (w.k === 'tack') { h.rotation.y += dt * (1 + 9 * Math.max(0, 1 - (t - (w.shot || -9)) / 0.3)); } else if (w.k === 'poison') h.position.y = Math.sin(now * 5) * 0.012; else if (w.k === 'banner') h.position.y = Math.abs(Math.sin(now * 5)) * 0.09; else if (w.k === 'goldie') h.rotation.y = now * 2.4; else if (w.k === 'frosty') { h.rotation.y = now * 1.2; h.position.y = Math.sin(now * 2.5) * 0.04; } else { let d = -(w.a || 0) - h.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); h.rotation.y += d * Math.min(1, dt * 22); const k = Math.max(0, 1 - (t - (w.shot || -9)) / 0.16); h.position.set(-Math.cos(h.rotation.y) * k * 0.09, 0, Math.sin(h.rotation.y) * k * 0.09); if (w.k === 'zapper') { h.position.set(0, 0, 0); h.scale.setScalar(1 + k * 0.12); } }
    }
    for (const [id, m] of this.towers) if (!live.has(id)) { S.remove(m); this.towers.delete(id); this.spray(m.position.x, 0.3, m.position.z, GOLD, 12); }
    /* balloons */
    const ids = new Set(); let nb = 0; const a = Math.min(1, ui.alpha || 0);
    for (const m of b.mons) {
      ids.add(m.id); let v = this.mons.get(m.id); const spd = MONSTERS[m.k].spd * (b.tw.spd || 1) * (m.cold > t ? m.slow || 0.5 : 1), p = b.pos(Math.min(b.len, m.d + spd * DT * a)), side = ((m.id % 3) - 1) * (m.k === 'boss' ? 0 : 0.13), x = gx(p.x), z = gz(p.y) + side;
      if (!v) { const tier = Math.min(5, Math.floor(Math.log(m.max / MONSTERS[m.k].hp / 1.3) / 0.45)); v = mesh(m.k === 'goo' ? G('goo' + Math.max(0, tier), () => BALLOON.goo(Math.max(0, tier))) : G(m.k, BALLOON[m.k]), gloss); v.position.set(x + side, 0, z); v.kind = m.k; v.tint = m.k === 'goo' ? TIER[Math.max(0, tier)] : { runner: 0xff7a1a, camo: 0x5d7a3a, brute: 0x707a94, boss: 0xd62a3c }[m.k]; v.yaw = -H; v.hp = m.hp; S.add(v); this.mons.set(m.id, v); }
      const f = 1 - Math.exp(-dt * 16), ox = v.position.x, oz = v.position.z; v.position.x += (x + side - ox) * f; v.position.z += (z - oz) * f; v.position.y = 0.05 + Math.sin(now * 3 + m.id) * 0.05;
      const n = b.pos(Math.min(b.len, m.d + 0.35)), ya = -Math.atan2(n.y - p.y, n.x - p.x || 1e-4); let d = ya - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (n.x !== p.x || n.y !== p.y) v.yaw += d * Math.min(1, dt * 9); v.rotation.set(0, v.yaw, Math.sin(now * 2.6 + m.id) * 0.07);
      if (m.hp < v.hp) { v.pop = now; v.hp = m.hp; } const k = Math.max(0, 1 - (now - (v.pop || -9)) / 0.14); v.scale.setScalar((m.k === 'boss' ? 1.12 : 1.08) * (1 + k * 0.18));
      const hid = m.k === 'camo' && m.seen < t, c = hid ? ghosty : m.cold > t ? cold : m.toxT > t ? sick : gloss; if (v.material !== c) { v.material = c; v.castShadow = !hid; }
      if (m.k === 'goo') { const z = Math.max(0, Math.min(5, Math.floor(Math.log(m.hp / MONSTERS.goo.hp / 1.3) / 0.45))); if (z !== v.tier) { if (v.tier !== undefined) this.spray(v.position.x, 0.75, v.position.z, v.tint, 5, 1.8); v.tier = z; v.geometry = G('goo' + z, () => BALLOON.goo(z)); v.tint = TIER[z]; } }
      if (m.hp < m.max && nb < this.BAR && (m.k === 'boss' || now - (v.pop || -9) < 0.6)) { const w = m.k === 'boss' ? 1 : 0.62, y = { goo: 1.2, runner: 1.12, camo: 1.25, brute: 1.6, boss: 1.75 }[m.k], q = Math.max(0.02, m.hp / m.max); o.quaternion.copy(this.cam.quaternion); o.position.set(v.position.x, y, v.position.z); o.scale.set(w + 0.07, 0.17, 1); o.updateMatrix(); this.barA.setMatrixAt(nb, o.matrix); o.position.x -= w * (1 - q) / 2; o.scale.set(w * q, 0.1, 1); o.updateMatrix(); this.barB.setMatrixAt(nb, o.matrix); this.barB.setColorAt(nb, this.col.set(m.src >= 0 ? 0xff4a4a : 0x4fe05a)); nb++; }
    }
    for (const [id, v] of this.mons) if (!ids.has(id)) { S.remove(v); this.mons.delete(id); this.spray(v.position.x, 0.75, v.position.z, v.tint, v.kind === 'boss' ? 46 : v.kind === 'brute' ? 22 : 11, v.kind === 'boss' ? 4.5 : 2.6, v.kind === 'boss' ? 1.8 : 1.1); }
    this.barA.count = this.barB.count = nb; this.barA.instanceMatrix.needsUpdate = this.barB.instanceMatrix.needsUpdate = true; if (this.barB.instanceColor) this.barB.instanceColor.needsUpdate = true;
    /* new things that happened */
    for (const f of b.fx) if (!this.seen.has(f)) { this.seen.add(f); if (t - f.t > 0.3) continue; if (f.k === 'ouch') { this.shake = 0.35; this.spray(this.keep.position.x, 1, this.keep.position.z, 0xff4a4a, 16, 3); } else if (f.tx !== undefined && this.shots.length < 50) this.shoot(f); if (ui.on) ui.on(f); }
    this.shots = this.shots.filter(s => { s.t += dt; const u = s.t / s.life; if (u >= 1) { S.remove(s.o); if (s.zap) s.o.geometry.dispose(); else if (s.k === 'boomer') { this.spray(...s.b, 0xff9a2e, 12, 2.6, 1.6); this.spray(...s.b, 0x55597a, 6, 1.6, 1.8); } else if (s.k === 'poison') this.spray(...s.b, 0x8dff4a, 12, 2.2, 1.4); else if (s.k === 'frosty') this.spray(...s.b, 0xe4f8ff, 9, 2, 1.2); return false; } if (!s.zap) s.o.position.set(s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u + Math.sin(u * Math.PI) * s.arc, s.a[2] + (s.b[2] - s.a[2]) * u); return true; });
    this.bits = this.bits.filter(q => (q.t += dt) < q.life); let i = 0; o.quaternion.identity(); for (const q of this.bits) { q.vy -= 9 * dt; q.x += q.vx * dt; q.y = Math.max(0.05, q.y + q.vy * dt); q.z += q.vz * dt; o.position.set(q.x, q.y, q.z); o.scale.setScalar(q.s * (1 - q.t / q.life) * 1.5); o.updateMatrix(); this.bitMesh.setMatrixAt(i, o.matrix); this.bitMesh.setColorAt(i++, this.col.set(q.col)); } this.bitMesh.count = i; this.bitMesh.instanceMatrix.needsUpdate = true; this.bitMesh.instanceColor.needsUpdate = true;
    /* build helpers */
    let n = 0; if (ui.picking) for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (b.free(c, r)) { o.position.set(X(c), 0.02, Z(r)); o.scale.setScalar(1); o.updateMatrix(); this.tiles.setMatrixAt(n++, o.matrix); } this.tiles.count = n; this.tiles.visible = n > 0; this.tiles.instanceMatrix.needsUpdate = true;
    const g = this.gh, q = g || ui.sel, R = q ? Math.min(9, b.range(g ? { k: g.k } : q)) : 0; this.spot.visible = !!g || !!this.force; if (this.ghost) this.ghost.visible = !!g;
    this.disc.visible = this.rim.visible = R > 0.5; if (R > 0.5) for (const m of [this.disc, this.rim]) { m.position.set(X(q.c), m === this.rim ? 0.05 : 0.04, Z(q.r)); m.scale.setScalar(R); m.material.color.set(g && !g.ok ? 0xff6a6a : 0xffffff); }
    if (this.keep) { this.shake = Math.max(0, this.shake - dt); this.keep.position.x = X(b.way[b.way.length - 1][0]) + Math.sin(now * 60) * this.shake * 0.18; this.keep.scale.set(0.9, b.dead ? 0.32 : 0.9, 0.9); }
    this.r.render(S, this.cam);
  }
  /* small pictures of each model for the cards */
  icons(px = 168) {
    const out = {}, S = new T.Scene(), c = new T.PerspectiveCamera(24, 1, 0.1, 20); S.add(new T.HemisphereLight(0xffffff, 0xb0a080, 2.3)); const d = new T.DirectionalLight(0xfff0d2, 2.8); d.position.set(-2, 5, 4); S.add(d);
    const r = this.r, pr = r.getPixelRatio(), sz = r.getSize(new T.Vector2()); r.setPixelRatio(1); r.setSize(px, px, false); r.setClearColor(0, 0);
    const cv = document.createElement('canvas'); cv.width = cv.height = px; const g = cv.getContext('2d');
    for (const k of [...Object.keys(TOWER), ...Object.keys(BALLOON)]) {
      const o = TOWER[k] ? towerModel(k, 0) : new T.Mesh(k === 'goo' ? G('goo0', () => BALLOON.goo(0)) : G(k, BALLOON[k]), gloss); if (o.head) o.head.rotation.y = 0.5; o.rotation.y = TOWER[k] ? -0.95 : k === 'boss' ? -0.75 : -1.05; S.add(o);
      const [y, z] = { popper: [0.42, 2.7], boomer: [0.42, 2.7], scout: [0.68, 3.3], frosty: [0.52, 2.9], zapper: [0.6, 3.1], tack: [0.42, 2.6], poison: [0.5, 2.8], sniper: [0.6, 3.2], laser: [0.48, 2.7], fan: [0.58, 3], banner: [0.62, 3.2], goldie: [0.58, 3], goo: [0.62, 2.3], runner: [0.68, 2.2], camo: [0.62, 2.4], brute: [0.75, 3], boss: [0.9, 4.1] }[k]; c.position.set(0, y + 0.95 * z / 2.7, z); c.lookAt(0, y, 0); r.render(S, c); g.clearRect(0, 0, px, px); g.drawImage(r.domElement, 0, 0); out[k] = cv.toDataURL(); S.remove(o);
    }
    r.setPixelRatio(pr); r.setSize(sz.x, sz.y, false); this.key = ''; return out;
  }
}
function i2(v, L) { return v < 0.6 ? L.dot : 'rgba(255,255,255,.28)'; }
