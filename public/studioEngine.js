import { drawProceduralCharacter } from '/rigRenderer.js';

const $ = (id) => document.getElementById(id);

const STARTERS = {
  cartoon: {
    title: 'Monsoon Umbrella Adventure',
    style: 'cartoon',
    script: [
      'Chunnu: Heavy rain poured outside the school veranda and everyone felt scared.',
      'Sadhu: Take this magical red umbrella, Chunnu, it will protect every friend.',
      'Gappu: Suddenly thunder shook the sky and the bully ran toward the gate!',
      'Chunnu: Look! The glowing umbrella kept the entire village dry and happy.',
    ].join('\n'),
  },
  horror: {
    title: 'Echoes in the Old School',
    style: 'horror',
    script: [
      'Mara: Dark shadows stretched across the foggy forest path as midnight rain began.',
      'Caretaker: A cold whisper echoed inside the abandoned hall—nobody should enter.',
      'Mara: Suddenly the lantern flickered out and footsteps ran behind her!',
      'Apparition: The hollow figure waited in fearsome silence beside the iron gate.',
    ].join('\n'),
  },
  documentary: {
    title: 'Silicon Empire Comeback',
    style: 'documentary',
    script: [
      'Host: On November 12, 2026, a sudden boardroom crisis shook the entire market.',
      'Analyst: Stock plunged 14 percent while billions in market value vanished overnight.',
      'Engineer: Over 180,000 petition signatures demanded the founder return immediately.',
      'Host: Eleven days later, the unanimous vote sparked a historic comeback sunrise.',
    ].join('\n'),
  },
};

const vaultState = {
  offset: 0,
  limit: 24,
  total: 0,
  selected: null,
  motions: [],
  blendedTracks: {},
  rafId: null,
  lastFrameMs: 0,
  worker: null,
};

function getBridge() {
  return window.StudioBridge || {
    switchTab: () => {},
    setStatus: () => {},
    refreshProjectList: async () => {},
    renderActiveProject: () => {},
    getActiveProject: () => null,
    isRamSafe: () => false,
    getExportQuality: () => 'draft',
  };
}

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

// Spawn Web Worker for off-main-thread variant analysis
try {
  vaultState.worker = new Worker('/engineWorker.js', { type: 'module' });
  vaultState.worker.addEventListener('message', (ev) => {
    if (ev.data?.type === 'count_variants_done') {
      const s = ev.data.styles;
      const el = $('vault-stats');
      if (el) {
        el.textContent += ` · Worker verified ${ev.data.count.toLocaleString()} seeds in ${ev.data.elapsedMs}ms (C:${s.cartoon} H:${s.horror} D:${s.documentary})`;
      }
    }
  });
} catch {
  vaultState.worker = null;
}

async function loadMotions() {
  try {
    const motions = await fetchJson('/api/engine/motions');
    vaultState.motions = motions;
    const baseSel = $('vi-motion');
    const overSel = $('vi-overlay');
    if (baseSel && overSel) {
      baseSel.innerHTML = '';
      overSel.innerHTML = '';
      for (const m of motions) {
        const o1 = new Option(m.label, m.id);
        const o2 = new Option(m.label, m.id);
        baseSel.appendChild(o1);
        overSel.appendChild(o2);
      }
      baseSel.value = 'talk_gesture';
      overSel.value = 'idle';
    }
    await refreshBlend();
  } catch {
    // Non-blocking
  }
}

async function refreshBlend() {
  const base = $('vi-motion')?.value || 'idle';
  const overlay = $('vi-overlay')?.value || 'idle';
  const intensity = Number($('vi-blend')?.value ?? 0.35);
  if ($('vi-blend-lbl')) $('vi-blend-lbl').textContent = intensity.toFixed(2);
  try {
    const data = await fetchJson(`/api/engine/blend?base=${encodeURIComponent(base)}&overlay=${encodeURIComponent(overlay)}&intensity=${intensity}`);
    vaultState.blendedTracks = data.tracks || {};
  } catch {
    vaultState.blendedTracks = {};
  }
}

