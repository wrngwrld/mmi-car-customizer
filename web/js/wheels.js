// Other wheels in the 3D model, all in place: the file keeps its size.
// swapWheels: the A5's (tyre and rim, from CARMENU_AU493.kzb of the same firmware) in the A4s. The A5's wheel has fewer vertices and
//   triangles, so the rest is filled with copies of its last vertex and empty triangles. In the body texture it only uses the A4
//   wheel's own area and texels nothing else uses, so its texture coordinates stay and its texels are copied over.
// ownWheels: a rim modelled for this project (data/wheels.json, made by tools/make_wheels.py), or Audi's of another car (rims.js).
// resize: every design in every size. lean: the wheels of a very low car.
import { CarFile, MAT } from './kzb.js';
import { decodePng } from './png.js';
import { maxFilter, uvMask } from './raster.js';
import { borrowed, RIMS } from './rims.js';

export const DONOR = {
  name: 'CARMENU_AU493', label: 'A5', sha: '345aae679ff08f628111e69cb6ec9bd90a8db1f5a9dd83ecedd2b33781b056a3',
  meshes: { Tires: 'AU493_Wheels' }, images: { ATLAS: 'Car_Tex/AU493_Atlas_BW.png' },
};
/** the wheels modelled for this project: key in data/wheels.json -> name */
export const OWN = { yspoke: '5-Y-spoke', rotor: 'Rotor', blade: '5-twin-spoke', fork: '10-Y-spoke', vspoke: '5-V-spoke', arm: '5-arm', star: '5-double-spoke' };
/** is this a design that is put in place of the car's rim, in this project's form? The own ones, and Audi's of other cars */
export const isPut = (key) => !!(OWN[key] || RIMS[key]);
/** rim sizes in inches: the smallest and the largest, and how large a design is as it comes: Audi's in the model, and the own ones */
export const SIZES = { min: 17, max: 23, audi: 19, own: 20 };
/** sizes: the car's own ones, if it has others (model.rims) */
export const rimSize = (opts, sizes = SIZES) => (opts.rimSize ? Math.max(sizes.min, Math.min(sizes.max, opts.rimSize)) : isPut(opts.wheels) ? SIZES.own : sizes.audi);
/** how many mm one unit of the A4's model is */
export const UNIT = 668.4;
const TIRES = 'Tires', ATLAS = 'ATLAS';

const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
/** float -> half float bits (round to nearest) */
export function toHalf(v) {
  f32[0] = v;
  const x = u32[0], sign = (x >>> 16) & 0x8000;
  const e = ((x >>> 23) & 0xff) - 127 + 15, m = x & 0x7fffff;
  if (e >= 31) return sign | 0x7c00;
  if (e <= 0) {
    if (e < -10) return sign;
    const mm = (m | 0x800000) >> (1 - e);
    return sign | ((mm + 0x1000) >> 13);
  }
  return (sign | (e << 10) | (m >> 13)) + ((m >> 12) & 1);
}

