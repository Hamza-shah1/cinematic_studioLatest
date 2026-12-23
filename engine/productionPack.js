// Offline 2D Cartoon Production Pack Engine
// Reads measured shot stats & blueprints from the user-supplied skills.md + JSON/CSV packs:
//   - Video 1 (soft-shaded drama): 23.976 fps, 260 shots, median 1.71s, 71% static
//   - Video 2 (bold-outline comedy): 25.0 fps, 114 shots, median 1.94s, 68% static
// 100% offline, lazy-loaded & cached in RAM with zero external API calls.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_DIR = path.join(__dirname, '..', 'public', 'assets', 'aistudio');

const PACK_FILES = {
  drama: 'video1_shots_0e4cfe39.json',
  comedy: 'video2_shots_e0ecfb80.json',
};

export const ART_STYLE_MODES = {
  soft: {
    id: 'soft',
    label: 'Soft Drama (2.5px cel)',
    outlineWidthAt400: 2.5,
    outlineScale: 0.72,
    celShade: true,
    skinShadowFactor: 0.8,
    angularJaw: false,
    palettes: ['warm_indoor', 'blue_night'],
    defaultFps: 23.976,
    medianShotSec: 1.71,
  },
  bold: {
    id: 'bold',
    label: 'Bold Comedy (6px flat)',
    outlineWidthAt400: 6.0,
    outlineScale: 1.42,
    celShade: false,
    skinShadowFactor: 1.0,
    angularJaw: true,
    palettes: ['pastel_teal', 'saturated_costume'],
    defaultFps: 25.0,
    medianShotSec: 1.94,
  },
};

export const PARALLAX_RULES = {
  bg: 0.4,
  mid: 1.0,
  char: 1.0,
  fg: 1.4,
};

export const MOTION_TIMING_RULES = {
  blinkIntervalSec: [2.0, 5.0],
  blinkDurationFrames: 3,
  breathScaleY: [1.0, 1.015],
  breathPeriodSec: 3.0,
  gestureFrames: { anticipation: 4, main: 8, settle: 6 },
  walkCycle: { keyPoses: ['contact', 'down', 'pass', 'up'], framesPerTwoSteps: 24 },
  react: { holdFrames: 6, headRecoilPx: 10 },
  lipSync: { maxSwapsPerSec: 12, shapes: ['rest', 'MBP', 'FV', 'E', 'O', 'A'] },
};

const packCache = new Map();

function loadPack(key) {
  const normalized = key === 'comedy' || key === 'video2' || key === 'bold_comedy' ? 'comedy' : 'drama';
  if (packCache.has(normalized)) return packCache.get(normalized);
  const filePath = path.join(ASSETS_DIR, PACK_FILES[normalized]);
  if (!fs.existsSync(filePath)) return null;
  try {
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const pack = {
      key: normalized,
      video: data.video,
      artStyle: normalized === 'comedy' ? 'bold' : 'soft',
      stats: data.stats || {},
      shots: Array.isArray(data.shots) ? data.shots : [],
    };
    packCache.set(normalized, pack);
    return pack;
  } catch {
    return null;
  }
}

export function getProductionPackSummary() {
  const drama = loadPack('drama');
  const comedy = loadPack('comedy');
  return {
    schema: 'production_pack.v1',
    loaded: {
      drama: Boolean(drama),
      comedy: Boolean(comedy),
    },
    artStyles: ART_STYLE_MODES,
    parallax: PARALLAX_RULES,
    timings: MOTION_TIMING_RULES,
    profiles: {
      soft_drama: drama ? {
        id: 'soft_drama',
        label: 'Video 1 · Soft-Shaded Drama',
        artStyle: 'soft',
        fps: drama.stats.fps,
        totalShots: drama.stats.shots,
        medianShotSec: drama.stats.median_shot_sec,
        staticPct: drama.stats.camera_pct?.static ?? 71,
        framing_pct: drama.stats.framing_pct,
        angle_pct: drama.stats.angle_pct,
        camera_pct: drama.stats.camera_pct,
        action_pct: drama.stats.action_pct,
        exposure_cadence_pct: drama.stats.frames_between_drawing_changes_pct,
        sets: Array.from(new Set(drama.shots.map((s) => s.set).filter(Boolean))),
      } : null,
      bold_comedy: comedy ? {
        id: 'bold_comedy',
        label: 'Video 2 · Bold-Outline Comedy',
        artStyle: 'bold',
        fps: comedy.stats.fps,
        totalShots: comedy.stats.shots,
        medianShotSec: comedy.stats.median_shot_sec,
        staticPct: comedy.stats.camera_pct?.static ?? 68,
        framing_pct: comedy.stats.framing_pct,
        angle_pct: comedy.stats.angle_pct,
        camera_pct: comedy.stats.camera_pct,
        action_pct: comedy.stats.action_pct,
        exposure_cadence_pct: comedy.stats.frames_between_drawing_changes_pct,
        sets: Array.from(new Set(comedy.shots.map((s) => s.set).filter(Boolean))),
      } : null,
    },
  };
}

