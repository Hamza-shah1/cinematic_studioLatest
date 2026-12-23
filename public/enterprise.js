import { drawProceduralCharacter } from '/rigRenderer.js';
import { drawBackgroundFromSeed, drawSmartShape, drawWeatherParticles } from '/smartShapes.js';
import { analyzeAudioFileLipSync, textToLipSync, sampleLipSyncAt } from '/lipsync.js';

const $ = (id) => document.getElementById(id);

const entState = {
  undoStack: [],
  redoStack: [],
  fxActor: null,
  fxBg: null,
  fxMotion: null,
  fxRaf: null,
  lastMs: 0,
  fxPresets: [],
  luts: {},
  lipSyncCues: textToLipSync('Heavy rain poured outside the school veranda and everyone felt scared.', 5.0),
};

function getBridge() {
  return window.StudioBridge || {
    setStatus: () => {},
    isRamSafe: () => false,
    switchTab: () => {},
  };
}

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

function captureFxSnapshot() {
  return {
    lut: $('fx-lut')?.value || 'dhruv_clean',
    shape: $('fx-shape')?.value || 'map_pin',
    matte: $('fx-matte')?.value || 'letterbox',
    glow: Number($('fx-glow')?.value || 0),
    chroma: Number($('fx-chroma')?.value || 0),
    wave: Number($('fx-wave')?.value || 0),
    grain: Number($('fx-grain')?.value || 0),
    vig: Number($('fx-vig')?.value || 0),
    tilt: Number($('fx-tilt')?.value || 0),
    rigView: $('rig-view')?.value || 'three_quarter',
    rigEmotion: $('rig-emotion')?.value || 'calm_focus',
    rigMotion: $('rig-motion')?.value || 'talk_gesture',
    rigWeather: $('rig-weather')?.value || 'rain',
    rigMseed: Number($('rig-mseed')?.value || 108),
    rigArtStyle: $('rig-artstyle')?.value || 'soft',
    rigFraming: $('rig-framing')?.value || 'medium',
    camOverride: Boolean($('cam-override-on')?.checked),
    camZoom: Number($('cam-ov-zoom')?.value || 1),
    camPanX: Number($('cam-ov-panx')?.value || 0),
    camBlur: Number($('cam-ov-blur')?.value || 0),
  };
}

function applyFxSnapshot(snap, pushUndo = false) {
  if (pushUndo) {
    entState.undoStack.push(captureFxSnapshot());
    if (entState.undoStack.length > 40) entState.undoStack.shift();
    entState.redoStack.length = 0;
  }
  if (!snap) return;
  if ($('fx-lut')) $('fx-lut').value = snap.lut;
  if ($('fx-shape')) $('fx-shape').value = snap.shape;
  if ($('fx-matte')) $('fx-matte').value = snap.matte;
  if ($('fx-glow')) $('fx-glow').value = String(snap.glow);
  if ($('fx-chroma')) $('fx-chroma').value = String(snap.chroma);
  if ($('fx-wave')) $('fx-wave').value = String(snap.wave);
  if ($('fx-grain')) $('fx-grain').value = String(snap.grain);
  if ($('fx-vig')) $('fx-vig').value = String(snap.vig);
  if ($('fx-tilt')) $('fx-tilt').value = String(snap.tilt);
  if ($('rig-view') && snap.rigView) $('rig-view').value = snap.rigView;
  if ($('rig-emotion') && snap.rigEmotion) $('rig-emotion').value = snap.rigEmotion;
  if ($('rig-motion') && snap.rigMotion) $('rig-motion').value = snap.rigMotion;
  if ($('rig-weather') && snap.rigWeather) $('rig-weather').value = snap.rigWeather;
  if ($('rig-mseed') && snap.rigMseed) $('rig-mseed').value = String(snap.rigMseed);
  if ($('rig-artstyle') && snap.rigArtStyle) $('rig-artstyle').value = snap.rigArtStyle;
  if ($('rig-framing') && snap.rigFraming) $('rig-framing').value = snap.rigFraming;
  if ($('cam-override-on')) $('cam-override-on').checked = Boolean(snap.camOverride);
  if ($('cam-ov-zoom')) $('cam-ov-zoom').value = String(snap.camZoom);
  if ($('cam-ov-panx')) $('cam-ov-panx').value = String(snap.camPanX);
  if ($('cam-ov-blur')) $('cam-ov-blur').value = String(snap.camBlur);
  refreshMotionVariant();
  updateFxJsonOut();
}

