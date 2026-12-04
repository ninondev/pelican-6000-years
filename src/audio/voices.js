// src/audio/voices.js — the nine era voices of the 48s score. Each builder
// returns {mon, wet} or {pl, pr, sub} typed arrays for its slot length;
// score.js places them on the timeline. Pure math, deterministic seeds.
import { RATE, ERA, FADE, midiHz, softSat, clampS, atk, ksPluck, bellAdd, bowed, drumHit, noiseTable, BELL } from './synth.js';

// --- 0-3.5s intro: mysterious museum chime + caliper click -------------------
export function eraIntro(L) {
  const wet = new Float32Array(L), mono = new Float32Array(L);
  // High suspended chime: two soft bell partials breathing in.
  const chime = bellAdd(L, [[midiHz(81), 0.2, 1.4], [midiHz(88) * 1.002, 0.1, 1.0],
    [midiHz(74), 0.14, 1.8]]);
  for (let i = 0; i < L; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (3.5 - t) / 0.6));
    wet[i] += 0.16 * env * chime[i] * (0.7 + 0.3 * Math.sin(t * 2.1));
  }
  // Low D2 museum-room drone.
  const dw = (Math.PI * 2 * midiHz(26)) / RATE;
  for (let i = 0; i < L; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 1.4) * Math.min(1, Math.max(0, (3.5 - t) / 0.4));
    wet[i] += 0.13 * env * (Math.sin(dw * i) + 0.3 * Math.sin(2 * dw * i));
  }
  // Caliper click at 1.55s (the R=62 lock): dry wood-metal tick.
  const st = Math.round(1.55 * RATE);
  const nz = noiseTable(512, 0xc41);
  for (let i = 0; i < 900 && st + i < L; i++) {
    const t = i / RATE;
    mono[st + i] += 0.4 * (nz[i & 511] * 0.6 + Math.sin((Math.PI * 2 * 2400) * i / RATE) * 0.5)
      * Math.exp(-t / 0.008) * atk(i, 0.2);
  }
  // A second softer tick as the epigraph lands (1.9s).
  const st2 = Math.round(1.9 * RATE);
  for (let i = 0; i < 700 && st2 + i < L; i++) {
    const t = i / RATE;
    mono[st2 + i] += 0.2 * nz[(i + 137) & 511] * Math.exp(-t / 0.01) * atk(i, 0.2);
  }
  return { mon: mono, wet };
}

// --- 3.5-9s Sahara: frame drum + bone flute ----------------------------------
export function eraSahara(L) {
  const mon = new Float32Array(L), wet = new Float32Array(L);
  // Frame-drum pulse on every beat (0.5s), with an accent every 4th.
  for (let b = 0; b < 11; b++) {
    const st = b * 22050;
    if (st >= L) break;
    const hit = drumHit(Math.min(L - st, Math.round(0.6 * RATE)),
      b % 4 === 0 ? 130 : 108, 52, 0.16, b % 4 === 0 ? 0.5 : 0.3, 0x5a1 + b);
    const amp = (b % 4 === 0 ? 0.5 : 0.32) * (b === 8 ? 1.25 : 1);   // accent at the wheel reveal
    for (let i = 0; i < hit.length; i++) mon[st + i] += amp * hit[i] * atk(i, 0.3);
  }
  // Bone flute: breathy sine with vibrato and noise breath, sparse notes.
  const notes = [[0.5, 62], [1.5, 65], [2.5, 69], [3.5, 67], [4.5, 62]];
  for (const [bt, midi] of notes) {
    const st = Math.round(bt * RATE), len = Math.min(L - st, Math.round(1.1 * RATE));
    if (len <= 0) continue;
    const f = midiHz(midi);
    const w = (Math.PI * 2 * f) / RATE;
    const nz = noiseTable(1024, 0xfb0 + midi);
    for (let i = 0; i < len; i++) {
      const t = i / RATE;
      const vib = 1 + 0.006 * Math.sin(5.4 * i / RATE + midi);
      const env = Math.min(1, t / 0.14) * Math.min(1, Math.max(0, (1.1 - t) / 0.3));
      const breath = nz[(st + i) & 1023] * 0.05 * env;
      wet[st + i] += 0.14 * env * (Math.sin(w * vib * i) + 0.3 * Math.sin(2 * w * i) + breath);
    }
  }
  return { mon, wet };
}

