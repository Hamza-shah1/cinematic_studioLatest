// Rule-based Environment Generator + Story-to-Timeline Auto-Director
import { pickReferenceBeat } from './productionPack.js';

export const ENVIRONMENTS = {
  // Cartoon environments
  village_sunny: { id: 'village_sunny', style: 'cartoon', label: 'Sunny Village', skyTop: '#38bdf8', skyBot: '#fef3c7', hill: '#4ade80', mid: '#22c55e', ground: '#ca8a04', accent: '#f97316', defaultParticle: 'dust', props: ['hut', 'tree', 'path'] },
  jungle_clearing: { id: 'jungle_clearing', style: 'cartoon', label: 'Jungle Clearing', skyTop: '#0ea5e9', skyBot: '#bbf7d0', hill: '#15803d', mid: '#166534', ground: '#3f6212', accent: '#facc15', defaultParticle: 'fireflies', props: ['vines', 'canopy', 'rocks'] },
  school_yard: { id: 'school_yard', style: 'cartoon', label: 'School Veranda', skyTop: '#60a5fa', skyBot: '#dbeafe', hill: '#65a30d', mid: '#d97706', ground: '#b45309', accent: '#ef4444', defaultParticle: 'rain', props: ['school', 'pillars', 'steps'] },
  river_bridge: { id: 'river_bridge', style: 'cartoon', label: 'Moonlit Bridge', skyTop: '#1e3a8a', skyBot: '#38bdf8', hill: '#0f766e', mid: '#115e59', ground: '#1d4ed8', accent: '#fde047', defaultParticle: 'fireflies', props: ['bridge', 'water', 'moon'] },
  // Horror environments
  foggy_forest: { id: 'foggy_forest', style: 'horror', label: 'Foggy Forest', skyTop: '#020617', skyBot: '#1e293b', hill: '#0f172a', mid: '#090d16', ground: '#0b1116', accent: '#dc2626', defaultParticle: 'fog', props: ['dead_trees', 'mist', 'moon'] },
  abandoned_hallway: { id: 'abandoned_hallway', style: 'horror', label: 'Abandoned Hall', skyTop: '#05070c', skyBot: '#1c1917', hill: '#18181b', mid: '#27272a', ground: '#0f0f12', accent: '#f43f5e', defaultParticle: 'dust', props: ['pillars', 'flicker_lamp', 'doors'] },
  storm_graveyard: { id: 'storm_graveyard', style: 'horror', label: 'Stormy Courtyard', skyTop: '#030712', skyBot: '#1f2937', hill: '#111827', mid: '#0b0f17', ground: '#090c12', accent: '#38bdf8', defaultParticle: 'rain', props: ['iron_fence', 'stones', 'lightning'] },
  dim_attic: { id: 'dim_attic', style: 'horror', label: 'Dim Attic', skyTop: '#0c0a09', skyBot: '#292524', hill: '#1c1917', mid: '#171412', ground: '#0c0a09', accent: '#eab308', defaultParticle: 'dust', props: ['window_beams', 'crates'] },
  // Documentary environments
  hq_dusk: { id: 'hq_dusk', style: 'documentary', label: 'Tech Campus Dusk', skyTop: '#09111f', skyBot: '#1e3a5f', hill: '#0f172a', mid: '#1e293b', ground: '#0b1120', accent: '#10b981', defaultParticle: 'dust', props: ['glass_hq', 'water_mirror', 'grid'] },
  newsroom_desk: { id: 'newsroom_desk', style: 'documentary', label: 'Broadcast Stage', skyTop: '#060a12', skyBot: '#111827', hill: '#0f172a', mid: '#1e293b', ground: '#090d16', accent: '#38bdf8', defaultParticle: 'none', props: ['desk', 'screens', 'spotlight'] },
  trading_floor: { id: 'trading_floor', style: 'documentary', label: 'Market Floor', skyTop: '#16070a', skyBot: '#450a0a', hill: '#1f0b0e', mid: '#0f172a', ground: '#09090b', accent: '#ef4444', defaultParticle: 'sparks', props: ['ticker_wall', 'grid', 'desks'] },
  archive_map: { id: 'archive_map', style: 'documentary', label: 'Archive Grid', skyTop: '#05080f', skyBot: '#0f2537', hill: '#0c1a28', mid: '#16293d', ground: '#09111c', accent: '#fbbf24', defaultParticle: 'dust', props: ['map_grid', 'rings'] },
};

