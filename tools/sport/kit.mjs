// What the S and RS models are made with: a car of Audi's as a surface to measure on, and strips and sheets of triangles.
import { readFileSync } from 'node:fs';
import { zlibSync } from '../../web/vendor/fflate.js';
import { CarFile } from '../../web/js/kzb.js';
import { MODELS } from '../../web/js/models.js';
import { atlasMasks } from '../../web/js/build.js';
import { otherBumpers } from '../../web/js/bumpers.js';
import { cutOut, tone, wider } from '../../web/js/sport.js';
import { toHalf } from '../../web/js/wheels.js';

export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
export const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** a value from a table [[at, value], ...] */
export const at = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const k = (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[i - 1][1] + k * (t[i][1] - t[i - 1][1]); } return t.at(-1)[1]; };
/** a line as n points, evenly spread */
export const even = (l, n) => { const d = [0], K = l[0].map((_, i) => i); l.forEach((p, i) => i && d.push(d[i - 1] + Math.hypot(...sub(p, l[i - 1])))); return Array.from({ length: n }, (_, k) => { const s = (d.at(-1) * k) / (n - 1); let i = 1; while (i < l.length - 1 && d[i] < s) i++; const t = (s - d[i - 1]) / (d[i] - d[i - 1] || 1); return K.map((j) => l[i - 1][j] + t * (l[i][j] - l[i - 1][j])); }); };

const SPOTS = { AU373: [360, 12], AU493: [12, 12], AU494: [12, 12], AU495: [1148, 12], AU276: [12, 12], AU426: [816, 12], AU736: [384, 12], AU370: [1232, 12], AU371: [12, 12], AU375: [12, 12], AU492: [1720, 12], AU491: [228, 12], AU496: [1720, 12] };