// --- 9-14.5s Han: bronze bianzhong chimes ------------------------------------
export function eraHan(L) {
  const wet = new Float32Array(L), mon = new Float32Array(L);
  // Bianzhong: inharmonic bronze bells on beats 1 and 3.5, D pentatonic.
  const bells = [[0.0, 57], [1.75, 62], [3.5, 69], [4.5, 64]];
  for (const [bt, midi] of bells) {
    const st = Math.round(bt * RATE), len = Math.min(L - st, Math.round(2.4 * RATE));
    if (len <= 0) continue;
    const f = midiHz(midi);
    const s = bellAdd(len, [[f, 0.3, 1.1], [f * 2.76, 0.14, 0.5], [f * 5.4, 0.06, 0.25]]);
    for (let i = 0; i < len; i++) {
      const t = i / RATE;
      wet[st + i] += 0.2 * atk(i, 0.4) * Math.exp(-t / 0.9) * s[i];
    }
  }
  // The seismoscope's bronze ball drop at 2.4s: a bright glassy ping.
  const st = Math.round(2.4 * RATE), len = Math.min(L - st, Math.round(1.4 * RATE));
  const ping = bellAdd(len, [[midiHz(93), 0.3, 0.5], [midiHz(105) * 1.01, 0.16, 0.3], [midiHz(81), 0.2, 0.8]]);
  for (let i = 0; i < len; i++) mon[st + i] += 0.3 * atk(i, 0.2) * Math.exp(-i / RATE / 0.4) * ping[i];
  // Stone-room drone under everything.
  const dw = (Math.PI * 2 * midiHz(38)) / RATE;
  for (let i = 0; i < L; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 1.2) * Math.min(1, Math.max(0, (ERA - t) / 0.8));
    wet[i] += 0.09 * env * Math.sin(dw * i);
  }
  return { mon, wet };
}

// --- 14.5-20s Bada: guqin KS plucks + clapper (kept from the quartet) --------
export function eraGuqin(L) {
  const mon = new Float32Array(L), wet = new Float32Array(L);
  const plucks = [[0.0, 38], [1.0, 45], [2.5, 50], [3.0, 52], [4.0, 45], [5.0, 57]];
  for (let k = 0; k < plucks.length; k++) {
    const st = Math.round(plucks[k][0] * RATE), len = Math.min(L - st, Math.round(2.9 * RATE));
    if (len <= 0) continue;
    const s = ksPluck(len, 0x5100 + k * 977, 0.9965, 44, 0.55);
    const amp = 0.30 * (plucks[k][1] < 42 ? 1.3 : 1);
    for (let i = 0; i < len; i++) {
      const t = i / RATE, tail = Math.min(1, Math.max(0, (2.9 - t) / 0.4));
      mon[st + i] += amp * atk(i, FADE) * Math.exp(-t / 1.15) * tail * softSat(s[i] * 1.5);
    }
  }
  const nz = noiseTable(4096, 0x1111), bw = (Math.PI * 2 * 1200) / RATE;
  let lp = 0;
  for (let b = 0; b < 11; b++) {
    const st = b * 22050;
    if (st >= L) break;
    const len = Math.min(L - st, 2600);
    for (let i = 0; i < len; i++) {
      lp += (nz[(b * 91 + i) & 4095] - lp) * 0.35;
      mon[st + i] += 0.1 * (lp * 0.75 + Math.sin(bw * i) * 0.5) * Math.exp(-i / 120) * atk(i, 0.25);
    }
  }
  const dw = (Math.PI * 2 * midiHz(26)) / RATE;
  for (let i = 0; i < L; i++) {
    const t = i / RATE, env = Math.min(1, t / 1.8) * Math.min(1, Math.max(0, (ERA - t) / 1.2));
    wet[i] += 0.13 * env * (Math.sin(dw * i) + 0.3 * Math.sin(2 * dw * i));
  }
  return { mon, wet };
}

// --- 20-25.5s Ukiyoe: shamisen + taiko ---------------------------------------
export function eraUkiyoe(L) {
  const mon = new Float32Array(L), wet = new Float32Array(L);
  const strokes = [[0.0, 62], [0.25, 64], [0.5, 66], [1.0, 69], [1.75, 71], [2.0, 74],
    [2.5, 69], [3.0, 66], [3.25, 69], [4.0, 74], [4.5, 71], [5.0, 69], [5.5, 66]];
  for (let k = 0; k < strokes.length; k++) {
    const st = Math.round(strokes[k][0] * RATE), len = Math.min(L - st, Math.round(1.5 * RATE));
    if (len <= 0) continue;
    const s = ksPluck(len, 0x7200 + k * 613, 0.993, 20, 0.82);
    const snap = k % 3 === 0 ? 1 : 0.4;
    for (let i = 0; i < len; i++) {
      const t = i / RATE, tail = Math.min(1, Math.max(0, (1.5 - t) / 0.25));
      const nail = i < 110 ? (i / 110) * 0.55 * snap : 0;
      mon[st + i] += 0.25 * atk(i, FADE) * Math.exp(-t / 0.5) * tail * softSat(s[i] * (1.9 + nail));
    }
  }
  const nz = noiseTable(2048, 0x2a2a);
  for (const beat of [0, 0.75, 2.0, 2.75, 4.0, 4.75]) {
    const st = Math.round(beat * RATE), len = Math.min(L - st, Math.round(0.75 * RATE));
    for (let i = 0; i < len; i++) {
      const t = i / RATE, f = 55 + 35 * Math.exp(-t / 0.055);
      const body = Math.sin((Math.PI * 2 * f * i) / RATE) * Math.exp(-t / 0.17);
      wet[st + i] += 1.4 * (body + nz[(st + i) & 2047] * Math.exp(-t / 0.011) * 0.55) * atk(i, 0.4);
    }
  }
  return { mon, wet };
}

