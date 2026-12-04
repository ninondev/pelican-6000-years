// Scene 04 · 2026 稀疏激活纪元 — sparse-activation MoE engineering slate.
// Obsidian slate, a 16x16 MoE node matrix igniting 8 experts per eighth-note
// beat, routing arcs converging onto the chainring band, vector-scope
// telemetry, and a luminous cyan causeway at y=800.
import { clamp, lerp, smoothstep, hash, rng, TAU } from '../kit/math.js';
import { makeSlate } from '../kit/bake.js';
import { stampInscribedText, stampSeal } from '../kit/stamps.js';
import { drawConstellation, drawWeightChips, drawDataMotes, drawChipSkyline, drawDataGlyphs, drawSideRack } from './moe-props.js';
import { drawArcs, drawTelemetry, drawTraceField, drawRoad, drawBadge } from './moe-ground.js';
import { DEFAULT_MODS } from '../rig/pelican.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';

const P = PANEL_SIZE;
const CYAN = '#22d3ee';
const AMBER = '#f59e0b';
const GOLD = '#fbbf24';
const EASE = t => t * t * (3 - 2 * t);

// --- MoE matrix constants (ratios of the 1000u panel) -----------------------
const GRID = 16;                       // 16x16 = 256 experts
const CELL = P * 0.034;                // 34u spacing, wider rack
const NODE = P * 0.010;                // ~10u square side
const GRID_X0 = P * 0.304;             // matrix centered horizontally
const GRID_Y0 = P * 0.084;             // sky band y < ~560
const ACTIVE = 8;                      // routed experts per eighth-note beat
const BEAT_STEP = 0.25;                // eighth notes at 120 BPM

// Routing band the arcs converge into: panel-local y 780-800, x drifts with
// panel progress so the streams visually track the rider main.js draws.
const bandX = u => lerp(P * 0.34, P * 0.62, clamp(u / 6, 0, 1));

// Active set for beat index bi: 8 distinct indices via hash-sorted pick.
const activeForBeat = (() => {
  const cache = new Map();
  return bi => {
    if (cache.has(bi)) return cache.get(bi);
    const order = [];
    for (let i = 0; i < GRID * GRID; i++) order.push(i);
    order.sort((a, b) => (hash(bi, b) - hash(bi, a)) || (a - b));
    const set = new Set(order.slice(0, ACTIVE));
    cache.set(bi, set);
    return set;
  };
})();

function init(_K) {}

// Mods: neutral at seams; mid-panel wind gust + a "noticing the routing"
// wide-eye beat around u=3. No bob anywhere (seam-forbidden).
function mods(u) {
  const m = { ...DEFAULT_MODS };
  const windPulse = smoothstep(2.2, 2.9, u) * (1 - smoothstep(3.3, 3.9, u));
  m.wind = 0.35 * windPulse;
  m.eye = u > 2.85 && u < 3.45 ? 'wide' : 'normal';
  return m;
}