/** centre of each wheel (by the sign of x and z) of the tyre material */
function wheelCentres(mesh, rubber) {
  const box = {};
  const sub = mesh.subs.find((s) => s.mat === rubber);
  for (const i of sub.indices) {
    const x = mesh.positions[3 * i], y = mesh.positions[3 * i + 1], z = mesh.positions[3 * i + 2];
    const k = `${Math.sign(x)}${Math.sign(z)}`;
    const b = box[k] ||= [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    [x, y, z].forEach((v, a) => { b[a] = Math.min(b[a], v); b[a + 3] = Math.max(b[a + 3], v); });
  }
  if (Object.keys(box).length !== 4) throw new Error('wheels: expected four wheels');
  return Object.fromEntries(Object.entries(box).map(([k, b]) => [k, [0, 1, 2].map((a) => (b[a] + b[a + 3]) / 2)]));
}

/** {bytes, atlas}: the car menu file with the A5 wheels in its mesh (texture not yet written) and the
 *  body texture's pixels with the A5 wheel's texels in it. donor: the bytes of CARMENU_AU493. */
export function swapWheels(orig, model, donor) {
  const out = Uint8Array.from(orig);
  const src = new CarFile(orig, model), don = new CarFile(donor, DONOR);
  const L4 = src.meshLayout(TIRES), L5 = don.meshLayout(TIRES);
  const shape = (L) => L.attrs.map((a) => `${a.sem}:${a.typ}:${a.cnt}`).join();
  if (L4.stride !== L5.stride || shape(L4) !== shape(L5)) throw new Error('wheels: vertex layouts differ');
  if (L5.nv > L4.nv) throw new Error('wheels: too many vertices');
  const m4 = src.mesh(TIRES), m5 = don.mesh(TIRES);
  const c4 = wheelCentres(m4, MAT.RUBBER), c5 = wheelCentres(m5, MAT.RUBBER);

  // vertices: the A5's, each wheel moved onto the A4 wheel's place; the rest copies of the last one
  const st = L4.stride, dv = new DataView(out.buffer);
  for (let v = 0; v < L4.nv; v++) {
    const s = Math.min(v, L5.nv - 1);
    out.set(donor.subarray(L5.base + s * st, L5.base + (s + 1) * st), L4.base + v * st);
    const p = [0, 1, 2].map((a) => m5.positions[3 * s + a]);
    const k = `${Math.sign(p[0])}${Math.sign(p[2])}`;
    for (let a = 0; a < 3; a++) dv.setUint16(L4.base + v * st + 2 * a, toHalf(p[a] + c4[k][a] - c5[k][a]), true);
  }
  // triangles: the A5's tyre and rim lists in the A4's, the rest empty (all three corners the same vertex)
  for (const sub of L4.subs) {
    const from = m5.subs.find((s) => s.mat === sub.mat);
    if (!from) throw new Error(`wheels: no material for ${sub.mat}`);
    if (from.indices.length > sub.cnt) throw new Error('wheels: too many triangles');
    const last = from.indices[from.indices.length - 1];
    for (let i = 0; i < sub.cnt; i++) {
      const idx = i < from.indices.length ? from.indices[i] : last;
      if (sub.width === 2) dv.setUint16(sub.off + 2 * i, idx, true); else dv.setUint32(sub.off + 4 * i, idx, true);
    }
  }

  // texture: the A5 wheel's texels; the A4 wheel's own texels that are left over flat (they pack small)
  const a4 = src.image(ATLAS).img, a5 = don.image(ATLAS).img;
  if (a4.width !== a5.width || a4.height !== a5.height || a4.channels !== 1 || a5.channels !== 1) {
    throw new Error('wheels: textures differ');
  }
  const S = a4.width;
  const take = maxFilter(uvMask(m5, S), S, S, 9), old = maxFilter(uvMask(m4, S), S, S, 5);
  const data = Uint8Array.from(a4.data);
  for (let i = 0; i < data.length; i++) {
    if (take[i]) data[i] = a5.data[i];
    else if (old[i]) data[i] = 0;
  }
  return { bytes: out, atlas: { ...a4, data } };
}

// 20 inch look: the rim a bit larger than Audi's (0.3755), the tyre's side wall narrower to match. The tyre's outside
// stays, so the car keeps its height. TYRE: the side wall's rings, radius -> new radius.
const RIM_R = 0.398, DEPTH = 0.3755, LIP = 0.176;               // LIP: the lip's place outwards of the tyre's centre
const TYRE = [[0.3755, 0.398], [0.4055, 0.424], [0.4715, 0.476]];
const FRONT = { x: 339.8, y: 1446.7, cap: 27 };                 // the wheel's front view in the body texture, pixels; the hub cap inside stays the car's own, with more contrast

/**
 * Audi's brake discs have 16 to 32 corners: round ones. A triangle with an edge on the disc's rim, or on the hole in its middle, becomes a fan with more
 * corners on the circle. mesh: of the wheels; tris: corners of the triangles to look at -> {tris: the same with the new ones, corners from mesh.count on
 * being added ones, added: [{p, n, uv}]}
 */
function roundDiscs({ positions: P, normals: N, uvs: U, count }, tris, centre) {
  const out = [], added = [], flat = [], at = new Map(), up = [];              // up: the pieces that hang together, see top()
  const spot = (i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]].map((v) => Math.round(v * 1e3)).join(), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < tris.length; t += 3) {
    const v = [tris[t], tris[t + 1], tris[t + 2]], [a, b, c] = v.map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]), u = b.map((x, q) => x - a[q]), w = c.map((x, q) => x - a[q]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], area = Math.abs(n[2]) / 2;
    if (area < 1e-9 || Math.abs(n[2]) < 0.9 * Math.hypot(...n)) { out.push(...v); continue; }                    // not across the axle; a very low car's wheels lean
    const names = v.map(spot), ids = names.map((k) => { if (!at.has(k)) { at.set(k, up.length); up.push(up.length); } return at.get(k); });
    up[top(ids[1])] = top(ids[0]); up[top(ids[2])] = top(ids[0]); flat.push({ v, names, id: ids[0], area });
  }
  const pieces = new Map(); for (const f of flat) { const k = top(f.id); if (!pieces.has(k)) pieces.set(k, []); pieces.get(k).push(f); }
  for (const piece of pieces.values()) {
    // its own middle, which need not be the wheel's
    const all = piece.map((f) => f.v), pts = [...new Set(all.flat())].map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]), box = pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [9, 9, -9, -9]);
    const mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, R = Math.max(...pts.map(([x, y]) => Math.hypot(x - mx, y - my))), far = (i) => Math.hypot(P[3 * i] - mx, P[3 * i + 1] - my) / R;
    // the wheel's middle is as high as its radius: it stands on the ground
    const c = centre[`${Math.sign(pts[0][0])}${Math.sign(pts[0][2])}`], size = R / c[1];
    if (size < 0.35 || size > 0.63 || Math.hypot(mx - c[0], my - c[1]) > 0.1 * c[1] || piece.reduce((q, f) => q + f.area, 0) < 0.5 * Math.PI * R * R) { for (const v of all) out.push(...v); continue; }
    const edges = new Map(); for (const { names } of piece) for (let e = 0; e < 3; e++) { const id = [names[e], names[(e + 1) % 3]].sort().join(' '); edges.set(id, (edges.get(id) || 0) + 1); }
    for (const v of all) {
      const e = [0, 1, 2].find((q) => {
        const a = v[q], b = v[(q + 1) % 3], ra = far(a), rb = far(b), rc = far(v[(q + 2) % 3]);
        return edges.get([spot(a), spot(b)].sort().join(' ')) === 1 && Math.abs(ra - rb) < 0.03 && (ra > 0.95 ? rc < ra : ra > 0.5 && ra < 0.7 && rc > ra + 0.1);
      });
      if (e === undefined) { out.push(...v); continue; }
      const [a, b, c] = [v[e], v[(e + 1) % 3], v[(e + 2) % 3]], from = Math.atan2(P[3 * a + 1] - my, P[3 * a] - mx); let turn = Math.atan2(P[3 * b + 1] - my, P[3 * b] - mx) - from;
      if (turn > Math.PI) turn -= 2 * Math.PI; if (turn < -Math.PI) turn += 2 * Math.PI;
      const n = Math.abs(turn) > 0.7 ? 1 : Math.ceil(Math.abs(turn) / 0.11), d = [a, b, c].map((i) => [P[3 * i], P[3 * i + 1]]), det = (d[1][0] - d[0][0]) * (d[2][1] - d[0][1]) - (d[2][0] - d[0][0]) * (d[1][1] - d[0][1]);
      let last = a;
      for (let q = 1; q <= n; q++) {
        let next = b;
        if (q < n) {
          const g = from + (turn * q) / n, l = R * (far(a) + ((far(b) - far(a)) * q) / n), x = mx + l * Math.cos(g), y = my + l * Math.sin(g);
          const wb = ((x - d[0][0]) * (d[2][1] - d[0][1]) - (d[2][0] - d[0][0]) * (y - d[0][1])) / det, wc = ((d[1][0] - d[0][0]) * (y - d[0][1]) - (x - d[0][0]) * (d[1][1] - d[0][1])) / det, mix = (A, s, o) => A[s * a + o] * (1 - wb - wc) + A[s * b + o] * wb + A[s * c + o] * wc;
          next = count + added.length; added.push({ p: [x, y, mix(P, 3, 2)], n: [mix(N, 3, 0), mix(N, 3, 1), mix(N, 3, 2)], uv: [mix(U, 2, 0), mix(U, 2, 1)] });
        }
        out.push(last, next, c); last = next;
      }
    }
  }
  return { tris: out, added };
}
/** the mesh of the wheels with round brake discs, for the pictures */
export function withRoundDiscs(mesh) {
  const centre = wheelCentres(mesh, MAT.RUBBER), all = [], subs = mesh.subs.map((s) => {
    if (s.mat !== MAT.RIM && s.mat !== MAT.RUBBER) return s;
    const { tris, added } = roundDiscs({ ...mesh, count: mesh.count + all.length }, s.indices, centre); all.push(...added); return { ...s, indices: Uint32Array.from(tris) };
  });
  const join = (a, b) => { const o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  return { ...mesh, positions: join(mesh.positions, all.flatMap((v) => v.p)), normals: join(mesh.normals, all.flatMap((v) => v.n)), uvs: join(mesh.uvs, all.flatMap((v) => v.uv)), count: mesh.count + all.length, subs };
}

// Brake calipers behind the spokes of the own rims, before the axle as on Audi's cars. Their texels lie in the rim's front view between two spokes, where nothing
// else is shown; the greys from CALIPER on are theirs alone, so their colour comes with the rims' table (rimTable in build.js)
export const CALIPER = 244;
// SPOT: six small squares of one grey each. SHADE: dark (gaps), side, bridge, face, edge in the light, lettering
const SPOT = { r: 0.5, a: Math.PI / 5, px: 6 }, SHADE = { gap: 0, side: 1, bridge: 2, face: 3, edge: 4, sign: 5 }, spotAt = (front, z, px) => [front.x + Math.sin(SPOT.a) * SPOT.r * px * z, front.y - Math.cos(SPOT.a) * SPOT.r * px * z];
/** which of the squares a texel is in, -1: none. dx, dy: from their middle, in pixels of the 2048 texture */
export const square = (dx, dy) => { const c = Math.floor(dx / SPOT.px + 1.5), r = Math.floor(dy / SPOT.px + 1); return c < 0 || c > 2 || r < 0 || r > 1 ? -1 : 3 * r + c; };
/** one caliper, measured on photos of an S3: {p: [x, y, z] (rim radius 1, z = 0 at the lip), n, s (of SHADE), t}. Towards the lip lies the plate, outside of it the bridge over the disc; a gap,
 *  a bar beside it, and the carrier's two ends. ahead: of the front wheels, else the smaller one behind. disc: how deep the brake disc lies. sides: with the parts' sides */
function caliper(ahead, disc, sides) {
  const top = -Math.max(0.15, disc - 0.08), low = -(disc + 0.02), p = [], n = [], s = [], t = [], MID = 0.05;
  const at = ([x, y]) => (ahead ? [x, y] : [-0.53 + (x + 0.53) * 0.86, MID + (y - MID) * 0.64]);
  const face = (pts, h, shade, lean = () => [0, 0]) => {
    const from = p.length; for (const q of pts) { const [x, y] = at(q), [a, b0] = lean(...q), b = b0 - 0.2, l = Math.hypot(a, b, 1); p.push([x, y, typeof h === 'function' ? h(...q) : h]); n.push([a / l, b / l, 1 / l]); s.push(shade); }
    for (let i = 1; i + 1 < pts.length; i++) t.push([from, from + i, from + i + 1]);
  };
  const side = (pts, h, deep, shade, closed = true) => {
    if (!sides) return; const mx = pts.reduce((q, [x]) => q + x, 0) / pts.length, my = pts.reduce((q, [, y]) => q + y, 0) / pts.length;
    for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]; let nx = b[1] - a[1], ny = a[0] - b[0]; if (nx * ((a[0] + b[0]) / 2 - mx) + ny * ((a[1] + b[1]) / 2 - my) < 0) { nx = -nx; ny = -ny; } const l = Math.hypot(nx, ny), from = p.length;
      for (const [q, z] of [[a, h], [b, h], [b, deep], [a, deep]]) { p.push([...at(q), typeof z === 'function' ? z(...q) : z]); n.push([(nx / l) * 0.9, (ny / l) * 0.75 - 0.3, 0.4].map((v, _, w) => v / Math.hypot(...w))); s.push(shade); }
      t.push([from, from + 1, from + 2], [from, from + 2, from + 3]);
    }
  };
  const ys = [0.29, 0.17, 0.05, -0.07, -0.19], outer = [-0.598, -0.645, -0.663, -0.645, -0.598].map((x, i) => [x, ys[i]]), edge = [-0.553, -0.590, -0.604, -0.590, -0.553].map((x, i) => [x, ys[i]]);
  // the gap's dark ground, under all the rest
  face([[-0.56, 0.36], [-0.34, 0.36], [-0.34, -0.26], [-0.56, -0.26]], top - 0.045, SHADE.gap);
  // the bridge falls away to the outside
  for (let i = 0; i < 4; i++) face([edge[i], outer[i], outer[i + 1], edge[i + 1]], (x) => (x < -0.6 && !edge.some(([q]) => q === x) ? top - 0.035 : outer.some(([q]) => q === x) ? top - 0.035 : top - 0.004), SHADE.bridge, () => [-0.9, 0]);
  side(outer, top - 0.035, low, SHADE.side, false);
  // the plate, a little round; a light edge along its outside
  const plate = [...edge, [-0.475, -0.215], [-0.440, -0.150], [-0.434, 0.05], [-0.440, 0.250], [-0.475, 0.315]];
  face(plate, (x) => top + 0.012 * Math.max(0, 1 - Math.abs((x + 0.51) / 0.09)), SHADE.face, (x, y) => [(x + 0.5) * 5, (y - MID) * 1.1]);
  side(plate.slice(4), top, top - 0.045, SHADE.side, false);
  for (let i = 0; i < 4; i++) face([edge[i], edge[i + 1], [edge[i + 1][0] + 0.010, edge[i + 1][1]], [edge[i][0] + 0.010, edge[i][1]]], top + 0.003, SHADE.edge, () => [-0.4, 0.2]);
  face([[-0.548, 0.088], [-0.524, 0.088], [-0.524, 0.012], [-0.548, 0.012]], top + 0.016, SHADE.sign);
  // the bar beside the gap, and the carrier's ends
  const bar = [[-0.392, 0.35], [-0.318, 0.35], [-0.308, 0.05], [-0.318, -0.25], [-0.392, -0.25], [-0.384, 0.05]];
  face(bar, top - 0.012, SHADE.face, (x) => [(x + 0.36) * 9, 0]); side(bar.slice(1, 4), top - 0.012, low, SHADE.side, false);
  const end = [[-0.505, 0.375], [-0.540, 0.420], [-0.515, 0.480], [-0.410, 0.492], [-0.318, 0.425], [-0.306, 0.335], [-0.392, 0.335]];
  for (const m of [1, -1]) {
    const e = end.map(([x, y]) => [x, m > 0 ? y : 2 * MID - y]), mid = m > 0 ? 0.41 : 2 * MID - 0.41;
    face(e, top - 0.006, SHADE.face, (x, y) => [(x + 0.42) * 4, (y - mid) * 6]); side(e, top - 0.006, low, SHADE.side);
    face([[-0.455, mid + 0.022], [-0.415, mid + 0.022], [-0.415, mid - 0.022], [-0.455, mid - 0.022]], top - 0.002, SHADE.gap);       // the bolt
  }
  // seen from outside all go round the same way as the rim's
  for (const v of t) {
    const [a, b, c] = v.map((i) => p[i]), u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]), g = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const want = v.reduce((q, i) => q.map((x, j) => x + n[i][j]), [0, 0, 0]); if (g[0] * want[0] + g[1] * want[1] + g[2] * want[2] < 0) v.reverse();
  }
  return { p, n, s, t };
}
// The 5-V-spoke's openings are only in its picture, its mesh is a closed dish: what is seen through them is painted into the picture (the brake disc), and the
// caliper lies on the dish, cut to the openings. The measures are those of v_spoke in tools/make_wheels.py
const V = { W: 0.022, FO: 0.027, FI: 0.052, MID: 0.009, SLOPE: 0.336, OUT: 0.836, IN: 0.353, D: Math.PI / 5,
  r: [0, 0.11, 0.2, 0.31, 0.55, 0.8, 0.93, 0.975, 1], z: [-0.135, -0.135, -0.135, -0.108, -0.064, -0.027, -0.011, -0.002, -0.016] };
