(function () {
  const state = {
    meta: { captionStyles: [], ttsVoices: [], templates: [] },
    projects: [],
    activeData: null,
    player: {
      index: 0,
      playing: false,
      timerId: null,
      tickId: null,
      sceneStartMs: 0,
    },
  };

  const $ = (id) => document.getElementById(id);

  function setStatus(msg, isError = false) {
    const el = $('global-status');
    el.textContent = msg;
    el.style.color = isError ? '#fb7185' : '#94a3b8';
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      const err = new Error(data?.error || `Request failed (${res.status})`);
      err.payload = data;
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    if (tabName !== 'watch' && state.player.playing) {
      pauseStory();
    }
  }

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  function fillSelect(sel, items, selectedValue) {
    sel.innerHTML = '';
    for (const item of items) {
      const opt = document.createElement('option');
      if (typeof item === 'string') {
        opt.value = item;
        opt.textContent = item;
      } else {
        opt.value = item.value;
        opt.textContent = item.label;
      }
      if (selectedValue !== undefined && opt.value === selectedValue) opt.selected = true;
      sel.appendChild(opt);
    }
  }

  function fmtSec(sec) {
    const total = Math.max(0, Math.round(sec));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function buildPreviewUrl(tplName, varsObj, duration, lang, loop = true) {
    const safeVars = { ...(varsObj || {}) };
    if (tplName === 'procedural_stage' && $('ram-safe-toggle')?.checked) {
      safeVars.lowRam = '1';
    }
    const q = new URLSearchParams({
      vars: JSON.stringify(safeVars),
      duration: String(duration || 4),
      lang: lang || 'en',
      loop: loop ? '1' : '0',
    });
    return `/api/templates/${encodeURIComponent(tplName)}/preview?${q.toString()}`;
  }

  // -------------------------------------------------------------------------
  // Full Cartoon Story Player
  // -------------------------------------------------------------------------
  function stopSpeech() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, startOffset, duration, type = 'triangle', gainPeak = 0.14) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playSceneSfx(action) {
    if (!$('story-voice-toggle').checked) return;
    if (action === 'wolf_knock_1') {
      [0.3, 0.65, 1.0].forEach((t) => playTone(125, t, 0.11, 'square', 0.16));
    } else if (action === 'mama_leaves') {
      [196, 174, 155, 146].forEach((f, i) => playTone(f, 0.4 + i * 0.25, 0.2, 'triangle', 0.1));
    } else if (action === 'wolf_flour_mill') {
      [330, 440, 587, 784].forEach((f, i) => playTone(f, 0.7 + i * 0.12, 0.28, 'sine', 0.09));
    } else if (action === 'wolf_trick_enter') {
      [220, 207, 196, 146].forEach((f, i) => playTone(f, 0.15 + i * 0.16, 0.25, 'sawtooth', 0.06));
    } else if (action === 'mama_returns_rescue' || action === 'happy_finale') {
      [523, 659, 784, 1046].forEach((f, i) => playTone(f, 0.35 + i * 0.14, 0.4, 'triangle', 0.11));
    } else if (action === 'wolf_chased_away') {
      [392, 440, 494, 587, 659].forEach((f, i) => playTone(f, 0.2 + i * 0.09, 0.14, 'square', 0.06));
    } else if (action === 'doc_boom' || action === 'doc_tension') {
      playTone(68, 0.05, 0.9, 'sine', 0.16);
      playTone(102, 0.12, 0.7, 'triangle', 0.07);
    } else if (action === 'ticker_drop') {
      [260, 220, 185, 138].forEach((f, i) => playTone(f, 0.1 + i * 0.15, 0.26, 'sawtooth', 0.05));
    } else if (action === 'doc_pulse') {
      [196, 293, 392].forEach((f, i) => playTone(f, 0.1 + i * 0.2, 0.35, 'sine', 0.08));
    } else if (action === 'rally_rise') {
      [220, 277, 329, 440, 554].forEach((f, i) => playTone(f, 0.15 + i * 0.16, 0.45, 'triangle', 0.09));
    } else if (action === 'horror_wind') {
      playTone(82, 0.05, 1.4, 'sine', 0.14);
      playTone(110, 0.3, 1.1, 'triangle', 0.06);
    } else if (action === 'horror_creak') {
      [290, 245, 210, 185].forEach((f, i) => playTone(f, 0.15 + i * 0.14, 0.22, 'sawtooth', 0.04));
    } else if (action === 'horror_heartbeat') {
      [0.2, 0.42, 1.1, 1.32, 2.0, 2.22].forEach((t, i) => playTone(i % 2 === 0 ? 58 : 50, t, 0.16, 'sine', 0.22));
    } else if (action === 'horror_whisper') {
      [185, 196, 174, 164].forEach((f, i) => playTone(f, 0.2 + i * 0.22, 0.35, 'sine', 0.06));
    } else if (action === 'horror_knock') {
      [0.25, 0.72, 1.18].forEach((t) => playTone(92, t, 0.14, 'square', 0.18));
    } else if (action === 'horror_stinger') {
      playTone(62, 0.02, 1.1, 'sawtooth', 0.16);
      playTone(466, 0.04, 0.65, 'sawtooth', 0.12);
      playTone(494, 0.05, 0.6, 'square', 0.08);
    } else if (action === 'horror_reveal') {
      [220, 261, 329, 392].forEach((f, i) => playTone(f, 0.12 + i * 0.18, 0.5, 'triangle', 0.1));
    } else if (action === 'horror_outro') {
      [196, 174, 146, 130].forEach((f, i) => playTone(f, 0.2 + i * 0.28, 0.65, 'sine', 0.09));
    } else {
      playTone(440, 0.1, 0.22, 'sine', 0.06);
    }
  }

  function pickEnglishVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const enVoices = voices.filter((v) => /^en(-|_|$)/i.test(v.lang));
    if (!enVoices.length) return null;
    const preferred = [
      /google us english/i,
      /natural.*en/i,
      /microsoft (guy|andrew|ryan|mark|david)/i,
      /daniel/i,
      /alex/i,
      /samantha/i,
    ];
    for (const rx of preferred) {
      const hit = enVoices.find((v) => rx.test(v.name));
      if (hit) return hit;
    }
    return enVoices.find((v) => /en-us/i.test(v.lang)) || enVoices[0];
  }

  function speakNarration(text, lang, speaker = '') {
    if (!$('story-voice-toggle').checked) return;
    if (!('speechSynthesis' in window) || !text) return;
    stopSpeech();
    const utter = new SpeechSynthesisUtterance(text);
    const isEn = lang !== 'ur';
    utter.lang = isEn ? 'en-US' : 'ur-PK';
    const sp = String(speaker || '').toLowerCase();
    if (isEn) {
      const chosen = pickEnglishVoice();
      if (chosen) utter.voice = chosen;
    }
    if (sp.includes('bhed') || sp.includes('wolf')) {
      utter.pitch = 0.62;
      utter.rate = 0.88;
    } else if (sp.includes('ammi') || sp.includes('mama')) {
      utter.pitch = 1.18;
      utter.rate = 0.96;
    } else if (sp.includes('bach') || sp.includes('kid') || sp.includes('mina') || sp.includes('pip')) {
      utter.pitch = 1.38;
      utter.rate = 1.04;
    } else if (state.activeData?.project?.type === 'documentary') {
      utter.pitch = 0.94;
      utter.rate = 0.96;
    } else {
      utter.pitch = 1.0;
      utter.rate = 0.95;
    }
    window.speechSynthesis.speak(utter);
  }

  function clearPlayerTimers() {
    if (state.player.timerId) {
      clearTimeout(state.player.timerId);
      state.player.timerId = null;
    }
    if (state.player.tickId) {
      clearInterval(state.player.tickId);
      state.player.tickId = null;
    }
  }

  function updateStoryChrome() {
    const p = state.activeData?.project;
    if (!p || !p.scenes.length) {
      $('story-time').textContent = 'No scenes';
      $('story-progress-fill').style.width = '0%';
      $('now-scene-meta').textContent = '';
      $('now-scene-narration').textContent = '';
      return;
    }
    const idx = Math.max(0, Math.min(p.scenes.length - 1, state.player.index));
    const s = p.scenes[idx];
    const totalDur = p.scenes.reduce((a, sc) => a + Number(sc.duration || 0), 0) || 1;
    $('story-time').textContent = `Scene ${idx + 1} / ${p.scenes.length} · ${fmtSec(s.start)} / ${fmtSec(totalDur)}`;
    $('now-scene-meta').textContent = `${s.id} · ${s.template} · ${s.duration.toFixed(1)}s`;
    $('now-scene-narration').textContent = s.narration || s.variables?.bubble || s.variables?.text || '';

    document.querySelectorAll('.strip-item').forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });
    $('btn-story-play').textContent = state.player.playing ? 'Pause' : 'Play Story';
  }

  function loadStoryScene(index, autoplayNext = false) {
    const p = state.activeData?.project;
    if (!p || !p.scenes.length) return;
    clearPlayerTimers();
    stopSpeech();

    const safeIdx = Math.max(0, Math.min(p.scenes.length - 1, index));
    state.player.index = safeIdx;
    const s = p.scenes[safeIdx];
    const curtain = $('transition-curtain');
    curtain.classList.add('show');

    setTimeout(() => {
      const url = buildPreviewUrl(s.template, s.variables, s.duration, p.lang, !autoplayNext);
      $('story-player-frame').src = url;
      setTimeout(() => curtain.classList.remove('show'), 110);
    }, 150);

    updateStoryChrome();

    const totalDur = p.scenes.reduce((a, sc) => a + Number(sc.duration || 0), 0) || 1;
    const basePct = (s.start / totalDur) * 100;
    $('story-progress-fill').style.width = `${basePct.toFixed(1)}%`;

    if (autoplayNext) {
      state.player.playing = true;
      state.player.sceneStartMs = Date.now();
      updateStoryChrome();
      playSceneSfx(s.variables?.action || '');
      const spokenLine = p.type === 'documentary' ? (s.narration || s.variables?.headline || '') : (s.variables?.bubble || s.narration || '');
      if (spokenLine) speakNarration(spokenLine, p.lang, s.variables?.speaker || '');

      const durMs = Math.max(1500, Number(s.duration || 4) * 1000);
      state.player.tickId = setInterval(() => {
        const elapsed = (Date.now() - state.player.sceneStartMs) / 1000;
        const clamped = Math.min(s.duration, elapsed);
        const pct = ((s.start + clamped) / totalDur) * 100;
        $('story-progress-fill').style.width = `${Math.min(100, pct).toFixed(1)}%`;
      }, 120);

      state.player.timerId = setTimeout(() => {
        if (!state.player.playing) return;
        if (safeIdx + 1 < p.scenes.length) {
          loadStoryScene(safeIdx + 1, true);
        } else {
          state.player.playing = false;
          clearPlayerTimers();
          $('story-progress-fill').style.width = '100%';
          updateStoryChrome();
          setStatus('Story finished.');
        }
      }, durMs);
    }
  }

  function playStory() {
    const p = state.activeData?.project;
    if (!p || !p.scenes.length) return;
    if (state.player.playing) {
      pauseStory();
      return;
    }
    state.player.playing = true;
    loadStoryScene(state.player.index, true);
    setStatus(`Playing ${p.title}`);
  }

  function pauseStory() {
    state.player.playing = false;
    clearPlayerTimers();
    stopSpeech();
    const frame = $('story-player-frame');
    if (frame.contentWindow) frame.contentWindow.postMessage({ cmd: 'pause' }, '*');
    updateStoryChrome();
  }

  function renderSceneStrip() {
    const strip = $('story-scene-strip');
    strip.innerHTML = '';
    const p = state.activeData?.project;
    if (!p) return;

    const hasHorrorShow = p.id === 'midnight-at-room-13' || p.scenes.some((s) => s.template === 'procedural_stage' && s.variables?.style === 'horror');
    const hasJensenDoc = p.id === 'jensen-huang-11-day-comeback' || p.scenes.some((s) => String(s.variables?.image || '').includes('doc_'));
    const hasWolf = p.id === 'wolf-and-seven-goats' || p.scenes.some((s) => String(s.variables?.image || '').includes('jt_'));
    const hasMina = p.id === 'mina-and-the-lost-lantern' || p.scenes.some((s) => String(s.variables?.image || '').includes('cartoon_'));
    const castCanvas = $('character-cast-canvas');
    const portraitImg = $('character-portrait');
    if (castCanvas) castCanvas.style.display = 'none';
    if (portraitImg) portraitImg.style.display = 'block';

    if (hasHorrorShow) {
      $('character-card').style.display = 'flex';
      if (portraitImg) portraitImg.style.display = 'none';
      if (castCanvas) {
        castCanvas.style.display = 'block';
        Promise.all([
          import('/rigRenderer.js'),
          import('/smartShapes.js'),
          fetch('/api/engine/characters/char_car_0007').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/engine/characters/char_hor_0001').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/engine/characters/char_hor_0009').then((r) => (r.ok ? r.json() : null)),
          fetch('/api/engine/characters/char_hor_0045').then((r) => (r.ok ? r.json() : null)),
        ]).then(([rig, ss, kaku, kael, vesper, morrow]) => {
          const cctx = castCanvas.getContext('2d');
          ss.drawBackgroundFromSeed(cctx, { style: 'horror', seed: 13, layers: { sky: { sunX: 0.72, sunSize: 0.1 }, midground: { motif: 'horror_room' } }, palette: { skyTop: '#0c1630', skyBot: '#273c66', horizon: '#182644', mid: '#1f2e4d', fg: '#121a2d', light: '#bae6fd', accent: '#fbbf24' } }, 320, 320, 0, 0);
          if (kaku) rig.drawProceduralCharacter(cctx, kaku, { x: 64, y: 274, scale: 0.92, t: 0.4, facing: 1, emotion: 'fear', viewAngle: 'three_quarter' });
          if (kael) rig.drawProceduralCharacter(cctx, kael, { x: 136, y: 278, scale: 0.92, t: 1.0, facing: 1, emotion: 'shock', viewAngle: 'three_quarter' });
          if (vesper) rig.drawProceduralCharacter(cctx, vesper, { x: 206, y: 274, scale: 0.9, t: 1.5, facing: -1, emotion: 'anger', viewAngle: 'three_quarter' });
          if (morrow) rig.drawProceduralCharacter(cctx, morrow, { x: 268, y: 278, scale: 0.88, t: 2.1, facing: -1, emotion: 'urgency', viewAngle: 'three_quarter' });
          ss.drawWeatherParticles(cctx, 'rain', 320, 320, 1.2, true);
        }).catch(() => {});
      }
      $('character-title').textContent = 'Midnight At Room 13 · Cast';
      $('character-desc').textContent = '100% procedural 2D horror cartoon: Kaku, Kael, Vesper & Morrow in soft cel shading, 3/4 & profile rigs, glowing eyes, Room 13 hallway, 12 Hz lip-sync & Web Audio SFX.';
    } else if (hasJensenDoc) {
      $('character-card').style.display = 'flex';
      $('character-portrait').src = '/src/assets/images/doc_keynote_silhouette_1798030961230.jpg';
      $('character-portrait').alt = 'Documentary silhouette on darkened stage';
      $('character-title').textContent = 'Documentary Brief · Nov 12–23, 2026';
      $('character-desc').textContent = '10-scene investigative mini-documentary covering Jensen Huang’s resignation, Colette Kress’s interim Q3 earnings ($115.8B), the 180K+ petition, and the unanimous 11-day return (+31.5% / +$954B). All numbers cited in sources.md.';
    } else if (hasWolf) {
      $('character-card').style.display = 'flex';
      $('character-portrait').src = '/src/assets/images/jt_poster_wolf_goats_1798029727097.jpg';
      $('character-portrait').alt = 'Ammi Bakri, baby goats, and sneaky Wolf';
      $('character-title').textContent = 'Cast & Style';
      $('character-desc').textContent = 'Articulated 2D rigs for Ammi Bakri, 7 Baby Goats, and the sneaky Wolf acting directly inside painted fairy-tale backgrounds with sound effects.';
    } else if (hasMina) {
      $('character-card').style.display = 'flex';
      $('character-portrait').src = '/src/assets/images/cartoon_char_mina_pip_1798029363251.jpg';
      $('character-portrait').alt = 'Mina and Pip cartoon characters';
      $('character-title').textContent = 'Characters';
      $('character-desc').textContent = 'Mina and her tiny fox cub Pip, rendered in cohesive 2D cel-shaded storybook style across every scene frame.';
    } else {
      $('character-card').style.display = 'none';
    }

    p.scenes.forEach((s, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'strip-item' + (idx === state.player.index ? ' active' : '');
      const thumb = document.createElement('div');
      thumb.className = 'strip-thumb';
      if (s.variables?.image) {
        thumb.style.backgroundImage = `url("${s.variables.image}")`;
      } else if (s.template === 'procedural_stage') {
        const env = s.variables?.env || '';
        const bgGrad = env === 'abandoned_hallway'
          ? 'linear-gradient(160deg,#18294a 0%,#3b1d14 70%,#0f172a 100%)'
          : env === 'foggy_forest'
            ? 'linear-gradient(160deg,#0f2342 0%,#1f3b5c 62%,#0f172a 100%)'
            : env === 'storm_graveyard'
              ? 'linear-gradient(160deg,#0c1630 0%,#273c66 65%,#121a2d 100%)'
              : 'linear-gradient(160deg,#1e3a5f 0%,#0f172a 100%)';
        thumb.style.background = bgGrad;
        thumb.style.flexDirection = 'column';
        thumb.style.padding = '6px';
        thumb.style.textAlign = 'center';
        thumb.style.color = '#f8fafc';
        thumb.style.lineHeight = '1.2';
        const tag = document.createElement('span');
        tag.style.fontSize = '10px';
        tag.style.color = '#fbbf24';
        tag.style.textTransform = 'uppercase';
        tag.textContent = s.variables?.speaker || s.variables?.style || 'scene';
        const lbl = document.createElement('span');
        lbl.style.fontSize = '11px';
        lbl.style.fontWeight = '700';
        lbl.textContent = (s.variables?.label || env || s.id).replace(/·/g, '—').slice(0, 22);
        thumb.appendChild(tag);
        thumb.appendChild(lbl);
      } else {
        thumb.textContent = s.template;
      }
      const meta = document.createElement('div');
      meta.className = 'strip-meta';
      const title = document.createElement('strong');
      title.textContent = `${idx + 1}. ${(s.variables?.speaker && s.template === 'procedural_stage') ? s.variables.speaker : s.template}`;
      const sub = document.createElement('span');
      sub.textContent = `${s.duration.toFixed(1)}s · ${s.variables?.framing || s.variables?.mood || s.transition_out}`;
      meta.appendChild(title);
      meta.appendChild(sub);
      btn.appendChild(thumb);
      btn.appendChild(meta);
      btn.addEventListener('click', () => {
        const keepPlaying = state.player.playing;
        loadStoryScene(idx, keepPlaying);
      });
      strip.appendChild(btn);
    });
  }

  $('btn-header-play').addEventListener('click', () => {
    switchTab('watch');
    state.player.index = 0;
    loadStoryScene(0, true);
  });
  $('btn-story-play').addEventListener('click', playStory);
  $('btn-story-prev').addEventListener('click', () => {
    const p = state.activeData?.project;
    if (!p) return;
    loadStoryScene(Math.max(0, state.player.index - 1), state.player.playing);
  });
  $('btn-story-next').addEventListener('click', () => {
    const p = state.activeData?.project;
    if (!p) return;
    loadStoryScene(Math.min(p.scenes.length - 1, state.player.index + 1), state.player.playing);
  });
  $('btn-story-restart').addEventListener('click', () => loadStoryScene(0, true));
  $('btn-watch-after-plan').addEventListener('click', () => {
    switchTab('watch');
    loadStoryScene(0, false);
  });

  // -------------------------------------------------------------------------
  // Templates Gallery & Scene Inspector
  // -------------------------------------------------------------------------
  function renderTemplateGallery() {
    const gallery = $('tpl-gallery');
    gallery.innerHTML = '';
    $('tpl-count').textContent = String(state.meta.templates.length);
    for (const tpl of state.meta.templates) {
      const card = document.createElement('div');
      card.className = 'tpl-card';
      const title = document.createElement('strong');
      title.textContent = tpl.name;
      const meta = document.createElement('span');
      meta.textContent = `${tpl.types.join(', ')} · ${tpl.min_duration}-${tpl.max_duration}s`;
      card.appendChild(title);
      card.appendChild(meta);
      card.addEventListener('click', () => {
        switchTab('scenes');
        loadTemplatePreview(tpl.name, {}, tpl.min_duration, state.activeData?.project?.lang || 'en');
      });
      gallery.appendChild(card);
    }
  }

  function loadTemplatePreview(tplName, varsObj, duration, lang) {
    if (!tplName) return;
    $('preview-title').textContent = `Live Preview: ${tplName}`;
    $('scene-preview-frame').src = buildPreviewUrl(tplName, varsObj, duration, lang, true);
  }

  function renderActiveProject(data, resetPlayer = false) {
    state.activeData = data;
    if (!data) {
      $('active-project-badge').textContent = 'No project open';
      $('script-box').value = '';
      $('plan-preview').textContent = '';
      $('tl-table').querySelector('tbody').innerHTML = '';
      $('story-scene-strip').innerHTML = '';
      return;
    }
    const p = data.project;
    const totalDur = p.scenes.reduce((a, sc) => a + Number(sc.duration || 0), 0);
    $('active-project-badge').textContent = `${p.title} · ${p.type} · ${p.scenes.length} scenes · ${fmtSec(totalDur)}`;
    $('script-box').value = data.scriptText || '';
    $('plan-preview').textContent = data.planTable || '';
    $('voice-mode').value = p.voice.mode;
    fillSelect($('tts-voice'), state.meta.ttsVoices, p.voice.tts_voice);
    fillSelect($('cap-style'), state.meta.captionStyles, p.settings.caption_style);
    $('cap-mode').value = p.settings.caption_mode;
    $('music-input').value = p.settings.music || '';
    $('music-vol').value = String(p.settings.music_volume ?? 0.35);
    $('music-vol-lbl').textContent = Number(p.settings.music_volume ?? 0.35).toFixed(2);
    $('ambient-input').value = p.settings.ambient || '';
    $('cache-info').textContent = `Project cache size: ${data.cacheMb ?? 0} MB`;

    const sceneOpts = p.scenes.map((s) => ({ value: s.id, label: `${s.id} (${s.template})` }));
    const prevScene = $('scene-select').value;
    const activeSceneId = p.scenes.some((s) => s.id === prevScene) ? prevScene : p.scenes[0]?.id;
    fillSelect($('scene-select'), sceneOpts, activeSceneId);
    fillSelect($('tl-scene-select'), sceneOpts, activeSceneId);
    onSelectScene(activeSceneId);

    const tbody = $('tl-table').querySelector('tbody');
    tbody.innerHTML = '';
    for (const row of data.timelineRows || []) {
      const tr = document.createElement('tr');
      [row.id, row.kind, row.template, `${row.start.toFixed(2)}s`, `${row.duration.toFixed(2)}s`, row.transition_out, row.status, row.narration].forEach((val) => {
        const td = document.createElement('td');
        td.textContent = String(val);
        tr.appendChild(td);
      });
      tr.addEventListener('click', () => {
        $('tl-scene-select').value = row.id;
        $('tl-dur').value = String(row.duration);
        $('tl-trans').value = row.transition_out;
        $('tl-lock').checked = row.locked;
      });
      tbody.appendChild(tr);
    }

    if (resetPlayer) {
      pauseStory();
      state.player.index = 0;
    }
    renderSceneStrip();
    loadStoryScene(Math.min(state.player.index, Math.max(0, p.scenes.length - 1)), false);
  }

  function onSelectScene(sceneId) {
    const p = state.activeData?.project;
    if (!p || !sceneId) {
      $('scene-vars').value = '{}';
      return;
    }
    const scene = p.scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    $('scene-vars').value = JSON.stringify(scene.variables || {}, null, 2);
    $('tl-dur').value = String(scene.duration);
    $('tl-trans').value = scene.transition_out;
    $('tl-lock').checked = Boolean(scene.locked);
    if (state.meta.templates.some((t) => t.name === scene.template)) {
      loadTemplatePreview(scene.template, scene.variables, scene.duration, p.lang);
    }
  }

  async function refreshProjectList(selectId) {
    state.projects = await api('/api/projects');
    const opts = state.projects.map((p) => ({ value: p.id, label: `${p.title} (${p.id})` }));
    const pick = selectId || $('proj-select').value || state.projects[0]?.id;
    fillSelect($('proj-select'), opts, pick);
    return pick;
  }

  async function openProject(id) {
    if (!id) return;
    const data = await api(`/api/projects/${encodeURIComponent(id)}`);
    renderActiveProject(data, true);
    $('proj-select').value = data.project.id;
    setStatus(`Opened ${data.project.title}`);
  }

  // Event bindings
  $('btn-open').addEventListener('click', async () => {
    try {
      await openProject($('proj-select').value);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('btn-create').addEventListener('click', async () => {
    try {
      const name = $('new-name').value.trim();
      if (!name) return setStatus('Enter a project name first.', true);
      const data = await api('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name, type: $('new-type').value, lang: $('new-lang').value }),
      });
      await refreshProjectList(data.project.id);
      renderActiveProject(data, true);
      $('new-name').value = '';
      setStatus(`Created ${data.project.id}`);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('btn-dup').addEventListener('click', async () => {
    try {
      const id = $('proj-select').value;
      if (!id) return setStatus('Select a project first.', true);
      const data = await api(`/api/projects/${encodeURIComponent(id)}/duplicate`, { method: 'POST' });
      await refreshProjectList(data.project.id);
      renderActiveProject(data, true);
      setStatus(`Duplicated to ${data.project.id}`);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('btn-del').addEventListener('click', async () => {
    try {
      const id = $('proj-select').value;
      if (!id || !$('confirm-del').checked) return setStatus("Check 'Confirm Delete' first.", true);
      await api(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      $('confirm-del').checked = false;
      const next = await refreshProjectList();
      if (next) await openProject(next);
      else renderActiveProject(null, true);
      setStatus(`Deleted ${id}`);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('btn-validate').addEventListener('click', async () => {
    try {
      const p = state.activeData?.project;
      if (!p) return setStatus('Open or create a project first.', true);
      const data = await api(`/api/projects/${encodeURIComponent(p.id)}/script`, {
        method: 'POST',
        body: JSON.stringify({ scriptText: $('script-box').value }),
      });
      renderActiveProject(data, true);
      setStatus('Script validated and scene plan updated.');
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('btn-save-voice').addEventListener('click', async () => {
    try {
      const p = state.activeData?.project;
      if (!p) return setStatus('Open a project first.', true);
      const data = await api(`/api/projects/${encodeURIComponent(p.id)}/voice`, {
        method: 'POST',
        body: JSON.stringify({ mode: $('voice-mode').value, tts_voice: $('tts-voice').value }),
      });
      renderActiveProject(data, false);
      setStatus(`Saved voice settings (${$('voice-mode').value}).`);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('scene-select').addEventListener('change', (e) => onSelectScene(e.target.value));

  $('btn-save-scene').addEventListener('click', async () => {
    try {
      const p = state.activeData?.project;
      const sid = $('scene-select').value;
      if (!p || !sid) return setStatus('Select a scene first.', true);
      const vars = JSON.parse($('scene-vars').value || '{}');
      const data = await api(`/api/projects/${encodeURIComponent(p.id)}/scenes/${encodeURIComponent(sid)}`, {
        method: 'PUT',
        body: JSON.stringify({ variables: vars }),
      });
      renderActiveProject(data, false);
      setStatus(`Updated scene ${sid}.`);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('btn-preview-scene').addEventListener('click', () => {
    try {
      const p = state.activeData?.project;
      const sid = $('scene-select').value;
      if (!p || !sid) return;
      const scene = p.scenes.find((s) => s.id === sid);
      if (!scene) return;
      const vars = JSON.parse($('scene-vars').value || '{}');
      loadTemplatePreview(scene.template, vars, scene.duration, p.lang);
      setStatus(`Preview refreshed for ${sid}.`);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  function postPreviewCmd(msg) {
    const frame = $('scene-preview-frame');
    if (frame.contentWindow) frame.contentWindow.postMessage(msg, '*');
  }
  $('btn-tl-play').addEventListener('click', () => postPreviewCmd({ cmd: 'play' }));
  $('btn-tl-pause').addEventListener('click', () => postPreviewCmd({ cmd: 'pause' }));
  $('btn-tl-restart').addEventListener('click', () => postPreviewCmd({ cmd: 'restart' }));
  $('scene-scrubber').addEventListener('input', (e) => postPreviewCmd({ cmd: 'seek', progress: Number(e.target.value) }));

  $('btn-tl-apply').addEventListener('click', async () => {
    try {
      const p = state.activeData?.project;
      const sid = $('tl-scene-select').value;
      if (!p || !sid) return setStatus('Select a scene first.', true);
      const data = await api(`/api/projects/${encodeURIComponent(p.id)}/timeline/${encodeURIComponent(sid)}`, {
        method: 'POST',
        body: JSON.stringify({
          duration: Number($('tl-dur').value),
          transition_out: $('tl-trans').value,
          locked: $('tl-lock').checked,
        }),
      });
      renderActiveProject(data, false);
      setStatus(`Updated timing for ${sid}.`);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  async function moveScene(direction) {
    try {
      const p = state.activeData?.project;
      const sid = $('tl-scene-select').value;
      if (!p || !sid) return;
      const data = await api(`/api/projects/${encodeURIComponent(p.id)}/timeline/${encodeURIComponent(sid)}/move`, {
        method: 'POST',
        body: JSON.stringify({ direction }),
      });
      renderActiveProject(data, false);
      $('tl-scene-select').value = sid;
      setStatus(`Moved ${sid}.`);
    } catch (err) {
      setStatus(err.message, true);
    }
  }
  $('btn-tl-up').addEventListener('click', () => moveScene(-1));
  $('btn-tl-down').addEventListener('click', () => moveScene(1));

  $('btn-tl-del').addEventListener('click', async () => {
    try {
      const p = state.activeData?.project;
      const sid = $('tl-scene-select').value;
      if (!p || !sid) return;
      const data = await api(`/api/projects/${encodeURIComponent(p.id)}/timeline/${encodeURIComponent(sid)}`, {
        method: 'DELETE',
      });
      renderActiveProject(data, true);
      setStatus(`Deleted scene ${sid}.`);
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('btn-save-caps').addEventListener('click', async () => {
    try {
      const p = state.activeData?.project;
      if (!p) return setStatus('Open a project first.', true);
      const data = await api(`/api/projects/${encodeURIComponent(p.id)}/captions`, {
        method: 'POST',
        body: JSON.stringify({ caption_style: $('cap-style').value, caption_mode: $('cap-mode').value }),
      });
      renderActiveProject(data, false);
      setStatus('Saved caption settings.');
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  function downloadCaptions(fmt) {
    const p = state.activeData?.project;
    if (!p) return setStatus('Open a project first.', true);
    const a = document.createElement('a');
    a.href = `/api/projects/${encodeURIComponent(p.id)}/captions/export?format=${fmt}`;
    a.download = `${p.id}.${fmt}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  $('btn-dl-srt').addEventListener('click', () => downloadCaptions('srt'));
  $('btn-dl-ass').addEventListener('click', () => downloadCaptions('ass'));

  $('music-vol').addEventListener('input', (e) => {
    $('music-vol-lbl').textContent = Number(e.target.value).toFixed(2);
  });

  $('btn-save-audio').addEventListener('click', async () => {
    try {
      const p = state.activeData?.project;
      if (!p) return setStatus('Open a project first.', true);
      const data = await api(`/api/projects/${encodeURIComponent(p.id)}/audio`, {
        method: 'POST',
        body: JSON.stringify({
          music: $('music-input').value,
          music_volume: Number($('music-vol').value),
          ambient: $('ambient-input').value,
        }),
      });
      renderActiveProject(data, false);
      setStatus('Saved audio settings.');
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  $('btn-render').addEventListener('click', async () => {
    const p = state.activeData?.project;
    if (!p) return setStatus('Open a project first.', true);
    try {
      const res = await api(`/api/projects/${encodeURIComponent(p.id)}/export`, {
        method: 'POST',
        body: JSON.stringify({ quality: $('exp-quality').value }),
      });
      $('exp-log').textContent = JSON.stringify(res, null, 2);
    } catch (err) {
      $('exp-log').textContent = JSON.stringify(err.payload || { error: err.message }, null, 2);
      setStatus('Preflight complete — offline MP4 render is not migrated in web mode.', true);
    }
  });

  $('btn-clear-cache').addEventListener('click', async () => {
    try {
      const p = state.activeData?.project;
      if (!p) return setStatus('Open a project first.', true);
      const res = await api(`/api/projects/${encodeURIComponent(p.id)}/cache/clear`, { method: 'POST' });
      $('cache-info').textContent = `Cleared ${res.freedMb} MB | Current: ${res.currentMb} MB`;
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  async function runDoctor() {
    try {
      const res = await api('/api/doctor');
      $('doctor-output').textContent = res.checks
        .map((c) => `[${c.passed ? 'PASS' : 'INFO'}] ${c.name}: ${c.detail}`)
        .join('\n');
    } catch (err) {
      $('doctor-output').textContent = err.message;
    }
  }
  $('btn-run-doctor').addEventListener('click', runDoctor);

  // Public bridge for offline Procedural Engine UI (studioEngine.js)
  window.StudioBridge = {
    switchTab,
    setStatus,
    refreshProjectList,
    openProject,
    renderActiveProject,
    getActiveProject: () => state.activeData?.project || null,
    isRamSafe: () => Boolean($('ram-safe-toggle')?.checked),
    getExportQuality: () => $('exp-quality')?.value || 'draft',
  };

  // Boot
  (async function init() {
    try {
      state.meta = await api('/api/meta');
      fillSelect($('tts-voice'), state.meta.ttsVoices);
      fillSelect($('cap-style'), state.meta.captionStyles);
      renderTemplateGallery();
      const firstId = await refreshProjectList();
      if (firstId) await openProject(firstId);
      await runDoctor();
    } catch (err) {
      setStatus(`Failed to initialize: ${err.message}`, true);
    }
  })();
})();
