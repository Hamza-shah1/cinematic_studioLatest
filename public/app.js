(function () {
  const state = {
    meta: { captionStyles: [], ttsVoices: [], templates: [] },
    projects: [],
    activeData: null,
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

  // Tabs
  function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach((btn) => {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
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
    const q = new URLSearchParams({
      vars: JSON.stringify(varsObj || {}),
      duration: String(duration || 4),
      lang: lang || 'en',
    });
    $('scene-preview-frame').src = `/api/templates/${encodeURIComponent(tplName)}/preview?${q.toString()}`;
  }

  function renderActiveProject(data) {
    state.activeData = data;
    if (!data) {
      $('active-project-badge').textContent = 'No project open';
      $('script-box').value = '';
      $('plan-preview').textContent = '';
      $('tl-table').querySelector('tbody').innerHTML = '';
      return;
    }
    const p = data.project;
    $('active-project-badge').textContent = `${p.title} (${p.id}) · ${p.type} · ${p.lang}`;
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
    renderActiveProject(data);
    $('proj-select').value = data.project.id;
    setStatus(`Opened ${data.project.id}`);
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
      renderActiveProject(data);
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
      renderActiveProject(data);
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
      else renderActiveProject(null);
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
      renderActiveProject(data);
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
      renderActiveProject(data);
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
      renderActiveProject(data);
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
      renderActiveProject(data);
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
      renderActiveProject(data);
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
      renderActiveProject(data);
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
      renderActiveProject(data);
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
      renderActiveProject(data);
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
