#!/usr/bin/env node
// Composes and renders the music for the holiday greeting Story: an original piece, synthesised here, so it carries NO
// licence or copyright from anyone else (nothing sampled, nothing downloaded).
//
//   node tools/make-greeting-music.mjs        writes brand/social/greeting/music/happy-holidays-music.wav (14 s, stereo, 44.1 kHz)
//
// Sound: a warm pad moving through D major 9 - B minor 9 - G major 7 - A - D major, a low root under each chord, and soft
// glockenspiel bells, all through a long hall reverb. The bells are placed on the video's own moments (see CUES, the same
// times as the timeline in tools/make-greeting-video.mjs): letters arriving, the rule, the emblem appearing, the three
// initiatives one by one, the emblem gliding into the logo, and the resolution when the name appears.
// Levelled to about -16 LUFS (social media loudness) with a true peak under -1.5 dB. Fully deterministic.
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SR = 44100, DUR = 14.0, N = Math.round(SR * DUR);
const TARGET_LUFS = -16, PEAK_LIMIT_DB = -1.5;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---- the score (seconds; MIDI note numbers, 69 = A4) --------------------------------------------------------------
const CHORDS = [
  { at: 0.0, to: 3.2, bass: 38, pad: [50, 57, 61, 64, 66] },        // D major 9
  { at: 3.2, to: 6.4, bass: 35, pad: [54, 57, 61, 62, 66] },        // B minor 9
  { at: 6.4, to: 10.0, bass: 43, pad: [50, 55, 59, 62, 66] },       // G major 7
  { at: 10.0, to: 11.3, bass: 45, pad: [52, 57, 59, 61, 64] },      // A (add 9): leads home
  { at: 11.3, to: 14.0, bass: 38, pad: [50, 57, 62, 64, 66, 69] },  // D major: home, with the name
];
const CUES = [   // [time, midi, velocity]
  [0.85, 81, .50], [1.20, 86, .45], [1.55, 90, .40], [1.90, 93, .32],            // the letters arriving
  [2.20, 88, .24], [2.32, 90, .22], [2.44, 93, .22],                              // the light passing over them
  [2.70, 85, .34],                                                                // the rule
  [6.50, 79, .50], [6.50, 86, .32],                                               // the emblem appears
  [7.40, 83, .52], [7.80, 86, .52], [8.20, 90, .56],                              // the three initiatives, one by one
  [10.20, 81, .30], [10.45, 85, .34], [10.70, 88, .40], [10.95, 93, .44],         // the emblem glides to the logo
  [11.30, 74, .50], [11.33, 81, .50], [11.36, 86, .50], [11.39, 90, .44], [11.42, 93, .34],   // the name appears: home
  [12.30, 88, .28], [12.90, 81, .26], [13.40, 78, .20],                           // the last light
];

// ---- voices ----------------------------------------------------------------------------------------------------------
const dryL = new Float64Array(N), dryR = new Float64Array(N), sendL = new Float64Array(N), sendR = new Float64Array(N);
const smooth = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
function addTo(start, samples, pan, dry, send) {   // samples: Float64Array; pan -1..1 (equal power)
  const a = Math.cos((pan + 1) * Math.PI / 4), b = Math.sin((pan + 1) * Math.PI / 4), s0 = Math.round(start * SR);
  for (let i = 0; i < samples.length; i++) {
    const k = s0 + i; if (k < 0 || k >= N) continue;
    dryL[k] += samples[i] * a * dry; dryR[k] += samples[i] * b * dry; sendL[k] += samples[i] * a * send; sendR[k] += samples[i] * b * send;
  }
}
function pad(start, dur, midi, amp, pan) {          // three slightly detuned voices of a soft, rounded tone, slow swell in and out
  const A = 1.1, R = 1.5, len = Math.round((dur + R) * SR), out = new Float64Array(len), f = hz(midi);
  for (const cents of [-7, 0, 7]) {
    const inc = 2 * Math.PI * f * Math.pow(2, cents / 1200) / SR; let ph = (midi * 1.7 + cents) % 6.28;
    for (let i = 0; i < len; i++) {
      const t = i / SR; let s = 0;
      for (let h = 1; h <= 6; h++) s += Math.sin(h * ph) / Math.pow(h, 2.1);
      ph += inc;
      const env = Math.min(smooth(t / A), t > dur ? smooth(1 - (t - dur) / R) : 1);
      out[i] += s * env * (1 + 0.06 * Math.sin(2 * Math.PI * 0.21 * t + midi)) / 3;
    }
  }
  let y = 0; for (let i = 0; i < len; i++) { y += (out[i] - y) * 0.15; out[i] = y * amp; }   // one-pole low-pass: warm, no edge
  addTo(start, out, pan, 1, 0.55);
}
function bass(start, dur, midi, amp) {
  const A = 0.5, R = 1.6, len = Math.round((dur + R) * SR), out = new Float64Array(len), inc = 2 * Math.PI * hz(midi) / SR; let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR, env = Math.min(smooth(t / A), t > dur ? smooth(1 - (t - dur) / R) : 1);
    out[i] = (Math.sin(ph) + 0.22 * Math.sin(2 * ph)) * env * amp; ph += inc;
  }
  addTo(start, out, 0, 1, 0.08);
}
function bell(start, midi, vel) {                    // glockenspiel: inharmonic partials, each dying away at its own speed
  const f = hz(midi), len = Math.round(5.5 * SR), out = new Float64Array(len), tilt = Math.pow(880 / f, 0.3);
  const partials = [[1, 1, 2.8], [2.756, .42, 1.4], [5.404, .18, .7], [8.933, .07, .35]];
  for (const [r, a, tau] of partials) {
    if (f * r > 14000) continue;
    const inc = 2 * Math.PI * f * r / SR, T = tau * tilt; let ph = 0;
    for (let i = 0; i < len; i++) { const t = i / SR; out[i] += Math.sin(ph) * a * Math.exp(-t / T) * Math.min(1, t / 0.003); ph += inc; }
  }
  const pan = Math.sin(midi * 2.4) * 0.45;
  addTo(start, out, pan, vel * 0.36, vel * 0.55);
}
for (const [i, c] of CHORDS.entries()) {
  const first = i === 0, len = c.to - c.at;
  c.pad.forEach((m, k) => pad(Math.max(0, c.at - (first ? 0 : 0.35)), len + (first ? 0 : 0.35) + 0.2, m, 0.050, ((k % 5) - 2) * 0.22));
  bass(c.at, len + 0.2, c.bass, 0.12);
}
for (const [t, m, v] of CUES) bell(t, m, v);

