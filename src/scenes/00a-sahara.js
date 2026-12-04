// Scene 00a · 撒哈拉岩画（轮子的诞生） (u = 0..6s). Petroglyph ochre on torch-lit sandstone.
// Butterfly gag: two ochre tribespeople strain a heavy SQUARE stone block (u<1.9),
// freeze mid-strain as the pelican glides past (1.9..3.3), then chisel its corners
// into the first ROUND wheel under a revelation of ochre sparks (u>3.3).
import { clamp, lerp, smoothstep, rng, fbm, noise2, TAU } from '../kit/math.js';
import { bake, mkCanvas } from '../kit/bake.js';
import { makeSandstone } from '../kit/substrates.js';
import { xieyiStroke, inkWashBlob } from '../kit/brushes.js';
import { stampInscribedText } from '../kit/stamps.js';
import { drawHandprint } from './sahara-handprint.js';
import { DEFAULT_MODS } from '../rig/pelican.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';

const P = PANEL_SIZE;
const CHAR = '#241c12';          // charcoal dry-brush contour
const OCHRE = '#7a2816';         // earth red-ochre pigment
const OCHRE_HI = '#b5743c';      // lit ochre edge
const GROUND_Y = 800;            // rider's road band

function init() {}

// mods(u): subtle wind pulse as the pelican passes, eye 'wide' around u=2.5.
// Fully neutral at u=0 and u=6 (seam contract).
function mods(u) {
  const m = { ...DEFAULT_MODS };
  const pass = smoothstep(1.9, 2.5, u) * (1 - smoothstep(3.0, 3.4, u));
  m.wind = pass * (0.5 + 0.5 * Math.sin(u * 6.0)) * 0.55;
  m.eye = u > 2.15 && u < 3.25 ? 'wide' : 'normal';
  m.billOpen = 0.26 * smoothstep(2.2, 2.6, u) * (1 - smoothstep(3.0, 3.3, u));
  m.turn = 0.32 * smoothstep(2.0, 2.4, u) * (1 - smoothstep(3.1, 3.5, u));
  return m;
}