/** > 0 in the openings of the 5-V-spoke, and by how much. x, y: in rim radii, from the middle of the wheel */
export function vOpening(x, y) {
  const { W, FO, FI, MID, SLOPE, OUT, IN, D } = V, r = Math.hypot(x, y) * (0.966 / 0.985), t = Math.atan2(x, y) + D, fold = Math.abs(t - 2 * D * Math.floor(t / (2 * D)) - D);
  const along = r * Math.cos(fold - D), across = r * Math.sin(D - fold), off = (across - (MID + (along - 0.15) * SLOPE)) / Math.hypot(1, SLOPE);
  const rounded = (rho, ...d) => rho - Math.hypot(...d.map((q) => Math.max(rho - q, 0)));
  return Math.max(rounded(0.05, off - W - FO, OUT - r, r - IN), rounded(0.022, -off - W - FI, OUT - r, r - IN));
}
/** the brake disc as the openings show it: g, the picture's grey there, and the disc over it */
function vDisc(g, x, y) {
  const r = Math.hypot(x, y), open = Math.min(1, Math.max(0, vOpening(x, y) * 262 + 0.5)) * Math.min(1, Math.max(0, (0.65 - r) * 262));
  if (!open) return g;
  const shade = 0.45 + 0.55 * Math.min(1, Math.max(0, vOpening(x, y) / 0.035)), light = 0.5 + 0.5 * Math.cos(5 * Math.atan2(x, y));
  const disc = r > 0.632 ? 58 : r > 0.38 ? 36 + 10 * light + 4 * Math.sin(r * 190) : r > 0.357 ? 14 : 24 + 6 * light;      // the disc's edge, the friction ring, the bell
  return Math.round(g + open * (disc * shade - g));
}
/** The file keeps a corner's place in steps of a few thousandths, and moving the wheels (size, camber) rounds it again: too coarse for
 *  the small round hub cap, which came out angular. So at the very end the corners around the hub take the picture exactly where
 *  they lie: its place in the picture is fitted to their places (the rounding averages out) and written anew */