const MOOD_RULES = [
  { mood: 'horror_fear', words: ['ghost', 'dark', 'shadow', 'scream', 'blood', 'dead', 'haunt', 'bhoot', 'dar', 'raat', 'whisper', 'grave', 'monster', 'fear', 'horror', 'creep'], motion: 'fear_tremble', overlay: 'look_around', camera: 'handheld_shake', particle: 'fog', transition: 'dip_to_black' },
  { mood: 'storm', words: ['rain', 'storm', 'thunder', 'lightning', 'baarish', 'toofan', 'cloud', 'umbrella', 'chhatri', 'wet'], motion: 'walk', overlay: 'fear_tremble', camera: 'slow_pan', particle: 'rain', transition: 'crossfade' },
  { mood: 'action_chase', words: ['run', 'chase', 'escape', 'bhaag', 'crash', 'drop', 'plunge', 'panic', 'sprint', 'attack', 'knock'], motion: 'run', overlay: 'surprise', camera: 'whip_pan', particle: 'sparks', transition: 'cut' },
  { mood: 'surprise_reveal', words: ['sudden', 'magic', 'shock', 'achanak', 'jadui', 'stunned', 'reveal', 'discovered', 'surge', 'exploded', 'giant'], motion: 'surprise', overlay: 'talk_gesture', camera: 'push_in', particle: 'fireflies', transition: 'crossfade' },
  { mood: 'data_brief', words: ['percent', 'billion', 'trillion', 'revenue', 'stock', 'board', 'ceo', 'vote', 'market', 'signature', 'petition', 'day', 'november', '2026', 'data', 'report'], motion: 'doc_emphasis', overlay: 'talk_gesture', camera: 'focus_lock', particle: 'none', transition: 'cut' },
  { mood: 'joy_finale', words: ['happy', 'smile', 'laugh', 'khushi', 'friend', 'win', 'return', 'comeback', 'sunrise', 'moral', 'seekh', 'together', 'safe'], motion: 'talk_gesture', overlay: 'idle', camera: 'orbit_parallax', particle: 'fireflies', transition: 'crossfade' },
];

