// Sparse-activation atmosphere props: constellation routing lines, dormant
// weight nodes, and hex data motes. Pure functions of panel time u so every
// seek reproduces the same sky.
import { TAU, clamp, smoothstep } from '../kit/math.js';

const CYAN = '34,211,238';
const AMBER = '245,158,11';

// Deterministic hash -> [0,1); local twin of kit/math hash with fixed salt.
const h = (a, b) => {
  let s = (a * 374761393 + b * 668265263) ^ 0x5bf03635;
  s = (s ^ (s >>> 13)) * 1274126177;
  s = s ^ (s >>> 16);
  return (s >>> 0) / 4294967296;
};

// --- Constellation routing lines ---------------------------------------------
// Sparse polyline "network traces" arcing across the upper-right sky: 4-5
// vertices each, gentle diagonal drift, cyan with one amber relay node.
const LINES = 8;
export function drawConstellation(ctx, u, P) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let li = 0; li < LINES; li++) {
    const nV = 4 + Math.floor(h(li, 9) * 2);
    // path: enters upper band, drifts down-right across sky
    const x0 = P * (0.42 + h(li, 1) * 0.18);
    const y0 = P * (0.05 + h(li, 2) * 0.16);
    const span = P * (0.42 + h(li, 3) * 0.14);
    const drop = P * (0.10 + h(li, 4) * 0.12);
    const pts = [];
    for (let v = 0; v < nV; v++) {
      const t = v / (nV - 1);
      const jx = (h(li, 10 + v) - 0.5) * P * 0.05;
      const jy = (h(li, 20 + v) - 0.5) * P * 0.045;
      pts.push([x0 + span * t + jx, y0 + drop * t * t + jy]);
    }
    // slow breathing alpha, phase-shifted per line
    const breathe = 0.5 + 0.5 * Math.sin(u * 0.9 + li * 1.7);
    const a = 0.20 + breathe * 0.16;
    ctx.strokeStyle = `rgba(${CYAN},${a.toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let v = 1; v < pts.length; v++) ctx.lineTo(pts[v][0], pts[v][1]);
    ctx.stroke();
    // relay nodes: small squares; one amber per line
    for (let v = 0; v < pts.length; v++) {
      const [nx, ny] = pts[v];
      const amber = v === 1 + Math.floor(h(li, 30) * (nV - 1));
      const pulse = 0.6 + 0.4 * Math.sin(u * 2.2 + li + v);
      ctx.fillStyle = amber
        ? `rgba(${AMBER},${(0.35 * pulse).toFixed(3)})`
        : `rgba(${CYAN},${(0.3 * pulse).toFixed(3)})`;
      const s = amber ? 3.2 : 2.2;
      ctx.fillRect(nx - s * 0.5, ny - s * 0.5, s, s);
    }
    // a token sliding along the path, position pure function of u
    const tt = ((u * 0.14 + li * 0.37) % 1) * (pts.length - 1);
    const seg = Math.min(pts.length - 2, Math.floor(tt));
    const ft = tt - seg;
    const tx = pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * ft;
    const ty = pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * ft;
    ctx.fillStyle = `rgba(${CYAN},0.65)`;
    ctx.beginPath(); ctx.arc(tx, ty, 1.8, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// --- Dormant weight nodes ------------------------------------------------------
// Dim hex-labeled weight chips scattered through the mid-right sky: tiny
// outlined cells with a 1-2 char glyph, low alpha, a few flickering.
const CHIPS = 26;
export function drawWeightChips(ctx, u, P) {
  ctx.save();
  ctx.font = '9px monospace';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < CHIPS; i++) {
    const x = P * (0.34 + h(i, 51) * 0.60);
    const y = P * (0.10 + h(i, 52) * 0.44);
    const wCh = 16 + h(i, 53) * 10;
    const hex = Math.floor(h(i, 54) * 256).toString(16).padStart(2, '0').toUpperCase();
    // flicker: mostly steady, occasional dim beat
    const fl = h(i, Math.floor(u * 1.5)) % 1;
    const a = 0.18 + (fl > 0.8 ? 0.22 : 0.09);
    ctx.strokeStyle = `rgba(${CYAN},${a.toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x, y, wCh, 11);
    ctx.fillStyle = `rgba(${CYAN},${(a * 1.4).toFixed(3)})`;
    ctx.fillText('0x' + hex, x + 2.5, y + 6);
    // occasional amber "routed" chip
    if (h(i, 55) > 0.8) {
      ctx.strokeStyle = `rgba(${AMBER},${(a * 1.8).toFixed(3)})`;
      ctx.strokeRect(x - 1.5, y - 1.5, wCh + 3, 14);
    }
  }
  ctx.restore();
}

// --- Hex data motes -------------------------------------------------------------
// Tiny drifting particles rising through the sky, density highest on the
// right half so the dead quarter gains ambient texture.
export function drawDataMotes(ctx, u, P) {
  ctx.save();
  const N = 320;
  for (let i = 0; i < N; i++) {
    const px = P * (0.06 + h(i, 71) * 0.9);
    const rise = ((u * (6 + h(i, 72) * 10)) + h(i, 73) * P * 0.6) % (P * 0.62);
    const py = P * 0.66 - rise;
    const wobble = Math.sin(u * 0.8 + i * 2.1) * 4;
    const rightBias = clamp((px / P - 0.3) * 1.6, 0.45, 1.2);
    const tw = 0.5 + 0.5 * Math.sin(u * 3 + i * 1.3);
    const a = (0.14 + 0.30 * tw) * rightBias;
    const warm = h(i, 74) > 0.86;
    ctx.fillStyle = warm
      ? `rgba(${AMBER},${(a * 1.5).toFixed(3)})`
      : `rgba(${CYAN},${a.toFixed(3)})`;
    const s = 1 + h(i, 75) * 1.4;
    ctx.fillRect(px + wobble, py, s, s);
  }
  ctx.restore();
}

