// Emotion Blender + 3-Tier Procedural Movement Engine (up to 2,000 variants per clip)
// 100% offline, deterministic PRNG, bounded 512-entry LRU cache (8GB RAM safe).

import { LruCache, mulberry32, range } from './prng.js';

export const VARIANTS_PER_CLIP = 2000;

export const MOTION_TIERS = {
  micro_face_idle: {
    id: 'micro_face_idle',
    tier: 'A',
    label: 'Tier A — Micro / Face & Idle',
    clips: ['idle', 'look_around', 'blink_breathe', 'skeptic_nod'],
  },
  locomotion_body: {
    id: 'locomotion_body',
    tier: 'B',
    label: 'Tier B — Locomotion / Body',
    clips: ['walk', 'run', 'turn_reveal', 'crouch_sneak'],
  },
  action_reaction: {
    id: 'action_reaction',
    tier: 'C',
    label: 'Tier C — Action / Reaction & Gesture',
    clips: ['talk_gesture', 'open_hand_plea', 'point_callout', 'doc_emphasis', 'fear_tremble', 'surprise'],
  },
};

export const EMOTIONS = {
  joy: {
    schema: 'emotion.v1',
    id: 'joy',
    label: 'Joy / Warmth',
    micro: { browLift: 3.5, browAngle: -0.08, eyeOpen: 1.05, pupilScale: 1.08, mouthShape: 'smile', blush: 0.28, eyelidDrop: 0.08 },
    secondary: { headTiltOffset: -0.04, breathRate: 1.12, shoulderLift: -2, blinkRate: 0.95 },
  },
  anger: {
    schema: 'emotion.v1',
    id: 'anger',
    label: 'Anger / Confront',
    micro: { browLift: -4.2, browAngle: 0.34, eyeOpen: 0.88, pupilScale: 0.82, mouthShape: 'frown', blush: 0.14, eyelidDrop: 0.24 },
    secondary: { headTiltOffset: 0.05, breathRate: 1.38, shoulderLift: 4, blinkRate: 0.65 },
  },
  sadness: {
    schema: 'emotion.v1',
    id: 'sadness',
    label: 'Sadness / Empathy',
    micro: { browLift: 1.5, browAngle: -0.28, eyeOpen: 0.74, pupilScale: 1.0, mouthShape: 'frown', blush: 0.06, eyelidDrop: 0.34 },
    secondary: { headTiltOffset: 0.1, breathRate: 0.78, shoulderLift: -4, blinkRate: 0.72 },
  },
  fear: {
    schema: 'emotion.v1',
    id: 'fear',
    label: 'Fear / Dread',
    micro: { browLift: 5.2, browAngle: -0.22, eyeOpen: 1.24, pupilScale: 0.64, mouthShape: 'tremble', blush: 0, eyelidDrop: 0 },
    secondary: { headTiltOffset: -0.06, breathRate: 1.65, shoulderLift: 6, blinkRate: 1.35 },
  },
  shock: {
    schema: 'emotion.v1',
    id: 'shock',
    label: 'Shock / Gasp',
    micro: { browLift: 6.4, browAngle: -0.1, eyeOpen: 1.3, pupilScale: 0.6, mouthShape: 'shock_o', blush: 0.05, eyelidDrop: 0 },
    secondary: { headTiltOffset: -0.1, breathRate: 1.8, shoulderLift: 7, blinkRate: 0.4 },
  },
  smugness: {
    schema: 'emotion.v1',
    id: 'smugness',
    label: 'Smugness / Knowing',
    micro: { browLift: 2.0, browAngle: 0.14, eyeOpen: 0.76, pupilScale: 0.96, mouthShape: 'smirk', blush: 0.12, eyelidDrop: 0.3 },
    secondary: { headTiltOffset: -0.09, breathRate: 0.92, shoulderLift: 1, blinkRate: 0.78 },
  },
  skepticism: {
    schema: 'emotion.v1',
    id: 'skepticism',
    label: 'Skepticism / Doubt',
    micro: { browLift: 1.8, browAngle: 0.22, browAsym: 4.5, eyeOpen: 0.84, pupilScale: 0.92, mouthShape: 'skeptic', blush: 0, eyelidDrop: 0.22 },
    secondary: { headTiltOffset: 0.08, breathRate: 0.95, shoulderLift: 2, blinkRate: 0.8 },
  },
  urgency: {
    schema: 'emotion.v1',
    id: 'urgency',
    label: 'Urgency / Breaking',
    micro: { browLift: -2.0, browAngle: 0.2, eyeOpen: 1.12, pupilScale: 0.88, mouthShape: 'ah', blush: 0.04, eyelidDrop: 0.06 },
    secondary: { headTiltOffset: 0.03, breathRate: 1.48, shoulderLift: 5, blinkRate: 1.12 },
  },
  calm_focus: {
    schema: 'emotion.v1',
    id: 'calm_focus',
    label: 'Calm Focus / Narrator',
    micro: { browLift: 0.5, browAngle: 0.02, eyeOpen: 0.98, pupilScale: 1.0, mouthShape: 'composed', blush: 0.08, eyelidDrop: 0.06 },
    secondary: { headTiltOffset: 0, breathRate: 1.0, shoulderLift: 0, blinkRate: 0.85 },
  },
};

