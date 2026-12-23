import { LruCache, mulberry32, pick, range } from './prng.js';

export const BG_CATEGORIES = ['interior', 'street', 'forest', 'lab', 'historical_map', 'horror_room', 'studio_set', 'shorts_neon'];
export const BG_STYLES = ['cartoon', 'horror', 'documentary', 'shorts'];

const BG_PALETTES = {
  cartoon: [
    { skyTop: '#38bdf8', skyBot: '#fef3c7', horizon: '#86efac', mid: '#16a34a', fg: '#b45309', light: '#fef08a', accent: '#f97316' },
    { skyTop: '#60a5fa', skyBot: '#dbeafe', horizon: '#a3e635', mid: '#15803d', fg: '#92400e', light: '#ffffff', accent: '#ef4444' },
    { skyTop: '#1e3a8a', skyBot: '#38bdf8', horizon: '#14b8a6', mid: '#0f766e', fg: '#1d4ed8', light: '#fde047', accent: '#f43f5e' },
    { skyTop: '#f59e0b', skyBot: '#fef3c7', horizon: '#fb923c', mid: '#7c2d12', fg: '#451a03', light: '#fde68a', accent: '#22c55e' },
  ],
  horror: [
    { skyTop: '#020617', skyBot: '#1e293b', horizon: '#0f172a', mid: '#090d16', fg: '#030712', light: '#cbd5e1', accent: '#dc2626' },
    { skyTop: '#09090b', skyBot: '#27272a', horizon: '#18181b', mid: '#111114', fg: '#050507', light: '#f43f5e', accent: '#eab308' },
    { skyTop: '#05080f', skyBot: '#172554', horizon: '#0f172a', mid: '#0a101d', fg: '#02040a', light: '#38bdf8', accent: '#ef4444' },
  ],
  documentary: [
    { skyTop: '#050a14', skyBot: '#1e3a5f', horizon: '#0f172a', mid: '#1e293b', fg: '#0b1120', light: '#6ee7b7', accent: '#10b981' },
    { skyTop: '#0b1120', skyBot: '#1e293b', horizon: '#0f172a', mid: '#334155', fg: '#090d16', light: '#fde68a', accent: '#fbbf24' },
    { skyTop: '#160609', skyBot: '#450a0a', horizon: '#1f0b0e', mid: '#0f172a', fg: '#09090b', light: '#fca5a5', accent: '#ef4444' },
  ],
  shorts: [
    { skyTop: '#0f172a', skyBot: '#312e81', horizon: '#1e1b4b', mid: '#0f172a', fg: '#020617', light: '#22d3ee', accent: '#facc15' },
    { skyTop: '#18181b', skyBot: '#4c1d95', horizon: '#2e1065', mid: '#1e1b4b', fg: '#09090b', light: '#f472b6', accent: '#38bdf8' },
    { skyTop: '#022c22', skyBot: '#065f46', horizon: '#064e3b', mid: '#022c22', fg: '#05080f', light: '#34d399', accent: '#fbbf24' },
  ],
};

const BG_TITLES = {
  interior: ['Sunlit Veranda', 'Mud Cottage Room', 'Classroom Corner', 'Boardroom Lounge', 'Warm Kitchen'],
  street: ['Village Market Lane', 'Rainy Town Road', 'Cyber Alley Dusk', 'Historic Cobble Street', 'Bridge Crossing'],
  forest: ['Banyan Canopy', 'Foggy Pine Ridge', 'Firefly Glade', 'Deep Jungle Trail', 'Moonlit Woods'],
  lab: ['Silicon Cleanroom', 'Quantum Server Bay', 'Night Research Desk', 'AI Foundry Hall', 'Optics Lab'],
  historical_map: ['Trade Route Atlas', 'Continental Pin Grid', 'Indus Basin Relief', 'Global Market Map', 'Archive Blueprint'],
  horror_room: ['Abandoned Corridor', 'Flickering Attic', 'Stormy Cellar', 'Locked Classroom', 'Shadowed Hallway'],
  studio_set: ['Newsroom Anchor Desk', 'Documentary Key Stage', 'Podcast Dark Room', 'Minimalist Briefing', 'Split Screen Grid'],
  shorts_neon: ['Vertical Cyber Grid', 'Creator Glow Stage', 'Kinetic Split Frame', 'Punchy Gradient Arena', 'Pulse Horizon'],
};

const WEATHER_MODES = ['none', 'dust', 'rain', 'fog', 'fireflies', 'sparks'];
const LIGHT_MASKS = ['soft_top', 'radial_spot', 'window_shafts', 'rim_glow', 'vignette_heavy', 'neon_split'];

const bgCache = new LruCache(512);

