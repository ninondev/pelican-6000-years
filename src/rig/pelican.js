// Pelican rider rig: diamond road bike, 2-bone IK legs, S-neck pelican, hooked bill.
// Origin (0,0) = road contact under bottom bracket. +x right, +y down. Height ~320.
import { TAU, clamp, lerp, ikKnee, ribbon, smoothPath, rot, noise2 } from '../kit/math.js';

export const GEOM = {
  rearWheel: [-102, -62], frontWheel: [106, -62], wheelR: 62,
  bb: [0, -54], crank: 24, chainring: 15,
  seatTop: [-26, -140], saddle: [-32, -150],
  headTop: [80, -138], headBot: [88, -110],
  grip: [96, -144],
  hip0: [-30, -154], thigh: 66, shin: 66,
  bodyC: [-6, -186], bodyRx: 64, bodyRy: 38, bodyRot: -0.2,
  neckBase: [40, -206], headC: [66, -298], headR: 17,
  billBase: [76, -296], billTip: [188, -284],
  eye: [71, -301],
};

export const DEFAULT_MODS = Object.freeze({
  eye: 'normal', billOpen: 0, wind: 0, feetOff: 0, bob: 0,
  turn: 0, splay: 0, lean: 0,
});

const modsAt = (mods, key) => {
  const v = mods?.[key];
  return v === undefined || v === null || Number.isNaN(v) ? DEFAULT_MODS[key] : v;
};

// Resolve full pose for a state {crankAngle, wheelAngle, bob, ...} with mods.
export function pose(state, mods = {}) {
  const crankAngle = state.crankAngle ?? 0;
  const wheelAngle = state.wheelAngle ?? 0;
  const bob = modsAt(mods, 'bob') + (state.bob ?? 0);
  const billOpen = modsAt(mods, 'billOpen');
  const wind = modsAt(mods, 'wind');
  const feetOff = modsAt(mods, 'feetOff');
  const splay = modsAt(mods, 'splay');
  const lean = modsAt(mods, 'lean');

  const hip = [GEOM.hip0[0], GEOM.hip0[1] + bob * 0.4];
  const head = [GEOM.headC[0], GEOM.headC[1] + bob * 0.8];
  // pouchSag declared with the bill block below

  // Pedal targets (crank rotates 1 rev/s)
  const pedalFar = [GEOM.bb[0] + GEOM.crank * Math.cos(crankAngle + Math.PI),
    GEOM.bb[1] + GEOM.crank * Math.sin(crankAngle + Math.PI)];
  const pedalNear = [GEOM.bb[0] + GEOM.crank * Math.cos(crankAngle),
    GEOM.bb[1] + GEOM.crank * Math.sin(crankAngle)];

  const liftOff = p => feetOff > 0
    ? [p[0] + 26 * feetOff, p[1] - 16 * feetOff] : p;
  const targetFar = liftOff(pedalFar);
  const targetNear = liftOff(pedalNear);

  // Knee bends FORWARD (bird anatomy): pick the IK candidate ahead (+x) of the
  // hip->pedal chord, so the near foot never dangles behind the crank.
  const kneeFor = (hipPt, target) => {
    const a = ikKnee(hipPt, target, GEOM.thigh, GEOM.shin);
    // Bird knee bends forward: always take the candidate with the larger x.
    const b = [2 * hipPt[0] - a[0], 2 * hipPt[1] - a[1]];
    return a[0] >= b[0] ? a : b;
  };
  const kneeFar = kneeFor([hip[0] - 4, hip[1]], targetFar);
  const kneeNear = kneeFor([hip[0] + 4, hip[1]], targetNear);

  // Neck S-curve control points
  // Neck: monotone S from shoulder to skull — x strictly increases, so the
  // contour can never cross back over itself near the chest.
  const neckPts = smoothPath([
    [GEOM.neckBase[0] - 10, GEOM.neckBase[1] + 22 + bob * 0.5],
    [GEOM.neckBase[0] + 12, GEOM.neckBase[1] - 22 + bob * 0.6],
    [GEOM.neckBase[0] + 26, GEOM.neckBase[1] - 54 + bob * 0.7],
    [head[0] - 12, head[1] + 20],
    [head[0] - 2, head[1] + 6],
  ], 6);

  // Bill with pouch: upper mandible + deep gular pouch curve below it
  const billBase = [GEOM.billBase[0], GEOM.billBase[1] + bob * 0.8];
  const billTip = [GEOM.billTip[0], GEOM.billTip[1] + bob * 0.8 + billOpen * 6];
  const pouchSag = 22 + 4 * Math.sin(2 * crankAngle + 0.8) + 26 * billOpen;
  // Soft sagging sac: wide rounded belly, no pointed tip.
  const pouchCurve = smoothPath([
    [billBase[0] + 6, billBase[1] + 4],
    [billBase[0] + 26, billBase[1] + pouchSag * 0.7],
    [lerp(billBase[0], billTip[0], 0.38), billBase[1] + pouchSag + 22],
    [lerp(billBase[0], billTip[0], 0.66), billBase[1] + pouchSag + 16],
    [billTip[0] - 22, billTip[1] + pouchSag * 0.5],
    [billTip[0] - 6, billTip[1] + 4],
  ], 6);
  const nail = [billTip[0] + 8, billTip[1] + 7];

  // Primary feathers fan from wrist toward grip
  const wrist = [GEOM.grip[0] - 14, GEOM.grip[1] - 4];
  // Wing arm: shoulder -> elbow -> grip, so the rider visibly holds the bars.
  const shoulder = [GEOM.bodyC[0] + 26, GEOM.bodyC[1] - 12 + bob * 0.6];
  const elbow = ikKnee(shoulder, [GEOM.grip[0] - 8, GEOM.grip[1] - 6], 46, 44);
  const armPts = smoothPath([shoulder, elbow, [GEOM.grip[0] - 3, GEOM.grip[1] + 1]], 5);
  const primaries = [];
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const tip = [
      lerp(wrist[0] + 26, GEOM.grip[0] - 4, t) + Math.sin(crankAngle * 0.5 + i) * 2 * wind,
      lerp(wrist[1] - 20, GEOM.grip[1] + 16, t) + Math.cos(crankAngle * 0.5 + i * 1.3) * 2.4 * wind,
    ];
    primaries.push({ tip, spread: t });
  }

  return {
    crankAngle, wheelAngle, bob, billOpen, wind, feetOff, splay, lean,
    eye: modsAt(mods, 'eye'),
    hip, head, headR: GEOM.headR,
    kneeFar, kneeNear, targetFar, targetNear,
    pedalFar, pedalNear,
    neckPts, billBase, billTip, pouchCurve, pouchSag, nail,
    primaries, wrist, armPts,
    pouchSagV: pouchSag,
  };
}

// place: {x, y, scale, rot}. Returns a draw closure in panel-local coords.
// The painter lives in pelican-draw.js; placed() binds a pose to a placement.
import { drawPelican } from './pelican-draw.js';

export function placed(poseObj, place = {}) {
  return function drawPelicanPlaced(ctx, p = poseObj, style = {}) {
    drawPelican(ctx, p, style, place);
  };
}
