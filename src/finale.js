// Act III · Finale (t = 42..48s). Two beats:
//  42.0..45.2 — pullback into the warm museum hall: all SEVEN live panel
//               snapshots in a balanced 2-row salon hang (4 top / 3 bottom
//               centred) above a baked brushed-brass plaque.
//  45.2..48.0 — slow camera pan right across the dark wall to a tall arched
//               gallery window over a golden-dawn coastal cliff road; the white
//               pelican pedals serenely toward the sunrise. Museum caption at
//               the bottom from 45.4.
import { clamp, smoothstep, lerp, TAU, rng } from './kit/math.js';
import { PANEL_SIZE, PANEL_PITCH, ROAD_Y, STAGE_W, STAGE_H, ERA_KEYS, worldState } from './beat/timeline.js';
import { pose, placed } from './rig/pelican.js';
import { bake, mkCanvas } from './kit/bake.js';
import sahara from './scenes/00a-sahara.js';
import han from './scenes/00b-han.js';
import bada from './scenes/01-bada.js';
import ukiyoe from './scenes/02-ukiyoe.js';
import impasto from './scenes/03-impasto.js';
import scope from './scenes/03b-scope.js';
import sparse from './scenes/04-sparse-moe.js';

const SCENES = [sahara, han, bada, ukiyoe, impasto, scope, sparse];
const P = PANEL_SIZE;
const SERIF = '"Songti SC", "Noto Serif CJK SC", serif';