export function analyzeLineMood(line, style = 'cartoon') {
  const lower = String(line || '').toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const rule of MOOD_RULES) {
    let score = 0;
    for (const w of rule.words) {
      if (lower.includes(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = rule;
    }
  }
  if (!best) {
    if (style === 'horror') return MOOD_RULES[0];
    if (style === 'documentary') return { mood: 'editorial', motion: 'doc_emphasis', overlay: 'idle', camera: 'slow_pan', particle: 'dust', transition: 'crossfade' };
    return { mood: 'story_calm', motion: 'talk_gesture', overlay: 'idle', camera: 'slow_pan', particle: 'dust', transition: 'crossfade' };
  }
  return best;
}

function pickEnvironment(style, mood, idx) {
  const envList = Object.values(ENVIRONMENTS).filter((e) => e.style === style);
  if (style === 'cartoon') {
    if (mood === 'storm') return ENVIRONMENTS.school_yard;
    if (mood === 'surprise_reveal') return ENVIRONMENTS.river_bridge;
    if (mood === 'horror_fear') return ENVIRONMENTS.jungle_clearing;
    return envList[idx % envList.length];
  }
  if (style === 'horror') {
    if (mood === 'storm') return ENVIRONMENTS.storm_graveyard;
    if (mood === 'action_chase') return ENVIRONMENTS.abandoned_hallway;
    return envList[idx % envList.length];
  }
  if (mood === 'action_chase') return ENVIRONMENTS.trading_floor;
  if (mood === 'data_brief') return ENVIRONMENTS.newsroom_desk;
  if (mood === 'joy_finale') return ENVIRONMENTS.hq_dusk;
  return envList[idx % envList.length];
}

function detectSpeaker(line) {
  const m = String(line || '').match(/^([A-Za-z][A-Za-z0-9 .'-]{1,22}):\s*(.+)$/);
  if (m) return { speaker: m[1].trim(), text: m[2].trim() };
  return { speaker: '', text: String(line || '').trim() };
}

function estimateSeconds(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(4.0, Math.min(11.0, Math.round((words / 2.25 + 1.8) * 10) / 10));
}

function escapeAttr(val) {
  return String(val ?? '').replace(/\\/g, '').replace(/"/g, "'").replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Story-to-Timeline Auto-Director: converts raw script text into structured
 * Scene JSON blueprints AND a Studio-compatible script.txt using local rules only.
 */
export function autoDirectScript(rawText, vault, options = {}, bgVault = null) {
  const style = ['cartoon', 'horror', 'documentary', 'shorts'].includes(options.style) ? options.style : 'cartoon';
  const aspect = options.aspect === '9:16' || style === 'shorts' ? '9:16' : '16:9';
  const title = String(options.title || `Auto ${style.charAt(0).toUpperCase() + style.slice(1)} Story`).trim();
  const lang = options.lang === 'ur' ? 'ur' : 'en';
  const ramSafe = Boolean(options.ramSafe);
  const projectType = style === 'cartoon' || style === 'shorts' ? 'kids' : style;
  const docLayout = ['none', 'callout', 'split', 'evidence', 'map_pin'].includes(options.docLayout) ? options.docLayout : (style === 'documentary' ? 'callout' : 'none');
  const paceProfile = ['balanced', 'soft_drama', 'bold_comedy'].includes(options.paceProfile)
    ? options.paceProfile
    : (style === 'cartoon' ? 'soft_drama' : style === 'shorts' ? 'bold_comedy' : 'balanced');
  const artStyleOpt = ['auto', 'soft', 'bold'].includes(options.artStyle) ? options.artStyle : 'auto';

  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('---') && !l.startsWith('title:') && !l.startsWith('type:') && !l.startsWith('lang:'));

  if (!lines.length) {
    throw new Error('Please enter at least one story line or paragraph to auto-direct.');
  }

  const castLead = vault.findByStyleAndRole(style, style === 'cartoon' ? 'hero_kid' : style === 'horror' ? 'survivor' : style === 'shorts' ? 'creator_host' : 'founder', 0);
  const castSupport = vault.findByStyleAndRole(style, style === 'cartoon' ? 'sage' : style === 'horror' ? 'apparition' : style === 'shorts' ? 'explainer' : 'analyst', 1);
  const castThird = vault.findByStyleAndRole(style, style === 'cartoon' ? 'bully' : style === 'horror' ? 'shadow_figure' : 'journalist', 2);
  const castPool = [castLead, castSupport, castThird];

  const speakerSideMap = new Map();
  const cappedLines = lines.slice(0, 16);
  for (const rl of cappedLines) {
    const det = detectSpeaker(rl);
    if (det.speaker && !speakerSideMap.has(det.speaker)) {
      speakerSideMap.set(det.speaker, speakerSideMap.size % 2 === 0 ? 'left' : 'right');
    }
  }
  const isConversation = speakerSideMap.size > 1;

  const scenesJson = [];
  const scriptBlocks = [`---\ntitle: ${title}\ntype: ${projectType}\nlang: ${lang}\n---`];
  let cursor = 0;

  cappedLines.forEach((rawLine, idx) => {
    const { speaker, text } = detectSpeaker(rawLine);
    const analysis = analyzeLineMood(text, style === 'shorts' ? 'documentary' : style);
    const env = pickEnvironment(style === 'shorts' ? 'documentary' : style, analysis.mood, idx);
    const bgSeed = bgVault ? bgVault.matchForText(text, style) : null;
    const primaryActor = castPool[idx % castPool.length];
    const speakerName = speaker || primaryActor.shortName;
    if (!speakerSideMap.has(speakerName)) {
      speakerSideMap.set(speakerName, speakerSideMap.size % 2 === 0 ? 'left' : 'right');
    }
    const assignedSide = isConversation ? speakerSideMap.get(speakerName) : 'center';
    const secondaryActor = idx % 2 === 1 && aspect === '16:9' ? castPool[(idx + 1) % castPool.length] : null;
    const actionHint = analysis.mood === 'surprise_reveal' ? 'react'
      : analysis.mood === 'action_chase' ? 'body_action'
        : analysis.mood === 'horror_fear' ? 'react'
          : (speaker ? 'talk' : 'idle_or_establish');
    const refBeat = pickReferenceBeat(paceProfile, idx, actionHint);
    const baseEstDur = estimateSeconds(text);
    const duration = aspect === '9:16'
      ? Math.max(2.2, Math.round(baseEstDur * 0.65 * 10) / 10)
      : (refBeat ? Math.max(2.0, Math.min(8.5, Math.round((baseEstDur * 0.68 + refBeat.refDuration * 0.32) * 10) / 10)) : baseEstDur);
    const intensity = analysis.mood === 'action_chase' || analysis.mood === 'horror_fear' || style === 'shorts' ? 0.65 : 0.35;
    const particle = ramSafe && env.defaultParticle === 'rain' ? 'rain' : (analysis.particle !== 'none' ? analysis.particle : env.defaultParticle);
    // Respect locked-camera-first rule from measured video1 (71% static) & video2 (68% static)
    const camera = style === 'shorts' && idx === 0
      ? 'jump_pulse'
      : (refBeat ? refBeat.camera : (analysis.mood === 'story_calm' || analysis.mood === 'editorial' ? 'static' : analysis.camera));
    const resolvedArtStyle = artStyleOpt !== 'auto'
      ? artStyleOpt
      : (refBeat ? refBeat.artStyle : (style === 'documentary' ? 'soft' : 'soft'));
    const framing = refBeat?.framing || (secondaryActor ? 'wide' : 'medium');
    const angle = refBeat?.angle || 'eye_level';
    const scaleEnd = refBeat?.scaleEnd ?? (camera === 'push_in' ? 1.16 : camera === 'pull_out' ? 0.94 : 1.0);
    const shiftXPct = refBeat?.shiftXPct ?? 0;
    const shiftYPct = refBeat?.shiftYPct ?? 0;
    const exposureHold = refBeat?.exposureHold ?? 1;
    const shotLabel = `${bgSeed ? bgSeed.name : env.label} · ${framing.replace(/_/g, ' ')} · ${camera.replace(/_/g, ' ')}`;
    const fxId = style === 'horror' ? 'horror_noir' : style === 'documentary' ? 'doc_editorial' : style === 'shorts' ? 'shorts_punch' : 'cartoon_vibrant';

    const emotionByMood = {
      horror_fear: 'fear',
      storm: 'urgency',
      action_chase: 'urgency',
      surprise_reveal: 'shock',
      data_brief: 'calm_focus',
      joy_finale: 'joy',
      editorial: 'calm_focus',
      story_calm: 'joy',
    };
    const emotion = emotionByMood[analysis.mood] || (style === 'horror' ? 'fear' : style === 'documentary' ? 'calm_focus' : 'joy');
    const viewCycle = ['three_quarter', 'front', 'three_quarter', 'profile'];
    const viewAngle = style === 'documentary' ? (idx % 2 === 0 ? 'front' : 'three_quarter') : viewCycle[idx % viewCycle.length];
    const motionVariantSeed = ((idx * 173 + text.length * 19 + 7) % 2000) + 1;

    const sceneSpec = {
      schema: 'scene.v2',
      id: `s${String(idx + 1).padStart(3, '0')}`,
      start: Math.round(cursor * 100) / 100,
      duration,
      style,
      artStyle: resolvedArtStyle,
      paceProfile,
      framing,
      angle,
      scaleEnd,
      shiftXPct,
      shiftYPct,
      exposureHold,
      shotRef: refBeat?.shotRef || null,
      aspect,
      mood: analysis.mood,
      emotion,
      viewAngle,
      environment: env.id,
      bgSeed: bgSeed?.id || null,
      particle,
      camera,
      transition: camera === 'static' ? 'cut' : analysis.transition,
      docLayout,
      fxPreset: fxId,
      actors: [
        {
          id: primaryActor.id,
          name: speakerName,
          slot: secondaryActor ? assignedSide : (speakerSideMap.size > 1 ? assignedSide : 'center'),
          motion: analysis.motion,
          overlay: analysis.overlay,
          motionVariantSeed,
          emotion,
          viewAngle,
          blend: intensity,
        },
        ...(secondaryActor
          ? [{
              id: secondaryActor.id,
              name: secondaryActor.shortName,
              slot: assignedSide === 'left' ? 'right' : 'left',
              motion: 'idle',
              overlay: 'look_around',
              motionVariantSeed: ((motionVariantSeed + 311) % 2000) + 1,
              emotion: style === 'horror' ? 'skepticism' : 'calm_focus',
              viewAngle: 'three_quarter',
              blend: 0.25,
            }]
          : []),
      ],
      narration: text,
      lowRam: ramSafe,
    };
    scenesJson.push(sceneSpec);
    cursor += duration;

    const tagVars = [
      `env="${escapeAttr(env.id)}"`,
      `style="${style}"`,
      `artStyle="${resolvedArtStyle}"`,
      `aspect="${aspect}"`,
      `mood="${escapeAttr(analysis.mood)}"`,
      `camera="${escapeAttr(camera)}"`,
      `framing="${escapeAttr(framing)}"`,
      `angle="${escapeAttr(angle)}"`,
      `scaleEnd="${scaleEnd}"`,
      `shiftXPct="${shiftXPct}"`,
      `shiftYPct="${shiftYPct}"`,
      `exposureHold="${exposureHold}"`,
      `particle="${escapeAttr(particle)}"`,
      `motion="${escapeAttr(analysis.motion)}"`,
      `overlay="${escapeAttr(analysis.overlay)}"`,
      `blend="${intensity}"`,
      `actor="${escapeAttr(primaryActor.id)}"`,
      ...(secondaryActor ? [`actor2="${escapeAttr(secondaryActor.id)}"`] : []),
      ...(bgSeed ? [`bgSeed="${escapeAttr(bgSeed.id)}"`] : []),
      `speaker="${escapeAttr(speakerName)}"`,
      `slot="${escapeAttr(sceneSpec.actors[0].slot)}"`,
      `label="${escapeAttr(shotLabel)}"`,
      `docLayout="${docLayout}"`,
      `fxPreset="${fxId}"`,
      `emotion="${escapeAttr(emotion)}"`,
      `viewAngle="${escapeAttr(viewAngle)}"`,
      `motionVariantSeed="${motionVariantSeed}"`,
      `lowRam="${ramSafe ? '1' : '0'}"`,
      `headline="${escapeAttr(text.length > 62 ? text.slice(0, 62) + '…' : text)}"`,
    ];
    scriptBlocks.push(`[procedural_stage ${tagVars.join(' ')}]\n${text}`);
  });

  return {
    title,
    style,
    artStyle: artStyleOpt,
    paceProfile,
    aspect,
    projectType,
    lang,
    ramSafe,
    docLayout,
    totalDuration: Math.round(cursor * 100) / 100,
    cast: castPool.map((c) => ({ id: c.id, name: c.name, role: c.role, style: c.style, artStyle: c.artStyle })),
    scenes: scenesJson,
    scriptText: scriptBlocks.join('\n\n') + '\n',
  };
}
