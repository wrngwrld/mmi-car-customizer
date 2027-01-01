// The RS 3's front and rear (8V, 2017). Outlines [z, y] of one side, measured on photos from both sides of the Sportback and of the saloon.
import { at, even, norm, within } from './kit.mjs';
import { quattro, quattroWidth, round } from './logo.mjs';
import { corner } from './pieces.mjs';
import { S3F } from './s3_front.mjs';

const fade = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const RS3F = {
  zone: { top: [[0.592, 0.638], [0.7, 0.654], [0.89, 0.672], [1.05, 0.681], [1.118, 0.68], [1.165, 0.648], [1.188, 0.61]], bottom: [[0.528, 0.43], [0.585, 0.404], [0.64, 0.373], [0.69, 0.355], [0.925, 0.357], [1.1, 0.355], [1.212, 0.35]] },
  slot: [[0.768, 0.645], [0.843, 0.654], [0.795, 0.545], [0.78, 0.532], [0.722, 0.533]],
  mouth: [[0.876, 0.654], [1.121, 0.662], [1.134, 0.412], [0.914, 0.42], [0.822, 0.486]],
  gill: [[1.157, 0.616], [1.172, 0.602], [1.194, 0.4], [1.167, 0.412]],
  band: [0.462, 0.523], row: 0.052, pitch: 0.075,
};
export function rs3Front(C, K, F = RS3F) {
  const { tone, trim } = C, { smooth, surf } = C.front, paint = C.paint(), gx = (z, y) => at(S3F.gx, y) + S3F.curve * z * z, w = (y) => at(S3F.hw, y);
  // the grille: dark behind, honeycomb, the frame's broad lower part with the script
  { const ys = [0.445, 0.6, 0.75, 0.88, 0.955, 1.03], zs = [-1, -0.6, -0.25, 0, 0.25, 0.6, 1]; for (let j = 0; j + 1 < ys.length; j++) { const row = (y) => zs.map((t) => [gx(t, y) + 0.06, y, t * (w(y) + 0.03)]); K.strip(338, row(ys[j]), row(ys[j + 1]), [-1, -0.2, 0], [-1, -0.2, 0], tone(0.03)); } }
  {
    K.combRS({ inside: (z, y) => Math.abs(z) < w(y) + 0.022 && y > F.band[1] - 0.03 && y < 1.04 && !(Math.abs(z) < 0.195 && y > 0.872 && y < 0.985), X: (z, y) => gx(z, y) + 0.006, pitch: F.pitch, row: F.row, box: [-0.675, 0.5, 0.66, 1.04], uv: trim(0.8), wall: tone(0.05), n: [-0.97, -0.2, 0], inner: [-0.97, -0.2, 0], sides: [1] }); }
  // a dark wall between honeycomb and back, all along the frame: from the side one would see the paint behind it
  { const O = [[0, 1.036], [0.25, 1.036], [w(1.03), 1.034], ...[1, 0.965, 0.93, 0.88, 0.8, 0.7, 0.6, 0.5].map((y) => [w(y) + 0.024, y])], row = (d, e) => O.map(([z, y], i) => [gx(z, y) + d, y + (i < 3 ? e : 0), z + (i > 1 ? e : 0)]);
    K.sheet(338, [row(-0.018, 0), row(0.066, 0.008)], tone(0.02), { face: -1, flat: () => [-0.97, -0.24, 0] }); }
  const alu = trim(0.8);
  { const n = 25, zs = (y) => Array.from({ length: n }, (_, i) => (i / (n - 1) * 2 - 1) * (w(y) + 0.012)), row = (y, d) => zs(y).map((z) => [gx(z, y) + d, y, z]), N = (u) => (i) => [-1, u, 0.38 * zs(0.5)[i]];
    K.strip(336, row(F.band[1], 0.004), row(F.band[1] - 0.006, -0.012), N(0.9), N(0.25), alu); K.strip(336, row(F.band[1] - 0.006, -0.012), row(F.band[0] - 0.01, -0.014), N(0.12), N(-0.05), alu); K.strip(338, row(F.band[1], 0.004), row(F.band[1] - 0.004, 0.05), [-0.2, 1, 0], [-0.2, 1, 0], tone(0.05));
    const h = 0.0262, W = quattroWidth(h), y0 = 0.483, on = (a, b) => { const z = 0.01 - W / 2 + a, y = y0 + b; return [[gx(z, y) - 0.014, y, z], norm([-1, 0.1, 0.38 * z])]; };
    quattro(on, h, (V, T) => K.list.push({ mat: 338, p: V.map((v) => v[0]), n: V.map((v) => v[1]), uv: V.map(() => tone(0.06)), tri: T })); }
  // the bumper's side: hollows towards the upright slots, a shelf below that comes forward
  const L = (a, b, y) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), sl = (y) => L([0.722, 0.533], [0.768, 0.645], y), sr = (y) => L([0.79, 0.54], [0.843, 0.654], y), g0 = (y) => L([1.134, 0.412], [1.121, 0.662], y), g1 = (y) => L([1.167, 0.412], [1.157, 0.616], y), g2 = (y) => L([1.194, 0.4], [1.172, 0.602], y);
  const relief = (z, y) => {
    let d = 0; if (y > 0.534) { const k = fade(0.534, 0.6, y); if (z < (sl(y) + sr(y)) / 2) d = 0.028 * k * Math.max(0, Math.min(1, (z - 0.6 + (0.638 - y) * 0.3) / (sl(y) - 0.6 + (0.638 - y) * 0.3))); }
    if (z > g0(y) && z < (g1(y) + g2(y)) / 2) d = 0.028 * Math.min(1, (z - g0(y)) / (g1(y) - g0(y))) * fade(0.375, 0.42, y);
    const shelf = 0.03 * (1 - fade(0.345, 0.45 - 0.03 * fade(0.8, 0.92, z), y)) * fade(0.53, 0.66, z) * (1 - fade(1.15, 1.215, z));
    return d + 0.006 - shelf;
  };
  const T = F.zone.top, B = F.zone.bottom, edge = (z, y) => { const top = at(T, z), k = fade(0, 0.012, top - y); return k; }, X = (z, y) => smooth(z, y) + relief(z, y) * edge(z, y);
  const holes = [F.slot, F.mouth, F.gill].map((o, i) => round([[(o[0][0] + o.at(-1)[0]) / 2, (o[0][1] + o.at(-1)[1]) / 2], ...o, [(o[0][0] + o.at(-1)[0]) / 2, (o[0][1] + o.at(-1)[1]) / 2]], [0.012, 0.02, 0.008][i], 3).slice(0, -1));
  K.panel(336, T, B, X, paint, { cols: 52, rows: 22, holes });
  K.well(holes[0], X, { deep: 0.09, narrow: 0.9, wall: tone(0.06), back: tone(0.02) }); K.well(holes[2], X, { deep: 0.07, narrow: 0.9, wall: tone(0.06), back: tone(0.02) }); K.well(holes[1], X, { deep: 0.085, narrow: 0.95, rim: tone(0.12), wall: tone(0.07), back: tone(0.02) });
  { const M = holes[1], c = [0.98, 0.53], small = M.map(([z, y]) => [c[0] + (z - c[0]) * 1.09, c[1] + (y - c[1]) * 1.09]); K.combRS({ inside: within(small), X: (z, y) => smooth(z, y) + 0.04, pitch: 0.062, row: 0.046, w: 0.0036, box: [0.78, 0.38, 1.18, 0.7], uv: trim(0.8), wall: tone(0.04), n: [-0.97, -0.2, 0], inner: [-0.97, -0.2, 0], deep: 0.02 }); }
  // the blade all along the lower edge, a second one below its outer part
  const crease = [[0, 0.424], [0.3, 0.424], [0.45, 0.4235], ...B], zs = [0, 0.1, 0.2, 0.3, 0.4, 0.47, 0.528, 0.56, 0.585, 0.612, 0.64, 0.665, 0.69, 0.75, 0.82, 0.9, 1, 1.08, 1.14, 1.18, 1.212], out = (z) => 0.05 - 0.044 * fade(1.12, 1.215, z), y3 = [[0, 0.383], [0.2, 0.38], [0.35, 0.371], [0.5, 0.36], [0.62, 0.35], [0.72, 0.346], [1.0, 0.344], [1.212, 0.343]];
  const row = (y, d) => zs.map((z) => [smooth(z, Math.min(y(z), 0.6)) - d(z), y(z), z]), c0 = (z) => at(crease, z), sh = (z) => 0.03 * fade(0.53, 0.66, z) * (1 - fade(1.15, 1.215, z)), v3 = (z) => at(y3, z);
  const gap = (z) => Math.max(v3(z) + 0.002, c0(z) - 0.012 - 0.03 * (1 - fade(0.5, 0.69, z)));
  K.sheet(336, [row(c0, (z) => sh(z) - 0.004), row((z) => (c0(z) + gap(z)) / 2, (z) => sh(z) * 0.6 - 0.024), row(gap, (z) => sh(z) * 0.5 - 0.03)], trim(0.15), { face: -1 });
  K.sheet(336, [row(gap, (z) => sh(z) * 0.5 - 0.03), row((z) => v3(z) + 0.001, (z) => out(z) - 0.012), row(v3, (z) => out(z))], trim(0.15), { face: -1, flat: (s, j, i) => norm([-0.35, 1, 0.1 * s]) });
  K.sheet(336, [row(v3, (z) => out(z)), row((z) => v3(z) - 0.012, (z) => out(z) + 0.004), row((z) => v3(z) - 0.024, (z) => out(z) - 0.012)], paint, { face: -1 });
  K.sheet(338, [row((z) => v3(z) - 0.024, (z) => out(z) - 0.012), row((z) => v3(z) - 0.026, (z) => out(z) - 0.06)], tone(0.04), { flat: () => [-0.2, -1, 0] });
  { const e = zs.filter((z) => z > 0.68), r = (y, d) => e.map((z) => [smooth(z, 0.36) - d(z), y(z), z]), low = (z) => 0.302 - 0.02 * fade(0.95, 1.2, z) + 0.02 * (1 - fade(0.68, 0.76, z)), o = (z) => 0.03 * fade(0.68, 0.76, z) - 0.03 * fade(1.12, 1.215, z); K.sheet(336, [r((z) => v3(z) - 0.025, (z) => o(z) - 0.004), r((z) => v3(z) - 0.030, o), r((z) => (v3(z) + low(z)) / 2 - 0.01, (z) => o(z) * 0.9), r(low, (z) => o(z) * 0.6)], paint, { face: -1 }); K.sheet(338, [r(low, (z) => o(z) * 0.6), r((z) => low(z) + 0.004, (z) => -0.3)], tone(0.02), { flat: () => [0, -1, 0] }); }
  { const z = 1.212, p = (z_, y) => [X(z_, y), y, z_], b = (y, d) => [smooth(z, 0.343) - d, y, z]; corner(C, K, [p(1.2046, 0.43), p(1.208, 0.39), p(1.2118, 0.352), b(0.343, out(z)), b(0.331, out(z) + 0.004), b(0.319, out(z) - 0.012), [smooth(z, 0.36), 0.284, z]], { low: 0.29, keep: [0.36, 0.3], cols: 4 }); }
  K.sheet(338, [zs.map((z) => [smooth(z, 0.36) + 0.01, 0.355 - 0.03 * fade(0.3, 0.7, z), z]), zs.map((z) => [smooth(z, 0.36) + 0.5, 0.33, z])], tone(0.02), { flat: () => [0, -1, 0] });
}