export function trueHub(bytes, model) {
  const out = Uint8Array.from(bytes), dv = new DataView(out.buffer), car = new CarFile(bytes, model), L = car.meshLayout(TIRES), m = car.mesh(TIRES), S = car.image(ATLAS).img.width, front = model.front || FRONT;
  const wheels = {};
  for (const i of new Set(m.subs.find((q) => q.mat === MAT.RIM).indices)) {
    const u = m.uvs[2 * i] * S - front.x, v = (1 - m.uvs[2 * i + 1]) * S - front.y;
    if (Math.hypot(u, v) < 0.25 * 262 * (S / 2048)) (wheels[`${Math.sign(m.positions[3 * i])}${Math.sign(m.positions[3 * i + 2])}`] ||= []).push([i, [1, ...m.positions.subarray(3 * i, 3 * i + 3)], u, v]);
  }
  for (const near of Object.values(wheels)) {
    const mean = [0, 1, 2, 3].map((k) => (k ? near.reduce((q, p) => q + p[1][k], 0) / near.length : 0));
    for (const which of [2, 3]) {                       // least squares: place in the picture = a + b x + c y + d z
      const rows = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]);
      for (const p of near) { const f = p[1].map((x, k) => x - mean[k]); for (let a = 0; a < 4; a++) { for (let b = 0; b < 4; b++) rows[a][b] += f[a] * f[b]; rows[a][4] += f[a] * p[which]; } }
      rows[3][3] += 1e-6;                                // (a flat middle: nothing to learn from its depth)
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const q = rows[b][a] / rows[a][a]; for (let c = a; c < 5; c++) rows[b][c] -= q * rows[a][c]; }
      const x = [0, 0, 0, 0]; for (let a = 3; a >= 0; a--) x[a] = (rows[a][4] - x.reduce((q, v, b) => (b > a ? q + rows[a][b] * v : q), 0)) / rows[a][a];
      for (const p of near) {
        const at = p[1].reduce((q, v, k) => q + x[k] * (v - mean[k]), 0);
        dv.setUint16(L.base + p[0] * L.stride + 2 * (4 + which), toHalf(which === 2 ? (front.x + at) / S : 1 - (front.y + at) / S), true);
      }
    }
  }
  return out;
}
/** the 5-V-spoke's hub cap, as on the wheel: glossy black, a fine silver rim, four thin rings. Drawn afresh, the car's own is a few
 *  blurred pixels. x, y: pixels from its middle, y downwards */
function vCap(x, y) {
  const R = FRONT.cap, r = Math.hypot(x, y), ring = R * 0.228, step = ring * 1.46;
  const line = (d, half) => Math.min(1, Math.max(0, half + 0.5 - Math.abs(d)));
  let cover = 0;
  for (const k of [-1.5, -0.5, 0.5, 1.5]) cover = Math.max(cover, line(Math.hypot(x - k * step, y) - ring, Math.max(0.55, R * 0.028)));
  const rim = line(r - R * 0.92, R * 0.05), soft = (d) => Math.min(1, Math.max(0, d / 1.4 + 0.5));
  // gloss: the upper part of the glass-like cap mirrors the light, with a sharp lower edge, and a bright spot
  const gloss = soft(Math.hypot(x + R * 0.25, y - R * 0.9) - R * 1.22) * soft(R * 0.86 - r), spot = Math.exp(-(((x + R * 0.38) ** 2 + (y + R * 0.52) ** 2) / (R * 0.13) ** 2));
  const black = 8 + gloss * (64 - 52 * (y / R)) + 150 * spot * soft(R * 0.86 - r);
  return Math.round(Math.min(240, Math.max(black + (232 - black) * cover, black + (215 - 30 * (y / R) - black) * rim)));
}
/** the dish's depth at a distance from the middle */
const vDeep = (r) => { const k = Math.max(1, V.r.findIndex((q) => q >= r)), a = V.r[k - 1], b = V.r[k]; return r >= 1 ? V.z[8] : V.z[k - 1] + ((V.z[k] - V.z[k - 1]) * (r - a)) / (b - a); };
/** a caliper (as caliper() makes it) cut to the openings and laid on the dish; {p, n, s, t}. The openings are the same mirrored, so one for both sides */
function vCaliper(c, size) {          // size and the turn towards the top: where Audi's picture has it
  const cos = Math.cos(0.3), sin = Math.sin(0.3), turned = ([x, y, z]) => [x * cos + y * sin, y * cos - x * sin, z];
  const low = Math.min(...c.p.map((q) => q[2])), p = [], n = [], s = [], t = [], seen = new Map(), STEP = 0.09;
  const point = (v) => {
    const key = `${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.h.toFixed(4)} ${v.s}`;
    if (!seen.has(key)) { seen.set(key, p.length); p.push([v.x, v.y, vDeep(Math.hypot(v.x, v.y)) + 0.005 + (v.h - low) * 0.25]); n.push(v.n); s.push(v.s); }
    return seen.get(key);
  };
  const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, h: a.h + (b.h - a.h) * k, n: a.n.map((q, i) => q + (b.n[i] - q) * k), s: a.s });
  const cut = (tri) => {
    const long = [0, 1, 2].map((i) => Math.hypot(tri[(i + 1) % 3].x - tri[i].x, tri[(i + 1) % 3].y - tri[i].y)), i = long.indexOf(Math.max(...long));
    if (long[i] > STEP) { const a = tri[i], b = tri[(i + 1) % 3], o = tri[(i + 2) % 3], m = mix(a, b, 0.5); cut([a, m, o]); cut([m, b, o]); return; }
    const f = tri.map((v) => vOpening(v.x, v.y)), out = [];
    for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; if (f[k] > 0) out.push(tri[k]); if (f[k] > 0 !== f[j] > 0) out.push(mix(tri[k], tri[j], f[k] / (f[k] - f[j]))); }
    const ids = out.map(point);
    for (let k = 1; k + 1 < ids.length; k++) if (new Set([ids[0], ids[k], ids[k + 1]]).size === 3) t.push([ids[0], ids[k], ids[k + 1]]);
  };
  for (const tri of c.t) cut(tri.map((i) => { const [x, y] = turned(c.p[i]); return { x: x * size, y: y * size, h: c.p[i][2], n: turned(c.n[i]), s: c.s[i] }; }));
  // the spot in the picture that holds the caliper's greys lies in an opening: covered with the next opening's picture, which looks the same
  const [sx, sy] = [Math.sin(Math.PI / 5) * 0.5, Math.cos(Math.PI / 5) * 0.5], turn = (2 * Math.PI) / 5, slope = (V.z[4] - V.z[3]) / (V.r[4] - V.r[3]), uv = [];
  for (const mirror of [1, -1]) {               // on the car's other side the spot lies mirrored
    const at = p.length;
    for (const [a, b] of [[-0.058, -0.045], [0.058, -0.045], [0.058, 0.045], [-0.058, 0.045]]) {
      const x = mirror * sx + a, y = sy + b, r = Math.hypot(x, y), N = [(-slope * x) / r, (-slope * y) / r, 1];
      uv[p.length] = [x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn)];
      p.push([x, y, vDeep(r) + 0.004]); n.push(N.map((q) => q / Math.hypot(...N))); s.push(0);
    }
    t.push([at, at + 1, at + 2], [at, at + 2, at + 3]);
  }
  return { p, n, s, t, uv };
}
/** how deep the brake disc lies behind the rim's lip, in rim radii */
function discDepth({ positions: p }, centre, tris, lip, R) {
  let deep = Infinity;
  for (let t = 0; t < tris.length; t += 3) {
    const v = [tris[t], tris[t + 1], tris[t + 2]], c = centre[`${Math.sign(p[3 * v[0]])}${Math.sign(p[3 * v[0] + 2])}`], d = v.map((i) => (Math.abs(c[2]) + lip - Math.abs(p[3 * i + 2])) / R), far = v.map((i) => Math.hypot(p[3 * i] - c[0], p[3 * i + 1] - c[1]) / R);
    if (Math.max(...d) - Math.min(...d) < 0.02 && d[0] > 0.18 && d[0] < 0.55 && Math.max(...far) > 0.55 && Math.max(...far) < 0.8) deep = Math.min(deep, d[0]);
  }
  return deep === Infinity ? 0.38 : deep;
}

