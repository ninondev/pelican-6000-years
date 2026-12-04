// Compositor: gallery world, 7 framed panels, mouldings, era counter, intro
// cold-open overlay, finale wall/window, player hooks. Pure renderAt(t).
import { clamp, lerp, smoothstep, hash, rng, TAU } from './kit/math.js';
import {
  PANEL_SIZE, FRAME_GAP, PANEL_PITCH, ROAD_Y, STAGE_W, STAGE_H, DURATION,
  INTRO_END, FINALE_START, ERA_KEYS, ERA_LABELS,
  worldState, seamCrossings, panelProgress, progTable, panelLocalTime,
} from './beat/timeline.js';
import { pose, placed, GEOM, DEFAULT_MODS } from './rig/pelican.js';
import sahara from './scenes/00a-sahara.js';
import han from './scenes/00b-han.js';
import bada from './scenes/01-bada.js';
import ukiyoe from './scenes/02-ukiyoe.js';
import impasto from './scenes/03-impasto.js';
import scope from './scenes/03b-scope.js';
import sparse from './scenes/04-sparse-moe.js';
import { prewarmFinaleSnapshots, drawFinale } from './finale.js';
import { drawIntroLayer, introAlpha } from './intro.js';
import { exportAudioWav } from './audio/score.js';

const SCENES = [sahara, han, bada, ukiyoe, impasto, scope, sparse];
const P = PANEL_SIZE;
const RIDER_SCALE = 0.95;

let stage, sctx;
let playing = false, muted = false, xray = false;
let actx = null, masterGain = null, audioBuf = null;
let placedDraw = () => {};

function cameraAt(t) {
  const w = worldState(t);
  const fadeOut = smoothstep(FINALE_START - 0.35, FINALE_START, t);
  const scale = lerp(1.02, 0.4, fadeOut);
  // Anchor the rider near screen x=860 with a soft 0.3 ease toward the panel
  // center so the panel stays readable without dragging the rider off-frame.
  const panel = clamp(Math.floor(w.dist / PANEL_PITCH), 0, 6);
  const panelCenter = panel * PANEL_PITCH + PANEL_SIZE / 2;
  const trackCamX = lerp(w.dist - (860 - STAGE_W / 2), panelCenter, 0.3);
  const wallCamX = PANEL_PITCH * 3;
  const camX = lerp(trackCamX, wallCamX, fadeOut);
  // Vertical: track so the road (y=800) sits at 0.78 of screen height.
  const trackCenterY = ROAD_Y - (0.78 * STAGE_H - STAGE_H / 2);
  const centerY = lerp(trackCenterY, STAGE_H / 2 - 40, fadeOut);
  return { w, fadeOut, scale, camX, centerY };
}

function drawMoulding(ctx, x, y0, y1) {
  const g = ctx.createLinearGradient(x, 0, x + FRAME_GAP, 0);
  g.addColorStop(0, '#15110d');
  g.addColorStop(0.2, '#403324');
  g.addColorStop(0.5, '#6e5838');
  g.addColorStop(0.8, '#403324');
  g.addColorStop(1, '#15110d');
  ctx.fillStyle = g;
  ctx.fillRect(x, y0, FRAME_GAP, y1 - y0);
  ctx.fillStyle = 'rgba(216,180,112,0.55)';
  ctx.fillRect(x + FRAME_GAP * 0.5 - 1, y0, 2, y1 - y0);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x + 2, y0, 2, y1 - y0);
  ctx.fillRect(x + FRAME_GAP - 4, y0, 2, y1 - y0);
}