async function refreshMotionVariant() {
  const clip = $('rig-motion')?.value || 'talk_gesture';
  const emotion = $('rig-emotion')?.value || 'calm_focus';
  const view = $('rig-view')?.value || 'three_quarter';
  const seed = Number($('rig-mseed')?.value || 108);
  try {
    entState.fxMotion = await fetchJson(`/api/engine/motions/variant?clip=${encodeURIComponent(clip)}&emotion=${encodeURIComponent(emotion)}&view=${encodeURIComponent(view)}&seed=${seed}`);
    updateFxJsonOut();
  } catch {
    // Keep last active motion variant if offline
  }
}

function updateFxJsonOut() {
  const s = captureFxSnapshot();
  if ($('fx-json-out')) {
    $('fx-json-out').textContent = JSON.stringify({
      schema: 'fx_stack.v1',
      rig: { viewAngle: s.rigView, artStyle: s.rigArtStyle, framing: s.rigFraming, emotion: s.rigEmotion, motion: s.rigMotion, variantSeed: s.rigMseed, variantId: entState.fxMotion?.variantId || null, weather: s.rigWeather },
      alightMotion: { glow: s.glow, chromaticSplit: s.chroma, waveWarp: s.wave },
      afterEffects: { card3dTiltY: s.tilt, maskMatte: s.matte },
      davinci: { lut: s.lut, filmGrain: s.grain, vignette: s.vig },
      parallax: { bg: 0.4, char: 1.0, fg: 1.4 },
      lipSync: { hz: 12, cues: entState.lipSyncCues.length },
      smartShape: s.shape,
      cameraOverride: { enabled: s.camOverride, zoom: s.camZoom, panX: s.camPanX, focusBlur: s.camBlur },
    }, null, 2);
  }
}

function doUndo() {
  if (!entState.undoStack.length) return getBridge().setStatus('Nothing to undo.');
  entState.redoStack.push(captureFxSnapshot());
  applyFxSnapshot(entState.undoStack.pop(), false);
  getBridge().setStatus(`Undo applied (${entState.undoStack.length} step(s) left).`);
}

function doRedo() {
  if (!entState.redoStack.length) return getBridge().setStatus('Nothing to redo.');
  entState.undoStack.push(captureFxSnapshot());
  applyFxSnapshot(entState.redoStack.pop(), false);
  getBridge().setStatus(`Redo applied (${entState.redoStack.length} step(s) left).`);
}

// Background Seed Vault loader
async function loadBgVault() {
  const style = $('bg-style')?.value || 'all';
  const cat = $('bg-cat')?.value || 'all';
  const limit = getBridge().isRamSafe() ? 8 : 12;
  try {
    const data = await fetchJson(`/api/engine/backgrounds?style=${encodeURIComponent(style)}&category=${encodeURIComponent(cat)}&limit=${limit}`);
    const grid = $('bg-grid');
    if (!grid) return;
    grid.innerHTML = '';
    for (const bp of data.items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'char-tile';
      const cv = document.createElement('canvas');
      cv.width = 160;
      cv.height = 96;
      const ctx = cv.getContext('2d');
      drawBackgroundFromSeed(ctx, bp, cv.width, cv.height, 0, 0);
      const t = document.createElement('strong');
      t.textContent = bp.name;
      const sub = document.createElement('span');
      sub.textContent = `${bp.style} · ${bp.category} · ${bp.weather}`;
      card.appendChild(cv);
      card.appendChild(t);
      card.appendChild(sub);
      card.addEventListener('click', () => {
        entState.fxBg = bp;
        getBridge().setStatus(`Loaded background seed ${bp.id} into FX Nodes stage.`);
      });
      grid.appendChild(card);
    }
    if ($('bg-stats')) {
      $('bg-stats').textContent = `Background Vault: ${data.vaultTotal.toLocaleString()} seeds · ~${Math.round((data.vaultTotal * 560) / 1024)} KB · LRU cache hits: ${data.cache.hits}`;
    }
  } catch (err) {
    getBridge().setStatus(`Background vault error: ${err.message}`, true);
  }
}

async function synthRandomBg() {
  const style = $('bg-style')?.value || 'all';
  const cat = $('bg-cat')?.value || 'all';
  const seed = Math.floor(Math.random() * 900000) + 5001;
  try {
    const bp = await fetchJson(`/api/engine/backgrounds/synth?seed=${seed}&style=${encodeURIComponent(style)}&category=${encodeURIComponent(cat)}`);
    entState.fxBg = bp;
    getBridge().setStatus(`Synthesized new background ${bp.id} on the fly — open FX Nodes to view.`);
  } catch (err) {
    getBridge().setStatus(err.message, true);
  }
}