export const MOTION_CLIPS = {
  // Tier A — Micro / Face & Idle
  idle: {
    schema: 'motion.v1',
    id: 'idle',
    tier: 'micro_face_idle',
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
  look_around: {
    schema: 'motion.v1',
    id: 'look_around',
    tier: 'micro_face_idle',
    label: 'Look Around',
    loop: true,
    duration: 2.8,
    tracks: {
      bodyBob: { amp: 2.8, freq: 0.5 },
      torsoTilt: { amp: 0.08, freq: 0.36 },
      headTilt: { amp: 0.18, freq: 0.36 },
      armSwingL: { base: 0.22, amp: 0.12, freq: 0.5 },
      armSwingR: { base: -0.22, amp: 0.12, freq: 0.5 },
      legSwing: { amp: 0, freq: 0 },
      mouthOpen: { amp: 0, freq: 0 },
      jitter: { amp: 0.35, freq: 8.0 },
      lookSweep: { amp: 1.0, freq: 0.36 },
    },
  },
  blink_breathe: {
    schema: 'motion.v1',
    id: 'blink_breathe',
    tier: 'micro_face_idle',
    label: 'Soft Blink & Breathe',
    loop: true,
    duration: 3.1,
    tracks: {
      bodyBob: { amp: 3.2, freq: 0.35 },
      torsoTilt: { amp: 0.015, freq: 0.35 },
      headTilt: { amp: 0.03, freq: 0.25 },
      armSwingL: { base: 0.1, amp: 0.04, freq: 0.35 },
      armSwingR: { base: -0.1, amp: 0.04, freq: 0.35 },
      legSwing: { amp: 0, freq: 0 },
      mouthOpen: { amp: 0, freq: 0 },
      jitter: { amp: 0, freq: 0 },
    },
  },
  skeptic_nod: {
    schema: 'motion.v1',
    id: 'skeptic_nod',
    tier: 'micro_face_idle',
    label: 'Skeptical Head Nod',
    loop: true,
    duration: 2.1,
    tracks: {
      bodyBob: { amp: 2.0, freq: 0.48 },
      torsoTilt: { amp: 0.03, freq: 0.48, offset: -0.04 },
      headTilt: { amp: 0.12, freq: 0.95 },
      armSwingL: { base: -0.32, amp: 0.08, freq: 0.48 },
      armSwingR: { base: -0.78, amp: 0.14, freq: 0.95 },
      legSwing: { amp: 0, freq: 0 },
      mouthOpen: { amp: 0.08, freq: 0.95 },
      jitter: { amp: 0, freq: 0 },
    },
  },
  // Tier B — Locomotion / Body
  walk: {
    schema: 'motion.v1',
    id: 'walk',
    tier: 'locomotion_body',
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
    tier: 'locomotion_body',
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
  turn_reveal: {
    schema: 'motion.v1',
    id: 'turn_reveal',
    tier: 'locomotion_body',
    label: 'Turn & Reveal',
    loop: false,
    duration: 1.5,
    tracks: {
      bodyBob: { amp: 5.5, freq: 0.9 },
      torsoTilt: { amp: 0.1, freq: 0.85 },
      headTilt: { amp: 0.14, freq: 0.85 },
      armSwingL: { base: -0.24, amp: 0.25, freq: 0.85 },
      armSwingR: { base: -0.82, amp: 0.32, freq: 1.1 },
      legSwing: { amp: 0.26, freq: 0.85 },
      mouthOpen: { amp: 0.2, freq: 0.9 },
      jitter: { amp: 0, freq: 0 },
      lookSweep: { amp: 0.85, freq: 0.65 },
    },
  },
  crouch_sneak: {
    schema: 'motion.v1',
    id: 'crouch_sneak',
    tier: 'locomotion_body',
    label: 'Crouch / Sneak',
    loop: true,
    duration: 1.35,
    tracks: {
      bodyBob: { amp: 5.0, freq: 1.5, offset: -10 },
      torsoTilt: { amp: 0.06, freq: 0.75, offset: 0.22 },
      headTilt: { amp: 0.06, freq: 0.75, offset: -0.1 },
      armSwingL: { base: -0.45, amp: 0.22, freq: 0.75 },
      armSwingR: { base: -0.35, amp: -0.22, freq: 0.75 },
      legSwing: { amp: 0.44, freq: 0.75 },
      mouthOpen: { amp: 0, freq: 0 },
      jitter: { amp: 0.5, freq: 9.0 },
      travelX: 34,
    },
  },
  // Tier C — Action / Reaction & Gesture
  talk_gesture: {
    schema: 'motion.v1',
    id: 'talk_gesture',
    tier: 'action_reaction',
    label: 'Talk & Gesture',
    loop: true,
    duration: 1.4,
    tracks: {
      bodyBob: { amp: 3.5, freq: 1.1 },
      torsoTilt: { amp: 0.05, freq: 0.7 },
      headTilt: { amp: 0.1, freq: 1.4 },
      armSwingL: { base: -0.35, amp: 0.28, freq: 1.6 },
      armSwingR: { base: -0.92, amp: 0.45, freq: 1.9 },
      legSwing: { amp: 0.04, freq: 0.7 },
      mouthOpen: { amp: 0.75, freq: 4.4 },
      jitter: { amp: 0, freq: 0 },
      openHand: true,
    },
  },
  open_hand_plea: {
    schema: 'motion.v1',
    id: 'open_hand_plea',
    tier: 'action_reaction',
    label: 'Cocotoon Open-Hand Plea',
    loop: true,
    duration: 1.8,
    tracks: {
      bodyBob: { amp: 4.2, freq: 0.9 },
      torsoTilt: { amp: 0.06, freq: 0.65, offset: 0.08 },
      headTilt: { amp: 0.1, freq: 0.95 },
      armSwingL: { base: -0.82, amp: 0.22, freq: 1.1 },
      armSwingR: { base: -1.16, amp: 0.34, freq: 1.3 },
      legSwing: { amp: 0.05, freq: 0.6 },
      mouthOpen: { amp: 0.68, freq: 3.6 },
      jitter: { amp: 0, freq: 0 },
      openHand: true,
    },
  },
  point_callout: {
    schema: 'motion.v1',
    id: 'point_callout',
    tier: 'action_reaction',
    label: 'Point Callout',
    loop: true,
    duration: 1.6,
    tracks: {
      bodyBob: { amp: 2.6, freq: 0.75 },
      torsoTilt: { amp: 0.04, freq: 0.6, offset: 0.06 },
      headTilt: { amp: 0.07, freq: 0.8 },
      armSwingL: { base: 0.12, amp: 0.08, freq: 0.6 },
      armSwingR: { base: -1.48, amp: 0.14, freq: 1.8 },
      legSwing: { amp: 0, freq: 0 },
      mouthOpen: { amp: 0.62, freq: 3.8 },
      jitter: { amp: 0, freq: 0 },
      openHand: true,
    },
  },
  doc_emphasis: {
    schema: 'motion.v1',
    id: 'doc_emphasis',
    tier: 'action_reaction',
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
      openHand: true,
    },
  },
  fear_tremble: {
    schema: 'motion.v1',
    id: 'fear_tremble',
    tier: 'action_reaction',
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
    tier: 'action_reaction',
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
      openHand: true,
    },
  },
};

