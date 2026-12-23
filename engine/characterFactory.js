import { LruCache, mulberry32, pick, range } from './prng.js';

export const STYLES = ['cartoon', 'horror', 'documentary'];

const NAMES = {
  cartoon: [
    'Chunnu', 'Mina', 'Gappu', 'Tinku', 'Rani', 'Raju', 'Bittu', 'Munna',
    'Chintu', 'Pihu', 'Aarav', 'Zara', 'Noor', 'Kavi', 'Tara', 'Veer',
    'Kaku', 'Bunty', 'Gudiya', 'Milo', 'Pip', 'Sona', 'Ladoo', 'Bhola',
  ],
  horror: [
    'Vesper', 'Morrow', 'Harrow', 'Sable', 'Noctis', 'Wraith', 'Vane', 'Corvus',
    'Hollow', 'Mire', 'Ash', 'Gloom', 'Bram', 'Rook', 'Vex', 'Shade',
    'Grimm', 'Dusk', 'Kael', 'Omen', 'Soren', 'Thorn', 'Mara', 'Edda',
  ],
  documentary: [
    'Dr. Hayes', 'Prof. Patel', 'Maya Lin', 'Omar Farooq', 'Elena Vance', 'David Chen',
    'Sara Khan', 'Marcus Reed', 'Priya Nair', 'Jonas Berg', 'Leila Haddad', 'Tomás Rivera',
    'Claire Wu', 'Nadia Ali', 'Arjun Mehta', 'Hannah Cole', 'Kenji Sato', 'Samira Roy',
  ],
};

const ROLES = {
  cartoon: ['hero_kid', 'best_friend', 'elder', 'bully', 'teacher', 'parent', 'traveler', 'sage'],
  horror: ['survivor', 'caretaker', 'apparition', 'investigator', 'villager', 'shadow_figure', 'child_ghost'],
  documentary: ['host', 'founder', 'analyst', 'engineer', 'historian', 'regulator', 'journalist', 'witness'],
};

const HEAD_SHAPES = {
  cartoon: ['round', 'coco_oval', 'soft_pear', 'chubby_square'],
  horror: ['gaunt_oval', 'hollow_skull', 'sharp_diamond', 'tall_narrow'],
  documentary: ['balanced_oval', 'editorial_square', 'refined_oval'],
};

const EYE_STYLES = {
  cartoon: ['big_expressive', 'sparkle_round', 'cheeky_half', 'wide_innocent'],
  horror: ['hollow_dark', 'tiny_pupil', 'sunken_wide', 'glowing_slit'],
  documentary: ['calm_oval', 'focused_sharp', 'glasses_oval'],
};

const BROW_STYLES = {
  cartoon: ['soft_arch', 'thick_playful', 'raised_curious', 'angry_v'],
  horror: ['steep_dread', 'crooked_sharp', 'missing', 'heavy_shadow'],
  documentary: ['clean_flat', 'slight_arch', 'analytical'],
};

const MOUTH_STYLES = {
  cartoon: ['smile_arc', 'open_grin', 'small_o', 'smirk', 'neutral_curve'],
  horror: ['flat_thin', 'tremble_wave', 'wide_scream', 'stitched'],
  documentary: ['composed', 'slight_smile', 'speaking_mid'],
};

const HAIR_STYLES = {
  cartoon: ['spiky_short', 'side_swoop', 'bun_classic', 'curly_puff', 'bob_cut', 'elder_turban', 'bald_fringe'],
  horror: ['messy_strands', 'slick_dark', 'wild_tangle', 'hooded', 'thin_wisps'],
  documentary: ['neat_part', 'slick_back', 'short_crop', 'bob_modern', 'silver_side', 'curly_tidy'],
};

const OUTFITS = {
  cartoon: ['school_uniform', 'kurta_vest', 'saree_drape', 'explorer_tunic', 'saffron_robe', 'village_shirt'],
  horror: ['tattered_coat', 'rain_trench', 'victorian_shirt', 'asylum_tunic', 'dark_cloak'],
  documentary: ['leather_jacket', 'navy_blazer', 'editorial_sweater', 'trench_coat', 'oxford_shirt'],
};

const ACCESSORIES = {
  cartoon: ['none', 'backpack', 'bindi', 'round_cap', 'scarf', 'beads'],
  horror: ['none', 'lantern_belt', 'bandages', 'crack_mask', 'hood_trim', 'iron_key'],
  documentary: ['none', 'glasses', 'lapel_mic', 'lanyard', 'earpiece', 'pocket_square'],
};

const PROPS = {
  cartoon: ['none', 'red_umbrella', 'book', 'tiffin_box', 'lantern', 'stick', 'flower'],
  horror: ['none', 'flicker_lantern', 'old_key', 'broken_doll', 'flashlight', 'umbrella_torn'],
  documentary: ['none', 'tablet', 'folder', 'pointer', 'notebook', 'mic_hand'],
};