// Sun-cracked earth road band at y≈800, baked once: a dry charcoal ground line
// with branching desiccation fissures and pale cracked-earth polygons.
function bakeGround() {
  return bake('sahara-ground', P, P, (ctx) => {
    // A loaded charcoal band hugging the ground line, eroded to flying-white.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(38,26,14,0.7)';
    for (let b = 0; b < 26; b++) {
      const y = GROUND_Y + (b / 25 - 0.5) * 46;
      const dry = fbm(b * 3.1, 2, 91, 3);
      if (dry < 0.34) continue;
      ctx.lineWidth = 0.8 + (1 - dry) * 2.4;
      ctx.globalAlpha = 0.25 + dry * 0.5;
      ctx.beginPath();
      for (let x = -40; x <= P + 40; x += 34) {
        const yy = y + (noise2(x * 0.01, b * 2.1, 91) - 0.5) * 8;
        x <= -40 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // Branching sun-cracks fanning down from the ground line into the earth.
    const r = rng(1301);
    ctx.globalAlpha = 0.6;
    for (let c = 0; c < 34; c++) {
      let x = r() * P, y = GROUND_Y + (r() - 0.5) * 30;
      const down = r() < 0.5 ? 1 : -1;
      ctx.strokeStyle = 'rgba(30,20,10,0.6)';
      ctx.lineWidth = 1.4 + r() * 1.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const steps = 3 + ((r() * 4) | 0);
      for (let s = 0; s < steps; s++) {
        x += (r() - 0.5) * 44;
        y += down * (16 + r() * 34);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      // lit upper lip so the crack reads as depth
      ctx.strokeStyle = 'rgba(210,166,110,0.22)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    // Pale cracked-earth cell rims scattered just under the ground line.
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = 'rgba(228,190,132,0.5)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 22; i++) {
      const cx = r() * P, cy = GROUND_Y + 14 + r() * 60;
      const rad = 20 + r() * 44, sides = 5 + ((r() * 3) | 0);
      ctx.beginPath();
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * TAU;
        const rr = rad * (0.7 + fbm(k, i, 137, 2) * 0.6);
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.5;
        k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  });
}

// A charred charcoal contour stroke helper (dry xieyi line for figures).
function contour(ctx, pts, width = 6, seed = 5, alpha = 0.9) {
  xieyiStroke(ctx, pts, { width, seed, alpha, color: CHAR, dryFrom: 0.42, bristles: 10, tremor: 1.4 });
}

// Petroglyph body mass: an ochre pigment blot (multiply over the rock).
function pigBlob(ctx, poly, seed = 7, alpha = 0.55) {
  inkWashBlob(ctx, poly, { color: OCHRE, seed, passes: 3, alpha, pool: 0.42 });
}

// Round spoked wheel motif, painted faintly into the rock (the wheel to come).
function wheelMotif(ctx, x, y, rad, alpha, seed = 9) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = OCHRE;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.6;
  const spokes = 8;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    ctx.stroke();
  }
  ctx.globalAlpha = alpha * 0.8;
  ctx.fillStyle = OCHRE;
  ctx.beginPath(); ctx.arc(x, y, rad * 0.14, 0, TAU); ctx.fill();
  ctx.restore();
}

// The square→round block being worked. corners rounded off as round01 goes 0→1.
function drawBlock(outer, x, y, half, round01) {
  outer.save();
  outer.translate(x, y);
  // The block is drawn on its own layer so the late morph can erase the square
  // ghost with destination-out without punching through the rock substrate.
  const L = mkCanvas(half * 2 + 24, half * 2 + 24);
  const lc = L.getContext('2d');
  lc.translate(half + 12, half + 12);
  // rounded-rect via corner radius that grows toward a full circle at round01=1
  const maxR = half;                     // full rounding = circle
  const rr = round01 * maxR;
  lc.beginPath();
  lc.moveTo(-half + rr, -half);
  lc.lineTo(half - rr, -half);
  lc.quadraticCurveTo(half, -half, half, -half + rr);
  lc.lineTo(half, half - rr);
  lc.quadraticCurveTo(half, half, half - rr, half);
  lc.lineTo(-half + rr, half);
  lc.quadraticCurveTo(-half, half, -half, half - rr);
  lc.lineTo(-half, -half + rr);
  lc.quadraticCurveTo(-half, -half, -half + rr, -half);
  lc.closePath();
  // heavy ochre-pigmented stone with charcoal contour
  pigBlob(lc, [[-half, -half], [half, -half], [half, half], [-half, half]], 21, 0.5);
  lc.globalAlpha = 0.5;
  lc.fillStyle = OCHRE_HI;
  lc.fill();
  lc.globalAlpha = 1;
  lc.strokeStyle = CHAR;
  lc.lineWidth = 3.4;
  lc.stroke();
  // chisel facets / striations across the face (faded away as the wheel forms)
  lc.globalAlpha = 0.4 * (1 - round01);
  lc.strokeStyle = 'rgba(36,28,18,0.7)';
  lc.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    lc.beginPath();
    lc.moveTo(-half * 0.7, i * half * 0.32);
    lc.lineTo(half * 0.7, i * half * 0.32 + 3);
    lc.stroke();
  }
  // once the corners round past half, the square ghost is painted OUT and a
  // fresh spoked disc takes its place: the gag reads as wheel, not crate.
  if (round01 > 0.5) {
    const wa = (round01 - 0.5) * 2;          // 0..1 wheel-ness
    lc.globalCompositeOperation = 'destination-out';
    lc.beginPath(); lc.arc(0, 0, half * 1.45, 0, TAU); lc.fill();
    lc.globalCompositeOperation = 'source-over';
    lc.globalAlpha = wa;
    lc.beginPath(); lc.arc(0, 0, half, 0, TAU);
    lc.fillStyle = 'rgba(176,116,64,0.95)';
    lc.fill();
    lc.strokeStyle = CHAR;
    lc.lineWidth = 3.2;
    lc.stroke();
    lc.globalAlpha = wa * 0.72;
    lc.strokeStyle = CHAR;
    lc.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.26;
      lc.beginPath();
      lc.moveTo(Math.cos(a) * half * 0.16, Math.sin(a) * half * 0.16);
      lc.lineTo(Math.cos(a) * half * 0.86, Math.sin(a) * half * 0.86);
      lc.stroke();
    }
    lc.beginPath();
    lc.arc(0, 0, half * 0.18, 0, TAU);
    lc.fillStyle = CHAR;
    lc.fill();
    // pale rim highlight: the rolling edge catching torchlight
    lc.globalAlpha = wa * 0.5;
    lc.strokeStyle = OCHRE_HI;
    lc.lineWidth = 2;
    lc.beginPath();
    lc.arc(0, 0, half * 0.94, -2.2, 0.4);
    lc.stroke();
  }
  outer.globalAlpha = Math.min(1, 0.55 + round01 * 0.45);
  outer.drawImage(L, -half - 12, -half - 12);
  outer.globalAlpha = 1;
  outer.restore();
}