/** where the RS 3's front goes round the corner to the wheel: what of Audi's goes for it */
export const RS3C = [[1.2046, 0.43], [1.34, 0.43], [1.34, 0.2], [1.2115, 0.2], [1.2115, 0.352]];
export const RS3R = { h: [[0, 2.905], [0.3, 2.89], [0.5, 2.875], [0.7, 2.845], [0.85, 2.805], [0.95, 2.755], [1.0, 2.725], [1.05, 2.675], [1.1, 2.61], [1.15, 2.53], [1.2, 2.43]], slope: 0.42, y0: 0.6, bottom: 0.375,
  top: [[0, 0.611], [0.2, 0.611], [0.4, 0.611], [0.466, 0.609], [0.49, 0.622], [0.515, 0.636], [0.56, 0.643], [0.677, 0.643], [0.823, 0.639], [0.925, 0.631], [0.996, 0.618], [1.044, 0.595], [1.068, 0.563], [1.091, 0.509], [1.108, 0.445], [1.124, 0.378]],
  low: [[0, 0.563], [0.2, 0.563], [0.4, 0.561], [0.52, 0.558], [0.537, 0.576], [0.55, 0.59], [0.573, 0.597], [0.6, 0.594], [0.68, 0.59], [0.816, 0.577], [0.88, 0.567], [0.93, 0.556], [0.97, 0.54], [1.0, 0.515], [1.03, 0.46], [1.055, 0.378]],
  open: [[0.612, 0.3], [0.622, 0.5], [0.65, 0.555], [0.7, 0.572], [0.82, 0.562], [0.875, 0.54], [0.905, 0.48], [0.915, 0.3]], pipe: { at: [0.757, 0.447], r: [0.108, 0.061] }, fins: [0.19, 0.475], gills: [[0.985, 1.05, 0.54], [0.99, 1.07, 0.472], [1.0, 1.085, 0.405]] };