const PALETTES = {
  cartoon: [
    { skin: '#d89b6e', skinShade: '#b8764b', hair: '#1d1c24', primary: '#f8fafc', secondary: '#1e3a8a', accent: '#ef4444', outline: '#18181b' },
    { skin: '#efc19a', skinShade: '#cc956c', hair: '#3b2416', primary: '#f97316', secondary: '#fef3c7', accent: '#2563eb', outline: '#1f1612' },
    { skin: '#c48358', skinShade: '#9a5f3b', hair: '#111827', primary: '#f59e0b', secondary: '#78350f', accent: '#10b981', outline: '#1b1411' },
    { skin: '#f3cfb3', skinShade: '#d3a37e', hair: '#4a2c1c', primary: '#38bdf8', secondary: '#1e293b', accent: '#fbbf24', outline: '#111827' },
    { skin: '#a86b47', skinShade: '#814a2d', hair: '#e5e7eb', primary: '#fde68a', secondary: '#92400e', accent: '#dc2626', outline: '#1c120e' },
    { skin: '#e6b186', skinShade: '#c3885c', hair: '#27272a', primary: '#22c55e', secondary: '#14532d', accent: '#facc15', outline: '#111827' },
  ],
  horror: [
    { skin: '#cbd5e1', skinShade: '#64748b', hair: '#09090b', primary: '#1e293b', secondary: '#090d16', accent: '#dc2626', outline: '#020617' },
    { skin: '#b8c0b4', skinShade: '#697268', hair: '#18181b', primary: '#27272a', secondary: '#141715', accent: '#eab308', outline: '#09090b' },
    { skin: '#a1a1aa', skinShade: '#52525b', hair: '#1f1a1c', primary: '#3f1d24', secondary: '#0f172a', accent: '#f43f5e', outline: '#050507' },
    { skin: '#d1d5db', skinShade: '#71717a', hair: '#111827', primary: '#172026', secondary: '#0b0f13', accent: '#38bdf8', outline: '#030712' },
  ],
  documentary: [
    { skin: '#dfb18e', skinShade: '#b88361', hair: '#1f2937', primary: '#111827', secondary: '#1e293b', accent: '#10b981', outline: '#090d16' },
    { skin: '#c68e67', skinShade: '#9a6543', hair: '#18181b', primary: '#1e3a5f', secondary: '#0f172a', accent: '#fbbf24', outline: '#0b1120' },
    { skin: '#f0cbb0', skinShade: '#cba081', hair: '#475569', primary: '#334155', secondary: '#0f172a', accent: '#38bdf8', outline: '#090d16' },
    { skin: '#a97451', skinShade: '#815236', hair: '#111827', primary: '#292524', secondary: '#1c1917', accent: '#f59e0b', outline: '#0c0a09' },
  ],
};

const TAG_BY_ROLE = {
  hero_kid: ['lead', 'kid', 'expressive'],
  best_friend: ['sidekick', 'kid', 'cheerful'],
  elder: ['wise', 'adult', 'mentor'],
  bully: ['rival', 'school', 'comic'],
  teacher: ['school', 'adult', 'strict'],
  parent: ['family', 'adult', 'warm'],
  traveler: ['adventure', 'outdoor'],
  sage: ['magic', 'mentor', 'forest'],
  survivor: ['lead', 'tense', 'night'],
  caretaker: ['eerie', 'indoor'],
  apparition: ['supernatural', 'ghost', 'glow'],
  investigator: ['lead', 'flashlight'],
  villager: ['crowd', 'rural'],
  shadow_figure: ['antagonist', 'silhouette'],
  child_ghost: ['eerie', 'kid'],
  host: ['lead', 'studio', 'narrator'],
  founder: ['executive', 'keynote', 'lead'],
  analyst: ['finance', 'data'],
  engineer: ['tech', 'silicon'],
  historian: ['archive', 'academic'],
  regulator: ['governance', 'policy'],
  journalist: ['press', 'field'],
  witness: ['interview', 'close-up'],
};

const characterCache = new LruCache(512);

/**
 * Deterministically generate a lightweight (~600 byte) Character JSON Blueprint
 * from a numeric seed (0..9999+). Zero duplicate images.
 */