// --- Horizon circuit skyline ------------------------------------------------------
// A low silhouette of chip packages and bus risers along the mid-sky band
// (above the telemetry floor), breaking the flat void between matrix and road.
export function drawChipSkyline(ctx, u, P, floorY) {
  ctx.save();
  ctx.lineCap = 'round';
  let x = -10;
  let i = 0;
  while (x < P + 10) {
    const wCh = 26 + h(i, 81) * 60;
    const hgt = 10 + h(i, 82) * 34;
    const y = floorY - hgt;
    // package body: outline only, faint fill
    ctx.fillStyle = 'rgba(20,34,56,0.75)';
    ctx.fillRect(x, y, wCh, hgt);
    ctx.strokeStyle = `rgba(${CYAN},0.28)`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, wCh, hgt);
    // pin stubs along the base
    ctx.strokeStyle = `rgba(${CYAN},0.32)`;
    for (let px2 = x + 4; px2 < x + wCh - 2; px2 += 8) {
      ctx.beginPath(); ctx.moveTo(px2, floorY); ctx.lineTo(px2, floorY + 4); ctx.stroke();
    }
    // die window: small lit rect, some amber
    if (h(i, 83) > 0.35) {
      const lit = 0.5 + 0.5 * Math.sin(u * 1.4 + i * 2.7);
      const warm = h(i, 84) > 0.72;
      ctx.fillStyle = warm
        ? `rgba(${AMBER},${(0.10 + 0.12 * lit).toFixed(3)})`
        : `rgba(${CYAN},${(0.10 + 0.12 * lit).toFixed(3)})`;
      ctx.fillRect(x + wCh * 0.25, y + hgt * 0.25, wCh * 0.5, hgt * 0.4);
    }
    // antenna riser with a blinking tip on tall packages
    if (hgt > 32) {
      const ax = x + wCh * 0.5;
      ctx.strokeStyle = `rgba(${CYAN},0.22)`;
      ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(ax, y - 12); ctx.stroke();
      const bl = smoothstep(0.3, 1, 0.5 + 0.5 * Math.sin(u * 4 + i));
      ctx.fillStyle = `rgba(${AMBER},${(0.2 + 0.5 * bl).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(ax, y - 13, 1.6, 0, TAU); ctx.fill();
    }
    x += wCh + 6 + h(i, 85) * 26;
    i++;
  }
  ctx.restore();
}
// --- Drifting data glyphs -------------------------------------------------------
// Sparse CJK characters (token names) floating in the sky at low alpha, the
// way a debug overlay would leave traces. Pure function of u.
const GLYPHS = ['路', '由', '専', '家', '活', '性', '権', '重', '注', '意', '力', '場'];
export function drawDataGlyphs(ctx, u, P) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 18; i++) {
    const x = P * (0.10 + h(i, 91) * 0.84);
    const drift = ((u * (3 + h(i, 92) * 5)) + h(i, 93) * P) % (P * 0.7);
    const y = P * 0.62 - drift;
    const size = 11 + h(i, 94) * 9;
    const tw = 0.5 + 0.5 * Math.sin(u * 1.6 + i * 2.3);
    const warm = h(i, 95) > 0.85;
    ctx.font = `${size.toFixed(0)}px "Songti SC", serif`;
    ctx.fillStyle = warm
      ? `rgba(${AMBER},${(0.10 + 0.14 * tw).toFixed(3)})`
      : `rgba(${CYAN},${(0.09 + 0.13 * tw).toFixed(3)})`;
    ctx.fillText(GLYPHS[i % GLYPHS.length], x + Math.sin(u * 0.5 + i) * 6, y);
  }
  ctx.restore();
}

// --- Secondary expert rack, right sky ------------------------------------------
// A smaller 8x6 node field mirroring the main matrix, dimmer, so the right
// third of the sky carries rack structure instead of empty slate.
export function drawSideRack(ctx, u, P) {
  ctx.save();
  const GX = P * 0.72, GY = P * 0.10, CELL = P * 0.021, NODE = P * 0.007;
  const COLS = 8, ROWS = 6;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = GX + c * CELL, y = GY + r * CELL;
      const idx = r * COLS + c;
      const beat = Math.floor(u * 2) + idx;
      const lit = h(beat, idx, 401) % 100 / 100 > 0.86;
      if (lit) {
        ctx.fillStyle = 'rgba(34,211,238,0.5)';
        ctx.fillRect(x - NODE * 0.5, y - NODE * 0.5, NODE, NODE);
        ctx.fillStyle = 'rgba(34,211,238,0.14)';
        ctx.fillRect(x - NODE * 2, y - NODE * 2, NODE * 4, NODE * 4);
      } else {
        const fl = 0.2 + 0.18 * (h(idx, Math.floor(u), 403) % 100 / 100);
        ctx.strokeStyle = `rgba(110,160,205,${fl.toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.strokeRect(x - NODE * 0.5, y - NODE * 0.5, NODE, NODE);
      }
    }
  }
  // rack label rail
  ctx.strokeStyle = 'rgba(96,148,192,0.20)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(GX - CELL * 0.5, GY - 8);
  ctx.lineTo(GX + (COLS - 0.5) * CELL, GY - 8);
  ctx.stroke();
  ctx.restore();
}