function drawStaticThumb(canvas, bp) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = bp.style === 'horror' ? '#090d16' : bp.style === 'documentary' ? '#0c1626' : '#16243a';
  ctx.fillRect(0, 0, w, h);
  drawProceduralCharacter(ctx, bp, {
    x: w * 0.5,
    y: h * 0.9,
    scale: 0.62,
    t: 0.25,
    facing: 1,
    motion: {},
    speaking: false,
  });
}

function selectCharacter(bp) {
  vaultState.selected = bp;
  $('vi-name').textContent = bp.name;
  $('vi-json').textContent = JSON.stringify(bp, null, 2);
  if ($('vi-motion') && bp.defaultMotion) {
    $('vi-motion').value = bp.defaultMotion;
    refreshBlend();
  }
  document.querySelectorAll('.char-tile').forEach((el) => {
    el.classList.toggle('active', el.dataset.charId === bp.id);
  });
  startInspectorLoop();
}

function startInspectorLoop() {
  if (vaultState.rafId) return;
  const tick = (now) => {
    const vaultPanel = $('tab-vault');
    if (!vaultPanel || !vaultPanel.classList.contains('active') || !vaultState.selected) {
      vaultState.rafId = null;
      return;
    }
    const lowRam = getBridge().isRamSafe();
    const minGap = lowRam ? 66 : 24;
    if (now - vaultState.lastFrameMs >= minGap) {
      vaultState.lastFrameMs = now;
      const cv = $('vi-canvas');
      const ctx = cv?.getContext('2d');
      if (ctx) {
        const w = cv.width;
        const h = cv.height;
        const st = vaultState.selected.style;
        ctx.clearRect(0, 0, w, h);
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        if (st === 'horror') {
          grad.addColorStop(0, '#05080f');
          grad.addColorStop(1, '#1e1b26');
        } else if (st === 'documentary') {
          grad.addColorStop(0, '#07111f');
          grad.addColorStop(1, '#132a3e');
        } else {
          grad.addColorStop(0, '#1d4ed8');
          grad.addColorStop(1, '#14532d');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(0, h * 0.84, w, h * 0.2);

        drawProceduralCharacter(ctx, vaultState.selected, {
          x: w * 0.5,
          y: h * 0.86,
          scale: 0.98,
          t: now / 1000,
          facing: 1,
          motion: vaultState.blendedTracks,
          speaking: $('vi-motion')?.value === 'talk_gesture' || $('vi-motion')?.value === 'doc_emphasis',
        });
      }
    }
    vaultState.rafId = requestAnimationFrame(tick);
  };
  vaultState.rafId = requestAnimationFrame(tick);
}

async function loadVaultPage(resetOffset = false) {
  if (resetOffset) vaultState.offset = 0;
  const q = $('vault-search')?.value || '';
  const style = $('vault-style')?.value || 'all';
  const lowRam = getBridge().isRamSafe();
  vaultState.limit = lowRam ? 12 : 24;

  try {
    const data = await fetchJson(`/api/engine/characters?q=${encodeURIComponent(q)}&style=${encodeURIComponent(style)}&offset=${vaultState.offset}&limit=${vaultState.limit}`);
    vaultState.total = data.total;
    const grid = $('vault-grid');
    grid.innerHTML = '';

    for (const bp of data.items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'char-tile' + (vaultState.selected?.id === bp.id ? ' active' : '');
      btn.dataset.charId = bp.id;
      const cv = document.createElement('canvas');
      cv.width = 160;
      cv.height = 120;
      const title = document.createElement('strong');
      title.textContent = bp.name;
      const sub = document.createElement('span');
      sub.textContent = `${bp.style} · ${bp.role.replace(/_/g, ' ')}`;
      btn.appendChild(cv);
      btn.appendChild(title);
      btn.appendChild(sub);
      btn.addEventListener('click', () => selectCharacter(bp));
      grid.appendChild(btn);
      drawStaticThumb(cv, bp);
    }

    const pageNum = Math.floor(vaultState.offset / vaultState.limit) + 1;
    const pageMax = Math.max(1, Math.ceil(data.total / vaultState.limit));
    $('vault-page-info').textContent = `Page ${pageNum} / ${pageMax} (${data.total} match)`;
    $('vault-stats').textContent = `Vault: ${data.vaultTotal.toLocaleString()} JSON blueprints · ~${Math.round((data.vaultTotal * 640) / 1024)} KB · LRU cache hits: ${data.cache.hits} (${data.cache.size}/${data.cache.maxEntries})${lowRam ? ' · LOW-RAM 12/page' : ''}`;

    if (!vaultState.selected && data.items.length) {
      selectCharacter(data.items[0]);
    }
  } catch (err) {
    getBridge().setStatus(`Vault load failed: ${err.message}`, true);
  }
}

async function generateBatch() {
  const count = Number($('vault-batch-size')?.value || 600);
  const style = $('vault-style')?.value || 'all';
  try {
    getBridge().setStatus(`Generating ${count.toLocaleString()} character blueprints offline…`);
    const stats = await fetchJson('/api/engine/characters/batch', {
      method: 'POST',
      body: JSON.stringify({ count, style, replace: true }),
    });
    vaultState.selected = null;
    await loadVaultPage(true);
    if (vaultState.worker) {
      vaultState.worker.postMessage({ type: 'count_variants', count, style });
    }
    getBridge().setStatus(`Generated ${stats.total.toLocaleString()} procedural rigs in ${stats.elapsedMs}ms (~${stats.approxKb} KB).`);
  } catch (err) {
    getBridge().setStatus(err.message, true);
  }
}

async function runAutoDirect() {
  const title = $('dir-title')?.value || 'Auto Story';
  const style = $('dir-style')?.value || 'cartoon';
  const paceProfile = $('dir-pace')?.value || 'soft_drama';
  const artStyle = $('dir-artstyle')?.value || 'auto';
  const lang = $('dir-lang')?.value || 'en';
  const docLayout = $('dir-layout')?.value || 'none';
  const aspect = style === 'shorts' ? '9:16' : ($('global-aspect')?.value || '16:9');
  const ramSafe = getBridge().isRamSafe();
  try {
    getBridge().setStatus('Auto-directing script offline…');
    const res = await fetchJson('/api/engine/auto-direct', {
      method: 'POST',
      body: JSON.stringify({ title, style, paceProfile, artStyle, aspect, docLayout, lang, script: $('dir-script')?.value || '', ramSafe }),
    });
    if ($('global-aspect')) $('global-aspect').value = res.aspect || aspect;
    $('cinema-stage')?.classList.toggle('aspect-9-16', (res.aspect || aspect) === '9:16');
    $('dir-json-out').textContent = JSON.stringify(res.scenesJson, null, 2);
    $('dir-cast-out').textContent = JSON.stringify({
      style,
      paceProfile: res.paceProfile || paceProfile,
      artStyle: res.artStyle || artStyle,
      aspect: res.aspect || aspect,
      docLayout,
      ramSafe,
      totalDurationSec: res.totalDuration,
      assignedCast: res.cast,
    }, null, 2);

    await getBridge().refreshProjectList();
    getBridge().renderActiveProject(res.projectData, true);
    getBridge().setStatus(`Auto-directed "${title}" (${res.scenesJson.length} scenes) — ready in Watch Story!`);
    getBridge().switchTab('watch');
  } catch (err) {
    getBridge().setStatus(err.message, true);
  }
}

async function refreshExportQueue() {
  try {
    const jobs = await fetchJson('/api/engine/export-queue');
    $('exp-queue-log').textContent = jobs.length ? JSON.stringify(jobs, null, 2) : 'No queued chunk jobs yet.';
  } catch {
    // Non-blocking
  }
}

async function queueChunkedExport() {
  const p = getBridge().getActiveProject();
  if (!p) return getBridge().setStatus('Open a project first.', true);
  try {
    const job = await fetchJson(`/api/projects/${encodeURIComponent(p.id)}/export-chunked`, {
      method: 'POST',
      body: JSON.stringify({
        quality: getBridge().getExportQuality(),
        ramSafe: getBridge().isRamSafe(),
        aspect: $('global-aspect')?.value || '16:9',
      }),
    });
    await refreshExportQueue();
    getBridge().setStatus(`Queued ${job.totalChunks} RAM-safe export chunk(s) (${job.settings.width}x${job.settings.height} @ ${job.settings.fps}fps).`);
  } catch (err) {
    getBridge().setStatus(err.message, true);
  }
}

function wireUi() {
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tab === 'vault') {
        loadVaultPage(false);
        startInspectorLoop();
      } else if (btn.dataset.tab === 'export') {
        refreshExportQueue();
      }
    });
  });

  $('vault-search')?.addEventListener('input', () => loadVaultPage(true));
  $('vault-style')?.addEventListener('change', () => loadVaultPage(true));
  $('btn-vault-gen')?.addEventListener('click', generateBatch);
  $('btn-vault-prev')?.addEventListener('click', () => {
    vaultState.offset = Math.max(0, vaultState.offset - vaultState.limit);
    loadVaultPage(false);
  });
  $('btn-vault-next')?.addEventListener('click', () => {
    if (vaultState.offset + vaultState.limit < vaultState.total) {
      vaultState.offset += vaultState.limit;
      loadVaultPage(false);
    }
  });
  $('vi-motion')?.addEventListener('change', refreshBlend);
  $('vi-overlay')?.addEventListener('change', refreshBlend);
  $('vi-blend')?.addEventListener('input', refreshBlend);
  $('btn-vi-copy')?.addEventListener('click', async () => {
    if (!vaultState.selected) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(vaultState.selected, null, 2));
      getBridge().setStatus(`Copied ${vaultState.selected.id} JSON blueprint.`);
    } catch {
      getBridge().setStatus('Blueprint ready in JSON box below.');
    }
  });

  $('ram-safe-toggle')?.addEventListener('change', (ev) => {
    const on = Boolean(ev.target.checked);
    getBridge().setStatus(on ? 'RAM Safe Mode ON (640×360 @ 15fps, reduced particles, 12/page Vault).' : 'RAM Safe Mode OFF (full preview quality).');
    if ($('tab-vault')?.classList.contains('active')) loadVaultPage(true);
  });

  $('btn-dir-tpl-cartoon')?.addEventListener('click', () => {
    $('dir-title').value = STARTERS.cartoon.title;
    $('dir-style').value = STARTERS.cartoon.style;
    $('dir-script').value = STARTERS.cartoon.script;
  });
  $('btn-dir-tpl-horror')?.addEventListener('click', () => {
    $('dir-title').value = STARTERS.horror.title;
    $('dir-style').value = STARTERS.horror.style;
    $('dir-script').value = STARTERS.horror.script;
  });
  $('btn-dir-tpl-doc')?.addEventListener('click', () => {
    $('dir-title').value = STARTERS.documentary.title;
    $('dir-style').value = STARTERS.documentary.style;
    $('dir-script').value = STARTERS.documentary.script;
  });

  $('btn-auto-direct')?.addEventListener('click', runAutoDirect);
  $('btn-queue-chunked')?.addEventListener('click', queueChunkedExport);
  $('btn-dl-bundle')?.addEventListener('click', () => {
    const p = getBridge().getActiveProject();
    if (!p) return getBridge().setStatus('Open a project first.', true);
    const a = document.createElement('a');
    a.href = `/api/projects/${encodeURIComponent(p.id)}/bundle`;
    a.download = `${p.id}.bundle.json`;
    a.click();
  });
}

wireUi();
loadMotions();
