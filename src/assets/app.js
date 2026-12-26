/* CharadesFlow Interactive Game Engine (Zero Dependencies, Offline-Ready) */
(() => {
  const cfgEl = document.getElementById('charades-config');
  if (!cfgEl) return;

  const CONFIG = JSON.parse(cfgEl.textContent || '{}');
  const WORDS = window.__CHARADES_WORDS__ || CONFIG.words || [];
  const CATEGORIES = CONFIG.categories || [];
  const UI = CONFIG.ui || {};
  const STORAGE_KEY = `charadesflow_state_v1_${CONFIG.lang || 'en'}`;

  const state = {
    mode: 'quick', // 'quick' | 'team'
    selectedCategories: new Set(CONFIG.defaultCategories && CONFIG.defaultCategories.length ? CONFIG.defaultCategories : CATEGORIES.map(c => c.id)),
    difficulty: CONFIG.defaultDifficulty || 'all',
    count: 1,
    timerDuration: 60,
    timeLeft: 60,
    timerRunning: false,
    timerInterval: null,
    soundOn: true,
    showHint: false,
    usedWords: new Set(),
    customWords: [],
    useCustomOnly: false,
    currentBatch: [],
    teams: [
      { id: 't1', name: 'Team Sun', score: 0 },
      { id: 't2', name: 'Team Moon', score: 0 },
    ],
    activeTeamIndex: 0,
    history: [],
  };

  // Restore saved session safely
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved) {
      if (Array.isArray(saved.usedWords)) state.usedWords = new Set(saved.usedWords);
      if (Array.isArray(saved.customWords)) state.customWords = saved.customWords;
      if (Array.isArray(saved.teams) && saved.teams.length >= 2) state.teams = saved.teams;
      if (typeof saved.soundOn === 'boolean') state.soundOn = saved.soundOn;
    }
  } catch (_) {}

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        usedWords: [...state.usedWords],
        customWords: state.customWords,
        teams: state.teams,
        soundOn: state.soundOn,
      }));
    } catch (_) {}
  }

  // Web Audio Synthesizer for crisp timer & party sound effects
  let audioCtx = null;
  function playTone(freq, duration = 0.12, type = 'sine', volume = 0.14) {
    if (!state.soundOn) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!audioCtx) audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(volume, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function soundGotIt() {
    playTone(523.25, 0.1, 'triangle', 0.16);
    setTimeout(() => playTone(659.25, 0.1, 'triangle', 0.16), 90);
    setTimeout(() => playTone(783.99, 0.18, 'triangle', 0.18), 180);
  }
  function soundSkip() { playTone(310, 0.12, 'sawtooth', 0.08); }
  function soundTick() { playTone(880, 0.06, 'sine', 0.1); }
  function soundBuzzer() {
    playTone(220, 0.28, 'sawtooth', 0.18);
    setTimeout(() => playTone(185, 0.45, 'sawtooth', 0.18), 260);
  }

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const elWordDisplay = $('cf-word-display');
  const elWordTags = $('cf-word-tags');
  const elHintBox = $('cf-hint-box');
  const elHintToggle = $('cf-hint-toggle');
  const elRemaining = $('cf-remaining-count');
  const elTimerReadout = $('cf-timer-readout');
  const elTimerBar = $('cf-timer-bar');
  const elTimerStart = $('cf-timer-start');
  const elTeamList = $('cf-team-list');
  const elTeamPanel = $('cf-team-panel');
  const elHistoryList = $('cf-history-list');
  const elCategoryGrid = $('cf-category-grid');
  const elFsOverlay = $('cf-fullscreen');
  const elFsWord = $('cf-fs-word');
  const elFsMeta = $('cf-fs-meta');
  const elFsTimer = $('cf-fs-timer');
  const elPrintSheet = $('cf-print-sheet');
  const elCustomDrawer = $('cf-custom-drawer');
  const elCustomTextarea = $('cf-custom-textarea');
  const elSoundBtn = $('cf-sound-btn');

  const catMap = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

  function getPool() {
    if (state.useCustomOnly && state.customWords.length > 0) {
      return state.customWords.map(text => ({ text, cat: 'custom', diff: 'medium', hint: '' }));
    }
    const base = WORDS.filter(w => {
      const catOk = state.selectedCategories.size === 0 || state.selectedCategories.has(w.cat);
      const diffOk = state.difficulty === 'all' || w.diff === state.difficulty;
      return catOk && diffOk;
    });
    const customItems = state.customWords.map(text => ({ text, cat: 'custom', diff: 'medium', hint: '' }));
    return [...customItems, ...base];
  }

  function getFreshPool() {
    return getPool().filter(w => !state.usedWords.has(w.text));
  }

  function drawWords(num = state.count) {
    let fresh = getFreshPool();
    if (fresh.length === 0) {
      const full = getPool();
      if (full.length === 0) {
        state.currentBatch = [];
        renderWordStage();
        updateMeta();
        return;
      }
      // Auto-reshuffle this filtered pool seamlessly
      full.forEach(w => state.usedWords.delete(w.text));
      fresh = getFreshPool();
    }
    const batch = [];
    const poolCopy = [...fresh];
    const target = state.mode === 'team' ? 1 : Math.min(num, poolCopy.length);
    for (let i = 0; i < target; i++) {
      const idx = Math.floor(Math.random() * poolCopy.length);
      const picked = poolCopy.splice(idx, 1)[0];
      batch.push(picked);
      state.usedWords.add(picked.text);
    }
    state.currentBatch = batch;
    state.showHint = false;
    persist();
    renderWordStage();
    updateMeta();
    syncFullscreen();
  }

  function formatDiff(diff) {
    if (diff === 'easy') return UI.easy || 'Easy';
    if (diff === 'medium') return UI.medium || 'Medium';
    if (diff === 'hard') return UI.hard || 'Hard';
    return diff;
  }

  function renderWordStage() {
    elWordTags.innerHTML = '';
    elHintBox.hidden = true;
    elHintBox.textContent = '';

    if (state.currentBatch.length === 0) {
      elWordDisplay.innerHTML = `<p class="word-main" style="font-size:1.25rem;color:var(--ink-muted)">${escapeHtml(UI.noMatch || 'No words match your current filter.')}</p>`;
      elHintToggle.hidden = true;
      return;
    }

    if (state.currentBatch.length === 1) {
      const item = state.currentBatch[0];
      const catInfo = catMap[item.cat];
      const catName = catInfo ? `${catInfo.icon} ${catInfo.name}` : '✨ Custom';
      elWordTags.innerHTML = `
        <span class="word-tag">${escapeHtml(catName)}</span>
        <span class="word-tag diff-${item.diff}">${escapeHtml(formatDiff(item.diff))}</span>
      `;
      elWordDisplay.innerHTML = `<p class="word-main">${escapeHtml(item.text)}</p>`;
      if (item.hint) {
        elHintToggle.hidden = false;
        elHintToggle.textContent = state.showHint ? (UI.hideHint || 'Hide Hint') : (UI.hintLabel || 'Show Acting Hint');
        elHintBox.textContent = `💡 ${item.hint}`;
        elHintBox.hidden = !state.showHint;
      } else {
        elHintToggle.hidden = true;
      }
    } else {
      elWordTags.innerHTML = `<span class="word-tag">${state.currentBatch.length} Words Drawn</span>`;
      elHintToggle.hidden = true;
      const itemsHtml = state.currentBatch.map(item => {
        const catInfo = catMap[item.cat];
        const label = catInfo ? `${catInfo.icon} ${catInfo.name}` : '✨ Custom';
        return `<li class="word-multi-item">
          <div>
            <strong>${escapeHtml(item.text)}</strong>
            ${item.hint ? `<div style="font-size:0.84rem;color:var(--ink-soft)">💡 ${escapeHtml(item.hint)}</div>` : ''}
          </div>
          <span class="word-tag diff-${item.diff}">${escapeHtml(label)} · ${escapeHtml(formatDiff(item.diff))}</span>
        </li>`;
      }).join('');
      elWordDisplay.innerHTML = `<ul class="word-multi-list">${itemsHtml}</ul>`;
    }
  }

  function updateMeta() {
    const fresh = getFreshPool().length;
    const total = getPool().length;
    if (elRemaining) elRemaining.textContent = `${fresh} / ${total}`;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function renderTimer() {
    const text = formatTime(state.timeLeft);
    elTimerReadout.textContent = text;
    if (elFsTimer) elFsTimer.textContent = text;
    const urgent = state.timeLeft <= 10 && state.timeLeft > 0;
    elTimerReadout.classList.toggle('urgent', urgent);
    elTimerBar.classList.toggle('urgent', urgent);
    const pct = state.timerDuration > 0 ? (state.timeLeft / state.timerDuration) * 100 : 0;
    elTimerBar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    elTimerStart.textContent = state.timerRunning ? (UI.pauseTimer || 'Pause') : (UI.startTimer || 'Start Timer');
  }

  function startTimer() {
    if (state.timerRunning) return;
    if (state.timeLeft <= 0) state.timeLeft = state.timerDuration;
    state.timerRunning = true;
    playTone(660, 0.08, 'sine', 0.12);
    renderTimer();
    state.timerInterval = setInterval(() => {
      state.timeLeft -= 1;
      if (state.timeLeft > 0 && state.timeLeft <= 5) soundTick();
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        stopTimer();
        soundBuzzer();
      }
      renderTimer();
    }, 1000);
  }

  function stopTimer() {
    state.timerRunning = false;
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = null;
    renderTimer();
  }

  function resetTimer(newDuration) {
    stopTimer();
    if (newDuration) state.timerDuration = newDuration;
    state.timeLeft = state.timerDuration;
    renderTimer();
  }

  function renderTeams() {
    if (!elTeamList) return;
    elTeamList.innerHTML = state.teams.map((t, idx) => `
      <div class="team-row ${idx === state.activeTeamIndex ? 'active-team' : ''}" data-team-idx="${idx}">
        <input class="team-name-input" aria-label="Team name" value="${escapeAttr(t.name)}" data-team-name="${idx}" />
        <div class="team-score-ctrl">
          <button type="button" class="score-mini-btn" data-score-delta="-1" data-idx="${idx}" aria-label="Decrease score">−</button>
          <span class="score-badge">${t.score}</span>
          <button type="button" class="score-mini-btn" data-score-delta="1" data-idx="${idx}" aria-label="Increase score">+</button>
        </div>
      </div>
    `).join('');
  }

  function renderHistory() {
    if (!elHistoryList) return;
    if (state.history.length === 0) {
      elHistoryList.innerHTML = `<span style="font-size:0.86rem;color:var(--ink-soft)">${escapeHtml(UI.emptyHistory || 'Start drawing cards to track results here.')}</span>`;
      return;
    }
    elHistoryList.innerHTML = state.history.slice(0, 18).map(h =>
      `<span class="hist-chip ${h.status}">${h.status === 'hit' ? '✓' : '→'} ${escapeHtml(h.word)}</span>`
    ).join('');
  }

  function renderCategories() {
    if (!elCategoryGrid) return;
    elCategoryGrid.innerHTML = CATEGORIES.map(c => {
      const sel = state.selectedCategories.has(c.id);
      return `<button type="button" class="cat-pill ${sel ? 'selected' : ''}" data-cat="${c.id}" aria-pressed="${sel}">${c.icon} ${escapeHtml(c.name)}</button>`;
    }).join('');
  }

  function syncFullscreen() {
    if (!elFsOverlay || elFsOverlay.hidden) return;
    const item = state.currentBatch[0];
    if (!item) return;
    elFsWord.textContent = item.text;
    const catInfo = catMap[item.cat];
    elFsMeta.textContent = `${catInfo ? catInfo.icon + ' ' + catInfo.name : 'Custom'} · ${formatDiff(item.diff)}`;
  }

  function handleGotIt() {
    const item = state.currentBatch[0];
    if (item) {
      state.history.unshift({ word: item.text, status: 'hit' });
      if (state.teams[state.activeTeamIndex]) {
        state.teams[state.activeTeamIndex].score += 1;
      }
      soundGotIt();
      persist();
      renderTeams();
      renderHistory();
    }
    drawWords(state.mode === 'team' ? 1 : state.count);
  }

  function handleSkip() {
    const item = state.currentBatch[0];
    if (item) {
      state.history.unshift({ word: item.text, status: 'skip' });
      soundSkip();
      renderHistory();
    }
    drawWords(state.mode === 'team' ? 1 : state.count);
  }

  function buildPrintCards() {
    if (!elPrintSheet) return;
    const pool = getPool();
    const sample = [...pool].sort(() => Math.random() - 0.5).slice(0, 24);
    elPrintSheet.innerHTML = sample.map(w => {
      const catInfo = catMap[w.cat];
      return `<div class="print-card">
        <div class="print-card-title">${escapeHtml(w.text)}</div>
        <div class="print-card-meta">${escapeHtml(catInfo ? catInfo.name : 'Custom')} · ${escapeHtml(formatDiff(w.diff))}</div>
      </div>`;
    }).join('');
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
  function escapeAttr(s) { return escapeHtml(s); }

  // Event Bindings
  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.mode = btn.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b === btn));
      if (state.mode === 'team') {
        state.count = 1;
        document.querySelectorAll('[data-count]').forEach(b => b.classList.toggle('active', b.dataset.count === '1'));
        elTeamPanel.style.display = 'block';
      }
      drawWords(1);
    });
  });

  elCategoryGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    const cat = btn.dataset.cat;
    if (state.selectedCategories.has(cat)) {
      if (state.selectedCategories.size > 1) state.selectedCategories.delete(cat);
    } else {
      state.selectedCategories.add(cat);
    }
    state.useCustomOnly = false;
    renderCategories();
    updateMeta();
  });

  $('cf-cat-all')?.addEventListener('click', () => {
    CATEGORIES.forEach(c => state.selectedCategories.add(c.id));
    state.useCustomOnly = false;
    renderCategories();
    updateMeta();
  });

  document.querySelectorAll('[data-diff]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.difficulty = btn.dataset.diff;
      document.querySelectorAll('[data-diff]').forEach(b => b.classList.toggle('active', b === btn));
      updateMeta();
      drawWords();
    });
  });

  document.querySelectorAll('[data-count]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.count = Number(btn.dataset.count) || 1;
      document.querySelectorAll('[data-count]').forEach(b => b.classList.toggle('active', b === btn));
      drawWords();
    });
  });

  document.querySelectorAll('[data-timer-sec]').forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.dataset.timerSec) || 60;
      document.querySelectorAll('[data-timer-sec]').forEach(b => b.classList.toggle('active', b === btn));
      resetTimer(sec);
    });
  });

  $('cf-generate-btn')?.addEventListener('click', () => {
    playTone(440, 0.06, 'sine', 0.08);
    drawWords();
  });
  $('cf-gotit-btn')?.addEventListener('click', handleGotIt);
  $('cf-skip-btn')?.addEventListener('click', handleSkip);
  $('cf-fs-gotit')?.addEventListener('click', handleGotIt);
  $('cf-fs-skip')?.addEventListener('click', handleSkip);

  elHintToggle?.addEventListener('click', () => {
    state.showHint = !state.showHint;
    renderWordStage();
  });

  elTimerStart?.addEventListener('click', () => state.timerRunning ? stopTimer() : startTimer());
  $('cf-timer-reset')?.addEventListener('click', () => resetTimer());

  $('cf-reshuffle-btn')?.addEventListener('click', () => {
    state.usedWords.clear();
    persist();
    updateMeta();
    drawWords();
  });

  elSoundBtn?.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    elSoundBtn.textContent = state.soundOn ? `🔊 ${UI.soundOn || 'Sound On'}` : `🔇 ${UI.soundOff || 'Muted'}`;
    persist();
  });

  $('cf-fullscreen-btn')?.addEventListener('click', () => {
    if (state.currentBatch.length === 0) drawWords(1);
    elFsOverlay.hidden = false;
    syncFullscreen();
  });
  $('cf-fs-close')?.addEventListener('click', () => { elFsOverlay.hidden = true; });

  $('cf-copy-btn')?.addEventListener('click', async () => {
    const text = state.currentBatch.map(w => w.text).join('\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      const btn = $('cf-copy-btn');
      const old = btn.textContent;
      btn.textContent = `✓ ${UI.copied || 'Copied!'}`;
      setTimeout(() => { btn.textContent = old; }, 1600);
    } catch (_) {}
  });

  $('cf-print-btn')?.addEventListener('click', () => {
    buildPrintCards();
    window.print();
  });

  $('cf-custom-toggle')?.addEventListener('click', () => {
    elCustomDrawer.hidden = !elCustomDrawer.hidden;
    if (!elCustomDrawer.hidden && elCustomTextarea && !elCustomTextarea.value && state.customWords.length) {
      elCustomTextarea.value = state.customWords.join('\n');
    }
  });

  $('cf-custom-save')?.addEventListener('click', () => {
    const lines = (elCustomTextarea.value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    state.customWords = [...new Set(lines)];
    state.useCustomOnly = state.customWords.length > 0;
    persist();
    updateMeta();
    drawWords();
    elCustomDrawer.hidden = true;
  });

  $('cf-custom-clear')?.addEventListener('click', () => {
    state.customWords = [];
    state.useCustomOnly = false;
    elCustomTextarea.value = '';
    persist();
    updateMeta();
    drawWords();
  });

  // Team controls
  elTeamList?.addEventListener('click', (e) => {
    const scoreBtn = e.target.closest('[data-score-delta]');
    if (scoreBtn) {
      const idx = Number(scoreBtn.dataset.idx);
      const delta = Number(scoreBtn.dataset.scoreDelta);
      state.teams[idx].score = Math.max(0, state.teams[idx].score + delta);
      persist();
      renderTeams();
      return;
    }
    const row = e.target.closest('[data-team-idx]');
    if (row && !e.target.matches('input')) {
      state.activeTeamIndex = Number(row.dataset.teamIdx);
      renderTeams();
    }
  });
  elTeamList?.addEventListener('input', (e) => {
    if (e.target.matches('[data-team-name]')) {
      const idx = Number(e.target.dataset.teamName);
      state.teams[idx].name = e.target.value;
      persist();
    }
  });

  $('cf-next-team')?.addEventListener('click', () => {
    state.activeTeamIndex = (state.activeTeamIndex + 1) % state.teams.length;
    resetTimer();
    renderTeams();
    drawWords(1);
  });

  $('cf-add-team')?.addEventListener('click', () => {
    if (state.teams.length >= 4) return;
    state.teams.push({ id: `t${Date.now()}`, name: `Team ${state.teams.length + 1}`, score: 0 });
    persist();
    renderTeams();
  });

  $('cf-reset-scores')?.addEventListener('click', () => {
    state.teams.forEach(t => { t.score = 0; });
    state.activeTeamIndex = 0;
    state.history = [];
    resetTimer();
    persist();
    renderTeams();
    renderHistory();
  });

  // Keyboard shortcuts when not typing
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (e.code === 'Space') {
      e.preventDefault();
      drawWords();
    } else if (e.key === 'Escape' && elFsOverlay && !elFsOverlay.hidden) {
      elFsOverlay.hidden = true;
    }
  });

  // Initial render
  if (elSoundBtn) elSoundBtn.textContent = state.soundOn ? `🔊 ${UI.soundOn || 'Sound On'}` : `🔇 ${UI.soundOff || 'Muted'}`;
  renderCategories();
  renderTeams();
  renderHistory();
  renderTimer();
  updateMeta();
  drawWords(1);
})();
