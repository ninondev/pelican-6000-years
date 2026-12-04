// Scene 00b · 东汉画像石拓片 (t = 0..6s). Han pictorial stone rubbing (拓片).
// A black-ink stone-rubbing ground; everything else is carved pale relief. The
// Zhang Heng 候風地動儀 sits at left; the pelican crosses a ridge at u=2.1,
// tripping a shockwave that pops the right dragon's jaw and drops a bronze ball
// along an arc into a toad's mouth. All relief is baked once (static detail).
import { clamp, lerp, smoothstep, TAU } from '../kit/math.js';
import { makeHanRubbing } from '../kit/substrates.js';
import { bake } from '../kit/bake.js';
import { stampInscribedText } from '../kit/stamps.js';
import { DEFAULT_MODS } from '../rig/pelican.js';
import { PANEL_SIZE, ROAD_Y } from '../beat/timeline.js';

const P = PANEL_SIZE;
const RELIEF = '#e7e0d0';       // pale carved-white line work
const BRONZE = '#b08d57';       // bronze accent (balls, dragon eyes)
const URN_X = 270;              // urn centreline
const RIDGE_X = 380;            // carved hump the pelican crosses

function init() {}

// Panel-local mods (u 0..6): jolt-hold when the ball drops. Neutral at u=0,6.
function mods(u) {
  const m = { ...DEFAULT_MODS };
  const wide = smoothstep(2.35, 2.55, u) * (1 - smoothstep(3.15, 3.4, u));
  m.eye = wide > 0.5 ? 'wide' : 'normal';
  // tiny tremor pulse while the quake rings, gone by u=3.4
  const trem = Math.sin(u * 34) * (1 - smoothstep(2.4, 3.3, u)) * (smoothstep(2.1, 2.25, u));
  m.wind = 0.18 * trem * (u > 2.1 && u < 3.4 ? 1 : 0);
  m.bob = 0.5 * Math.sin(u * 22) * (u > 2.1 && u < 3.4 ? 1 : 0) * (1 - smoothstep(2.9, 3.4, u));
  return m;
}

// ---- baked static relief (drawn once, composited each frame) ----

// A single carved dragon head in profile facing +x, mouth closed, jawline at
// the origin. Holds a bronze ball (drawn live so it can drop). Local +x is
// "forward"; horns/scales trail back.
function dragonPath(ctx, openAmt) {
  // skull + snout
  ctx.beginPath();
  ctx.moveTo(0, 0);                       // mouth corner (jaw hinge)
  ctx.quadraticCurveTo(18, -3, 34, -6);   // upper snout ridge
  ctx.quadraticCurveTo(44, -8, 46, -16);  // up to brow
  ctx.quadraticCurveTo(40, -26, 24, -28); // domed crown
  ctx.quadraticCurveTo(6, -30, -8, -22);  // back of skull
  ctx.quadraticCurveTo(-16, -14, -12, -4);// nape
  ctx.quadraticCurveTo(-6, 0, 0, 0);
  ctx.stroke();
  // horn (鹿角) sweeping back
  ctx.beginPath();
  ctx.moveTo(2, -28); ctx.quadraticCurveTo(-6, -44, -22, -48);
  ctx.moveTo(-6, -40); ctx.lineTo(-18, -40);
  ctx.stroke();
  // eye
  ctx.beginPath(); ctx.arc(24, -18, 3.2, 0, TAU); ctx.stroke();
  // open jaw: lower mandible swings down by openAmt
  const jawY = 10 + openAmt * 20;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(18, 2, 40, jawY * 0.4);
  ctx.quadraticCurveTo(30, jawY, 10, jawY * 0.7);
  ctx.quadraticCurveTo(-2, 4, 0, 0);
  ctx.stroke();
  // cheek scale hatch
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    ctx.moveTo(4 + i * 6, -20); ctx.lineTo(8 + i * 6, -8);
  }
  ctx.stroke();
}

