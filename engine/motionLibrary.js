// Reusable procedural skeletal Motion Clip JSON Library + dynamic blending

export const MOTION_CLIPS = {
  idle: {
    schema: 'motion.v1',
    id: 'idle',
    label: 'Idle Breathing',
    loop: true,
    duration: 2.4,
    tracks: {
      bodyBob: { amp: 2.6, freq: 0.42 },
      torsoTilt: { amp: 0.02, freq: 0.42 },
      headTilt: { amp: 0.04, freq: 0.28 },
      armSwingL: { base: 0.14, amp: 0.06, freq: 0.42 },
      armSwingR: { base: -0.14, amp: 0.06, freq: 0.42 },
      legSwing: { amp: 0, freq: 0 },
      mouthOpen: { amp: 0, freq: 0 },
      jitter: { amp: 0, freq: 0 },
    },
  },
  walk: {
    schema: 'motion.v1',
    id: 'walk',
    label: 'Walk Cycle',
    loop: true,
    duration: 0.95,
    tracks: {
      bodyBob: { amp: 7.5, freq: 2.1 },
      torsoTilt: { amp: 0.07, freq: 1.05 },
      headTilt: { amp: 0.05, freq: 2.1 },
      armSwingL: { base: 0.05, amp: 0.56, freq: 1.05 },
      armSwingR: { base: -0.05, amp: -0.56, freq: 1.05 },
      legSwing: { amp: 0.62, freq: 1.05 },
      mouthOpen: { amp: 0, freq: 0 },
      jitter: { amp: 0, freq: 0 },
      travelX: 68,
    },
  },
  run: {
    schema: 'motion.v1',
    id: 'run',
    label: 'Sprint / Run',
    loop: true,
    duration: 0.52,
    tracks: {
      bodyBob: { amp: 13.0, freq: 3.4 },
      torsoTilt: { amp: 0.18, freq: 1.7, offset: 0.16 },
      headTilt: { amp: 0.06, freq: 3.4 },
      armSwingL: { base: 0.25, amp: 0.95, freq: 1.7 },
      armSwingR: { base: -0.25, amp: -0.95, freq: 1.7 },
      legSwing: { amp: 0.98, freq: 1.7 },
      mouthOpen: { amp: 0.22, freq: 1.7 },
      jitter: { amp: 0, freq: 0 },
      travelX: 155,
    },
  },
  talk_gesture: {
    schema: 'motion.v1',
    id: 'talk_gesture',
    label: 'Talk & Gesture',
    loop: true,
    duration: 1.4,
    tracks: {
      bodyBob: { amp: 3.5, freq: 1.1 },
      torsoTilt: { amp: 0.05, freq: 0.7 },
      headTilt: { amp: 0.1, freq: 1.4 },
      armSwingL: { base: -0.35, amp: 0.28, freq: 1.6 },
      armSwingR: { base: -0.9, amp: 0.45, freq: 1.9 },
      legSwing: { amp: 0.04, freq: 0.7 },
      mouthOpen: { amp: 0.75, freq: 4.4 },
      jitter: { amp: 0, freq: 0 },
    },
  },
  fear_tremble: {
    schema: 'motion.v1',
    id: 'fear_tremble',
    label: 'Fear & Tremble',
    loop: true,
    duration: 0.65,
    tracks: {
      bodyBob: { amp: 2.0, freq: 5.5 },
      torsoTilt: { amp: 0.05, freq: 4.2, offset: -0.06 },
      headTilt: { amp: 0.08, freq: 3.5 },
      armSwingL: { base: -0.68, amp: 0.14, freq: 6.0 },
      armSwingR: { base: 0.68, amp: 0.14, freq: 6.0 },
      legSwing: { amp: 0.08, freq: 5.0 },
      mouthOpen: { amp: 0.48, freq: 3.2 },
      jitter: { amp: 2.8, freq: 24.0 },
    },
  },
  surprise: {
    schema: 'motion.v1',
    id: 'surprise',
    label: 'Surprise Recoil',
    loop: false,
    duration: 1.1,
    tracks: {
      bodyBob: { amp: 14.0, freq: 1.4 },
      torsoTilt: { amp: 0.14, freq: 1.2, offset: -0.1 },
      headTilt: { amp: 0.12, freq: 1.2 },
      armSwingL: { base: -1.15, amp: 0.26, freq: 1.5 },
      armSwingR: { base: 1.15, amp: 0.26, freq: 1.5 },
      legSwing: { amp: 0.2, freq: 1.5 },
      mouthOpen: { amp: 0.92, freq: 0.9 },
      jitter: { amp: 1.1, freq: 14.0 },
    },
  },
  look_around: {
    schema: 'motion.v1',
    id: 'look_around',
    label: 'Look Around',
    loop: true,
    duration: 2.8,
    tracks: {
      bodyBob: { amp: 2.8, freq: 0.5 },
      torsoTilt: { amp: 0.08, freq: 0.36 },
      headTilt: { amp: 0.2, freq: 0.36 },
      armSwingL: { base: 0.22, amp: 0.12, freq: 0.5 },
      armSwingR: { base: -0.22, amp: 0.12, freq: 0.5 },
      legSwing: { amp: 0, freq: 0 },
      mouthOpen: { amp: 0, freq: 0 },
      jitter: { amp: 0.4, freq: 8.0 },
      lookSweep: { amp: 1.0, freq: 0.36 },
    },
  },
  doc_emphasis: {
    schema: 'motion.v1',
    id: 'doc_emphasis',
    label: 'Documentary Pointer',
    loop: true,
    duration: 2.0,
    tracks: {
      bodyBob: { amp: 2.0, freq: 0.6 },
      torsoTilt: { amp: 0.03, freq: 0.5 },
      headTilt: { amp: 0.06, freq: 0.65 },
      armSwingL: { base: 0.16, amp: 0.08, freq: 0.6 },
      armSwingR: { base: -1.18, amp: 0.24, freq: 1.2 },
      legSwing: { amp: 0, freq: 0 },
      mouthOpen: { amp: 0.55, freq: 3.1 },
      jitter: { amp: 0, freq: 0 },
    },
  },
};