/** {bytes, atlas} as swapWheels: one of the own wheels (key of OWN) in place of the car's rim, or Audi's rim of another car (key of
 *  RIMS; from: {bytes, model} of that car). set: data/wheels.json; brakes: with calipers, behind the own ones */
export function ownWheels(orig, model, set, key, from, brakes = false) {
  const out = Uint8Array.from(orig), dv = new DataView(out.buffer);
  const src = new CarFile(orig, model), L = src.meshLayout(TIRES), m = src.mesh(TIRES);
  const centre = wheelCentres(m, MAT.RUBBER), st = L.stride;
  const at = (i) => `${Math.sign(m.positions[3 * i])}${Math.sign(m.positions[3 * i + 2])}`;
  const rimSub = L.subs.find((s) => s.mat === MAT.RIM), rim = m.subs.find((s) => s.mat === MAT.RIM);
  const rubber = m.subs.find((s) => s.mat === MAT.RUBBER);
  if (rimSub.width !== 2) throw new Error('wheels: triangles not understood');
  const slots = {};                                             // the A4 rim's vertices, by wheel
  const kept = OWN[key] && model.front ? discs(m, centre, rim.indices, model, set.px, rimSub.cnt - 4 * set[key].t.length, src.widthOf(ATLAS)) : [], stays = new Set(kept);
  for (const i of new Set(rim.indices)) if (!stays.has(i)) (slots[at(i)] ||= []).push(i);
  const disc = rubber.indices.some((i) => { const c = centre[at(i)]; return Math.hypot(m.positions[3 * i] - c[0], m.positions[3 * i + 1] - c[1]) < c[1] / 2; });      // some cars have it with the tyre: it stays
  const w = OWN[key] ? set[key] : borrowed(key, from.bytes, from.model, { tris: Math.floor(rimSub.cnt / 12), verts: Math.min(...Object.values(slots).map((s) => s.length)), disc }, set), nv = w.p.length / 3;
  if (4 * w.t.length > rimSub.cnt) throw new Error('wheels: too many triangles');
  // The A4's wheel is where it was measured; the other cars' (model.front) are a little different, and drawn to another scale
  const a4 = src.image(ATLAS).img, S = a4.width, z = S / 2048, front = model.front || FRONT, k = model.unit ? UNIT / model.unit : 1, rimR = RIM_R * k;
  const used = [...new Set(rim.indices)], lip = model.front ? used.reduce((q, i) => Math.max(q, Math.abs(m.positions[3 * i + 2]) - Math.abs(centre[at(i)][2])), 0) - 0.001 : LIP;
  let n = 0;
  for (const [key, c] of Object.entries(centre)) {
    const side = key.endsWith('-1') ? -1 : 1;                     // the car's other side: turned by 180 degrees
    const ids = slots[key].sort((a, b) => a - b);
    if (ids.length < nv) throw new Error('wheels: too many vertices');
    ids.forEach((id, j) => {                                    // left-over vertices: copies of the last one
      const s = Math.min(j, nv - 1), [x, y, depth] = w.p.slice(3 * s, 3 * s + 3);
      [c[0] + side * x * rimR, c[1] + y * rimR, c[2] + side * (lip + depth * DEPTH * k),
        side * w.n[3 * s], w.n[3 * s + 1], side * w.n[3 * s + 2],
        (front.x + w.uv[2 * s] * set.px * z) / S, 1 - (front.y - w.uv[2 * s + 1] * set.px * z) / S,
      ].forEach((v, a) => dv.setUint16(L.base + id * st + 2 * a, toHalf(v), true));
    });
    for (const t of w.t) dv.setUint16(rimSub.off + 2 * n++, ids[t], true);
  }
  // the calipers, if there is room for them
  const v = key === 'vspoke'; let used2 = nv; const depth = brakes && OWN[key] ? discDepth(m, centre, [...rim.indices, ...rubber.indices], lip, rimR) : 0;
  const pair = depth ? (v ? [false] : [true, false]).map((q) => [true, false].map((f) => (v ? vCaliper(caliper(f, depth, q), 1.04) : caliper(f, depth, q)))).find((c) => 2 * 3 * (c[0].t.length + c[1].t.length) + n + kept.length <= rimSub.cnt && Object.values(slots).every((ids) => ids.length >= nv + c[0].p.length)) : null;
  if (pair) {
    const ahead = Math.min(...Object.values(centre).map((c) => c[0])), [sx, sy] = spotAt(front, z, set.px);
    for (const [key, c] of Object.entries(centre)) {
      const side = key.endsWith('-1') ? -1 : 1, k = model.unit ? UNIT / model.unit : 1, front_ = c[0] === ahead || Math.abs(c[0] - ahead) < 0.5, b = pair[front_ ? 0 : 1], ids = slots[key];
      const m_ = front_ ? -1 : 1;                   // as in Audi's picture: the front calipers behind their axle, the rear ones ahead of it
      b.p.forEach(([x, y, d], j) => [c[0] + m_ * x * rimR, c[1] + y * rimR, c[2] + side * (lip + d * (v ? DEPTH * k : rimR)), m_ * b.n[j][0], b.n[j][1], side * b.n[j][2], (b.uv?.[j] ? front.x + b.uv[j][0] * set.px * z : sx + ((b.s[j] % 3) - 1 + ((j % 3) - 1) * 0.12) * SPOT.px * z) / S, 1 - (b.uv?.[j] ? front.y - b.uv[j][1] * set.px * z : sy + (Math.floor(b.s[j] / 3) - 0.5 + (((j >> 1) % 3) - 1) * 0.12) * SPOT.px * z) / S].forEach((v, a) => dv.setUint16(L.base + ids[nv + j] * st + 2 * a, toHalf(v), true)));
      for (const t of b.t) for (const i of side * m_ < 0 ? [t[2], t[1], t[0]] : t) dv.setUint16(rimSub.off + 2 * n++, ids[nv + i], true);
    }
    used2 += pair[0].p.length;
  }
  // the disc: with more corners if there is room for them
  const more = roundDiscs(m, kept, centre), free = Object.fromEntries(Object.entries(slots).map(([k, ids]) => [k, ids.slice(used2)])), ids = more.added.map(({ p }) => free[`${Math.sign(p[0])}${Math.sign(p[2])}`].shift());
  const round = n + more.tris.length <= rimSub.cnt && ids.every((i) => i !== undefined);
  if (round) more.added.forEach(({ p, n: normal, uv }, j) => [...p, ...normal, uv[0], uv[1]].forEach((v, a) => dv.setUint16(L.base + ids[j] * st + 2 * a, toHalf(v), true)));
  for (const i of round ? more.tris.map((q) => (q < m.count ? q : ids[q - m.count])) : kept) dv.setUint16(rimSub.off + 2 * n++, i, true);
  const last = dv.getUint16(rimSub.off + 2 * (n - 1), true);
  while (n < rimSub.cnt) dv.setUint16(rimSub.off + 2 * n++, last, true);
  if (model.front) fitTyre(dv, L, m, centre, used, rubber.indices, rimR);
  else for (const i of new Set(rubber.indices)) {
    const c = centre[at(i)], dx = m.positions[3 * i] - c[0], dy = m.positions[3 * i + 1] - c[1], r = Math.hypot(dx, dy);
    const ring = TYRE.find(([a]) => Math.abs(a - r) < 0.003);
    if (!ring) continue;
    dv.setUint16(L.base + i * st, toHalf(c[0] + (dx * ring[1]) / r), true);
    dv.setUint16(L.base + i * st + 2, toHalf(c[1] + (dy * ring[1]) / r), true);
  }

  const data = Uint8Array.from(a4.data);
  const tex = w.pixels ? { data: w.pixels } : decodePng(Uint8Array.from(atob(w.png), (c) => c.charCodeAt(0)));
  const [bx, by] = spotAt(front, z, set.px), size = Math.round(set.size * z), x0 = Math.round(front.x - size / 2), y0 = Math.round(front.y - size / 2);
  for (let y = y0; y < y0 + size; y++) {
    for (let x = x0; x < x0 + size; x++) {
      const dx = x - front.x, dy = y - front.y, r = Math.hypot(dx, dy) / z;
      if (r < set.px) data[y * S + x] = r < FRONT.cap && !w.pixels ? Math.min(255, 20 + Math.max(0, a4.data[y * S + x] - 95) * 1.4) : Math.min(brakes ? CALIPER - 4 : 255, tex.data[Math.min(set.size - 1, Math.floor((y - y0) / z)) * set.size + Math.min(set.size - 1, Math.floor((x - x0) / z))]);
      if (v && r < FRONT.cap + 0.5) data[y * S + x] = Math.round(data[y * S + x] + (vCap(dx / z, dy / z) - data[y * S + x]) * Math.min(1, FRONT.cap + 0.5 - r));      // a soft edge
      if (r < set.px && v) data[y * S + x] = vDisc(data[y * S + x], dx / (set.px * z), -dy / (set.px * z));
      const q = pair ? square((x - bx) / z, (y - by) / z) : -1; if (q >= 0) data[y * S + x] = CALIPER + 2 * q;
    }
  }
  return { bytes: out, atlas: { ...a4, data } };
}