// ---- hall reverb (Freeverb: parallel combs into series all-passes), levelled against the bus feeding it ------------------
function reverb(inp, spread) {
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => ({ b: new Float32Array(n + spread), i: 0, s: 0 }));
  const aps = [556, 441, 341, 225].map((n) => ({ b: new Float32Array(n + spread), i: 0 }));
  const fb = 0.90, damp = 0.42, out = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    let y = 0; const x = inp[k] * 0.015;
    for (const c of combs) { const o = c.b[c.i]; c.s = o * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * fb; c.i = (c.i + 1) % c.b.length; y += o; }
    for (const a of aps) { const bo = a.b[a.i]; const o = -y + bo; a.b[a.i] = y + bo * 0.5; a.i = (a.i + 1) % a.b.length; y = o; }
    out[k] = y;
  }
  return out;
}
const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
const wetL = reverb(sendL, 0), wetR = reverb(sendR, 23);
const k = 1.0 * ((rms(sendL) + rms(sendR)) / 2) / ((rms(wetL) + rms(wetR)) / 2);
const mixL = new Float64Array(N), mixR = new Float64Array(N);
for (let i = 0; i < N; i++) {
  const t = i / SR, fade = smooth(t / 0.6) * smooth((DUR - t) / 1.6);          // swell in at the start, long fade out at the end
  mixL[i] = (dryL[i] + wetL[i] * k) * fade; mixR[i] = (dryR[i] + wetR[i] * k) * fade;
}

// ---- level to -16 LUFS, then keep the true peak under -1.5 dB --------------------------------------------------------
const wav = (L, R, gain) => {
  const buf = Buffer.alloc(44 + N * 4); buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) for (const [ch, S] of [[0, L], [1, R]]) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(Math.tanh(S[i] * gain) * 32767))), 44 + i * 4 + ch * 2);
  return buf;
};
const loudness = (file) => {   // integrated loudness (LUFS) and true peak (dBFS) of a file, by ffmpeg's EBU R128 meter
  const log = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -i "${file}" -af ebur128=peak=true -f null - 2>&1`], { encoding: 'utf8' });
  const summary = log.slice(log.lastIndexOf('Summary:'));
  const I = parseFloat(summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]), peak = parseFloat(summary.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
  if (!Number.isFinite(I) || !Number.isFinite(peak)) throw new Error('could not measure loudness');
  return { I, peak };
};
let gain = 1; const tmp = join(tmpdir(), 'greeting-music-measure.wav');
let I = 0, peak = 0;
for (let pass = 0; pass < 4; pass++) {
  writeFileSync(tmp, wav(mixL, mixR, gain));
  ({ I, peak } = loudness(tmp));
  if (Math.abs(I - TARGET_LUFS) < 0.4) break;
  gain *= Math.pow(10, (TARGET_LUFS - I) / 20);
}
if (peak > PEAK_LIMIT_DB) { gain *= Math.pow(10, (PEAK_LIMIT_DB - peak) / 20); writeFileSync(tmp, wav(mixL, mixR, gain)); }
mkdirSync(join(root, 'brand/social/greeting/music'), { recursive: true });
const file = join(root, 'brand/social/greeting/music/happy-holidays-music.wav');
writeFileSync(file, wav(mixL, mixR, gain));
console.log(`music: ${DUR}s stereo ${SR} Hz, ${CHORDS.length} chords, ${CUES.length} bells; integrated ${I.toFixed(1)} LUFS (target ${TARGET_LUFS}), true peak ${peak.toFixed(1)} dBFS (limit ${PEAK_LIMIT_DB}) -> ${file.replace(root + '/', '')}`);
