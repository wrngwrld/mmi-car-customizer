// Which car gets which parts, and what of Audi's goes for them.
import { at, norm } from './kit.mjs';
import { logo } from './logo.mjs';
import { S3C, S3F, s3Front } from './s3_front.mjs';
import { cutBody } from './pieces.mjs';
import { RS3C, RS3F, RS3R, rs3Front, rs3Rear } from './rs3.mjs';
import { rs4Frame, rs4Grille } from './rs4.mjs';
import { s4 } from './s4.mjs';
import { s5 } from './s5.mjs';
import { rs5 } from './rs5.mjs';
import { sq2 } from './sq2.mjs';
import { sq5 } from './sq5.mjs';
import { sq7 } from './sq7.mjs';
import { S3R, s3Rear, s3Sills } from './s3_rear.mjs';

const inBox = ([x, y, z], [x0, y0, z0, x1, y1, z1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;

/** the Q2's rear lamps mirror so much that their red looks pale on a flat field: it is turned to where it looks reddest */
const calm = (C, n) => (C.id === 'AU276' ? norm(n[0] > 0 ? [1, -0.12, 0] : [-1, 0.4, 0]) : n);
/** lettering on the boot lid: [word, z of the left edge, y of the lower edge, height of the red field]; ink: the frame's and the letters' colour */
export function onLid(C, K, [word, z0, y0, H], ink = C.tone(0.85)) {
  const red = C.red(C.id === 'AU426' || C.id === 'AU736' || C.id === 'AU276' ? 80 : undefined), on = (a, b) => { const z = z0 - a, y = y0 + b, h = C.hit(z, y, false) || C.hit(z, y + 0.01, false) || { x: 2.7, n: [1, 0, 0] }; return [[h.x, y, z], h.n, [0, 0, -1], [0, 1, 0]]; };
  logo(word, on, H, (kind, V, T) => K.list.push({ mat: kind === 'red' ? 339 : 336, p: V.map((v) => v[0]), n: V.map((v) => (kind === 'red' ? calm(C, v[1]) : v[1])), uv: V.map(() => (kind === 'red' ? red : kind === 'edge' ? C.tone(0.04) : ink)), tri: T }));
}
/** lettering in the grille; X(z, y): the grille's surface; ink: the frame's and the letters' colour, up: how far they look up */
export function inGrille(C, K, [word, z0, y0, H], X, ink = C.tone(0.85), up = 0.15) {
  const red = C.red(C.id === 'AU426' || C.id === 'AU736' || C.id === 'AU276' ? 80 : undefined), on = (a, b) => { const y = y0 + b, z = z0 + a; return [[X(z, y) - 0.006, y, z], [-0.98, up, 0], [0, 0, 1], [0, 1, 0]]; };
  // on a small black plate, as on the real cars
  const plate = K.part(338), w = 3.45 * H + (word[0] === 'R' ? 0.55 * H : 0) - (word.length < 3 ? 1.15 * H : 0), n = 6; for (let i = 0; i <= n; i++) for (const b of [-0.08 * H, 1.08 * H]) { const [p] = on(-0.05 * H + (w * i) / n + 0.32 * b, b); plate.p.push([p[0] + 0.003, p[1], p[2]]); plate.n.push(norm([-1, -0.3, 0])); plate.uv.push(C.tone(0.02)); if (i && b > 0) { const o = 2 * i; plate.tri.push([o - 2, o, o + 1], [o - 2, o + 1, o - 1]); } }
  logo(word, on, H, (kind, V, T) => K.list.push({ mat: kind === 'red' ? 339 : 336, p: V.map((v) => v[0]), n: V.map((v) => (kind === 'red' ? calm(C, v[1]) : v[1])), uv: V.map(() => (kind === 'red' ? red : kind === 'edge' ? C.tone(0.04) : ink)), tri: T }));
}

// ---- A3: S3 -------------------------------------------------------------------------------------------------
const TOP3 = [[0, -3.56], [0.4, -3.545], [0.55, -3.53], [0.6, -3.515], [0.65, -3.485], [0.7, -3.475], [0.8, -3.425], [0.9, -3.365], [1, -3.295], [1.1, -3.205], [1.15, -3.14], [1.2, -3.04], [1.23, -2.97]], LOW3 = [[0, -3.56], [0.4, -3.545], [0.55, -3.53], [0.6, -3.515], [0.65, -3.475], [0.7, -3.455], [0.8, -3.4], [0.9, -3.335], [1, -3.255], [1.1, -3.165], [1.15, -3.105], [1.2, -3.03], [1.23, -2.97]];
function frontA3(C) {
  const smooth = (z, y) => { const k = (y - 0.36) / 0.27; return at(LOW3, z) * (1 - k) + at(TOP3, z) * k; };
  C.front = { smooth, surf: (z, y) => { const a = smooth(z, y), b = C.hit(z, y, true); return b && Math.abs(a - b.x) < 0.045 ? b.x - 0.001 : a; }, body: (z, y) => C.hit(z, y, true)?.n || [-1, 0, 0.3] };
}
const letters = (box) => (mat, c, v) => mat === 335 && v.every((p) => inBox(p, box));
function s3(rear, lid, badge, cuts = []) {
  return (C, K) => {
    frontA3(C); s3Front(C, K); s3Rear(C, K, rear); onLid(C, K, lid);
    inGrille(C, K, ['S3', -0.44, 0.901, 0.034], (z, y) => at(S3F.gx, y) + S3F.curve * z * z);
    const old = letters(badge);
    return {
      cuts: [...cuts, ...S3C.flatMap((o) => cutBody(o, [-4, -2.7])), ...[1, -1].map((m) => ({ mat: 336, outline: S3F.mouth.map(([z, y]) => [m * z, y]), within: [-4, 0.3, m > 0 ? 0.6 : -1.4, -2.7, 0.75, m > 0 ? 1.4 : -0.6] }))],
      gone: (mat, c, v) => { const z = Math.abs(c[2]);
        return old(mat, c, v) || (mat === 338 && ((c[0] > (rear ? 2.2 : 2.35) && z < 1.13 && (c[1] < 0.6 || (z < 0.56 && c[1] < 0.645))) || (c[0] < -2.7 && ((z < 0.635 && c[1] > 0.455 && c[1] < 1.02 && !(z < 0.215 && c[1] > 0.84)) || (z > 0.77 && c[1] > 0.37 && c[1] < 0.66))))); },
    };
  };
}
const OLD3 = (rear, z) => (mat, c, v) => mat === 338 && ((c[0] > (rear ? 2.2 : 2.35) && z(c) < 1.13 && (c[1] < 0.6 || (z(c) < 0.56 && c[1] < 0.645))) || (c[0] < -2.7 && ((z(c) < 0.635 && c[1] > 0.455 && c[1] < 1.02 && !v.every((p) => Math.abs(p[2]) < 0.235 && p[1] > 0.83)) || (z(c) > 0.56 && c[1] > 0.33 && c[1] < 0.68) || c[1] < 0.41)));
function rs3(rear, lid, badge, cuts = [], sill) {
  return (C, K) => {
    frontA3(C); rs3Front(C, K); rs3Rear(C, K, rear); s3Sills(C, K, sill); onLid(C, K, lid, C.trim(0.85)); inGrille(C, K, ['RS3', -0.577, 0.896, 0.04], (z, y) => at(S3F.gx, y) + S3F.curve * z * z, C.trim(0.85), -0.2);
    const old = letters(badge), gone = OLD3(rear, (c) => Math.abs(c[2])), { top, bottom } = RS3F.zone;
    // Audi's own walls behind the frame: seen from the side they reflect the sky, white behind the honeycomb (rs3Front has a dark one)
    const wall = (mat, c, v) => {
      if (mat !== 338 || c[0] > -3 || c[1] < 0.66 || c[1] > 1.06 || Math.abs(c[2]) > 0.75 || (Math.abs(c[2]) < 0.24 && !v.every((p) => p[1] > 1.0))) return false;
      const [a, b] = [1, 2].map((i) => v[i].map((x, k) => x - v[0][k])), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; return Math.abs(n[0]) < 0.45 * Math.hypot(...n);
    };
    return {
      cuts: [...cuts, ...cutBody(RS3C, [-4, -2.7]), ...cutBody([...top, ...[...bottom].reverse()], [-4, -2.7]),
        ...cutBody([[0, 0.408], [0.55, 0.408], [0.7, 0.354], [1.212, 0.352], [1.212, 0.2], [0, 0.2]], [-4, -2.7])],
      gone: (mat, c, v) => old(mat, c, v) || gone(mat, c, v) || wall(mat, c, v),
      more: { wide: { from: 1.02, over: 0.1, at: [[-2.26, 0.48, 0.62, 0.42, 0.014]] }, track: [0.012, 0] },
    };
  };
}
// the saloon's and the convertible's bumper: the trim lies lower and dips less, the pipes stand out below
const S3S = { curl: [0.43, 28], dy: -0.088, bottom: 0.338, ledge: 0.002, fill: 0.59, pipes: [[0.795, 0.36], [0.62, 0.36]], fins: [0.147, 0.432], open: [[0.5, 0.3], [0.515, 0.455], [0.555, 0.505], [0.60, 0.52], [0.83, 0.52], [0.885, 0.5], [0.905, 0.455], [0.945, 0.3]], sill: [-1.735, 1.13, 0.012],
  top: [[0, 0.533], [0.2, 0.533], [0.41, 0.532], [0.445, 0.533], [0.475, 0.541], [0.5, 0.551], [0.54, 0.555], [0.65, 0.554], [0.764, 0.55], [0.88, 0.545], [0.95, 0.54], [1.0, 0.528], [1.032, 0.508], [1.052, 0.48], [1.066, 0.45], [1.076, 0.415], [1.085, 0.385], [1.093, 0.36], [1.1, 0.342]],
  low: [[0, 0.503], [0.2, 0.503], [0.41, 0.502], [0.45, 0.503], [0.48, 0.511], [0.51, 0.52], [0.545, 0.524], [0.65, 0.523], [0.756, 0.519], [0.86, 0.513], [0.925, 0.506], [0.965, 0.49], [0.992, 0.465], [1.01, 0.438], [1.024, 0.41], [1.034, 0.387], [1.043, 0.367], [1.05, 0.352], [1.055, 0.341]] };
const H = { AU371: [3.122, 3.112, 3.095, 3.082, 3.067, 3.045, 3.017, 2.975, 2.91, 2.85, 2.765, 2.67, 2.53], AU375: [3.07, 3.065, 3.046, 3.032, 3.015, 2.992, 2.962, 2.928, 2.862, 2.81, 2.72, 2.62, 2.47], AU370: [2.813, 2.803, 2.79, 2.78, 2.768, 2.752, 2.727, 2.693, 2.638, 2.6, 2.54, 2.455, 2.355] },
  hull = (id) => H[id].map((x, i) => [[0, 0.2, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.05, 1.1, 1.15, 1.2][i], x]), up = (l, d) => l.map(([z, y]) => [z, y + d]);
/** the painted corners behind a trim's line go */
const behind = (top, lowest) => [1, -1].map((m) => ({ mat: 336, outline: [...top, [top.at(-1)[0], lowest], [0, lowest]].map(([z, y]) => [m * z, y - 0.004]), within: [2.3, 0.2, m > 0 ? -0.1 : -1.4, 3.3, 0.62, m > 0 ? 1.4 : 0.1] }));

const slim = (l) => l.map(([z, y]) => [z < 0.9 ? z : 0.9 + (z - 0.9) * 0.83, y - 0.076]), RS3L = { curl: [0.43, 28], dy: -0.076, bottom: 0.335, fill: 0.59, top: slim(RS3R.top), low: slim(RS3R.low), pipe: { at: [0.752, 0.436], r: [0.108, 0.061] }, gills: [[0.955, 1.01, 0.54], [0.96, 1.02, 0.478], [0.965, 1.03, 0.418]] };

const with_ = (make) => (C, K) => make(C, K, { onLid, inGrille }), lid = (l, box, mat = 335) => Object.assign(l, { box, mat });

/** the RS4 as it is, with a grille to look into and its lettering */
const rs4 = (lid, grille, box) => (C, K) => {
  const painted = rs4Grille(C, K); onLid(C, K, lid); inGrille(C, K, grille, (z, y) => rs4Frame(z, y) + 0.018);
  const old = box && letters(box); return { cuts: [], gone: (mat, c, v) => painted(mat, c, v) || (!!old && old(mat, c, v)) };
};

export const SETS = {
  'AU492-rs4': rs4(['RS4', 0.83, 1.064, 0.052], ['RS4', -0.525, 0.89, 0.04]),
  'AU491-rs4': rs4(['RS4', 0.783, 1.104, 0.052], ['RS4', -0.525, 0.89, 0.04]),
  'AU276-s': with_(sq2()),
  'AU736-s': with_(sq7()),
  'AU426-s': with_(sq5()),
  'AU494-rs': with_(rs5()),
  'AU493-rs': with_(rs5(0.092)),
  'AU494-s': with_(s5()),
  'AU495-s': with_(s5()),
  'AU493-s': with_(s5(0.092)),
  'AU492-s': with_(s4(lid(['S4', 0.819, 1.066, 0.054], [2.9, 1.02, 1.22, 0.3, 1.05]))),
  'AU491-s': with_(s4(lid(['S4', 0.772, 1.106, 0.056], [2.9, 1.07, 1.17, 0.53, 0.82], 336))),
  'AU371-rs': rs3({ ...RS3L, h: hull('AU371') }, ['RS3', 0.688, 1.028, 0.047], [2.6, 0.85, 0.4, 3.3, 1.12, 0.9], behind(RS3L.top, 0.2), [-1.735, 1.13, 0.012]),
  'AU373-rs': rs3({ h: RS3R.h.map(([z, x]) => [z, x + (z < 1.02 ? 0.013 : 0.008)]), back: true }, ['RS3', 0.733, 1.074, 0.047], [2.6, 1.0, 0.5, 3, 1.16, 0.8], behind(RS3R.top, 0.2)),
  // Audi built the RS3 with five doors and as a saloon only: the Sportback's parts on the shorter body
  'AU370-rs': rs3({ h: hull('AU370').map(([z, x]) => [z, x + (z < 1.02 ? 0.013 : 0.006)]), dy: -0.03, top: up(RS3R.top, -0.03), low: up(RS3R.low, -0.03), pipe: { at: [0.757, 0.447], r: [0.108, 0.061] }, bottom: 0.345, back: true }, ['RS3', 0.733, 1.049, 0.047], [2.5, 0.9, 0.4, 3, 1.16, 0.9], behind(up(RS3R.top, -0.03), 0.2), [-1.735, 1.08]),
  'AU373-s': s3(undefined, ['S3', 0.721, 1.065, 0.057], [2.6, 1.0, 0.5, 3, 1.16, 0.8]),
  'AU370-s': s3({ h: hull('AU370'), dy: -0.03, top: up(S3R.top, -0.03), low: up(S3R.low, -0.03), pipes: up(S3R.pipes, -0.03), bottom: 0.346, sill: [-1.735, 1.08] }, ['S3', 0.721, 1.04, 0.057], [2.5, 0.9, 0.4, 3, 1.16, 0.9]),
  'AU371-s': s3({ ...S3S, h: hull('AU371') }, ['S3', 0.687, 1.02, 0.057], [2.6, 0.85, 0.4, 3.3, 1.12, 0.9], behind(S3S.top, 0.2)),
  'AU375-s': s3({ ...S3S, h: hull('AU375'), dy: -0.078, top: up(S3S.top, 0.01), low: up(S3S.low, 0.01), pipes: up(S3S.pipes, 0.01), sill: [-1.735, 1.08, 0.012] }, ['S3', 0.687, 1.03, 0.057], [2.6, 0.85, 0.4, 3.3, 1.12, 0.9], behind(up(S3S.top, 0.01), 0.2)),
};