/** the triangles of the car's brake discs that belong to its rim's mesh, if there is room for them (corners) and their picture is not in the rim's front view, where the new rim's comes */
function discs({ positions: p, uvs }, centre, rim, { front }, px, room, S) {
  const out = [], side = {}, R = {};
  for (const i of rim) { const k = Math.sign(p[3 * i]) + '' + Math.sign(p[3 * i + 2]), c = centre[k]; side[k] = Math.max(side[k] || 0, Math.abs(p[3 * i + 2])); R[k] = Math.max(R[k] || 0, Math.hypot(p[3 * i] - c[0], p[3 * i + 1] - c[1])); }
  for (let t = 0; t < rim.length; t += 3) {
    const v = [rim[t], rim[t + 1], rim[t + 2]], k = Math.sign(p[3 * v[0]]) + '' + Math.sign(p[3 * v[0] + 2]), c = centre[k];
    const deep = v.map((i) => (side[k] - Math.abs(p[3 * i + 2])) / R[k]);
    if (Math.max(...deep) - Math.min(...deep) > 0.02 || deep[0] < 0.18 || deep[0] > 0.55 || v.some((i) => Math.hypot(p[3 * i] - c[0], p[3 * i + 1] - c[1]) > 0.75 * R[k] || Math.hypot(uvs[2 * i] * S - front.x, (1 - uvs[2 * i + 1]) * S - front.y) < (px * S) / 2048)) continue;
    out.push(...v);
  }
  return out.length <= room ? out : [];
}

/** the parts of the wheels' mesh that the design Wheel turns and does not turn: {Wheel: without the calipers, Calipers}, or {} if it has none. mesh: from withRoundDiscs */
export function wheelParts(car, mesh) {
  const S = car.widthOf('ATLAS'), front = car.model.front || FRONT, z = S / 2048, [bx, by] = spotAt(front, z, 262), used = new Set(), cut = { Wheel: [], Calipers: [] }, rim = mesh.subs.find((s) => s.mat === MAT.RIM);
  const at = (i) => square((mesh.uvs[2 * i] * S - bx) / z, ((1 - mesh.uvs[2 * i + 1]) * S - by) / z);
  for (let t = 0; t < rim.indices.length; t += 3) { const v = rim.indices.slice(t, t + 3), q = Math.min(...Array.from(v, at)); if (q >= 0) used.add(q); cut[q < 0 ? 'Wheel' : 'Calipers'].push(...v); }
  if (!Object.values(SHADE).every((q) => q === SHADE.side || used.has(q))) return {};
  return { Wheel: { ...mesh, subs: mesh.subs.map((s) => (s === rim ? { ...s, indices: Uint32Array.from(cut.Wheel) } : s)) }, Calipers: { ...mesh, subs: [{ ...rim, indices: Uint32Array.from(cut.Calipers) }] } };
}
/** the meshes that stand on the road: the body is lowered, they are not */
export const onRoad = (name) => ['Tires', 'Wheel', 'Calipers'].includes(name);