const variantCache = new LruCache(512);

export function listMotionClips() {
  return Object.values(MOTION_CLIPS);
}

export function listMotionTiers() {
  return {
    variantsPerClip: VARIANTS_PER_CLIP,
    totalVariantCapacity: Object.keys(MOTION_CLIPS).length * VARIANTS_PER_CLIP,
    tiers: Object.values(MOTION_TIERS),
  };
}

export function listEmotions() {
  return Object.values(EMOTIONS);
}

export function getMotionCacheStats() {
  return variantCache.stats();
}

/**
 * Procedurally synthesize 1 of 2,000 deterministic parameterized variants for any motion clip.
 */
export function synthesizeMotionVariant(baseId = 'idle', variantSeed = 1, overrides = {}) {
  const base = MOTION_CLIPS[baseId] || MOTION_CLIPS.idle;
  const seed = Math.max(1, Math.min(VARIANTS_PER_CLIP, Math.floor(Number(variantSeed) || 1)));
  const cacheKey = `${base.id}:${seed}:${JSON.stringify(overrides || {})}`;
  const cached = variantCache.get(cacheKey);
  if (cached) return cached;

  const rng = mulberry32(seed * 48271 + base.id.length * 997 + base.id.charCodeAt(0) * 131);
  const params = {
    strideLength: Number(overrides.strideLength ?? range(rng, 0.78, 1.28, 2)),
    cadence: Number(overrides.cadence ?? range(rng, 0.75, 1.32, 2)),
    weight: Number(overrides.weight ?? range(rng, 0.7, 1.35, 2)),
    bounce: Number(overrides.bounce ?? range(rng, 0.72, 1.35, 2)),
    overshoot: Number(overrides.overshoot ?? range(rng, 0.0, 0.28, 2)),
    followThrough: Number(overrides.followThrough ?? range(rng, 0.05, 0.35, 2)),
    ikFkBlend: Number(overrides.ikFkBlend ?? range(rng, 0.2, 0.9, 2)),
  };

  const tracks = {};
  for (const [k, tr] of Object.entries(base.tracks)) {
    if (typeof tr === 'number') {
      tracks[k] = Number((tr * params.strideLength).toFixed(2));
    } else if (typeof tr === 'boolean') {
      tracks[k] = tr;
    } else {
      const ampMult = k === 'bodyBob' ? params.bounce : k === 'legSwing' ? params.strideLength : (k === 'armSwingL' || k === 'armSwingR') ? (0.85 + params.followThrough) : params.weight;
      tracks[k] = {
        base: Number(((tr.base || 0) * (1 + params.overshoot * 0.2)).toFixed(3)),
        amp: Number(((tr.amp || 0) * ampMult).toFixed(3)),
        freq: Number(((tr.freq || 0) * params.cadence).toFixed(3)),
        offset: Number((tr.offset || 0).toFixed(3)),
      };
    }
  }

  const variant = {
    schema: 'motion.variant.v2',
    id: `${base.id}_v${String(seed).padStart(4, '0')}`,
    baseClip: base.id,
    tier: base.tier,
    seed,
    loop: base.loop,
    duration: Number((base.duration / Math.max(0.5, params.cadence)).toFixed(2)),
    params,
    tracks,
  };
  variantCache.set(cacheKey, variant);
  return variant;
}