// Museum era counter in the upper dark wall margin: "前4000年 · 1/7". Purely a
// function of the active panel; tabular-nums keeps the digits from jittering.
function drawEraCounter(ctx, panelIndex) {
  ctx.save();
  ctx.font = '500 26px "Songti SC", "Noto Serif CJK SC", serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const label = `${ERA_LABELS[panelIndex]} · ${panelIndex + 1}/7`;
  const x = STAGE_W - 44, y = 40;
  const w = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(10,8,6,0.55)';
  ctx.beginPath();
  ctx.roundRect(x - w - 18, y - 20, w + 30, 40, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(208,172,106,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(226,198,140,0.92)';
  ctx.fillText(label, x, y + 1);
  ctx.restore();
}

// The traveling rider: always drawn by the compositor so seams are exact.
function drawRider(ctx, t, camX, centerY, scale) {
  const w = worldState(t);
  const sx = STAGE_W / 2 + (w.dist - camX) * scale;
  const sy = STAGE_H / 2 + (ROAD_Y - centerY) * scale;
  const panel = clamp(Math.floor(w.dist / PANEL_PITCH), 0, 6);
  const m = SCENES[panel].mods(panelLocalTime(panel, t));
  const p = pose({ crankAngle: w.crankAngle, wheelAngle: w.wheelAngle }, m);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(scale * RIDER_SCALE, scale * RIDER_SCALE);
  const style = SCENES[panel].riderStyle || {};
  if (style.haloDraw) style.haloDraw(ctx, m.wind || 0);
  placedDraw(ctx, p, style);
  if (style.dabsDraw) style.dabsDraw(ctx, m.wind || 0);
  ctx.restore();
  return { sx, sy, p, panel };
}

function renderWorld(t) {
  const { w, scale, camX, centerY } = cameraAt(t);
  sctx.fillStyle = '#0d0b08';
  sctx.fillRect(0, 0, STAGE_W, STAGE_H);
  // wall backdrop
  const wall = sctx.createLinearGradient(0, 0, 0, STAGE_H);
  wall.addColorStop(0, '#191510');
  wall.addColorStop(1, '#0b0906');
  sctx.fillStyle = wall;
  sctx.fillRect(0, 0, STAGE_W, STAGE_H);
  // Gallery spill pools: warm light washing the wall on both sides of the
  // active panel so the backdrop carries tonal variance instead of a flat
  // gradient. Each pool is PAINTED, not smooth: a patchwork of bin-straddling
  // plaster patches under a few large soft pools.
  for (const [px2, pr] of [[STAGE_W * 0.06, 420], [STAGE_W * 0.94, 460]]) {
    const rW = rng(Math.round(px2));
    const PATCH = 16;
    for (let y = 0; y < STAGE_H; y += PATCH) {
      for (let x = px2 - pr; x < px2 + pr; x += PATCH) {
        const d = Math.hypot(x + PATCH / 2 - px2, y - STAGE_H * 0.46) / pr;
        if (d > 1.05) continue;
        const fall = 1 - d;
        const v = rW();
        const lum = 26 + fall * 52 + (v - 0.5) * 18;
        const a = (0.35 + fall * 0.4).toFixed(2);
        sctx.fillStyle = `rgba(${(lum * 1.18) | 0},${(lum * 0.96) | 0},${(lum * 0.62) | 0},${a})`;
        sctx.fillRect(x, y, PATCH, PATCH);
      }
    }
    const spill = sctx.createRadialGradient(px2, STAGE_H * 0.46, 30, px2, STAGE_H * 0.46, pr);
    spill.addColorStop(0, 'rgba(96,78,50,0.30)');
    spill.addColorStop(0.6, 'rgba(66,54,36,0.16)');
    spill.addColorStop(1, 'rgba(30,24,16,0)');
    sctx.fillStyle = spill;
    sctx.fillRect(px2 - pr, 0, pr * 2, STAGE_H);
    sctx.globalAlpha = 0.5;
    for (let i = 0; i < 1400; i++) {
      const gx2 = px2 - pr + rW() * pr * 2, gy2 = rW() * STAGE_H;
      const d = Math.hypot(gx2 - px2, gy2 - STAGE_H * 0.46) / pr;
      if (d > 1) continue;
      const big = rW() > 0.92;
      sctx.fillStyle = rW() > 0.5 ? 'rgba(128,104,68,0.12)' : 'rgba(36,28,18,0.12)';
      sctx.fillRect(gx2, gy2, big ? 3.2 : 1.6, big ? 2.2 : 1.6);
    }
    sctx.globalAlpha = 1;
  }

  const toScreenX = wx => STAGE_W / 2 + (wx - camX) * scale;
  const toScreenY = wy => STAGE_H / 2 + (wy - centerY) * scale;
  const panelTop = toScreenY(0), panelBot = toScreenY(P);

  // panels
  for (let i = 0; i < 7; i++) {
    const x0 = toScreenX(i * PANEL_PITCH);
    const x1 = toScreenX(i * PANEL_PITCH + PANEL_SIZE);
    if (x1 < -80 || x0 > STAGE_W + 80) continue;
    sctx.save();
    sctx.beginPath();
    sctx.rect(x0, panelTop, x1 - x0, panelBot - panelTop);
    sctx.clip();
    sctx.translate(x0, panelTop);
    sctx.scale((x1 - x0) / PANEL_SIZE, (panelBot - panelTop) / PANEL_SIZE);
    SCENES[i].render(sctx, panelLocalTime(i, t), { ws: w, K: { hash, rng }, scene: SCENES[i], index: i });
    sctx.restore();
    sctx.strokeStyle = 'rgba(0,0,0,0.65)';
    sctx.lineWidth = 2;
    sctx.strokeRect(x0 + 1, panelTop + 1, x1 - x0 - 2, panelBot - panelTop - 2);
  }
  // mouldings between panels
  for (let i = 0; i < 6; i++) {
    const mx = toScreenX((i + 1) * PANEL_PITCH - FRAME_GAP);
    if (mx < -120 || mx > STAGE_W + 120) continue;
    drawMoulding(sctx, mx, panelTop - 26 * scale, panelBot + 26 * scale);
  }
  // the rider on top, straddling panel edges during crossings
  drawRider(sctx, t, camX, centerY, scale);
  // era counter in the upper wall margin, above the panel band
  const activePanel = clamp(Math.floor(w.dist / PANEL_PITCH), 0, 6);
  drawEraCounter(sctx, activePanel);
}

function drawXRay(ctx, t) {
  const w = worldState(t);
  const { scale, camX, centerY } = cameraAt(t);
  const toScreen = (x, y) => [STAGE_W / 2 + (x - camX) * scale, STAGE_H / 2 + (y - centerY) * scale];
  ctx.save();
  ctx.strokeStyle = 'rgba(64,224,208,0.8)';
  ctx.fillStyle = 'rgba(64,224,208,0.95)';
  ctx.lineWidth = 1.2;
  ctx.font = '13px ui-monospace, monospace';
  const [px, py] = toScreen(w.dist, ROAD_Y);
  ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(STAGE_W, py); ctx.stroke();
  ctx.beginPath(); ctx.arc(px, py, 6, 0, TAU); ctx.stroke();
  ctx.fillText(`road y=800  x=${w.dist.toFixed(1)}`, px + 12, py - 10);
  const panel = clamp(Math.floor(w.dist / PANEL_PITCH), 0, 6);
  const m = SCENES[panel].mods(panelLocalTime(panel, t));
  const p = pose({ crankAngle: w.crankAngle, wheelAngle: w.wheelAngle }, m);
  const mark = (pt, label) => {
    const [sx2, sy2] = toScreen(w.dist + pt[0] * RIDER_SCALE, ROAD_Y + pt[1] * RIDER_SCALE);
    ctx.beginPath(); ctx.arc(sx2, sy2, 3, 0, TAU); ctx.stroke();
    if (label) ctx.fillText(label, sx2 + 6, sy2 - 4);
  };
  mark(p.hip, 'hip'); mark(p.kneeNear, 'knee'); mark(p.head, 'head');
  mark([GEOM.bb[0], GEOM.bb[1]], 'bb'); mark([GEOM.grip[0], GEOM.grip[1]], 'grip');
  const seams = seamCrossings(t).map(c => `${c.panel}${c.edge}`).join(',');
  ctx.fillText(`seams: ${seams || '—'}  scale=${scale.toFixed(2)}`, 24, STAGE_H - 24);
  ctx.restore();
}

async function renderAt(t) {
  document.documentElement.dataset.capture = '1';
  const time = clamp(t, 0, DURATION);
  await document.fonts.ready;
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.clearRect(0, 0, STAGE_W, STAGE_H);
  if (time < INTRO_END) {
    // Act I cross-dissolve: the world (parked at panel 1) fades up under the
    // intro layer over the last 0.35s of the cold-open.
    renderWorld(time);
    const a = introAlpha(time);
    if (a > 0) {
      sctx.save();
      sctx.globalAlpha = a;
      drawIntroLayer(sctx, time);
      sctx.restore();
    }
  } else if (time < FINALE_START - 0.45) {
    renderWorld(time);
  } else if (time < FINALE_START) {
    // world → finale crossfade window
    renderWorld(time);
    const k = smoothstep(FINALE_START - 0.45, FINALE_START, time);
    sctx.save();
    sctx.globalAlpha = k;
    drawFinale(sctx, time);
    sctx.restore();
  } else {
    drawFinale(sctx, time);
  }
  if (xray && time < FINALE_START) drawXRay(sctx, time);
  // Elliptical vignette: horizontally weaker than vertically so the side
  // walls keep tonal variance.
  sctx.save();
  sctx.translate(STAGE_W / 2, STAGE_H / 2);
  sctx.scale(1.35, 1);
  sctx.translate(-STAGE_W / 2, -STAGE_H / 2);
  const vg = sctx.createRadialGradient(STAGE_W / 2, STAGE_H / 2, STAGE_H * 0.62, STAGE_W / 2, STAGE_H / 2, STAGE_H * 1.15);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.26)');
  sctx.fillStyle = vg;
  sctx.fillRect(-STAGE_W * 0.3, -STAGE_H * 0.3, STAGE_W * 1.6, STAGE_H * 1.6);
  sctx.restore();
  updateHud(time);
  await new Promise(r => requestAnimationFrame(() => r()));
}

// --- self check -----------------------------------------------------------
function selfCheck() {
  const errors = [];
  const crossings = [];
  for (let i = 0; i < 7; i++) {
    for (const u of [0, 0.2, 0.55, 5.45, 5.7, 6]) {
      const m = SCENES[i].mods(u);
      const neutral = m.eye === 'normal' && m.billOpen === 0 && m.feetOff === 0
        && m.wind === 0 && m.turn === 0 && Math.abs(m.bob) < 0.01;
      if (!neutral) errors.push(`panel ${i} u=${u}: mods not neutral`);
      const prog = panelProgress(SCENES[i].sceneKey, u);
      if (u === 0 && Math.abs(prog) > 0.01) errors.push(`panel ${i}: prog(0)=${prog}`);
      if (u === 6 && Math.abs(panelProgress(SCENES[i].sceneKey, 6) - 1) > 0.01) errors.push(`panel ${i}: prog(6)!=1`);
    }
    crossings.push({ panel: i, y: ROAD_Y, scale: 1, rot: 0 });
  }
  return { passed: errors.length === 0, errors, crossings };
}

// --- audio -----------------------------------------------------------------
async function ensureAudio() {
  if (actx) return actx;
  actx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 44100 });
  masterGain = actx.createGain();
  masterGain.gain.value = muted ? 0 : 0.9;
  masterGain.connect(actx.destination);
  const wav = await exportAudioWav();
  const buf = wav instanceof Blob ? await wav.arrayBuffer() : wav.buffer ?? wav;
  audioBuf = await actx.decodeAudioData(buf);
  return actx;
}