export function generateCharacterBlueprint(seed = 1, styleOverride = null) {
  const numSeed = Math.max(1, Math.min(1000000, Math.floor(Number(seed) || 1)));
  const cacheKey = `${numSeed}:${styleOverride || 'auto'}`;
  const cached = characterCache.get(cacheKey);
  if (cached) return cached;

  const rng = mulberry32(numSeed * 9301 + 49297);
  const style = STYLES.includes(styleOverride) ? styleOverride : pick(rng, STYLES);
  const nameList = NAMES[style];
  const baseName = pick(rng, nameList);
  const role = pick(rng, ROLES[style]);
  const palette = pick(rng, PALETTES[style]);

  // Coco-inspired expressive proportions for cartoon, elongated for horror, grounded for doc
  const headScale = style === 'cartoon' ? range(rng, 1.18, 1.38) : style === 'horror' ? range(rng, 0.92, 1.12) : range(rng, 0.96, 1.06);
  const bodyHeight = style === 'horror' ? range(rng, 1.1, 1.28) : role.includes('kid') ? range(rng, 0.72, 0.86) : range(rng, 0.95, 1.12);
  const shoulderWidth = role === 'bully' ? range(rng, 1.18, 1.32) : style === 'horror' ? range(rng, 0.76, 0.92) : range(rng, 0.9, 1.1);
  const outlineWidth = style === 'cartoon' ? range(rng, 2.8, 3.6, 1) : style === 'horror' ? range(rng, 2.0, 2.8, 1) : range(rng, 1.6, 2.2, 1);

  const blueprint = {
    schema: 'character.v1',
    id: `char_${style.slice(0, 3)}_${String(numSeed).padStart(4, '0')}`,
    seed: numSeed,
    name: `${baseName} #${numSeed}`,
    shortName: baseName,
    style,
    role,
    tags: [style, role, ...(TAG_BY_ROLE[role] || [])],
    proportions: {
      headScale,
      bodyHeight,
      shoulderWidth,
      armLength: style === 'horror' ? range(rng, 1.08, 1.22) : range(rng, 0.95, 1.06),
      eyeSpacing: range(rng, 0.92, 1.1),
      outlineWidth,
    },
    parts: {
      head: pick(rng, HEAD_SHAPES[style]),
      eyes: pick(rng, EYE_STYLES[style]),
      brows: pick(rng, BROW_STYLES[style]),
      mouth: pick(rng, MOUTH_STYLES[style]),
      hair: pick(rng, HAIR_STYLES[style]),
      outfit: pick(rng, OUTFITS[style]),
      accessory: pick(rng, ACCESSORIES[style]),
      prop: pick(rng, PROPS[style]),
    },
    palette: { ...palette },
    defaultMotion: style === 'horror' ? 'fear_tremble' : style === 'documentary' ? 'doc_emphasis' : 'idle',
    voiceProfile: {
      pitch: role.includes('kid') ? range(rng, 1.28, 1.46) : role === 'bully' || style === 'horror' ? range(rng, 0.72, 0.88) : range(rng, 0.92, 1.14),
      rate: style === 'documentary' ? range(rng, 0.94, 1.02) : range(rng, 0.9, 1.06),
    },
  };

  characterCache.set(cacheKey, blueprint);
  return blueprint;
}

export class CharacterVault {
  constructor(initialCount = 600) {
    this.items = [];
    this.byId = new Map();
    this.generateBatch(initialCount, { style: 'all', startSeed: 1, replace: true });
  }

  generateBatch(count = 600, { style = 'all', startSeed = 1, replace = false } = {}) {
    const safeCount = Math.max(1, Math.min(10000, Math.floor(Number(count) || 600)));
    const safeStart = Math.max(1, Math.floor(Number(startSeed) || 1));
    const fixedStyle = STYLES.includes(style) ? style : null;

    if (replace) {
      this.items = [];
      this.byId.clear();
    }

    const t0 = Date.now();
    for (let i = 0; i < safeCount; i += 1) {
      const seed = safeStart + i;
      const bp = generateCharacterBlueprint(seed, fixedStyle);
      if (!this.byId.has(bp.id)) {
        this.items.push(bp);
        this.byId.set(bp.id, bp);
      }
    }
    const elapsedMs = Date.now() - t0;
    return {
      total: this.items.length,
      added: safeCount,
      elapsedMs,
      approxKb: Math.round((this.items.length * 640) / 1024),
    };
  }

  get(id) {
    return this.byId.get(id) || null;
  }

  search({ q = '', style = 'all', role = 'all', tag = '', offset = 0, limit = 24 } = {}) {
    const query = String(q || '').trim().toLowerCase();
    const styleFilter = String(style || 'all').toLowerCase();
    const roleFilter = String(role || 'all').toLowerCase();
    const tagFilter = String(tag || '').trim().toLowerCase();

    const filtered = this.items.filter((c) => {
      if (styleFilter !== 'all' && c.style !== styleFilter) return false;
      if (roleFilter !== 'all' && c.role !== roleFilter) return false;
      if (tagFilter && !c.tags.some((t) => t.toLowerCase().includes(tagFilter))) return false;
      if (query) {
        const hay = `${c.id} ${c.name} ${c.style} ${c.role} ${c.tags.join(' ')} ${c.parts.outfit} ${c.parts.prop}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const safeOffset = Math.max(0, Number(offset) || 0);
    const safeLimit = Math.max(1, Math.min(96, Number(limit) || 24));
    return {
      total: filtered.length,
      vaultTotal: this.items.length,
      offset: safeOffset,
      limit: safeLimit,
      items: filtered.slice(safeOffset, safeOffset + safeLimit),
      cache: characterCache.stats(),
    };
  }

  findByStyleAndRole(style, role, fallbackIndex = 0) {
    const matches = this.items.filter((c) => c.style === style && (!role || c.role === role));
    if (matches.length) return matches[fallbackIndex % matches.length];
    const styleMatches = this.items.filter((c) => c.style === style);
    if (styleMatches.length) return styleMatches[fallbackIndex % styleMatches.length];
    return this.items[fallbackIndex % this.items.length] || generateCharacterBlueprint(1, style);
  }
}

export function getCharacterCacheStats() {
  return characterCache.stats();
}