// Pin / Reroll Character Vault active blueprint
async function rerollPinnedCharacter() {
  const jsonEl = $('vi-json');
  if (!jsonEl?.textContent) return;
  let current = null;
  try { current = JSON.parse(jsonEl.textContent); } catch { return; }
  if (!current?.id) return;
  const pinned = Array.from(document.querySelectorAll('.pin-chk:checked')).map((el) => el.value);
  try {
    const updated = await fetchJson(`/api/engine/characters/${encodeURIComponent(current.id)}/reroll`, {
      method: 'POST',
      body: JSON.stringify({ pinned }),
    });
    jsonEl.textContent = JSON.stringify(updated, null, 2);
    entState.fxActor = updated;
    getBridge().setStatus(`Rerolled ${updated.id} (pinned: ${pinned.join(', ') || 'none'}).`);
  } catch (err) {
    getBridge().setStatus(err.message, true);
  }
}

async function loadFxMeta() {
  try {
    const data = await fetchJson('/api/engine/fx');
    entState.fxPresets = data.presets || [];
    entState.luts = Object.fromEntries((data.luts || []).map((l) => [l.id, l]));
    if (!entState.fxActor) entState.fxActor = await fetchJson('/api/engine/characters/synth?seed=42&style=documentary');
    if (!entState.fxBg) entState.fxBg = await fetchJson('/api/engine/backgrounds/synth?seed=77&style=documentary&category=studio_set');
  } catch {
    // Non-blocking
  }
}