// A petroglyph tribesperson: stick-and-blob figure, dry charcoal limbs, ochre body.
// pose drives lean, head-turn and the arms reaching to the block.
function drawTribesman(ctx, ox, oy, faceDir, lean, headTurn, chisel, seed) {
  ctx.save();
  ctx.translate(ox, oy);
  const bob = 0;
  const hipY = -96 + bob;
  const shY = -168 + bob;            // shoulder
  const headY = -206 + bob;
  const leanX = lean * 26 * faceDir; // torso leans into the push
  // ---- legs: braced, wide stance ----
  contour(ctx, [[-18 * faceDir, GROUND_Y - oy - 2], [-26 * faceDir, hipY + 42], [-30 * faceDir, hipY]], 6, seed + 1, 0.85);
  contour(ctx, [[20 * faceDir, GROUND_Y - oy - 2], [22 * faceDir, hipY + 40], [16 * faceDir, hipY]], 6, seed + 2, 0.85);
  // ---- torso: leaning ochre mass ----
  const shX = leanX;
  pigBlob(ctx, [
    [-14 + leanX * 0.3, hipY], [14 + leanX * 0.3, hipY],
    [16 + shX, shY], [-10 + shX, shY],
  ], seed + 3, 0.5);
  contour(ctx, [[0, hipY], [shX * 0.5, (shY + hipY) * 0.5], [shX, shY]], 7, seed + 4, 0.9);
  // ---- arms reaching toward the block (faceDir side) ----
  const handX = (28 + chisel * 6) * faceDir;
  const handY = shY + 30 + chisel * 10;
  contour(ctx, [[shX, shY + 6], [shX + handX * 0.5, shY + 16], [handX, handY]], 5.4, seed + 5, 0.88);
  contour(ctx, [[shX, shY + 12], [shX + handX * 0.4, shY + 30], [handX - 4 * faceDir, handY + 14]], 5, seed + 6, 0.82);
  // ---- head, turned toward the block / passing wheel ----
  const hx = shX + headTurn * 12 * faceDir;
  ctx.save();
  ctx.translate(hx, headY);
  pigBlob(ctx, [[-15, -16], [15, -16], [17, 12], [-13, 14]], seed + 7, 0.5);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = CHAR;
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.stroke();
  // eye + open mouth showing amazement (bigger when chisel/watching)
  const eyeX = 6 * faceDir;
  ctx.fillStyle = CHAR;
  ctx.beginPath(); ctx.arc(eyeX, -3, 2.4 + headTurn * 0.6, 0, TAU); ctx.fill();
  const mouth = 2 + headTurn * 4 + chisel * 2;
  ctx.beginPath();
  ctx.ellipse(eyeX, 7, 2.2, mouth, 0, 0, TAU);
  ctx.fillStyle = CHAR;
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

// Ochre revelation spark rays radiating above the workers' heads.
function sparkRays(ctx, cx, cy, amount, seed = 51) {
  if (amount <= 0.001) return;
  ctx.save();
  ctx.translate(cx, cy);
  const r = rng(seed);
  const n = 13;
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < n; i++) {
    const a = -Math.PI + (i / (n - 1)) * Math.PI; // upper hemisphere fan
    const len = (34 + r() * 40) * amount;
    ctx.globalAlpha = 0.35 + amount * 0.5;
    ctx.strokeStyle = i % 2 ? OCHRE : OCHRE_HI;
    ctx.lineWidth = 2 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
    ctx.lineTo(Math.cos(a) * (12 + len), Math.sin(a) * (12 + len));
    ctx.stroke();
  }
  // bright spark dots at the tips
  ctx.fillStyle = OCHRE_HI;
  for (let i = 0; i < n; i++) {
    if (r() < 0.5) continue;
    const a = -Math.PI + (i / (n - 1)) * Math.PI;
    const len = (34 + r() * 40) * amount;
    ctx.globalAlpha = 0.6 * amount;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (12 + len), Math.sin(a) * (12 + len), 1.6 + r() * 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// Warm firelight vignette: soft warm glow low-centre, darkened corners.
function firelightVignette(ctx) {
  ctx.save();
  // warm torch glow rising from the ground line
  const glow = ctx.createRadialGradient(P * 0.5, GROUND_Y + 40, 40, P * 0.5, GROUND_Y + 20, P * 0.72);
  glow.addColorStop(0, 'rgba(255,186,104,0.30)');
  glow.addColorStop(0.45, 'rgba(220,128,60,0.14)');
  glow.addColorStop(1, 'rgba(120,60,26,0)');
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, P, P);
  // corner darkening: torch-lit rock at dusk
  ctx.globalCompositeOperation = 'multiply';
  const vig = ctx.createRadialGradient(P * 0.5, P * 0.52, P * 0.34, P * 0.5, P * 0.5, P * 0.78);
  vig.addColorStop(0, 'rgba(255,255,255,1)');
  vig.addColorStop(0.7, 'rgba(120,96,74,0.62)');
  vig.addColorStop(1, 'rgba(40,24,14,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, P, P);
  ctx.restore();
}

function render(ctx, u, info) {
  // Substrate + baked firelight-ready rock face.
  ctx.drawImage(makeSandstone(P, P, 1201), 0, 0);
  // Sun-cracked ground band (baked once).
  ctx.drawImage(bakeGround(), 0, 0);

  // --- Butterfly gag driven by panel-local u (0..6) ---
  // Stage layout: two workers on the left, the block between them at road level.
  const cx = 360;                       // block centre x
  const blockY = GROUND_Y - 62;         // block rides just above the ground line
  const half = 60;                      // half-size of the square block
  const straining = 1 - smoothstep(1.7, 2.0, u);   // active push weight
  const watching = smoothstep(1.9, 2.3, u) * (1 - smoothstep(3.3, 3.7, u));
  const chiseling = smoothstep(3.3, 3.9, u);
  const round01 = smoothstep(3.4, 5.0, u);          // corners round off into a wheel
  const reveal = smoothstep(3.6, 4.4, u) * (1 - smoothstep(5.0, 5.8, u));
  const strainPulse = straining * (0.5 + 0.5 * Math.sin(u * 7.0));

  // Faint painted wheel motif appears in the rock as they watch the passing wheel.
  const motifAlpha = 0.16 * watching + 0.14 * smoothstep(4.2, 5.2, u);
  if (motifAlpha > 0.005) wheelMotif(ctx, cx + 168, blockY - 4, 46, motifAlpha, 9);

  // The heavy block: square early, corners rounding into a wheel.
  drawBlock(ctx, cx, blockY, half, round01);
  // Chisel marks bite the corners as round01 climbs.
  if (chiseling > 0.01 && round01 < 0.99) {
    sparkRays(ctx, cx - 66, blockY - 58, chiseling * 0.5, 77);
    sparkRays(ctx, cx + 66, blockY - 58, chiseling * 0.5, 78);
  }

  // Two tribespeople flanking the block. Lean into the push while straining;
  // freeze mid-strain and turn heads toward the passing wheel while watching;
  // settle to a chisel stance with a revelation burst while shaping the wheel.
  const leanAmt = straining * (0.7 + 0.3 * strainPulse) + watching * 0.15;
  const headTurn = 0.5 * watching + 0.35 * chiseling;
  const chiselAmt = chiseling * (0.5 + 0.5 * Math.sin(u * 9.0));
  drawTribesman(ctx, cx - 118, GROUND_Y, 1, leanAmt, headTurn, chiselAmt, 200);
  drawTribesman(ctx, cx + 120, GROUND_Y, -1, leanAmt * 0.9, headTurn, chiselAmt * 0.85, 230);

  // Revelation spark burst above their heads at the moment of invention.
  // Staged wider (radius up to ~150) and brighter so the invention beat is
  // unmistakable even in a single captured frame.
  if (reveal > 0.001) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, reveal * 1.15);
    sparkRays(ctx, cx, blockY - 150, reveal * 1.4, 51);
    // companion burst low over the wheel itself at the rounding moment
    sparkRays(ctx, cx + 168, blockY - 4, reveal * 0.8, 63);
    ctx.restore();
  }

  // Warm torch-lit rock at dusk over the whole scene.
  firelightVignette(ctx);

  // Inscribed petroglyph title, vertical, right margin, ochre pigment.
  stampInscribedText(ctx, {
    text: '撒哈拉岩畫', x: P - 78, y: 150, size: 46, seed: 401,
    vertical: true, color: OCHRE, alpha: 0.86, gap: 0.3, composite: 'multiply',
  });
  stampInscribedText(ctx, {
    text: '前四千年', x: P - 142, y: 176, size: 27, seed: 402,
    vertical: true, color: CHAR, alpha: 0.72, gap: 0.32, composite: 'multiply',
  });
  drawHandprint(ctx, P - 92, 560, 62, 0.6);
}


export default {
  id: 'sahara',
  titleZh: '撒哈拉岩画',
  eraZh: '前四千年',
  eraLabel: '前4000年',
  sceneKey: 'sahara',
  riderStyle: {
    fillBody: true,
    ink: '#3a2416',
    wash: 'rgba(239,233,218,0.92)',
    washSoft: 'rgba(226,214,192,0.85)',
    bill: '#b5743c',
    billDark: '#7a2816',
    pouch: '#c98a4e',
    dark: '#241c12',
    brush: 'rgba(122,40,22,0.5)',
    lineW: 2.6,
    rigWeight: 1.15,
  },
  mods, init, render,
};