// --- baked brass plaque -------------------------------------------------------
const plaqueW = 980, plaqueH = 74;
const plaqueLayer = () => bake('plaque7', plaqueW + 8, plaqueH + 8, (ctx) => {
  ctx.translate(4, 4);
  const pw = plaqueW, ph = plaqueH;
  const bg = ctx.createLinearGradient(0, 0, 0, ph);
  bg.addColorStop(0, '#6e5730');
  bg.addColorStop(0.28, '#d9b878');
  bg.addColorStop(0.52, '#f0d896');
  bg.addColorStop(0.75, '#b3905a');
  bg.addColorStop(1, '#5f4a28');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(0, 0, pw, ph, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,14,0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.roundRect(0, 0, pw, ph, 6); ctx.clip();
  const spec = ctx.createLinearGradient(0, 0, pw * 0.55, ph * 1.4);
  spec.addColorStop(0, 'rgba(255,250,228,0)');
  spec.addColorStop(0.44, 'rgba(255,250,228,0.85)');
  spec.addColorStop(0.5, 'rgba(255,255,240,0.95)');
  spec.addColorStop(0.58, 'rgba(255,250,228,0.25)');
  spec.addColorStop(1, 'rgba(255,250,228,0)');
  ctx.fillStyle = spec;
  ctx.fillRect(0, 0, pw, ph);
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#3d2f16';
  ctx.lineWidth = 0.7;
  for (let gy2 = 3; gy2 < ph - 2; gy2 += 3) {
    ctx.beginPath(); ctx.moveTo(4, gy2); ctx.lineTo(pw - 4, gy2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,244,210,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(3, 2); ctx.lineTo(pw - 3, 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(24,16,4,0.85)';
  ctx.beginPath(); ctx.moveTo(3, ph - 2); ctx.lineTo(pw - 3, ph - 2); ctx.stroke();
  ctx.restore();
  for (const sx of [26, pw - 26]) {
    const sy = ph / 2;
    const sg = ctx.createRadialGradient(sx - 1.5, sy - 1.5, 0.5, sx, sy, 8);
    sg.addColorStop(0, '#f4e2ae');
    sg.addColorStop(0.6, '#a8874e');
    sg.addColorStop(1, '#4a3a1c');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(sx, sy, 7.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(30,22,8,0.8)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(sx, sy, 7.5, 0, TAU); ctx.stroke();
  }
  ctx.fillStyle = '#241c0e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 30px ${SERIF}`;
  ctx.fillText('六千年靈感懸案 · 人類藝術史館藏 · 4000 BCE – 2026 CE', pw / 2, ph / 2 - 1);
});

// --- snapshot cache: one 1000x1000 canvas per scene, repainted on bucket ----
const SNAP_STEP = 0.5;
const snapCache = new Map();
function panelSnapshot(i, mu) {
  const bucket = clamp(Math.round(mu / SNAP_STEP) * SNAP_STEP, 0, 6);
  let entry = snapCache.get(i);
  if (!entry || entry.bucket !== bucket) {
    const c = mkCanvas(P, P);
    const g = c.getContext('2d');
    const scene = SCENES[i];
    scene.render(g, bucket, {
      ws: { ...worldState(42), dist: i * PANEL_PITCH }, K: { hash: null, rng }, scene, index: i,
    });
    entry = { bucket, canvas: c };
    snapCache.set(i, entry);
  }
  return entry.canvas;
}

// Prewarm every bucket once so no playback frame pays a cold scene render.
export function prewarmFinaleSnapshots() {
  for (let b = 0; b <= 6 + 1e-9; b += SNAP_STEP) {
    SCENES.forEach((_, i) => panelSnapshot(i, b));
  }
}

// --- the salon wall (beat 1): 7 framed live snapshots, 4 + 3 centred --------
const CELL_W = 408, CELL_H = 408, GAP = 30;
const TOP_W = CELL_W * 4 + GAP * 3;          // 1722
const BOT_W = CELL_W * 3 + GAP * 2;          // 1284

function salonWall(ctx, t, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  // warm hall wash
  const g = ctx.createRadialGradient(STAGE_W / 2, STAGE_H * 0.4, 160, STAGE_W / 2, STAGE_H * 0.5, 1300);
  g.addColorStop(0, '#241d14');
  g.addColorStop(1, '#060504');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  const reveal = smoothstep(42.0, 42.7, t);
  const gy1 = 64, gy2 = gy1 + CELL_H + GAP + 46;   // bottom row drops below
  const u = clamp((t - 42) * 1.6 + 1.2, 0, 6);      // gallery loops mid-panel motion
  const drawFrame = (i, cx, cy, scale) => {
    const w = CELL_W * scale, h = CELL_H * scale;
    ctx.save();
    // gallery light pool around the frame
    const spot = ctx.createRadialGradient(cx + w / 2, cy + h * 0.35, w * 0.1, cx + w / 2, cy + h * 0.4, w * 0.9);
    spot.addColorStop(0, 'rgba(255,232,180,0.16)');
    spot.addColorStop(1, 'rgba(255,232,180,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(cx - w * 0.3, cy - h * 0.3, w * 1.6, h * 1.6);
    // frame
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(cx - 12, cy - 12, w + 24, h + 24);
    ctx.strokeStyle = 'rgba(208,172,106,0.75)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - 12, cy - 12, w + 24, h + 24);
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 5, cy - 5, w + 10, h + 10);
    // live miniature: crop the square snapshot to the wide-ish cell
    ctx.beginPath(); ctx.rect(cx, cy, w, h); ctx.clip();
    ctx.translate(cx, cy);
    const ms = w / P;
    ctx.scale(ms, ms);
    ctx.translate(0, -(P - h / ms) * 0.55);
    ctx.drawImage(panelSnapshot(i, u), 0, 0, P, P, 0, 0, P, P);
    // gallery spotlight inside
    const sp2 = ctx.createRadialGradient(P * 0.5, P * 0.3, P * 0.08, P * 0.5, P * 0.42, P * 0.8);
    sp2.addColorStop(0, 'rgba(255,236,190,0.16)');
    sp2.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sp2;
    ctx.fillRect(0, 0, P, P);
    ctx.restore();
    // tiny brass era placard under each frame
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = 'rgba(206,176,120,0.8)';
    const pw2 = 118, ph2 = 24;
    const pcx = cx + w / 2;
    ctx.beginPath(); ctx.roundRect(pcx - pw2 / 2, cy + h + 20, pw2, ph2, 3); ctx.fill();
    ctx.fillStyle = '#2a2010';
    ctx.font = `500 16px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SCENES[i].eraLabel, pcx, cy + h + 33);
    ctx.restore();
  };
  const s = lerp(0.92, 1, smoothstep(42.0, 43.0, t));
  for (let i = 0; i < 4; i++) {
    const cx = (STAGE_W - TOP_W) / 2 + i * (CELL_W + GAP);
    drawFrame(i, cx, gy1, s);
  }
  const bx = (STAGE_W - BOT_W) / 2;
  for (let i = 0; i < 3; i++) {
    const cx = bx + i * (CELL_W + GAP);
    drawFrame(4 + i, cx, gy2, s);
  }
  // plaque below the bottom row, lifted for a balanced bottom margin
  const py = gy2 + CELL_H + 44;
  if (py + plaqueH + 8 < STAGE_H + 40) {
    const pl = plaqueLayer();
    ctx.drawImage(pl, (STAGE_W - plaqueW) / 2 - 4, py - 4);
  }
  void reveal;
  ctx.restore();
}

// --- the window wall (beat 2): pan right to an arched window over the sea ---
const WALL_W = STAGE_W * 2;   // pan travels half of this

function seaWindow(ctx, panX, t) {
  // dark museum wall, wider than the stage so the pan has somewhere to go
  ctx.fillStyle = '#0c0a07';
  ctx.fillRect(0, 0, WALL_W, STAGE_H);
  const wg = ctx.createLinearGradient(0, 0, 0, STAGE_H);
  wg.addColorStop(0, '#171310');
  wg.addColorStop(1, '#0a0806');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, WALL_W, STAGE_H);
  // wainscot line + skirting across the whole wall
  ctx.strokeStyle = 'rgba(150,120,70,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 900); ctx.lineTo(WALL_W, 900); ctx.stroke();

  const wW = 560, wH = 860, wX = WALL_W - wW - 260, wY = 70;
  // wall pilasters between: framed gallery pieces so the pan travels through
  // a furnished wall, never a dark void (critic: left 70% read as unrendered).
  // Spread across the full wall so they are still on screen late in the pan.
  for (let i = 0; i < 6; i++) {
    const px2 = 240 + i * 520;
    const pw = 250, ph2 = 330, py0 = 200;
    // picture light bar above the frame
    ctx.fillStyle = 'rgba(60,48,30,0.9)';
    ctx.fillRect(px2 + pw * 0.3, py0 - 44, pw * 0.4, 8);
    ctx.strokeStyle = 'rgba(216,180,112,0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px2 + pw * 0.3, py0 - 44, pw * 0.4, 8);
    // gallery spot wash on the wall above the frame
    const sw = ctx.createRadialGradient(px2 + pw / 2, py0 - 30, 8, px2 + pw / 2, py0 + ph2 * 0.4, pw * 1.1);
    sw.addColorStop(0, 'rgba(255,232,180,0.14)');
    sw.addColorStop(1, 'rgba(255,232,180,0)');
    ctx.fillStyle = sw;
    ctx.fillRect(px2 - pw * 0.4, py0 - 60, pw * 1.8, ph2 + 140);
    // gilt frame
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(px2 - 10, py0 - 10, pw + 20, ph2 + 20);
    ctx.strokeStyle = 'rgba(208,172,106,0.8)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(px2 - 10, py0 - 10, pw + 20, ph2 + 20);
    // painted canvas: warm ground with a dawn-toned horizon landscape
    const cg = ctx.createLinearGradient(px2, py0, px2, py0 + ph2);
    cg.addColorStop(0, '#4a3d33');
    cg.addColorStop(0.55, '#7a5f45');
    cg.addColorStop(0.78, '#c49a63');
    cg.addColorStop(1, '#3a2e22');
    ctx.fillStyle = cg;
    ctx.fillRect(px2, py0, pw, ph2);
    // distant hills + a small sun on every canvas (the film's recurring dawn)
    const sunX2 = px2 + pw * (0.3 + 0.11 * i);
    ctx.fillStyle = 'rgba(250,222,150,0.85)';
    ctx.beginPath(); ctx.arc(sunX2, py0 + ph2 * 0.52, 14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2e2418';
    ctx.beginPath();
    ctx.moveTo(px2, py0 + ph2 * 0.78);
    ctx.quadraticCurveTo(px2 + pw * (0.25 + i * 0.08), py0 + ph2 * 0.6, px2 + pw * 0.6, py0 + ph2 * 0.8);
    ctx.quadraticCurveTo(px2 + pw * 0.85, py0 + ph2 * 0.9, px2 + pw, py0 + ph2 * 0.82);
    ctx.lineTo(px2 + pw, py0 + ph2);
    ctx.lineTo(px2, py0 + ph2);
    ctx.closePath();
    ctx.fill();
    // brass placard under each frame
    ctx.fillStyle = 'rgba(206,176,120,0.7)';
    ctx.fillRect(px2 + pw / 2 - 40, py0 + ph2 + 22, 80, 16);
  }

  // the arched window: tall round-topped opening
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(wX, wY + wH);
  ctx.lineTo(wX, wY + wW / 2);
  ctx.arc(wX + wW / 2, wY + wW / 2, wW / 2, Math.PI, 0);
  ctx.lineTo(wX + wW, wY + wH);
  ctx.closePath();
  ctx.clip();
  // golden-dawn sky
  const sky = ctx.createLinearGradient(0, wY, 0, wY + wH);
  sky.addColorStop(0, '#2c3e66');
  sky.addColorStop(0.34, '#8a6a8e');
  sky.addColorStop(0.55, '#e8975a');
  sky.addColorStop(0.72, '#f7c46a');
  sky.addColorStop(1, '#f9dc90');
  ctx.fillStyle = sky;
  ctx.fillRect(wX, wY, wW, wH);
  // rising sun disc low over the sea
  const sunX = wX + wW * 0.5, sunY = wY + wH * 0.66;
  const sg = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 190);
  sg.addColorStop(0, 'rgba(255,246,214,0.98)');
  sg.addColorStop(0.2, 'rgba(255,222,140,0.85)');
  sg.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(wX, wY, wW, wH);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, TAU); ctx.fill();
  // shimmering sea: horizontal gold bands + glitter dashes
  const seaY = wY + wH * 0.7;
  const sea = ctx.createLinearGradient(0, seaY, 0, wY + wH);
  sea.addColorStop(0, '#d99a52');
  sea.addColorStop(0.4, '#a86c48');
  sea.addColorStop(1, '#5e4638');
  ctx.fillStyle = sea;
  ctx.fillRect(wX, seaY, wW, wY + wH - seaY);
  const rS = rng(77);
  for (let i = 0; i < 130; i++) {
    const y = seaY + 6 + rS() * (wY + wH - seaY - 10);
    const x = wX + rS() * wW;
    const nearSun = 1 - Math.min(1, Math.abs(x - sunX) / (wW * 0.4));
    ctx.fillStyle = `rgba(255,${220 - (y - seaY) * 0.1 | 0},150,${0.1 + nearSun * rS() * 0.4})`;
    ctx.fillRect(x, y, 6 + rS() * 26, 1.6);
  }
  // coastal cliff road: a dark headland sweeping in from the left
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath();
  ctx.moveTo(wX, wY + wH * 0.86);
  ctx.quadraticCurveTo(wX + wW * 0.34, wY + wH * 0.78, wX + wW * 0.72, wY + wH * 0.86);
  ctx.lineTo(wX + wW, wY + wH);
  ctx.lineTo(wX, wY + wH);
  ctx.closePath();
  ctx.fill();
  // the road ribbon on the cliff, lit gold toward the sun
  const roadY2 = k => lerp(wY + wH * 0.88, wY + wH * 0.83, k);
  ctx.strokeStyle = '#221a12';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.moveTo(wX - 4, roadY2(0) + 16);
  ctx.quadraticCurveTo(wX + wW * 0.4, roadY2(0.5), wX + wW + 4, roadY2(1) - 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(247,196,106,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(wX - 4, roadY2(0) + 8);
  ctx.quadraticCurveTo(wX + wW * 0.4, roadY2(0.5) - 8, wX + wW + 4, roadY2(1) - 14);
  ctx.stroke();
  // the white pelican silhouette pedalling toward the sunrise
  const ride = smoothstep(45.5, 47.6, t);
  const px3 = lerp(wX - 40, wX + wW * 0.46, ride);
  const py3 = roadY2(clamp((px3 - wX) / wW, 0, 1)) + 2;
  drawWindowPelican(ctx, px3, py3, t, sunX > px3);
  ctx.restore();

  // window frame + mullions over the clipped view
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(wX, wY + wH);
  ctx.lineTo(wX, wY + wW / 2);
  ctx.arc(wX + wW / 2, wY + wW / 2, wW / 2, Math.PI, 0);
  ctx.lineTo(wX + wW, wY + wH);
  ctx.strokeStyle = '#2e2416';
  ctx.lineWidth = 22;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(208,172,106,0.6)';
  ctx.lineWidth = 3;
  ctx.stroke();
  // mullions
  ctx.strokeStyle = '#241c10';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(wX + wW / 2, wY + 8); ctx.lineTo(wX + wW / 2, wY + wH);
  ctx.moveTo(wX, wY + wH * 0.52); ctx.lineTo(wX + wW, wY + wH * 0.52);
  ctx.stroke();
  // dawn light spilling off the window onto the museum floor
  const spill = ctx.createRadialGradient(wX + wW / 2, wY + wH, 60, wX + wW / 2, wY + wH, 760);
  spill.addColorStop(0, 'rgba(247,196,106,0.20)');
  spill.addColorStop(1, 'rgba(247,196,106,0)');
  ctx.fillStyle = spill;
  ctx.fillRect(wX - 500, wY, wW + 1000, STAGE_H - wY);
  ctx.restore();
  return wX;
}

// A serene white pelican silhouette on the cliff road, pedals turning.
function drawWindowPelican(ctx, x, y, t, faceRight) {
  ctx.save();
  ctx.translate(x, y);
  const dir = faceRight ? 1 : -1;
  ctx.scale(dir * 0.34, 0.34);
  const m = { eye: 'normal', billOpen: 0, wind: 0.2, feetOff: 0, bob: 0, turn: 0, splay: 0, lean: 0 };
  const p = pose({ crankAngle: t * TAU * 0.5, wheelAngle: t * 5 }, m);
  const draw = placed(p, { x: 0, y: 0 });
  // Flatten to a dawn silhouette: pale wash body, dark contour, gold rim.
  draw(ctx, p, {
    ink: '#241a10', wash: 'rgba(250,238,214,0.95)', washSoft: 'rgba(240,222,190,0.8)',
    bill: '#d9a558', billDark: '#8f6a2e', pouch: '#e6c078', dark: '#241a10',
    lineW: 3.4, fillBody: true, rim: 'rgba(255,224,150,0.9)', rigWeight: 1.3,
  });
  ctx.restore();
}

// --- caption ------------------------------------------------------------------
function drawCaption(ctx, t) {
  const a = smoothstep(45.4, 45.9, t);
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.font = `500 30px ${SERIF}`;
  ctx.fillStyle = '#f2ead8';
  ctx.fillText('展厅内陈列着人类六千年的灵感巧合。肇事者至今仍在骑行。', STAGE_W / 2, STAGE_H - 84);
  ctx.font = `400 20px ${SERIF}`;
  ctx.fillStyle = 'rgba(222,196,146,0.85)';
  ctx.fillText('全片 0 手绘 · 0 录音 · 由 Qwen4-35B-A3B（仅 3B 激活参数）纯代码生成', STAGE_W / 2, STAGE_H - 42);
  ctx.restore();
}

export function drawFinale(ctx, t) {
  if (t < 41.9) return;
  // crossfade in over the ride
  const inK = smoothstep(41.9, 42.35, t);
  ctx.save();
  ctx.globalAlpha = inK;
  if (t < 45.2) {
    salonWall(ctx, t, 1);
  } else {
    const pan = smoothstep(45.2, 47.4, t);
    const panX = lerp(WALL_W - STAGE_W, WALL_W - STAGE_W, pan); // wall static; window enters via pan
    const camX = lerp(0, WALL_W - STAGE_W, pan);
    ctx.save();
    ctx.translate(-camX, 0);
    seaWindow(ctx, panX, t);
    ctx.restore();
  }
  drawCaption(ctx, t);
  ctx.restore();
}