import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CharacterVault, generateCharacterBlueprint, getCharacterCacheStats } from './engine/characterFactory.js';
import { BackgroundVault, generateBackgroundBlueprint, getBackgroundCacheStats, BG_CATEGORIES } from './engine/backgroundVault.js';
import { listMotionClips, listMotionTiers, listEmotions, synthesizeMotionVariant, blendMotions, blendEmotionAndMotion, getMotionCacheStats } from './engine/motionLibrary.js';
import { listCameraTracks, BEZIER_PRESETS, autoFrameCamera } from './engine/cameraLibrary.js';
import { listFxPresets, listLutPresets, sanitizeFxStack } from './engine/fxPipeline.js';
import { ENVIRONMENTS, autoDirectScript } from './engine/sceneEngine.js';
import { getProductionPackSummary, queryProductionShots, parseShotCsv } from './engine/productionPack.js';
import { ExportQueue } from './engine/exportQueue.js';

const characterVault = new CharacterVault(5000);
const backgroundVault = new BackgroundVault(5000);
const exportQueue = new ExportQueue();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STUDIO_ROOT = __dirname;
const TEMPLATES_DIR = path.join(STUDIO_ROOT, 'templates');
const LIBRARY_DIR = path.join(STUDIO_ROOT, 'library');
const PUBLIC_DIR = path.join(STUDIO_ROOT, 'public');
const GSAP_PATH = path.join(STUDIO_ROOT, 'node_modules', 'gsap', 'dist', 'gsap.min.js');

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

// ---------------------------------------------------------------------------
// Constants ported from core/script_parser.py, core/planner.py,
// core/template_registry.py, core/caption_engine.py
// ---------------------------------------------------------------------------
const VALID_TYPES = new Set(['documentary', 'horror', 'kids']);
const VALID_LANGS = new Set(['en', 'ur']);
const FOOTAGE_TAGS = new Set(['footage', 'clip', 'video', 'broll']);
const STILL_TAGS = new Set(['still', 'image', 'photo']);
const MOTIONS = ['push-in', 'pull-out', 'pan-left', 'pan-right'];
const DEFAULT_TEMPLATE_BY_TYPE = {
  documentary: 'photo_parallax',
  horror: 'dark_still',
  kids: 'story_page',
};
const PLAYBOOK_DEFAULTS = {
  documentary: { lut: 'warm_doc', caption_style: 'clean_documentary', transition: 'cut', music: 'calm_01' },
  horror: { lut: 'teal_orange', caption_style: 'boxed', transition: 'dip_to_black', music: 'dark_01' },
  kids: { lut: 'clean_neutral', caption_style: 'bold_pop', transition: 'crossfade', music: 'playful_01' },
};
const STOPWORDS_EN = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of',
  'with', 'by', 'from', 'is', 'was', 'are', 'were', 'be', 'been', 'it', 'its',
  'this', 'that', 'these', 'those', 'as', 'into', 'their', 'they', 'them', 'he', 'she',
]);
const STOPWORDS_UR = new Set([
  'اور', 'کا', 'کی', 'کے', 'کو', 'میں', 'سے', 'پر', 'ہے', 'ہیں', 'تھا', 'تھی', 'تھے',
  'یہ', 'وہ', 'ایک', 'جو', 'کہ', 'بھی', 'ہی', 'تو', 'نے', 'اس', 'ان', 'کر', 'ہو',
]);
const CAPTION_STYLES = {
  clean_documentary: { font: 'Inter', size: 42, primary: '&H00FFFFFF', outline_col: '&H00000000', back: '&H00000000', bold: 0, outline: 2, border_style: 1, align: 2, caps: false },
  bold_pop: { font: 'Inter', size: 50, primary: '&H0000E5FF', outline_col: '&H00000000', back: '&H00000000', bold: 1, outline: 3, border_style: 1, align: 2, caps: false },
  karaoke: { font: 'Inter', size: 46, primary: '&H0000E5FF', outline_col: '&H00111111', back: '&H00000000', bold: 1, outline: 2, border_style: 1, align: 2, caps: false },
  boxed: { font: 'Inter', size: 42, primary: '&H00FFFFFF', outline_col: '&H00000000', back: '&H66000000', bold: 0, outline: 1, border_style: 3, align: 2, caps: false },
  lower_third: { font: 'Inter', size: 38, primary: '&H00F8FAFC', outline_col: '&H000F172A', back: '&H800F172A', bold: 1, outline: 2, border_style: 3, align: 1, caps: false },
  mrbeast: { font: 'Inter', size: 58, primary: '&H00FFFFFF', outline_col: '&H00000000', back: '&H00000000', bold: 1, outline: 5, border_style: 1, align: 2, caps: true },
  hormozi: { font: 'Inter', size: 56, primary: '&H0038BDF8', outline_col: '&H00000000', back: '&H00000000', bold: 1, outline: 4, border_style: 1, align: 5, caps: true },
};
const TTS_VOICES = [
  'en_US-john-medium',
  'ur_PK-fasih-medium',
  'ur_PK-aegis_female-medium',
];

function sanitizeId(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'untitled-project';
}

// ---------------------------------------------------------------------------
// Template Registry (reads real templates/*/template.json from disk)
// ---------------------------------------------------------------------------
class TemplateRegistry {
  constructor(dir) {
    this.dir = dir;
    this.templates = new Map();
    this.reload();
  }

  reload() {
    this.templates.clear();
    if (!fs.existsSync(this.dir)) return;
    const entries = fs.readdirSync(this.dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const metaPath = path.join(this.dir, ent.name, 'template.json');
      const htmlPath = path.join(this.dir, ent.name, 'index.html');
      if (!fs.existsSync(metaPath) || !fs.existsSync(htmlPath)) continue;
      const data = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      const name = String(data.name || ent.name);
      this.templates.set(name, {
        name,
        dirName: ent.name,
        types: Array.isArray(data.types) ? data.types : ['all'],
        min_duration: Number(data.min_duration ?? 2.0),
        max_duration: Number(data.max_duration ?? 15.0),
        default_transition: String(data.default_transition || 'cut'),
        variables: (Array.isArray(data.variables) ? data.variables : []).map((v) => ({
          id: v.id,
          type: v.type || 'string',
          required: Boolean(v.required),
          default: v.default ?? '',
          max_length: v.max_length ?? null,
          min: v.min ?? null,
          max: v.max ?? null,
        })),
        htmlPath,
      });
    }
  }

  exists(name) {
    return this.templates.has(name);
  }

  get(name) {
    const spec = this.templates.get(name);
    if (!spec) throw new Error(`Unknown template '${name}'.`);
    return spec;
  }

  list(videoType) {
    const all = Array.from(this.templates.values());
    if (!videoType) return all;
    return all.filter((t) => t.types.includes('all') || t.types.includes(videoType));
  }

  defaultForType(videoType) {
    const cand = DEFAULT_TEMPLATE_BY_TYPE[videoType] || 'title_card';
    if (this.templates.has(cand)) return cand;
    const avail = this.list(videoType);
    return avail[0]?.name || 'title_card';
  }

  validateAndFill(name, variables = {}) {
    const spec = this.get(name);
    const cleaned = {};
    for (const v of spec.variables) {
      let val = Object.prototype.hasOwnProperty.call(variables, v.id) ? variables[v.id] : v.default;
      if (v.required && (val === null || val === undefined || val === '')) {
        val = v.default !== undefined && v.default !== '' ? v.default : '';
        if (val === '') throw new Error(`Template '${name}' requires variable '${v.id}'.`);
      }
      if (v.type === 'number' && val !== '' && val !== null && val !== undefined) {
        val = Number(val);
        if (Number.isNaN(val)) throw new Error(`Template '${name}' variable '${v.id}' must be a number.`);
        if (v.min !== null && val < v.min) throw new Error(`Template '${name}' variable '${v.id}'=${val} < min ${v.min}.`);
        if (v.max !== null && val > v.max) throw new Error(`Template '${name}' variable '${v.id}'=${val} > max ${v.max}.`);
      } else if (v.type === 'string' && typeof val === 'string' && v.max_length && val.length > v.max_length) {
        val = `${val.slice(0, v.max_length - 1).trimEnd()}…`;
      }
      cleaned[v.id] = val;
    }
    return cleaned;
  }
}

const registry = new TemplateRegistry(TEMPLATES_DIR);

// ---------------------------------------------------------------------------
// Script Parser & Planner (ported from core/script_parser.py & core/planner.py)
// ---------------------------------------------------------------------------
class ScriptParseError extends Error {
  constructor(message, lineNo = null) {
    super(lineNo ? `Line ${lineNo}: ${message}` : message);
    this.lineNo = lineNo;
  }
}

function splitSentences(text) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  return cleaned.split(/(?<=[.?!\u06D4\u061F])\s+/).map((p) => p.trim()).filter(Boolean);
}