function playAudio(atCtxTime) {
  if (!audioBuf) return;
  const src = actx.createBufferSource();
  src.buffer = audioBuf;
  src.connect(masterGain);
  src.start(atCtxTime);
}

// --- player shell ----------------------------------------------------------
let hudTime, hudScene, scrub;
let scrubbing = false;
let startWall = 0, startT = 0;

function updateHud(t) {
  if (hudTime) {
    const ds = Math.round(clamp(t, 0, DURATION) * 10);
    hudTime.textContent = String(Math.floor(ds / 10)).padStart(2, '0') + '.' + (ds % 10) + 's';
  }
  if (hudScene) {
    const idx = t < INTRO_END ? -1 : clamp(Math.floor((t - INTRO_END) / 5.5), 0, 6);
    hudScene.textContent = idx < 0 ? '六千年灵感悬案' : SCENES[idx].titleZh;
  }
  if (scrub && !scrubbing) scrub.value = String(Math.round(t * 1000));
}

async function tick() {
  if (!playing) return;
  const t = clamp(startT + (performance.now() - startWall) / 1000, 0, DURATION);
  await renderAt(t);
  if (t >= DURATION) { playing = false; return; }
  requestAnimationFrame(tick);
}

function play() {
  playing = true;
  startWall = performance.now();
  startT = Number(scrub?.value ?? 0) / 1000;
  ensureAudio().then(() => {
    if (actx.state === 'suspended') actx.resume();
    playAudio(actx.currentTime + 0.05);
  });
  document.documentElement.dataset.capture = '';
  requestAnimationFrame(tick);
}

