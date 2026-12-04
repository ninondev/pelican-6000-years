// src/audio/score.js — procedural score for The Pelican Butterfly Effect
// (48.0s @ 120 BPM). One D-pentatonic theme morphs across seven era timbres
// inside an archaeological museum: chime + caliper click intro, frame-drum /
// bronze-bell / guqin / shamisen / strings / theremin / FM eras, bicycle bells
// at every panel crossing, and a warm gallery resolve into sea breeze.
// Pure typed-array math (no DOM, no Math.random/Date.now); identical bytes
// every call, since every noise draw comes from a seeded LCG.

import { RATE, N, ERA, BELL, FADE, TAIL, atk, bellAdd, clampS, noiseTable } from './synth.js';
import { eraIntro, eraSahara, eraHan, eraGuqin, eraUkiyoe, eraImpasto, eraScope, eraSparse, eraFinale } from './voices.js';

// --- bicycle bell one-shot for panel crossings -------------------------------
function bellMono(gain = 3.2) {
  const len = Math.round(1.3 * RATE);
  const body = bellAdd(len, [
    [BELL, 0.30, 0.30], [BELL * 2.7, 0.23, 0.20],
    [BELL * 5.4, 0.13, 0.12], [BELL * 8.1, 0.06, 0.07],
  ]);
  const nz = noiseTable(1024, 0xb311), ratios = [1, 2.71, 5.43, 8.15];
  const w = ratios.map((r) => (Math.PI * 2 * BELL * r) / RATE), click = new Float32Array(len);
  for (let i = 0; i < Math.min(len, Math.round(0.05 * RATE)); i++) {
    const e = Math.exp(-i / (RATE * 0.006));
    let v = 0;
    for (let p = 0; p < 4; p++) v += Math.sin(w[p] * i) / (p + 1);
    click[i] = (v * 0.25 + nz[i & 1023] * 0.3) * e;
  }
  for (let i = 0; i < len; i++) body[i] += click[i] * 0.55;
  for (let i = 0; i < len; i++) body[i] *= gain / 3.2;
  return body;
}

// --- mixdown ------------------------------------------------------------------
const slotGain = (t, len, last) => {
  const F = 0.25;
  if (t < F) return 0.5 - 0.5 * Math.cos(Math.PI * (t / F));
  if (!last && t > len - F) return 0.5 + 0.5 * Math.cos(Math.PI * ((t - (len - F)) / (2 * F)));
  return 1;
};

export async function exportAudioWav() {
  const Lb = new Float32Array(N), Rb = new Float32Array(N);

  // slot layout: [startSec, lenSec, builder]
  const slots = [
    [0, 3.5, eraIntro],
    [3.5, ERA, eraSahara],
    [9.0, ERA, eraHan],
    [14.5, ERA, eraGuqin],
    [20.0, ERA, eraUkiyoe],
    [25.5, ERA, eraImpasto],
    [31.0, ERA, eraScope],
    [36.5, ERA, eraSparse],
    [42.0, 6.0, eraFinale],
  ];
  for (let e = 0; e < slots.length; e++) {
    const [start, len, build] = slots[e];
    const base = Math.round(start * RATE);
    const out = build(Math.round(len * RATE));
    const last = e === slots.length - 1;
    const wide = out.wet ?? out.sub ?? out.pl;   // sparse returns {pl,pr,sub}
    for (let i = 0; i < wide.length; i++) {
      const idx = base + i;
      if (idx >= N) break;
      const g = slotGain(i / RATE, len, last);
      if (g <= 0) continue;
      if (out.mon) { Lb[idx] += out.mon[i] * g; Rb[idx] += out.mon[i] * g; }
      if (out.wet) { Lb[idx] += out.wet[i] * 0.8 * g; Rb[idx] += out.wet[i] * 0.92 * g; }
      if (out.pl) { Lb[idx] += out.pl[i] * g; Rb[idx] += out.pr[i] * g; }
      if (out.sub) { Lb[idx] += out.sub[i] * 0.8 * g; Rb[idx] += out.sub[i] * 0.92 * g; }
    }
  }

  // Bicycle bells at every panel crossing: 3.5 (ride start) and each +5.5s.
  const bell = bellMono();
  const bl = bell.length;
  const crossings = [3.5, 9.0, 14.5, 20.0, 25.5, 31.0, 36.5, 42.0];
  for (let k = 0; k < crossings.length; k++) {
    const start = Math.round(crossings[k] * RATE), lean = k === 0 ? 0.3 : 0;
    for (let i = 0; i < bl && start + i < N; i++) {
      const a = bell[i] * atk(i, 0.0002);
      Lb[start + i] += a * (1 - lean);
      Rb[start + i] += a * (1 + lean);
    }
  }

  // Normalise the summed bus before the soft-clip, fade the last 300ms.
  let peak = 0;
  for (let i = 0; i < N; i++) {
    const a = Math.abs(Lb[i]), b = Math.abs(Rb[i]);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  const norm = peak > 0 ? 0.62 / peak : 1, fadeStart = N - Math.round(TAIL * RATE);
  const bytes = new Uint8Array(44 + N * 4);
  const dv = new DataView(bytes.buffer);
  let o = 44;
  for (let i = 0; i < N; i++) {
    const g = (i >= fadeStart ? (N - i) / (N - fadeStart) : 1) * norm;
    const l = clampS(Math.tanh(1.15 * Lb[i] * g) / Math.tanh(1.15) * 0.87);
    const r = clampS(Math.tanh(1.15 * Rb[i] * g) / Math.tanh(1.15) * 0.87);
    dv.setInt16(o, Math.round(l * 32767), true);
    dv.setInt16(o + 2, Math.round(r * 32767), true);
    o += 4;
  }
  const str = (p, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(p + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + N * 4, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
  dv.setUint32(24, RATE, true); dv.setUint32(28, RATE * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, N * 4, true);
  return bytes;
}

export function scheduleBells() { return [3.5, 9.0, 14.5, 20.0, 25.5, 31.0, 36.5, 42.0]; }