/** one of Audi's cars: its triangles, and where a line along x meets them */
export function carOf(id, files = 'files', kind) {
  const model = MODELS[id]; let car = new CarFile(new Uint8Array(readFileSync(`${files}/CARMENU_${id}.orig.kzb`)), model);
  // the RS4 was made before (tools/make_bumpers.mjs) and only gets its lettering here: on its own body
  if (kind === 'rs4') car = new CarFile(otherBumpers(new Uint8Array(readFileSync(`${files}/CARMENU_${id}.orig.kzb`)), model, car.image('ATLAS').img, atlasMasks(car), JSON.parse(readFileSync('web/data/rs4.json', 'utf8'))).bytes, model);
  const E = car.mesh('Exterior'), P = E.positions, spot = [...(SPOTS[kind && `${id}-${kind}`] || SPOTS[id]), 72, 12], wide = car.image('ATLAS').img.width;
  const grids = {};
  const grid = (mat, front) => grids[`${mat}${front}`] ||= (() => {
    const I = E.subs.find((s) => s.mat === mat)?.indices || [], g = new Map(), C = 0.05;
    for (let i = 0; i < I.length; i += 3) { const v = [I[i], I[i + 1], I[i + 2]]; if (front ? P[3 * v[0]] > -1.8 : P[3 * v[0]] < 1.6) continue; const z = v.map((k) => P[3 * k + 2]), y = v.map((k) => P[3 * k + 1]);
      for (let a = Math.floor(Math.min(...z) / C); a <= Math.floor(Math.max(...z) / C); a++) for (let b = Math.floor(Math.min(...y) / C); b <= Math.floor(Math.max(...y) / C); b++) { const k = `${a},${b}`; g.has(k) ? g.get(k).push(v) : g.set(k, [v]); } }
    return g;
  })();
  /** the outermost point at (z, y): {x, n} or null */
  const hit = (z, y, front, mat = 336) => {
    let r = null;
    for (const I of grid(mat, front).get(`${Math.floor(z / 0.05)},${Math.floor(y / 0.05)}`) || []) {
      const [a, q, c] = I.map((i) => [P[3 * i + 2], P[3 * i + 1], P[3 * i]]), d = (q[0] - a[0]) * (c[1] - a[1]) - (q[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-10) continue;
      const u = ((z - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, v = ((q[0] - a[0]) * (y - a[1]) - (q[1] - a[1]) * (z - a[0])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      const x = a[2] + u * (q[2] - a[2]) + v * (c[2] - a[2]); if (!r || (front ? x < r.x : x > r.x)) r = { x, n: norm([0, 1, 2].map((k) => (1 - u - v) * E.normals[3 * I[0] + k] + u * E.normals[3 * I[1] + k] + v * E.normals[3 * I[2] + k])) };
    }
    return r;
  };
  /** the car's side: how far out its skin lies at (x, y), for z > 0; null where there is none */
  const flank = new Map(); for (const s of E.subs) if ([336, 337, 338, 339].includes(s.mat)) for (let i = 0; i < s.indices.length; i += 3) {
    const v = [0, 1, 2].map((k) => { const j = 3 * s.indices[i + k]; return [P[j], P[j + 1], P[j + 2]]; }); if (Math.min(...v.map((p) => p[2])) < 0.9 || Math.min(...v.map((p) => p[1])) > 1.3) continue;
    const r = (a) => [Math.floor(Math.min(...v.map((p) => p[a])) / 0.05), Math.floor(Math.max(...v.map((p) => p[a])) / 0.05)], [x0, x1] = r(0), [y0, y1] = r(1); for (let a = x0; a <= x1; a++) for (let b = y0; b <= y1; b++) { const k = `${a},${b}`; flank.has(k) ? flank.get(k).push(v) : flank.set(k, [v]); } }
  const side = (x, y) => { let r = null; for (const [a, b, c] of flank.get(`${Math.floor(x / 0.05)},${Math.floor(y / 0.05)}`) || []) { const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(d) < 1e-10) continue; const u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, w = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d; if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue; const z = a[2] + u * (b[2] - a[2]) + w * (c[2] - a[2]); if (r === null || z > r) r = z; } return r; };
  /** where the bumper ends at the wheel arch, at the height y: [x, z] or null */
  const arch = (y, front) => { let e = null; for (let i = 0; i < 260; i++) { const x = front ? -3.5 + i * 0.005 : 3.4 - i * 0.005, z = side(x, y); if (z !== null && z > (e ? e[1] - 0.02 : 1.17)) e = [x, z]; else if (e) break; } return e; };
  /** small loose pieces, such as lettering: the middles of their triangles as text */
  const loose = {}, islands = (mat, most = 260) => loose[mat] ||= (() => {
    const I = E.subs.find((s) => s.mat === mat)?.indices || [], up = new Map(), key = (i) => [0, 1, 2].map((k) => P[3 * i + k].toFixed(4)).join(), root = (k) => { while (up.get(k) !== k) { up.set(k, up.get(up.get(k))); k = up.get(k); } return k; }, n = new Map(), out = new Set();
    for (const i of I) { const k = key(i); if (!up.has(k)) up.set(k, k); } for (let i = 0; i < I.length; i += 3) { const a = root(key(I[i])); for (const j of [1, 2]) up.set(root(key(I[i + j])), a); }
    for (let i = 0; i < I.length; i += 3) { const r = root(key(I[i])); n.set(r, (n.get(r) || 0) + 1); }
    for (let i = 0; i < I.length; i += 3) if (n.get(root(key(I[i]))) < most) out.add([0, 1, 2].map((k) => ((P[3 * I[i] + k] + P[3 * I[i + 1] + k] + P[3 * I[i + 2] + k]) / 3).toFixed(4)).join());
    return out;
  })();
  /** a texel of the paint near a place: [u, v] */
  const paintAt = (x, y, z, mat = 336) => { let b = null, d = 9; for (const i of E.subs.find((s) => s.mat === mat).indices) { const q = Math.hypot(P[3 * i] - x, P[3 * i + 1] - y, P[3 * i + 2] - z); if (q < d) { d = q; b = i; } } return [E.uvs[2 * b], E.uvs[2 * b + 1]]; };
  /** a texel of plain paint, as bright as most of the body: no shade drawn in it */
  const plain = {}, paint = (share = 0.6) => plain[share] ||= (() => {
    const { img } = car.image('ATLAS'), S = img.width, c = img.channels || 1, what = atlasMasks(car), I = E.subs.find((s) => s.mat === 336).indices, got = [];
    for (let i = 0; i < I.length; i += 3) { const u = [0, 1].map((k) => (E.uvs[2 * I[i] + k] + E.uvs[2 * I[i + 1] + k] + E.uvs[2 * I[i + 2] + k]) / 3), x = Math.floor((u[0] - Math.floor(u[0])) * S), y = Math.floor((1 - (u[1] - Math.floor(u[1]))) * S), v = []; for (const [a, b] of [[0, 0], [-5, 0], [5, 0], [0, -5], [0, 5]]) v.push(img.data[c * (((y + b + S) % S) * S + ((x + a + S) % S))]); const lo = Math.min(...v), hi = Math.max(...v); if (what[y * S + x] === 1 && hi - lo < (share < 0.3 ? 12 : 3) && lo > 8) got.push([v[0], u]); }
    got.sort((a, b) => a[0] - b[0]); if (share < 0.3) { const m = got[Math.floor(got.length * 0.6)][0] * share * 2; return got.reduce((a, b) => (Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a))[1]; } return got[Math.floor(got.length * share)][1];
  })();
  /** the reddest texel of the rear lights */
  const red = (most = 1e9) => { const { img } = car.image('ATLAS_RGB'), m = car.mesh('Exterior'), I = m.subs.find((s) => s.mat === 339).indices, S = img.width, c = img.channels; let b = null, v = -1e9;
    const at_ = (x, y) => { let r = 1e9; for (let j = -4; j <= 4; j += 2) for (let i = -4; i <= 4; i += 2) { const o = c * (((y + j + S) % S) * S + ((x + i + S) % S)); r = Math.min(r, img.data[o] - 2 * Math.max(img.data[o + 1], img.data[o + 2])); } return r; };
    for (let i = 0; i < I.length; i += 3) for (const w of [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]]) { const u = [0, 1].map((k) => w.reduce((s, x, j) => s + x * m.uvs[2 * I[i + j] + k], 0)), f = u.map((x) => x - Math.floor(x)), r = at_(Math.floor(f[0] * S), Math.floor((1 - f[1]) * S)); if (r > most) continue; if (r > v) { v = r; b = f; } } return b; };
  return { id, model, car, E, P, spot, hit, islands, side, arch, paintAt, paint, aluAt: (x, y, z) => paintAt(x, y, z, 335), red, tone: (t) => tone(spot, t, false, wide), trim: (t) => tone(spot, t, true, wide) };
}

/** collects parts: {mat, p, n, uv, tri} */
export class Parts {
  constructor() { this.list = []; }
  part(mat) { const q = { mat, p: [], n: [], uv: [], tri: [] }; this.list.push(q); return q; }
  /** all parts from number `first` on, moved up */
  shift(first, dy) { for (const q of this.list.slice(first)) q.p = q.p.map(([x, y, z]) => [x, y + dy, z]); }
  /** a band between two lines of points; na, nb: normals (or a function of the point's number), uv: one texel or a function */
  strip(mat, A, B, na, nb, uv) {
    const q = this.part(mat), f = (n, i) => (typeof n === 'function' ? n(i) : n);
    A.forEach((a, i) => { q.p.push(a, B[i]); q.n.push(norm(f(na, i)), norm(f(nb, i))); const t = f(uv, i); q.uv.push(t, t); if (i) q.tri.push([2 * i - 2, 2 * i, 2 * i + 1], [2 * i - 2, 2 * i + 1, 2 * i - 1]); });
    return q;
  }
  /** rows of points, for z > 0; the other side is mirrored. face: which way the sheet looks (+1 to the rear, -1 to the front), flat: a normal (side) => n, out: it looks to the car's side */
  sheet(mat, G, t, { face = 1, flat, out, sides = [1, -1] } = {}) {
    return sides.map((s) => {
      const q = this.part(mat), W = G[0].length, H = G.map((r) => r.map(([x, y, z]) => [x, y, z * s]));
      H.forEach((r, j) => r.forEach((v, i) => {
        const a = r[Math.max(0, i - 1)], b = r[Math.min(W - 1, i + 1)], c = H[Math.max(0, j - 1)][i], d = H[Math.min(H.length - 1, j + 1)][i]; let N = flat ? flat(s, j, i) : norm(cross(sub(b, a), sub(d, c)));
        if (!flat) { if (!(Math.hypot(...N) > 0.5)) N = [face, 0, 0]; if (out ? N[2] * s < 0 : N[0] * face < 0) N = N.map((x) => -x); }
        if (Math.abs(v[2]) < 1e-6) N = norm([N[0], N[1], 0]); q.p.push(v); q.n.push(norm(N)); q.uv.push(typeof t === 'function' ? t(j, i) : t);
      }));
      for (let j = 0; j + 1 < H.length; j++) for (let i = 0; i + 1 < W; i++) { const e = j * W + i; q.tri.push([e, e + 1, e + W + 1], [e, e + W + 1, e + W]); }
      return q;
    });
  }
  /** cuts an outline [[z, y], ...] out of made parts */
  cut(list, O) {
    const three = (a) => Array.from({ length: a.length / 3 }, (_, i) => a.slice(3 * i, 3 * i + 3));
    for (const q of list) { const v = { p: q.p.flat(), n: q.n.flat(), uv: q.uv.flat() }, t = cutOut(q.tri.flat(), v, O); q.p = three(v.p); q.n = three(v.n); q.uv = Array.from({ length: v.uv.length / 2 }, (_, i) => v.uv.slice(2 * i, 2 * i + 2)); q.tri = three(t); }
  }
  /** a painted sheet between two lines [[z, y], ...] of one side, X(z, y): its depth; holes cut out of it */
  panel(mat, top, bottom, X, t, { cols = 45, rows = 16, holes = [], face = -1 } = {}) {
    const T = even(top, cols), B = even(bottom, cols), G = Array.from({ length: rows + 1 }, (_, j) => T.map((a, i) => { const k = j / rows, z = a[0] + (B[i][0] - a[0]) * k, y = a[1] + (B[i][1] - a[1]) * k; return [X(z, y), y, z]; }));
    const got = this.sheet(mat, G, t, { face });
    for (const O of holes) { this.cut([got[0]], O); this.cut([got[1]], O.map(([z, y]) => [-z, y])); }
    return got;
  }
  /** what is behind a hole O [[z, y], ...]: walls that get narrower, and a dark back. rim: how the edge is (texel), deep: how far in */
  well(O, X, { deep = 0.07, narrow = 0.93, rim, wall, back, face = -1, sides = [1, -1] }) {
    const L = [...O, O[0]], n = O.length, c = [0, 1].map((k) => O.reduce((a, p) => a + p[k], 0) / n), at_ = (k) => ([z, y]) => [c[0] + (z - c[0]) * k, c[1] + (y - c[1]) * k];
    for (const s of sides) {
      const ring = (k, d) => L.map((p) => { const [z, y] = at_(k)(p); return [X(...p) - face * d, y, s * z]; }), nn = [face, face < 0 ? -0.25 : -0.9, 0];
      if (rim) this.strip(336, ring(1.003, -0.001), ring(0.985, 0.006), nn, nn, rim);
      this.strip(338, ring(0.99, 0.004), ring(narrow, deep), nn, nn, wall);
      const q = this.part(338), P = ring(narrow, deep); q.p.push([X(...c) - face * deep, c[1], s * c[0]]); q.n.push([-0.75 * -face, -0.66, 0]); q.uv.push(back); P.forEach((p, i) => { q.p.push(p); q.n.push([-0.75 * -face, -0.66, 0]); q.uv.push(back); if (i) q.tri.push([0, i, i + 1]); });
    }
  }
  /** a wide honeycomb as in the RS models' grilles: cells pitch wide apart and row high; diagonal webs and paired level ones, with walls behind them */
  combRS({ inside, X, pitch, row, w = 0.0042, box: [z0, y0, z1, y1], uv, wall, n = [-0.8, 0.5, 0], deep = 0.03, inner = [-0.3, -1, 0], sides = [1, -1] }) {
    for (const s of sides) {
      const q = this.part(336), b = this.part(338), put = (P, Q, nn, up) => {
        if (!inside(...P) || !inside(...Q)) return;
        const l = Math.hypot(Q[0] - P[0], Q[1] - P[1]), nx = ((-(Q[1] - P[1]) / l) * w) / 2, ny = (((Q[0] - P[0]) / l) * w) / 2, o = q.p.length;
        for (const [u, g] of [[P, 1], [P, -1], [Q, 1], [Q, -1]]) { const z = u[0] + nx * g, y = u[1] + ny * g; q.p.push([X(z, y), y, s * z]); q.n.push(norm([nn[0], nn[1], nn[2] * s])); q.uv.push(uv); }
        q.tri.push([o, o + 1, o + 3], [o, o + 3, o + 2]);
        const e = b.p.length; for (const u of [P, Q]) for (const d of [0.001, deep]) { b.p.push([X(...u) + d, u[1] + (d > 0.01 ? up : 0), s * u[0]]); b.n.push(norm(inner)); b.uv.push(wall); } b.tri.push([e, e + 1, e + 3], [e, e + 3, e + 2]);
      };
      const h = row / 2, a = pitch / 3, g = row * 0.11;                                        // a: half of a cell's level edge, g: half the gap between two cells above one another
      for (let i = Math.floor((z0 - pitch) / pitch); i * pitch < z1 + pitch; i++) for (let j = 0; j * row < y1 - y0 + 2 * row; j++) {
        const cz = i * pitch, cy = y0 + (j + (i & 1) / 2) * row, L = a * 0.92, R = pitch - a;
        put([cz - L, cy + h - g], [cz + L, cy + h - g], n, 0.004); put([cz - L, cy + h + g], [cz + L, cy + h + g], n, 0.004);
        put([cz + L, cy + h - g], [cz + R, cy + g * 0.2], [n[0], n[1] * 0.6, 0.5], 0); put([cz + L, cy - h + g], [cz + R, cy - g * 0.2], [n[0], n[1] * 0.6, -0.5], 0);
        put([cz - L, cy + h - g], [cz - R, cy + g * 0.2], [n[0], n[1] * 0.6, -0.5], 0); put([cz - L, cy - h + g], [cz - R, cy - g * 0.2], [n[0], n[1] * 0.6, 0.5], 0);
      }
    }
  }
  /** a tailpipe's end: an oval ring with a dark inside. at: [z, y], r: [half width, half height], x: where it ends, slant: how it is cut (towards the outside), long: how far it goes in */
  pipe({ at: [zc, yc], r: [rz, ry], x, slant = -0.1, long = 0.12, tone, rim = 0.6, body = 0.22, wide = 0.14, sides = [1, -1] }) {
    for (const s of sides) {
      const m = 40; let q; const ring = (k, d, N, t) => { const a0 = q.p.length; for (let i = 0; i <= m; i++) { const a = (2 * Math.PI * i) / m, c = Math.cos(a), y = Math.sin(a); q.p.push([x + d + slant * rz * c * k, yc + ry * k * y, s * (zc + rz * k * c)]); q.n.push(N ? norm([N[0], N[1] * y, s * N[1] * c]) : [0.3, -0.95, 0]); q.uv.push(tone(t)); } return a0; };
      const skin = (R0) => { for (let r = 0; r + 1 < R0.length; r++) for (let i = 0; i < m; i++) { const a = R0[r] + i, b = R0[r + 1] + i; q.tri.push([a, a + 1, b + 1], [a, b + 1, b]); } }, v = 1 - wide;
      q = this.part(336); skin([ring(0.98, -long, [0, 1], body * 0.45), ring(1, -0.012, [0.15, 1], body), ring(0.985, -0.002, [0.7, 0.7], rim), ring((0.985 + v) / 2, 0.002, [1, 0.1], rim + 0.04), ring(v, 0, [1, -0.2], rim - 0.02), ring(v - 0.03, -0.006, [0.5, -1], rim * 0.5)]);
      q = this.part(338); skin([ring(v - 0.03, -0.006, null, 0.02), ring(v - 0.1, -0.05, null, 0), ring(0.01, -0.05, null, 0)]);
    }
  }
  /** a block between two outlines of the same number of points [x, y, z], closed at the end B */
  block(mat, A, B, t, end = t) {
    const n = A.length, mid = B.reduce((s, p) => s.map((v, k) => v + p[k] / n), [0, 0, 0]), cen = A.reduce((s, p) => s.map((v, k) => v + p[k] / n), [0, 0, 0]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; let N = norm(cross(sub(A[j], A[i]), sub(B[i], A[i]))); const o = sub(A[i].map((v, k) => (v + A[j][k]) / 2), cen); if (N.reduce((s, v, k) => s + v * o[k], 0) < 0) N = N.map((v) => -v); this.strip(mat, [A[i], A[j]], [B[i], B[j]], N, N, t); }
    const q = this.part(mat); let N = norm(cross(sub(B[1], B[0]), sub(B[2], B[0]))); if (N.reduce((s, v, k) => s + v * (mid[k] - cen[k]), 0) < 0) N = N.map((v) => -v); B.forEach((p) => { q.p.push(p); q.n.push(N); q.uv.push(end); }); for (let i = 1; i + 1 < n; i++) q.tri.push([0, i, i + 1]);
  }
  /** honeycomb webs where inside(z, y); X(z, y): how deep; r: a cell's radius, flat: how flat it is, w: the webs' width */
  comb({ inside, X, r, w, flat = 0.68, box: [z0, y0, z1, y1], uv, n = [-0.7, -0.7, 0], sides = [1, -1], mat = 336 }) {
    for (const s of sides) {
      const q = this.part(mat);
      for (let j = 0; j * r * 1.5 * flat < y1 - y0 + r; j++) for (let i = 0; i * r * 1.732 < z1 - z0 + r; i++) {
        const cz = z0 + i * r * 1.732 + (j % 2) * r * 0.866, cy = y0 + j * r * 1.5 * flat;
        for (const e of [0, 1, 2]) {
          const v = (k) => { const a = (Math.PI / 3) * k + Math.PI / 6; return [cz + r * Math.cos(a), cy + flat * r * Math.sin(a)]; }, a = v(e), b = v(e + 1); if (!inside(...a) || !inside(...b)) continue;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = ((-(b[1] - a[1]) / l) * w) / 2, ny = (((b[0] - a[0]) / l) * w) / 2, o = q.p.length;
          for (const [u, g] of [[a, 1], [a, -1], [b, 1], [b, -1]]) { const z = u[0] + nx * g, y = u[1] + ny * g; q.p.push([X(z, y), y, s * z]); q.n.push(norm([n[0], n[1], n[2] * s])); q.uv.push(uv); }
          q.tri.push([o, o + 1, o + 3], [o, o + 3, o + 2]);
        }
      }
    }
  }
}
export const within = (O) => (z, y) => { let k = false; for (let i = 0, j = O.length - 1; i < O.length; j = i++) { const [a, b] = O[i], [d, e] = O[j]; if ((b > y) !== (e > y) && z < ((d - a) * (y - b)) / (e - b) + a) k = !k; } return k; };

const pack = (a) => Buffer.from(zlibSync(new Uint8Array(Uint16Array.from(a).buffer), { level: 9 })).toString('base64');
/** the file's content. gone: (mat, middle, triangle) => true for Audi's triangles that go */
export function packed(C, { parts, gone, repaint, as, cuts = [], more = {} }) {
  const out = { spot: C.spot, gone: {}, cuts, tris: {}, points: '', ...more }, over = {}, pts = [], tris = {}, seen = new Map();
  const count = {};
  for (const m of C.model.meshes.Rear ? ['Exterior', 'Rear'] : ['Exterior']) { const E = C.car.oneMesh(m), P = E.positions; for (const { mat, indices: I } of E.subs) { const l = [], o = []; for (let i = 0; i < I.length; i += 3) { const v = [I[i], I[i + 1], I[i + 2]].map((k) => [P[3 * k], P[3 * k + 1], P[3 * k + 2]]), c = [0, 1, 2].map((a) => (v[0][a] + v[1][a] + v[2][a]) / 3); if (gone(mat, c, v)) l.push(i / 3); else if (mat !== 336 && repaint?.(mat, c, v, [0, 1, 2].map((a) => (E.normals[3 * I[i] + a] + E.normals[3 * I[i + 1] + a] + E.normals[3 * I[i + 2] + a]) / 3))) o.push(i / 3); } if (o.length) over[mat] = pack(o); if (l.length) out.gone[mat] = pack(l); count[mat] = -l.length; } }
  if (Object.keys(over).length) out.repaint = { tris: over, uv: C.paint(), ...(as && { as }) };
  const has = new Set(C.E.subs.map((s) => s.mat));                 // the Q models have one plastic only
  for (const q of parts) {
    const t = (tris[q.mat === 338 && !has.has(338) ? 337 : q.mat] ||= []), num = q.p.map((p, i) => { const w = more.wide, z = Math.abs(p[2]), o = w && z > w.from ? wider(w.at, p[0], p[1]) * Math.min(1, (z - w.from) / w.over) : 0, v = [p[0], p[1], p[2] + Math.sign(p[2]) * o, ...norm(q.n[i]), ...q.uv[i]].map(toHalf), k = v.join(); if (!seen.has(k)) { seen.set(k, pts.length / 8); pts.push(...v); } return seen.get(k); });
    for (const x of q.tri) { const y = x.map((i) => num[i]); if (new Set(y).size === 3) t.push(...y); }
  }
  for (const [mat, t] of Object.entries(tris)) { out.tris[mat] = pack(t); count[mat] = `${count[mat] || 0} +${t.length / 3}`; }
  out.points = pack(pts);
  return { json: JSON.stringify(out), says: `${pts.length / 8} points, triangles ${JSON.stringify(count)}` };
}