function parseTagAttrs(attrStr, lineNo) {
  const attrs = {};
  let i = 0;
  const n = attrStr.length;
  while (i < n) {
    while (i < n && /\s/.test(attrStr[i])) i += 1;
    if (i >= n) break;
    const keyStart = i;
    while (i < n && /[a-zA-Z0-9_-]/.test(attrStr[i])) i += 1;
    const key = attrStr.slice(keyStart, i);
    if (!key || i >= n || attrStr[i] !== '=') {
      throw new ScriptParseError(`Malformed tag attribute near '${attrStr.slice(keyStart)}'`, lineNo);
    }
    i += 1;
    if (i >= n) throw new ScriptParseError(`Missing value for attribute '${key}'`, lineNo);
    const ch = attrStr[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i += 1;
      let val = '';
      while (i < n && attrStr[i] !== quote) {
        if (attrStr[i] === '\\' && i + 1 < n) {
          val += attrStr[i + 1];
          i += 2;
        } else {
          val += attrStr[i];
          i += 1;
        }
      }
      if (i >= n || attrStr[i] !== quote) {
        throw new ScriptParseError(`Unclosed quote for attribute '${key}'`, lineNo);
      }
      i += 1;
      attrs[key] = val;
    } else {
      const valStart = i;
      while (i < n && !/\s/.test(attrStr[i])) i += 1;
      const rawVal = attrStr.slice(valStart, i);
      if (rawVal.toLowerCase() === 'true') attrs[key] = true;
      else if (rawVal.toLowerCase() === 'false') attrs[key] = false;
      else if (/^-?\d+(\.\d+)?$/.test(rawVal)) attrs[key] = Number(rawVal);
      else attrs[key] = rawVal;
    }
  }
  return attrs;
}

function extractKeywords(text, lang, topK = 12) {
  const stops = lang === 'ur' ? STOPWORDS_UR : STOPWORDS_EN;
  const tokens = String(text || '').toLowerCase().match(/[\w\u0600-\u06FF]+/g) || [];
  const counts = new Map();
  for (const t of tokens) {
    if (t.length <= 2 || stops.has(t) || /^\d+$/.test(t)) continue;
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topK)
    .map(([w]) => w);
}

function parseScriptText(content) {
  if (!content || !content.trim()) throw new ScriptParseError('Empty script.');
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/);
  let idx = 0;
  const frontMatter = {};

  if (lines[0].trim() === '---') {
    idx = 1;
    while (idx < lines.length && lines[idx].trim() !== '---') {
      const line = lines[idx].split('#')[0].trim();
      if (line) {
        const colon = line.indexOf(':');
        if (colon === -1) throw new ScriptParseError(`Invalid front matter line: '${line}'`, idx + 1);
        const k = line.slice(0, colon).trim().toLowerCase();
        const v = line.slice(colon + 1).trim().replace(/^["']|["']$/g, '');
        frontMatter[k] = v;
      }
      idx += 1;
    }
    if (idx >= lines.length) throw new ScriptParseError("Unclosed front matter block ('---').", 1);
    idx += 1;
  }

  const videoType = (frontMatter.type || 'documentary').toLowerCase();
  if (!VALID_TYPES.has(videoType)) {
    throw new ScriptParseError(`Unknown type '${videoType}'. Allowed: documentary, horror, kids.`, 1);
  }
  const lang = (frontMatter.lang || 'en').toLowerCase();
  if (!VALID_LANGS.has(lang)) {
    throw new ScriptParseError(`Unknown lang '${lang}'. Allowed: en, ur.`, 1);
  }
  const title = frontMatter.title || 'Untitled Project';

  const blocks = [];
  let curTag = null;
  let curAttrs = {};
  let curLines = [];
  let curLineNo = idx + 1;

  const flush = () => {
    const text = curLines.join(' ').trim();
    if (curTag !== null || text) {
      blocks.push({ tag: curTag, variables: curAttrs, narration: text, lineNo: curLineNo });
    }
    curTag = null;
    curAttrs = {};
    curLines = [];
  };

  for (let lineI = idx; lineI < lines.length; lineI += 1) {
    const lineNo = lineI + 1;
    const raw = lines[lineI].trim();
    if (!raw) {
      if (curLines.length > 0 && curTag === null) flush();
      continue;
    }
    if (raw.startsWith('#')) continue;
    if (raw.startsWith('[')) {
      if (!raw.endsWith(']')) throw new ScriptParseError("Unclosed tag bracket '['.", lineNo);
      flush();
      const inner = raw.slice(1, -1).trim();
      if (!inner) throw new ScriptParseError("Empty tag '[]'.", lineNo);
      const sp = inner.search(/\s/);
      const tag = sp === -1 ? inner : inner.slice(0, sp);
      const rest = sp === -1 ? '' : inner.slice(sp + 1).trim();
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tag)) {
        throw new ScriptParseError(`Invalid tag name '${tag}'.`, lineNo);
      }
      curTag = tag;
      curAttrs = rest ? parseTagAttrs(rest, lineNo) : {};
      curLineNo = lineNo;
    } else {
      if (curTag === null && curLines.length === 0) curLineNo = lineNo;
      curLines.push(raw);
    }
  }
  flush();

  if (blocks.length === 0) throw new ScriptParseError('Script contains no narration or scene tags.');

  const scenes = blocks.map((b, i) => ({ index: i + 1, ...b }));
  return {
    title,
    type: videoType,
    lang,
    scenes,
    keywords: extractKeywords(scenes.map((s) => s.narration).join(' '), lang),
    frontMatter,
  };
}

function estimateDurationS(narration) {
  const words = String(narration || '').trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return 4.0;
  return Number(Math.max(3.0, Math.min(12.0, words / 2.4)).toFixed(2));
}

function splitLongNarration(text, maxWords = 28) {
  const clean = String(text || '').trim();
  if (!clean) return [''];
  if (clean.split(/\s+/).length <= maxWords) return [clean];
  const sentences = splitSentences(clean);
  if (sentences.length <= 1) return [clean];
  const chunks = [];
  let cur = [];
  let curWords = 0;
  for (const s of sentences) {
    const w = s.split(/\s+/).length;
    if (cur.length > 0 && curWords + w > maxWords) {
      chunks.push(cur.join(' '));
      cur = [s];
      curWords = w;
    } else {
      cur.push(s);
      curWords += w;
    }
  }
  if (cur.length > 0) chunks.push(cur.join(' '));
  return chunks;
}

function buildProjectPlan(parsed, projectId) {
  const playbook = PLAYBOOK_DEFAULTS[parsed.type] || PLAYBOOK_DEFAULTS.documentary;
  const scenes = [];
  let cursor = 0;
  let counter = 1;

  for (const spec of parsed.scenes) {
    const tag = spec.tag;
    const chunks = spec.narration ? splitLongNarration(spec.narration) : [''];
    for (let ci = 0; ci < chunks.length; ci += 1) {
      const chunkText = chunks[ci];
      const sceneId = `s${String(counter).padStart(3, '0')}`;
      const motion = MOTIONS[(counter - 1) % MOTIONS.length];
      let dur = estimateDurationS(chunkText);

      if (tag && (FOOTAGE_TAGS.has(tag) || STILL_TAGS.has(tag))) {
        const kind = FOOTAGE_TAGS.has(tag) ? 'footage' : 'still';
        scenes.push({
          id: sceneId,
          kind,
          template: tag,
          variables: { ...spec.variables },
          narration: chunkText,
          start: Number(cursor.toFixed(3)),
          duration: dur,
          asset: spec.variables.file || spec.variables.src || null,
          motion: spec.variables.motion || motion,
          transition_out: playbook.transition,
          transition_duration: 0.5,
          locked: false,
          status: 'pending',
        });
      } else {
        const tplName = tag || registry.defaultForType(parsed.type);
        if (!registry.exists(tplName)) {
          throw new ScriptParseError(`Unknown template or scene tag '[${tplName}]'.`, spec.lineNo);
        }
        const varsCopy = { ...spec.variables };
        if (!Object.prototype.hasOwnProperty.call(varsCopy, 'text') && chunkText) {
          varsCopy.text = chunkText;
        }
        if (tplName === 'title_card' && !Object.prototype.hasOwnProperty.call(varsCopy, 'subtitle')) {
          varsCopy.subtitle = counter === 1 ? parsed.title : '';
        }
        const validated = registry.validateAndFill(tplName, varsCopy);
        const tplSpec = registry.get(tplName);
        dur = Math.max(tplSpec.min_duration, Math.min(tplSpec.max_duration, dur));
        const transOut = ['cut', 'crossfade', 'dip_to_black'].includes(tplSpec.default_transition)
          ? tplSpec.default_transition
          : playbook.transition;
        scenes.push({
          id: sceneId,
          kind: 'animation',
          template: tplName,
          variables: validated,
          narration: ci === 0 || chunkText ? chunkText : '',
          start: Number(cursor.toFixed(3)),
          duration: dur,
          asset: null,
          motion,
          transition_out: transOut,
          transition_duration: 0.5,
          locked: false,
          status: 'pending',
        });
      }
      cursor += dur;
      counter += 1;
    }
  }

  if (scenes.length > 0) scenes[scenes.length - 1].transition_out = 'cut';
  const defaultVoice = parsed.lang === 'ur' ? 'ur_PK-fasih-medium' : 'en_US-john-medium';

  return {
    schema: 1,
    id: projectId,
    title: parsed.title,
    type: parsed.type,
    lang: parsed.lang,
    settings: {
      width: 1280,
      height: 720,
      fps: 30,
      lut: playbook.lut,
      caption_style: playbook.caption_style,
      caption_mode: 'ass',
      music: playbook.music,
      music_volume: 0.35,
      ambient: null,
      ambient_volume: 0.2,
    },
    voice: {
      mode: 'tts',
      file: null,
      tts_voice: defaultVoice,
      duration: Number(cursor.toFixed(3)),
    },
    scenes,
    keywords: parsed.keywords,
  };
}