function startFxLoop() {
  if (entState.fxRaf) return;
  const tick = (now) => {
    const panel = $('tab-fx');
    if (!panel || !panel.classList.contains('active')) {
      entState.fxRaf = null;
      return;
    }
    const lowRam = getBridge().isRamSafe();
    const minGap = lowRam ? 66 : 24;
    if (now - entState.lastMs >= minGap) {
      entState.lastMs = now;
      const cv = $('fx-canvas');
      const ctx = cv?.getContext('2d');
      if (ctx) {
        const s = captureFxSnapshot();
        const isVert = $('global-aspect')?.value === '9:16';
        const targetW = isVert ? (lowRam ? 270 : 360) : (lowRam ? 480 : 640);
        const targetH = isVert ? (lowRam ? 480 : 640) : (lowRam ? 270 : 360);
        if (cv.width !== targetW || cv.height !== targetH) {
          cv.width = targetW;
          cv.height = targetH;
        }
        const W = cv.width;
        const H = cv.height;
        const t = now / 1000;
        const lut = entState.luts[s.lut] || { brightness: 1, contrast: 1, saturate: 1, hue: 0, tint: 'rgba(0,0,0,0)' };

        ctx.save();
        ctx.clearRect(0, 0, W, H);
        const filterStr = `brightness(${lut.brightness}) contrast(${lut.contrast}) saturate(${lut.saturate}) hue-rotate(${lut.hue}deg)${s.camOverride && s.camBlur > 0 ? ` blur(${s.camBlur}px)` : ''}`;
        ctx.filter = filterStr;

        const waveOffset = s.wave > 0 ? Math.sin(t * 4) * (s.wave * 10) : 0;
        const zoom = s.camOverride ? s.camZoom : (1.03 + Math.sin(t * 0.7) * 0.03);
        const panX = s.camOverride ? s.camPanX : (Math.sin(t * 0.5) * 18 + waveOffset);

        ctx.translate(W * 0.5, H * 0.5);
        ctx.scale(zoom, zoom);
        if (s.tilt !== 0) {
          ctx.transform(1, 0, s.tilt * 0.008, 1, 0, 0);
        }
        ctx.translate(-W * 0.5, -H * 0.5);

        drawBackgroundFromSeed(ctx, entState.fxBg, W, H, panX, 0);
        if (entState.fxActor) {
          const fMult = s.rigFraming === 'extreme_close_up' ? 1.52 : s.rigFraming === 'close_up' ? 1.3 : s.rigFraming === 'wide' ? 0.84 : 1.0;
          const viseme = sampleLipSyncAt(entState.lipSyncCues, t, true);
          drawProceduralCharacter(ctx, entState.fxActor, {
            x: W * 0.5 - panX * 1.0,
            y: H * (isVert ? 0.72 : 0.8) + (s.rigFraming === 'close_up' || s.rigFraming === 'extreme_close_up' ? H * 0.14 : 0),
            scale: (isVert ? 1.1 : 1.08) * fMult,
            t,
            facing: 1,
            artStyle: s.rigArtStyle,
            viewAngle: s.rigView,
            emotion: entState.fxMotion?.emotion || s.rigEmotion,
            motion: entState.fxMotion?.tracks || { bodyBob: { amp: 3, freq: 0.7 }, armSwingR: { base: -0.9, amp: 0.2, freq: 1.4 }, headTilt: { amp: 0.06, freq: 0.6 }, openHand: true },
            speaking: true,
            viseme,
          });
        }
        drawWeatherParticles(ctx, s.rigWeather, W, H, t, lowRam);
        drawSmartShape(ctx, s.shape, W * 0.78, H * 0.28, Math.min(W, H) * 0.11, s.lut === 'noir_horror' ? '#ef4444' : '#fbbf24', t);
        ctx.filter = 'none';
        ctx.restore();

        // DaVinci Tint / Halation
        if (lut.tint) {
          ctx.fillStyle = lut.tint;
          ctx.fillRect(0, 0, W, H);
        }
        if (s.glow > 0.02) {
          const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 20, W * 0.5, H * 0.45, W * 0.55);
          g.addColorStop(0, `rgba(251,191,36,${s.glow * 0.22})`);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, W, H);
        }
        // Alight Motion Chromatic Split simulation
        if (s.chroma > 0.05) {
          const off = Math.round(s.chroma * 8);
          ctx.strokeStyle = 'rgba(239,68,68,0.45)';
          ctx.lineWidth = 3;
          ctx.strokeRect(off, 0, W - off * 2, H);
          ctx.strokeStyle = 'rgba(56,189,248,0.45)';
          ctx.strokeRect(0, 0, W - off, H);
        }
        // Film Grain (pooled lightweight dots)
        if (s.grain > 0.02 && !lowRam) {
          ctx.fillStyle = `rgba(255,255,255,${s.grain * 0.16})`;
          const count = Math.round(s.grain * 180);
          for (let i = 0; i < count; i += 1) {
            ctx.fillRect(((i * 97 + Math.floor(now)) % W), ((i * 53 + Math.floor(now * 0.7)) % H), 1.5, 1.5);
          }
        }
        // Vignette
        if (s.vig > 0.02) {
          const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, W * 0.22, W * 0.5, H * 0.5, W * 0.7);
          vg.addColorStop(0, 'rgba(0,0,0,0)');
          vg.addColorStop(1, `rgba(2,4,10,${s.vig})`);
          ctx.fillStyle = vg;
          ctx.fillRect(0, 0, W, H);
        }
        // AE Mask Matte
        if (s.matte === 'letterbox') {
          ctx.fillStyle = '#020408';
          ctx.fillRect(0, 0, W, H * 0.09);
          ctx.fillRect(0, H * 0.91, W, H * 0.09);
        } else if (s.matte === 'circle') {
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(W * 0.5, H * 0.5, Math.min(W, H) * 0.42, 0, Math.PI * 2);
          ctx.stroke();
        } else if (s.matte === 'split') {
          ctx.strokeStyle = 'rgba(251,191,36,0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(W * 0.5, 0);
          ctx.lineTo(W * 0.5, H);
          ctx.stroke();
        }
      }
    }
    entState.fxRaf = requestAnimationFrame(tick);
  };
  entState.fxRaf = requestAnimationFrame(tick);
}

