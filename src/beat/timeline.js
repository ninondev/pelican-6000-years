// World timeline: 48s @ 120 BPM. A 7-panel museum gallery ride (5.5s/panel,
// 38.5s of travel) wrapped by an archaeological cold-open intro (0..3.5s) and
// a salon-wall / arched-window finale pay-off (42..48s). The rider crosses one
// continuous 7-panel world so every moulding gap is a physical seam crossing.
import { clamp, lerp, smoothstep, TAU } from '../kit/math.js';

export const BPM = 120;
export const BEAT = 60 / BPM;          // 0.5s
export const DURATION = 48;
export const PANEL_SIZE = 1000;
export const FRAME_GAP = 56;
export const PANEL_PITCH = PANEL_SIZE + FRAME_GAP;  // 1056
export const ROAD_Y = 800;
export const STAGE_W = 1920;
export const STAGE_H = 1080;

// Act boundaries (seconds). Intro overlays the first (hidden) panel; the
// gallery ride runs INTRO_END..FINALE_START; the finale overlays the tail.
export const INTRO_END = 3.5;
export const RIDE_START = INTRO_END;
export const FINALE_START = 42.0;
export const PANEL_DUR = (FINALE_START - RIDE_START) / 7;   // 5.5s per panel

// The seven eras in gallery order. `key` is the scene registry key and the
// PROFILES/table id; `eraLabel` feeds the wall margin era counter.
export const ERA_KEYS = ['sahara', 'han', 'bada', 'ukiyoe', 'impasto', 'scope', 'sparse'];
export const ERA_LABELS = [
  '前4000年', '132年', '1690年', '1831年', '1889年', '1950年', '2026年',
];

// Panel-local ride speed multiplier: u = ∫ speed, normalized so u(6)=1 exactly.
// Each profile ends at integral 1 so panel boundaries land on scene cuts.
const PROFILES = {
  // Sahara: steady prehistoric ride, a small push as the wheel gag lands
  sahara: { ramp: [[0.0, 1.0], [1.9, 1.0], [2.6, 1.32], [3.3, 1.32], [3.9, 1.0], [6.0, 1.0]] },
  // Han: steady with a jolt-hold when the seismoscope pops its bronze ball
  han: { ramp: [[0.0, 1.0], [2.1, 1.0], [2.4, 0.12], [3.2, 0.12], [3.5, 1.0], [6.0, 1.0]] },
  // Bada: halt for the deadpan stare (u 2.0-3.3), repay around it
  bada: {
    ramp: [[0.0, 1.0], [2.0, 1.0], [2.12, 0.05], [3.3, 0.05], [3.45, 1.0],
      [3.55, 0.05], [4.5, 1.34], [5.3, 1.34], [5.45, 0.05], [5.9, 0.05], [6.0, 1.0]],
  },
  // Ukiyoe: steady sprint with a sea-gust push
  ukiyoe: { ramp: [[0.0, 1.0], [1.2, 1.0], [1.7, 1.45], [4.3, 1.45], [4.8, 1.0], [6.0, 1.0]] },
  // Impasto: steady, small surge while feet leave pedals
  impasto: { ramp: [[0.0, 1.0], [1.8, 1.0], [2.2, 1.2], [4.0, 1.2], [4.4, 1.0], [6.0, 1.0]] },
  // Scope: cruise, tiny hitch when the CRT locks the Lissajous knot
  scope: { ramp: [[0.0, 1.0], [1.7, 1.0], [2.2, 0.4], [4.2, 0.4], [4.7, 1.15], [6.0, 1.0]] },
  // Sparse era: smooth accelerate then cruise
  sparse: { ramp: [[0.0, 0.9], [1.0, 1.25], [5.0, 1.25], [6.0, 1.0]] },
};