function drawUrns(ctx) {
  // bronze urn body: a broad decorated vessel on a flared stand.
  const cx = URN_X, top = 470, bellyY = 590, baseY = 760;
  const halfTop = 96, halfBelly = 120;
  // silhouette (two side curves + rim + foot)
  ctx.beginPath();
  ctx.moveTo(cx - halfTop, top);
  ctx.bezierCurveTo(cx - halfBelly - 8, top + 70, cx - halfBelly, bellyY, cx - halfTop + 6, baseY - 40);
  ctx.moveTo(cx + halfTop, top);
  ctx.bezierCurveTo(cx + halfBelly + 8, top + 70, cx + halfBelly, bellyY, cx + halfTop - 6, baseY - 40);
  ctx.stroke();
  // lid: shallow dome + finial
  ctx.beginPath();
  ctx.moveTo(cx - halfTop - 6, top);
  ctx.quadraticCurveTo(cx, top - 44, cx + halfTop + 6, top);
  ctx.moveTo(cx, top - 30); ctx.lineTo(cx, top - 52);
  ctx.arc(cx, top - 58, 7, 0, TAU);
  ctx.stroke();
  // rim band (where dragon heads mount) + lower band
  ctx.beginPath();
  ctx.moveTo(cx - halfTop - 4, top + 6); ctx.lineTo(cx + halfTop + 4, top + 6);
  ctx.moveTo(cx - halfTop - 2, top + 30); ctx.lineTo(cx + halfTop + 2, top + 30);
  ctx.moveTo(cx - halfBelly, bellyY - 60); ctx.lineTo(cx + halfBelly, bellyY - 60);
  ctx.moveTo(cx - halfBelly, bellyY - 34); ctx.lineTo(cx + halfBelly, bellyY - 34);
  ctx.stroke();
  // central 辟邪 beast panel: a stylised relief creature between the bands
  ctx.beginPath();
  ctx.moveTo(cx - 46, bellyY + 6);
  ctx.quadraticCurveTo(cx - 30, bellyY - 34, cx, bellyY - 30);
  ctx.quadraticCurveTo(cx + 34, bellyY - 26, cx + 40, bellyY + 4);
  ctx.quadraticCurveTo(cx + 20, bellyY + 20, cx - 20, bellyY + 18);
  ctx.closePath(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 6, bellyY - 26); ctx.lineTo(cx - 14, bellyY - 44); // horn
  ctx.moveTo(cx + 10, bellyY - 8); ctx.arc(cx + 10, bellyY - 8, 3, 0, TAU); // eye
  ctx.stroke();
  // flared pedestal foot with cloud-scroll (流雲) relief
  ctx.beginPath();
  ctx.moveTo(cx - halfTop + 6, baseY - 40);
  ctx.lineTo(cx - halfTop - 22, baseY);
  ctx.moveTo(cx + halfTop - 6, baseY - 40);
  ctx.lineTo(cx + halfTop + 22, baseY);
  ctx.moveTo(cx - halfTop - 22, baseY); ctx.lineTo(cx + halfTop + 22, baseY);
  ctx.stroke();
  for (let i = -2; i <= 2; i++) {
    const sx = cx + i * 30;
    ctx.beginPath();
    ctx.moveTo(sx - 12, baseY - 24);
    ctx.quadraticCurveTo(sx, baseY - 34, sx + 12, baseY - 20);
    ctx.quadraticCurveTo(sx + 4, baseY - 12, sx - 6, baseY - 18);
    ctx.stroke();
  }
  // meander hatch on the belly for carved texture
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const bx = cx - halfBelly + 14 + i * 22;
    ctx.moveTo(bx, bellyY - 54); ctx.lineTo(bx, bellyY - 40); ctx.lineTo(bx + 12, bellyY - 40);
  }
  ctx.stroke();
}

// Dragon head mounting positions on the urn's upper band. `face` = +1 right.
const DRAGONS = [
  { x: URN_X + 116, y: 508, face: 1, active: true },   // right-facing (pops)
  { x: URN_X - 116, y: 508, face: -1 },
  { x: URN_X + 70, y: 496, face: 1 },
  { x: URN_X - 70, y: 496, face: -1 },
  { x: URN_X + 4, y: 490, face: 1 },                    // centre-forward
];

