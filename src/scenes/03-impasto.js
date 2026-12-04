// Scene 03 · 星夜厚涂流场 (t = 0..6s). 1889 Van Gogh impasto oil night:
// dual-spiral curl-noise sky, 1000+ baked directional dabs on woven canvas,
// 160 live vortex dabs pulsing in phase with the wheels, cadmium moon flare gag.
import { TAU, smoothstep, rng, noise2, fbm } from '../kit/math.js';
import { bake, makeWovenCanvas } from '../kit/bake.js';
import { impastoDab } from '../kit/brushes.js';
import { stampInscribedText, stampSeal } from '../kit/stamps.js';
import { drawVillage } from './impasto-village.js';
import { drawRiderHalo, drawRiderDabs } from './impasto-rider.js';
import { drawCypress } from './impasto-cypress.js';
import { DEFAULT_MODS } from '../rig/pelican.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';

const P = PANEL_SIZE;
const HORIZON = 648;

// --- flow field: dual great spirals + broad sweep + curl noise ------------
const SPIRALS = [
  { x: 268, y: 336, s: 900, core: 96, sw: 1 },
  { x: 762, y: 208, s: 380, core: 105, sw: -1 },
];

function flow(x, y) {
  let vx = 1, vy = 0;
  for (const sp of SPIRALS) {
    const dx = x - sp.x, dy = y - sp.y;
    const r = Math.hypot(dx, dy) + 1e-4;
    const w = sp.s / (r + sp.core);
    vx += (-dy / r) * w * sp.sw + (dx / r) * w * 0.16 * sp.sw;
    vy += (dx / r) * w * sp.sw + (dy / r) * w * 0.16 * sp.sw;
  }
  // curl of an fbm scalar field (central difference)
  const e = 2.5, k = 0.006;
  const n1 = fbm(x * k, (y + e) * k, 41, 3);
  const n2 = fbm(x * k, (y - e) * k, 41, 3);
  const n3 = fbm((x + e) * k, y * k, 41, 3);
  const n4 = fbm((x - e) * k, y * k, 41, 3);
  vx += (n1 - n2) * 900;
  vy += -(n3 - n4) * 900;
  const l = Math.hypot(vx, vy) || 1;
  return [vx / l, vy / l];
}

const SKY_PALETTE = [
  // shadow hex is deliberately WARM-DARK (umber/plum), never a lighter navy:
  // the cast shadow must separate from the #111c33 woven substrate by hue,
  // not just value, or it vanishes into the background at thumbnail scale.
  ['#1d4ed8', '#7fa6f2', '#160f24'], // cobalt / ink-plum shadow
  ['#1e3a8a', '#5b7cd4', '#1a0f1e'], // ultramarine / plum-brown
  ['#17307a', '#4d68c2', '#140d20'], // deep cobalt / dark umber
  ['#0d9488', '#57d4c4', '#0d2416'], // turquoise / forest shadow
  ['#14295f', '#48629f', '#120c1c'], // midnight blue / black-plum
  ['#274ba8', '#6f93e6', '#180f22'], // light cobalt / umber-plum
];

const MOON = { x: 848, y: 158, r: 44 };
const STARS = [
  [430, 132, 13], [565, 96, 11], [930, 330, 12], [640, 268, 10],
  [368, 470, 11], [90, 140, 12], [958, 520, 9], [510, 420, 9],
];

