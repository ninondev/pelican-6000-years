// Tapered calligraphic stroke helpers for the pelican rig. Every major rig
// contour runs through inkRun instead of ctx.arc/lineTo at a constant width,
// so wheels and tubes show thick-thin pressure modulation like a loaded brush
// (critic D1: "no uniform-width vector strokes, no plain wireframe wheels").
// Deterministic: widths come from stable per-element seeds, never clocks.

// Sum of two sines with irrational-ish ratio: smooth wander in [0,1].
const swell = (s, k) => 0.5 + 0.5 * Math.sin(s * 2.31 + k) * Math.cos(s * 0.87 - k * 1.7);

// Paint a polyline with per-segment width w(s), s in [0,1] along the run.
// Each segment is stroked as its own capsule (round caps merge the joints),
// so the width profile is visible along the contour, not averaged out.
export function inkRun(ctx, pts, widthAt, seed = 1, capAlpha = 1) {
  const n = pts.length - 1;
  if (n < 1) return;
  const prevA = ctx.globalAlpha;
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n;
    const w = Math.max(0.5, widthAt(s, i, seed));
    ctx.globalAlpha = prevA * capAlpha;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
    ctx.stroke();
  }
  ctx.globalAlpha = prevA;
}

// Sample a circle into a wobbly closed polyline (two sine harmonics, per-ring
// phase from the seed) so the path itself wanders off true before widths apply.
export function wobblyRing(cx, cy, r, seed, wobble = 0.026, samples = 44) {
  const ph1 = (seed % 61) / 61 * Math.PI * 2;
  const ph2 = (seed % 37) / 37 * Math.PI * 2;
  const pts = [];
  for (let i = 0; i <= samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const rr = r * (1 + wobble * Math.sin(a * 3 + ph1) + wobble * 0.62 * Math.sin(a * 7 + ph2));
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
  }
  return pts;
}

// A ring's width profile: heavy where the brush loads (top and bottom of the
// stroke cycle), feathering to a hairline at the quarters — the classic
// enso/calligraphy circle. >=2x variation along the length.
export function ringWidth(R, s, seed) {
  // one full load cycle per revolution: the brush presses through the power
  // stroke and lifts to a hairline at the quarter turns (>=2.5x variation)
  const load = Math.pow(Math.abs(Math.sin(s * Math.PI + (seed % 7) * 0.31)), 1.7);
  const grain = 0.88 + 0.24 * swell(s * 6, seed % 13);
  return R * (0.3 + 2.6 * load) * grain;
}

// Tube width: fat at the load-bearing junctions (ends), thin at mid-span,
// plus deterministic grain. Used for frame tubes and neck/bill contours.
export function tubeWidth(W, s, seed) {
  // fat joint bulbs at the ends, a waist mid-span, plus a mid-run press
  const end = Math.pow(Math.abs(s * 2 - 1), 1.7);       // 1 at ends, 0 mid
  const press = 0.35 * Math.sin(s * Math.PI * 3 + seed % 5);  // traveling swell
  const grain = 0.88 + 0.24 * swell(s * 5 + 2, seed % 11);
  return W * (0.5 + 1.35 * end + press) * grain;
}

// Dry-brush breakup: a run's alpha profile with occasional starved patches
// (the brush skipping on paper), deterministic per seed.
export function runAlpha(s, seed, floor = 0.55) {
  const skip = swell(s * 13 + 5, seed % 17);
  return floor + (1 - floor) * (skip > 0.24 ? 1 : 0.35);
}