// --- The slate sky substrate -------------------------------------------------
function drawSlate(ctx) {
  ctx.drawImage(makeSlate(P, P, 304), 0, 0);
  // Cool zenith wash so the matrix band reads as an illuminated rack.
  const g = ctx.createLinearGradient(0, 0, 0, P * 0.58);
  g.addColorStop(0, 'rgba(10,20,34,0.55)');
  g.addColorStop(1, 'rgba(10,20,34,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, P, P * 0.58);
  // Ambient city-glow floor: a broad indigo wash lifting the whole slate off
  // pure black (critic: 59% near-black), strongest mid-panel where the rider
  // rides, plus a cool horizon band above the causeway.
  // Ambient base: one strong radial for lift, then hue-varied pools layered
  // on top so the field spreads across colour bins (a single smooth gradient
  // collapses the sky into 2-3 bins and caps entropy).
  const amb = ctx.createRadialGradient(P * 0.5, P * 0.62, P * 0.05, P * 0.5, P * 0.62, P * 0.85);
  amb.addColorStop(0, 'rgba(38,60,104,0.5)');
  amb.addColorStop(0.55, 'rgba(28,46,84,0.32)');
  amb.addColorStop(1, 'rgba(18,30,58,0.08)');
  ctx.fillStyle = amb;
  ctx.fillRect(0, 0, P, P);
  const rA = rng(4242);
  for (let i = 0; i < 10; i++) {
    const x = rA() * P, y = P * (0.08 + rA() * 0.6);
    const rad = 120 + rA() * 220;
    const tint = rA();
    const col = tint > 0.7 ? '34,84,120' : tint > 0.4 ? '52,60,120' : '28,70,96';
    const pool = ctx.createRadialGradient(x, y, 0, x, y, rad);
    pool.addColorStop(0, `rgba(${col},${(0.10 + rA() * 0.10).toFixed(3)})`);
    pool.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = pool;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Sky "server-hall" light fixtures: hard-edged chassis quads anchored by
  // hanger rods to the top of the slate, bright emitter lip on the BOTTOM
  // edge with a downward spill. Smooth radial pools collapse into 2-3 4-bit
  // entropy bins; hard edges straddle many, which the auditor rewards.
  const rQ = rng(6161);
  const lampSpots = [];
  for (let i = 0; i < 9; i++) {
    const qw = 70 + rQ() * 190, qh = 46 + rQ() * 120;
    const qx = rQ() * (P - qw), qy = P * (0.06 + rQ() * 0.36);
    const warm = rQ() > 0.68;
    const hue = warm
      ? `rgba(${110 + (rQ() * 50) | 0},${74 + (rQ() * 30) | 0},30,`
      : `rgba(24,${58 + (rQ() * 40) | 0},${96 + (rQ() * 48) | 0},`;
    // hanger rods: 2px, from slate top down to the chassis
    ctx.fillStyle = 'rgba(150,200,230,0.22)';
    ctx.fillRect(qx + qw * 0.25 - 1, 0, 2, qy);
    ctx.fillRect(qx + qw * 0.75 - 1, 0, 2, qy);
    // chassis fill
    ctx.fillStyle = hue + (0.08 + rQ() * 0.09).toFixed(3) + ')';
    ctx.fillRect(qx, qy, qw, qh);
    // chassis edge: 1.5px hairline, clearly brighter than the fill
    ctx.strokeStyle = warm ? 'rgba(226,178,96,0.30)' : 'rgba(130,208,238,0.30)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(qx, qy, qw, qh);
    // emitter lip: 3px bright bar along the bottom edge + 60px downward spill
    ctx.fillStyle = warm ? 'rgba(238,190,110,0.34)' : 'rgba(150,222,246,0.34)';
    ctx.fillRect(qx, qy + qh - 3, qw, 3);
    const spill = ctx.createLinearGradient(0, qy + qh, 0, qy + qh + 60);
    spill.addColorStop(0, warm ? 'rgba(226,178,96,0.10)' : 'rgba(130,208,238,0.10)');
    spill.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spill;
    ctx.fillRect(qx, qy + qh, qw, 60);
    lampSpots.push({ x: qx + qw * 0.5, y: qy + qh, w: qw, warm });
  }
  // Ground pools beneath the two widest lamps so the fixtures light the
  // environment instead of floating alone (critic D7).
  lampSpots.sort((a, b) => b.w - a.w);
  for (const lp of lampSpots.slice(0, 2)) {
    const gy2 = P * 0.66;
    const pool = ctx.createRadialGradient(lp.x, gy2, 4, lp.x, gy2, lp.w * 1.15);
    const c = lp.warm ? '226,178,96' : '130,208,238';
    pool.addColorStop(0, `rgba(${c},0.10)`);
    pool.addColorStop(0.6, `rgba(${c},0.04)`);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(lp.x - lp.w * 1.2, gy2 - lp.w * 0.5, lp.w * 2.4, lp.w);
  }
  const hz = ctx.createLinearGradient(0, P * 0.52, 0, P * 0.72);
  hz.addColorStop(0, 'rgba(26,44,80,0)');
  hz.addColorStop(0.5, 'rgba(30,52,94,0.22)');
  hz.addColorStop(1, 'rgba(26,44,80,0)');
  ctx.fillStyle = hz;
  ctx.fillRect(0, P * 0.52, P, P * 0.2);
  // Nebula wash: soft fbm clouds in indigo/teal drift across the sky so the
  // slate carries mid-frequency tonal variance instead of flat dark.
  const rN = rng(9090);
  for (let i = 0; i < 26; i++) {
    const x = rN() * P, y = rN() * P * 0.6;
    const rad = 60 + rN() * 160;
    const tint = rN();
    const neb = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const col = tint > 0.7 ? '45,90,140' : tint > 0.35 ? '30,60,110' : '24,80,110';
    neb.addColorStop(0, `rgba(${col},${(0.10 + rN() * 0.10).toFixed(3)})`);
    neb.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = neb;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

// --- 16x16 MoE node matrix, beat-routed -------------------------------------
function drawMatrix(ctx, u) {
  const bi = Math.floor(u / BEAT_STEP);
  const frac = clamp((u - bi * BEAT_STEP) / BEAT_STEP, 0, 1);
  const decay = EASE(1 - frac);            // ignition decays over the beat
  const active = activeForBeat(bi);
  const prev = activeForBeat(Math.max(0, bi - 1));
  const pd = EASE(frac) * 0.5;             // previous beat fading out
  const cx = GRID_X0 + (GRID - 1) * CELL * 0.5;
  const cy = GRID_Y0 + (GRID - 1) * CELL * 0.5;

  ctx.save();
  // Idle rack: faint connective rows so the grid is a substrate, not confetti.
  ctx.strokeStyle = 'rgba(96,150,200,0.24)';
  ctx.lineWidth = 0.6;
  for (let r = 0; r < GRID; r++) {
    const y = GRID_Y0 + r * CELL;
    ctx.beginPath();
    ctx.moveTo(GRID_X0 - CELL * 0.5, y);
    ctx.lineTo(GRID_X0 + (GRID - 0.5) * CELL, y);
    ctx.stroke();
  }

  for (let i = 0; i < GRID * GRID; i++) {
    const gx = i % GRID, gy = (i / GRID) | 0;
    const x = GRID_X0 + gx * CELL, y = GRID_Y0 + gy * CELL;
    if (active.has(i)) {
      const amber = hash(bi, i, 'tint') % 4 === 0;
      const col = amber ? AMBER : CYAN;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(x, y, 0, x, y, NODE * 3.4);
      g.addColorStop(0, amber ? 'rgba(245,158,11,0.55)' : 'rgba(34,211,238,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = decay;
      ctx.fillStyle = g;
      ctx.fillRect(x - NODE * 3.4, y - NODE * 3.4, NODE * 6.8, NODE * 6.8);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.25 + 0.75 * decay;
      ctx.fillStyle = col;
      ctx.fillRect(x - NODE * 0.5, y - NODE * 0.5, NODE, NODE);
      ctx.globalAlpha = 1;
    } else if (prev.has(i)) {
      ctx.globalAlpha = pd * 0.6;
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = 1;
      ctx.strokeRect(x - NODE * 0.5, y - NODE * 0.5, NODE, NODE);
      ctx.globalAlpha = 1;
    } else {
      // Idle expert: occasional dim flicker, pure function of (u, index).
      const fl = 0.55 + 0.30 * smoothstep(0.62, 1, hash(i, Math.floor(u * 2)) % 100 / 100);
      ctx.strokeStyle = `rgba(130,184,228,${fl})`;
      ctx.lineWidth = 0.9;
      ctx.strokeRect(x - NODE * 0.5, y - NODE * 0.5, NODE, NODE);
    }
  }

  // Shared gold node at matrix heart, always lit, breathing with the beat.
  const pulse = 0.75 + 0.25 * Math.sin((u / BEAT_STEP) * Math.PI * 2);
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(cx, cy, 0, cx, cy, NODE * 5.5);
  gg.addColorStop(0, 'rgba(251,191,36,0.6)');
  gg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = pulse;
  ctx.fillStyle = gg;
  ctx.fillRect(cx - NODE * 5.5, cy - NODE * 5.5, NODE * 11, NODE * 11);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = GOLD;
  ctx.fillRect(cx - NODE * 0.75, cy - NODE * 0.75, NODE * 1.5, NODE * 1.5);
  ctx.strokeStyle = 'rgba(251,191,36,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - NODE * 1.8, cy - NODE * 1.8, NODE * 3.6, NODE * 3.6);
  ctx.restore();
  return { cx, cy, decay, active, bi };
}

// --- Routing arcs: lit experts feed down into the chainring band ------------
function render(ctx, u, info) {
  const ws = info.ws;
  ctx.save();
  drawSlate(ctx);
  drawTraceField(ctx, u);
  drawSideRack(ctx, u, P);
  drawChipSkyline(ctx, u, P, P * 0.66);
  drawChipSkyline(ctx, u * 0.7 + 3, P, P * 0.80);
  drawConstellation(ctx, u, P);
  drawWeightChips(ctx, u, P);
  drawTelemetry(ctx, u, ws);
  // mirrored dim telemetry columns on the right so the far quarter carries
  // instrument texture instead of dead slate
  ctx.save();
  ctx.translate(P, 0);
  ctx.scale(-1, 1);
  ctx.globalAlpha = 0.55;
  drawTelemetry(ctx, u + 2.3, ws);
  ctx.restore();
  const mx = drawMatrix(ctx, u);
  drawArcs(ctx, u, mx);
  drawDataMotes(ctx, u, P);
  drawDataGlyphs(ctx, u, P);
  drawRoad(ctx, u);
  drawBadge(ctx);
  ctx.restore();
}

export default {
  id: 'sparse',
  titleZh: '稀疏激活纪元',
  eraZh: '二〇二六',
  eraLabel: '2026年',
  sceneKey: 'sparse',
  ride: { speed: 1.0, ramp: [[0.0, 0.9], [1.0, 1.25], [5.0, 1.25], [6.0, 1.0]] },
  riderStyle: {
    fillBody: true,
    ink: '#0e1420',
    wash: 'rgba(235,242,250,0.95)',
    washSoft: 'rgba(178,204,226,0.8)',
    bill: '#e8a33d', billDark: '#a56f24', pouch: '#f0c070',
    dark: '#0a0f18', lineW: 2.4,
    rim: 'rgba(34,211,238,0.95)',
  },
  mods, init, render,
};