function recomputeStarts(project) {
  let cursor = 0;
  for (const s of project.scenes) {
    s.start = Number(cursor.toFixed(4));
    cursor += Number(s.duration || 0);
  }
  project.voice.duration = Number(cursor.toFixed(3));
}

function formatDryRunTable(project) {
  const header = `Project: ${project.title} (${project.id}) | Type: ${project.type} | Lang: ${project.lang}`;
  const sep = '-'.repeat(92);
  const lines = [
    header,
    sep,
    `${'ID'.padEnd(6)} ${'Kind'.padEnd(10)} ${'Template'.padEnd(16)} ${'Start'.padStart(7)} ${'Dur'.padStart(6)} ${'Trans'.padEnd(12)} Narration`,
    sep,
  ];
  for (const s of project.scenes) {
    const preview = s.narration.length > 35 ? `${s.narration.slice(0, 34)}…` : s.narration;
    lines.push(
      `${s.id.padEnd(6)} ${s.kind.padEnd(10)} ${s.template.padEnd(16)} ${s.start.toFixed(2).padStart(7)} ${s.duration.toFixed(2).padStart(6)} ${s.transition_out.padEnd(12)} ${preview}`
    );
  }
  lines.push(sep);
  const total = project.scenes.reduce((sum, s) => sum + Number(s.duration || 0), 0);
  lines.push(`Total scenes: ${project.scenes.length} | Estimated duration: ${total.toFixed(2)}s`);
  return lines.join('\n');
}

function timelineRows(project) {
  return project.scenes.map((s) => ({
    id: s.id,
    kind: s.kind,
    template: s.template,
    start: Number(s.start.toFixed(2)),
    duration: Number(s.duration.toFixed(2)),
    transition_out: s.transition_out,
    locked: Boolean(s.locked),
    status: s.locked ? 'Locked' : s.status,
    narration: s.narration.length > 46 ? `${s.narration.slice(0, 45)}…` : s.narration,
  }));
}

// ---------------------------------------------------------------------------
// Caption Engine (ported from core/caption_engine.py)
// ---------------------------------------------------------------------------
function wrapScriptWords(words, maxChars, maxLines) {
  const cues = [];
  let curLines = [''];
  for (const word of words) {
    const last = curLines[curLines.length - 1];
    const cand = `${last} ${word}`.trim();
    if (cand.length <= maxChars) {
      curLines[curLines.length - 1] = cand;
    } else if (curLines.length < maxLines) {
      curLines.push(word);
    } else {
      cues.push(curLines);
      curLines = [word];
    }
  }
  if (curLines.some(Boolean)) cues.push(curLines);
  return cues;
}

function buildCaptionCues(project, maxChars = 32, maxLines = 2) {
  const styleName = project.settings.caption_style;
  const isHormozi = styleName === 'hormozi';
  const effChars = isHormozi ? 18 : maxChars;
  const effLines = isHormozi ? 1 : maxLines;
  const st = CAPTION_STYLES[styleName] || CAPTION_STYLES.clean_documentary;

  const cues = [];
  let idx = 1;
  for (const scene of project.scenes) {
    const text = String(scene.narration || '').trim();
    if (!text) continue;
    let words = text.split(/\s+/);
    if (project.lang !== 'ur' && st.caps) {
      words = words.map((w) => w.toUpperCase());
    }
    const wrapped = wrapScriptWords(words, effChars, effLines);
    const totalWords = Math.max(1, words.length);
    let cursor = 0;
    for (const lines of wrapped) {
      const cnt = lines.reduce((a, ln) => a + ln.split(/\s+/).filter(Boolean).length, 0);
      const start = scene.start + (cursor / totalWords) * scene.duration;
      const end = Math.max(start + 0.25, scene.start + (Math.min(totalWords, cursor + cnt) / totalWords) * scene.duration);
      cues.push({ index: idx, start: Number(start.toFixed(3)), end: Number(end.toFixed(3)), lines });
      idx += 1;
      cursor += cnt;
    }
  }
  return cues;
}