/** the body texture's texels that the rims show, for their paint: without the brake discs, the cap in the middle and what the tyre shows. car: with its wheels in it */
export function rimTexels(car) {
  const S = car.widthOf('ATLAS'), m = car.mesh(TIRES), centre = wheelCentres(m, MAT.RUBBER), front = car.model.front || FRONT, z = S / 2048, P = m.positions, out = [];
  const at = (i) => `${Math.sign(P[3 * i])}${Math.sign(P[3 * i + 2])}`, far = {}, side = {};
  const hub = (i) => { const c = centre[at(i)]; return Math.hypot(P[3 * i] - c[0], P[3 * i + 1] - c[1]); }, rim = m.subs.find((s) => s.mat === MAT.RIM).indices;
  const texel = (i) => Math.hypot(m.uvs[2 * i] * S - front.x, (1 - m.uvs[2 * i + 1]) * S - front.y);
  for (const i of rim) { const k = at(i); far[k] = Math.max(far[k] || 0, hub(i)); side[k] = Math.max(side[k] || 0, Math.abs(P[3 * i + 2])); }
  let R = Infinity; for (const i of rim) if (hub(i) > 0.97 * far[at(i)] && texel(i) > 30 * z) R = Math.min(R, texel(i));        // the rim's radius in its front view
  const isDisc = (v) => { const k = at(v[0]), d = v.map((i) => (side[k] - Math.abs(P[3 * i + 2])) / far[k]); return Math.max(...d) - Math.min(...d) < 0.02 && d[0] > 0.18 && v.every((i) => hub(i) < 0.75 * far[k]); };
  const mine = uvMask(m, S, (mat, v) => mat === MAT.RIM && !isDisc(v)), mask = maxFilter(mine, S, S, 5), not = uvMask(m, S, (mat) => mat !== MAT.RIM), cap = FRONT.cap / 262;
  const [bx, by] = spotAt(front, z, 262), used = new Set(rim.map((i) => square((m.uvs[2 * i] * S - bx) / z, ((1 - m.uvs[2 * i + 1]) * S - by) / z))), spot = Object.values(SHADE).every((q) => q === SHADE.side || used.has(q)), own = (i) => spot && square(((i % S) - bx) / z, (Math.floor(i / S) - by) / z) >= 0;      // the calipers'
  // the 5-V-spoke's brake disc lies in the rim's picture: it keeps its own grey
  const disc = (i) => { if (car.wheels !== 'vspoke') return false; const x = ((i % S) - front.x) / (262 * z), y = (front.y - Math.floor(i / S)) / (262 * z); return Math.hypot(x, y) < 0.65 && vOpening(x, y) > 0; };
  for (let i = 0; i < S * S; i++) if (own(i) || (mine[i] || (mask[i] && !not[i])) && Math.hypot((i % S) - front.x, Math.floor(i / S) - front.y) > cap * R && !disc(i)) out.push(i);
  return out;
}

/** the tyre's side wall goes from the new rim's edge to the tyre's outside, which stays */
function fitTyre(dv, L, m, centre, rim, rubber, to) {
  const place = (i) => { const c = centre[`${Math.sign(m.positions[3 * i])}${Math.sign(m.positions[3 * i + 2])}`], dx = m.positions[3 * i] - c[0], dy = m.positions[3 * i + 1] - c[1]; return [c, dx, dy, Math.hypot(dx, dy)]; };
  const far = (ids) => ids.reduce((q, i) => Math.max(q, place(i)[3]), 0), from = far(rim), all = [...new Set(rubber)], end = far(all);
  for (const i of all) {
    const [c, dx, dy, r] = place(i), k = r <= from ? to / from : r >= end ? 1 : (to + ((r - from) * (end - to)) / (end - from)) / r;
    [c[0] + dx * k, c[1] + dy * k].forEach((v, a) => dv.setUint16(L.base + i * L.stride + 2 * a, toHalf(v), true));
  }
}

const INCH = 0.0127 / 0.6684;                                  // radius per inch of diameter, in the model's units
/** the car menu file with its rims in another size: they grow around the hub, the tyre's side wall gives way and its outside
 *  stays, so the car keeps its height. bytes: from ownWheels, swapWheels or Audi's; wheels: which design it has */
export function resize(bytes, model, opts) {
  const sizes = model.rims || SIZES, step = rimSize(opts, sizes) - (isPut(opts.wheels) ? SIZES.own : sizes.audi);
  if (!step) return bytes;
  const out = Uint8Array.from(bytes), dv = new DataView(out.buffer), src = new CarFile(bytes, model), L = src.meshLayout(TIRES), m = src.mesh(TIRES);
  const centre = wheelCentres(m, MAT.RUBBER), used = (mat) => new Set(m.subs.find((s) => s.mat === mat).indices);
  const place = (i) => { const c = centre[`${Math.sign(m.positions[3 * i])}${Math.sign(m.positions[3 * i + 2])}`], dx = m.positions[3 * i] - c[0], dy = m.positions[3 * i + 1] - c[1]; return [c, dx, dy, Math.hypot(dx, dy)]; };
  const rim = used(MAT.RIM), rubber = used(MAT.RUBBER), far = (ids) => [...ids].reduce((q, i) => Math.max(q, place(i)[3]), 0);
  const from = far(rim), to = from + step * INCH * (model.unit ? UNIT / model.unit : 1), end = far(rubber);
  const move = (i, scale) => { const [c, dx, dy, r] = place(i), k = scale(r); [c[0] + dx * k, c[1] + dy * k].forEach((v, a) => dv.setUint16(L.base + i * L.stride + 2 * a, toHalf(v), true)); };
  for (const i of rim) move(i, () => to / from);
  for (const i of rubber) if (!rim.has(i)) move(i, (r) => (r <= from ? to / from : r >= end ? 1 : (to + ((r - from) * (end - to)) / (end - from)) / r));
  return out;
}

/** the lowest a car can go in cm: down to the ground, as with an air suspension; and from where on its wheels lean in at the top, by how
 *  many degrees at the lowest at least. The RS4's sills are lower */
const LOW = { max: 20, lean: 11, by: 3 }, RS4 = 17;
export const lowest = (model, bumpers) => { const low = model.low || LOW; return bumpers === 'rs4' ? { ...low, lean: 7.5, max: Math.min(low.max, RS4) } : low; };
/** how much the wheels lean, in degrees */
export const camber = (model, lowerCm, bumpers) => { const { max, lean, by } = lowest(model, bumpers); return (by * Math.max(0, Math.min(max, lowerCm) - lean)) / (max - lean); };

const CELL = 0.008, GAP = 0.004, WIDER = 0.045;                // measuring grid; what stays free under the wing; how far wheels may move out at most
const MOST = Math.tan((5 * Math.PI) / 180);                   // more would look odd
/** the car menu file with the wheels of a very low car flush with the wings: they lean in at the top, around their hubs, a little or as
 *  much as it takes to fit under the wing (up to a limit, then they move in), each axle by itself.
 *  dy: how far the body is lowered, in the model's units */
