// The front brake calipers for the design Wheel, those of the S and RS models and the A4's for all others, painted pixel by pixel: reliefs from photos, with the paint's gloss and the logo
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, soft = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return b * (1 - h) + a * h - k * h * (1 - h); };
const LONG = 0.74;                                            // half its length, in radians
const inner = (t) => 0.400 + 0.045 * (t / LONG) ** 4, ridge = (t) => 0.545 - 0.035 * (t / LONG) ** 2;
const outer = (t) => { const u = Math.abs(t) / LONG; return 0.672 - 0.030 * ease(0.26, 0.42, u) - 0.120 * ease(0.45, 1.05, u); };
/** the relief's height at radius r and angle t from its middle, and how far inside its outline that is; all in rim radii */
function relief(r, t) {
  const d = soft(soft(r - inner(t), outer(t) - r, 0.03), (LONG - Math.abs(t)) * 0.5, 0.05), e = clamp(d / 0.028); let h = 0.026 * Math.sqrt(1 - (1 - e) ** 2);
  const up = r - ridge(t); h -= 0.030 * ease(-0.004, 0.035, up) + 0.20 * Math.max(0, up - 0.03);
  h += 0.006 * ease(0.05, 0, Math.abs(up + 0.055));                          // the band is a little round
  for (const at of [0, 0.27, -0.27]) h += 0.018 * ease(0.060, 0.042, Math.hypot((t - at) * 0.56, up - 0.012)) * ease(-0.01, 0.02, up);      // over the pistons
  for (const at of [0.53, -0.53]) h -= 0.030 * ease(1.15, 0.55, Math.hypot(((t - at) * 0.56) / 0.085, (up - 0.034) / 0.034));                 // the hollows
  return [h, d];
}
/** the S models' caliper: one smooth piece that reaches over the disc, a flat plate with the logo on it, the holder at both ends and below. x along it, y outwards */
function smooth(x, y) {
  const u = Math.abs(x), top = 0.672 - 1.05 * x * x, plate = 0.592 - 0.95 * x * x, ends = Math.min(0.335 - u, (0.335 - u + (y - 0.462) * 0.62) * 0.85, (0.335 - u + (0.560 - y) * 0.9) * 0.74);
  const over = soft(top - y, 0.262 - u, 0.02), holder = soft(ends, y - 0.396, 0.02), d = Math.max(Math.min(over, y - 0.43), Math.min(holder, top - y)); if (d <= 0) return [0, d];
  const e = clamp(d / 0.022); let h = 0.020 * Math.sqrt(1 - (1 - e) ** 2);
  const face = soft(soft(plate - y, y - 0.449, 0.012), 0.224 - u, 0.012);                                       // inside the plate
  const roll = clamp((y - plate) / Math.max(0.02, top - plate)); if (y > plate && u < 0.262) h += 0.016 * ease(0, 0.012, y - plate) - 0.040 * roll ** 2.2;      // the bridge bends away over the disc
  h += 0.006 * ease(0, 0.008, face); h -= 0.010 * ease(0.007, 0, Math.abs(face + 0.004)) * ease(0.446, 0.452, y);      // the plate and the gap around it
  if (y < 0.449) h += 0.007 * ease(0.449, 0.440, y);                                                          // the bar below
  h -= 0.026 * ease(1.15, 0.7, Math.max(Math.abs(u - 0.256) / 0.020, Math.abs(y - 0.492) / 0.032));             // the windows at the pads' ends
  h -= 0.012 * ease(0.007, 0, Math.abs(u - 0.266)) * ease(0.535, 0.55, y);                                       // between the bridge and the holder
  h -= 0.006 * ease(1.2, 0.7, Math.max(Math.abs(u - 0.150) / 0.028, Math.abs(y - 0.458) / 0.005));                // two notches
  return [h, d];
}
/** the caliper of the A4 without an S: cast in one piece, a machined band that follows the disc, the pistons' housing towards the hub, the bleed screw at one end */
const band = (r, t) => { const u = Math.abs(t), to = 0.638 - 0.16 * t * t, from = 0.530 - 0.10 * t * t; return soft(soft(to - r, r - from, 0.008), Math.min((0.43 - u) * 0.58, ((0.43 - u) * 0.58 + (to - r)) * 0.75 - 0.022), 0.008); };
function cast(r, t) {
  const u = Math.abs(t), out = 0.676 - 0.20 * Math.max(0, u - 0.25) ** 1.5 - 0.10 * ease(0.52, 0.66, u), into = 0.408 + 0.022 * ease(0.17, 0, u) + 0.018 * ease(0.27, 0.42, u) + 0.050 * ease(0.42, 0.54, u);
  const d = soft(soft(r - into, out - r, 0.02), (0.63 - u) * 0.55, 0.035); if (d <= 0) return [0, d];
  const e = clamp(d / 0.024); let h = 0.020 * Math.sqrt(1 - (1 - e) ** 2); const b = band(r, t);
  h -= 0.045 * Math.max(0, r - 0.640) + 1.6 * Math.max(0, r - 0.645) ** 2 * 6;                                   // it bends away over the disc
  const house = Math.min(r - into - 0.018, 0.508 - r - 0.10 * t * t, (0.40 - u) * 0.55); h += 0.006 * ease(-0.012, 0.016, house);       // over the pistons
  h += 0.008 * ease(-0.009, 0.001, b);                                                                         // the machined band stands out a little
  h -= 0.020 * ease(1.1, 0.5, Math.hypot(((t - 0.535) * 0.56) / 0.036, (r - 0.520) / 0.046));                      // around the bleed screw
  h += 0.016 * ease(0.013, 0.009, Math.hypot((t - 0.535) * 0.56, r - 0.520));
  h += 0.007 * ease(0.026, 0.012, Math.hypot((t + 0.525) * 0.56, r - 0.530));                                     // where the pipe goes in
  return [h, d];
}
const arc = (cx, cy, rx, ry, a, b) => Array.from({ length: 9 }, (_, i) => { const w = ((a + ((b - a) * i) / 8) * Math.PI) / 180; return [cx + rx * Math.cos(w), cy + ry * Math.sin(w)]; });
// the logo, measured on photos, in heights of its parallelogram: the letters lie over that one's right edge and are lower than it
const WL = 0.95, HL = 0.64, FROM = 0.125, HALF = 0.071, T1 = HL - HALF, M1 = 0.32, B1 = HALF;
const S = [[[WL - 0.05, T1 - 0.095], [WL - 0.075, T1 - 0.03], [WL - 0.15, T1], ...arc(0.195, (T1 + M1) / 2, 0.125, (T1 - M1) / 2, 90, 270), ...arc(WL - 0.195, (M1 + B1) / 2, 0.125, (M1 - B1) / 2, 90, -90), [0.15, B1], [0.075, B1 + 0.03], [0.05, B1 + 0.095]]];
const R = [[[HALF, 0], [HALF, T1 - 0.07], [HALF + 0.025, T1 - 0.02], [HALF + 0.08, T1], ...arc(WL - 0.20, (T1 + 0.29) / 2, 0.13, (T1 - 0.29) / 2, 90, -90), [HALF, 0.29]], [[WL - 0.22, 0.29], [WL - 0.13, 0.26], [WL - 0.10, 0.19], [WL - 0.10, 0]]];
const near = (x, y, line) => { let m = 9; for (let i = 0; i + 1 < line.length; i++) { const [a, b] = line[i], [c, d] = line[i + 1], u = c - a, v = d - b, k = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v || 1)); m = Math.min(m, Math.hypot(x - a - k * u, y - b - k * v)); } return m; };
const H = 0.078, SLANT = 0.33, WORDS = { S: [[S, 0.63]], RS: [[R, 0.62], [S, 1.63]] }, WIDE = { S: 1.58, RS: 2.58 };
/** Mesh strips following the same slanted letter strokes as the Wheel picture. */
export function caliperLetters(word) {
  const faces = [];
  for (const [lines, offset] of WORDS[word]) for (const stroke of lines) {
    const line = stroke.filter((_, i) => i % 3 === 0 || i === stroke.length - 1);
    for (let i = 1; i < line.length; i++) {
      const [x0, y0] = line[i - 1], [x1, y1] = line[i];
      const length = Math.hypot(x1 - x0, y1 - y0);
      if (!length) continue;
      const dx = (y1 - y0) * HALF / length, dy = (x1 - x0) * HALF / length;
      faces.push([[x0 + dx, y0 - dy], [x1 + dx, y1 - dy], [x1 - dx, y1 + dy], [x0 - dx, y0 + dy]].map(([x, y]) => {
        const height = clamp(y, 0, HL) + FROM - 0.5;
        return [H * (x + offset - WIDE[word] / 2 + SLANT * height), H * height];
      }));
    }
  }
  return faces;
}
/** what of the logo is at x along the word, y above its middle: [light, red], 0..1. px: a pixel's size; red: 1 on red paint, where a thin light frame stands for the red field */
function logo(word, x, y, px, red) {
  const v = y / H + 0.5, u = x / H + WIDE[word] / 2 - SLANT * (v - 0.5), p = (px / H) * 0.5, on = (d) => clamp(0.5 - d / (2 * p)), box = Math.max((-u) * 0.95, (u - 1.03) * 0.95, -v, v - 1), row = Math.max(FROM - v, v - FROM - HL); let light = 0, gap = 0;
  for (const [lines, at] of WORDS[word]) for (const l of lines) { const d = Math.max(near(u - at, v - FROM, l) - HALF, row); light = Math.max(light, on(d)); gap = Math.max(gap, on(d - 0.03)); }
  const frame = red * 0.8 * on(box) * (1 - on(box + 0.036)) * (1 - gap); return [Math.max(light, frame), on(box) * (1 - light) * (1 - frame)];
}
/** RGBA 0..1, w x h pixels, the colours times their alpha. [cx, cy]: the hub; R: the rim's radius in pixels; colour: [r, g, b] 0..1; word: S, RS or none; turn: how far below the axle its middle lies, in radians: none, as in the 3D car */
export function caliperPicture(w, h, [cx, cy], R, { colour, word }, turn = 0) {
  const out = new Float32Array(4 * w * h), K = 3, one = word === 'S', metal = !word && Math.max(...colour) - Math.min(...colour) < 0.05 && colour[0] > 0.2 ? 1 : 0, plain = colour[0] > 0.4 && colour[1] < 0.15 && colour[2] < 0.2 ? 1 : 0, base = colour.map((v) => v ** 2.2), e = 0.0025;
  for (let y = Math.max(0, Math.floor(cy - 0.7 * R)); y < Math.min(h, cy + 0.7 * R); y++) for (let x = Math.max(0, Math.floor(cx - 0.7 * R)); x < Math.min(w, cx); x++) {
    if (Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R - 0.53) > 0.16) continue;
    const sum = [0, 0, 0, 0];
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
      const X = (x + (i + 0.5) / K - cx) / R, Y = (cy - y - (j + 0.5) / K) / R, at = (a, b) => { const p = Math.hypot(a, b), w = Math.atan2(b, -a) + turn; return one ? smooth(p * Math.sin(w), p * Math.cos(w)) : word ? relief(p, w) : cast(p, w); }, [high, d] = at(X, Y); if (d <= 0) continue;
      let nx = (high - at(X + e, Y)[0]) / e, ny = (high - at(X, Y + e)[0]) / e; const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l; const nz = 1 / l;
      const t = Math.atan2(Y, -X) + turn, r = Math.hypot(X, Y), [light, red] = word ? logo(word, r * Math.sin(t), r * Math.cos(t) - (one ? 0.514 : 0.474), 1 / R, plain) : [0, 0];
      // light from above and a little from the left, and a bright window above the car in the clear coat
      const diffuse = clamp(nx * -0.42 + ny * 0.72 + nz * 0.50) ** 1.3 * (0.55 + 0.45 * ease(-0.45, 0.25, Y)), rx = 2 * nz * nx, ry = 2 * nz * ny, window = ease(0.22, 0.60, ry) * ease(1.02, 0.8, ry) * ease(0.95, 0.5, Math.abs(rx + 0.15)), rimlight = ease(0.45, 0.9, -rx) * 0.25, shade = ease(0, 0.02, d) * 0.6 + 0.4 - (one ? 0.5 * ease(1.1, 0.75, Math.max(Math.abs(Math.abs(r * Math.sin(t)) - 0.256) / 0.020, Math.abs(r * Math.cos(t) - 0.492) / 0.032)) : !word ? 0.25 * ease(0.006, 0, Math.abs(band(r, t) + 0.010)) : 0.45 * ease(0.03, -0.004, Math.abs(r - ridge(t) - 0.018)) * ease(0.01, 0.03, d));
      // in the windows at the pads' ends: dark, with the springs' metal; without a word the opening above the pads
      const ax = one ? Math.abs(r * Math.sin(t)) - 0.256 : 9, ay = r * Math.cos(t) - 0.492, dark = word ? ease(1.02, 0.85, Math.max(Math.abs(ax) / 0.018, Math.abs(ay) / 0.030)) : ease(1.1, 0.9, Math.max(Math.abs(t) / 0.05, (0.676 - r) / 0.016)), clip = !word ? 0 : dark * ease(1.15, 0.8, Math.max(Math.abs(ax + 0.003) / 0.010, Math.abs(ay + 0.006) / 0.006));
      const flat = word ? 0 : ease(-0.001, 0.003, band(r, t));                                                        // bare metal shines through where it is machined
      for (let q = 0; q < 3; q++) {
        let c = ((base[q] * (1 - flat * metal) + (base[q] * 0.5 + 0.20) * flat * metal) * (1 - dark) + 0.012 * dark) * (0.10 + 1.0 * diffuse) + 0.22 * clip; if (red && !plain) c = c * (1 - red) + [0.62, 0.004, 0.012][q] * (0.14 + 1.0 * diffuse) * red; if (light) c = c * (1 - light) + (0.12 + 0.75 * diffuse) * light;
        sum[q] += c * shade + (0.13 * window * (q ? 0.8 : 1) + 0.05 * rimlight + 0.003) * (1 - 0.6 * light);
      }
      sum[3]++;
    }
    const n = sum[3], o = 4 * (y * w + x); if (n) { for (let q = 0; q < 3; q++) out[o + q] = clamp(sum[q] / n) ** (1 / 2.2) * (n / (K * K)); out[o + 3] = n / (K * K); }
  }
  return out;
}