function fmtSrtTime(sec) {
  const msTotal = Math.round(Math.max(0, sec) * 1000);
  const h = Math.floor(msTotal / 3600000);
  const m = Math.floor((msTotal % 3600000) / 60000);
  const s = Math.floor((msTotal % 60000) / 1000);
  const ms = msTotal % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function fmtAssTime(sec) {
  const csTotal = Math.round(Math.max(0, sec) * 100);
  const h = Math.floor(csTotal / 360000);
  const m = Math.floor((csTotal % 360000) / 6000);
  const s = Math.floor((csTotal % 6000) / 100);
  const cs = csTotal % 100;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function renderSrt(cues) {
  return cues.map((c) => `${c.index}\n${fmtSrtTime(c.start)} --> ${fmtSrtTime(c.end)}\n${c.lines.join('\n')}`).join('\n\n') + (cues.length ? '\n' : '');
}

function renderAss(cues, project) {
  const styleKey = project.settings.caption_style;
  const st = CAPTION_STYLES[styleKey] || CAPTION_STYLES.clean_documentary;
  const isUrdu = project.lang === 'ur';
  const fontName = isUrdu ? 'Noto Nastaliq Urdu' : st.font;
  const fontSize = Math.round(st.size * (isUrdu ? 1.05 : 1.0));
  const w = project.settings.width;
  const h = project.settings.height;
  const mv = Math.round(h * 0.08);
  const ml = Math.round(w * 0.08);
  const mr = Math.round(w * 0.08);
  const boldFlag = st.bold ? -1 : 0;

  const lines = [
    '[Script Info]',
    `Title: ${project.title}`,
    'ScriptType: v4.00+',
    `PlayResX: ${w}`,
    `PlayResY: ${h}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${fontName},${fontSize},${st.primary},&H00FFFFFF,${st.outline_col},${st.back},${boldFlag},0,0,0,100,100,0,0,${st.border_style},${st.outline},1,${st.align},${ml},${mr},${mv},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  for (const c of cues) {
    let body = `{\\fad(120,120)}${c.lines.join('\\N')}`;
    if ((styleKey === 'bold_pop' || styleKey === 'mrbeast') && !isUrdu) {
      body = `{\\fad(80,60)\\fscx92\\fscy92\\t(0,110,\\fscx100\\fscy100)}${c.lines.join('\\N')}`;
    } else if (styleKey === 'lower_third' && !isUrdu) {
      body = `{\\fad(120,100)}${c.lines.join('\\N')}`;
    }
    lines.push(`Dialogue: 0,${fmtAssTime(c.start)},${fmtAssTime(c.end)},Default,,0,0,0,,${body}`);
  }
  return `${lines.join('\n')}\n`;
}

// ---------------------------------------------------------------------------
// In-Memory Project Store (seeded with one starter Indus Valley example
// built directly from the repository's own template defaults)
// ---------------------------------------------------------------------------
const projects = new Map();

function saveProjectRecord(project, scriptText, sourcesMd = '') {
  projects.set(project.id, {
    project,
    scriptText,
    sourcesMd,
    cacheMb: 0,
    updatedAt: new Date().toISOString(),
  });
}

(function seedInitialProject() {
  const horrorDemoScript = `---
title: Midnight At Room 13
type: horror
lang: en
---

[procedural_stage env="storm_graveyard" bgSeed="bg_hor_str_0018" style="horror" artStyle="soft" aspect="16:9" mood="storm" camera="static" framing="extreme_wide" angle="eye_level" scaleEnd="1.0" exposureHold="1" slot="center" particle="rain" flash="1" motion="look_around" overlay="idle" blend="0.4" actor="char_car_0007" speaker="Narrator" label="Midnight · Old Boarding School" headline="Nobody enters Room 13 after midnight..." emotion="fear" viewAngle="three_quarter" motionVariantSeed="101" smartShape="lightning_bolt" action="horror_wind"]
Rain hammered the old boarding school gate at midnight, and every single lantern had gone dark except one.

[procedural_stage env="abandoned_hallway" bgSeed="bg_hor_hor_0069" style="horror" artStyle="soft" aspect="16:9" mood="horror_fear" camera="static" framing="medium" angle="eye_level" scaleEnd="1.0" exposureHold="1" slot="left" particle="dust" flash="0" motion="point_callout" overlay="talk_gesture" blend="0.5" actor="char_hor_0001" actor2="char_car_0007" speaker="Kael" label="Side-Lock A · Hallway Warning" headline="Turn back, Kaku! That lock rattled by itself!" emotion="urgency" viewAngle="three_quarter" motionVariantSeed="212" action="horror_creak"]
Turn back right now, Kaku! The rusted lock on Room 13 just rattled from the inside.

[procedural_stage env="abandoned_hallway" bgSeed="bg_hor_hor_0069" style="horror" artStyle="soft" aspect="16:9" mood="horror_fear" camera="static" framing="medium" angle="eye_level" scaleEnd="1.0" exposureHold="1" slot="right" particle="dust" flash="0" motion="open_hand_plea" overlay="look_around" blend="0.45" actor="char_car_0007" actor2="char_hor_0001" speaker="Kaku" label="Side-Lock B · Defiant Reply" headline="My brother's notebook is still in there!" emotion="skepticism" viewAngle="three_quarter" motionVariantSeed="318" action="horror_heartbeat"]
My brother's notebook is locked inside that room, Kael. I am not leaving without it.

[procedural_stage env="foggy_forest" bgSeed="bg_hor_for_0013" style="horror" artStyle="soft" aspect="16:9" mood="horror_fear" camera="slow_pan" framing="wide" angle="eye_level" scaleEnd="1.08" shiftXPct="-12" exposureHold="1" slot="center" particle="fog" flash="0" motion="crouch_sneak" overlay="look_around" blend="0.6" actor="char_hor_0001" speaker="Kael" label="Banyan Canopy · Sneak" headline="Something moved beneath the hanging vines..." emotion="fear" viewAngle="profile" motionVariantSeed="404" action="horror_wind"]
Outside in the fog, something crept quietly beneath the twisting banyan vines toward the window.

[procedural_stage env="abandoned_hallway" bgSeed="bg_hor_hor_0069" style="horror" artStyle="soft" aspect="16:9" mood="horror_fear" camera="rack_focus" framing="medium" angle="low_angle" scaleEnd="1.12" exposureHold="1" slot="center" particle="fog" flash="0" motion="look_around" overlay="idle" blend="0.4" actor="char_hor_0009" speaker="Shadow" label="Rack Focus · Glowing Eyes" headline="Wait... who is standing by the pillar?" emotion="smugness" viewAngle="profile" motionVariantSeed="511" action="horror_whisper"]
At the far end of the corridor, a tall figure stood motionless—its narrow eyes glowing softly in the mist.

[procedural_stage env="abandoned_hallway" bgSeed="bg_hor_hor_0069" style="horror" artStyle="soft" aspect="16:9" mood="horror_fear" camera="static" framing="close_up" angle="eye_level" scaleEnd="1.0" exposureHold="2" slot="center" particle="dust" flash="0" motion="fear_tremble" overlay="look_around" blend="0.72" actor="char_car_0007" speaker="Kaku" label="Reaction Cut · 2s Hold" headline="Knock... knock... knock... from inside!" emotion="fear" viewAngle="front" motionVariantSeed="609" action="horror_knock"]
Three slow, heavy knocks echoed from behind the wood. Kaku froze, his lantern trembling in the dark.

[procedural_stage env="abandoned_hallway" bgSeed="bg_hor_hor_0069" style="horror" artStyle="soft" aspect="16:9" mood="horror_fear" camera="jump_pulse" framing="extreme_close_up" angle="low_angle" scaleEnd="1.28" exposureHold="1" slot="center" particle="sparks" flash="1" motion="surprise" overlay="fear_tremble" blend="0.85" actor="char_hor_0045" speaker="Morrow" label="Jump Scare · Extreme CU" headline="YOU SHOULD NOT HAVE OPENED DOOR 13!" emotion="shock" viewAngle="front" motionVariantSeed="666" smartShape="warning_triangle" action="horror_stinger"]
Suddenly the door burst wide open—and a hollow-eyed shadow lunged straight into the blinding flash!

[procedural_stage env="storm_graveyard" bgSeed="bg_hor_str_0018" style="horror" artStyle="soft" aspect="16:9" mood="action_chase" camera="handheld_shake" framing="wide" angle="eye_level" scaleEnd="1.12" exposureHold="1" slot="left" particle="rain" flash="1" motion="run" overlay="fear_tremble" blend="0.8" actor="char_hor_0001" actor2="char_car_0007" speaker="Kael" label="Storm Chase · Handheld Shake" headline="Run to the bridge! Don't look back!" emotion="fear" viewAngle="profile" motionVariantSeed="717" action="horror_heartbeat"]
Run to the bridge, Kaku! Don't look back as thunder tears across the flooded courtyard!

[procedural_stage env="foggy_forest" bgSeed="bg_hor_for_0013" style="horror" artStyle="soft" aspect="16:9" mood="surprise_reveal" camera="push_in" framing="close_up" angle="eye_level" scaleEnd="1.18" exposureHold="1" slot="center" particle="fireflies" flash="0" motion="turn_reveal" overlay="talk_gesture" blend="0.5" actor="char_hor_0009" speaker="Vesper" label="The Reveal · Push-In" headline="Stop! I was only locking the vault key safe." emotion="calm_focus" viewAngle="three_quarter" motionVariantSeed="822" action="horror_reveal"]
Stop running, children! I am Vesper, the old caretaker—I only scared intruders away to guard the vault key.

[procedural_stage env="storm_graveyard" bgSeed="bg_hor_str_0018" style="horror" artStyle="soft" aspect="16:9" mood="joy_finale" camera="pull_out" framing="wide" angle="eye_level" scaleEnd="0.96" exposureHold="1" slot="right" particle="fireflies" flash="0" motion="talk_gesture" overlay="idle" blend="0.35" actor="char_car_0007" actor2="char_hor_0001" speaker="Kaku" label="Resolution · Pull-Out" headline="The storm cleared... but Room 13 stays locked." emotion="sadness" viewAngle="three_quarter" motionVariantSeed="901" action="horror_outro"]
As golden fireflies drifted through the clearing mist, they got the notebook back—and swore never to knock on Room 13 again.
`;
  const horrorParsed = parseScriptText(horrorDemoScript);
  const horrorProject = buildProjectPlan(horrorParsed, 'midnight-at-room-13');
  saveProjectRecord(
    horrorProject,
    horrorDemoScript,
    '# Midnight At Room 13 — Production Spec\n\n- 100% offline procedural 2D horror cartoon\n- Soft Drama art style (2.5px cel, skin x 0.8)\n- Locked-camera cuts + handheld shake + jump pulse\n- A/B side locking + 0.4x / 1.0x / 1.4x parallax\n- 12 Hz pure-JS lip-sync visemes (rest, MBP, FV, E, O, A)\n'
  );

  const jensenDocScript = `---
title: The 11-Day Comeback: Jensen Huang
type: documentary
lang: en
---

[title_card text="The 11-Day Comeback" subtitle="How Jensen Huang Returned to Nvidia · Nov 12–23, 2026" image="/src/assets/images/doc_nvidia_hq_night_1798030959941.jpg"]
On November 12, 2026, Nvidia stunned the tech world. Just eleven days later, Jensen Huang was back.

[doc_shot image="/src/assets/images/doc_nvidia_hq_night_1798030959941.jpg" date="NOV 2026 · SANTA CLARA" kicker="PROLOGUE · THE AI EMPIRE" headline="A $4 Trillion Giant Under Storm Clouds" caption="Nvidia powered the global AI boom—yet had no traditional succession plan ready." mood="storm" camera="push-in" action="doc_boom"]
Late October reports over personal conduct brought intense compliance pressure straight to Nvidia's headquarters in Santa Clara.

[doc_shot image="/src/assets/images/doc_boardroom_empty_1798030958964.jpg" date="NOV 12, 2026 · DAY 01" kicker="ACT I · THE EXIT" headline="The Resignation That Shocked Tech" caption="Board accepted his exit on Nov 11 and announced it Nov 12. CFO Colette Kress stepped in as Interim CEO." mood="crisis" camera="pull-out" action="doc_tension"]
Under boardroom pressure, Jensen Huang resigned as CEO and director. CFO Colette Kress immediately became interim CEO.

[doc_shot image="/src/assets/images/doc_stock_crash_floor_1798030961486.jpg" date="NOV 12, 2026 · MARKET OPEN" kicker="THE FALLOUT" headline="14% Single-Day Stock Crash" caption="Wall Street panicked as market value dropped below $4 Trillion." mood="crisis" camera="pan-right" action="ticker_drop"]
Wall Street reacted instantly. Nvidia stock plunged roughly 14 percent in one day, erasing massive market value.

[doc_shot image="/src/assets/images/doc_silicon_wafer_macro_1798030961095.jpg" date="NOV 17, 2026 · DAY 05" kicker="ACT II · THE INTERIM TEST" headline="$115.8 Billion Revenue Amid Chaos" caption="Colette Kress steadied Q3 FY27 earnings, yet investors kept asking one question: who leads next?" mood="emerald" camera="push-in" action="doc_pulse"]
Five days later, Colette Kress posted 115.8 billion dollars in quarterly revenue—yet the founder's absence loomed large.

[counter title="Stand With Jensen Petition" subtitle="Employees, shareholders & global tech leaders united behind one demand." value="180000" suffix="+ SIGNATURES" accent="amber" image="/src/assets/images/doc_keynote_silhouette_1798030961230.jpg"]
The Stand With Jensen campaign surged past 180,000 signatures as employees and investors demanded his return.

[timeline title="11 Days That Shook Wall Street" image="/src/assets/images/doc_boardroom_empty_1798030958964.jpg" events="Nov 12:Resignation announced · Stock -14%|Nov 17:Colette Kress leads $115.8B Q3 call|Nov 18–22:180K+ petition · No ready successor|Nov 23:Unanimous return · Stock +31.5%"]
With no clear successor inside the boardroom, employee pressure and market anxiety shifted the entire fight.

[bar_chart title="The Historic Stock Whiplash" subtitle="Single-day share price swing (%) on Exit Day vs Comeback Day" labels="Nov 12 Exit Day|Nov 23 Comeback Day" values="-14|31.5" colors="crimson|emerald" unit="%" image="/src/assets/images/doc_stock_crash_floor_1798030961486.jpg"]
Shares dropped 14 percent on exit day—then skyrocketed 31.5 percent the moment his return hit the wire.

[counter title="Market Cap Added in One Day" subtitle="Nvidia's board unanimously reinstated Jensen Huang on November 23, 2026." prefix="+$" value="954" suffix="BILLION" accent="emerald" image="/src/assets/images/doc_sunrise_recovery_1798030961429.jpg"]
On November 23, the board unanimously reinstated Huang—adding nearly 954 billion dollars in a single session.

[doc_shot image="/src/assets/images/doc_sunrise_recovery_1798030961429.jpg" date="NOV 23, 2026 · DAY 11" kicker="EPILOGUE · BACK ON STAGE" headline="Unfinished Business Ahead" caption="Colette Kress returned to CFO. The comeback succeeded, while governance scrutiny continues." mood="dawn" camera="pull-out" action="rally_rise"]
The comeback proved the power of a founder—even as governance scrutiny and succession questions remain open.
`;
  const jensenParsed = parseScriptText(jensenDocScript);
  const jensenProject = buildProjectPlan(jensenParsed, 'jensen-huang-11-day-comeback');
  saveProjectRecord(
    jensenProject,
    jensenDocScript,
    `# Sources & Verified Timeline (Nov 2026)

- 11 November 2026: Nvidia board accepts Jensen Huang's resignation; publicly announced 12 November 2026.
- 12 November 2026: Nvidia stock drops ~14% in a single day, falling below $4 trillion market cap; CFO Colette Kress named Interim CEO.
- 17 November 2026: Interim CEO Colette Kress presents Q3 FY27 earnings with $115.8 billion revenue.
- 18–22 November 2026: "Stand With Jensen" open letter/petition surpasses 180,000 signatures (180000).
- 23 November 2026: Nvidia board unanimously reinstates Jensen Huang after 11 days; stock surges 31.5%, adding ~$954 billion in market capitalization.
`
  );

  const wolfScript = `---
title: Bhediya aur Bakri ke Saat Bache
type: kids
lang: en
---

[title_card text="Bhediya aur Bakri ke Saat Bache" subtitle="Classic Fairy Tale · Animated Episode" image="/src/assets/images/jt_poster_wolf_goats_1798029727097.jpg"]
Ek khoobsurat gaon mein ek pyari bakri apni saat nanhi bachchon ke saath rehti thi.

[jingle_stage image="/src/assets/images/jt_bg_cottage_int_1798029724864.jpg" action="mama_warning" speaker="Ammi Bakri" bubble="Mere bachon! Darwaza kisi anjaan ke liye mat kholna!"]
Ammi bakri jungal se ghaas lene ja rahi thi. Usne bachon ko chalak bhediye se hoshiyaar rehne ko kaha.

[jingle_stage image="/src/assets/images/jt_bg_cottage_ext_1798029724778.jpg" action="mama_leaves" speaker="Bhediya" bubble="Hehe! Ammi gayi, ab meri baari!"]
Jaise hi ammi ghar se nikli, jhadi ke peeche chhupa hua chalak bhediya muskurane laga.

[jingle_stage image="/src/assets/images/jt_bg_cottage_int_1798029724864.jpg" action="wolf_knock_1" speaker="Bhediya" bubble="Thak thak! Darwaza kholo bachon, Ammi aa gayi!"]
Bhediye ne darwaza khatkhataya. Par samajhdaar bachon ne bhari aawaz aur kaala panja pehchaan kar mana kar diya!

[jingle_stage image="/src/assets/images/jt_bg_mill_lane_1798029725783.jpg" action="wolf_flour_mill" speaker="Bhediya" bubble="Ab aata laga kar panja bilkul safed kar leta hoon!"]
Chalak bhediya chakki par gaya aur apne panjon par safed aata laga kar meethi aawaz ki mashq ki.

[jingle_stage image="/src/assets/images/jt_bg_cottage_int_1798029724864.jpg" action="wolf_trick_enter" speaker="Chhota Bacha" bubble="Bachao! Main badi ghadi mein chhup jaata hoon!"]
Safed panja dekh kar bachon ne darwaza khol diya! Bhediya andar aaya aur sabse chhota bacha ghadi mein chhup gaya.

[jingle_stage image="/src/assets/images/jt_bg_cottage_int_1798029724864.jpg" action="mama_returns_rescue" speaker="Ammi Bakri" bubble="Shukr hai! Mere saare bache bilkul safe hain!"]
Ammi jaldi ghar lauti. Chhote bache ne sab bataya aur Ammi ne apne sabhi saat bachon ko surakshit bacha liya!

[jingle_stage image="/src/assets/images/jt_bg_forest_path_1798029725046.jpg" action="wolf_chased_away" speaker="Bhediya" bubble="Aiyoo! Maaf karo Ammi, main phir kabhi nahi aaunga!"]
Bahadur Ammi bakri ne bhediye ko jungal se door bhaga diya. Bhediya darr kar bhaag khada hua!

[jingle_stage image="/src/assets/images/jt_bg_meadow_finale_1798029726615.jpg" action="happy_finale" speaker="Saare Bache" bubble="Hurrah! Ammi ke saath hamesha khushi hi khushi!"]
Dhoop se chamakte maidan mein Ammi aur unke saaton bache khushi se naachne lage.

[moral_card title="SEEKH / MORAL" image="/src/assets/images/jt_poster_wolf_goats_1798029727097.jpg" text="Hamesha apne maa-baap ki baat maano aur anjaan logon par kabhi bharosa mat karo."]
Yaad rakho bachon: samajhdaari aur hoshiyaari humein har mushkil se bacha leti hai.
`;
  const wolfParsed = parseScriptText(wolfScript);
  const wolfProject = buildProjectPlan(wolfParsed, 'wolf-and-seven-goats');
  saveProjectRecord(wolfProject, wolfScript, '');

  const cartoonScript = `---
title: Mina & The Lost Lantern
type: kids
lang: en
---

[title_card text="Mina & The Lost Lantern" subtitle="A Magical Tale of Courage & Kindness" image="/src/assets/images/cartoon_scene_1_village_1798029358777.jpg"]
Ek khoobsurat gaon mein Mina aur uska pyara dost Pip rehte thay. Ek shaam dono sair par nikal pade.

[puppet_scene image="/src/assets/images/cartoon_scene_1_village_1798029358777.jpg" camera="push-in" mood="golden" speaker="Mina" bubble="Chalo Pip! Aaj jungal ke kinare nayi roshni dhoondte hain!"]
Sunheri dhoop mein chamakte gaon ki galiyon se guzarte hue, Mina aur uski nanhi lomdi Pip behad khush thay.

[puppet_scene image="/src/assets/images/cartoon_scene_2_forest_1798029359522.jpg" camera="pan-right" mood="forest" speaker="Pip" bubble="Dekho Mina! Wahan lakdi par ek chamakti hui laaltain hai!"]
Shaam dhalte hi woh sabz jungal mein pahunche, jahan jugnu naach rahe thay aur ek khoi hui sunheri laaltain chamak rahi thi.

[puppet_scene image="/src/assets/images/cartoon_scene_3_bridge_1798029362045.jpg" camera="push-in" mood="moonlit" speaker="Mina" bubble="Fikar mat karo choti laaltain, hum tumhein ghar zaroor pahunchayenge."]
Chaand ki roshni mein lakdi ke pul par baith kar Mina ne laaltain ko pyar se uthaya. Paani ke kamal phool bhi muskura uthe.

[puppet_scene image="/src/assets/images/cartoon_scene_4_storm_1798029360491.jpg" camera="pull-out" mood="storm" speaker="Mina" bubble="Hawa tez hai, par hum mil kar is roshni ko bachayenge!"]
Achanak thandi hawa aur badal ghir aaye! Mina ne ek bade patte se laaltain ko dhak liya aur Pip uske saath himmat se khada raha.

[story_page title="Chapter 2 · The Golden Promise" image="/src/assets/images/cartoon_char_mina_pip_1798029363251.jpg"]
Sachchi dosti aur himmat ke aage koi andhera nahi tik sakta. Dono dost subah tak muskurate rahe.

[puppet_scene image="/src/assets/images/cartoon_scene_5_sunrise_1798029362127.jpg" camera="pull-out" mood="sunrise" speaker="Mina" bubble="Wah! Poora gaon dobara roshan ho gaya!"]
Jaise hi subah hui, Mina ne laaltain upar uthayi. Hazaron sunhere jugnu pure gaon par roshni bikherne lage!

[moral_card title="SEEKH / MORAL" image="/src/assets/images/cartoon_char_mina_pip_1798029363251.jpg" text="Choti si meherbani aur himmat kisi ki bhi duniya roshan kar sakti hai."]
Yaad rakho bachon: hamesha doosron ki madad karo, kyunki sachchi roshni dil ki meherbani se aati hai.
`;
  const cartoonParsed = parseScriptText(cartoonScript);
  const cartoonProject = buildProjectPlan(cartoonParsed, 'mina-and-the-lost-lantern');
  saveProjectRecord(cartoonProject, cartoonScript, '');

  const sampleScript = `---
title: Indus Valley Civilization
type: documentary
lang: en
---

[title_card text="Indus Valley Civilization" subtitle="Ancient Urban Mastery"]
Five thousand years ago, one of the earliest urban civilizations flourished along the Indus River.

[map_route map="indus" points="240,520;560,360;920,220" labels="Mohenjo-daro|Harappa|Taxila"]
Trade routes connected Mohenjo-daro, Harappa, and Taxila across hundreds of miles.

[counter title="Mohenjo-daro" value="2600" suffix="BCE"]
By 2600 BCE, brick drainage systems and grid streets set a standard for civic planning.

[timeline events="2600 BCE:Mature Phase|1900 BCE:Decline|1922 CE:Rediscovery"]
Archaeologists rediscovered the buried cities in 1922 CE after millennia underground.
`;
  const parsed = parseScriptText(sampleScript);
  const project = buildProjectPlan(parsed, 'indus-valley');
  saveProjectRecord(
    project,
    sampleScript,
    '# Sources\n\n- 2600: Mature Harappan phase\n- 1900: Late Harappan decline\n- 1922: Mohenjo-daro excavations\n'
  );
})();

// ---------------------------------------------------------------------------
// Doctor / Environment inspection
// ---------------------------------------------------------------------------
function checkTool(bin, args = ['--version']) {
  try {
    const out = execFileSync(bin, args, { encoding: 'utf-8', timeout: 4000, stdio: ['ignore', 'pipe', 'pipe'] });
    return { ok: true, detail: (out.split('\n')[0] || '').trim() };
  } catch (err) {
    return { ok: false, detail: err?.code === 'ENOENT' ? 'not installed' : 'unavailable' };
  }
}

function buildDoctorReport() {
  const ffmpeg = checkTool('ffmpeg', ['-version']);
  let hfOk = false;
  let hfDetail = 'not found';
  try {
    const hfPkg = JSON.parse(fs.readFileSync(path.join(STUDIO_ROOT, 'node_modules', 'hyperframes', 'package.json'), 'utf-8'));
    hfOk = true;
    hfDetail = `v${hfPkg.version}`;
  } catch {
    hfOk = false;
  }
  const gsapOk = fs.existsSync(GSAP_PATH);
  const totalRamMb = Math.round(os.totalmem() / (1024 * 1024));
  const freeRamMb = Math.round(os.freemem() / (1024 * 1024));

  return {
    checks: [
      { name: 'Node.js', passed: true, detail: process.version },
      { name: 'Express Web UI', passed: true, detail: `Listening on ${HOST}:${PORT}` },
      { name: 'GSAP Local', passed: gsapOk, detail: gsapOk ? 'node_modules/gsap/dist/gsap.min.js' : 'missing' },
      { name: 'HyperFrames Package', passed: hfOk, detail: hfDetail },
      { name: 'Templates Loaded', passed: registry.templates.size > 0, detail: `${registry.templates.size} HTML/GSAP template(s)` },
      { name: 'FFmpeg Binary', passed: ffmpeg.ok, detail: ffmpeg.detail },
      { name: 'System Memory', passed: totalRamMb >= 512, detail: `total=${totalRamMb}MB free=${freeRamMb}MB` },
      { name: 'Python / Piper / Whisper', passed: false, detail: 'Not bundled in Node.js web runtime (live HTML template preview + script/caption tools active)' },
    ],
  };
}

// ---------------------------------------------------------------------------
// Express App
// ---------------------------------------------------------------------------
const app = express();
app.use(express.json({ limit: '2mb' }));

// Static assets
app.get('/vendor/gsap.min.js', (_req, res) => {
  if (!fs.existsSync(GSAP_PATH)) {
    return res.status(404).send('// gsap.min.js not found');
  }
  res.type('application/javascript').sendFile(GSAP_PATH);
});

app.use('/src/assets', express.static(path.join(STUDIO_ROOT, 'src', 'assets')));
app.use(express.static(PUBLIC_DIR));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, templates: registry.templates.size, projects: projects.size });
});

app.get('/api/doctor', (_req, res) => {
  res.json(buildDoctorReport());
});

app.get('/api/meta', (_req, res) => {
  res.json({
    captionStyles: Object.keys(CAPTION_STYLES),
    ttsVoices: TTS_VOICES,
    templates: registry.list().map(({ htmlPath, ...rest }) => rest),
  });
});

app.get('/api/library/regions', (_req, res) => {
  const p = path.join(LIBRARY_DIR, 'maps', 'world_regions.json');
  if (!fs.existsSync(p)) return res.json({ regions: {} });
  res.type('application/json').sendFile(p);
});

app.get('/api/library/characters', (_req, res) => {
  const p = path.join(LIBRARY_DIR, 'art', 'characters', 'default_kid', 'character.json');
  if (!fs.existsSync(p)) return res.json({});
  res.type('application/json').sendFile(p);
});

app.get('/api/templates', (req, res) => {
  const type = typeof req.query.type === 'string' ? req.query.type : undefined;
  res.json(registry.list(type).map(({ htmlPath, ...rest }) => rest));
});

// Live HTML/GSAP template preview with variable injection & timeline controls
app.get('/api/templates/:name/preview', (req, res) => {
  const name = String(req.params.name || '');
  if (!registry.exists(name)) return res.status(404).send('Template not found');
  const spec = registry.get(name);
  let vars = {};
  if (typeof req.query.vars === 'string') {
    try {
      const parsed = JSON.parse(req.query.vars);
      if (parsed && typeof parsed === 'object') vars = parsed;
    } catch {
      return res.status(400).send('Invalid vars JSON');
    }
  }
  const duration = Math.max(1, Math.min(60, Number(req.query.duration || spec.min_duration || 4)));
  const lang = req.query.lang === 'ur' ? 'ur' : 'en';
  const shouldLoop = req.query.loop !== '0';
  const filled = {};
  for (const v of spec.variables) {
    filled[v.id] = Object.prototype.hasOwnProperty.call(vars, v.id) ? vars[v.id] : v.default;
  }

  let html = fs.readFileSync(spec.htmlPath, 'utf-8');
  html = html.replace(/data-duration="[^"]*"/, `data-duration="${duration.toFixed(2)}"`);
  if (lang === 'ur' && !html.includes('dir="rtl"')) {
    html = html.replace('<html', '<html dir="rtl" lang="ur"');
  }
  // Safely escape JSON for inline <script>
  const safeJson = JSON.stringify(filled).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const injectBefore = `<script>
window.__hyperframes = { getVariables: function() { return ${safeJson}; } };
</script>`;
  const autoPlayScript = `<script>
(function(){
  function startPreview() {
    var tls = window.__timelines || {};
    var keys = Object.keys(tls);
    if (!keys.length) return;
    var tl = tls[keys[0]];
    if (tl && typeof tl.play === 'function') {
      ${shouldLoop ? 'tl.repeat(-1).repeatDelay(0.6).play(0);' : 'tl.play(0);'}
    }
    window.addEventListener('message', function(ev) {
      if (!ev.data || typeof ev.data !== 'object') return;
      if (ev.data.cmd === 'play') tl.play();
      if (ev.data.cmd === 'pause') tl.pause();
      if (ev.data.cmd === 'restart') tl.restart();
      if (ev.data.cmd === 'seek' && typeof ev.data.progress === 'number') {
        tl.pause();
        tl.progress(Math.max(0, Math.min(1, ev.data.progress)));
      }
    });
  }
  if (document.readyState === 'complete') startPreview();
  else window.addEventListener('load', startPreview);
})();
</script>`;

  html = html.replace('<script src="vendor/gsap.min.js"></script>', `${injectBefore}\n<script src="/vendor/gsap.min.js"></script>`);
  html = html.replace('</body>', `${autoPlayScript}\n</body>`);
  res.type('text/html; charset=utf-8').send(html);
});

// Projects CRUD
app.get('/api/projects', (_req, res) => {
  const list = Array.from(projects.values()).map((rec) => ({
    id: rec.project.id,
    title: rec.project.title,
    type: rec.project.type,
    lang: rec.project.lang,
    sceneCount: rec.project.scenes.length,
    duration: rec.project.voice.duration,
    updatedAt: rec.updatedAt,
  }));
  res.json(list);
});

function formatProjectResponse(rec) {
  return {
    project: rec.project,
    scriptText: rec.scriptText,
    sourcesMd: rec.sourcesMd,
    cacheMb: rec.cacheMb,
    updatedAt: rec.updatedAt,
    planTable: formatDryRunTable(rec.project),
    timelineRows: timelineRows(rec.project),
  };
}

app.get('/api/projects/:id', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  res.json(formatProjectResponse(rec));
});

app.post('/api/projects', (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Project name is required.' });
    const type = VALID_TYPES.has(req.body?.type) ? req.body.type : 'documentary';
    const lang = VALID_LANGS.has(req.body?.lang) ? req.body.lang : 'en';
    const pid = sanitizeId(name);
    const scriptText = `---\ntitle: ${name}\ntype: ${type}\nlang: ${lang}\n---\n\n[title_card text="${name}" subtitle="Cinematic Studio"]\nIntroduction narration goes here.\n`;
    const parsed = parseScriptText(scriptText);
    const project = buildProjectPlan(parsed, pid);
    const sourcesMd = type === 'documentary' ? '# Sources\n\n- Add citations for dates and statistics here.\n' : '';
    saveProjectRecord(project, scriptText, sourcesMd);
    res.status(201).json(formatProjectResponse(projects.get(pid)));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/duplicate', (req, res) => {
  const src = projects.get(sanitizeId(req.params.id));
  if (!src) return res.status(404).json({ error: 'Project not found' });
  let dstId = sanitizeId(`${src.project.id}-copy`);
  let n = 2;
  while (projects.has(dstId)) {
    dstId = sanitizeId(`${src.project.id}-copy-${n}`);
    n += 1;
  }
  const cloned = structuredClone(src.project);
  cloned.id = dstId;
  saveProjectRecord(cloned, src.scriptText, src.sourcesMd);
  res.status(201).json(formatProjectResponse(projects.get(dstId)));
});

app.delete('/api/projects/:id', (req, res) => {
  const id = sanitizeId(req.params.id);
  if (!projects.has(id)) return res.status(404).json({ error: 'Project not found' });
  projects.delete(id);
  res.json({ deleted: id });
});

// Script validation & planning
app.post('/api/projects/:id/script', (req, res) => {
  const id = sanitizeId(req.params.id);
  const rec = projects.get(id);
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const scriptText = String(req.body?.scriptText ?? '');
  try {
    const parsed = parseScriptText(scriptText);
    const nextProject = buildProjectPlan(parsed, id);
    // Preserve user's saved settings/voice choices when re-planning
    nextProject.settings = { ...nextProject.settings, ...rec.project.settings };
    nextProject.voice = { ...rec.project.voice, duration: nextProject.voice.duration };
    saveProjectRecord(nextProject, scriptText, rec.sourcesMd);
    res.json(formatProjectResponse(projects.get(id)));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Voice config
app.post('/api/projects/:id/voice', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const mode = String(req.body?.mode || 'tts');
  if (!['tts', 'recorded', 'per_scene', 'silent'].includes(mode)) {
    return res.status(400).json({ error: 'Invalid voice mode' });
  }
  rec.project.voice.mode = mode;
  rec.project.voice.tts_voice = String(req.body?.tts_voice || rec.project.voice.tts_voice);
  rec.updatedAt = new Date().toISOString();
  res.json(formatProjectResponse(rec));
});

// Scene variable edits
app.put('/api/projects/:id/scenes/:sceneId', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const scene = rec.project.scenes.find((s) => s.id === req.params.sceneId);
  if (!scene) return res.status(404).json({ error: 'Scene not found' });
  const vars = req.body?.variables;
  if (!vars || typeof vars !== 'object' || Array.isArray(vars)) {
    return res.status(400).json({ error: 'Variables must be a JSON object.' });
  }
  try {
    scene.variables = registry.exists(scene.template) ? registry.validateAndFill(scene.template, vars) : vars;
    scene.status = 'pending';
    rec.updatedAt = new Date().toISOString();
    res.json(formatProjectResponse(rec));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Timeline operations
app.post('/api/projects/:id/timeline/:sceneId', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const scene = rec.project.scenes.find((s) => s.id === req.params.sceneId);
  if (!scene) return res.status(404).json({ error: 'Scene not found' });
  const dur = Number(req.body?.duration);
  if (!Number.isFinite(dur) || dur < 1) return res.status(400).json({ error: 'Duration must be >= 1.0s.' });
  const trans = String(req.body?.transition_out || scene.transition_out);
  if (!['cut', 'crossfade', 'dip_to_black'].includes(trans)) return res.status(400).json({ error: 'Invalid transition.' });
  scene.duration = dur;
  scene.transition_out = trans;
  scene.locked = Boolean(req.body?.locked);
  recomputeStarts(rec.project);
  rec.updatedAt = new Date().toISOString();
  res.json(formatProjectResponse(rec));
});

app.post('/api/projects/:id/timeline/:sceneId/move', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const direction = Number(req.body?.direction || 0);
  const idx = rec.project.scenes.findIndex((s) => s.id === req.params.sceneId);
  if (idx === -1) return res.status(404).json({ error: 'Scene not found' });
  const newIdx = Math.max(0, Math.min(rec.project.scenes.length - 1, idx + (direction < 0 ? -1 : 1)));
  if (newIdx !== idx) {
    const tmp = rec.project.scenes[idx];
    rec.project.scenes[idx] = rec.project.scenes[newIdx];
    rec.project.scenes[newIdx] = tmp;
    recomputeStarts(rec.project);
    rec.updatedAt = new Date().toISOString();
  }
  res.json(formatProjectResponse(rec));
});

app.delete('/api/projects/:id/timeline/:sceneId', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  rec.project.scenes = rec.project.scenes.filter((s) => s.id !== req.params.sceneId);
  recomputeStarts(rec.project);
  rec.updatedAt = new Date().toISOString();
  res.json(formatProjectResponse(rec));
});

// Captions
app.post('/api/projects/:id/captions', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const style = String(req.body?.caption_style || 'clean_documentary');
  const mode = String(req.body?.caption_mode || 'ass');
  if (!Object.prototype.hasOwnProperty.call(CAPTION_STYLES, style)) {
    return res.status(400).json({ error: 'Invalid caption style.' });
  }
  if (!['ass', 'html_mov', 'none'].includes(mode)) {
    return res.status(400).json({ error: 'Invalid caption mode.' });
  }
  rec.project.settings.caption_style = style;
  rec.project.settings.caption_mode = mode;
  rec.updatedAt = new Date().toISOString();
  res.json(formatProjectResponse(rec));
});

app.get('/api/projects/:id/captions/export', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const format = req.query.format === 'srt' ? 'srt' : 'ass';
  const cues = buildCaptionCues(rec.project);
  if (format === 'srt') {
    res.setHeader('Content-Disposition', `attachment; filename="${rec.project.id}.srt"`);
    return res.type('text/plain; charset=utf-8').send(renderSrt(cues));
  }
  res.setHeader('Content-Disposition', `attachment; filename="${rec.project.id}.ass"`);
  return res.type('text/plain; charset=utf-8').send(renderAss(cues, rec.project));
});

// Audio settings
app.post('/api/projects/:id/audio', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  rec.project.settings.music = String(req.body?.music || '').trim() || null;
  rec.project.settings.music_volume = Math.max(0, Math.min(1, Number(req.body?.music_volume ?? 0.35)));
  rec.project.settings.ambient = String(req.body?.ambient || '').trim() || null;
  rec.updatedAt = new Date().toISOString();
  res.json(formatProjectResponse(rec));
});

// Export / QA preflight (offline video encoding stubbed transparently)
app.post('/api/projects/:id/export', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const quality = String(req.body?.quality || 'draft');
  const cues = buildCaptionCues(rec.project);
  const warnings = [];
  if (rec.project.type === 'documentary') {
    const srcText = rec.sourcesMd || '';
    for (const s of rec.project.scenes) {
      const nums = s.narration.match(/\b\d+(?:[.,]\d+)?%?\b/g) || [];
      for (const num of nums) {
        const cleanNum = num.replace(/[%.,]+$/, '');
        if (!srcText.includes(cleanNum)) {
          warnings.push(`Scene ${s.id}: number/date '${num}' not cited in sources.md.`);
        }
      }
    }
  }
  res.status(501).json({
    error: 'Offline MP4 video rendering (HyperFrames Chrome + Piper TTS + Whisper + FFmpeg mux) is not yet migrated to the Node.js web runtime.',
    preflight: {
      quality,
      scenes: rec.project.scenes.length,
      estimated_duration_s: rec.project.voice.duration,
      caption_cues: cues.length,
      caption_mode: rec.project.settings.caption_mode,
      warnings,
    },
  });
});

// Cache clear
app.post('/api/projects/:id/cache/clear', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const freed = rec.cacheMb;
  rec.cacheMb = 0;
  res.json({ freedMb: freed, currentMb: 0 });
});

// ---------------------------------------------------------------------------
// Offline Procedural Engine API (Character Vault, Motion, Camera, Auto-Direct)
// ---------------------------------------------------------------------------
app.get('/api/engine/status', (_req, res) => {
  const mem = process.memoryUsage();
  const pack = getProductionPackSummary();
  res.json({
    ok: true,
    characters: characterVault.items.length,
    backgrounds: backgroundVault.items.length,
    approxBlueprintKb: Math.round(((characterVault.items.length * 680) + (backgroundVault.items.length * 560)) / 1024),
    cache: getCharacterCacheStats(),
    bgCache: getBackgroundCacheStats(),
    motions: listMotionClips().length,
    motionTiers: listMotionTiers().tiers.length,
    motionVariantsPerClip: listMotionTiers().variantsPerClip,
    motionTotalCapacity: listMotionTiers().totalVariantCapacity,
    motionCache: getMotionCacheStats(),
    emotions: listEmotions().length,
    cameras: listCameraTracks().length,
    fxPresets: listFxPresets().length,
    lutPresets: listLutPresets().length,
    environments: Object.keys(ENVIRONMENTS).length,
    productionPack: {
      loaded: pack.loaded,
      dramaShots: pack.profiles.soft_drama?.totalShots || 0,
      comedyShots: pack.profiles.bold_comedy?.totalShots || 0,
      parallax: pack.parallax,
    },
    nodeRssMb: Math.round(mem.rss / (1024 * 1024)),
    queuedJobs: exportQueue.list().length,
  });
});

app.get('/api/engine/production-pack', (_req, res) => {
  res.json(getProductionPackSummary());
});

app.get('/api/engine/production-pack/:profile/shots', (req, res) => {
  res.json(queryProductionShots(req.params.profile, {
    offset: Number(req.query.offset || 0),
    limit: Number(req.query.limit || 24),
    framing: req.query.framing || '',
    set: req.query.set || '',
    camera: req.query.camera || '',
  }));
});

app.post('/api/engine/production-pack/import-csv', (req, res) => {
  try {
    res.json(parseShotCsv(req.body?.csv || ''));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/engine/characters', (req, res) => {
  res.json(characterVault.search({
    q: req.query.q,
    style: req.query.style,
    role: req.query.role,
    tag: req.query.tag,
    offset: Number(req.query.offset || 0),
    limit: Number(req.query.limit || 24),
  }));
});

app.get('/api/engine/characters/synth', (req, res) => {
  const seed = Number(req.query.seed || Date.now() % 999999);
  const style = typeof req.query.style === 'string' && req.query.style !== 'all' ? req.query.style : null;
  res.json(generateCharacterBlueprint(seed, style));
});

app.post('/api/engine/characters/batch', (req, res) => {
  const count = Math.max(1, Math.min(10000, Number(req.body?.count || 5000)));
  const style = String(req.body?.style || 'all');
  const replace = Boolean(req.body?.replace);
  const startSeed = replace ? 1 : characterVault.items.length + 1;
  res.json(characterVault.generateBatch(count, { style, startSeed, replace }));
});

app.get('/api/engine/characters/:id', (req, res) => {
  const id = String(req.params.id || '');
  let bp = characterVault.get(id);
  if (!bp) {
    const m = id.match(/^char_(car|hor|doc|sho)_(\d+)$/);
    if (m) {
      const styleMap = { car: 'cartoon', hor: 'horror', doc: 'documentary', sho: 'shorts' };
      bp = generateCharacterBlueprint(Number(m[2]), styleMap[m[1]]);
    }
  }
  if (!bp) return res.status(404).json({ error: 'Character blueprint not found' });
  res.json(bp);
});

app.post('/api/engine/characters/:id/reroll', (req, res) => {
  try {
    const next = characterVault.rerollWithPins(req.params.id, req.body?.pinned || [], req.body?.seed || null);
    res.json(next);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.patch('/api/engine/characters/:id', (req, res) => {
  try {
    res.json(characterVault.patch(req.params.id, req.body || {}));
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.get('/api/engine/backgrounds', (req, res) => {
  res.json(backgroundVault.search({
    q: req.query.q,
    style: req.query.style,
    category: req.query.category,
    offset: Number(req.query.offset || 0),
    limit: Number(req.query.limit || 24),
  }));
});

app.get('/api/engine/backgrounds/categories', (_req, res) => {
  res.json(BG_CATEGORIES);
});

app.get('/api/engine/backgrounds/synth', (req, res) => {
  const seed = Number(req.query.seed || Date.now() % 999999);
  const style = typeof req.query.style === 'string' && req.query.style !== 'all' ? req.query.style : null;
  const cat = typeof req.query.category === 'string' && req.query.category !== 'all' ? req.query.category : null;
  res.json(generateBackgroundBlueprint(seed, style, cat));
});

app.post('/api/engine/backgrounds/batch', (req, res) => {
  const count = Math.max(1, Math.min(10000, Number(req.body?.count || 5000)));
  const style = String(req.body?.style || 'all');
  const category = String(req.body?.category || 'all');
  const replace = Boolean(req.body?.replace);
  const startSeed = replace ? 1 : backgroundVault.items.length + 1;
  res.json(backgroundVault.generateBatch(count, { style, category, startSeed, replace }));
});

app.get('/api/engine/backgrounds/:id', (req, res) => {
  const id = String(req.params.id || '');
  let bp = backgroundVault.get(id);
  if (!bp) {
    const m = id.match(/^bg_(car|hor|doc|sho)_([a-z]{3})_(\d+)$/);
    if (m) {
      const styleMap = { car: 'cartoon', hor: 'horror', doc: 'documentary', sho: 'shorts' };
      bp = generateBackgroundBlueprint(Number(m[3]), styleMap[m[1]], null);
    }
  }
  if (!bp) return res.status(404).json({ error: 'Background seed not found' });
  res.json(bp);
});

app.get('/api/engine/motions', (_req, res) => {
  res.json(listMotionClips());
});

app.get('/api/engine/motions/tiers', (_req, res) => {
  res.json(listMotionTiers());
});

app.get('/api/engine/emotions', (_req, res) => {
  res.json(listEmotions());
});

app.get('/api/engine/motions/variant', (req, res) => {
  const clip = String(req.query.clip || 'talk_gesture');
  const overlay = String(req.query.overlay || 'idle');
  const emotion = String(req.query.emotion || 'calm_focus');
  const seed = Number(req.query.seed || 1);
  const intensity = Number(req.query.intensity ?? 0.45);
  const viewAngle = String(req.query.view || 'three_quarter');
  if (req.query.raw === '1') {
    return res.json(synthesizeMotionVariant(clip, seed));
  }
  res.json(blendEmotionAndMotion(clip, overlay, emotion, intensity, seed, viewAngle));
});

app.get('/api/engine/blend', (req, res) => {
  const base = String(req.query.base || 'idle');
  const overlay = String(req.query.overlay || 'idle');
  const intensity = Number(req.query.intensity ?? 0.4);
  res.json(blendMotions(base, overlay, intensity));
});

app.get('/api/engine/cameras', (_req, res) => {
  res.json(listCameraTracks());
});

app.get('/api/engine/cameras/bezier', (_req, res) => {
  res.json(BEZIER_PRESETS);
});

app.post('/api/engine/cameras/auto-frame', (req, res) => {
  res.json(autoFrameCamera(req.body?.text || '', req.body?.style || 'cartoon', req.body?.override || null));
});

app.get('/api/engine/fx', (_req, res) => {
  res.json({ presets: listFxPresets(), luts: listLutPresets() });
});

app.post('/api/engine/fx/sanitize', (req, res) => {
  res.json(sanitizeFxStack(req.body?.stack || {}, req.body?.style || 'documentary'));
});

app.get('/api/engine/environments', (req, res) => {
  const style = String(req.query.style || 'all');
  const list = Object.values(ENVIRONMENTS).filter((e) => style === 'all' || e.style === style);
  res.json(list);
});

app.post('/api/engine/auto-direct', (req, res) => {
  try {
    const result = autoDirectScript(req.body?.script || '', characterVault, {
      style: req.body?.style || 'cartoon',
      paceProfile: req.body?.paceProfile || 'balanced',
      artStyle: req.body?.artStyle || 'auto',
      aspect: req.body?.aspect || '16:9',
      docLayout: req.body?.docLayout || 'none',
      title: req.body?.title || '',
      lang: req.body?.lang || 'en',
      ramSafe: Boolean(req.body?.ramSafe),
    }, backgroundVault);
    const pid = sanitizeId(`${result.title}-${Date.now().toString(36).slice(-4)}`);
    const parsed = parseScriptText(result.scriptText);
    const project = buildProjectPlan(parsed, pid);
    if (result.aspect === '9:16') {
      project.settings.width = 720;
      project.settings.height = 1280;
    }
    saveProjectRecord(project, result.scriptText, '# Auto-Directed Scene Blueprint\n\nGenerated offline with local procedural rules + measured production shot packs.\n');
    res.status(201).json({
      projectData: formatProjectResponse(projects.get(pid)),
      scenesJson: result.scenes,
      cast: result.cast,
      aspect: result.aspect,
      paceProfile: result.paceProfile,
      artStyle: result.artStyle,
      totalDuration: result.totalDuration,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/engine/export-queue', (_req, res) => {
  res.json(exportQueue.list());
});

app.post('/api/projects/:id/export-chunked', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const job = exportQueue.enqueue(rec.project, {
    quality: req.body?.quality || 'draft',
    ramSafe: Boolean(req.body?.ramSafe),
  });
  job.aspect = req.body?.aspect === '9:16' ? '9:16' : '16:9';
  if (job.aspect === '9:16') {
    const w = job.settings.width;
    job.settings.width = job.settings.height;
    job.settings.height = w;
  }
  res.status(201).json(job);
});

app.get('/api/projects/:id/bundle', (req, res) => {
  const rec = projects.get(sanitizeId(req.params.id));
  if (!rec) return res.status(404).json({ error: 'Project not found' });
  const actorIds = new Set();
  const bgIds = new Set();
  for (const s of rec.project.scenes) {
    if (s.variables?.actor) actorIds.add(s.variables.actor);
    if (s.variables?.actor2) actorIds.add(s.variables.actor2);
    if (s.variables?.bgSeed) bgIds.add(s.variables.bgSeed);
  }
  const actors = Array.from(actorIds).map((aid) => characterVault.get(aid)).filter(Boolean);
  const backgrounds = Array.from(bgIds).map((bid) => backgroundVault.get(bid)).filter(Boolean);
  res.setHeader('Content-Disposition', `attachment; filename="${rec.project.id}.bundle.json"`);
  res.json({
    schema: 'studio.bundle.v2',
    project: rec.project,
    actors,
    backgrounds,
    motions: listMotionClips(),
    motionTiers: listMotionTiers(),
    emotions: listEmotions(),
    cameras: listCameraTracks(),
    fxPresets: listFxPresets(),
    luts: listLutPresets(),
    environments: ENVIRONMENTS,
  });
});

// SPA fallback
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Cinematic Video Studio running on http://${HOST}:${PORT} (${registry.templates.size} templates loaded)`);
});