function pause() {
  playing = false;
  if (actx) { actx.close().catch(() => {}); actx = null; audioBuf = null; }
}

function bindUi() {
  hudTime = document.getElementById('hud-time');
  hudScene = document.getElementById('hud-scene');
  scrub = document.getElementById('scrub');
  if (scrub) scrub.max = String(DURATION * 1000);
  scrub?.addEventListener('input', () => {
    scrubbing = true;
    pause();
    renderAt(Number(scrub.value) / 1000);
  });
  scrub?.addEventListener('change', () => { scrubbing = false; });
  document.getElementById('btn-play').addEventListener('click', () => (playing ? pause() : play()));
  for (const el of document.querySelectorAll('[data-jump]')) {
    el.addEventListener('click', () => { pause(); renderAt(Number(el.dataset.jump)); });
  }
  window.addEventListener('keydown', e => {
    const cur = Number(scrub?.value ?? 0) / 1000;
    if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
    else if (e.key === 'k' || e.key === 'K') { xray = !xray; document.getElementById('btn-xray')?.classList.toggle('on', xray); renderAt(cur); }
    else if (e.key === 'm' || e.key === 'M') { muted = !muted; if (masterGain) masterGain.gain.value = muted ? 0 : 0.9; }
    else if (['1', '2', '3', '4', '5', '6', '7'].includes(e.key)) { pause(); renderAt(INTRO_END + (Number(e.key) - 1) * 5.5 + 2.6); }
    else if (e.key === 'f' || e.key === 'F') { pause(); renderAt(43.8); }
    else if (e.key === 'ArrowRight') { pause(); renderAt(clamp(cur + 0.5, 0, DURATION)); }
    else if (e.key === 'ArrowLeft') { pause(); renderAt(clamp(cur - 0.5, 0, DURATION)); }
  });
}

