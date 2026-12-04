// Deterministic math core: stable hashes, seeded RNG, FBM noise, path builders.
// Everything here is pure: same inputs, same outputs, across tabs and passes.

export const TAU = Math.PI * 2;

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Deterministic string/value hash (FNV-1a style mixing). Any parts allowed.
export function hash(...parts) {
  let h = 0x811c9dc5;
  for (const part of parts) {
    const s = String(part);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

// Mulberry32 seeded PRNG factory.
export function rng(seed) {
  let a = (typeof seed === 'number' ? seed >>> 0 : hash(seed)) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(x, y, seed) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ (seed | 0);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

// Value noise in [0,1], smooth bilinear interpolation on integer lattice.
export function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = lattice(xi, yi, seed), b = lattice(xi + 1, yi, seed);
  const c = lattice(xi, yi + 1, seed), d = lattice(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

// Fractal Brownian motion, [0,1].
export function fbm(x, y, seed = 0, octaves = 4) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise2(x * freq, y * freq, seed + o * 101);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export const rot = (pt, ang) => {
  const c = Math.cos(ang), s = Math.sin(ang);
  return [pt[0] * c - pt[1] * s, pt[0] * s + pt[1] * c];
};

// Catmull-Rom interpolation through control points.
function cr(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t +
    (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
    (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
  return [f(0), f(1)];
}

// Open smooth path through pts, subdivided; returns dense polyline.
export function smoothPath(pts, subdiv = 6) {
  if (pts.length < 3) return pts.map(p => [p[0], p[1]]);
  const ext = [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    for (let s = 0; s < subdiv; s++) out.push(cr(ext[i], ext[i + 1], ext[i + 2], ext[i + 3], s / subdiv));
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  return out;
}

// Closed smooth loop through pts.
export function smoothLoop(pts, subdiv = 6) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < subdiv; s++) out.push(cr(p0, p1, p2, p3, s / subdiv));
  }
  return out;
}

// Resample a polyline at uniform arc-length spacing.
export function resample(pts, step) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0].slice()];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    let [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    let segLen = Math.hypot(bx - ax, by - ay);
    while (carry + segLen >= step) {
      const t = (step - carry) / segLen;
      ax = ax + (bx - ax) * t; ay = ay + (by - ay) * t;
      out.push([ax, ay]);
      segLen = Math.hypot(bx - ax, by - ay);
      carry = 0;
    }
    carry += segLen;
  }
  return out;
}

// Build a tapered ribbon polygon (left edge forward, right edge back).
// halfWidthFn(u) receives normalized position along the polyline.
export function ribbon(pts, halfWidthFn) {
  if (pts.length < 2) return [];
  const n = pts.length - 1;
  const left = [], right = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const [px, py] = pts[i];
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(n, i + 1)];
    let dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const w = Math.max(0.2, halfWidthFn(u));
    left.push([px - dy * w, py + dx * w]);
    right.push([px + dy * w, py - dx * w]);
  }
  return [...left, ...right.reverse()];
}

// Two-circle intersection: returns the candidate with larger x (forward bend).
export function ikKnee(a, b, l1, l2) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.hypot(dx, dy);
  const dc = clamp(d, Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.001);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc), -1, 1);
  const off = Math.acos(cosA);
  const c1 = [a[0] + l1 * Math.cos(base + off), a[1] + l1 * Math.sin(base + off)];
  const c2 = [a[0] + l1 * Math.cos(base - off), a[1] + l1 * Math.sin(base - off)];
  return c1[0] >= c2[0] ? c1 : c2;
}