export function lean(bytes, model, opts, dy) {
  const slope = Math.tan((camber(model, opts.lowerCm, opts.bumpers) * Math.PI) / 180);
  if (!slope) return bytes;
  const out = Uint8Array.from(bytes), dv = new DataView(out.buffer), src = new CarFile(bytes, model), L = src.meshLayout(TIRES), T = src.mesh(TIRES), E = src.mesh('Exterior');
  const centre = wheelCentres(T, MAT.RUBBER), wide = T.positions.reduce((q, v, i) => (i % 3 === 2 ? Math.max(q, v) : q), 0);
  const shift = {}, tilt = {}, limit = {}, behind = {}, rise = src.rideHeight();
  for (const k of ['-11', '11']) {                               // the front and the rear wheel on the side z > 0
    const [cx, cy] = centre[k], n = Math.ceil((2.6 * cy) / CELL), x0 = cx - 1.3 * cy, skin = new Float32Array(n * n).fill(-9), wheel = new Float32Array(n * n).fill(-9);
    // the outermost point of each cell of a side view (paint), or the highest of a view from above (over)
    const draw = (buf, p, rows) => {
      const e = [p[1][0] - p[0][0], p[1][1] - p[0][1]], f = [p[2][0] - p[0][0], p[2][1] - p[0][1]], area = e[0] * f[1] - e[1] * f[0];
      if (Math.abs(area) < 1e-9) return;
      const range = (a, o) => [Math.max(0, Math.floor((Math.min(p[0][a], p[1][a], p[2][a]) - o) / CELL)), Math.min((a ? rows : n) - 1, Math.ceil((Math.max(p[0][a], p[1][a], p[2][a]) - o) / CELL))];
      const [xa, xb] = range(0, x0), [ya, yb] = range(1, 0);
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
        const X = (x + 0.5) * CELL + x0 - p[0][0], Y = (y + 0.5) * CELL - p[0][1], u = (X * f[1] - Y * f[0]) / area, w = (e[0] * Y - e[1] * X) / area;
        if (u < 0 || w < 0 || u + w > 1) continue;
        const z = p[0][2] + u * (p[1][2] - p[0][2]) + w * (p[2][2] - p[0][2]);
        if (z > buf[y * n + x]) buf[y * n + x] = z;
      }
    };
    const paint = (buf, p) => draw(buf, p, n), over = (buf, p) => draw(buf, p, Math.ceil(1.7 / CELL));
    const near = (p) => p.some((q) => Math.abs(q[0] - cx) < 1.3 * cy) && p.every((q) => q[2] > 0);
    const corner = (g, i) => [g.positions[3 * i], g.positions[3 * i + 1], g.positions[3 * i + 2]];
    for (const { mat, indices } of E.subs) {
      if (mat !== MAT.PAINT && mat !== MAT.PLASTIC && mat !== MAT.PLASTIC_DARK) continue;
      for (let i = 0; i < indices.length; i += 3) {
        const v = [indices[i], indices[i + 1], indices[i + 2]], p = v.map((q) => corner(E, q));
        if (!near(p) || (p[0][2] + p[1][2] + p[2][2]) / 3 < wide - 0.22 || v.reduce((q, a) => q + E.normals[3 * a + 2] / 3, 0) < 0.45) continue;      // the outside of the wing, not the arch behind it
        for (const q of p) q[1] += dy + rise;
        paint(skin, p);
      }
    }
    for (const { indices } of T.subs) for (let i = 0; i < indices.length; i += 3) {
      const p = [indices[i], indices[i + 1], indices[i + 2]].map((q) => corner(T, q));
      if (near(p)) paint(wheel, p);
    }
    // leaning moves a point by its height above the hub: how much room is left at a slope, and which slope makes room for a shift. The tyre's
    // top does not count: the wing hides it and gets narrower up there, so it gives way (below) instead of taking the whole wheel in
    const cells = [];
    for (let i = 0; i < n * n; i++) if (skin[i] > 0 && wheel[i] > 0 && (Math.floor(i / n) + 0.5) * CELL < 1.8 * cy) cells.push([skin[i] - wheel[i] - GAP, (Math.floor(i / n) + 0.5) * CELL - cy]);
    const room = (s) => cells.reduce((q, [free, up]) => Math.min(q, free + up * s), 9);
    const axle = k[0] === '-' ? -1 : 1, most = (px) => px.reduce((q, v) => Math.max(q, v), 0);
    const want = cells.length ? Math.max(0, Math.min(room(slope), WIDER, most(skin) - most(wheel))) : 0;                 // not further out than the body
    let s = slope;
    for (const [free, up] of cells) if (up > 0.4 * cy && want - free > up * s) s = Math.min(MOST, (want - free) / up);
    tilt[axle] = s;
    shift[axle] = cells.length ? Math.min(want, room(s)) : want;
    behind[axle] = (x, y) => { let z = 9; for (let a = -4; a <= 4; a += 2) for (let b = -4; b <= 4; b += 2) { const X = Math.floor((x - x0) / CELL) + a, Y = Math.floor(y / CELL) + b, q = X >= 0 && Y >= 0 && X < n && Y < n ? skin[Y * n + X] : -9; if (q > 0) z = Math.min(z, q - GAP); } return z; };
    // from above: how high a wheel may reach below the wing and the bonnet
    const zn = Math.ceil(1.7 / CELL), roof = new Float32Array(n * zn).fill(-9);
    for (const { mat, indices } of E.subs) {
      if (mat !== MAT.PAINT && mat !== MAT.PLASTIC && mat !== MAT.PLASTIC_DARK) continue;
      for (let i = 0; i < indices.length; i += 3) {
        const v = [indices[i], indices[i + 1], indices[i + 2]], p = v.map((q) => corner(E, q));
        if (!near(p) || Math.min(p[0][1], p[1][1], p[2][1]) < cy || v.reduce((q, a) => q + E.normals[3 * a + 1] / 3, 0) < 0.12) continue;
        over(roof, p.map(([x, y, z]) => [x, z, y + dy + rise]));
      }
    }
    limit[axle] = (x, z) => { let y = 9; for (let a = -4; a <= 4; a += 2) for (let b = -4; b <= 4; b += 2) { const X = Math.floor((x - x0) / CELL) + a, Z = Math.floor(z / CELL) + b, r = X >= 0 && Z >= 0 && X < n && Z < zn ? roof[Z * n + X] : -9; if (r > 0) y = Math.min(y, r); } return y - 7 * GAP; };
  }
  for (let i = 0; i < L.nv; i++) {
    const [x, y, z] = [0, 1, 2].map((a) => T.positions[3 * i + a]), side = Math.sign(z), axle = Math.sign(x), [, cy] = centre[`${axle}${side}`];
    let Z = z + side * (shift[axle] - (y - cy) * tilt[axle]);
    if (y > 1.4 * cy && Math.abs(z) > wide - 0.22) Z = side * Math.min(Math.abs(Z), behind[axle](x, y));                         // behind the wing
    dv.setUint16(L.base + i * L.stride + 4, toHalf(Z), true);
    // very low there is less room under the wing than the tyre is high: up there, where nobody sees it, it is pressed flat
    if (y > cy) { const top = limit[axle](x, Math.abs(Z)); if (y > top) dv.setUint16(L.base + i * L.stride + 2, toHalf(Math.max(cy, top)), true); }
  }
  return out;
}