export function queryProductionShots(profile = 'drama', { offset = 0, limit = 24, framing = '', set = '', camera = '' } = {}) {
  const pack = loadPack(profile);
  if (!pack) return { profile, total: 0, stats: {}, items: [] };
  const fNorm = String(framing || '').trim().toLowerCase();
  const sNorm = String(set || '').trim().toLowerCase();
  const cNorm = String(camera || '').trim().toLowerCase();
  const filtered = pack.shots.filter((sh) => {
    if (fNorm && String(sh.framing || '').toLowerCase() !== fNorm) return false;
    if (sNorm && !String(sh.set || '').toLowerCase().includes(sNorm)) return false;
    if (cNorm && !(Array.isArray(sh.camera) ? sh.camera : [sh.camera]).some((c) => String(c || '').toLowerCase() === cNorm)) return false;
    return true;
  });
  const safeOffset = Math.max(0, Number(offset) || 0);
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 24));
  return {
    profile: pack.key,
    artStyle: pack.artStyle,
    total: filtered.length,
    stats: pack.stats,
    items: filtered.slice(safeOffset, safeOffset + safeLimit),
  };
}

/**
 * Map a real shot entry's camera[] array onto our studio's camera track ID + exact shift/zoom bounds.
 */
export function mapShotCamera(shot) {
  const cams = Array.isArray(shot?.camera) ? shot.camera : ['static'];
  const primary = cams[0] || 'static';
  let trackId = 'static';
  if (cams.includes('zoom_in') && cams.includes('pan_left')) trackId = 'whip_pan';
  else if (primary === 'zoom_in') trackId = 'push_in';
  else if (primary === 'zoom_out') trackId = 'pull_out';
  else if (primary === 'pan_left' || primary === 'pan_right' || primary === 'tilt_up' || primary === 'tilt_down') trackId = 'slow_pan';
  else trackId = 'static';

  return {
    trackId,
    raw: cams,
    scaleEnd: Number(shot?.scale_end ?? 1.0),
    shiftXPct: Number(shot?.shift_x_pct ?? 0),
    shiftYPct: Number(shot?.shift_y_pct ?? 0),
  };
}

/**
 * Select a measured shot beat from the reference video matching an action/mood role.
 * Keeps editorial rhythm authentic (~71% drama / ~68% comedy static cuts, inserts, reactions).
 */
export function pickReferenceBeat(profile = 'soft_drama', idx = 0, hintAction = '') {
  if (profile === 'balanced') return null;
  const pack = loadPack(profile === 'bold_comedy' ? 'comedy' : 'drama');
  if (!pack || !pack.shots.length) return null;

  const usable = pack.shots.filter((s) => s.framing !== 'graphic' && s.duration >= 0.6 && s.duration <= 6.5);
  const pool = hintAction
    ? usable.filter((s) => String(s.action || '') === hintAction)
    : usable;
  const src = pool.length ? pool : usable;
  const chosen = src[(idx * 7 + 3) % src.length];
  if (!chosen) return null;

  const cam = mapShotCamera(chosen);
  return {
    profile: pack.key,
    artStyle: pack.artStyle,
    shotRef: chosen.shot,
    set: chosen.set,
    framing: chosen.framing || 'medium',
    angle: chosen.angle || 'eye_level',
    action: chosen.action || 'talk',
    motionLevel: chosen.motion_level || 'medium',
    refDuration: Number(chosen.duration || pack.stats.median_shot_sec || 1.8),
    camera: cam.trackId,
    rawCamera: cam.raw,
    scaleEnd: cam.scaleEnd,
    shiftXPct: cam.shiftXPct,
    shiftYPct: cam.shiftYPct,
    exposureHold: (idx % 4 === 3) ? 2 : 1, // Matches ~70–73% 1f, ~25% 2f exposure cadence
  };
}

/**
 * Parse a custom CSV shot list (matching video1_shots.csv / video2_shots.csv format).
 */
export function parseShotCsv(csvText) {
  const lines = String(csvText || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) throw new Error('CSV needs a header row and at least one shot row.');
  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxOf = (k) => headers.indexOf(k);
  const shots = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const get = (k, fallback = '') => {
      const idx = idxOf(k);
      return idx >= 0 && cols[idx] !== undefined ? cols[idx] : fallback;
    };
    const camStr = get('camera', 'static');
    shots.push({
      shot: Number(get('shot', i)) || i,
      start: Number(get('start', 0)) || 0,
      end: Number(get('end', 0)) || 0,
      duration: Math.max(0.25, Number(get('duration', 1.8)) || 1.8),
      camera: camStr.split('+').map((c) => c.trim()).filter(Boolean),
      scale_end: Number(get('scale_end', 1.0)) || 1.0,
      shift_x_pct: Number(get('shift_x_pct', 0)) || 0,
      shift_y_pct: Number(get('shift_y_pct', 0)) || 0,
      motion_level: get('motion_level', 'medium'),
      set: get('set', 'custom'),
      framing: get('framing', 'medium'),
      angle: get('angle', 'eye_level'),
      action: get('action', 'talk'),
    });
  }
  const staticCount = shots.filter((s) => s.camera.includes('static')).length;
  const durations = shots.map((s) => s.duration).sort((a, b) => a - b);
  const mid = Math.floor(durations.length / 2);
  const median = durations.length ? (durations.length % 2 ? durations[mid] : (durations[mid - 1] + durations[mid]) / 2) : 0;
  return {
    total: shots.length,
    medianShotSec: Number(median.toFixed(2)),
    staticPct: Math.round((staticCount / Math.max(1, shots.length)) * 100),
    shots,
  };
}