export function rs3Rear(C, K, D = {}) {
  const R = { mid: [0.765, 0.45], deep: [0.55, 0.5, 0.575], fin: 0.556, split: 0.7, corner: [0.9, 0.99], ...RS3R, ...D }, { tone } = C, first = K.list.length, dy = R.dy || 0, up = (l) => l.map(([z, y]) => [z, y - dy]); if (dy) { R.top = up(R.top); R.low = up(R.low); R.bottom = Array.isArray(R.bottom) ? up(R.bottom) : R.bottom - dy; } const bot = (z) => (Array.isArray(R.bottom) ? at(R.bottom, Math.abs(z)) : R.bottom);
  const hull = R.hull || ((z, y) => at(R.h, Math.abs(z)) - R.slope * Math.max(0, R.y0 - y) - (R.curl ? R.curl[1] * Math.max(0, R.curl[0] - dy - y) ** 2 * fade(0.88, 1.03, Math.abs(z)) : 0)), split = (l, z) => { const i = l.findIndex((p) => p[0] > z); return [...even(l.slice(0, i + 1), 26), ...even(l.slice(i), 30).slice(1)]; };
  const side = (z) => fade(...R.corner, z);
  const T = split(round(R.top, 0.012, 2), R.split), L = split(round(R.low, 0.012, 2), R.split), mix = (k, d) => T.map((a, i) => { const b = L[i], z = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k; return [hull(z, y) + (d > 0.01 ? d * (1 - side(a[0])) + 0.004 * side(a[0]) : d), y, z]; });
  const gloss = (rows, t) => K.sheet(336, rows, t), ton = (t) => (j, i) => { const k = side(T[i][0]), a = t * (1 - k) + 0.09 * k; return tone(a); };
  // gloss black: a ridge above, a hollow, a ridge below
  gloss([mix(0, -0.008), mix(0.1, 0.02)], ton(0.2)); gloss([mix(0.1, 0.02), mix(0.24, 0.022)], ton(0.3)); gloss([mix(0.24, 0.022), mix(0.34, 0.002)], ton(0.06)); gloss([mix(0.34, 0.002), mix(0.72, 0.004)], ton(0.09)); gloss([mix(0.72, 0.004), mix(0.8, 0.026)], ton(0.24)); gloss([mix(0.8, 0.026), mix(0.94, 0.026)], ton(0.17)); gloss([mix(0.94, 0.026), mix(1.0, 0.0)], ton(0.04));
  // dark behind the gap between the trim and the panel
  if (R.back) K.sheet(338, [mix(1.0, -0.002), mix(1.0, -0.03), mix(0.8, -0.04)].map((r) => r.filter((p) => p[2] < 0.72)), tone(0.02), { flat: () => [0.6, -0.8, 0] });
  if (R.fill) { const paint = C.paint(), t = T.filter((a) => a[0] < 0.97), f = (k) => t.map((a) => { const e = Math.min(1, (0.97 - a[0]) / 0.15), y = a[1] + Math.max(0, R.fill - dy - a[1]) * k * e; return [hull(a[0], Math.max(y, R.y0)) - 0.006 - 0.012 * k, y, a[0]]; }); K.sheet(336, [0, 0.5, 1].map(f), paint); }
  { const paint = C.paint(); if (R.fill) { const t = T.filter((a) => a[0] > 0.93), g = (d) => t.map((a) => { const e = d * fade(bot(a[0]) + 0.01, bot(a[0]) + 0.13, a[1]); return [hull(...a) - 0.004 - e, a[1], a[0] + e * 0.12]; }); K.sheet(336, [g(0), g(0.12)], paint, { flat: (s) => [0.5, 0.25, 0.8 * s] }); }
    else if (!R.seam) { const k = (z) => Math.max(0, Math.min(1, (z - 0.95) / 0.08)), g = (o, d, u) => T.map(([z, y]) => [hull(z + o * k(z), y) - d, y + u * k(z), z + o * k(z)]); K.sheet(336, [g(0, 0.006, 0), g(0.03, 0.01, 0.006), g(0.065, 0.022, 0.012)], paint); } }
  // the panel with an opening for each pipe; its middle lies far in
  const pan = (z, y) => hull(z, y) - 0.012 - 0.1 * Math.max(0, R.y0 - y), deep = (z, y) => pan(z, y) - 0.9 * Math.max(0, R.deep[0] - y) * (1 - fade(R.deep[1], R.deep[2], z)), O = round([R.open[0], ...R.open, R.open.at(-1)].slice(1, -1), 0.03, 3);
  { const rows = [0, 0.12, 0.3, 0.55, 0.8, 1], got = K.sheet(336, rows.map((t) => L.map((b) => { const y = b[1] + (bot(b[0]) - b[1]) * t; return [deep(b[0], y), y, b[0]]; })), (j) => tone([0.03, 0.08, 0.085, 0.08, 0.075, 0.07][j])); K.cut([got[0]], O); K.cut([got[1]], O.map(([z, y]) => [-z, y])); }
  K.sheet(338, [L.map((b) => [deep(b[0], bot(b[0])), bot(b[0]), b[0]]), L.map((b) => [deep(b[0], bot(b[0])) - 0.3, bot(b[0]) + 0.012, b[0]])], tone(0.02), { flat: () => [0.3, -0.95, 0] });
  { const P = O.map(([z, y]) => [z, Math.max(y, bot(z))]), [c, cy] = R.mid, ring = (k, d) => P.map(([z, y]) => [pan(z, y) + d, y > bot(z) + 1e-6 ? cy + (y - cy) * k : y, c + (z - c) * k]); K.sheet(336, [ring(1.004, 0.001), ring(0.97, -0.012)], tone(0.14)); K.sheet(338, [ring(0.97, -0.012), ring(0.93, -0.14)], tone(0.03)); K.sheet(338, [ring(0.95, -0.14), P.map(() => [pan(c, cy) - 0.15, bot(c) - 0.004, c])], tone(0), { flat: () => [0.3, -0.95, 0] }); }
  K.pipe({ ...R.pipe, x: pan(...R.pipe.at) + 0.015, slant: -0.12, long: 0.16, tone: C.trim, rim: 0.62, body: 0.12, wide: 0.07 });
  // the fins: broad, they get narrower downwards
  for (const z of R.fins) for (const s of [1, -1]) { const f = (y, d, w, sh) => [hull(z, y) + d, y, s * (z + sh + w)], ring = (y, d0, d1, w) => [f(y, d1, w, 0), f(y, d1, -w, 0), [hull(z, y) - d0, y, s * (z - w)], [hull(z, y) - d0, y, s * (z + w)]]; K.block(336, ring(R.fin, 0.16, -0.012, 0.04), ring(bot(z) + 0.014, 0.3, -0.05, 0.037), tone(0.1), tone(0.05)); }
  // three gills in each corner
  for (const [z0, z1, y] of R.gills) for (const s of [1, -1]) { const f = (z, y_, d) => [hull(z, y_) + d, y_, s * z]; K.strip(336, [f(z0, y, -0.006), f(z1, y - 0.012, -0.004)], [f(z0 + 0.02, y + 0.012, 0.004), f(z1 - 0.012, y + 0.006, 0.008)], [0.95, 0.1, 0.2 * s], [0.95, 0.1, 0.2 * s], tone(0.2)); }
  if (dy) K.shift(first, dy);
}
