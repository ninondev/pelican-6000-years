// Impasto village: hill-seated valley silhouettes with a church spire and
// warm-lit windows, extracted from the Starry Night scene module.
import { rng } from '../kit/math.js';
import { PANEL_SIZE } from '../beat/timeline.js';

const HORIZON = 648;
const P = PANEL_SIZE;

// Glowing valley village with a church spire, silhouetted against the sky.
export function drawVillage(ctx) {
  ctx.save();
  // three overlapping hill contours so the village is seated, not floating
  const hill = (color, lift, amp, seed) => {
    const r = rng(seed);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-10, HORIZON + 90);
    ctx.lineTo(-10, HORIZON - lift * 0.4);
    let x = -10;
    while (x < P + 10) {
      const nx = x + 150 + r() * 130;
      const peak = HORIZON - lift * (0.5 + r() * 0.5);
      const valley = HORIZON - lift * amp * r();
      ctx.quadraticCurveTo((x + nx) / 2, peak, nx, valley);
      x = nx;
    }
    ctx.lineTo(P + 10, HORIZON + 90);
    ctx.closePath();
    ctx.fill();
  };
  hill('#12203a', 78, 0.3, 1891);    // far ridge, lighter
  hill('#0e1830', 58, 0.25, 1893);   // mid ridge
  hill('#0b1424', 40, 0.2, 1895);    // near ridge, darkest
  const r = rng(1892);
  // houses staggered along the near ridge so rooftops follow the slopes
  const houses = [
    [236, 606, 46, 32], [296, 600, 36, 24], [352, 608, 42, 34],
    [430, 612, 30, 20], [648, 610, 34, 24], [712, 602, 38, 26],
    [778, 610, 28, 18], [836, 616, 32, 20],
  ];
  for (const [hx, hy, hw, hh] of houses) {
    ctx.fillStyle = '#0a1322';
    ctx.fillRect(hx - hw / 2, hy - hh, hw, hh + 18);
    ctx.beginPath();
    ctx.moveTo(hx - hw / 2 - 4, hy - hh);
    ctx.lineTo(hx, hy - hh - 15 - r() * 8);
    ctx.lineTo(hx + hw / 2 + 4, hy - hh);
    ctx.closePath();
    ctx.fill();
  }
  // church on the left knoll: nave + tall spire, rim-lit against the sky
  ctx.fillStyle = '#0a1322';
  ctx.fillRect(494, 540, 48, 78);
  ctx.beginPath();
  ctx.moveTo(488, 540); ctx.lineTo(518, 502); ctx.lineTo(548, 540);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(507, 508); ctx.lineTo(518, 414); ctx.lineTo(529, 508);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(504, 502, 28, 9);
  // rim light on the spire's left edge separates it from the sky
  ctx.strokeStyle = 'rgba(150,180,224,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(507, 508); ctx.lineTo(518, 414);
  ctx.moveTo(488, 540); ctx.lineTo(518, 502);
  ctx.stroke();
  // warm-lit windows with a soft glow box
  const win = (wx, wy, ww = 5, wh = 7) => {
    ctx.fillStyle = 'rgba(250,204,21,0.28)';
    ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
    ctx.fillStyle = '#fbd35c';
    ctx.fillRect(wx, wy, ww, wh);
  };
  for (const [hx, hy, hw, hh] of houses) {
    const n = 1 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) {
      win(hx - hw / 2 + 6 + r() * (hw - 12), hy - hh + 5 + r() * (hh - 9), 5, 6.5);
    }
  }
  win(500, 560, 6, 9); win(528, 560, 6, 9); win(514, 524, 6, 8);
  ctx.restore();
}