export function generateBackgroundBlueprint(seed = 1, styleOverride = null, categoryOverride = null) {
  const numSeed = Math.max(1, Math.min(10000000, Math.floor(Number(seed) || 1)));
  const cacheKey = `${numSeed}:${styleOverride || 'auto'}:${categoryOverride || 'auto'}`;
  const cached = bgCache.get(cacheKey);
  if (cached) return cached;

  const rng = mulberry32(numSeed * 7919 + 104729);
  const style = BG_STYLES.includes(styleOverride) ? styleOverride : pick(rng, BG_STYLES);
  const category = BG_CATEGORIES.includes(categoryOverride) ? categoryOverride : pick(rng, BG_CATEGORIES);
  const palette = pick(rng, BG_PALETTES[style]);
  const titleBase = pick(rng, BG_TITLES[category]);

  const bp = {
    schema: 'scene_seed.v1',
    id: `bg_${style.slice(0, 3)}_${category.slice(0, 3)}_${String(numSeed).padStart(4, '0')}`,
    seed: numSeed,
    name: `${titleBase} #${numSeed}`,
    style,
    category,
    tags: [style, category, pick(rng, ['wide', 'medium', 'establish', 'closeup'])],
    palette: { ...palette },
    layers: {
      sky: { type: style === 'documentary' || style === 'shorts' ? 'gradient_grid' : 'gradient_cel', sunSize: range(rng, 0.06, 0.14), sunX: range(rng, 0.2, 0.85) },
      horizon: { silhouette: category === 'street' || category === 'lab' || category === 'studio_set' ? 'skyline' : 'hills', roughness: range(rng, 0.3, 0.9), parallax: 0.25 },
      midground: { motif: category, density: Math.floor(range(rng, 3, 9, 0)), parallax: 0.58 },
      foreground: { groundY: range(rng, 0.68, 0.78), framing: category === 'horror_room' ? 'pillars' : 'edge_depth', parallax: 1.15 },
      lightingMask: pick(rng, LIGHT_MASKS),
    },
    weather: style === 'horror' ? pick(rng, ['fog', 'rain', 'dust']) : style === 'cartoon' ? pick(rng, ['dust', 'fireflies', 'rain', 'none']) : pick(rng, ['none', 'dust', 'sparks']),
    mood: style === 'horror' ? 'tense' : style === 'documentary' ? 'editorial' : style === 'shorts' ? 'energetic' : 'warm',
  };

  bgCache.set(cacheKey, bp);
  return bp;
}

export class BackgroundVault {
  constructor(initialCount = 5000) {
    this.items = [];
    this.byId = new Map();
    this.generateBatch(initialCount, { style: 'all', category: 'all', startSeed: 1, replace: true });
  }

  generateBatch(count = 5000, { style = 'all', category = 'all', startSeed = 1, replace = false } = {}) {
    const safeCount = Math.max(1, Math.min(10000, Math.floor(Number(count) || 5000)));
    const safeStart = Math.max(1, Math.floor(Number(startSeed) || 1));
    const fixedStyle = BG_STYLES.includes(style) ? style : null;
    const fixedCat = BG_CATEGORIES.includes(category) ? category : null;

    if (replace) {
      this.items = [];
      this.byId.clear();
    }
    const t0 = Date.now();
    for (let i = 0; i < safeCount; i += 1) {
      const bp = generateBackgroundBlueprint(safeStart + i, fixedStyle, fixedCat);
      if (!this.byId.has(bp.id)) {
        this.items.push(bp);
        this.byId.set(bp.id, bp);
      }
    }
    return {
      total: this.items.length,
      added: safeCount,
      elapsedMs: Date.now() - t0,
      approxKb: Math.round((this.items.length * 560) / 1024),
    };
  }

  get(id) {
    return this.byId.get(id) || null;
  }

  search({ q = '', style = 'all', category = 'all', offset = 0, limit = 24 } = {}) {
    const query = String(q || '').trim().toLowerCase();
    const st = String(style || 'all').toLowerCase();
    const cat = String(category || 'all').toLowerCase();
    const filtered = this.items.filter((b) => {
      if (st !== 'all' && b.style !== st) return false;
      if (cat !== 'all' && b.category !== cat) return false;
      if (query) {
        const hay = `${b.id} ${b.name} ${b.style} ${b.category} ${b.weather} ${b.tags.join(' ')}`.toLowerCase();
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
      cache: bgCache.stats(),
    };
  }

  matchForText(text, style = 'cartoon') {
    const lower = String(text || '').toLowerCase();
    let cat = 'street';
    if (/forest|jungle|tree|wood|canopy/.test(lower)) cat = 'forest';
    else if (/room|hall|attic|house|door|school|veranda|home/.test(lower)) cat = style === 'horror' ? 'horror_room' : 'interior';
    else if (/lab|chip|silicon|ai|server|code|data/.test(lower)) cat = 'lab';
    else if (/map|country|city|route|global|world|history/.test(lower)) cat = 'historical_map';
    else if (/studio|stage|news|board|ceo|stock|market|revenue/.test(lower)) cat = 'studio_set';
    else if (style === 'shorts') cat = 'shorts_neon';

    const hit = this.items.find((b) => b.style === style && b.category === cat);
    return hit || this.items.find((b) => b.style === style) || generateBackgroundBlueprint(1, style, cat);
  }
}

export function getBackgroundCacheStats() {
  return bgCache.stats();
}