// Toads crouched on the ground, each facing up toward the urn, mouth up.
const TOADS = [
  { x: URN_X + 116, y: ROAD_Y, face: 1, catch: true }, // directly under right dragon
  { x: URN_X - 116, y: ROAD_Y, face: -1 },
  { x: URN_X + 8, y: ROAD_Y + 6, face: 1 },
];

// A Han-robed scholar standing in profile, carved relief outline.
function scholar(ctx, x, feet, scale, face, armRaise) {
  ctx.save();
  ctx.translate(x, feet);
  ctx.scale(scale * face, scale);
  // long robe silhouette
  ctx.beginPath();
  ctx.moveTo(-14, -150);                       // shoulder
  ctx.quadraticCurveTo(-30, -120, -26, -40);   // left drape
  ctx.quadraticCurveTo(-30, -6, -22, 0);
  ctx.lineTo(20, 0);
  ctx.quadraticCurveTo(30, -8, 26, -46);       // right drape
  ctx.quadraticCurveTo(28, -118, 12, -150);
  ctx.stroke();
  // sleeve
  ctx.beginPath();
  ctx.moveTo(10, -138);
  ctx.quadraticCurveTo(40, -120 + armRaise * 12, 52, -96 + armRaise * 20);
  ctx.quadraticCurveTo(40, -84, 20, -96);
  ctx.stroke();
  // head + topknot 髻
  ctx.beginPath();
  ctx.arc(2, -168, 15, 0, TAU);
  ctx.moveTo(-6, -180); ctx.quadraticCurveTo(2, -198, 12, -182); // topknot
  ctx.moveTo(-4, -170); ctx.lineTo(10, -170);                    // face line
  ctx.stroke();
  // robe fold hatching
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.moveTo(-18 + i * 12, -30); ctx.quadraticCurveTo(-14 + i * 12, -80, -8 + i * 10, -130);
  }
  ctx.stroke();
  ctx.restore();
}

// Carved stone ridge / hump straddling the road line.
function drawRidge(ctx) {
  ctx.beginPath();
  ctx.moveTo(RIDGE_X - 78, ROAD_Y + 2);
  ctx.quadraticCurveTo(RIDGE_X - 30, ROAD_Y - 44, RIDGE_X, ROAD_Y - 40);
  ctx.quadraticCurveTo(RIDGE_X + 34, ROAD_Y - 46, RIDGE_X + 80, ROAD_Y + 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(RIDGE_X - 34, ROAD_Y - 20); ctx.lineTo(RIDGE_X - 20, ROAD_Y - 6);
  ctx.moveTo(RIDGE_X + 6, ROAD_Y - 30); ctx.lineTo(RIDGE_X + 22, ROAD_Y - 8);
  ctx.stroke();
}

// Baked layer: the whole static carved-relief scene (ground, urn, dragons'
// closed heads, toads, scholars, ridge). Reproduced identically every frame.
function bakeRelief(P) {
  return bake('han-relief', P, P, (ctx, W, H) => {
    ctx.save();
    ctx.strokeStyle = RELIEF;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.9;
    // faint pale road line grounding the composition at y=800
    ctx.globalAlpha = 0.34;
    ctx.beginPath(); ctx.moveTo(0, ROAD_Y + 3); ctx.lineTo(W, ROAD_Y); ctx.stroke();
    ctx.globalAlpha = 0.9;
    drawUrns(ctx);
    // Dragons and toads are drawn LIVE, never baked: the catching pair must be
    // re-drawn with jaws open, and a baked closed head underneath would show
    // through the gap. Their held bronze balls are baked with them (static).
    for (const d of DRAGONS) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.scale(d.face, 1);
      dragonPath(ctx, 0);
      ctx.restore();
      drawBall(ctx, d.x + d.face * 44, d.y + 8, 7, 0);
    }
    for (const t of TOADS) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.face, 1);
      drawToad(ctx, 0);
      ctx.restore();
    }
    drawRidge(ctx);
    // two scholars watching from behind-left of the urn
    scholar(ctx, 96, ROAD_Y + 2, 1.02, 1, 0);
    scholar(ctx, 150, ROAD_Y + 2, 0.94, 1, 0.15);
    ctx.restore();
  });
}