function wireEnterprise() {
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tab === 'vault') loadBgVault();
      if (btn.dataset.tab === 'fx') {
        updateFxJsonOut();
        startFxLoop();
      }
    });
  });

  $('global-aspect')?.addEventListener('change', (ev) => {
    const isVert = ev.target.value === '9:16';
    $('cinema-stage')?.classList.toggle('aspect-9-16', isVert);
    getBridge().setStatus(isVert ? 'Switched preview frame to 9:16 Shorts vertical mode.' : 'Switched preview frame to 16:9 Long-Form mode.');
  });

  $('btn-undo')?.addEventListener('click', doUndo);
  $('btn-redo')?.addEventListener('click', doRedo);
  document.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !['INPUT', 'TEXTAREA'].includes(ev.target.tagName)) {
      ev.preventDefault();
      if (ev.shiftKey) doRedo(); else doUndo();
    }
  });

  $('bg-style')?.addEventListener('change', loadBgVault);
  $('bg-cat')?.addEventListener('change', loadBgVault);
  $('btn-bg-synth')?.addEventListener('click', synthRandomBg);
  $('btn-vi-reroll')?.addEventListener('click', rerollPinnedCharacter);

  ['fx-lut', 'fx-shape', 'fx-matte', 'fx-glow', 'fx-chroma', 'fx-wave', 'fx-grain', 'fx-vig', 'fx-tilt', 'rig-weather', 'rig-artstyle', 'rig-framing', 'cam-override-on', 'cam-ov-zoom', 'cam-ov-panx', 'cam-ov-blur'].forEach((id) => {
    $(id)?.addEventListener('input', () => {
      entState.undoStack.push(captureFxSnapshot());
      if (entState.undoStack.length > 40) entState.undoStack.shift();
      updateFxJsonOut();
    });
  });

  ['rig-view', 'rig-emotion', 'rig-motion', 'rig-mseed'].forEach((id) => {
    $(id)?.addEventListener('input', () => {
      entState.undoStack.push(captureFxSnapshot());
      if (entState.undoStack.length > 40) entState.undoStack.shift();
      refreshMotionVariant();
    });
  });

  $('lipsync-file')?.addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      if ($('lipsync-status')) $('lipsync-status').textContent = 'Analyzing RMS at 12 Hz…';
      const result = await analyzeAudioFileLipSync(file, 12);
      entState.lipSyncCues = result.cues;
      if ($('lipsync-status')) $('lipsync-status').textContent = `${result.fileName}: ${result.cues.length} cues (${result.duration}s @ 12 Hz)`;
      updateFxJsonOut();
      getBridge().setStatus(`Audio lip-sync ready: ${result.cues.length} mouth shapes @ 12 Hz (no Python needed).`);
    } catch (err) {
      if ($('lipsync-status')) $('lipsync-status').textContent = err.message;
      getBridge().setStatus(`Lip-sync error: ${err.message}`, true);
    }
  });

  $('btn-lipsync-dl')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(entState.lipSyncCues, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mouth.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  $('btn-load-pack-stats')?.addEventListener('click', async () => {
    try {
      const pack = await fetchJson('/api/engine/production-pack');
      if ($('dir-cast-out')) $('dir-cast-out').textContent = JSON.stringify(pack, null, 2);
      getBridge().setStatus(`Loaded production pack stats (${pack.profiles.soft_drama?.totalShots || 0} drama + ${pack.profiles.bold_comedy?.totalShots || 0} comedy shots).`);
    } catch (err) {
      getBridge().setStatus(err.message, true);
    }
  });

  $('btn-fx-preset-doc')?.addEventListener('click', () => applyFxSnapshot({ lut: 'dhruv_clean', shape: 'map_pin', matte: 'letterbox', glow: 0.12, chroma: 0, wave: 0, grain: 0.12, vig: 0.34, tilt: 0, rigView: 'front', rigEmotion: 'calm_focus', rigMotion: 'doc_emphasis', rigWeather: 'none', rigMseed: 108, rigArtStyle: 'soft', rigFraming: 'medium', camOverride: false, camZoom: 1, camPanX: 0, camBlur: 0 }, true));
  $('btn-fx-preset-horror')?.addEventListener('click', () => applyFxSnapshot({ lut: 'noir_horror', shape: 'warning_triangle', matte: 'circle', glow: 0.08, chroma: 0.4, wave: 0.25, grain: 0.45, vig: 0.72, tilt: 0, rigView: 'three_quarter', rigEmotion: 'fear', rigMotion: 'fear_tremble', rigWeather: 'fog', rigMseed: 666, rigArtStyle: 'soft', rigFraming: 'close_up', camOverride: false, camZoom: 1.08, camPanX: 0, camBlur: 0 }, true));
  $('btn-fx-preset-cartoon')?.addEventListener('click', () => applyFxSnapshot({ lut: 'kodak_warm', shape: 'speech_bubble', matte: 'none', glow: 0.28, chroma: 0, wave: 0, grain: 0.06, vig: 0.16, tilt: 0, rigView: 'three_quarter', rigEmotion: 'joy', rigMotion: 'open_hand_plea', rigWeather: 'rain', rigMseed: 42, rigArtStyle: 'bold', rigFraming: 'medium', camOverride: false, camZoom: 1, camPanX: 0, camBlur: 0 }, true));
  $('btn-fx-preset-shorts')?.addEventListener('click', () => applyFxSnapshot({ lut: 'shorts_punch', shape: 'lightning_bolt', matte: 'none', glow: 0.36, chroma: 0.22, wave: 0.1, grain: 0.06, vig: 0.24, tilt: 4, rigView: 'three_quarter', rigEmotion: 'urgency', rigMotion: 'point_callout', rigWeather: 'sparks', rigMseed: 777, rigArtStyle: 'bold', rigFraming: 'close_up', camOverride: false, camZoom: 1.12, camPanX: 0, camBlur: 0 }, true));
}

wireEnterprise();
loadFxMeta().then(refreshMotionVariant);
updateFxJsonOut();