// --- 25.5-31s Impasto: bowed strings + celesta -------------------------------
export function eraImpasto(L) {
  const wet = new Float32Array(L);
  const chords = [[0.0, [50, 57, 62, 66]], [2.0, [52, 57, 64]], [4.0, [50, 57, 62, 69]]];
  for (let c = 0; c < chords.length; c++) {
    const st = Math.round(chords[c][0] * RATE), len = Math.min(L - st, Math.round(3.4 * RATE));
    const notes = chords[c][1];
    const hold = c === chords.length - 1 ? len / RATE : 3.0;
    for (let v = 0; v < notes.length; v++) {
      const s = bowed(len, midiHz(notes[v]), 1 + (v % 2 ? 0.003 : -0.003), 5.2, v * 1.9);
      for (let i = 0; i < len; i++) {
        const t = i / RATE, env = Math.min(1, t / 0.4) * Math.min(1, Math.max(0, (hold - t) / 0.55));
        wet[st + i] += 0.135 * env * softSat(s[i]);
      }
    }
  }
  const celeste = new Float32Array(L), pat = [69, 74, 76, 78, 81, 78, 76, 74];
  for (let e = 0; e < 44; e++) {
    const st = Math.round(e * 0.25 * RATE);
    if (st >= L) break;
    const f = midiHz(pat[(e + (e >> 3)) % 8]), len = Math.min(L - st, Math.round(0.8 * RATE));
    const s = bellAdd(len, [[f, 0.30, 0.34], [f * 2.76, 0.13, 0.18], [f * 5.4, 0.055, 0.1]]);
    for (let i = 0; i < len; i++) celeste[st + i] += s[i] * atk(i, 0.6);
  }
  const pedal = bowed(L, midiHz(50), 1, 4.6, 0.4);
  for (let i = 0; i < L; i++) {
    const t = i / RATE;
    wet[i] += 0.075 * Math.min(1, t / 1.2) * Math.min(1, Math.max(0, (ERA - t) / 0.8)) * pedal[i];
  }
  return { mon: celeste, wet };
}

// --- 31-36.5s Scope: analog theremin sine + Lissajous lock -------------------
export function eraScope(L) {
  const wet = new Float32Array(L), mon = new Float32Array(L);
  // Theremin: a gliding pure sine with slow portamento and vibrato — the
  // 1950 lab voice. It starts as a plain tone (the sine trace) and after the
  // "lock" (3.5s) gains a perfect fourth above (the 3:4 harmonic knot).
  const glide = (t) => {
    // D4 → F4 → A4 wander over the era
    const seg = clampS(t / ERA) * 4;
    const pts = [midiHz(62), midiHz(65), midiHz(69), midiHz(65), midiHz(62)];
    const i = Math.min(3, Math.floor(seg)), f = seg - i;
    return pts[i] + (pts[i + 1] - pts[i]) * f;
  };
  let ph = 0, ph4 = 0;
  for (let i = 0; i < L; i++) {
    const t = i / RATE;
    const f = glide(t);
    const w = (Math.PI * 2 * f) / RATE;
    ph += w * (1 + 0.004 * Math.sin(5.1 * t));
    ph4 += w * (4 / 3);
    const env = Math.min(1, t / 0.5) * Math.min(1, Math.max(0, (ERA - t) / 0.5));
    const lock = Math.min(1, Math.max(0, (t - 3.5) / 0.8));
    wet[i] += 0.13 * env * (Math.sin(ph) * (1 - lock * 0.4) + Math.sin(ph4) * lock * 0.6);
  }
  // Spark crackle while the pelican arcs sparks (1.7..4.5): filtered noise ticks.
  const nz = noiseTable(2048, 0x5c0);
  for (let i = 0; i < L; i++) {
    const t = i / RATE;
    if (t < 1.7 || t > 4.5) continue;
    const gate = nz[(i * 7) & 2047];
    if (gate > 0.985) mon[i] += 0.12 * gate * (nz[(i + 51) & 2047]);
  }
  // The LOCK confirmation: two bright beeps at 3.6s and 3.85s.
  for (const bt of [3.6, 3.85]) {
    const st = Math.round(bt * RATE), len = Math.min(L - st, Math.round(0.16 * RATE));
    for (let i = 0; i < len; i++) {
      const t = i / RATE;
      mon[st + i] += 0.22 * Math.sin((Math.PI * 2 * midiHz(88)) * i / RATE)
        * Math.exp(-t / 0.05) * atk(i, 0.3);
    }
  }
  return { mon, wet };
}