// A crouched toad facing +x, looking up. openAmt (0..1) opens its upturned mouth.
function drawToad(ctx, openAmt) {
  ctx.beginPath();
  ctx.moveTo(-26, 0);                                   // rump on ground
  ctx.quadraticCurveTo(-30, -30, -6, -40);              // back
  ctx.quadraticCurveTo(20, -46, 30, -22);               // toward head
  ctx.quadraticCurveTo(34, -8, 24, 0);                  // front foot
  ctx.closePath();
  ctx.stroke();
  // upturned open mouth
  const my = -22;
  ctx.beginPath();
  ctx.moveTo(30, my);
  ctx.quadraticCurveTo(40, my - 6 - openAmt * 10, 46, my + 2);
  ctx.quadraticCurveTo(40, my + 6 + openAmt * 14, 30, my + 6);
  ctx.stroke();
  // bulbous eye
  ctx.beginPath();
  ctx.arc(22, my - 12, 4, 0, TAU);
  ctx.stroke();
  // warty back hatch
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.moveTo(-18 + i * 10, -30 + (i % 2) * 6);
    ctx.arc(-15 + i * 10, -28 + (i % 2) * 6, 2, 0, TAU);
  }
  ctx.stroke();
}

// A gleaming bronze ball: warm body, lit ridge, specular glint.
function drawBall(ctx, x, y, r, glow) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#f2e3c2');
  g.addColorStop(0.45, BRONZE);
  g.addColorStop(1, '#5c4526');
  ctx.save();
  // in-flight aura: a BRIGHT warm glow (the rubbing ground is near-black, so a
  // dark backing would vanish) plus a crisp pale ring to fix the silhouette
  if (glow > 0.15) {
    const aura = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 4.2);
    aura.addColorStop(0, `rgba(242,227,194,${0.5 * glow})`);
    aura.addColorStop(0.5, `rgba(216,180,112,${0.28 * glow})`);
    aura.addColorStop(1, 'rgba(216,180,112,0)');
    ctx.fillStyle = aura;
    ctx.fillRect(x - r * 4.2, y - r * 4.2, r * 8.4, r * 8.4);
    ctx.globalAlpha = Math.min(0.9, glow);
    ctx.strokeStyle = 'rgba(242,227,194,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (glow > 0) {
    const halo = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 3);
    halo.addColorStop(0, `rgba(176,141,87,${0.4 * glow})`);
    halo.addColorStop(1, 'rgba(176,141,87,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  }
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(242,227,194,0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,248,230,0.95)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.34, r * 0.3, r * 0.18, -0.5, 0, TAU); ctx.fill();
  ctx.restore();
}