// Baked sky: 1030 directional impasto dabs following the flow field.
const skyLayer = () => bake('vgsky', P, P, (ctx, W, H) => {
  const r = rng(1889);
  // Ground coat FIRST: a continuous mid-navy wash so no pixel is bare
  // substrate; the dabs then stack as raised paint ON TOP of it. Without
  // this the sky reads as confetti floating on the dark weave.
  const coat = ctx.createLinearGradient(0, 0, 0, H);
  coat.addColorStop(0, '#24407c');
  coat.addColorStop(0.55, '#2a4a8c');
  coat.addColorStop(1, '#234478');
  ctx.fillStyle = coat;
  ctx.fillRect(0, 0, W, HORIZON);
  // faint weave tooth over the coat so it never reads as flat digital fill
  const rc = rng(1887);
  for (let i = 0; i < 2600; i++) {
    const x = rc() * W, y = rc() * HORIZON;
    ctx.fillStyle = rc() > 0.5 ? 'rgba(38,58,110,0.35)' : 'rgba(12,20,44,0.35)';
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  // Underpainting: a dense field of mid-value dabs FIRST, so bare substrate
  // never shows between the top layer (critic bar: <=20% sky pixels bare).
  // Layered in three passes with growing radius: coverage compounds and the
  // dark sky never reads as empty ground between clusters.
  const r0 = rng(1888);
  for (let pass = 0; pass < 3; pass++) {
    const n = 1500 + pass * 400;
    for (let i = 0; i < n; i++) {
      const x = r0() * W;
      const y = r0() * (HORIZON - 16);
      if (y < 0) continue;
      const dm = Math.hypot(x - MOON.x, y - MOON.y);
      if (dm < MOON.r * 0.92) continue;
      const [base] = SKY_PALETTE[Math.floor(r0() * SKY_PALETTE.length)];
      const [fx0, fy0] = flow(x, y);
      impastoDab(ctx, x, y, Math.atan2(fy0, fx0) + (r0() - 0.5) * 0.3,
        22 + r0() * 18 + pass * 6, 7 + r0() * 5 + pass * 2,
        base, SKY_PALETTE[0][1], SKY_PALETTE[1][2]);
    }
  }
  let placedCount = 0, guard = 0;
  while (placedCount < 2300 && guard++ < 60000) {
    const x = r() * W;
    const y = r() * (HORIZON - 30);
    if (y < 0) continue;
    const dm = Math.hypot(x - MOON.x, y - MOON.y);
    if (dm < MOON.r * 0.92) continue;
    let nearStar = false;
    for (const [sx, sy] of STARS) if (Math.hypot(x - sx, y - sy) < 26) { nearStar = true; break; }
    if (nearStar) continue;
    // palette: turquoise streaks hug the horizon, blues rule the upper sky
    const horizonMix = y / HORIZON;
    let ci = Math.floor(r() * SKY_PALETTE.length);
    if (horizonMix > 0.62 && r() < 0.42) ci = 3;
    const [base, light, dark] = SKY_PALETTE[ci];
    const [fx, fy] = flow(x, y);
    const ang = Math.atan2(fy, fx) + (r() - 0.5) * 0.14;
    impastoDab(ctx, x, y, ang, 28 + r() * 24, 8 + r() * 6, base, light, dark);
    placedCount++;
  }
  // left vortex: visible concentric swirl rings so the second spiral reads
  for (const sp of [SPIRALS[0]]) {
    for (let ring = 0; ring < 7; ring++) {
      const rad = sp.core * 0.55 + ring * 17;
      const n = 9 + ring * 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.55 + (r() - 0.5) * 0.1;
        const x = sp.x + Math.cos(a) * rad;
        const y = sp.y + Math.sin(a) * rad;
        if (y > HORIZON - 26) continue;
        const dm = Math.hypot(x - MOON.x, y - MOON.y);
        if (dm < MOON.r * 0.92) continue;
        const [base, light, dark] = SKY_PALETTE[ring < 3 ? 3 : Math.floor(r() * SKY_PALETTE.length)];
        impastoDab(ctx, x, y, a + Math.PI / 2, 10 + r() * 6, 4.5 + r() * 3, base, light, dark);
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = r() * TAU, rad = r() * sp.core * 0.34;
      impastoDab(ctx, sp.x + Math.cos(a) * rad, sp.y + Math.sin(a) * rad,
        r() * TAU, 9 + r() * 5, 5 + r() * 3, '#e8d27a', '#fff6cf', '#c99a10');
    }
  }
  // moon: dense concentric rings of bright dabs radiating glow
  for (let ring = 0; ring < 9; ring++) {
    const rad = MOON.r * 0.42 + ring * 13;
    const n = 10 + ring * 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.35 + (r() - 0.5) * 0.12;
      const x = MOON.x + Math.cos(a) * rad;
      const y = MOON.y + Math.sin(a) * rad;
      const warm = ring < 2 ? 1 : ring < 5 ? 0.55 : 0.18;
      const [base, light, dark] = SKY_PALETTE[r() < warm ? 5 : Math.floor(r() * 3)];
      impastoDab(ctx, x, y, a + Math.PI / 2, 9 + r() * 6, 4 + r() * 3, base, light, dark);
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, rad = r() * MOON.r * 0.8;
    impastoDab(ctx, MOON.x + Math.cos(a) * rad, MOON.y + Math.sin(a) * rad,
      a + Math.PI / 2 + (r() - 0.5) * 0.5, 12 + r() * 8, 6 + r() * 4,
      '#facc15', '#fff3b8', '#c99a10');
  }
  // stars: radial dab halos with a blazing core
  for (const [sx, sy, sr] of STARS) {
    for (let ring = 0; ring < 4; ring++) {
      const rad = sr * 0.5 + ring * 8;
      const n = 6 + ring * 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.5;
        impastoDab(ctx, sx + Math.cos(a) * rad, sy + Math.sin(a) * rad,
          a + Math.PI / 2, 6 + r() * 4, 3.5 + r() * 2,
          ring < 2 ? '#facc15' : '#e8d27a', '#fff6cf', '#c99a10');
      }
    }
    impastoDab(ctx, sx, sy, 0.4, 9, 7, '#ffe066', '#fffbe0', '#d9a91c');
  }
});