// --- 36.5-42s Sparse: FM arpeggio + sub-bass ---------------------------------
export function eraSparse(L) {
  const pl = new Float32Array(L), pr = new Float32Array(L);
  const scale = [62, 66, 69, 74, 76, 78, 81, 83], steps = Math.round(ERA / 0.125);
  for (let s = 0; s < steps; s++) {
    const st = Math.round(s * 0.125 * RATE), len = Math.min(L - st, Math.round(0.4 * RATE));
    if (len <= 0) continue;
    const f = midiHz(scale[(s * 3 + (s >> 2)) % 8]);
    const cw = (Math.PI * 2 * f) / RATE, mw = (Math.PI * 2 * f * 2) / RATE;
    const gl = s % 2 ? 0.87 : 1.13, gr = s % 2 ? 1.13 : 0.87;
    let mp = 0, cp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / RATE;
      mp += mw; cp += cw;
      const idx = 3 * Math.exp(-t / 0.085);
      const v = Math.round(Math.sin(cp + idx * Math.sin(mp)) * 6) / 6;
      const a = 0.13 * atk(i, FADE) * Math.exp(-t / 0.13) * v;
      pl[st + i] += a * gl; pr[st + i] += a * gr;
    }
  }
  const sub = new Float32Array(L);
  for (let b = 0; b < 11; b++) {
    const st = b * 22050;
    if (st >= L) break;
    const len = Math.min(L - st, Math.round(0.45 * RATE));
    const w = (Math.PI * 2 * midiHz(b % 4 === 3 ? 45 : 38)) / RATE;
    for (let i = 0; i < len; i++) sub[st + i] += 0.42 * Math.sin(w * i) * Math.exp(-i / RATE / 0.16) * atk(i, FADE);
  }
  return { pl, pr, sub };
}

// --- 42-48s finale: warm gallery chord → sea breeze + double bell ------------
export function eraFinale(L) {
  const wet = new Float32Array(L), mono = new Float32Array(L);
  // D add9 tutti, warm and resolving.
  const notes = [38, 50, 57, 66, 64, 69];
  for (let v = 0; v < notes.length; v++) {
    const s = bowed(L, midiHz(notes[v]), 1 + (v % 2 ? 0.0022 : -0.0022), 4.6, v * 2.3);
    for (let i = 0; i < L; i++) {
      const t = i / RATE;
      const env = Math.min(1, t / 0.6) * Math.min(1, Math.max(0, (6 - t) / 1.6));
      wet[i] += 0.1 * env * softSat(s[i]);
    }
  }
  // Sea breeze: slowly amplitude-modulated lowpassed noise, swelling in from
  // 45s (t=3 locally) as the window appears.
  const nz = noiseTable(8192, 0x5ea);
  let lp = 0, lp2 = 0;
  for (let i = 0; i < L; i++) {
    const t = i / RATE;
    lp += (nz[i & 8191] - lp) * 0.02;
    lp2 += (lp - lp2) * 0.05;
    const swell = Math.min(1, Math.max(0, (t - 2.6) / 1.2)) * (0.55 + 0.45 * Math.sin(t * 0.7 + 1.2));
    wet[i] += 0.3 * swell * lp2;
  }
  // Double bicycle bell at t=3.8 local (global 45.8): two strikes 0.28s apart.
  const bellLen = Math.round(1.6 * RATE);
  const bell = bellAdd(bellLen, [
    [BELL, 0.3, 0.35], [BELL * 2.7, 0.23, 0.22], [BELL * 5.4, 0.13, 0.13], [BELL * 8.1, 0.06, 0.08],
  ]);
  for (const off of [3.8, 4.08]) {
    const st = Math.round(off * RATE);
    for (let i = 0; i < bellLen && st + i < L; i++) {
      mono[st + i] += bell[i] * atk(i, 0.0002) * 2.6;
    }
  }
  return { mon: mono, wet };
}
