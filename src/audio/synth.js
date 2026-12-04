// src/audio/synth.js — deterministic DSP primitives for the score:
// seeded noise, Karplus-Strong plucks, resonator bells, bowed voices,
// membrane drums. Shared by score.js (timeline) and voices.js (eras).
export const RATE = 44100;
export const N = RATE * 48;                 // 2116800 frames
export const ERA = 5.5;                     // seconds of story time per era slot
export const BELL = 1568;                   // G6 — bicycle-bell fundamental
export const FADE = 0.05;                   // 50ms note-edge fade
export const TAIL = 0.3;                    // 300ms master tail fade
const DRIVE = 90;                    // resonator excitation trim

// --- deterministic noise ----------------------------------------------------
export function mkRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function noiseTable(len, seed) {
  const r = mkRng(seed), a = new Float32Array(len);
  for (let i = 0; i < len; i++) a[i] = r() * 2 - 1;
  return a;
}

// --- helpers ----------------------------------------------------------------
export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
export const softSat = (s) => Math.tanh(1.9 * s) / Math.tanh(1.9);
export const clampS = (x) => (x < -1 ? -1 : x > 1 ? 1 : x);
export const atk = (i, sec) => Math.min(1, i / (RATE * sec));   // note-edge fade, seconds

// Karplus-Strong delay line: seeded burst in, one-pole loop damping out.
export function ksPluck(L, seed, damp, pick, bright) {
  const out = new Float32Array(L), line = noiseTable(2048, seed), r = mkRng(seed ^ 0x9e37);
  let prev = 0;
  for (let i = 0; i < L; i++) {
    let s = i < pick ? (r() * 2 - 1) * (0.35 + 0.65 * (i / pick)) : line[(i + 1) & 2047];
    s = s * bright + prev * (1 - bright);
    line[(i + 1) & 2047] = s * damp + prev * (1 - damp);
    prev = s;
    out[i] = s;
  }
  return out;
}

// Decaying 2-pole resonator bank; short sine excitation gives a clean attack.
export function bellAdd(L, parts) {
  const out = new Float32Array(L);
  for (let p = 0; p < parts.length; p++) {
    const f = parts[p][0], a = parts[p][1], d = parts[p][2];
    const w = (Math.PI * 2 * f) / RATE;
    const k = Math.exp(-1 / (d * RATE));          // one-pole decay per sample
    const b = 2 * k * Math.cos(w), a2 = -k * k;
    const drive = (1 - k) * Math.sin(w) * a * DRIVE;
    let y1 = 0, y2 = 0;
    for (let i = 0; i < L; i++) {
      const exc = i < 64 ? Math.sin(w * i) : 0;
      const y = drive * exc + b * y1 + a2 * y2;
      y2 = y1; y1 = y;
      out[i] += y;
    }
  }
  return out;
}

// Bowed voice: three partials, shallow vibrato, slow attack.
export function bowed(L, f, det, vibHz, phase) {
  const out = new Float32Array(L);
  const p1 = (Math.PI * 2 * f * det) / RATE, p2 = p1 * 2.001, p3 = p1 * 3.004;
  const vw = (Math.PI * 2 * vibHz) / RATE;
  let ph = phase, ph2 = phase * 2, ph3 = phase * 3;
  for (let i = 0; i < L; i++) {
    const vib = 1 + 0.0032 * Math.sin(vw * i + phase);
    ph += p1 * vib; ph2 += p2 * vib; ph3 += p3 * vib;
    out[i] = (Math.sin(ph) + 0.42 * Math.sin(ph2) + 0.2 * Math.sin(ph3)) / 1.62;
  }
  return out;
}

// Soft membrane thump: pitched sine drop with a noise slap (frame drum).
export function drumHit(L, f0, f1, decay, noiseAmt, seed) {
  const out = new Float32Array(L), nz = noiseTable(1024, seed);
  for (let i = 0; i < L; i++) {
    const t = i / RATE;
    const f = f1 + (f0 - f1) * Math.exp(-t / 0.045);
    const body = Math.sin((Math.PI * 2 * f * i) / RATE) * Math.exp(-t / decay);
    const slap = nz[i & 1023] * Math.exp(-t / 0.012) * noiseAmt;
    out[i] = body + slap;
  }
  return out;
}