export function listMotionClips() {
  return Object.values(MOTION_CLIPS);
}

/**
 * Blend two motion clips dynamically according to overlay weight (0..1) and mood intensity.
 */
export function blendMotions(baseId = 'idle', overlayId = 'idle', intensity = 0.5) {
  const base = MOTION_CLIPS[baseId] || MOTION_CLIPS.idle;
  const over = MOTION_CLIPS[overlayId] || MOTION_CLIPS.idle;
  const w = Math.max(0, Math.min(1, Number(intensity) || 0));
  const lerp = (a, b) => a * (1 - w) + b * w;
  const blended = {};
  const keys = ['bodyBob', 'torsoTilt', 'headTilt', 'armSwingL', 'armSwingR', 'legSwing', 'mouthOpen', 'jitter'];
  for (const k of keys) {
    const ba = base.tracks[k] || { base: 0, amp: 0, freq: 0, offset: 0 };
    const ov = over.tracks[k] || { base: 0, amp: 0, freq: 0, offset: 0 };
    blended[k] = {
      base: lerp(ba.base || 0, ov.base || 0),
      amp: lerp(ba.amp || 0, ov.amp || 0),
      freq: lerp(ba.freq || 0, ov.freq || 0) || ba.freq || ov.freq || 0,
      offset: lerp(ba.offset || 0, ov.offset || 0),
    };
  }
  return {
    schema: 'motion.blend.v1',
    base: base.id,
    overlay: over.id,
    intensity: w,
    tracks: blended,
    travelX: lerp(base.tracks.travelX || 0, over.tracks.travelX || 0),
  };
}