// Concentric pale shockwave rings rippling outward through the floor.
function drawShockwave(ctx, u) {
  if (u < 2.1 || u > 3.6) return;
  const grow = (u - 2.1) / 1.5;                 // 0..1 across the window
  ctx.save();
  ctx.strokeStyle = RELIEF;
  for (let k = 0; k < 3; k++) {
    const phase = grow * 1.4 - k * 0.34;
    if (phase <= 0 || phase >= 1) continue;
    const rx = 30 + phase * 340;
    const a = (1 - phase) * 0.5;
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.lineWidth = 2.4 - phase * 1.4;
    ctx.beginPath();
    ctx.ellipse(RIDGE_X, ROAD_Y - 4, rx, rx * 0.28, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

// Parabolic arc for the dropping ball. Origin = right dragon mouth, land = the
// catching toad's mouth. Returns {x,y} at arc-param p (0..1), plus the mouth
// anchors for drawing the open jaw.
const MOUTH = { x: URN_X + 116 + 46, y: 508 + 22 };      // right dragon, open
const CATCH = { x: URN_X + 116 + 40, y: ROAD_Y - 22 };    // toad mouth (catch)
function ballAt(p) {
  // High lob: the ball leaps up-and-right well ABOVE the rider's head line
  // (rider crown sits near y≈640 at the hold) so the drop reads over the
  // bicycle instead of merging into it, then falls into the toad.
  const x = lerp(MOUTH.x, CATCH.x, p) + Math.sin(p * Math.PI) * 26;
  const y = lerp(MOUTH.y, CATCH.y, p) - Math.sin(p * Math.PI) * 150;
  return [x, y];
}

function render(ctx, u, info) {
  ctx.drawImage(makeHanRubbing(P, P, 1302), 0, 0);
  ctx.drawImage(bakeRelief(P), 0, 0);

  const jawOpen = smoothstep(2.4, 2.7, u) * (1 - smoothstep(3.3, 3.7, u));

  // The catching pair is drawn every frame (excluded from the bake) so their
  // jaws can pop open and close again.
  ctx.save();
  ctx.strokeStyle = RELIEF;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.95;
  ctx.translate(DRAGONS[0].x, DRAGONS[0].y);
  ctx.scale(DRAGONS[0].face, 1);
  dragonPath(ctx, jawOpen);
  ctx.restore();

  // The catching toad's mouth opens to receive the ball.
  const toadCatch = smoothstep(2.5, 2.9, u) * (1 - smoothstep(3.5, 4.2, u));
  ctx.save();
  ctx.strokeStyle = RELIEF;
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.95;
  const t = TOADS[0];
  ctx.translate(t.x, t.y);
  ctx.scale(t.face, 1);
  drawToad(ctx, toadCatch);
  ctx.restore();

  drawShockwave(ctx, u);

  // The right dragon holds its ball until the jaw pops, then it drops.
  // Oversized (r=10 vs the baked 7) so the gag ball survives at video scale.
  const drop = clamp((u - 2.4) / 0.8, 0, 1);      // 0..1 over u=2.4..3.2
  if (u < 2.4) {
    drawBall(ctx, MOUTH.x, MOUTH.y, 10, 0.05);
  } else if (u < 3.2) {
    // flight trail: three fading ghosts along the recent arc
    for (let k = 1; k <= 3; k++) {
      const tp = drop - k * 0.14;
      if (tp <= 0) continue;
      const [tx, ty] = ballAt(tp);
      ctx.save();
      ctx.globalAlpha = 0.28 - k * 0.07;
      ctx.fillStyle = BRONZE;
      ctx.beginPath(); ctx.arc(tx, ty, 13 - k * 2, 0, TAU); ctx.fill();
      ctx.restore();
    }
    const [bx, by] = ballAt(drop);
    drawBall(ctx, bx, by, 13, 0.6 + 0.4 * Math.sin(drop * Math.PI));
  } else {
    // settled: ball resting in the toad's mouth, glow fading out
    const settle = 1 - smoothstep(3.2, 4.0, u);
    drawBall(ctx, CATCH.x, CATCH.y + 2, 9, 0.3 * settle);
  }

  // Carved seal-script cartouche, right side, LIGHT ink on the dark ground.
  stampInscribedText(ctx, {
    text: '漢畫像石 · 陽嘉元年', x: P - 74, y: 150, size: 40, seed: 1302,
    vertical: true, color: RELIEF, alpha: 0.9, gap: 0.3, composite: 'source-over',
  });
}

export default {
  id: 'han',
  titleZh: '东汉画像石拓片',
  eraZh: '陽嘉元年',
  eraLabel: '132年',
  sceneKey: 'han',
  riderStyle: {
    fillBody: true,
    ink: '#20201c',
    wash: 'rgba(231,224,208,0.95)',
    washSoft: 'rgba(214,206,186,0.9)',
    bill: '#c9b48a', billDark: '#8a7550', pouch: '#d8cba8',
    dark: '#20201c',
    rim: 'rgba(231,224,208,0.6)',
    lineW: 2.4, rigWeight: 1.1,
  },
  mods, init, render,
};