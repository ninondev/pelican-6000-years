// Scene 01 · 八大山人写意水墨 (t = 0..6s). Bada Shanren xieyi ink on xuan paper.
import { clamp, lerp, smoothstep, hash, rng, fbm, noise2, TAU } from '../kit/math.js';
import { makeXuanPaper } from '../kit/bake.js';
import { xieyiStroke, inkWashBlob, dryBrushBand } from '../kit/brushes.js';
import { stampInscribedText, stampSeal } from '../kit/stamps.js';
import { DEFAULT_MODS } from '../rig/pelican.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';

const P = PANEL_SIZE;
const INK = '#232227';

function init() {}

// Mods during panel-local time u (seconds 0..6). Neutral at seams by contract.
function mods(u) {
  const m = { ...DEFAULT_MODS };
  const turn = smoothstep(2.0, 2.35, u) * (1 - smoothstep(3.15, 3.45, u));
  m.turn = turn;
  m.eye = u > 2.1 && u < 3.3 ? 'white' : 'normal';
  m.billOpen = 0.2 * smoothstep(2.2, 2.5, u) * (1 - smoothstep(3.0, 3.3, u));
  return m;
}

// One-legged myna perched on the rock, glaring left toward the approaching rider.
function drawMyna(ctx, x, y, u) {
  const blink = smoothstep(2.3, 2.5, u) * (1 - smoothstep(3.0, 3.2, u));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.5, 1.5);
  inkWashBlob(ctx, [[-16, -30], [8, -40], [22, -28], [16, -8], [-4, -2], [-18, -12]],
    { color: '#26262c', seed: 11, passes: 3, alpha: 0.5 });
  inkWashBlob(ctx, [[-18, -34], [-6, -46], [4, -36], [-6, -28]],
    { color: '#1e1e24', seed: 12, passes: 3, alpha: 0.55 });
  ctx.strokeStyle = '#1c1c22';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-17, -36); ctx.lineTo(-27, -33); ctx.stroke();
  ctx.fillStyle = '#efe9da';
  ctx.beginPath(); ctx.arc(-10, -38, 2.8, 0, TAU); ctx.fill();
  // Butterfly gag: once the pelican halts and flashes its Bada white eye
  // (u >= 2.3), the myna's pupil slides up against the top rim — the bird
  // learns the iconic 白眼 from the passing rider.
  const learned = smoothstep(2.3, 2.9, u);
  const pupilY = lerp(-38, -40.4, learned);
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(-10.8, pupilY, 1.4 + blink * 0.5, 0, TAU); ctx.fill();
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(1, 8); ctx.stroke();
  const flick = Math.sin(u * 2.1) * 2;
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(14, -24); ctx.quadraticCurveTo(28, -26 + flick, 37, -17 + flick); ctx.stroke();
  ctx.restore();
}

// Top-heavy wet rock rising from the lower-left of the panel.
function drawRock(ctx) {
  inkWashBlob(ctx, [
    [110, ROAD_Y + 4], [86, 688], [146, 580], [240, 538], [334, 576],
    [378, 656], [352, 740], [300, ROAD_Y + 4],
  ], { color: '#3a3a42', seed: 21, passes: 5, alpha: 0.26, pool: 0.45 });
  xieyiStroke(ctx, [[110, ROAD_Y], [92, 696], [148, 588], [238, 546], [330, 580], [370, 660], [350, 742]],
    { width: 15, seed: 22, alpha: 0.85, dryFrom: 0.4, color: '#26262c' });
  xieyiStroke(ctx, [[176, 646], [208, 600], [252, 586]], { width: 8, seed: 23, alpha: 0.55, dryFrom: 0.3 });
  xieyiStroke(ctx, [[246, 706], [282, 652], [302, 618]], { width: 7, seed: 24, alpha: 0.45, dryFrom: 0.35 });
  const r = rng(31);
  for (let i = 0; i < 12; i++) {
    const x = 150 + r() * 190, y = 570 + r() * 110;
    inkWashBlob(ctx, [[x - 5, y], [x, y - 6], [x + 6, y], [x, y + 5]],
      { color: '#22222a', seed: 30 + i, passes: 2, alpha: 0.42 });
  }
}

// Bent dry lotus stem with a big drooping wash leaf on the right.
function drawLotus(ctx, u) {
  const sway = Math.sin(u * 0.9) * 4;
  xieyiStroke(ctx, [
    [846, ROAD_Y], [838, 640], [862 + sway, 500], [824 + sway * 1.4, 396], [756 + sway * 1.8, 356],
  ], { width: 10, seed: 41, alpha: 0.8, dryFrom: 0.45, color: '#2c2c30' });
  const lx = 756 + sway * 1.8;
  // drooping leaf: broad wet wash below the stem tip
  inkWashBlob(ctx, [
    [lx + 6, 358], [lx - 58, 372], [lx - 122, 428], [lx - 150, 496],
    [lx - 96, 470], [lx - 34, 428], [lx + 2, 386],
  ], { color: '#484850', seed: 42, passes: 5, alpha: 0.2, pool: 0.4 });
  xieyiStroke(ctx, [[lx + 4, 360], [lx - 62, 386], [lx - 118, 440], [lx - 146, 492]],
    { width: 5, seed: 43, alpha: 0.55, dryFrom: 0.35, color: '#33333a' });
  // leaf veins
  xieyiStroke(ctx, [[lx - 30, 396], [lx - 70, 430]], { width: 2.4, seed: 44, alpha: 0.4, dryFrom: 0.3, bristles: 6 });
  xieyiStroke(ctx, [[lx - 10, 380], [lx - 40, 402]], { width: 2.2, seed: 45, alpha: 0.35, dryFrom: 0.3, bristles: 6 });
}

// Single dry 飞白 road stroke at y=800, bold and continuous.
function drawRoad(ctx) {
  dryBrushBand(ctx, [[-60, ROAD_Y + 5], [240, ROAD_Y], [560, ROAD_Y + 3], [P + 60, ROAD_Y - 2]],
    { width: 30, seed: 51, alpha: 0.9, dryFrom: 0.22, bristles: 24, color: '#2b2b30' });
}

function render(ctx, u, info) {
  const { ws } = info;
  ctx.drawImage(makeXuanPaper(P, P, 7), 0, 0);
  drawRoad(ctx);
  drawRock(ctx);
  drawLotus(ctx, u);
  drawMyna(ctx, 238, 540, u);
  stampInscribedText(ctx, {
    text: '八大山人寫意', x: P - 84, y: 128, size: 42, seed: 71,
    vertical: true, color: '#2b2924', alpha: 0.88, gap: 0.3,
  });
  stampInscribedText(ctx, {
    text: '約一六九〇', x: P - 148, y: 150, size: 25, seed: 72,
    vertical: true, color: '#3a382f', alpha: 0.75, gap: 0.34,
  });
  stampSeal(ctx, '白眼', P - 84, 462, 66, 73);
}

export default {
  id: 'bada',
  titleZh: '八大山人写意',
  eraZh: '約一六九〇',
  eraLabel: '1690年',
  sceneKey: 'bada',
  ride: { hold: [2.0, 3.3], speed: 0.05, ramp: 0.35 },
  riderStyle: {
    fillBody: true,
    wash: 'rgba(244,240,228,0.94)', washSoft: 'rgba(226,220,204,0.85)',
    ink: INK, lineW: 2.6,
    bill: '#d2a24e', billDark: '#9c7434', pouch: '#e0bd76', dark: INK,
    // xieyi feather strokes over the wash fill: dry-brush grey on cream
    brush: 'rgba(120,116,108,0.85)',
  },
  mods, init, render,
};