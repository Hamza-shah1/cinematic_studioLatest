// Code-driven FX Stack & Node Rack
// Alight Motion + After Effects + DaVinci Resolve equivalents (zero external APIs)

export const LUT_PRESETS = {
  neutral: { id: 'neutral', label: 'Neutral Rec.709', brightness: 1, contrast: 1, saturate: 1, hue: 0, tint: 'rgba(0,0,0,0)' },
  dhruv_clean: { id: 'dhruv_clean', label: 'Doc Clean (Crisp Editorial)', brightness: 1.03, contrast: 1.12, saturate: 1.06, hue: 0, tint: 'rgba(16,185,129,0.06)' },
  teal_orange: { id: 'teal_orange', label: 'Cinema Teal & Orange', brightness: 0.98, contrast: 1.18, saturate: 1.18, hue: -6, tint: 'rgba(14,165,233,0.12)' },
  noir_horror: { id: 'noir_horror', label: 'Noir Horror (Desat)', brightness: 0.86, contrast: 1.32, saturate: 0.45, hue: 12, tint: 'rgba(153,27,27,0.14)' },
  kodak_warm: { id: 'kodak_warm', label: 'Kodak Warm Gold', brightness: 1.04, contrast: 1.1, saturate: 1.14, hue: 4, tint: 'rgba(245,158,11,0.12)' },
  shorts_punch: { id: 'shorts_punch', label: 'Shorts Viral Punch', brightness: 1.06, contrast: 1.24, saturate: 1.32, hue: 0, tint: 'rgba(56,189,248,0.08)' },
};

export const FX_PRESETS = {
  cartoon: {
    schema: 'fx_stack.v1',
    id: 'cartoon_vibrant',
    label: 'Cartoon Vibrant',
    alightMotion: { oscillate: 0, waveWarp: 0, tileMirror: false, motionBlur: 0, glow: 0.25, chromaticSplit: 0 },
    afterEffects: { card3dTiltX: 0, card3dTiltY: 0, puppetWarp: 0.15, parallaxDepth: 1.0, maskMatte: 'none' },
    davinci: { lut: 'kodak_warm', filmGrain: 0.08, halation: 0.12, vignette: 0.18, blendMode: 'normal' },
    smartShape: 'speech_bubble',
    docLayout: 'none',
  },
  horror: {
    schema: 'fx_stack.v1',
    id: 'horror_noir',
    label: 'Horror Tension Noir',
    alightMotion: { oscillate: 0.2, waveWarp: 0.18, tileMirror: false, motionBlur: 0.15, glow: 0.1, chromaticSplit: 0.35 },
    afterEffects: { card3dTiltX: 0, card3dTiltY: 0, puppetWarp: 0.35, parallaxDepth: 1.25, maskMatte: 'circle' },
    davinci: { lut: 'noir_horror', filmGrain: 0.42, halation: 0.38, vignette: 0.72, blendMode: 'multiply' },
    smartShape: 'warning_triangle',
    docLayout: 'none',
  },
  documentary: {
    schema: 'fx_stack.v1',
    id: 'doc_editorial',
    label: 'Documentary Clean (Editorial)',
    alightMotion: { oscillate: 0, waveWarp: 0, tileMirror: false, motionBlur: 0, glow: 0.12, chromaticSplit: 0 },
    afterEffects: { card3dTiltX: 0, card3dTiltY: 0, puppetWarp: 0, parallaxDepth: 1.15, maskMatte: 'letterbox' },
    davinci: { lut: 'dhruv_clean', filmGrain: 0.12, halation: 0.15, vignette: 0.34, blendMode: 'normal' },
    smartShape: 'map_pin',
    docLayout: 'callout',
  },
  shorts: {
    schema: 'fx_stack.v1',
    id: 'shorts_punch',
    label: 'Shorts Hook Punch (9:16)',
    alightMotion: { oscillate: 0.1, waveWarp: 0, tileMirror: false, motionBlur: 0.1, glow: 0.35, chromaticSplit: 0.2 },
    afterEffects: { card3dTiltX: 4, card3dTiltY: -4, puppetWarp: 0.1, parallaxDepth: 1.3, maskMatte: 'none' },
    davinci: { lut: 'shorts_punch', filmGrain: 0.06, halation: 0.2, vignette: 0.22, blendMode: 'screen' },
    smartShape: 'lightning_bolt',
    docLayout: 'evidence',
  },
};

export function listFxPresets() {
  return Object.values(FX_PRESETS);
}

export function listLutPresets() {
  return Object.values(LUT_PRESETS);
}

export function sanitizeFxStack(input = {}, fallbackStyle = 'documentary') {
  const base = FX_PRESETS[fallbackStyle] || FX_PRESETS.documentary;
  const clamp = (v, min, max, d) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : d;
  };
  return {
    schema: 'fx_stack.v1',
    id: String(input.id || base.id),
    label: String(input.label || base.label),
    alightMotion: {
      oscillate: clamp(input.alightMotion?.oscillate, 0, 1, base.alightMotion.oscillate),
      waveWarp: clamp(input.alightMotion?.waveWarp, 0, 1, base.alightMotion.waveWarp),
      tileMirror: Boolean(input.alightMotion?.tileMirror ?? base.alightMotion.tileMirror),
      motionBlur: clamp(input.alightMotion?.motionBlur, 0, 1, base.alightMotion.motionBlur),
      glow: clamp(input.alightMotion?.glow, 0, 1, base.alightMotion.glow),
      chromaticSplit: clamp(input.alightMotion?.chromaticSplit, 0, 1, base.alightMotion.chromaticSplit),
    },
    afterEffects: {
      card3dTiltX: clamp(input.afterEffects?.card3dTiltX, -20, 20, base.afterEffects.card3dTiltX),
      card3dTiltY: clamp(input.afterEffects?.card3dTiltY, -20, 20, base.afterEffects.card3dTiltY),
      puppetWarp: clamp(input.afterEffects?.puppetWarp, 0, 1, base.afterEffects.puppetWarp),
      parallaxDepth: clamp(input.afterEffects?.parallaxDepth, 0.5, 2, base.afterEffects.parallaxDepth),
      maskMatte: ['none', 'letterbox', 'circle', 'split'].includes(input.afterEffects?.maskMatte) ? input.afterEffects.maskMatte : base.afterEffects.maskMatte,
    },
    davinci: {
      lut: LUT_PRESETS[input.davinci?.lut] ? input.davinci.lut : base.davinci.lut,
      filmGrain: clamp(input.davinci?.filmGrain, 0, 1, base.davinci.filmGrain),
      halation: clamp(input.davinci?.halation, 0, 1, base.davinci.halation),
      vignette: clamp(input.davinci?.vignette, 0, 1, base.davinci.vignette),
      blendMode: ['normal', 'screen', 'multiply', 'overlay'].includes(input.davinci?.blendMode) ? input.davinci.blendMode : base.davinci.blendMode,
    },
    smartShape: String(input.smartShape || base.smartShape || 'none'),
    docLayout: ['none', 'callout', 'split', 'evidence', 'map_pin'].includes(input.docLayout) ? input.docLayout : base.docLayout,
  };
}
