// Ink brushes: xieyi dry-brush strokes, wash blots, impasto dabs, eroded stamps.
import { rng, noise2, fbm, clamp, resample, ribbon, smoothPath, TAU } from './math.js';
import { mkCanvas, blurBuffer } from './bake.js';

const PRESSURE = [[0, 0.7], [0.08, 1.05], [0.35, 1], [0.75, 0.86], [1, 0.28]];

function pressureAt(u) {
  for (let i = 1; i < PRESSURE.length; i++) {
    if (u <= PRESSURE[i][0]) {
      const [u0, p0] = PRESSURE[i - 1], [u1, p1] = PRESSURE[i];
      const t = (u - u0) / (u1 - u0 || 1);
      return p0 + (p1 - p0) * t;
    }
  }
  return PRESSURE.at(-1)[1];
}

function bounds(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x; if (x > x1) x1 = x;
    if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

function pathFrom(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

// Xieyi stroke: wet blurred core + 14 bristle filaments that skip over paper tooth.
export function xieyiStroke(ctx, pts, opts = {}) {
  const {
    width = 14, color = '#1a1a1e', seed = 1, alpha = 0.92,
    bristles = 14, tremor = 1.6, core = true, dryFrom = 0.35,
  } = opts;
  if (pts.length < 2) return;
  const dense = resample(pts, Math.max(3, width * 0.35));
  const n = dense.length - 1;
  ctx.save();
  ctx.lineCap = 'round';
  // Soft wet-ink core with blurred edge (software blur for determinism)
  if (core) {
    const poly = ribbon(dense, u => (width * 0.5) * pressureAt(u));
    const [bx, by, bw, bh] = bounds(pts);
    const pad = Math.ceil(width);
    const bc = mkCanvas(Math.ceil(bw + pad * 2), Math.ceil(bh + pad * 2));
    const bg = bc.getContext('2d');
    bg.save();
    bg.translate(-Math.floor(bx) + pad, -Math.floor(by) + pad);
    bg.fillStyle = color;
    pathFrom(bg, poly);
    bg.fill();
    bg.restore();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = alpha * 0.5;
    ctx.drawImage(blurBuffer(bc, Math.max(1, Math.round(width * 0.12))), Math.floor(bx) - pad, Math.floor(by) - pad);
    ctx.globalAlpha = alpha * 0.32;
    ctx.fillStyle = color;
    const solid = ribbon(dense, u => (width * 0.3) * pressureAt(u));
    pathFrom(ctx, solid);
    ctx.fill();
  }
  // Bristle filaments: each skips when fbm paper-tooth exceeds its own threshold
  ctx.globalCompositeOperation = 'source-over';
  const r = rng(seed);
  // Pre-draw random decisions once per bristle so every pixel is a pure
  // function of (seed, geometry) — no renderer state leaks into the path.
  const skipRoll = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) skipRoll[i] = r();
  for (let b = 0; b < bristles; b++) {
    const off = (b / (bristles - 1) - 0.5) * width * 0.92;
    const jitter = r() * TAU;
    let drawing = false;
    ctx.lineWidth = 0.6 + r() * 1.4;
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = dense[i];
      const prev = dense[Math.max(0, i - 1)], next = dense[Math.min(n, i + 1)];
      let dx = next[0] - prev[0], dy = next[1] - prev[1];
      const dl = Math.hypot(dx, dy) || 1;
      dx /= dl; dy /= dl;
      const wob = Math.sin(u * 21 + jitter) * tremor * 0.4;
      const x = p[0] - dy * (off + wob) + (noise2(u * 9, b * 3.1, seed) - 0.5) * tremor;
      const y = p[1] + dx * (off + wob) + (noise2(u * 9 + 40, b * 3.1, seed) - 0.5) * tremor;
      const tooth = fbm(u * 7 + b * 1.7, b * 0.9, seed + 77, 3);
      const dry = smoothstepVal(u, dryFrom, 1) * 0.75;
      const skip = tooth + (skipRoll[i] - 0.5) * 0.08 < dry;
      if (skip) { drawing = false; continue; }
      if (!drawing) { ctx.moveTo(x, y); drawing = true; } else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = alpha * (0.35 + r() * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

// Dry feibai band: a loaded-brush horizontal stroke. Core is an eroded wet
// ribbon (fbm holes punch flying-white straight through it); on top, per-
// bristle ragged filaments break the edge and carry the dry tail.
export function dryBrushBand(ctx, pts, opts = {}) {
  const {
    width = 30, color = '#2b2b30', seed = 61, alpha = 0.92,
    bristles = 22, dryFrom = 0.3, tremor = 2.4,
  } = opts;
  if (pts.length < 2) return;
  const dense = resample(pts, 4);
  const n = dense.length - 1;
  ctx.save();
  const r = rng(seed);
  const roll = new Float64Array(bristles * (n + 1));
  for (let i = 0; i < roll.length; i++) roll[i] = r();
  // Core ribbon polygon in stage space.
  const poly = ribbon(dense, u => (width * 0.5) * pressureAt(u) * (0.72 + 0.28 * Math.sin(Math.PI * clamp(u * 1.1, 0, 1))));
  const [bx, by, bw, bh] = bounds(pts);
  const pad = Math.ceil(width);
  const W = Math.ceil(bw + pad * 2), H = Math.ceil(bh + pad * 2);
  const ox = Math.floor(bx) - pad, oy = Math.floor(by) - pad;
  const bc = mkCanvas(W, H);
  const bg = bc.getContext('2d');
  bg.save();
  bg.translate(-ox, -oy);
  bg.fillStyle = color;
  pathFrom(bg, poly);
  bg.fill();
  bg.restore();
  // Erode the core: punch flying-white holes with stretched fbm.
  const img = bg.getImageData(0, 0, W, H);
  const d = img.data;
  for (let yy = 0; yy < H; yy++) {
    for (let xx = 0; xx < W; xx++) {
      const i = (yy * W + xx) * 4;
      if (d[i + 3] === 0) continue;
      const sx = xx + ox, sy = yy + oy;
      // Two-scale erosion: a stretched field punches broad flying-white
      // slits (x-dominant, warped), a fine field scatters hairline speckle.
      const warp = fbm(sx * 0.02, sy * 0.05, seed + 307, 2);
      const hole = fbm(sx * 0.02 + warp * 2.6 + seed, sy * 0.13 + warp * 1.6, seed + 131, 3);
      const speck = fbm(sx * 0.21 + 7, sy * 0.55, seed + 211, 2);
      const grain = fbm(sx * 0.09, sy * 0.31, seed + 251, 2);
      let a = 1;
      if (hole < 0.47) a *= clamp((hole - 0.34) * 9, 0, 1) * 0.2;
      if (speck < 0.42) a *= clamp((speck - 0.32) * 10, 0, 1) * 0.45;
      a *= 0.68 + grain * 0.55;
      d[i + 3] = Math.round(clamp(a, 0, 1) * 255 * alpha);
    }
  }
  bg.putImageData(img, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.85;
  ctx.drawImage(blurBuffer(bc, 1), ox, oy);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(bc, ox, oy);
  // Ragged bristle filaments over the core edge, denser where dry.
  for (let b = 0; b < bristles; b++) {
    const off = (b / (bristles - 1) - 0.5) * width * 1.04;
    const jitter = r() * TAU;
    let drawing = false;
    ctx.lineWidth = 0.8 + r() * 1.8;
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = dense[i];
      const prev = dense[Math.max(0, i - 1)], next = dense[Math.min(n, i + 1)];
      let dx = next[0] - prev[0], dy = next[1] - prev[1];
      const dl = Math.hypot(dx, dy) || 1;
      dx /= dl; dy /= dl;
      const wob = Math.sin(u * 19 + jitter) * tremor * 0.6;
      const o = off + wob;
      const x = p[0] - dy * o + (noise2(u * 8, b * 3.3, seed) - 0.5) * tremor;
      const y = p[1] + dx * o + (noise2(u * 8 + 41, b * 3.3, seed) - 0.5) * tremor;
      const tooth = fbm(u * 6 + b * 1.7, b * 0.9, seed + 77, 3);
      const dry = smoothstepVal(u, dryFrom, 1) * 0.55;
      if (tooth + (roll[b * (n + 1) + i] - 0.5) * 0.12 < dry) { drawing = false; continue; }
      if (!drawing) { ctx.moveTo(x, y); drawing = true; } else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = alpha * (0.3 + r() * 0.4);
    ctx.stroke();
  }
  ctx.restore();
}

function smoothstepVal(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// Ink wash blob: feathered multi-pass blot with darker pooled edge pigment.
export function inkWashBlob(ctx, polyPts, opts = {}) {
  const { color = '#23232a', seed = 3, passes = 4, alpha = 0.3, pool = 0.5 } = opts;
  if (polyPts.length < 3) return;
  const [bx, by, bw, bh] = bounds(polyPts);
  const pad = 24;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  for (let p = 0; p < passes; p++) {
    const shrink = 1 - p * 0.16;
    const cx = polyPts.reduce((s, q) => s + q[0], 0) / polyPts.length;
    const cy = polyPts.reduce((s, q) => s + q[1], 0) / polyPts.length;
    const wob = polyPts.map((q, i) => {
      const w = 1 + (noise2(i * 0.8, p * 5.3, seed) - 0.5) * 0.24;
      const x = cx + (q[0] - cx) * shrink * w;
      const y = cy + (q[1] - cy) * shrink * w;
      return [x, y];
    });
    const bc = mkCanvas(Math.ceil(bw + pad * 2), Math.ceil(bh + pad * 2));
    const bg = bc.getContext('2d');
    bg.save();
    bg.translate(-Math.floor(bx) + pad, -Math.floor(by) + pad);
    bg.fillStyle = color;
    pathFrom(bg, wob);
    bg.fill();
    bg.restore();
    ctx.globalAlpha = alpha * (1 - p * 0.13);
    ctx.drawImage(blurBuffer(bc, Math.max(1, Math.round(2 + p * 3.2))), Math.floor(bx) - pad, Math.floor(by) - pad);
  }
  // Edge pigment pooling: stroke the boundary darker
  ctx.globalAlpha = pool * alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  pathFrom(ctx, polyPts);
  ctx.stroke();
  ctx.restore();
}

// Impasto dab: 3-layer oil stroke with shadow bevel, body, ridge highlight.
export function impastoDab(ctx, x, y, angle, len, width, baseHex, lightHex, darkHex) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const hw = len * 0.5, hh = width * 0.5;
  // Brush-loaded stroke: rounded head, tapered loaded tail. Painted three
  // times with offsets so the pigment ridge catches light like real impasto.
  const stroke = (dx, dy, s, color, alpha) => {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    // head cap
    ctx.ellipse(-hw * 0.62 * s, 0, hh * 0.9 * s, hh * 0.9 * s, 0, 0, TAU);
    ctx.fill();
    // tapered body: fat at the head, thinner toward the tail
    ctx.beginPath();
    ctx.moveTo(-hw * 0.62 * s, -hh * 0.9 * s);
    ctx.bezierCurveTo(
      hw * 0.1 * s, -hh * 1.0 * s, hw * 0.6 * s, -hh * 0.42 * s, hw * s, -hh * 0.12 * s);
    ctx.lineTo(hw * s, hh * 0.12 * s);
    ctx.bezierCurveTo(
      hw * 0.6 * s, hh * 0.5 * s, hw * 0.1 * s, hh * 0.95 * s, -hw * 0.62 * s, hh * 0.9 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  // Relief offsets are ABSOLUTE pixels, not proportional to dab size: real
  // paint is ~2mm thick regardless of stroke width, so even a small star
  // dab keeps a cast shadow and a lit ridge. Scale only the top cap.
  const sRelief = Math.min(1, hw / 26);        // big dabs get bigger ridges
  // Paint thickness in canvas px: a loaded brush leaves ~3-4px of relief no
  // matter how small the stroke. Offsets are absolute so even 6px-wide dabs
  // show a cast shadow and a lit ridge.
  const shX = 2 + hw * 0.1, shY = hh * 0.6 + 4.2;
  const ridgeY = -(hh * 0.55 + 3.2);
  // Under-shadow FIRST: a slim dark crescent hugging the stroke's lower edge,
  // offset just past the footprint. It must stay SMALLER than the body or
  // dense fields drown in shadow hex (measured: 1.25x hw ellipses covered
  // 53% of sky with shadow when 3400 dabs stacked).
  ctx.save();
  ctx.fillStyle = darkHex;
  ctx.translate(shX * 1.2, shY * 1.25);
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(-hw * 0.35, hh * 0.25, hw * 0.78, hh * 0.72, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // cast shadow, pigment body, bright ridge sliver riding the upper edge
  stroke(shX, shY, 1.2 + sRelief * 0.14, darkHex, 1);
  stroke(0, 0, 1, baseHex, 1);
  // crisp lit ridge: hugging the body's top contour, half-overlapping it so
  // it reads as the paint's lit crest, never as a floating swipe.
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = lightHex;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.62, -hh * 0.62);
  ctx.bezierCurveTo(
    hw * 0.1, -hh * 0.82, hw * 0.6, -hh * 0.34, hw * 0.96, -hh * 0.08);
  ctx.lineTo(hw * 0.96, hh * 0.12);
  ctx.bezierCurveTo(
    hw * 0.6, -hh * 0.06, hw * 0.1, -hh * 0.42, -hw * 0.62, -hh * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // specular glint riding the crest at the loaded head
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-hw * 0.5, -hh * 0.5, Math.max(1.2, hh * 0.3), Math.max(0.7, hh * 0.16), -0.25, 0, TAU);
  ctx.fill();
  ctx.restore();
  // a thin light streak where the bristles split near the tail
  stroke(hw * 0.3, -(0.6 + hh * 0.14), 0.42, lightHex, 0.7);
  ctx.restore();
}

