// Pelican head assembly: skull, crest, gular pouch, mandibles, hook nail,
// eye. Split out of pelican-draw.js so the painter stays under the module
// cap. All inputs are pose values + style; pure in p.
import { TAU } from '../kit/math.js';
import { GEOM } from './pelican.js';

export function drawHeadAndBill(ctx, p, style) {
  const {
    ink = '#2b2a2e', wash = 'rgba(232,228,216,0.85)',
    bill = '#d8a03c', billDark = '#a9772a', pouch = '#e3b45a',
    dark = '#1d1c20', lineW = 2.2, fillBody = true, rim = null,
  } = style;
  void dark;
    // --- head ---
  ctx.beginPath();
  ctx.arc(p.head[0], p.head[1], p.headR, 0, TAU);
  if (fillBody) { ctx.fillStyle = wash; ctx.fill(); }
  ctx.stroke();
  if (rim) {
    // crown rim: a wide soft glow under a bright core arc, so the skull
    // catches the era light at panel scale instead of hiding under the dark
    // outline (critic D3: rim must read on the whole upper silhouette)
    ctx.strokeStyle = rim;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(p.head[0], p.head[1], p.headR - 0.4, Math.PI * 0.7, Math.PI * 2.2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(p.head[0], p.head[1], p.headR - 0.8, Math.PI * 0.75, Math.PI * 2.15);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // crest feathers
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = -2.5 - i * 0.28 + Math.sin(p.crankAngle + i) * 0.06 * (0.4 + p.wind);
    ctx.beginPath();
    ctx.moveTo(p.head[0] + Math.cos(a) * p.headR * 0.8, p.head[1] + Math.sin(a) * p.headR * 0.8);
    ctx.lineTo(p.head[0] + Math.cos(a) * (p.headR + 12), p.head[1] + Math.sin(a) * (p.headR + 12));
    ctx.stroke();
  }

  // --- bill & pouch ---
  ctx.lineWidth = 2.4;
  // gular pouch: one soft hanging sac under the mandible, single contour,
  // a subtle inner shadow for weight — never radial hatching.
  ctx.beginPath();
  ctx.moveTo(p.billBase[0] + 4, p.billBase[1] + 3);
  for (const q of p.pouchCurve) ctx.lineTo(q[0], q[1]);
  ctx.lineTo(p.billTip[0] - 2, p.billTip[1] + 2);
  ctx.closePath();
  if (fillBody) {
    const pTop = p.billBase[1], pBot = p.billBase[1] + p.pouchSag + 26;
    // two-step volume: deeper umber at the throat, warm mid-tone through the
    // swing, catching light at the low point of the sag
    const pg = ctx.createLinearGradient(0, pTop, 0, pBot);
    pg.addColorStop(0, billDark);
    pg.addColorStop(0.45, pouch);
    pg.addColorStop(1, bill);
    ctx.fillStyle = pg;
    ctx.globalAlpha = 0.92;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = billDark;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // upper mandible: strong tapered beam from head to hooked tip
  ctx.strokeStyle = ink;
  ctx.fillStyle = bill;
  ctx.beginPath();
  ctx.moveTo(p.billBase[0] - 4, p.billBase[1] - 6);
  ctx.quadraticCurveTo((p.billBase[0] + p.billTip[0]) / 2, p.billBase[1] - 10, p.billTip[0], p.billTip[1] - 2);
  ctx.lineTo(p.billTip[0], p.billTip[1] + 2);
  ctx.quadraticCurveTo((p.billBase[0] + p.billTip[0]) / 2, p.billBase[1] + 1, p.billBase[0] - 4, p.billBase[1] + 3);
  ctx.closePath();
  if (fillBody) ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // hook nail at tip
  ctx.fillStyle = billDark;
  ctx.beginPath();
  ctx.moveTo(p.billTip[0] - 3, p.billTip[1] - 3);
  ctx.quadraticCurveTo(p.nail[0] + 4, p.nail[1] - 5, p.nail[0] - 1, p.nail[1] + 3);
  ctx.quadraticCurveTo(p.billTip[0] + 1, p.billTip[1] + 4, p.billTip[0] - 3, p.billTip[1] + 3);
  ctx.closePath();
  ctx.fill();

  // --- eye ---
  const e = GEOM.eye;
  const ex = e[0], ey = e[1] + p.bob * 0.8;
  if (p.eye === 'white') {
    // Bada white eye: tiny pupil pressed to upper rim
    ctx.fillStyle = '#f5f2e8';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(ex, ey, 6.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(ex + 1, ey - 3.4, 2.1, 0, TAU); ctx.fill();
  } else {
    const rr = p.eye === 'wide' ? 5.4 : 4.2;
    ctx.fillStyle = '#f5f2e8';
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(ex, ey, rr, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(ex + 1.2, ey, p.eye === 'wide' ? 2.6 : 1.9, 0, TAU); ctx.fill();
  }

}
