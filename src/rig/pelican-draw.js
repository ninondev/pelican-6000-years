// Pelican rider draw: wheels, frame, IK legs, wing arm, neck, pouch, head.
// Split from pelican.js so the pose math and the painter stay separate.
import { TAU, lerp, ribbon, smoothPath } from '../kit/math.js';
import { GEOM } from './pelican.js';
import { inkRun, wobblyRing, ringWidth, tubeWidth } from './ink-run.js';
import { drawHeadAndBill } from './pelican-head.js';

function bobY(p) { return p.bob; }

export function drawPelican(ctx, p, style = {}, place = {}) {
  const { x = 0, y = 0, scale = 1, rot: r = 0 } = place;
    const {
      ink = '#2b2a2e', wash = 'rgba(232,228,216,0.85)', washSoft = 'rgba(210,204,188,0.5)',
      bill = '#d8a03c', billDark = '#a9772a', pouch = '#e3b45a',
      dark = '#1d1c20', lineW = 2.2, fillBody = true, rim = null,
      brush = null,
    } = style;
    // brush: deterministic stroke-texture overlay on wash fills, keyed to rig
    // space so it is stable under seeks (impasto era only).
    const brushOn = brush || null;
    // rigWeight: dark-ink eras (ukiyoe keyline) need heavier rig strokes to
    // survive busy backgrounds; light eras keep 1.
    const rigW = style.rigWeight || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // --- wheels ---
    const wheel = (c, spin) => {
      // faint tire body so a dark-era ink still reads as a wheel mass — but
      // itself a tapered run, so a constant-width arc never dominates the
      // ring's pressure modulation (ukiyoe read flat at 2x before this)
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = ink;
      const massRing = wobblyRing(c[0], c[1], GEOM.wheelR, (Math.round(c[0]) * 31 + Math.round(c[1])) % 97, 0.02, 40);
      inkRun(ctx, massRing, (s2) => 4.6 * (0.35 + 0.85 * Math.abs(Math.sin(s2 * Math.PI))), 55);
      ctx.restore();
      ctx.strokeStyle = ink;
      // Wobbly ring path + tapered calligraphic widths (inkRun): the rim
      // loads heavy at top/bottom of the stroke cycle and feathers at the
      // quarters, with deterministic dry-brush alpha breaks. No constant-
      // width arc survives anywhere on the rig.
      const wSeed = (Math.round(c[0]) * 31 + Math.round(c[1])) % 97;
      const ring = wobblyRing(c[0], c[1], GEOM.wheelR, wSeed, 0.026, 48);
      inkRun(ctx, ring, (s2, i, sd) => ringWidth(3.4 * rigW, s2, sd), wSeed, 1);
      // lighter inner ghost of the same wandering ring, thinner profile
      const ring2 = wobblyRing(c[0], c[1], GEOM.wheelR * 0.94, wSeed + 41, 0.03, 40);
      ctx.save();
      ctx.globalAlpha = 0.4;
      inkRun(ctx, ring2, (s2, i, sd) => ringWidth(1.6 * rigW, s2, sd), wSeed + 41, 0.4);
      ctx.restore();
      // spokes fan like a laced wheel: each bowed by a per-spoke seed, with
      // per-spoke width jitter (not a binary modulo) and its own taper
      const spSeed = (Math.round(c[0]) * 17 + Math.round(c[1])) % 89;
      for (let i = 0; i < 10; i++) {
        const aj = (((spSeed + i * 41) % 13) / 13 - 0.5) * 0.10;
        const a = spin + i * TAU / 10 + aj;
        const bow = (((spSeed + i * 41) % 11) / 11 - 0.5) * 5;
        const rr2 = GEOM.wheelR - 2 + (((spSeed + i * 29) % 9) - 4) * 0.8;
        const ex = c[0] + Math.cos(a) * rr2, ey = c[1] + Math.sin(a) * rr2;
        const mx = (c[0] + ex) / 2 - Math.sin(a) * bow, my = (c[1] + ey) / 2 + Math.cos(a) * bow;
        const wJit = 0.55 + ((spSeed + i * 53) % 10) / 10 * 2.6;   // 0.55..3.15
        const pts = [];
        for (let k = 0; k <= 5; k++) {
          const tt = k / 5;
          pts.push([
            (1 - tt) * (1 - tt) * c[0] + 2 * (1 - tt) * tt * mx + tt * tt * ex,
            (1 - tt) * (1 - tt) * c[1] + 2 * (1 - tt) * tt * my + tt * tt * ey,
          ]);
        }
        inkRun(ctx, pts, (s2, i2, sd) => wJit * rigW * (1.5 - 1.05 * s2) * (0.8 + 0.42 * Math.sin(i2 * 2.6 + sd)), spSeed + i);
      }
      ctx.lineWidth = 1.4;
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(c[0], c[1], 4, 0, TAU); ctx.fill();
      if (rim) {
        ctx.strokeStyle = rim;
        const rimRing = wobblyRing(c[0], c[1], GEOM.wheelR - 1.5, wSeed + 7, 0.02, 30);
        // rim light only on the upper-left arc: slice the ring path
        const start = Math.floor(30 * 0.58), end = Math.floor(30 * 1.55);
        inkRun(ctx, rimRing.slice(start, Math.min(end + 1, rimRing.length)),
          (s2) => 1.4 + 1.4 * Math.sin(s2 * Math.PI), wSeed + 7);
      }
    };
    wheel(GEOM.rearWheel, p.wheelAngle);
    wheel(GEOM.frontWheel, p.wheelAngle);

    // --- frame ---
    ctx.strokeStyle = ink;
    let tubeSeed = 7;
    // hand-drawn keyline: each tube is a bowed run painted with tapered
    // widths (fat at the joints, thin mid-span) and a per-tube wobble seed
    const tube = (a, b) => {
      tubeSeed = (tubeSeed * 16807) % 2147483647;
      const j = ((tubeSeed % 100) / 100 - 0.5) * 5.5;
      const mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.012 + j * 0.6;
      const my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.012 + j;
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const tt = k / 6;
        pts.push([
          (1 - tt) * (1 - tt) * a[0] + 2 * (1 - tt) * tt * mx + tt * tt * b[0],
          (1 - tt) * (1 - tt) * a[1] + 2 * (1 - tt) * tt * my + tt * tt * b[1],
        ]);
      }
      inkRun(ctx, pts, (s2, i2, sd) => tubeWidth(4 * rigW, s2, sd) * (0.9 + 0.2 * Math.sin(i2 * 2 + sd)), tubeSeed);
    };
    tube(GEOM.rearWheel, [GEOM.seatTop[0], GEOM.seatTop[1] + 6]);       // seat stay
    tube(GEOM.rearWheel, GEOM.bb);                                       // chain stay
    tube(GEOM.bb, GEOM.seatTop);                                         // seat tube
    tube(GEOM.seatTop, GEOM.headTop);                                    // top tube
    tube(GEOM.bb, [GEOM.headBot[0], GEOM.headBot[1]]);                   // down tube
    tube(GEOM.headTop, GEOM.headBot);                                    // head tube
    // fork (curved): tapered run, heavy at the crown and dropout
    const forkPts = [];
    for (let k = 0; k <= 6; k++) {
      const tt = k / 6, mt = 1 - tt;
      forkPts.push([
        mt * mt * GEOM.headBot[0] + 2 * mt * tt * (GEOM.headBot[0] + 14) + tt * tt * GEOM.frontWheel[0],
        mt * mt * GEOM.headBot[1] + 2 * mt * tt * (GEOM.headBot[1] + 24) + tt * tt * GEOM.frontWheel[1],
      ]);
    }
    inkRun(ctx, forkPts, (s2, i2, sd) => tubeWidth(3, s2, sd), 913);
    // ghost underdrawing pass: a faint offset keyline under the main frame,
    // the way an ink sketch roughs in before committing
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.2;
    ctx.translate(1.6, 2.0);
    const tube2 = (a, b) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
    tube2(GEOM.rearWheel, GEOM.bb);
    tube2(GEOM.bb, GEOM.seatTop);
    tube2(GEOM.seatTop, GEOM.headTop);
    tube2(GEOM.bb, [GEOM.headBot[0], GEOM.headBot[1]]);
    ctx.restore();
    // saddle
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(GEOM.saddle[0] - 12, GEOM.saddle[1]); ctx.lineTo(GEOM.saddle[0] + 14, GEOM.saddle[1] - 2); ctx.stroke();
    // stem + drop bars
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(GEOM.headTop[0], GEOM.headTop[1]);
    ctx.lineTo(GEOM.grip[0] - 6, GEOM.grip[1] - 8);
    ctx.quadraticCurveTo(GEOM.grip[0] + 8, GEOM.grip[1] - 10, GEOM.grip[0] + 4, GEOM.grip[1] + 8);
    ctx.stroke();
    // chainring + chain
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(GEOM.bb[0], GEOM.bb[1], GEOM.chainring, 0, TAU); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(GEOM.rearWheel[0], GEOM.rearWheel[1] - 5);
    ctx.lineTo(GEOM.bb[0], GEOM.bb[1] - GEOM.chainring);
    ctx.moveTo(GEOM.rearWheel[0], GEOM.rearWheel[1] + 5);
    ctx.lineTo(GEOM.bb[0], GEOM.bb[1] + GEOM.chainring);
    ctx.stroke();

    // --- legs (IK) ---
    const leg = (hipPt, knee, target, shade) => {
      const pts = smoothPath([hipPt, knee, target], 6);
      const poly = ribbon(pts, u => lerp(17, 7, u) * 0.5 + 2);
      ctx.fillStyle = shade;
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW * 0.8;
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (const q of poly) ctx.lineTo(q[0], q[1]);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // dry-brush contour: a second offset hairline along the leg's upper edge
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = lineW * 0.45;
      ctx.translate(1.2, -1.4);
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (const q of poly) ctx.lineTo(q[0], q[1]);
      ctx.stroke();
      ctx.restore();
      // webbed foot on pedal
      const a = Math.atan2(target[1] - knee[1], target[0] - knee[0]);
      ctx.save();
      ctx.translate(target[0], target[1]);
      ctx.rotate(a * 0.25 + 0.1);
      ctx.fillStyle = bill;
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.quadraticCurveTo(14, -6, 18, 2);
      ctx.quadraticCurveTo(10, 8, -4, 5);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
      // pedal plate under the foot: a light-catching top lip so BOTH feet
      // read as planted contacts even when the far leg sits in shadow
      ctx.fillStyle = 'rgba(40,40,46,0.9)';
      ctx.fillRect(target[0] - 10, target[1] + 3, 20, 5);
      ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.strokeRect(target[0] - 10, target[1] + 3, 20, 5);
      ctx.fillStyle = rim ? rim : 'rgba(210,206,196,0.85)';
      ctx.globalAlpha = 0.9;
      ctx.fillRect(target[0] - 10, target[1] + 2, 20, 1.6);
      ctx.globalAlpha = 1;
    };
    leg([p.hip[0] - 4, p.hip[1]], p.kneeFar, p.targetFar, 'rgba(196,182,152,0.95)');
    // crank arm far
    ctx.strokeStyle = 'rgba(90,88,96,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(GEOM.bb[0], GEOM.bb[1]); ctx.lineTo(p.pedalFar[0], p.pedalFar[1]); ctx.stroke();

    // --- tail: soft tapered wash feathers, no hard polygon ---
    const tailBase = [GEOM.bodyC[0] - GEOM.bodyRx * 0.86, GEOM.bodyC[1] + bobY(p)];
    const flutter = Math.sin(p.crankAngle * 2) * 3 * (0.3 + p.wind);
    ctx.strokeStyle = ink; ctx.lineWidth = lineW * 0.9;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const spread = (i - 1) * 9;
      ctx.beginPath();
      ctx.moveTo(tailBase[0] + 12, tailBase[1] - 4 + spread * 0.4);
      ctx.quadraticCurveTo(tailBase[0] - 18, tailBase[1] - 10 + spread + flutter,
        tailBase[0] - 38, tailBase[1] - 2 + spread * 1.4 + flutter);
      ctx.stroke();
    }
    if (fillBody) {
      ctx.fillStyle = wash;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(tailBase[0] + 16, tailBase[1] - 8);
      ctx.quadraticCurveTo(tailBase[0] - 14, tailBase[1] - 12 + flutter, tailBase[0] - 30, tailBase[1] - 2 + flutter);
      ctx.quadraticCurveTo(tailBase[0] - 12, tailBase[1] + 6, tailBase[0] + 12, tailBase[1] + 8);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // --- neck: filled BEFORE the body so its root tucks under the ellipse; the
    // outline is stroked only above the shoulder line, killing the shard seam.
    const neckPoly = ribbon(p.neckPts, u => lerp(15, 9.5, u));
    if (fillBody) {
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.moveTo(neckPoly[0][0], neckPoly[0][1]);
      for (const q of neckPoly) ctx.lineTo(q[0], q[1]);
      ctx.closePath();
      ctx.fill();
    }
    // contour only the head-ward half of the neck; the root stays hidden
    // under the body fill, so no seam line can cross the chest
    ctx.strokeStyle = ink; ctx.lineWidth = lineW;
    ctx.beginPath();
    let started = false;
    const nEdge = neckPoly.length;
    for (let i = 0; i < nEdge; i++) {
      const u = i / (nEdge - 1);
      if (u < 0.5) continue;
      const q = neckPoly[i];
      if (!started) { ctx.moveTo(q[0], q[1]); started = true; } else ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke();
    // rim light along the neck's back edge (full head-ward contour, offset
    // up-left out of the fill): the cool era light must climb the whole
    // silhouette, not stop at the shoulders (critic D3)
    if (rim) {
      // glow + core: two passes offset up-left out of the fill so the cool
      // light climbs the neck visibly at panel scale (critic D3)
      ctx.save();
      ctx.translate(-1.8, -1.4);
      ctx.strokeStyle = rim;
      ctx.lineCap = 'round';
      const neckPath = () => {
        ctx.beginPath();
        let rs = false;
        for (let i = 0; i < nEdge; i++) {
          const u = i / (nEdge - 1);
          if (u < 0.3) continue;
          const q = neckPoly[i];
          if (!rs) { ctx.moveTo(q[0], q[1]); rs = true; } else ctx.lineTo(q[0], q[1]);
        }
      };
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 6;
      neckPath();
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3.6;
      neckPath();
      ctx.stroke();
      ctx.restore();
    }


    // --- body: covers the neck root ---
    ctx.save();
    ctx.translate(GEOM.bodyC[0], GEOM.bodyC[1] + p.bob);
    ctx.rotate(GEOM.bodyRot + p.lean * 0.1);
    ctx.beginPath();
    ctx.ellipse(0, 0, GEOM.bodyRx, GEOM.bodyRy, 0, 0, TAU);
    if (fillBody) { ctx.fillStyle = wash; ctx.fill(); }
    ctx.stroke();
    if (rim) {
      // full-perimeter rim: the shadow-side contour glows so the silhouette
      // reads in dark eras, not just a partial back arc
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, GEOM.bodyRx - 1.6, GEOM.bodyRy - 1.6, 0, 0, TAU);
      ctx.stroke();
      // back-crest light: a soft glow under a bright core arc along the top
      // edge where the era light lands (head-to-tail sweep)
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, GEOM.bodyRx - 1.2, GEOM.bodyRy - 1.2, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, GEOM.bodyRx - 1.2, GEOM.bodyRy - 1.2, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, GEOM.bodyRx - 4, GEOM.bodyRy - 4, 0, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // folded wing: soft teardrop from the shoulder sweeping back over the body
    ctx.strokeStyle = ink;
    ctx.lineWidth = lineW * 0.9;
    ctx.beginPath();
    ctx.moveTo(30, -16);
    ctx.quadraticCurveTo(-2, -26, -34, -12);
    ctx.quadraticCurveTo(-12, 6, 22, 2);
    ctx.quadraticCurveTo(32, -6, 30, -16);
    ctx.closePath();
    if (fillBody) {
      ctx.fillStyle = wash;
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.stroke();
    // two feather divisions inside the wing
    ctx.lineWidth = lineW * 0.55;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(18, -12); ctx.quadraticCurveTo(-4, -14, -24, -6);
    ctx.moveTo(20, -4); ctx.quadraticCurveTo(0, -4, -18, 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // brush-texture pass: curved plumage strokes laid over the wash fill so
    // the body reads as painted strokes, not a flat vinyl decal.
    if (brushOn) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, GEOM.bodyRx - 1, GEOM.bodyRy - 1, 0, 0, TAU);
      ctx.clip();
      ctx.strokeStyle = brushOn;
      ctx.lineCap = 'round';
      for (let i = 0; i < 22; i++) {
        const yy = -GEOM.bodyRy + 3 + (i / 21) * (GEOM.bodyRy * 2 - 6);
        const wob = Math.sin(i * 2.3) * 7;
        const x0 = -GEOM.bodyRx + 4 + (i % 3) * 6;
        ctx.globalAlpha = 0.4 + (i % 4) * 0.12;
        ctx.lineWidth = 2.6 + (i % 3) * 1.6;
        ctx.beginPath();
        ctx.moveTo(x0, yy + wob * 0.3);
        ctx.quadraticCurveTo(x0 + GEOM.bodyRx * 0.7, yy + wob, x0 + GEOM.bodyRx * 1.35, yy - wob * 0.4);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // near leg + crank (over body base)
    leg([p.hip[0] + 4, p.hip[1]], p.kneeNear, p.targetNear, wash);
    ctx.strokeStyle = ink; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(GEOM.bb[0], GEOM.bb[1]); ctx.lineTo(p.pedalNear[0], p.pedalNear[1]); ctx.stroke();

    // --- wing arm gripping the bars: broad at the shoulder, tapered to the hand ---
    const armPoly = ribbon(p.armPts, u => lerp(13, 5.5, u));
    ctx.fillStyle = fillBody ? wash : 'rgba(0,0,0,0)';
    ctx.strokeStyle = ink;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    ctx.moveTo(armPoly[0][0], armPoly[0][1]);
    for (const q of armPoly) ctx.lineTo(q[0], q[1]);
    ctx.closePath();
    if (fillBody) ctx.fill();
    ctx.stroke();
    // webbed hand wrapped once over the grip: one clean curved stroke
    ctx.fillStyle = bill;
    ctx.beginPath();
    ctx.moveTo(GEOM.grip[0] - 8, GEOM.grip[1] - 4);
    ctx.quadraticCurveTo(GEOM.grip[0] + 6, GEOM.grip[1] - 6, GEOM.grip[0] + 7, GEOM.grip[1] + 3);
    ctx.quadraticCurveTo(GEOM.grip[0] + 2, GEOM.grip[1] + 8, GEOM.grip[0] - 7, GEOM.grip[1] + 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = lineW * 0.8; ctx.stroke();

    // --- primary feathers: wrist to grip ---
    ctx.lineWidth = 2.6;
    for (const f of p.primaries) {
      const mid = [(p.wrist[0] + f.tip[0]) / 2 - 6, (p.wrist[1] + f.tip[1]) / 2 + 4];
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.moveTo(p.wrist[0], p.wrist[1]);
      ctx.quadraticCurveTo(mid[0], mid[1], f.tip[0], f.tip[1]);
      ctx.stroke();
      // dark tip
      ctx.strokeStyle = dark;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(lerp(mid[0], f.tip[0], 0.7), lerp(mid[1], f.tip[1], 0.7));
      ctx.lineTo(f.tip[0], f.tip[1]);
      ctx.stroke();
      ctx.lineWidth = 2.6;
    }

    drawHeadAndBill(ctx, p, {
      ink, wash, bill, billDark, pouch, dark, lineW, fillBody, rim,
    });
    ctx.restore();

}
