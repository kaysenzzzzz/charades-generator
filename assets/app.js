/* CharadesFlow Interactive Game Engine v2.0
 * Features: Quick Card, 12-Slice Spin Wheel (Canvas + ticks), Team Party Mode,
 * URL-Shared Custom Decks, Party Dark Theme, Time's Up Summary Modal, Fullscreen Swipe Gestures.
 */
(() => {
  // Theme switcher works globally across all pages (even editorial pages)
  const THEME_KEY = 'charadesflow_theme_v1';
  const themeBtn = document.getElementById('cf-theme-toggle');
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    if (themeBtn) {
      themeBtn.textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
      themeBtn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }
  }
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'dark' || savedTheme === 'light') applyTheme(savedTheme);
  } catch (_) {}
  themeBtn?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
  });

  const cfgEl = document.getElementById('charades-config');
  if (!cfgEl) return;

  const CONFIG = JSON.parse(cfgEl.textContent || '{}');
  const WORDS = window.__CHARADES_WORDS__ || CONFIG.words || [];
  const CATEGORIES = CONFIG.categories || [];
  const UI = CONFIG.ui || {};
  const STORAGE_KEY = `charadesflow_state_v2_${CONFIG.lang || 'en'}`;

  // UTF-8 safe Base64URL encode/decode for shareable custom decks (?deck=...)
  function encodeDeck(list) {
    const json = JSON.stringify(list);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeDeck(token) {
    try {
      const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
      const bin = atob(b64 + pad);
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      const parsed = JSON.parse(new TextDecoder().decode(bytes));
      if (Array.isArray(parsed)) {
        return parsed.map(s => String(s).trim()).filter(Boolean).slice(0, 120);
      }
    } catch (_) {}
    return [];
  }

  const state = {
    mode: CONFIG.defaultMode || 'quick', // 'quick' | 'wheel' | 'team'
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
    sharedLoaded: false,
    currentBatch: [],
    teams: [
      { id: 't1', name: 'Team Sun', score: 0 },
      { id: 't2', name: 'Team Moon', score: 0 },
    ],
    activeTeamIndex: 0,
    history: [],
    roundHistory: [], // current turn log for Time's Up modal
    wheelSlices: [],
    wheelAngle: 0,
    wheelSpinning: false,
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

  // Check URL for shared custom deck (?deck=...)
  try {
    const params = new URLSearchParams(window.location.search);
    const deckToken = params.get('deck');
    if (deckToken) {
      const shared = decodeDeck(deckToken);
      if (shared.length > 0) {
        state.customWords = shared;
        state.useCustomOnly = true;
        state.sharedLoaded = true;
      }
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

  // Web Audio Synthesizer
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
    playTone(523.25, 0.09, 'triangle', 0.16);
    setTimeout(() => playTone(659.25, 0.09, 'triangle', 0.16), 85);
    setTimeout(() => playTone(783.99, 0.18, 'triangle', 0.18), 170);
  }
  function soundSkip() { playTone(310, 0.12, 'sawtooth', 0.08); }
  function soundTick() { playTone(880, 0.05, 'sine', 0.1); }
  function soundWheelClick() { playTone(620, 0.03, 'triangle', 0.09); }
  function soundWheelWin() {
    playTone(587.33, 0.1, 'triangle', 0.15);
    setTimeout(() => playTone(783.99, 0.12, 'triangle', 0.16), 100);
    setTimeout(() => playTone(1046.5, 0.24, 'triangle', 0.18), 210);
  }
  function soundBuzzer() {
    playTone(220, 0.28, 'sawtooth', 0.18);
    setTimeout(() => playTone(185, 0.45, 'sawtooth', 0.18), 260);
  }

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const elWordDisplay = $('cf-word-display');
  const elCardStageInner = $('cf-card-stage-inner');
  const elWheelWrap = $('cf-wheel-wrap');
  const elWheelCanvas = $('cf-wheel-canvas');
  const elWheelWinner = $('cf-wheel-winner');
  const elWordTags = $('cf-word-tags');
  const elHintBox = $('cf-hint-box');
  const elHintToggle = $('cf-hint-toggle');
  const elRemaining = $('cf-remaining-count');
  const elTimerReadout = $('cf-timer-readout');
  const elTimerBar = $('cf-timer-bar');
  const elTimerStart = $('cf-timer-start');
  const elTeamList = $('cf-team-list');
  const elHistoryList = $('cf-history-list');
  const elCategoryGrid = $('cf-category-grid');
  const elFsOverlay = $('cf-fullscreen');
  const elFsCardBody = $('cf-fs-card-body');
  const elFsWord = $('cf-fs-word');
  const elFsMeta = $('cf-fs-meta');
  const elFsTimer = $('cf-fs-timer');
  const elPrintSheet = $('cf-print-sheet');
  const elCustomDrawer = $('cf-custom-drawer');
  const elCustomTextarea = $('cf-custom-textarea');
  const elSoundBtn = $('cf-sound-btn');
  const elSharedBanner = $('cf-shared-banner');
  const elSummaryModal = $('cf-summary-modal');

  const catMap = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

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
      full.forEach(w => state.usedWords.delete(w.text));
      fresh = getFreshPool();
    }
    const batch = [];
    const poolCopy = [...fresh];
    const target = state.mode === 'quick' ? Math.min(num, poolCopy.length) : 1;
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
      if (elWheelWinner) elWheelWinner.textContent = item.text;
      if (item.hint) {
        elHintToggle.hidden = false;
        elHintToggle.textContent = state.showHint ? (UI.hideHint || 'Hide Hint') : (UI.hintLabel || 'Show Acting Hint');
        elHintBox.textContent = `💡 ${item.hint}`;
        elHintBox.hidden = !state.showHint;
      } else {
        elHintToggle.hidden = true;
      }
    } else {
      elWordTags.innerHTML = `<span class="word-tag">${state.currentBatch.length} Words</span>`;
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

  // ===== SPIN WHEEL ENGINE (Canvas 12-Slice Wheel) =====
  const WHEEL_COLORS = [
    '#e85d04', '#2563eb', '#15803d', '#9333ea',
    '#d97706', '#0891b2', '#dc2626', '#4f46e5',
    '#059669', '#db2777', '#ca8a04', '#0284c7',
  ];

  function loadWheelSlices() {
    let pool = getFreshPool();
    if (pool.length < 6) pool = getPool();
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const count = Math.min(12, Math.max(4, shuffled.length));
    state.wheelSlices = shuffled.slice(0, count);
    if (state.wheelSlices.length === 0) {
      state.wheelSlices = [{ text: 'Add Words', cat: 'custom', diff: 'easy', hint: '' }];
    }
    drawWheel();
  }

  function drawWheel() {
    if (!elWheelCanvas) return;
    const ctx = elWheelCanvas.getContext('2d');
    const size = elWheelCanvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = cx - 8;
    const slices = state.wheelSlices;
    const n = slices.length;
    const arc = (Math.PI * 2) / n;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.wheelAngle);

    for (let i = 0; i < n; i++) {
      const start = i * arc;
      const end = start + arc;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, start, end);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Label
      ctx.save();
      ctx.rotate(start + arc / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 21px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const raw = slices[i].text;
      const label = raw.length > 16 ? raw.slice(0, 15) + '…' : raw;
      ctx.fillText(label, r - 20, 7);
      ctx.restore();
    }
    ctx.restore();

    // Outer decorative rim
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#18181b';
    ctx.stroke();
  }

  function spinWheel() {
    if (state.wheelSpinning || state.wheelSlices.length === 0) return;
    state.wheelSpinning = true;
    const n = state.wheelSlices.length;
    const arc = (Math.PI * 2) / n;
    const startAngle = state.wheelAngle;
    const extraSpins = (5 + Math.random() * 3) * Math.PI * 2;
    const finalAngle = startAngle + extraSpins;
    const duration = 3100;
    const t0 = performance.now();
    let lastSliceIdx = -1;

    function frame(now) {
      const elapsed = now - t0;
      const p = Math.min(1, elapsed / duration);
      // Smooth ease-out quartic
      const eased = 1 - Math.pow(1 - p, 4);
      state.wheelAngle = startAngle + (finalAngle - startAngle) * eased;
      drawWheel();

      // Pointer is at -Math.PI/2 (top 12 o'clock)
      const norm = ((-Math.PI / 2 - state.wheelAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const curIdx = Math.floor(norm / arc) % n;
      if (curIdx !== lastSliceIdx) {
        lastSliceIdx = curIdx;
        soundWheelClick();
      }

      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        state.wheelSpinning = false;
        const winner = state.wheelSlices[curIdx];
        if (winner) {
          state.currentBatch = [winner];
          state.usedWords.add(winner.text);
          state.showHint = false;
          soundWheelWin();
          persist();
          renderWordStage();
          updateMeta();
          syncFullscreen();
        }
      }
    }
    requestAnimationFrame(frame);
  }

  function applyModeUI() {
    document.querySelectorAll('[data-mode]').forEach(b => {
      const active = b.dataset.mode === state.mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const isWheel = state.mode === 'wheel';
    if (elWheelWrap) elWheelWrap.hidden = !isWheel;
    if (elCardStageInner) elCardStageInner.hidden = isWheel;
    if (isWheel) {
      if (state.wheelSlices.length === 0) loadWheelSlices();
      else drawWheel();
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

  function openSummaryModal() {
    if (!elSummaryModal) return;
    if (elFsOverlay && !elFsOverlay.hidden) elFsOverlay.hidden = true;
    const hits = state.roundHistory.filter(h => h.status === 'hit').length;
    const skips = state.roundHistory.filter(h => h.status === 'skip').length;
    const total = hits + skips;
    const acc = total > 0 ? `${Math.round((hits / total) * 100)}%` : '—';

    $('cf-sum-hits').textContent = String(hits);
    $('cf-sum-skips').textContent = String(skips);
    $('cf-sum-acc').textContent = acc;

    const sortedTeams = [...state.teams].sort((a, b) => b.score - a.score);
    const topScore = sortedTeams[0]?.score ?? 0;
    $('cf-sum-podium').innerHTML = sortedTeams.map((t, i) => `
      <div class="podium-row ${i === 0 && t.score > 0 ? 'leader' : ''}">
        <span>${i === 0 && topScore > 0 ? '👑 ' : `#${i + 1} `}${escapeHtml(t.name)}</span>
        <span>${t.score} pts</span>
      </div>
    `).join('');

    $('cf-sum-words').innerHTML = state.roundHistory.length > 0
      ? state.roundHistory.map(h => `<span class="hist-chip ${h.status}">${h.status === 'hit' ? '✓' : '→'} ${escapeHtml(h.word)}</span>`).join('')
      : `<span style="font-size:0.86rem;color:var(--ink-soft)">${escapeHtml(UI.emptyHistory || 'No cards scored this round yet.')}</span>`;

    elSummaryModal.hidden = false;
  }

  function renderScoreCardBlob() {
    return new Promise((resolve) => {
      const c = document.createElement('canvas');
      c.width = 1080;
      c.height = 1350;
      const ctx = c.getContext('2d');
      if (!ctx) return resolve(null);

      // Festive dark-mode party backdrop
      const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(0.55, '#1e1b4b');
      bg.addColorStop(1, '#18181b');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1350);

      // Subtle glowing accents
      const g1 = ctx.createRadialGradient(220, 260, 20, 220, 260, 420);
      g1.addColorStop(0, 'rgba(217, 78, 7, 0.32)');
      g1.addColorStop(1, 'rgba(217, 78, 7, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, 1080, 1350);

      const g2 = ctx.createRadialGradient(880, 980, 20, 880, 980, 420);
      g2.addColorStop(0, 'rgba(99, 102, 241, 0.28)');
      g2.addColorStop(1, 'rgba(99, 102, 241, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, 1080, 1350);

      function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }

      // Top badge
      roundRect(220, 76, 640, 56, 28);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(UI.cardBadge || '🎭 CHARADESFLOW • PARTY RESULT', 540, 112, 600);

      // Hero headline
      const sortedTeams = [...state.teams].sort((a, b) => b.score - a.score);
      const leader = sortedTeams[0];
      const hits = state.roundHistory.filter(h => h.status === 'hit').length;
      const skips = state.roundHistory.filter(h => h.status === 'skip').length;
      const total = hits + skips;
      const ptsUnit = UI.cardPts || 'pts';
      const acc = total > 0 ? `${Math.round((hits / total) * 100)}%` : `${leader?.score || 0} ${ptsUnit}`;

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 62px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
      const headline = leader && leader.score > 0
        ? `👑 ${leader.name} ${UI.cardLeadsSuffix || 'Leads!'}`
        : (UI.cardTitleFallback || '🎉 Game Night Result');
      ctx.fillText(headline, 540, 224, 920);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 30px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
      ctx.fillText(
        total > 0
          ? `${UI.roundHits || 'Guessed'}: ${hits} • ${UI.roundSkips || 'Skipped'}: ${skips} • ${acc}`
          : (UI.cardSubFallback || 'Can your party beat our score?'),
        540,
        282,
        920
      );

      // Team scoreboard card
      roundRect(84, 340, 912, 340, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
      ctx.fillText(UI.cardScoreboard || 'TEAM SCOREBOARD', 132, 396, 800);

      sortedTeams.slice(0, 4).forEach((t, i) => {
        const y = 448 + i * 64;
        roundRect(132, y - 34, 816, 52, 16);
        ctx.fillStyle = i === 0 && t.score > 0 ? 'rgba(217, 78, 7, 0.38)' : 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 30px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${i === 0 && t.score > 0 ? '👑 ' : `#${i + 1} `}${t.name}`, 160, y + 2, 560);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde68a';
        ctx.fillText(`${t.score} ${ptsUnit}`, 920, y + 2, 180);
      });

      // Best prompts played section
      roundRect(84, 720, 912, 390, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
      ctx.fillText(UI.cardPromptsTitle || 'MEMORABLE PROMPTS ACTED OUT', 132, 776, 800);

      const sampleWords = (state.roundHistory.length > 0
        ? state.roundHistory.map(h => `${h.status === 'hit' ? '✓' : '→'} ${h.word}`)
        : state.history.slice(0, 6).map(w => `🎭 ${w}`)
      ).slice(0, 6);

      if (sampleWords.length === 0 && state.currentWords.length > 0) {
        sampleWords.push(`🎭 ${state.currentWords[0].text}`);
      }
      if (sampleWords.length === 0 && WORDS.length > 0) {
        WORDS.slice(0, 3).forEach(w => sampleWords.push(`🎭 ${w.text}`));
      }

      sampleWords.forEach((label, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = 132 + col * 416;
        const by = 816 + row * 86;
        roundRect(bx, by, 396, 68, 18);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 25px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(label, bx + 20, by + 43, 356);
      });

      // Bottom viral CTA pill
      roundRect(100, 1174, 880, 96, 48);
      const pillGrad = ctx.createLinearGradient(100, 1174, 980, 1270);
      pillGrad.addColorStop(0, '#ea580c');
      pillGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = pillGrad;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 32px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif';
      ctx.fillText(UI.cardCta || 'PLAY FREE • onlinecharadesgenerator.com', 540, 1234, 820);

      c.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  function buildChallengeText() {
    const sortedTeams = [...state.teams].sort((a, b) => b.score - a.score);
    const leader = sortedTeams[0];
    const hits = state.roundHistory.filter(h => h.status === 'hit').length;
    const total = state.roundHistory.length;
    const ptsUnit = UI.cardPts || 'pts';
    const scorePart = leader && leader.score > 0
      ? `${leader.name} (${leader.score} ${ptsUnit})`
      : (total > 0 ? `${UI.roundHits || 'Guessed'} ${hits}/${total}` : 'CharadesFlow');
    return `🎭 ${scorePart} — ${UI.challengePlayText || 'Can your team beat us? Play free:'} ${location.origin}${location.pathname}`;
  }

  async function shareScoreCard(triggerBtn) {
    const orig = triggerBtn ? triggerBtn.textContent : '';
    if (triggerBtn) triggerBtn.textContent = `⏳ ${UI.creatingCard || 'Creating Card...'}`;
    try {
      const blob = await renderScoreCardBlob();
      if (!blob) throw new Error('no-blob');
      const file = new File([blob], 'charadesflow-result.png', { type: 'image/png' });
      const text = buildChallengeText();
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'CharadesFlow', text, files: [file] });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'charadesflow-result.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
      if (triggerBtn) {
        triggerBtn.textContent = `✓ ${UI.cardReady || 'Card Ready!'}`;
        setTimeout(() => { triggerBtn.textContent = orig; }, 2200);
      }
    } catch {
      if (triggerBtn) triggerBtn.textContent = orig;
    }
  }

  $('cf-share-card-btn')?.addEventListener('click', (e) => shareScoreCard(e.currentTarget));
  $('cf-sum-share-card')?.addEventListener('click', (e) => shareScoreCard(e.currentTarget));
  $('cf-sum-copy-challenge')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const orig = btn.textContent;
    const text = buildChallengeText();
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = `✓ ${UI.copied || 'Copied!'}`;
      setTimeout(() => { btn.textContent = orig; }, 2000);
    } catch {
      window.prompt('Copy:', text);
    }
  });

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
        openSummaryModal();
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
        <input class="team-name-input" aria-label="Team name" value="${escapeHtml(t.name)}" data-team-name="${idx}" />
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
    elFsMeta.textContent = `${catInfo ? catInfo.icon + ' ' + catInfo.name : '✨ Custom'} · ${formatDiff(item.diff)}`;
  }

  function handleGotIt() {
    const item = state.currentBatch[0];
    if (item) {
      const rec = { word: item.text, status: 'hit' };
      state.history.unshift(rec);
      state.roundHistory.unshift(rec);
      if (state.teams[state.activeTeamIndex]) {
        state.teams[state.activeTeamIndex].score += 1;
      }
      soundGotIt();
      persist();
      renderTeams();
      renderHistory();
    }
    if (state.mode === 'wheel') spinWheel();
    else drawWords(state.mode === 'team' ? 1 : state.count);
  }

  function handleSkip() {
    const item = state.currentBatch[0];
    if (item) {
      const rec = { word: item.text, status: 'skip' };
      state.history.unshift(rec);
      state.roundHistory.unshift(rec);
      soundSkip();
      renderHistory();
    }
    if (state.mode === 'wheel') spinWheel();
    else drawWords(state.mode === 'team' ? 1 : state.count);
  }

  function advanceNextTeam() {
    state.activeTeamIndex = (state.activeTeamIndex + 1) % state.teams.length;
    state.roundHistory = [];
    resetTimer();
    renderTeams();
    if (elSummaryModal) elSummaryModal.hidden = true;
    if (state.mode !== 'wheel') drawWords(1);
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

  // ===== FULLSCREEN TOUCH SWIPE GESTURES (Right = Got It, Left = Skip) =====
  let swipeStartX = 0;
  let swipeDeltaX = 0;
  elFsOverlay?.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    swipeStartX = e.touches[0].clientX;
    swipeDeltaX = 0;
  }, { passive: true });
  elFsOverlay?.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 1) return;
    swipeDeltaX = e.touches[0].clientX - swipeStartX;
    if (elFsCardBody) {
      const clamped = Math.max(-140, Math.min(140, swipeDeltaX));
      elFsCardBody.style.transform = `translateX(${clamped}px) rotate(${clamped * 0.04}deg)`;
    }
    elFsOverlay.classList.toggle('swipe-hit', swipeDeltaX > 55);
    elFsOverlay.classList.toggle('swipe-skip', swipeDeltaX < -55);
  }, { passive: true });
  elFsOverlay?.addEventListener('touchend', () => {
    if (elFsCardBody) elFsCardBody.style.transform = '';
    elFsOverlay.classList.remove('swipe-hit', 'swipe-skip');
    if (swipeDeltaX > 65) handleGotIt();
    else if (swipeDeltaX < -65) handleSkip();
    swipeDeltaX = 0;
  });

  // ===== EVENT BINDINGS =====
  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.mode = btn.dataset.mode;
      if (state.mode === 'team') {
        state.count = 1;
        document.querySelectorAll('[data-count]').forEach(b => b.classList.toggle('active', b.dataset.count === '1'));
      }
      applyModeUI();
      if (state.mode !== 'wheel') drawWords(state.mode === 'team' ? 1 : state.count);
    });
  });

  $('cf-wheel-spin')?.addEventListener('click', spinWheel);
  $('cf-wheel-center-spin')?.addEventListener('click', spinWheel);
  $('cf-wheel-reload')?.addEventListener('click', loadWheelSlices);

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
    if (elSharedBanner) elSharedBanner.hidden = true;
    renderCategories();
    updateMeta();
    if (state.mode === 'wheel') loadWheelSlices();
  });

  $('cf-cat-all')?.addEventListener('click', () => {
    CATEGORIES.forEach(c => state.selectedCategories.add(c.id));
    state.useCustomOnly = false;
    if (elSharedBanner) elSharedBanner.hidden = true;
    renderCategories();
    updateMeta();
    if (state.mode === 'wheel') loadWheelSlices();
  });

  document.querySelectorAll('[data-diff]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.difficulty = btn.dataset.diff;
      document.querySelectorAll('[data-diff]').forEach(b => b.classList.toggle('active', b === btn));
      updateMeta();
      if (state.mode === 'wheel') loadWheelSlices();
      else drawWords();
    });
  });

  document.querySelectorAll('[data-count]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.count = Number(btn.dataset.count) || 1;
      document.querySelectorAll('[data-count]').forEach(b => b.classList.toggle('active', b === btn));
      if (state.mode === 'wheel') {
        state.mode = 'quick';
        applyModeUI();
      }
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
  $('cf-finish-round')?.addEventListener('click', openSummaryModal);

  $('cf-sum-close')?.addEventListener('click', () => { elSummaryModal.hidden = true; });
  $('cf-sum-continue')?.addEventListener('click', () => { elSummaryModal.hidden = true; });
  $('cf-sum-next-team')?.addEventListener('click', advanceNextTeam);

  $('cf-reshuffle-btn')?.addEventListener('click', () => {
    state.usedWords.clear();
    persist();
    updateMeta();
    if (state.mode === 'wheel') loadWheelSlices();
    else drawWords();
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

  function saveCustomFromTextarea() {
    const lines = (elCustomTextarea.value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    state.customWords = [...new Set(lines)].slice(0, 120);
    state.useCustomOnly = state.customWords.length > 0;
    persist();
    updateMeta();
    if (state.mode === 'wheel') loadWheelSlices();
    else drawWords();
    return state.customWords;
  }

  $('cf-custom-save')?.addEventListener('click', () => {
    saveCustomFromTextarea();
    elCustomDrawer.hidden = true;
  });

  $('cf-share-deck')?.addEventListener('click', async () => {
    const list = elCustomTextarea.value.trim() ? saveCustomFromTextarea() : state.customWords;
    if (!list.length) {
      elCustomTextarea.focus();
      return;
    }
    const token = encodeDeck(list);
    const shareUrl = `${window.location.origin}${window.location.pathname}?deck=${token}`;
    try {
      window.history.replaceState(null, '', `?deck=${token}`);
      await navigator.clipboard.writeText(shareUrl);
      const btn = $('cf-share-deck');
      const old = btn.textContent;
      btn.textContent = `✓ ${UI.shareCopied || 'Share Link Copied!'}`;
      setTimeout(() => { btn.textContent = old; }, 2200);
    } catch (_) {
      window.prompt('Copy your custom charades deck link:', shareUrl);
    }
  });

  function clearCustomDeck() {
    state.customWords = [];
    state.useCustomOnly = false;
    state.sharedLoaded = false;
    if (elCustomTextarea) elCustomTextarea.value = '';
    if (elSharedBanner) elSharedBanner.hidden = true;
    try {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      window.history.replaceState(null, '', cleanUrl);
    } catch (_) {}
    persist();
    updateMeta();
    if (state.mode === 'wheel') loadWheelSlices();
    else drawWords();
  }
  $('cf-custom-clear')?.addEventListener('click', clearCustomDeck);
  $('cf-shared-exit')?.addEventListener('click', clearCustomDeck);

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

  $('cf-next-team')?.addEventListener('click', advanceNextTeam);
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
    state.roundHistory = [];
    resetTimer();
    persist();
    renderTeams();
    renderHistory();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (state.mode === 'wheel') spinWheel();
      else drawWords();
    } else if (e.key === 'Escape') {
      if (elFsOverlay && !elFsOverlay.hidden) elFsOverlay.hidden = true;
      if (elSummaryModal && !elSummaryModal.hidden) elSummaryModal.hidden = true;
    }
  });

  // Initial render
  if (elSoundBtn) elSoundBtn.textContent = state.soundOn ? `🔊 ${UI.soundOn || 'Sound On'}` : `🔇 ${UI.soundOff || 'Muted'}`;
  if (state.sharedLoaded && elSharedBanner) elSharedBanner.hidden = false;
  renderCategories();
  renderTeams();
  renderHistory();
  renderTimer();
  updateMeta();
  drawWords(1);
  applyModeUI();
})();
