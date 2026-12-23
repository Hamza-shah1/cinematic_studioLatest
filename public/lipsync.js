// Pure Browser JS Lip-Sync Engine (100% Offline, Zero Python)
// Exact 1:1 port of lipsync.py: 12 Hz RMS loudness normalization -> rest / MBP / E / O / A
// Plus FV/viseme text fallback supporting all 6 mouth shapes from skills.md.

export const LIPSYNC_HZ = 12;
export const VISEME_SHAPES = ['rest', 'MBP', 'FV', 'E', 'O', 'A'];

/**
 * Compute mouth shape timeline directly from normalized PCM Float32 samples.
 * Matches lipsync.py thresholds:
 *   < 0.08 * max -> "rest"
 *   < 0.18 * max -> "MBP"
 *   < 0.40 * max -> "E"
 *   < 0.60 * max -> "O"
 *   >= 0.60 * max -> "A"
 */
export function computeLipSyncFromSamples(samples, sampleRate, hz = LIPSYNC_HZ) {
  if (!samples || !samples.length || !sampleRate) return [];
  const step = Math.max(1, Math.floor(sampleRate / hz));
  const rms = [];
  let maxRms = 0;

  for (let i = 0; i < samples.length; i += step) {
    const end = Math.min(samples.length, i + step);
    let sumSq = 0;
    const count = end - i;
    for (let j = i; j < end; j += 1) {
      const v = samples[j];
      sumSq += v * v;
    }
    const r = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rms.push(r);
    if (r > maxRms) maxRms = r;
  }

  const m = maxRms || 1;
  return rms.map((v, idx) => {
    const mouth = v < 0.08 * m
      ? 'rest'
      : v < 0.18 * m
        ? 'MBP'
        : v < 0.40 * m
          ? 'E'
          : v < 0.60 * m
            ? 'O'
            : 'A';
    return { time: Number((idx / hz).toFixed(3)), mouth };
  });
}

/**
 * Decode any local browser audio File/Blob (.wav, .mp3, .ogg, .m4a) via Web Audio API.
 */
export async function analyzeAudioFileLipSync(file, hz = LIPSYNC_HZ) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) throw new Error('Web Audio API is unavailable in this browser.');
  const buf = await file.arrayBuffer();
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(buf);
    const chCount = decoded.numberOfChannels;
    const len = decoded.length;
    const mono = new Float32Array(len);
    for (let c = 0; c < chCount; c += 1) {
      const data = decoded.getChannelData(c);
      for (let i = 0; i < len; i += 1) {
        mono[i] += data[i] / chCount;
      }
    }
    const cues = computeLipSyncFromSamples(mono, decoded.sampleRate, hz);
    return {
      schema: 'lipsync.v1',
      hz,
      duration: Number(decoded.duration.toFixed(3)),
      fileName: file.name || 'voice.wav',
      cues,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Lightweight deterministic text-to-viseme generator (12 Hz max swaps/sec)
 * supporting all 6 mouth shapes from skills.md: rest, MBP, FV, E, O, A.
 */
export function textToLipSync(text, durationSec = 4, hz = LIPSYNC_HZ) {
  const clean = String(text || '').trim().toLowerCase();
  const totalSlots = Math.max(1, Math.round(Math.max(0.5, durationSec) * hz));
  if (!clean) return [{ time: 0, mouth: 'rest' }];

  const chars = clean.replace(/[^a-z\s,.!?]/g, '');
  const cues = [];
  for (let i = 0; i < totalSlots; i += 1) {
    const ratio = i / totalSlots;
    const ch = chars[Math.floor(ratio * chars.length)] || ' ';
    let mouth = 'rest';
    if (' \t,.!?'.includes(ch)) mouth = 'rest';
    else if ('mbp'.includes(ch)) mouth = 'MBP';
    else if ('fv'.includes(ch)) mouth = 'FV';
    else if ('ouqw'.includes(ch)) mouth = 'O';
    else if ('a'.includes(ch)) mouth = 'A';
    else mouth = 'E';
    cues.push({ time: Number((i / hz).toFixed(3)), mouth });
  }
  return cues;
}

/**
 * Sample active mouth shape at timestamp t (seconds) with optional looping.
 */
export function sampleLipSyncAt(cues, t, loop = true) {
  if (!Array.isArray(cues) || !cues.length) return 'rest';
  const last = cues[cues.length - 1].time || 0;
  const effT = loop && last > 0 ? (t % (last + 1 / LIPSYNC_HZ)) : Math.max(0, t);
  let lo = 0;
  let hi = cues.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].time <= effT) lo = mid + 1;
    else hi = mid - 1;
  }
  return cues[Math.max(0, hi)]?.mouth || 'rest';
}