// Integrate a ramp table into a lookup for u(t) (panel-local seconds -> frac).
function integrate(ramp, dt = 1 / 240) {
  const n = Math.ceil(6 / dt) + 2;
  const table = new Float64Array(n);
  let dist = 0, ri = 0;
  for (let i = 1; i < n; i++) {
    const t = i * dt;
    while (ri < ramp.length - 2 && t > ramp[ri + 1][0]) ri++;
    const [t0, s0] = ramp[ri], [t1, s1] = ramp[ri + 1];
    const sp = lerp(s0, s1, smoothstep(t0, t1, t));
    dist += sp * dt;
    table[i] = dist;
  }
  const total = table[n - 1];
  for (let i = 0; i < n; i++) table[i] /= total;
  return table;
}

const TABLES = {};
for (const key of Object.keys(PROFILES)) TABLES[key] = integrate(PROFILES[key].ramp);

// Raw integrated lookup (progress vs panel-local u in [0,6]).
export function progTable(sceneKey) { return TABLES[sceneKey]; }

// Panel-local normalized progress u(t) in [0,1]. Input is panel-local SECONDS
// in [0,6]; anything >= 6 clamps to the panel end (never a fraction).
export function panelProgress(sceneKey, u) {
  const table = TABLES[sceneKey];
  if (!table) return clamp(u / 6, 0, 1);
  const frac = clamp(u / 6, 0, 1);
  const f = frac * (table.length - 1);
  const i = Math.floor(f);
  const a = table[i], b = table[Math.min(i + 1, table.length - 1)];
  return a + (b - a) * (f - i);
}

// World travel: the pelican rides ONE continuous 7-panel gallery world during
// RIDE_START..FINALE_START. Each era owns a 1000-unit panel; the rider crosses
// the moulding gaps so seams are physical crossings, not teleports. Outside the
// ride window the world clamps to its first / last panel so the intro and
// finale have a stable backdrop to overlay.
export function worldState(t) {
  const tt = clamp(t, RIDE_START, FINALE_START);
  const f = (tt - RIDE_START) / PANEL_DUR;            // 0..7 across the ride
  const scene = clamp(Math.floor(f), 0, 6);
  const local = clamp(f - scene, 0, 1) * 6;           // panel-local seconds 0..6
  const key = ERA_KEYS[scene];
  const prog = panelProgress(key, local);
  const dist = scene * PANEL_PITCH + prog * PANEL_SIZE;
  return {
    scene, local, prog, dist, key,
    wheelAngle: dist / 62,                            // R = 62
    crankAngle: (tt - RIDE_START) * TAU,              // 1 rev/s while riding
  };
}

// Panel-local ride time u for panel i at global t, derived from world position.
// Matches the panel whose band the rider is inside; uses that panel's own
// speed table so hold-and-repay beats land exactly on the intended seconds.
export function panelLocalTime(i, t) {
  const w = worldState(t);
  const b0 = i * PANEL_PITCH, b1 = b0 + PANEL_SIZE;
  if (w.dist <= b0) return 0;
  if (w.dist >= b1) return 6;
  const f = (w.dist - b0) / PANEL_SIZE;
  const table = progTable(ERA_KEYS[i]);
  const n = table.length - 1;
  let lo = 0, hi = n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid] < f) lo = mid; else hi = mid;
  }
  return ((lo + (f - table[lo]) / ((table[hi] - table[lo]) || 1)) / n) * 6;
}

// Gallery world layout: panel i occupies world x [i*PITCH, i*PITCH+PANEL_SIZE].
export function panelBounds(i) {
  return { x0: i * PANEL_PITCH, x1: i * PANEL_PITCH + PANEL_SIZE };
}

// Frame-to-pelican seam crossing info near a panel border.
export function seamCrossings(t) {
  const w = worldState(t);
  const out = [];
  for (let i = 0; i < 7; i++) {
    const b0 = i * PANEL_PITCH, b1 = b0 + PANEL_SIZE;
    if (w.dist > b0 && w.dist < b1) continue;
    if (Math.abs(w.dist - b0) < 40 || Math.abs(w.dist - b1) < 40) {
      out.push({ panel: i, edge: Math.abs(w.dist - b0) < 40 ? 'left' : 'right' });
    }
  }
  return out;
}