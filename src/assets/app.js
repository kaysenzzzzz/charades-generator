/* CharadesFlow. No framework and no network calls: the game runs and is saved in this browser. */
(() => {
  const $ = id => document.getElementById(id);
  const read = key => { try { return JSON.parse(localStorage.getItem(key)) ?? {}; } catch { return {}; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: play on without saving */ } };
  const html = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);

  /* ---------- Every page: theme, menu, printing ---------- */
  const root = document.documentElement, themeBtn = $('cf-theme');
  const paintTheme = () => themeBtn?.setAttribute('aria-pressed', root.dataset.theme === 'dark');
  themeBtn?.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('charadesflow_theme_v1', root.dataset.theme); } catch { /* not saved */ }
    paintTheme();
  });
  paintTheme();
  $('cf-menu')?.addEventListener('click', e => e.currentTarget.setAttribute('aria-expanded', $('cf-nav').classList.toggle('open')));

  /** Cards print from their own sheet. It stays until the next tap, because iPhones finish printing after print() returns. */
  window.cfPrint = cards => {
    document.querySelector('.print-sheet')?.remove();
    const sheet = document.createElement('div');
    sheet.className = 'print-sheet';
    sheet.innerHTML = cards.map(c => `<div class="print-card"><b>${html(c.text)}</b><small>${html(c.note)}</small></div>`).join('');
    document.body.append(sheet);
    root.classList.add('printing');
    window.print();
    setTimeout(() => addEventListener('pointerdown', () => { root.classList.remove('printing'); sheet.remove(); }, { once: true }), 300);
  };

  const cfg = $('charades-config');
  if (!cfg) return;

  /* ---------- State ---------- */
  const C = JSON.parse(cfg.textContent), UI = C.ui, WORDS = window.__CHARADES_WORDS__ ?? [];
  const TOPICS = Object.fromEntries(C.categories.map(c => [c.id, c])), BASE = Object.keys(TOPICS);
  const BY_TEXT = new Map(WORDS.map(w => [w.text, w]));
  const MAX_OWN = 120, MAX_LEN = 80, SECS = [30, 45, 60, 90, 120];
  const list = v => (Array.isArray(v) ? v : []);
  const clean = v => [...new Set(list(v).map(s => String(s).trim().slice(0, MAX_LEN)).filter(Boolean))];
  const t = (text, data) => text.replace(/\{(\w+)\}/g, (_, k) => data[k]);
  const item = text => BY_TEXT.get(text) ?? { text, cat: 'own', diff: '', hint: '' };

  const plural = (n, unit) => (n === 1 ? unit.replace(/s$/, '') : unit);

  // Shared decks travel in the address (?deck=…). They never touch the player's own saved words.
  // The host refuses addresses over about 8 KB, so a long deck goes after the #, which is never sent to it.
  const deckUrl = code => `${location.origin}${location.pathname}${code.length > 6000 ? '#' : '?'}deck=${code}`;
  const inLink = () => new URLSearchParams(location.search).get('deck') ?? (location.hash.startsWith('#deck=') ? location.hash.slice(6) : null);
  const encodeDeck = words => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(words)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function decodeDeck(token) {
    try { return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))).slice(0, MAX_OWN); } catch { return []; }
  }
  const token = inLink(), shared = decodeDeck(token ?? '');

  // Kept for the whole site, per language: words already played, own words, teams, the round in progress.
  // A shared deck is a game of its own, so its words, scores and rounds are kept apart, deck by deck.
  const KEY = `charadesflow_state_v2_${C.lang}`, DECK = shared.length ? `_${[...token].reduce((h, c) => (h * 33 + c.charCodeAt(0)) >>> 0, 5381).toString(36)}` : '', SHARED = `${KEY}_shared${DECK}`;
  // A round stays on the page it was started on, so its words never turn up on another. parked: a paused round from another page.
  let used, own, teams, turn, round, loud, secs, play, parked;
  function load() {
    const mine = read(KEY), theirs = shared.length ? read(SHARED) : null, s = !theirs ? mine : theirs.deck === token ? theirs : {};
    used = new Set(list(s.usedWords)); own = clean(mine.customWords).slice(0, MAX_OWN);
    teams = list(s.teams).filter(x => x && typeof x.name === 'string' && Number.isFinite(x.score)).slice(0, 4).map(({ name, score }) => ({ name, score }));
    if (teams.length < 2) teams = UI.teamNames.slice(0, 2).map(name => ({ name, score: 0 }));
    turn = teams[s.turn] ? s.turn : 0; round = s.round > 0 ? s.round : 1;
    loud = mine.soundOn !== false; secs = SECS.includes(mine.secs) ? mine.secs : 60;
    play = s.play && typeof s.play.cur === 'string' && s.play.left >= 0 && Array.isArray(s.play.log) ? s.play : null; parked = null;
    if (play && (play.page ?? location.pathname) !== location.pathname) {
      if (play.over) { turn = (turn + 1) % teams.length; if (!turn) round++; } else parked = play;
      play = null;
    }
  }
  load();

  // Kept per page: mode, topics, level and the card on the table.
  const VIEW = `charadesflow_view_v1_${location.pathname}${shared.length ? `?deck${DECK}` : ''}`, seen = read(VIEW);
  const known = id => id in TOPICS || (id === 'own' && own.length) || (id === 'shared' && shared.length);
  const V = {
    mode: ['quick', 'wheel', 'team'].includes(seen.mode) ? seen.mode : C.defaultMode,
    topics: new Set(shared.length ? ['shared'] : list(seen.topics).filter(known)),
    level: ['all', 'easy', 'medium', 'hard'].includes(seen.level) ? seen.level : C.defaultDifficulty,
    many: [1, 3, 5, 10].includes(seen.many) ? seen.many : 1,
    kind: seen.kind === 'topics' ? 'topics' : 'words',
    cur: list(seen.cur).filter(x => typeof x === 'string'),
  };
  if (!V.topics.size) V.topics = new Set(C.defaultCategories);
  let past = [];   // earlier cards with the filters they were drawn under, for Back
  const snap = () => ({ cur: V.cur, topics: new Set(V.topics), level: V.level, many: V.many });

  function save() {
    if (play && T.on) play.left = T.left;
    const game = { usedWords: [...used], teams, turn, round, play: play ?? parked };
    write(KEY, { ...read(KEY), customWords: own, soundOn: loud, secs, ...(shared.length ? {} : game) });
    if (shared.length) write(SHARED, { deck: token, ...game });
    write(VIEW, { ...V, topics: [...V.topics] });
  }

  /* ---------- Drawing words ---------- */
  function pool({ topics, level } = V) {
    const mine = [...(topics.has('shared') ? shared : []), ...(topics.has('own') ? own : [])].map(item);
    const base = WORDS.filter(w => topics.has(w.cat) && (level === 'all' || w.diff === level));
    return [...new Map([...mine, ...base].map(w => [w.text, w])).values()];
  }
  /** Unplayed words that aren't on the table. In a team round the table holds every word of the round. */
  function fresh(from = pool()) {
    const busy = new Set(V.mode === 'team' ? [play?.cur, ...(play?.log ?? []).map(l => l[0])] : V.mode === 'wheel' ? slices.map(w => w.text) : V.cur);
    return from.filter(w => !used.has(w.text) && !busy.has(w.text));
  }
  const some = (n, from) => { const out = []; while (out.length < n && from.length) out.push(from.splice(Math.floor(Math.random() * from.length), 1)[0]); return out; };
  /** Up to n fresh words. When a deck runs out it is shuffled back in, except that no word comes twice in one team round. */
  function take(n, from = pool()) {
    let left = fresh(from);
    if (!left.length && from.length) {
      from.forEach(w => used.delete(w.text));
      left = fresh(from);
      if (!left.length && V.mode !== 'team') left = [...from];
      if (left.length && from.length > 1) toast(t(UI.reshuffled, { n: from.length }));
    }
    return some(n, left);
  }
  /** Deal the next card. was: the card and filters to return to with Back. */
  function draw(dir = -1, from, was = snap()) {
    V.cur.forEach(w => used.add(w));
    const next = take(V.many).map(w => w.text);
    deal(dir, from);
    if (was.cur.length) past.push(was);
    V.cur = next;
    if (!T.on && !T.left) T.left = secs;
    flick(); paint(); save();
  }
  function back() {
    if (!past.length) return;
    deal(1);
    Object.assign(V, past.pop()); V.cur.forEach(w => used.delete(w));
    flick(); paint(); save();
  }

  /* ---------- Timer: runs to a clock time, so a locked phone can't slow it down ---------- */
  const T = { on: false, left: V.mode === 'team' && play ? play.left : secs, end: 0, id: 0, sec: 0 };
  let lamp = null;   // keeps the screen awake while a round is running
  const wake = async () => { try { lamp = await navigator.wakeLock?.request('screen'); if (!T.on) lamp?.release(); } catch { /* not supported */ } };
  function run() {
    if (T.on) return;
    if (!T.left) T.left = secs;
    T.end = Date.now() + T.left * 1000; T.on = true; T.sec = Math.ceil(T.left); T.id = setInterval(tick, 200);
    tone(660, 0, 90); wake(); paintTime();
  }
  function halt() {
    if (T.on) T.left = Math.max(0, (T.end - Date.now()) / 1000);
    T.on = false; clearInterval(T.id); lamp?.release(); lamp = null;
  }
  function tick() {
    if (!T.on) return;
    T.left = Math.max(0, (T.end - Date.now()) / 1000);
    const s = Math.ceil(T.left);
    if (s !== T.sec) { T.sec = s; if (s && s <= 5) { tone(880, 0, 60); beat($('cf-full-time'), 1.18); beat($('cf-time'), 1.12); } }
    if (!s) {
      halt(); T.left = 0; buzz(); $('cf-say').textContent = UI.timesUp;
      if (V.mode === 'team' && play) return over();
    }
    paintTime();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else if (T.on) { tick(); wake(); } });
  addEventListener('pagehide', save);
  /** The clock button. A paused team round covers its word, so a pause is never a free look. */
  const toggle = () => { T.on ? halt() : run(); if (V.mode === 'team') { if (play) play.left = T.left; paint(); } else paintTime(); save(); };
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  function paintTime() {
    const s = Math.ceil(T.left), late = s <= 10 && (T.on || !s);
    $('cf-time').textContent = $('cf-full-time').textContent = clock(s);
    $('cf-time-label').textContent = T.on ? UI.pauseTimer : s ? (s < secs ? UI.resume : UI.startTimer) : UI.timesUp;
    $('cf-full-clock').setAttribute('aria-label', T.on ? UI.pauseTimer : UI.startTimer);
    for (const el of [$('cf-timer'), $('cf-full-clock')]) { el.classList.toggle('on', T.on); el.classList.toggle('late', late); }
    for (const el of [$('cf-bar'), $('cf-full-bar')]) el.style.transform = `scaleX(${Math.min(1, T.left / secs)})`;
    $('cf-timer-reset').disabled = s === secs && !T.on;
  }

  /* ---------- Team rounds ---------- */
  function startRound() {
    if (play?.over) return openSum();
    if (!play || !pool().some(w => w.text === play.cur)) {   // a new round, or a paused one whose word isn't in the deck now chosen
      const first = take(1)[0];
      if (!first) return toast(UI.noMatch);
      if (play) play.cur = first.text; else { parked = null; play = { page: location.pathname, cur: first.text, left: secs, log: [], over: false }; T.left = secs; }
    }
    openFull(); run(); paint(); save();
  }
  function answer(ok, from) {
    if (V.mode !== 'team') return draw(ok ? 1 : -1, from);
    if (!play || play.over || !T.on) return;
    const next = take(1)[0]?.text ?? '';
    deal(ok ? 1 : -1, from);
    play.log.push([play.cur, ok]); play.log.forEach(l => used.add(l[0])); play.cur = next;
    if (ok) { teams[turn].score++; hit(play.log.filter(x => x[1]).length); } else flick(true);
    if (!next) return over();   // a short deck: every word has had its go
    paint(); save();
  }
  function undo() {
    const last = play?.log.pop();
    if (!last) return;
    deal(last[1] ? -1 : 1);
    if (last[1]) teams[turn].score = Math.max(0, teams[turn].score - 1);
    used.delete(last[0]); play.cur = last[0];
    flick(); paint(); save();
  }
  /** The word still on the card at the buzzer goes on the list as not guessed. One tap counts it. */
  function over() {
    halt(); if (play.cur) { used.add(play.cur); play.log.push([play.cur, false]); }
    play.left = T.left; play.over = true;
    if (full.open) full.close();
    paint(); save(); openSum(); tune([523, 659, 784], .5);
  }
  function nextTurn() {
    turn = (turn + 1) % teams.length; if (!turn) round++;
    play = null; T.left = secs; sum.close(); paint(); save();
  }
  /** A note with Undo that puts the whole game back. */
  function cleared(old, text = UI.cleared) { toast(text, () => { ({ teams, turn, round, play, parked } = old); T.left = play ? play.left : secs; paint(); save(); }); }
  const game = () => ({ teams: teams.map(x => ({ ...x })), turn, round, play, parked });
  function newGame() {
    const old = game();
    halt(); teams.forEach(x => { x.score = 0; }); turn = 0; round = 1; play = parked = null; T.left = secs;
    if (sum.open) sum.close();
    paint(); save(); cleared(old);
  }

  /* ---------- Wheel ---------- */
  const wheel = $('cf-canvas');
  let slices = [], angle = 0, spin = null, won = null, hidden = false;
  function refill() {
    spin = null; won = null; slices = [];   // a wheel still turning stops: its slices no longer match the filters
    slices = kind() === 'topics' ? some(12, topicsIn()).map(id => ({ text: TOPICS[id].name, cat: id })) : take(12);
    drawWheel(); paint();
  }
  /** Topics that have words under the filters now chosen. With fewer than two there is nothing to spin for, so the wheel shows words. */
  const topicsIn = () => [...new Set(pool().map(w => w.cat))].filter(id => id in TOPICS);
  const kind = () => (V.kind === 'topics' && topicsIn().length > 1 ? 'topics' : 'words');
  const COLORS = ['#cf1f3c', '#1d5be0', '#0e7c42', '#d41c74', '#b84300', '#5b3fd6', '#00757d', '#a3169b', '#2f4a9e', '#8f1d4f', '#046c9c', '#6b21a8'];
  function drawWheel() {
    const x = wheel.getContext('2d'), size = wheel.width, r = size / 2, arc = Math.PI * 2 / (slices.length || 1);
    x.clearRect(0, 0, size, size); x.save(); x.translate(r, r);
    slices.forEach((w, i) => {
      x.beginPath(); if (slices.length > 1) x.moveTo(0, 0); x.arc(0, 0, r - 4, i * arc, (i + 1) * arc); x.closePath();
      x.fillStyle = COLORS[i % COLORS.length]; x.fill(); x.lineWidth = 4; x.strokeStyle = '#fff'; x.stroke();
      x.save(); x.rotate(slices.length > 1 ? (i + .5) * arc : 0); x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
      const room = r - 4 - 26 - 100, edge = r - 4 - 26, gap = /[\u4e00-\u9fff]/.test(w.text) ? '' : ' ', words = w.text.split(gap);   // Chinese can break anywhere
      const fits = (lines, max, min) => {   // largest type that fits, or 0
        for (let px = max; px >= min; px--) { x.font = `800 ${px}px Party, "PingFang SC", system-ui, sans-serif`; if (lines.every(l => x.measureText(l).width <= room)) return px; }
        return 0;
      };
      if (fits([w.text], 34, words.length > 1 ? 27 : 18)) x.fillText(w.text, edge, 1);
      else {   // long ones go on two lines
        let cut = 1; words.forEach((_, k) => { if (k && Math.abs(words.slice(0, k).join(gap).length - w.text.length / 2) < Math.abs(words.slice(0, cut).join(gap).length - w.text.length / 2)) cut = k; });
        const lines = words.length > 1 ? [words.slice(0, cut).join(gap), words.slice(cut).join(gap)] : [w.text], px = fits(lines, 28, 18) || 18;
        lines.forEach((l, k) => { while (l.length > 2 && x.measureText(l).width > room) l = `${l.replace(/…$/, '').slice(0, -1)}…`; x.fillText(l, edge, 1 + (k - (lines.length - 1) / 2) * px * 1.05); });
      }
      x.restore();
    });
    x.restore();
  }
  function spinWheel() {
    if (spin) { spin.t0 = -Infinity; return; }   // a second tap jumps to the result
    const i = won && kind() === 'words' ? slices.findIndex(w => w.text === won.text) : -1;
    if (i >= 0) { slices.splice(i, 1, ...some(1, fresh())); drawWheel(); }   // a played word gives its slice to a fresh one, if any are left
    if (!slices.length) refill();
    if (!slices.length) return toast(UI.noMatch);
    if (!T.on && !T.left) T.left = secs;
    won = null; paint();
    show($('cf-pin'));
    spin = { t0: still() ? -Infinity : performance.now(), from: angle, by: (5 + Math.random() * 3) * Math.PI * 2, at: -1 };
    requestAnimationFrame(turnWheel);
  }
  function turnWheel(now) {
    if (!spin) return;
    const p = Math.min(1, (now - spin.t0) / 3000), arc = Math.PI * 2 / slices.length;
    angle = (spin.from + spin.by * (1 - (1 - p) ** 4)) % (Math.PI * 2);
    wheel.style.transform = `rotate(${angle}rad)`;
    const at = Math.floor((((-Math.PI / 2 - angle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / arc) % slices.length;
    if (at !== spin.at) { if (spin.at >= 0 && p < 1) { tone(620, 0, 30, .07); beat($('cf-pin'), 1.25, { duration: 90 }); } spin.at = at; }
    if (p < 1) return requestAnimationFrame(turnWheel);
    spin = null; land(slices[at]);
  }
  function land(w) {
    hidden = kind() === 'topics';
    if (hidden) won = take(1, pool().filter(x => x.cat === w.cat))[0]; else { won = w; used.add(w.text); }
    tune([587, 784, 1047], 0); paint(); save();
    if (!still()) $('cf-win').animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.3)' });
  }

  /* ---------- Painting ---------- */
  const full = $('cf-full'), sum = $('cf-sum'), card = $('cf-card'), fullCard = $('cf-full-card');
  const label = w => (w.cat in TOPICS ? `${TOPICS[w.cat].icon} ${TOPICS[w.cat].name}` : V.topics.has('shared') && shared.includes(w.text) ? UI.sharedDeck : UI.myWords) + (w.diff ? ` · ${UI[w.diff]}` : '');
  /** The largest type that fits, so short words shout and long ones still fit the card. */
  function fit(el, max, min) {
    let px = max; el.style.fontSize = `${px}px`; el.style.overflowWrap = 'normal';
    const box = el.parentNode;   // it has 4px of padding on each side
    while (px > min && (el.scrollWidth > box.clientWidth - 9 || el.offsetHeight > box.clientHeight)) el.style.fontSize = `${px = Math.max(min, px * .93)}px`;
    el.style.overflowWrap = '';
  }
  function paintCard() {
    const team = V.mode === 'team', words = V.cur.map(item), one = words[0], many = !team && words.length > 1;
    card.dataset.c = team ? 'team' : one?.cat ?? 'none';
    $('cf-tag').textContent = team ? t(UI.round, { n: round }) : many ? `${words.length} ${UI.wordsUnit}` : one ? label(one) : '';
    $('cf-word').hidden = many; $('cf-many').hidden = !many;
    $('cf-word').textContent = team ? teams[turn].name : one?.text ?? UI.noMatch;
    if (many) $('cf-many').innerHTML = words.map(w => `<li><b>${html(w.text)}</b><small>${html(label(w))}</small></li>`).join('');
    const hint = $('cf-hint');
    hint.disabled = team; hint.hidden = !team && (many || !one?.hint);
    hint.textContent = team ? (play && !play.over ? `${UI.paused} · ${clock(Math.ceil(play.left))}` : UI.handOver) : hint.dataset.open === one?.text ? one?.hint : UI.hintLabel;
    $('cf-full-btn').hidden = team || many || !one;
    if (!many && !$('cf-deck').hidden) fit($('cf-word'), innerWidth < 760 ? 54 : 76, 22);
    const shown = team ? item(play?.cur ?? '') : one;
    if (shown) { const hold = team && !T.on; fullCard.dataset.c = hold ? 'team' : shown.cat; $('cf-full-tag').textContent = hold ? '' : label(shown); $('cf-full-word').textContent = hold ? UI.paused : shown.text; $('cf-got').textContent = hold ? UI.resume : UI.gotIt; $('cf-skip').disabled = hold; if (full.open) fit($('cf-full-word'), Math.min(120, innerWidth * .17), 26); }
  }
  function paint() {
    const team = V.mode === 'team', all = pool();
    $('cf-game').dataset.mode = V.mode;
    document.querySelectorAll('[data-mode-btn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modeBtn === V.mode));
    $('cf-deck').hidden = V.mode === 'wheel'; $('cf-wheel').hidden = V.mode !== 'wheel';
    paintCard();
    $('cf-back').disabled = !past.length;
    // wheel
    const win = $('cf-win'); win.hidden = !won && !!slices.length;
    if (!won) { win.dataset.c = 'none'; $('cf-win-tag').textContent = $('cf-win-hint').textContent = ''; $('cf-win-word').textContent = UI.noMatch; $('cf-win-show').hidden = true; }
    if (won) { win.dataset.c = won.cat; $('cf-win-tag').textContent = hidden ? '' : label(won); $('cf-win-word').textContent = hidden ? `${TOPICS[won.cat].icon} ${TOPICS[won.cat].name}` : won.text; $('cf-win-hint').textContent = hidden ? UI.topicNote : won.hint ?? ''; $('cf-win-show').hidden = !hidden; }
    document.querySelectorAll('[data-kind]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.kind === kind()); b.disabled = b.dataset.kind === 'topics' && topicsIn().length < 2; });
    // teams
    $('cf-start').textContent = play && !play.over ? UI.resume : play ? UI.finishRound : UI.startRound;
    $('cf-end').hidden = !play || play.over;
    document.querySelectorAll('[data-teams]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.teams === teams.length));
    paintTeams();
    // full card
    full.dataset.mode = V.mode;
    $('cf-full-hits').textContent = team && play ? play.log.filter(x => x[1]).length : '';
    $('cf-undo').disabled = team ? !T.on || !play?.log.length : !past.length;
    // deck
    const every = BASE.every(id => V.topics.has(id));
    document.querySelectorAll('[data-topic]').forEach(b => {
      const id = b.dataset.topic, n = { own: own.length, shared: shared.length }[id];
      if (n !== undefined) { b.hidden = !n; b.textContent = `${id === 'own' ? UI.myWords : UI.sharedDeck} (${n})`; }
      b.setAttribute('aria-pressed', id === 'all' ? every : V.topics.has(id) && !(every && id in TOPICS));
    });
    document.querySelectorAll('[data-level]').forEach(b => {
      const id = b.dataset.level; b.setAttribute('aria-pressed', id === V.level);
      b.disabled = id !== 'all' && id !== V.level && all.every(w => w.cat in TOPICS) && !WORDS.some(w => V.topics.has(w.cat) && w.diff === id);   // no such words in these topics
    });
    document.querySelectorAll('[data-many]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.many === V.many));
    $('cf-left').textContent = `${all.filter(w => !used.has(w.text)).length} / ${all.length}`;
    $('cf-print-n').lastElementChild.textContent = `${UI.all} (${all.length})`;
    $('cf-secs').value = secs;
    $('cf-sound').setAttribute('aria-pressed', loud); $('cf-sound-label').textContent = loud ? UI.soundOn : UI.soundOff;
    paintTime();
  }
  function paintTeams() {
    const box = $('cf-teams');
    if (box.children.length !== teams.length) box.innerHTML = teams.map((_, i) => `<li><button type="button" data-turn="${i}" aria-label="${html(UI.teamTurn)}"></button><input data-name="${i}" maxlength="24" aria-label="${html(UI.teamName)}" autocomplete="off"><button type="button" class="step" data-add="-1" data-i="${i}" aria-label="−1">−</button><b></b><button type="button" class="step" data-add="1" data-i="${i}" aria-label="+1">+</button></li>`).join('');
    [...box.children].forEach((li, i) => {
      li.classList.toggle('now', i === turn); li.firstElementChild.setAttribute('aria-pressed', i === turn); li.firstElementChild.disabled = !!play && i !== turn;
      const name = li.querySelector('input'); if (name !== document.activeElement) name.value = teams[i].name;
      li.querySelector('b').textContent = teams[i].score;
    });
  }
  const ranking = () => teams.map((x, i) => ({ ...x, i })).sort((a, b) => b.score - a.score);
  let final = false;
  function paintSum() {
    const order = ranking(), top = order[0].score, tied = order[1].score === top, hits = play ? play.log.filter(x => x[1]).length : 0;
    $('cf-sum-title').textContent = !final ? (play?.left ? UI.roundOver : UI.timesUp) : tied ? UI.tie : t(UI.wins, { team: order[0].name });
    $('cf-sum-hits').hidden = $('cf-sum-fix').hidden = $('cf-sum-words').hidden = final;
    $('cf-sum-hits').innerHTML = `<b>${hits}</b> ${html(plural(hits, UI.roundHits))} · ${html(teams[turn].name)}`;
    $('cf-sum-words').innerHTML = final || !play ? '' : play.log.map(([w, ok], i) => `<li><button type="button" data-log="${i}" aria-pressed="${ok}">${html(w)}</button></li>`).reverse().join('')   /* the word at the buzzer comes first: it's the one people argue about */;
    $('cf-sum-teams').innerHTML = order.map(x => `<li${x.score === top && top ? ' class="top"' : ''}><span>${html(x.name)}</span><b>${x.score}</b></li>`).join('');
    $('cf-sum-next').textContent = final ? UI.newGame : t(UI.nextUp, { team: teams[(turn + 1) % teams.length].name });
    $('cf-sum-finish').hidden = final;
  }
  function openSum() { final = false; paintSum(); if (!sum.open) sum.showModal(); beat($('cf-sum-hits').firstElementChild, 1.35, { duration: 420 }); }
  function openFull() { if (!full.open) full.showModal(); mainKey(); paintCard(); }
  const mainKey = () => $(V.mode === 'team' ? 'cf-got' : 'cf-full-next').focus();

  let toastId = 0;
  function toast(text, undoIt) {
    const box = $('cf-toast'); clearTimeout(toastId);
    box.innerHTML = `<span>${html(text)}</span>${undoIt ? `<button type="button">${html(UI.undo)}</button>` : ''}`;
    if (undoIt) box.querySelector('button').onclick = () => { box.hidden = true; undoIt(); };
    (sum.open ? sum : full.open ? full : $('cf-game')).append(box);   // a dialog covers the page, so the note goes inside it
    box.hidden = false; toastId = setTimeout(() => { box.hidden = true; }, undoIt ? 7000 : 2800);
  }

  /* ---------- Feel: the page always shows the final state, motion only plays on top, taps are never held up ---------- */
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const beat = (el, size, o) => { if (el && !still()) el.animate([{ transform: 'scale(1)' }, { transform: `scale(${size})` }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out', ...o }); };
  /** The old card flies off, the next one rises from the deck. */
  function deal(dir, from = 0) {
    if (still()) return;
    const el = full.open ? fullCard : card, ghost = el.cloneNode(true);
    ghost.removeAttribute('id'); ghost.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    ghost.classList.add('ghost'); ghost.inert = true; ghost.setAttribute('aria-hidden', 'true'); ghost.style.transform = '';
    el.parentNode.append(ghost);
    ghost.animate([{ transform: `translateX(${from}px) rotate(${from * .03}deg)`, opacity: 1 }, { transform: `translateX(${dir * 115}%) rotate(${dir * 12}deg)`, opacity: .6 }], { duration: 270, easing: 'cubic-bezier(.35,.1,.7,1)' }).onfinish = () => ghost.remove();
    el.animate([{ transform: 'scale(.93) translateY(12px)' }, { transform: 'none' }], { duration: 210, easing: 'cubic-bezier(.2,.9,.3,1.25)' });
  }
  let audio;
  function tone(hz, wait = 0, ms = 120, vol = .11, type = 'triangle') {
    if (!loud) return;
    try {
      audio ??= new (window.AudioContext ?? window.webkitAudioContext)(); audio.resume();
      const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + wait;
      o.type = type; o.frequency.value = hz;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.0008, at + ms / 1000);
      o.connect(g).connect(audio.destination); o.start(at); o.stop(at + ms / 1000 + .03);
    } catch { /* no sound, the game goes on */ }
  }
  const tune = (notes, wait) => notes.forEach((hz, i) => tone(hz, wait + i * .09, 180));
  const shiver = ms => { if (loud && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };
  const flick = low => { tone(low ? 196 : 392, 0, 70, .07); shiver(8); };
  const hit = n => { const hz = [523, 587, 659, 698, 784, 880, 988, 1047][Math.min(n, 8) - 1]; tone(hz, 0, 110); tone(hz * 1.5, .08, 160); shiver(14); beat($('cf-full-hits'), 1.7); };
  const buzz = () => { tone(208, 0, 420, .2, 'sawtooth'); tone(156, .3, 620, .2, 'sawtooth'); shiver([160, 80, 260]); };
  function confetti(box) {
    if (still()) return;
    for (let i = 0; i < 46; i++) {
      const e = document.createElement('i'); e.className = 'bit'; e.style.background = COLORS[i % COLORS.length]; box.append(e);
      const x = (Math.random() - .5) * 460, y = 260 + Math.random() * 320;
      e.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${x * .7}px,${-60 - Math.random() * 120}px) rotate(200deg)`, opacity: 1, offset: .3, easing: 'ease-in' }, { transform: `translate(${x}px,${y}px) rotate(${400 + Math.random() * 500}deg)`, opacity: 0 }], { duration: 1300 + Math.random() * 700, easing: 'ease-out' }).onfinish = () => e.remove();
    }
  }
  /** Fingers can throw the card: right means guessed, left means skip. */
  function swipe(area, el, go) {
    let x0 = null, y0 = 0, dx = 0;
    const move = v => { el.style.transform = v ? `translateX(${v}px) rotate(${v * .03}deg)` : ''; };
    area.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && !e.target.closest('button')) { x0 = e.clientX; y0 = e.clientY; dx = 0; } });
    area.addEventListener('pointermove', e => { if (x0 === null) return; dx = e.clientX - x0; if (Math.abs(dx) < Math.abs(e.clientY - y0)) dx = 0; move(dx); });
    area.addEventListener('pointerup', () => { if (x0 === null) return; x0 = null; move(0); if (Math.abs(dx) > 60) go(dx > 0, dx); });
    area.addEventListener('pointercancel', () => { x0 = null; move(0); });
  }

  /* ---------- Sharing ---------- */
  const said = (el, text) => { const btn = el.lastElementChild ?? el, old = btn.dataset.old ??= btn.textContent; btn.textContent = text; clearTimeout(btn.said); btn.said = setTimeout(() => { btn.textContent = old; }, 1900); };
  async function copy(text, btn, done) {
    try { await navigator.clipboard.writeText(text); said(btn, done); } catch { window.prompt(UI.copyWords, text); }
  }
  const winners = () => { const all = ranking(); return { names: all.filter(x => x.score === all[0].score).map(x => x.name), score: all[0].score }; };
  const points = n => `${n} ${plural(n, UI.cardPts)}`;
  const boast = () => { const w = winners(); return `${w.names.join(' + ')}: ${points(w.score)}. ${UI.challengePlayText} ${shared.length ? deckUrl(token) : `${location.origin}${location.pathname}`}`; };
  async function scoreCard() {
    const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 }), x = c.getContext('2d');
    await document.fonts?.load('800 60px Party').catch(() => {});
    const type = (px, color, align = 'left') => { x.font = `800 ${px}px Party, "PingFang SC", system-ui, sans-serif`; x.fillStyle = color; x.textAlign = align; };
    const box = (bx, by, w, h, r, color) => { x.fillStyle = color; x.beginPath(); x.roundRect(bx, by, w, h, r); x.fill(); };
    const order = ranking(), { names, score: top } = winners(), words = (play?.log ?? []).filter(l => l[1]).map(l => l[0]).slice(0, 6);
    x.fillStyle = '#ffd43b'; x.fillRect(0, 0, 1080, 1350);
    type(40, '#1b1730'); x.fillText('CharadesFlow', 90, 120);
    x.save(); x.translate(540, 440); x.rotate(-.035); box(-450, -240, 900, 480, 44, '#1b1730'); x.rotate(.055); box(-450, -240, 900, 480, 44, '#d41c74');
    type(40, '#fff', 'center'); x.fillText(names.length > 1 ? UI.tie : UI.winner, 0, -130, 800);
    type(104, '#fff', 'center'); x.fillText(names.join(' + '), 0, 10, 800);
    type(90, '#ffd43b', 'center'); x.fillText(points(top), 0, 150, 800); x.restore();
    order.forEach((o, i) => { type(44, '#1b1730'); x.fillText(o.name, 90, 790 + i * 66, 700); type(44, '#1b1730', 'right'); x.fillText(o.score, 990, 790 + i * 66); });
    if (words.length) {   // some of the last round's words, under the name of the team that got them
      type(34, '#1b1730'); const line = () => `${teams[turn].name}: ${words.join(' · ')}`;
      while (words.length > 1 && x.measureText(line()).width > 900) words.pop();
      x.fillText(line(), 90, 820 + order.length * 66 + 40, 900);
    }
    box(90, 1190, 900, 100, 50, '#1b1730'); type(38, '#fff', 'center'); x.fillText(UI.cardCta, 540, 1253, 820);
    return new Promise(ok => c.toBlob(ok, 'image/png'));
  }
  async function shareCard(btn) {
    try {
      const file = new File([await scoreCard()], 'charadesflow-result.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ title: 'CharadesFlow', text: boast(), files: [file] });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); said(btn, UI.cardReady);
    } catch (e) { if (e.name !== 'AbortError') toast(UI.failed); }
  }

  /* ---------- Controls ---------- */
  const show = el => { if (el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: still() ? 'instant' : 'smooth' }); };
  const on = (id, fn) => $(id).addEventListener('click', fn);
  const each = (attr, fn) => document.querySelectorAll(`[data-${attr}]`).forEach(b => b.addEventListener('click', () => fn(b.getAttribute(`data-${attr}`))));
  /** After a change of deck: keep the card if it still belongs, otherwise deal a new one. */
  function redeck(was) {
    if (!pool().length) V.level = 'all';   // the topics now chosen have no words of that level
    const inside = new Set(pool().map(w => w.text));
    if (V.mode === 'wheel') refill(); else { spin = null; slices = []; won = null; }   // the wheel is filled afresh when it is next opened
    if (V.cur.length !== Math.min(V.many, inside.size) || !V.cur.every(w => inside.has(w))) { if (V.mode === 'quick') return draw(-1, 0, was); V.cur = []; }
    paint(); save();
  }
  function setMode(mode) {
    if (mode !== V.mode) { halt(); spin = null; if (V.mode === 'team' && play) play.left = T.left; V.mode = mode; T.left = mode === 'team' && play ? play.left : secs; }
    if (mode === 'wheel' && !slices.length) refill();
    if (mode === 'quick' && !V.cur.length) V.cur = take(V.many).map(w => w.text);
    paint(); save();
    if (mode === 'team' && play?.over) openSum();
  }
  each('mode-btn', setMode);
  each('topic', id => {
    const every = BASE.every(b => V.topics.has(b)), was = snap();
    if (id === 'all') V.topics = new Set(BASE);
    else if (every && BASE.length > 1) V.topics = new Set([id]);   // from "All", one tap picks just that topic
    else if (!V.topics.delete(id)) V.topics.add(id);
    if (!V.topics.size) V.topics = new Set(BASE);
    redeck(was);
  });
  each('level', level => { const was = snap(); V.level = level; redeck(was); });
  each('many', n => { const was = snap(); V.many = +n; redeck(was); show($('cf-game')); });
  each('kind', id => { V.kind = id; refill(); save(); });
  each('teams', n => {
    const old = game(), lost = turn >= n;   // the team whose turn it is goes, and its round with it
    while (teams.length < n) teams.push({ name: UI.teamNames[teams.length], score: 0 });
    teams.length = +n; if (lost) { turn = 0; play = parked = null; T.left = secs; }
    paint(); save();
    if (old.teams.slice(n).some(x => x.score) || (lost && (old.play || old.parked))) cleared(old, `${UI.teams}: ${n}`);
  });
  on('cf-generate-btn', () => draw()); on('cf-back', back);
  on('cf-hint', e => { const h = e.currentTarget, w = V.cur[0]; h.dataset.open = h.dataset.open === w ? '' : w; paintCard(); });
  on('cf-spin', spinWheel); on('cf-hub', spinWheel); on('cf-refill', refill);
  on('cf-win-show', () => { hidden = false; used.add(won.text); paint(); save(); beat($('cf-win-word'), 1.12); });
  on('cf-start', startRound); on('cf-end', over);
  on('cf-timer', toggle);
  on('cf-timer-reset', () => { halt(); T.left = secs; paintTime(); });
  $('cf-secs').addEventListener('change', e => { secs = +e.target.value; if (!(V.mode === 'team' && play)) { halt(); T.left = secs; } paintTime(); save(); });
  on('cf-reshuffle', () => { const old = new Set(used); pool().forEach(w => used.delete(w.text)); paint(); save(); toast(UI.shuffled, () => { used = old; paint(); save(); }); });
  on('cf-new-game', newGame);
  $('cf-teams').addEventListener('click', e => {
    const step = e.target.closest('[data-add]'), who = e.target.closest('[data-turn]');
    if (step) { const x = teams[+step.dataset.i]; x.score = Math.max(0, x.score + +step.dataset.add); } else if (who && !play) { if (turn !== +who.dataset.turn) parked = null; turn = +who.dataset.turn; } else return;
    paint(); save();
  });
  $('cf-teams').addEventListener('input', e => { teams[+e.target.dataset.name].name = e.target.value.trim() || UI.teamNames[+e.target.dataset.name]; paintCard(); save(); });
  $('cf-teams').addEventListener('focusout', () => paintTeams());

  // full card
  on('cf-full-btn', openFull); on('cf-full-close', () => full.close());
  on('cf-full-clock', toggle);
  on('cf-got', () => (T.on ? answer(true) : toggle())); on('cf-skip', () => answer(false)); on('cf-full-next', () => draw());
  on('cf-undo', () => (V.mode === 'team' ? undo() : back()));
  full.addEventListener('close', () => { if (V.mode === 'team' && play && !play.over) { halt(); play.left = T.left; } paint(); save(); });
  full.addEventListener('click', e => { if (e.detail) mainKey(); });   // after a mouse click, Space is the main button again
  swipe(full, fullCard, answer);
  swipe(card, card, (right, dx) => { if (V.mode === 'quick') draw(right ? 1 : -1, dx); });

  // end of a round
  $('cf-sum-words').addEventListener('click', e => {
    const b = e.target.closest('[data-log]'); if (!b) return;
    const l = play.log[+b.dataset.log]; l[1] = !l[1]; teams[turn].score = Math.max(0, teams[turn].score + (l[1] ? 1 : -1));
    flick(!l[1]); paintSum(); paint(); save(); $('cf-sum-words').querySelector(`[data-log="${b.dataset.log}"]`).focus();
  });
  on('cf-sum-next', () => (final ? newGame() : nextTurn()));
  on('cf-sum-finish', () => { final = true; paintSum(); confetti($('cf-sum-title')); tune([523, 659, 784, 1047], 0); });
  on('cf-sum-share', e => shareCard(e.currentTarget)); on('cf-sum-copy', e => copy(boast(), e.currentTarget, UI.copied));

  // tools
  on('cf-sound', () => { loud = !loud; paint(); save(); if (loud) flick(); });
  on('cf-copy', e => copy(V.cur.join('\n'), e.currentTarget, UI.copied));
  on('cf-print', () => {
    const n = $('cf-print-n').value, all = pool().sort(() => Math.random() - .5);
    if (!all.length) return toast(UI.noMatch);
    window.cfPrint(all.slice(0, n === 'all' ? all.length : +n).map(w => ({ text: w.text, note: label(w).replace(/^\S+ /, m => (w.cat in TOPICS ? '' : m)) })));
  });
  const text = $('cf-custom-text'), drawer = $('cf-custom');
  on('cf-custom-btn', e => { drawer.hidden = !drawer.hidden; e.currentTarget.setAttribute('aria-expanded', !drawer.hidden); if (!drawer.hidden) { text.value ||= own.join('\n'); text.focus(); } });
  function keepOwn() {
    const words = clean(text.value.split('\n'));
    if (!words.length) { text.focus(); return false; }
    const before = own.join('\n');
    own = words.slice(0, MAX_OWN); text.value = own.join('\n');
    const real = s => { const deck = new Set(pool(s).map(w => w.text)); return s.cur.every(w => deck.has(w)); };   // Back never returns to a word that was edited out of its deck
    past = past.filter(real); if (!real(V)) V.cur = [];
    if (own.join('\n') !== before && V.topics.has('own')) redeck();
    if (words.length > MAX_OWN) toast(t(UI.tooMany, { n: MAX_OWN }));
    save(); paint(); return true;
  }
  on('cf-custom-save', () => {
    if (!keepOwn()) return;
    const was = snap(); V.topics = new Set(['own']); drawer.hidden = true; $('cf-custom-btn').setAttribute('aria-expanded', false); redeck(was);
    $('cf-game').scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' });
  });
  on('cf-custom-share', e => { if (keepOwn()) copy(deckUrl(encodeDeck(own)), e.currentTarget, UI.shareCopied); });
  on('cf-custom-clear', () => {
    if (!own.length) { text.value = ''; return; }
    const old = own, was = snap(), before = [...past];
    own = []; text.value = ''; V.topics.delete('own'); if (!V.topics.size) V.topics = new Set(C.defaultCategories); redeck(); past = [];
    paint(); toast(UI.clearedWords, () => { own = old; past = before; text.value = own.join('\n'); Object.assign(V, was); V.cur.forEach(w => used.delete(w)); if (V.mode === 'wheel') refill(); paint(); save(); });
  });

  // A clicked button lets go of the focus, so the next Space draws a word instead of undoing the click. (detail is 0 when the click came from the keyboard.)
  $('cf-game').addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); });
  addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (full.open) { if (e.key === 'ArrowRight') answer(true); else if (e.key === 'ArrowLeft') { if (V.mode === 'team') answer(false); else back(); } return; }
    if (e.code !== 'Space' || sum.open || (document.activeElement && document.activeElement !== document.body)) return;   // Space belongs to whatever has focus
    e.preventDefault();
    if (V.mode === 'wheel') spinWheel(); else if (V.mode === 'team') startRound(); else draw();
  });
  // Another tab changed the saved words or scores: pick them up so this tab doesn't write old ones back.
  addEventListener('storage', e => { if ([KEY, SHARED].includes(e.key) && !T.on && !sum.open) { load(); paint(); } });
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width || full.open) { width = innerWidth; paintCard(); } });
  function route() {   // #wheel, #team or #animals in the address
    const h = location.hash.slice(1);
    if (h && full.open) full.close(); if (h && sum.open) sum.close();
    if (h in TOPICS) { const was = snap(); V.topics = new Set([h]); V.level = 'all'; setMode('quick'); redeck(was); } else if (['quick', 'wheel', 'team'].includes(h)) setMode(h); else return;
    scrollTo({ top: 0, behavior: 'instant' });
  }
  // A shared deck stays on the table until the player taps Leave: links within this page keep it, and keep it in the address.
  if (shared.length) document.querySelectorAll('a[href*="#"]').forEach(a => { if (a.pathname === location.pathname) a.href = a.hash; });
  addEventListener('hashchange', () => {
    const now = inLink();
    if (now !== null && now !== token) return location.reload();   // another deck was pasted into the address bar
    route();
    if (now === null && shared.length) history.replaceState(null, '', `#deck=${token}`);
  });
  $('cf-nav').addEventListener('click', e => {   // the menu can point at this same page
    const a = e.target.closest('a[href*="#"]'); if (!a) return;
    $('cf-nav').classList.remove('open'); $('cf-menu').setAttribute('aria-expanded', false);
    if (a.hash === location.hash) route();
  });

  // Start: the saved card, or the one already printed in the page if it belongs to this deck.
  $('cf-shared').hidden = !shared.length;
  const inside = new Set(pool().map(w => w.text)), printed = $('cf-word').textContent;
  V.cur = V.cur.filter(w => inside.has(w));
  if (V.cur.length !== Math.min(V.many, inside.size)) V.cur = V.many === 1 && inside.has(printed) && !used.has(printed) ? [printed] : take(V.many).map(w => w.text);
  if (V.mode === 'wheel') refill();
  paint(); route();
  if (token !== null && !shared.length) toast(UI.badDeck);
  document.fonts?.ready.then(() => { paintCard(); if (V.mode === 'wheel') drawWheel(); });
  $('cf-game').classList.add('ready');
})();