// Baked ground below the horizon: ploughed fields in continuous furrows,
// a dark earth road band to BOTH panel edges (seam rule), ochre verge lips.
const groundLayer = () => bake('vground', P, P - HORIZON, (ctx, W, H) => {
  const r = rng(1890);
  const ry = ROAD_Y - HORIZON;      // road centre in ground-plate coords
  ctx.fillStyle = '#101b31';
  ctx.fillRect(0, 0, W, H);
  // upper field: long furrows converging slightly toward the horizon
  for (let row = 0; row < 26; row++) {
    const y0 = 6 + row * ((ry - 44) / 26);
    let x = -30 + r() * 40;
    while (x < W + 30) {
      const len = 60 + r() * 90;
      const sag = (r() - 0.5) * 6;
      const tone = r();
      ctx.strokeStyle = tone > 0.72 ? '#1c2f54' : tone > 0.4 ? '#152340' : '#0d1729';
      ctx.lineWidth = 4.5 + r() * 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.quadraticCurveTo(x + len * 0.5, y0 + sag, x + len, y0 + sag * 0.4);
      ctx.stroke();
      x += len * 0.82;
    }
  }
  // road band: continuous dark earth, dabbed so it never reads as flat black.
  // Top edge sits at ROAD_Y-14 so the seam into the next panel's causeway
  // never shows a >20u step.
  ctx.fillStyle = '#0c1322';
  ctx.fillRect(-4, ry - 14, W + 8, 88);
  for (let i = 0; i < 900; i++) {
    const x = -6 + r() * (W + 12);
    const y = ry - 10 + r() * 80;
    impastoDab(ctx, x, y, (r() - 0.5) * 0.3, 14 + r() * 14, 4 + r() * 3,
      r() > 0.5 ? '#1b150e' : '#241c12', '#3a2e1c', '#0a0805');
  }
  // wheel ruts: two darker continuous tracks the rider rides between
  for (const dy of [-12, 14]) {
    ctx.strokeStyle = 'rgba(8,6,4,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = -10; x <= W + 10; x += 26) {
      const y = ry + dy + Math.sin(x * 0.02 + dy) * 1.6;
      if (x < 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // ochre verge highlights along the road lip
  for (let i = 0; i < 160; i++) {
    const x = -6 + r() * (W + 12);
    impastoDab(ctx, x, ry - 16 + r() * 8, (r() - 0.5) * 0.3, 12 + r() * 10, 3.5 + r() * 2,
      '#4a3a20', '#6e5730', '#241c0e');
  }
  // lower field: furrows again, warmer earth near the bottom edge
  for (let row = 0; row < 12; row++) {
    const y0 = ry + 80 + row * ((H - ry - 86) / 12);
    let x = -30 + r() * 40;
    while (x < W + 30) {
      const len = 70 + r() * 110;
      const warm = r();
      ctx.strokeStyle = warm > 0.66 ? '#241c12' : warm > 0.33 ? '#1a2438' : '#131f38';
      ctx.lineWidth = 5 + r() * 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.quadraticCurveTo(x + len * 0.5, y0 + (r() - 0.5) * 7, x + len, y0);
      ctx.stroke();
      x += len * 0.84;
    }
  }
});

// 160 live vortex dabs: placement baked once into tables, angles live.
const VORTEX_N = 160;
let vortexTables = null;
function vortex() {
  if (vortexTables) return vortexTables;
  const r = rng(1891);
  const t = {
    x: new Float64Array(VORTEX_N), y: new Float64Array(VORTEX_N),
    rad: new Float64Array(VORTEX_N), base: new Float64Array(VORTEX_N),
    phase: new Float64Array(VORTEX_N), rate: new Float64Array(VORTEX_N),
    len: new Float64Array(VORTEX_N),
    pal: new Uint8Array(VORTEX_N),
  };
  for (let i = 0; i < VORTEX_N; i++) {
    const s = SPIRALS[i % 2];
    t.x[i] = s.x; t.y[i] = s.y;
    t.rad[i] = 36 + Math.pow(r(), 0.7) * (s.core + 170);
    t.base[i] = r() * TAU;
    t.phase[i] = r() * TAU;
    t.rate[i] = 0.85 + r() * 0.5;
    t.len[i] = 7 + r() * 6;
    t.pal[i] = Math.floor(r() * 4); // bright palette subset
  }
  vortexTables = t;
  return t;
}

const VORTEX_PAL = [
  ['#facc15', '#fff3b8', '#c99a10'],
  ['#6d94ec', '#b3c8f5', '#2b4da8'],
  ['#41c0b1', '#9fe3d9', '#0d7a70'],
  ['#4a6cc0', '#8aa4e0', '#1e3a8a'],
];

// Mods: starlight-flare beat gag, feet leave the pedals 1.8→4.4s.
function mods(u) {
  const m = { ...DEFAULT_MODS };
  const lift = smoothstep(1.8, 2.55, u) * (1 - smoothstep(3.65, 4.4, u));
  m.feetOff = 0.85 * lift;
  return m;
}

// Starlight flare amplitude: smooth in/out peaking at u = 3.1.
const flareAmp = u => smoothstep(1.8, 3.1, u) * (1 - smoothstep(3.1, 4.4, u));

// Starlight flares: additive radial glows on 8 stars, peaking at u = 3.1.
function drawFlares(ctx, u) {
  const amp = flareAmp(u);
  if (amp <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < STARS.length; i++) {
    const [sx, sy, sr] = STARS[i];
    const a = amp * (0.5 + 0.5 * noise2(i * 7.3, u * 1.4, 71));
    const rad = sr * (2.4 + amp * 2.2);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    g.addColorStop(0, `rgba(255,240,170,${0.5 * a})`);
    g.addColorStop(0.45, `rgba(250,204,21,${0.2 * a})`);
    g.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
  }
  // gentle moon bloom swell with the same envelope
  const mg = ctx.createRadialGradient(MOON.x, MOON.y, MOON.r * 0.6, MOON.x, MOON.y, MOON.r * 3.4);
  mg.addColorStop(0, `rgba(255,232,140,${0.22 * amp})`);
  mg.addColorStop(1, 'rgba(255,232,140,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(MOON.x - MOON.r * 3.4, MOON.y - MOON.r * 3.4, MOON.r * 6.8, MOON.r * 6.8);
  ctx.restore();
}

// Live vortex dabs: rotation phase is a pure function of wheelAngle.
function drawVortexDabs(ctx, u, info) {
  const t = vortex();
  const wa = info.ws.wheelAngle;
  for (let i = 0; i < VORTEX_N; i++) {
    const ang = t.base[i] + t.rate[i] * wa + t.phase[i] * 0.12;
    const rad = t.rad[i] + Math.sin(wa * 0.9 + t.phase[i]) * 5;
    const x = t.x[i] + Math.cos(ang) * rad;
    const y = t.y[i] + Math.sin(ang) * rad * 0.86; // slight elliptical squash
    const tangent = ang + Math.PI / 2 + Math.sin(wa * 0.7 + t.phase[i]) * 0.1;
    const [base, light, dark] = VORTEX_PAL[t.pal[i]];
    impastoDab(ctx, x, y, tangent, t.len[i], 4 + (i % 3), base, light, dark);
  }
  void u;
}

function render(ctx, u, info) {
  ctx.drawImage(makeWovenCanvas(P, P, 83), 0, 0);
  ctx.drawImage(skyLayer(), 0, 0);
  ctx.drawImage(groundLayer(), 0, HORIZON);
  drawVillage(ctx);
  drawVortexDabs(ctx, u, info);
  drawFlares(ctx, u);
  drawCypress(ctx, u);
  stampInscribedText(ctx, {
    text: '星夜疾行', x: P - 76, y: 268, size: 34, seed: 91,
    vertical: true, color: '#e8d27a', alpha: 0.92, gap: 0.42,
  });
  stampSeal(ctx, '文森', P - 76, 512, 52, 92);
}

export default {
  id: 'impasto',
  titleZh: '星夜厚涂流场',
  eraZh: '一八八九',
  eraLabel: '1889年',
  sceneKey: 'impasto',
  ride: { hold: [2.2, 4.0], speed: 0.08, ramp: 0.3 },
  riderStyle: {
    fillBody: true,
    wash: 'rgba(238,230,205,0.95)', washSoft: 'rgba(196,214,210,0.62)',
    // ink lifted off pure black so the rig reads on the dark ground; the
    // moonlit rim + dab halo (impasto-rider.js) integrate it into the sky.
    ink: '#1b2334', lineW: 2.8,
    bill: '#e0a92f', billDark: '#a87c22', pouch: '#e8c56a', dark: '#141926',
    rim: 'rgba(240,214,120,0.75)',
    brush: 'rgba(146,150,138,0.9)',
    haloDraw: drawRiderHalo,
    dabsDraw: drawRiderDabs,
  },
  mods, render,
};