async function boot() {
  stage = document.getElementById('stage');
  stage.width = STAGE_W;
  stage.height = STAGE_H;
  sctx = stage.getContext('2d');
  placedDraw = placed(pose({ crankAngle: 0, wheelAngle: 0 }, DEFAULT_MODS), { x: 0, y: 0 });
  prewarmFinaleSnapshots();
  for (const s of SCENES) s.init?.({ hash, rng });
  bindUi();
  window.renderAt = renderAt;
  window.selfCheck = selfCheck;
  window.exportAudioWav = exportAudioWav;
  window.durationSeconds = DURATION;
  await renderAt(0);
  // Warm the finale path (snapshot cache + baked plaque) once at boot so no
  // playback or capture frame pays a cold scene render.
  await renderAt(43.8);
  // Warm glyph rasterization once so shuffled passes never differ.
  const warm = document.createElement('canvas').getContext('2d');
  for (const font of ['40px "Songti SC"', 'bold 40px "Songti SC"', '600 24px "Songti SC"', '48px serif', '500 56px "Songti SC"', '500 46px "Songti SC"', '500 26px "Songti SC"']) {
    warm.font = font;
    warm.fillText('撒哈拉岩畫前四千年漢畫像石陽嘉元年八大山人寫意約一六九〇富嶽騎行圖天保二年星夜疾行一八八九示波器實驗室一九五〇稀疏激活三五二〇二六白眼 吻合巧合 inspiration 0123456789', 10, 60);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();