/**
 * Blend two motion clips dynamically according to overlay weight (0..1) and mood intensity.
 * Preserved for backward compatibility with existing callers.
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
    openHand: Boolean(base.tracks.openHand || over.tracks.openHand),
    travelX: lerp(base.tracks.travelX || 0, over.tracks.travelX || 0),
  };
}

/**
 * Combine a 2,000-seed motion variant with an overlay clip + Emotion Blender layer.
 */
export function blendEmotionAndMotion(baseId = 'idle', overlayId = 'idle', emotionId = 'calm_focus', intensity = 0.45, variantSeed = 1, viewAngle = 'three_quarter') {
  const variant = synthesizeMotionVariant(baseId, variantSeed);
  const over = MOTION_CLIPS[overlayId] || MOTION_CLIPS.idle;
  const emotion = EMOTIONS[emotionId] || EMOTIONS.calm_focus;
  const w = Math.max(0, Math.min(1, Number(intensity) || 0));
  const lerp = (a, b) => a * (1 - w) + b * w;

  const tracks = {};
  const keys = ['bodyBob', 'torsoTilt', 'headTilt', 'armSwingL', 'armSwingR', 'legSwing', 'mouthOpen', 'jitter'];
  for (const k of keys) {
    const ba = variant.tracks[k] || { base: 0, amp: 0, freq: 0, offset: 0 };
    const ov = over.tracks[k] || { base: 0, amp: 0, freq: 0, offset: 0 };
    const secHead = k === 'headTilt' ? emotion.secondary.headTiltOffset : 0;
    const freqMult = k === 'bodyBob' ? emotion.secondary.breathRate : 1;
    tracks[k] = {
      base: Number(lerp(ba.base || 0, ov.base || 0).toFixed(3)),
      amp: Number(lerp(ba.amp || 0, ov.amp || 0).toFixed(3)),
      freq: Number(((lerp(ba.freq || 0, ov.freq || 0) || ba.freq || ov.freq || 0) * freqMult).toFixed(3)),
      offset: Number((lerp(ba.offset || 0, ov.offset || 0) + secHead).toFixed(3)),
    };
  }
  tracks.openHand = Boolean(variant.tracks.openHand || over.tracks.openHand);
  if (variant.tracks.lookSweep || over.tracks.lookSweep) {
    tracks.lookSweep = variant.tracks.lookSweep || over.tracks.lookSweep;
  }

  return {
    schema: 'motion_emotion.v2',
    variantId: variant.id,
    baseClip: variant.baseClip,
    overlayClip: over.id,
    tier: variant.tier,
    variantSeed: variant.seed,
    viewAngle: ['front', 'three_quarter', 'profile'].includes(viewAngle) ? viewAngle : 'three_quarter',
    emotion,
    params: variant.params,
    tracks,
    intensity: w,
  };
}
