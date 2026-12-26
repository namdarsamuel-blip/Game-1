/* The six courses. Points are smoothed into winding tracks; balloons go from the first point to the last. */
export const COLS = 7, ROWS = 8;
// ponds: middle x and y, then how wide and how tall. Only the ship and the sea god can stand there
const M = (name, pts, ponds) => ({ name, pts, ponds });
export const MAPS = [
  M('Meadow', [[1.5, -0.6], [1.5, 0.9], [3.4, 1.55], [5.5, 1.5], [5.9, 2.9], [4.3, 3.7], [1.9, 3.75], [1.05, 5.1], [2.6, 6.2], [4.4, 5.75], [5.8, 6.6]], [[5.75, 4.75, 1.15, 0.8], [1.25, 2.5, 1.15, 0.8]]),
  M('Canyon', [[5.6, -0.6], [5.6, 1.1], [4, 1.9], [1.8, 1.4], [1, 2.9], [2.5, 4.05], [4.9, 3.75], [6, 5.1], [4.9, 6.7], [2.9, 6.1], [1.3, 6.8]], [[4.5, 5.25, 0.75, 0.75], [6, 2.75, 0.75, 0.75]]),
  M('Snowfall', [[1.1, -0.6], [1, 2.5], [1.15, 5.6], [2.6, 7], [4.8, 6.9], [6, 5.3], [6, 2.9], [4.9, 1.15], [3.1, 1.6], [2.75, 3.3], [3.8, 4.5]], [[4.25, 2.75, 0.95, 0.95], [3, 5.75, 0.75, 0.75]]),
  M('Beach', [[3.5, -0.6], [3.3, 0.9], [1.4, 1.7], [1.5, 3.2], [3.5, 4.1], [5.5, 5], [5.6, 6.5], [3.6, 7.05], [1.4, 6.4], [1.5, 5], [3.5, 4.1], [5.4, 3.2], [5.6, 1.6]], [[3.5, 5.5, 0.75, 0.75], [3.25, 2.5, 1.15, 0.8]]),
  M('Lagoon', [[1.1, -0.6], [1, 2], [1.05, 5.4], [2.2, 6.75], [3.35, 5.4], [3.4, 2.7], [4.6, 1.1], [5.95, 2.7], [5.9, 6.3]], [[4.75, 3.5, 0.75, 1.05], [2.5, 1.25, 0.8, 1.15]]),
  M('Garden', [[5.9, -0.6], [5.6, 0.95], [3.4, 1], [1.2, 1.4], [1.2, 2.9], [3.2, 3.2], [5.2, 3.2], [6, 4.5], [4.8, 5.6], [2.7, 5.1], [1.1, 5.8], [1.7, 7], [3.6, 7]], [[1, 4.25, 0.75, 0.75], [5.5, 7, 1.15, 0.8]]),
].map(m => {
  const P = m.pts, line = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 14; k++) { const t = k / 14, q = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); line.push([q(0), q(1)]); } } line.push(P[P.length - 1]);
  // even steps along the track, so finding a spot on it is instant
  const step = 0.1, even = [line[0]]; let left = step; for (let i = 1; i < line.length; i++) { let [x, y] = line[i - 1]; const [u, v] = line[i]; let l = Math.hypot(u - x, v - y); while (l >= left) { x += (u - x) * left / l; y += (v - y) * left / l; even.push([x, y]); l = Math.hypot(u - x, v - y); left = step; } left -= l; }
  return { ...m, line: even, step, len: (even.length - 1) * step };
});
export const PLACES = MAPS.map(m => m.name);
