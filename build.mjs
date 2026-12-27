import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, WORDS_EN, LOCALIZED_PACKS } from './src/data/words.mjs';
import { LOCALES, I18N } from './src/data/i18n.mjs';
import { SPECIALTY_PAGES, EDITORIAL_PAGES } from './src/data/pages.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, 'dist');
const SITE_URL = (process.env.SITE_URL || 'https://onlinecharadesgenerator.com').replace(/\/+$/, '');
const BASE_PATH = (process.env.BASE_PATH ?? '').replace(/\/+$/, '');
const LASTMOD = '2026-12-27';
const ASSET_VER = '8';
const INDEXNOW_KEY = 'c8f4a2e9b1d7403e8a5c6f2d9b4e1a73';
const TOTAL_EN = WORDS_EN.length;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function urlFor(relPath) {
  const clean = relPath === '/' ? '/' : `/${relPath.replace(/^\/+/, '').replace(/\/+$/, '')}/`;
  return `${BASE_PATH}${clean}`;
}

function absUrl(relPath) {
  const clean = relPath === '/' ? '/' : `/${relPath.replace(/^\/+/, '').replace(/\/+$/, '')}/`;
  return `${SITE_URL}${clean}`;
}

function assetUrl(file) {
  const ver = /\.(js|css)$/.test(file) ? `?v=${ASSET_VER}` : '';
  return `${BASE_PATH}/assets/${file}${ver}`;
}

function absAssetUrl(file) {
  return `${SITE_URL}/assets/${file}`;
}

// Pure native word deck per language (zero English mixing for ES/FR/DE/PT/ZH!)
function getWordsForLocale(lang) {
  if (lang === 'en') {
    return WORDS_EN.map(([text, cat, diff, hint]) => ({ text, cat, diff, hint }));
  }
  const native = (LOCALIZED_PACKS[lang] || []).map(([text, cat, diff, hint]) => ({ text, cat, diff, hint }));
  return native.length ? native : WORDS_EN.slice(0, 120).map(([text, cat, diff, hint]) => ({ text, cat, diff, hint }));
}

function getCategoriesForLocale(lang) {
  const words = getWordsForLocale(lang);
  const activeCatSet = new Set(words.map(w => w.cat));
  return CATEGORIES
    .filter(c => lang === 'en' || activeCatSet.has(c.id))
    .map(c => ({
      id: c.id,
      icon: c.icon,
      slug: c.slug,
      name: c.names[lang] || c.names.en,
      description: c.description,
    }));
}

function renderHreflang(isLocalizedHome) {
  if (!isLocalizedHome) return '';
  const tags = LOCALES.map(l => {
    const rel = l === 'en' ? '/' : `/${l}/`;
    const hreflang = I18N[l].hreflang || l;
    return `  <link rel="alternate" hreflang="${hreflang}" href="${absUrl(rel)}">`;
  });
  tags.push(`  <link rel="alternate" hreflang="x-default" href="${absUrl('/')}">`);
  return tags.join('\n');
}

function renderLayout({
  lang = 'en',
  relPath = '/',
  title,
  description,
  isLocalizedHome = false,
  breadcrumbs = [],
  jsonLdList = [],
  bodyHtml = '',
  extraScripts = '',
}) {
  const t = I18N[lang] || I18N.en;
  const htmlLang = t.lang || lang;
  const canonical = absUrl(relPath);
  const ogImage = absAssetUrl('og-image.png');

  const navLinks = [
    { href: urlFor(lang === 'en' ? '/' : `/${lang}/`), label: t.ui.nav.home, active: relPath === '/' || relPath === `/${lang}/` },
    { href: urlFor('/charades-wheel/'), label: t.ui.nav.wheel, active: relPath === '/charades-wheel/' },
    { href: urlFor('/online-charades-generator/'), label: t.ui.nav.online, active: relPath === '/online-charades-generator/' },
    { href: urlFor('/kids-charades-generator/'), label: t.ui.nav.kids, active: relPath === '/kids-charades-generator/' },
    { href: urlFor('/movies-charades-generator/'), label: t.ui.nav.movies, active: relPath === '/movies-charades-generator/' },
    { href: urlFor('/disney-cartoon-charades/'), label: t.ui.nav.disney, active: relPath === '/disney-cartoon-charades/' },
    { href: urlFor('/holiday-new-year-charades/'), label: t.ui.nav.holiday, active: relPath === '/holiday-new-year-charades/' },
    { href: urlFor('/bible-charades-generator/'), label: t.ui.nav.bible, active: relPath === '/bible-charades-generator/' },
    { href: urlFor('/charades-word-list/'), label: t.ui.nav.wordList, active: relPath === '/charades-word-list/' },
    { href: urlFor('/how-to-play/'), label: t.ui.nav.howToPlay, active: relPath === '/how-to-play/' },
  ];

  const langLinks = LOCALES.map(l => {
    const href = urlFor(l === 'en' ? '/' : `/${l}/`);
    const active = l === lang ? 'active' : '';
    return `<a href="${href}" class="${active}" hreflang="${I18N[l].hreflang}" lang="${I18N[l].lang}">${I18N[l].short}</a>`;
  }).join('');

  const breadcrumbSchema = breadcrumbs.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((b, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: b.name,
      item: absUrl(b.relPath),
    })),
  } : null;

  const allSchemas = [...jsonLdList, ...(breadcrumbSchema ? [breadcrumbSchema] : [])];
  const schemaScripts = allSchemas.map(obj =>
    `  <script type="application/ld+json">${JSON.stringify(obj)}</script>`
  ).join('\n');

  const breadcrumbHtml = breadcrumbs.length > 1 ? `
  <nav class="breadcrumbs container" aria-label="Breadcrumb">
    <ol>
      ${breadcrumbs.map((b, i) => i === breadcrumbs.length - 1
        ? `<li aria-current="page">${esc(b.name)}</li>`
        : `<li><a href="${urlFor(b.relPath)}">${esc(b.name)}</a></li>`
      ).join('')}
    </ol>
  </nav>` : '';

  return `<!doctype html>
<html lang="${esc(htmlLang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="CharadesFlow">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="theme-color" content="#d94e07">
  <link rel="canonical" href="${canonical}">
${renderHreflang(isLocalizedHome)}
  <link rel="icon" type="image/svg+xml" href="${assetUrl('favicon.svg')}">
  <link rel="manifest" href="${BASE_PATH}/site.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="CharadesFlow">
  <meta property="og:locale" content="${esc(htmlLang)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="CharadesFlow Free Online Charades Generator with 1,000+ Words, Spin Wheel, Timer and Team Scoreboard">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${ogImage}">
  <link rel="stylesheet" href="${assetUrl('styles.css')}">
  <script>(function(){try{var t=localStorage.getItem('charadesflow_theme_v1');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>
  <script defer src="https://www.pvuv.ai/f.js" data-site="5yCapraE" data-api="https://in.pvuv.ai"></script>
${schemaScripts}
</head>
<body>
  <a class="skip-link" href="#main-content">Skip to main content</a>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="${urlFor(lang === 'en' ? '/' : `/${lang}/`)}">
        <span class="brand-mark" aria-hidden="true">🎭</span>
        <span>CharadesFlow</span>
      </a>
      <nav class="main-nav" aria-label="Main navigation">
        ${navLinks.map(n => `<a href="${n.href}"${n.active ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`).join('')}
      </nav>
      <div class="header-tools">
        <button type="button" class="theme-toggle-btn" id="cf-theme-toggle" aria-label="Toggle dark party theme">🌙 Dark</button>
        <div class="lang-switcher" aria-label="Language switcher">
          ${langLinks}
        </div>
      </div>
    </div>
  </header>

  ${breadcrumbHtml}

  <main id="main-content" class="container">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div class="footer-col">
          <a class="brand" href="${urlFor('/')}">
            <span class="brand-mark" aria-hidden="true">🎭</span>
            <span>CharadesFlow</span>
          </a>
          <p style="margin:10px 0 0;color:var(--ink-muted);font-size:0.9rem;">${esc(t.ui.footer.tagline)}</p>
        </div>
        <div class="footer-col">
          <h3>Generators</h3>
          <ul>
            <li><a href="${urlFor('/')}">Charades Generator</a></li>
            <li><a href="${urlFor('/charades-wheel/')}">Charades Spin Wheel</a></li>
            <li><a href="${urlFor('/online-charades-generator/')}">Online Charades Generator</a></li>
            <li><a href="${urlFor('/kids-charades-generator/')}">Kids Charades Generator</a></li>
            <li><a href="${urlFor('/movies-charades-generator/')}">Movie Charades Generator</a></li>
            <li><a href="${urlFor('/disney-cartoon-charades/')}">Disney &amp; Cartoon Charades</a></li>
            <li><a href="${urlFor('/songs-books-charades/')}">Songs &amp; Books Charades</a></li>
            <li><a href="${urlFor('/bible-charades-generator/')}">Bible Charades Generator</a></li>
            <li><a href="${urlFor('/holiday-new-year-charades/')}">Holiday &amp; NYE 2027 Deck</a></li>
            <li><a href="${urlFor('/hard-charades-for-adults/')}">Hard Charades for Adults</a></li>
            <li><a href="${urlFor('/funny-charades-words/')}">Funny Charades Words</a></li>
            <li><a href="${urlFor('/animal-charades-generator/')}">Animal Charades Generator</a></li>
            <li><a href="${urlFor('/action-charades-words/')}">Action Charades Words</a></li>
            <li><a href="${urlFor('/printable-charades-cards/')}">Printable Charades Cards</a></li>
            <li><a href="${urlFor('/zoom-charades-generator/')}">Zoom Virtual Charades</a></li>
            <li><a href="${urlFor('/esl-charades-for-teachers/')}">ESL Classroom Charades</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Resources &amp; 6 Languages</h3>
          <ul>
            <li><a href="${urlFor('/charades-word-list/')}">1,000+ Printable Word List</a></li>
            <li><a href="${urlFor('/how-to-play/')}">How to Play Charades</a></li>
            <li><a href="${urlFor('/es/')}">Generador de Charadas (ES)</a></li>
            <li><a href="${urlFor('/fr/')}">Générateur de Mimes (FR)</a></li>
            <li><a href="${urlFor('/de/')}">Scharade Generator (DE)</a></li>
            <li><a href="${urlFor('/pt/')}">Gerador de Mímica (PT)</a></li>
            <li><a href="${urlFor('/zh/')}">在线比划猜词生成器 (中文)</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Site &amp; Legal</h3>
          <ul>
            <li><a href="${urlFor('/about/')}">${esc(t.ui.footer.about)}</a></li>
            <li><a href="${urlFor('/contact/')}">${esc(t.ui.footer.contact)}</a></li>
            <li><a href="${urlFor('/privacy-policy/')}">${esc(t.ui.footer.privacy)}</a></li>
            <li><a href="${urlFor('/terms/')}">${esc(t.ui.footer.terms)}</a></li>
            <li><a href="${BASE_PATH}/llms.txt">llms.txt (AI Guide)</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© 2026 CharadesFlow. All rights reserved.</span>
        <span>${TOTAL_EN}+ English prompts + 5 native language decks · Zero login required</span>
      </div>
    </div>
  </footer>
  ${extraScripts}
</body>
</html>`;
}

function renderGeneratorWidget({ lang = 'en', defaultMode = 'quick', defaultCategories = null, defaultDifficulty = 'all' }) {
  const t = I18N[lang] || I18N.en;
  const ui = t.ui;
  const words = getWordsForLocale(lang);
  const categories = getCategoriesForLocale(lang);
  const initialWord = words.find(w =>
    (!defaultCategories || defaultCategories.includes(w.cat)) &&
    (defaultDifficulty === 'all' || w.diff === defaultDifficulty)
  ) || words[0];

  const configPayload = {
    lang,
    categories,
    ui,
    defaultMode,
    defaultCategories: defaultCategories || categories.map(c => c.id),
    defaultDifficulty,
  };

  return `
  <section class="app-shell" aria-label="Interactive Charades Generator">
    <div class="shared-banner" id="cf-shared-banner" hidden>
      <span>🔗 ${esc(ui.sharedBanner)}</span>
      <button type="button" class="pill-btn" id="cf-shared-exit">${esc(ui.clearCustom)}</button>
    </div>

    <div class="mode-bar">
      <div class="mode-tabs" role="tablist" aria-label="Game Mode">
        <button type="button" class="mode-tab ${defaultMode === 'quick' ? 'active' : ''}" data-mode="quick" role="tab" aria-selected="${defaultMode === 'quick'}">⚡ ${esc(ui.quickMode)}</button>
        <button type="button" class="mode-tab ${defaultMode === 'wheel' ? 'active' : ''}" data-mode="wheel" role="tab" aria-selected="${defaultMode === 'wheel'}">🎡 ${esc(ui.wheelMode)}</button>
        <button type="button" class="mode-tab ${defaultMode === 'team' ? 'active' : ''}" data-mode="team" role="tab" aria-selected="${defaultMode === 'team'}">🏆 ${esc(ui.teamMode)}</button>
      </div>
      <div class="deck-meta">
        <span>${esc(ui.remainingPrefix)} <strong id="cf-remaining-count">${words.length} / ${words.length}</strong></span>
        <button type="button" class="pill-btn" id="cf-reshuffle-btn">↻ ${esc(ui.reshuffle)}</button>
        <button type="button" class="pill-btn" id="cf-sound-btn">🔊 ${esc(ui.soundOn)}</button>
      </div>
    </div>

    <div class="stage-grid">
      <div class="word-stage">
        <div class="word-stage-top">
          <div class="tag-row" id="cf-word-tags">
            <span class="word-tag">${esc(categories.find(c => c.id === initialWord.cat)?.icon || '🎭')} ${esc(categories.find(c => c.id === initialWord.cat)?.name || 'Charades')}</span>
            <span class="word-tag diff-${esc(initialWord.diff)}">${esc(initialWord.diff)}</span>
          </div>
          <div class="tag-row">
            <button type="button" class="pill-btn" id="cf-hint-toggle">💡 ${esc(ui.hintLabel)}</button>
            <button type="button" class="pill-btn" id="cf-fullscreen-btn">⛶ ${esc(ui.fullscreen)}</button>
          </div>
        </div>

        <div id="cf-card-stage-inner"${defaultMode === 'wheel' ? ' hidden' : ''}>
          <div class="word-display-wrap">
            <div id="cf-word-display">
              <p class="word-main">${esc(initialWord.text)}</p>
            </div>
            <div id="cf-hint-box" class="word-hint-box" hidden></div>
          </div>

          <div class="stage-actions">
            <button type="button" class="btn btn-primary btn-lg" id="cf-generate-btn">🎲 ${esc(ui.generateBtn)}</button>
            <button type="button" class="btn btn-success" id="cf-gotit-btn">✓ ${esc(ui.gotIt)}</button>
            <button type="button" class="btn btn-secondary" id="cf-skip-btn">→ ${esc(ui.skip)}</button>
          </div>
        </div>

        <div class="wheel-wrap" id="cf-wheel-wrap"${defaultMode === 'wheel' ? '' : ' hidden'}>
          <div class="wheel-canvas-box">
            <div class="wheel-pointer" aria-hidden="true"></div>
            <canvas id="cf-wheel-canvas" width="540" height="540" aria-label="Interactive Charades Spin Wheel"></canvas>
            <button type="button" class="wheel-center-btn" id="cf-wheel-center-spin">SPIN</button>
          </div>
          <div class="wheel-winner-bar">
            <div class="wheel-winner-word" id="cf-wheel-winner">${esc(initialWord.text)}</div>
          </div>
          <div class="stage-actions">
            <button type="button" class="btn btn-primary" id="cf-wheel-spin">🎡 ${esc(ui.spinWheelBtn)}</button>
            <button type="button" class="btn btn-secondary" id="cf-wheel-reload">↻ ${esc(ui.reloadWheelBtn)}</button>
            <button type="button" class="btn btn-success" onclick="document.getElementById('cf-gotit-btn').click()">✓ ${esc(ui.gotIt)}</button>
          </div>
        </div>
      </div>

      <div class="side-panel">
        <div class="panel-card">
          <h2 class="panel-title">
            <span>⏱ ${esc(ui.timerDuration)}</span>
            <button type="button" class="chip-sm" id="cf-finish-round">🏅 ${esc(ui.finishRound)}</button>
          </h2>
          <div class="timer-readout" id="cf-timer-readout" aria-live="polite">1:00</div>
          <div class="timer-progress"><div class="timer-progress-bar" id="cf-timer-bar"></div></div>
          <div class="timer-controls">
            <button type="button" class="btn btn-primary" id="cf-timer-start" style="padding:8px 16px;font-size:0.9rem;">${esc(ui.startTimer)}</button>
            <button type="button" class="btn btn-secondary" id="cf-timer-reset" style="padding:8px 14px;font-size:0.9rem;">${esc(ui.resetTimer)}</button>
          </div>
          <div class="timer-presets" aria-label="Timer duration presets">
            <button type="button" class="chip-sm" data-timer-sec="30">30s</button>
            <button type="button" class="chip-sm" data-timer-sec="45">45s</button>
            <button type="button" class="chip-sm active" data-timer-sec="60">60s</button>
            <button type="button" class="chip-sm" data-timer-sec="90">90s</button>
            <button type="button" class="chip-sm" data-timer-sec="120">120s</button>
          </div>
        </div>

        <div class="panel-card" id="cf-team-panel">
          <h2 class="panel-title">
            <span>🏆 ${esc(ui.teamTurn)}</span>
            <button type="button" class="chip-sm" id="cf-add-team">${esc(ui.addTeam)}</button>
          </h2>
          <div class="team-list" id="cf-team-list"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" id="cf-next-team" style="flex:1;padding:8px 12px;font-size:0.86rem;">${esc(ui.switchTeam)}</button>
            <button type="button" class="pill-btn" id="cf-reset-scores">${esc(ui.resetScores)}</button>
          </div>
        </div>
      </div>
    </div>

    <div class="filters-block">
      <div class="filter-head">
        <span class="filter-label">${esc(ui.categories)}</span>
        <button type="button" class="pill-btn" id="cf-cat-all">${esc(ui.selectAll)}</button>
      </div>
      <div class="category-grid" id="cf-category-grid"></div>

      <div class="sub-controls-row">
        <div class="control-group">
          <span class="filter-label">${esc(ui.difficulty)}:</span>
          <div class="seg-group" role="group" aria-label="Difficulty filter">
            <button type="button" class="seg-btn ${defaultDifficulty === 'all' ? 'active' : ''}" data-diff="all">${esc(ui.all)}</button>
            <button type="button" class="seg-btn ${defaultDifficulty === 'easy' ? 'active' : ''}" data-diff="easy">${esc(ui.easy)}</button>
            <button type="button" class="seg-btn ${defaultDifficulty === 'medium' ? 'active' : ''}" data-diff="medium">${esc(ui.medium)}</button>
            <button type="button" class="seg-btn ${defaultDifficulty === 'hard' ? 'active' : ''}" data-diff="hard">${esc(ui.hard)}</button>
          </div>
        </div>

        <div class="control-group">
          <span class="filter-label">${esc(ui.wordsPerDraw)}:</span>
          <div class="seg-group" role="group" aria-label="Words per draw">
            <button type="button" class="seg-btn active" data-count="1">1</button>
            <button type="button" class="seg-btn" data-count="3">3</button>
            <button type="button" class="seg-btn" data-count="5">5</button>
            <button type="button" class="seg-btn" data-count="10">10</button>
          </div>
        </div>
      </div>

      <div class="utility-row">
        <div class="control-group">
          <button type="button" class="pill-btn" id="cf-copy-btn">📋 ${esc(ui.copyWords)}</button>
          <button type="button" class="pill-btn" id="cf-print-btn">🖨️ ${esc(ui.printCards)}</button>
          <button type="button" class="pill-btn" id="cf-custom-toggle">✏️ ${esc(ui.customDeck)}</button>
          <button type="button" class="pill-btn" id="cf-share-card-btn">📸 ${esc(ui.shareCardBtn)}</button>
        </div>
        <span style="font-size:0.82rem;color:var(--ink-soft);">Tip: Press <kbd>Space</kbd> for next word or spin</span>
      </div>

      <div class="drawer-panel" id="cf-custom-drawer" hidden>
        <label for="cf-custom-textarea" class="filter-label" style="display:block;margin-bottom:8px;">${esc(ui.customDeck)}</label>
        <textarea id="cf-custom-textarea" placeholder="${esc(ui.customPlaceholder)}"></textarea>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="cf-custom-save" style="padding:8px 16px;font-size:0.9rem;">${esc(ui.saveCustom)}</button>
          <button type="button" class="btn btn-success" id="cf-share-deck" style="padding:8px 16px;font-size:0.9rem;">🔗 ${esc(ui.shareDeck)}</button>
          <button type="button" class="btn btn-secondary" id="cf-custom-clear" style="padding:8px 14px;font-size:0.9rem;">${esc(ui.clearCustom)}</button>
        </div>
      </div>

      <div class="drawer-panel">
        <div class="filter-label" style="margin-bottom:8px;">${esc(ui.roundHistory)}</div>
        <div class="history-chips" id="cf-history-list"></div>
      </div>
    </div>
  </section>

  <!-- Fullscreen Party Card Overlay with Touch Swipe -->
  <div class="fullscreen-overlay" id="cf-fullscreen" hidden role="dialog" aria-modal="true" aria-label="Fullscreen Charades Card">
    <div class="fs-top">
      <div class="fs-timer" id="cf-fs-timer">1:00</div>
      <button type="button" class="btn btn-secondary" id="cf-fs-close">✕ ${esc(ui.exitFullscreen)}</button>
    </div>
    <div class="fs-card-body" id="cf-fs-card-body">
      <p class="fs-word" id="cf-fs-word"></p>
      <div class="fs-meta" id="cf-fs-meta"></div>
      <div class="fs-swipe-hint">👈 ${esc(ui.swipeHint)} 👉</div>
    </div>
    <div class="fs-actions">
      <button type="button" class="btn btn-success" id="cf-fs-gotit">✓ ${esc(ui.gotIt)}</button>
      <button type="button" class="btn btn-secondary" id="cf-fs-skip">→ ${esc(ui.skip)}</button>
    </div>
  </div>

  <!-- Time's Up Round Summary Modal -->
  <div class="modal-backdrop" id="cf-summary-modal" hidden role="dialog" aria-modal="true" aria-label="Round Summary">
    <div class="modal-card">
      <div class="modal-head">
        <h2>🎉 ${esc(ui.timesUpTitle)}</h2>
        <button type="button" class="pill-btn" id="cf-sum-close" aria-label="Close summary">✕</button>
      </div>
      <div class="summary-stats">
        <div class="stat-box"><div class="stat-num hit" id="cf-sum-hits">0</div><div class="stat-lbl">${esc(ui.roundHits)}</div></div>
        <div class="stat-box"><div class="stat-num" id="cf-sum-skips">0</div><div class="stat-lbl">${esc(ui.roundSkips)}</div></div>
        <div class="stat-box"><div class="stat-num" id="cf-sum-acc">—</div><div class="stat-lbl">${esc(ui.roundAccuracy)}</div></div>
      </div>
      <div class="podium-list" id="cf-sum-podium"></div>
      <div class="history-chips" id="cf-sum-words" style="margin-bottom:16px;"></div>
      <div class="modal-actions" style="flex-wrap:wrap;">
        <button type="button" class="btn btn-success" id="cf-sum-share-card">📸 ${esc(ui.shareResultBtn)}</button>
        <button type="button" class="btn btn-secondary" id="cf-sum-copy-challenge">🔗 ${esc(ui.copyChallengeBtn)}</button>
        <button type="button" class="btn btn-primary" id="cf-sum-next-team">${esc(ui.nextTeamModalBtn)}</button>
        <button type="button" class="btn btn-secondary" id="cf-sum-continue">${esc(ui.continueModalBtn)}</button>
      </div>
    </div>
  </div>

  <!-- Printable A4 Cut-Out Sheet (Visible only in Print Preview) -->
  <div class="print-sheet" id="cf-print-sheet" aria-hidden="true"></div>

  <script id="charades-config" type="application/json">${JSON.stringify(configPayload).replace(/<\/script/gi, '<\\/script')}</script>
  `;
}

function renderFaqSection(title, faqs) {
  return `
  <section class="content-section" aria-labelledby="faq-heading">
    <div class="section-header">
      <h2 id="faq-heading">${esc(title)}</h2>
    </div>
    <div class="faq-list">
      ${faqs.map((f, i) => `
      <details class="faq-item"${i === 0 ? ' open' : ''}>
        <summary>${esc(f.q)}</summary>
        <p>${esc(f.a)}</p>
      </details>`).join('')}
    </div>
  </section>`;
}

function makeWebAppSchema({ name, description, url, lang }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    description,
    url,
    inLanguage: lang,
    applicationCategory: 'GameApplication',
    operatingSystem: 'Any',
    browserRequirements: 'Requires JavaScript',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
}

function makeFaqSchema(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

function buildLocalizedHome(lang) {
  const t = I18N[lang];
  const relPath = lang === 'en' ? '/' : `/${lang}/`;
  const words = getWordsForLocale(lang);
  const categories = getCategoriesForLocale(lang);

  const sampleBoxes = categories.slice(0, 12).map(c => {
    const picks = words.filter(w => w.cat === c.id).slice(0, 5);
    if (!picks.length) return '';
    return `
      <div class="sample-box">
        <h3><span>${c.icon}</span> ${esc(c.name)}</h3>
        <ul>
          ${picks.map(p => `<li>${esc(p.text)}</li>`).join('')}
        </ul>
      </div>`;
  }).join('');

  const bodyHtml = `
  <section class="hero">
    <div class="hero-badge">${esc(t.badge)}</div>
    <h1>${esc(t.h1)}</h1>
    <p class="hero-subtitle">${esc(t.subtitle)}</p>
  </section>

  ${renderGeneratorWidget({ lang })}

  <section class="content-section" aria-labelledby="modes-heading">
    <div class="section-header">
      <h2 id="modes-heading">${esc(t.sections.popularModesTitle)}</h2>
      <p>${esc(t.sections.popularModesDesc)}</p>
    </div>
    <div class="card-grid-3">
      <a class="info-card mode-link-card" href="${urlFor('/charades-wheel/')}">
        <div><h3>🎡 Charades Spin Wheel</h3><p>Spin a 12-slice interactive game-show wheel loaded from any category or your custom deck.</p></div>
        <span class="mode-link-cta">Spin the Wheel →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/online-charades-generator/')}">
        <div><h3>🌐 Online Charades Generator</h3><p>Pre-tuned for Zoom, FaceTime, Discord, and living room browser play with audio alerts.</p></div>
        <span class="mode-link-cta">Open Online Mode →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/kids-charades-generator/')}">
        <div><h3>🎈 Kids Charades Generator</h3><p>250+ family-safe, easy-to-act animals, Disney &amp; school prompts for ages 5–12.</p></div>
        <span class="mode-link-cta">Open Kids Deck →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/movies-charades-generator/')}">
        <div><h3>🎬 Movie Charades Generator</h3><p>135+ iconic movies, Pixar &amp; TV shows sorted from Easy classics to Hard cinephile picks.</p></div>
        <span class="mode-link-cta">Open Movie Deck →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/disney-cartoon-charades/')}">
        <div><h3>✨ Disney &amp; Cartoon Charades</h3><p>75+ beloved animated heroes, Pixar classics, Bluey, SpongeBob &amp; global anime hits.</p></div>
        <span class="mode-link-cta">Open Disney Deck →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/bible-charades-generator/')}">
        <div><h3>🕊️ Bible &amp; Sunday School</h3><p>75+ clean Old &amp; New Testament stories and parables for church youth groups &amp; VBS.</p></div>
        <span class="mode-link-cta">Open Bible Deck →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/songs-books-charades/')}">
        <div><h3>🎵 Songs &amp; Books Charades</h3><p>150+ dance hits, fairy tales, and classic novels built for classic parlor hand signals.</p></div>
        <span class="mode-link-cta">Open Songs &amp; Books →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/holiday-new-year-charades/')}">
        <div><h3>🎉 Holiday &amp; New Year 2027</h3><p>Christmas traditions, winter laughs, and New Year Eve midnight countdown party prompts.</p></div>
        <span class="mode-link-cta">Open Holiday Deck →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/hard-charades-for-adults/')}">
        <div><h3>🧠 Hard Charades for Adults</h3><p>Hilarious relatable struggles, travel mishaps, and idioms for seasoned party groups.</p></div>
        <span class="mode-link-cta">Open Hard Mode →</span>
      </a>
    </div>
  </section>

  <section class="content-section" aria-labelledby="how-heading">
    <div class="section-header">
      <h2 id="how-heading">${esc(t.sections.howItWorksTitle)}</h2>
    </div>
    <div class="card-grid-3">
      ${t.sections.steps.map(s => `
      <article class="info-card">
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.text)}</p>
      </article>`).join('')}
    </div>
  </section>

  <section class="content-section" aria-labelledby="samples-heading">
    <div class="section-header">
      <h2 id="samples-heading">${esc(t.sections.sampleWordsTitle)}</h2>
      <p>${esc(t.sections.sampleWordsDesc)}</p>
    </div>
    <div class="sample-grid">
      ${sampleBoxes}
    </div>
    <p style="margin-top:14px;font-size:0.94rem;">Want to browse or print all ${TOTAL_EN}+ words? Visit our <a href="${urlFor('/charades-word-list/')}">Complete Printable Charades Word List →</a></p>
  </section>

  <section class="content-section" aria-labelledby="scenarios-heading">
    <div class="section-header">
      <h2 id="scenarios-heading">Charades Generator Tips for Every Party &amp; Crowd Size</h2>
      <p>Tailor your charades generator settings — Quick Card, Spin Wheel, or Team Party — to match your guests.</p>
    </div>
    <div class="card-grid-2">
      <article class="info-card">
        <h3>🏡 Family Game Night &amp; Mixed Ages (4–10 Players)</h3>
        <p>When grandparents, parents, and kids play together, select Kids Friendly, Animals, Disney &amp; Cartoons, and Everyday Actions with Easy or Medium difficulty. Set the round timer to 90 seconds so younger actors feel encouraged, and turn on Show Acting Hint whenever a child wants a gentle physical clue without spoiling the answer.</p>
      </article>
      <article class="info-card">
        <h3>🥂 New Year Eve &amp; Adult House Parties (6–16 Players)</h3>
        <p>Switch to Party Dark Mode in the top bar for cozy candlelit living rooms, activate Team Party Mode with 2 to 4 teams, and combine Movies, Songs, Holidays &amp; New Year, and Hard &amp; Funny prompts. Add group inside jokes in Custom Words &amp; Share and copy a Share Link so everyone can load the same custom deck on their phone.</p>
      </article>
      <article class="info-card">
        <h3>💻 Remote Zoom, Discord &amp; Office Team Building</h3>
        <p>Screen-share the interactive Charades Wheel on Zoom or Google Meet so teammates watch the wheel tick to a stop together, or pin the actor’s camera while they swipe Fullscreen Cards on mobile. The Time’s Up trophy summary keeps virtual team-building rounds crisp and effortless.</p>
      </article>
      <article class="info-card">
        <h3>🏫 Classrooms, Sunday School &amp; Screen-Free Events</h3>
        <p>Teachers, ESL instructors, and church youth leaders love our dedicated School &amp; Science and Bible categories. Click Print A4 Cards to export a clean cut-out sheet of 24 randomized prompts for screen-free activity stations, birthday parties, or summer camps.</p>
      </article>
    </div>
    <figure style="margin:20px 0 0;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:14px;text-align:center;">
      <img src="${assetUrl('og-image.png')}" alt="CharadesFlow free online charades generator interface preview with 1,000+ words, spin wheel and 60 second round timer" width="1200" height="630" loading="lazy" style="border-radius:12px;margin:0 auto;max-width:760px;width:100%;height:auto;">
      <figcaption style="margin-top:8px;font-size:0.86rem;color:var(--ink-soft);">CharadesFlow free online charades generator featuring 16 categories, interactive spin wheel, audio round timer, and live team scoreboard.</figcaption>
    </figure>
  </section>

  <section class="content-section" aria-labelledby="gestures-heading">
    <div class="section-header">
      <h2 id="gestures-heading">${esc(t.sections.gesturesTitle)}</h2>
    </div>
    <table class="gesture-table">
      <thead>
        <tr><th>Cue</th><th>Standard Charades Hand Signal</th></tr>
      </thead>
      <tbody>
        ${t.sections.gestures.map(g => `<tr><td><strong>${esc(g.cue)}</strong></td><td>${esc(g.gesture)}</td></tr>`).join('')}
      </tbody>
    </table>
    <p style="margin-top:12px;font-size:0.94rem;">Want the complete rules, tie-breaker scoring, and Reverse Charades instructions? Read our <a href="${urlFor('/how-to-play/')}">Complete How to Play Charades Guide →</a></p>
  </section>

  ${renderFaqSection(t.sections.faqTitle, t.sections.faqs)}
  `;

  return renderLayout({
    lang,
    relPath,
    title: t.title,
    description: t.description,
    isLocalizedHome: true,
    breadcrumbs: [{ name: 'Home', relPath }],
    jsonLdList: [
      makeWebAppSchema({ name: `${t.siteName} — ${t.h1}`, description: t.description, url: absUrl(relPath), lang: t.lang }),
      makeFaqSchema(t.sections.faqs),
    ],
    bodyHtml,
    extraScripts: `<script src="${assetUrl(`words-${lang}.js`)}" defer></script>\n  <script src="${assetUrl('app.js')}" defer></script>`,
  });
}

function buildSpecialtyPage(page) {
  const relPath = `/${page.slug}/`;
  const matchingWords = WORDS_EN.filter(([, cat, diff]) =>
    page.defaultCategories.includes(cat) && (page.defaultDifficulty === 'all' || diff === page.defaultDifficulty)
  );

  const easySample = matchingWords.filter(w => w[2] === 'easy').slice(0, 10);
  const medSample = matchingWords.filter(w => w[2] === 'medium').slice(0, 10);
  const hardSample = matchingWords.filter(w => w[2] === 'hard').slice(0, 10);
  const fallbackSample = matchingWords.slice(0, 18);

  const sampleColumns = [
    easySample.length ? { title: '🟢 Easy Prompts', list: easySample } : null,
    medSample.length ? { title: '🟡 Medium Prompts', list: medSample } : null,
    hardSample.length ? { title: '🔴 Hard Prompts', list: hardSample } : null,
  ].filter(Boolean);

  const boxesHtml = (sampleColumns.length ? sampleColumns : [{ title: '🎭 Featured Prompts', list: fallbackSample }]).map(col => `
    <div class="sample-box">
      <h3>${col.title}</h3>
      <ul>
        ${col.list.map(w => `<li><strong>${esc(w[0])}</strong> — <span style="color:var(--ink-soft)">${esc(w[3])}</span></li>`).join('')}
      </ul>
    </div>`).join('');

  const curIdx = SPECIALTY_PAGES.findIndex(p => p.slug === page.slug);
  const rotated = [...SPECIALTY_PAGES.slice(curIdx + 1), ...SPECIALTY_PAGES.slice(0, Math.max(0, curIdx))];
  const siblingLinks = rotated.slice(0, 6).map(p => `
    <a class="info-card mode-link-card" href="${urlFor(`/${p.slug}/`)}">
      <div><h3>${esc(p.h1)}</h3><p>${esc(p.description)}</p></div>
      <span class="mode-link-cta">Try this deck →</span>
    </a>`).join('');

  const bodyHtml = `
  <section class="hero">
    <div class="hero-badge">${esc(page.badge)}</div>
    <h1>${esc(page.h1)}</h1>
    <p class="hero-subtitle">${esc(page.subtitle)}</p>
  </section>

  ${renderGeneratorWidget({
    lang: 'en',
    defaultMode: page.defaultMode || 'quick',
    defaultCategories: page.defaultCategories,
    defaultDifficulty: page.defaultDifficulty,
  })}

  <section class="content-section">
    <div class="prose-card" style="margin:0;">
      <h2>${esc(page.introTitle)}</h2>
      ${page.introParagraphs.map(p => `<p>${esc(p)}</p>`).join('')}
      <h2>${esc(page.tipsTitle)}</h2>
      <ul>
        ${page.tips.map(tip => `<li>${esc(tip)}</li>`).join('')}
      </ul>
    </div>
  </section>

  <section class="content-section">
    <div class="section-header">
      <h2>Sample Words in This Deck (${matchingWords.length} Prompts Included)</h2>
      <p>Every prompt is ready to draw above, spin on the wheel, or print onto A4 cut-out cards.</p>
    </div>
    <div class="card-grid-${Math.min(3, Math.max(1, sampleColumns.length))}">
      ${boxesHtml}
    </div>
  </section>

  ${renderFaqSection('Frequently Asked Questions', page.faqs)}

  <section class="content-section">
    <div class="section-header">
      <h2>Explore More Charades Generators</h2>
    </div>
    <div class="card-grid-2">
      ${siblingLinks}
    </div>
  </section>
  `;

  return renderLayout({
    lang: 'en',
    relPath,
    title: page.title,
    description: page.description,
    breadcrumbs: [
      { name: 'Charades Generator', relPath: '/' },
      { name: page.h1, relPath },
    ],
    jsonLdList: [
      makeWebAppSchema({ name: page.h1, description: page.description, url: absUrl(relPath), lang: 'en' }),
      makeFaqSchema(page.faqs),
    ],
    bodyHtml,
    extraScripts: `<script src="${assetUrl('words-en.js')}" defer></script>\n  <script src="${assetUrl('app.js')}" defer></script>`,
  });
}

function buildHowToPlayPage() {
  const p = EDITORIAL_PAGES.howToPlay;
  const relPath = `/${p.slug}/`;
  const faqs = [
    { q: 'Can you make sound effects in charades?', a: 'No. Standard charades rules forbid speaking, whispering, lip-syncing words, or making sound effects. Only silent gestures, posture, and facial expressions are allowed.' },
    { q: 'How long should each charades round last?', a: 'Most groups play 60-second rounds. For kids under 10 or hard multi-word adult idioms, 90 seconds keeps rounds fun and rewarding.' },
    { q: 'Can the actor point to objects in the room?', a: 'Pointing to colors or real objects in the room is usually discouraged because it replaces miming, though house rules vary — decide before Round 1!' },
  ];

  const bodyHtml = `
  <section class="hero">
    <div class="hero-badge">Official Party Guide · 2-Minute Setup</div>
    <h1>${esc(p.h1)}</h1>
    <p class="hero-subtitle">${esc(p.subtitle)}</p>
  </section>

  <article class="prose-card">
    <h2>1. Quick Setup (Under 60 Seconds)</h2>
    <p>Charades is one of the oldest and most universal parlor games in the world because it needs zero equipment. Divide players into two or more roughly equal teams (4 to 16 people is the sweet spot). Open our <a href="${urlFor('/')}">free Charades Generator</a> or <a href="${urlFor('/charades-wheel/')}">Charades Spin Wheel</a> on any phone or tablet, pick from 16 categories, and set your round timer (60 seconds is the classic default).</p>

    <h2>2. Basic Turn Rules</h2>
    <ol>
      <li><strong>Select an Actor:</strong> One player from Team A steps forward and views the secret word privately (or taps Fullscreen Card to swipe right/left).</li>
      <li><strong>Start the Clock:</strong> Once the actor nods ready, start the timer. Speaking, whispering, mouthing words, and sound effects are forbidden.</li>
      <li><strong>Use Standard Hand Signals:</strong> Show the category (film crank for Movies, open palms for Books, invisible mic for Songs) and hold up fingers for the total number of words.</li>
      <li><strong>Guess Out Loud:</strong> Teammates shout guesses while the clock runs. Tap or swipe right for <strong>Got It (+1)</strong> and move immediately to the next card until the Time’s Up trophy summary pops up!</li>
      <li><strong>Alternate Teams:</strong> Tap Next Team Turn and pass the device. Play 3 to 5 rounds per team; highest total score wins!</li>
    </ol>

    <h2>3. Universal Charades Hand Signals</h2>
    <table class="gesture-table" style="margin:14px 0;">
      <thead><tr><th>Meaning</th><th>How to Signal Silently</th></tr></thead>
      <tbody>
        <tr><td><strong>Movie / Film</strong></td><td>Hold one hand near your eye and crank an old-fashioned cinema camera with the other.</td></tr>
        <tr><td><strong>TV Show</strong></td><td>Trace a rectangular television screen in the air with both index fingers.</td></tr>
        <tr><td><strong>Book</strong></td><td>Press palms together and open them like reading a hardcover book.</td></tr>
        <tr><td><strong>Song</strong></td><td>Pretend to sing silently into an invisible handheld microphone.</td></tr>
        <tr><td><strong>Number of Words</strong></td><td>Hold up the exact number of fingers (e.g., 3 fingers for "The Lion King").</td></tr>
        <tr><td><strong>Which Word You Are Acting</strong></td><td>Hold up fingers again briefly right before acting that specific word (e.g., 2 fingers = 2nd word).</td></tr>
        <tr><td><strong>Number of Syllables</strong></td><td>Lay the matching number of fingers across your opposite forearm.</td></tr>
        <tr><td><strong>Sounds Like</strong></td><td>Cup your hand behind your ear or gently tug your earlobe.</td></tr>
        <tr><td><strong>Small Word (a, the, of, in)</strong></td><td>Pinch your thumb and index finger close together.</td></tr>
        <tr><td><strong>Longer / Shorter Version</strong></td><td>Pull hands apart (make word longer / plural) or chop hand inward (make word shorter).</td></tr>
        <tr><td><strong>Keep Going / Almost There!</strong></td><td>Roll hands forward rapidly in a circle toward the guesser.</td></tr>
        <tr><td><strong>Correct / On the Nose!</strong></td><td>Tap your own nose with one hand and point straight at the teammate who guessed right.</td></tr>
      </tbody>
    </table>

    <h2>4. Fun Variations to Try Next</h2>
    <ul>
      <li><strong>Spin Wheel Charades:</strong> Open our <a href="${urlFor('/charades-wheel/')}">Charades Wheel</a> and cast it on a TV or Zoom call so the whole party watches the wheel pick the prompt.</li>
      <li><strong>Reverse Charades:</strong> The entire team acts out the prompt together while just one player tries to guess — hilarious for <a href="${urlFor('/hard-charades-for-adults/')}">Hard Adult Charades</a>.</li>
      <li><strong>Relay Charades (Telephone):</strong> Line up 5 players facing away. Only Player 1 sees the card and mimes it to Player 2 down the chain until Player 5 guesses!</li>
      <li><strong>Three-Round Fishbowl:</strong> Reuse the same custom deck link across three rounds — Round 1 Taboo, Round 2 Classic Charades, Round 3 One-Word Clue only!</li>
    </ul>

    <div style="margin-top:24px;display:flex;gap:12px;flex-wrap:wrap;">
      <a class="btn btn-primary" href="${urlFor('/')}">🎲 Launch Charades Generator</a>
      <a class="btn btn-secondary" href="${urlFor('/charades-wheel/')}">🎡 Try Spin Wheel Mode</a>
    </div>
  </article>

  ${renderFaqSection('Charades Rules FAQ', faqs)}
  `;

  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'How to Play', relPath }],
    jsonLdList: [makeFaqSchema(faqs)],
    bodyHtml,
    extraScripts: `<script src="${assetUrl('app.js')}" defer></script>`,
  });
}

function buildWordListPage() {
  const p = EDITORIAL_PAGES.wordList;
  const relPath = `/${p.slug}/`;
  const catNames = Object.fromEntries(CATEGORIES.map(c => [c.id, `${c.icon} ${c.names.en}`]));

  const cardsHtml = WORDS_EN.map(([text, cat, diff, hint]) => `
    <div class="wl-card" data-w="${esc(text.toLowerCase())}" data-c="${esc(cat)}" data-d="${esc(diff)}">
      <strong>${esc(text)}</strong>
      <small>${esc(catNames[cat] || cat)} · ${esc(diff)} · ${esc(hint)}</small>
    </div>`).join('');

  const bodyHtml = `
  <section class="hero">
    <div class="hero-badge">${TOTAL_EN} Hand-Curated Words · 16 Categories · Free to Print</div>
    <h1>${esc(p.h1)}</h1>
    <p class="hero-subtitle">${esc(p.subtitle)}</p>
  </section>

  <section class="app-shell">
    <div class="wordlist-controls">
      <input type="search" id="wl-search" class="search-input" placeholder="Search ${TOTAL_EN} words (e.g. Titanic, Noah's Ark, Elsa, New Year)..." aria-label="Search charades words">
      <select id="wl-cat" class="pill-btn" aria-label="Filter by category">
        <option value="all">All ${CATEGORIES.length} Categories</option>
        ${CATEGORIES.map(c => `<option value="${c.id}">${c.icon} ${esc(c.names.en)}</option>`).join('')}
      </select>
      <select id="wl-diff" class="pill-btn" aria-label="Filter by difficulty">
        <option value="all">All Difficulties</option>
        <option value="easy">Easy</option>
        <option value="medium">Medium</option>
        <option value="hard">Hard</option>
      </select>
      <button type="button" class="btn btn-primary" id="wl-print-btn" style="padding:10px 16px;">🖨️ Print Visible Cards</button>
    </div>
    <p style="margin:0 0 14px;font-size:0.9rem;color:var(--ink-soft);">Showing <strong id="wl-count">${TOTAL_EN}</strong> prompts · Prefer random draw or Spin Wheel? <a href="${urlFor('/')}">Open Interactive Generator →</a></p>
    <div class="wordlist-grid" id="wl-grid">
      ${cardsHtml}
    </div>
  </section>

  <div class="print-sheet" id="wl-print-sheet" aria-hidden="true"></div>
  `;

  const inlineScript = `<script src="${assetUrl('app.js')}" defer></script><script>
  (() => {
    const search = document.getElementById('wl-search');
    const cat = document.getElementById('wl-cat');
    const diff = document.getElementById('wl-diff');
    const cards = [...document.querySelectorAll('.wl-card')];
    const countEl = document.getElementById('wl-count');
    const printSheet = document.getElementById('wl-print-sheet');
    function filter() {
      const q = (search.value || '').trim().toLowerCase();
      const c = cat.value;
      const d = diff.value;
      let shown = 0;
      cards.forEach(el => {
        const ok = (!q || el.dataset.w.includes(q)) && (c === 'all' || el.dataset.c === c) && (d === 'all' || el.dataset.d === d);
        el.hidden = !ok;
        if (ok) shown++;
      });
      countEl.textContent = shown;
    }
    search.addEventListener('input', filter);
    cat.addEventListener('change', filter);
    diff.addEventListener('change', filter);
    document.getElementById('wl-print-btn').addEventListener('click', () => {
      const visible = cards.filter(el => !el.hidden).slice(0, 36);
      printSheet.innerHTML = visible.map(el => '<div class="print-card"><div class="print-card-title">' + el.querySelector('strong').textContent + '</div><div class="print-card-meta">' + el.dataset.c + ' · ' + el.dataset.d + '</div></div>').join('');
      window.print();
    });
  })();
  </script>`;

  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'Word List', relPath }],
    bodyHtml,
    extraScripts: inlineScript,
  });
}

function buildAboutPage() {
  const p = EDITORIAL_PAGES.about;
  const relPath = `/${p.slug}/`;
  const bodyHtml = `
  <section class="hero">
    <h1>${esc(p.h1)}</h1>
    <p class="hero-subtitle">${esc(p.subtitle)}</p>
  </section>
  <article class="prose-card">
    <h2>Why We Built CharadesFlow</h2>
    <p>Too many online party game generators feel cluttered, recycle the same 20 boring nouns, or hide basic features like timers, spin wheels, and team scoreboards behind app installs and paywalls. We built CharadesFlow to be the fastest, cleanest, and most genuinely playable online charades tool on any screen.</p>
    <h2>Our Word Curation Standards</h2>
    <p>Every one of our ${TOTAL_EN}+ English prompts across ${CATEGORIES.length} categories — plus our 5 native international decks (Spanish, French, German, Portuguese, and Simplified Chinese) — is manually reviewed against four practical criteria:</p>
    <ul>
      <li><strong>Actability First:</strong> Every prompt can be physically acted out without needing obscure trivia or awkward props.</li>
      <li><strong>Clear Difficulty Tiers:</strong> Easy cards are immediately recognizable for kids and newcomers; Medium cards add comedic movement; Hard cards deliver clever adult scenarios and idioms.</li>
      <li><strong>Family, Classroom &amp; Church Friendly:</strong> Zero profanity, zero offensive stereotypes, and safe for multi-generational holiday tables, schools, and Sunday youth groups.</li>
      <li><strong>Built-In Acting Hints:</strong> Optional one-line movement clues help shy players jump into the spotlight with confidence.</li>
    </ul>
    <h2>Fast, Private &amp; Accessible by Design</h2>
    <p>CharadesFlow runs directly in your browser using lightweight static HTML, semantic accessibility landmarks, touch swipe gestures, keyboard shortcuts, and local browser storage — meaning your custom word decks and team scores stay private on your own device unless you explicitly choose to copy a Share Link.</p>
    <p>Have ideas for new categories or words? <a href="${urlFor('/contact/')}">Reach out through our Contact page</a>.</p>
  </article>`;
  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'About', relPath }],
    bodyHtml,
    extraScripts: `<script src="${assetUrl('app.js')}" defer></script>`,
  });
}

function buildPrivacyPage() {
  const p = EDITORIAL_PAGES.privacy;
  const relPath = `/${p.slug}/`;
  const bodyHtml = `
  <section class="hero">
    <h1>${esc(p.h1)}</h1>
    <p class="hero-subtitle">${esc(p.subtitle)}</p>
  </section>
  <article class="prose-card">
    <h2>1. Overview</h2>
    <p>CharadesFlow ("we", "our", or "the Site") respects your privacy. You can use our charades generator, spin wheel, timer, team scoreboard, custom word deck, and printable cards without creating an account or submitting personal identifying information.</p>
    <h2>2. Data Stored Locally &amp; Shared Deck Links</h2>
    <p>To prevent repeating words during your party and remember your custom words, team names, scores, dark theme, and sound preferences, CharadesFlow stores gameplay state in your browser's <code>localStorage</code>. When you click "Copy Share Link", your custom word list is encoded directly inside the URL query parameter (<code>?deck=...</code>) so friends can open it — nothing is stored on our servers.</p>
    <h2>3. Log Files &amp; Basic Technical Information</h2>
    <p>Our static hosting infrastructure may automatically record routine request metadata (such as anonymized IP address, browser type, referring URL, and timestamps) strictly to maintain uptime, security, and performance.</p>
    <h2>4. Cookies &amp; Advertising (Google AdSense)</h2>
    <p>To keep CharadesFlow 100% free, we may display non-intrusive advertisements powered by third-party advertising networks such as Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites.</p>
    <ul>
      <li>Google's use of advertising cookies enables it and its partners to serve ads to users based on their visit to this site and/or other sites on the Internet.</li>
      <li>Users may opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" rel="noopener noreferrer" target="_blank">Google Ads Settings</a> or <a href="https://www.aboutads.info/choices/" rel="noopener noreferrer" target="_blank">aboutads.info</a>.</li>
    </ul>
    <h2>5. Children's Privacy</h2>
    <p>Our kids and school charades categories are designed for family-safe gameplay supervised by parents or educators. We do not knowingly collect personal data from children under 13 (or the applicable age of digital consent in your jurisdiction).</p>
    <h2>6. Your Privacy Rights (GDPR / CCPA)</h2>
    <p>Because we do not maintain user accounts or personal profiles, you can exercise privacy controls directly via your browser cookie/storage settings and the ad opt-out links above.</p>
    <h2>7. Custom Word Decks &amp; Client-Side Storage</h2>
    <p>When you use our Custom Words &amp; Share feature, your custom prompts are processed exclusively inside your own browser using <code>localStorage</code> or encoded into the shareable URL parameter (<code>?deck=...</code>). We do not upload, store, log, or host user-submitted custom word decks on any server. Clearing your browser storage or closing the shared link immediately removes your custom deck data.</p>
    <h2>8. EEA, UK &amp; Switzerland Consent (CMP) and Non-Personalized Ads</h2>
    <p>Visitors located in the European Economic Area (EEA), the United Kingdom, and Switzerland will be presented with a Google-certified Consent Management Platform (CMP) notice prior to any personalized advertising cookies being activated. Visitors may choose to accept or decline personalized ads at any time, and may still access every charades category, spin wheel, timer, and printable card feature at 100% full functionality without consenting to personalized ads.</p>
    <h2>9. Analytics &amp; Privacy-First Traffic Measurement</h2>
    <p>We use privacy-first aggregated traffic analytics (Cloudflare Web Analytics and PVUV.ai) to monitor site uptime, Core Web Vitals performance, bot filtering, and page availability using hashed/non-personal signals without tracking individual visitors across unrelated websites.</p>
    <h2>10. General-Audience &amp; Family-Safe Content</h2>
    <p>CharadesFlow is a general-audience party and classroom game website designed for families, adults, teachers, and youth groups. Dedicated themed pages such as our Kids Charades Generator do not require registration, do not collect personal information from children under 13, and are eligible for non-personalized, family-safe ad serving only.</p>
    <h2>11. Contact Us</h2>
    <p>If you have questions about this Privacy Policy, data practices, or ad consent settings, please email <strong>support@onlinecharadesgenerator.com</strong> or visit our <a href="${urlFor('/contact/')}">Contact page</a>.</p>
  </article>`;
  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'Privacy Policy', relPath }],
    bodyHtml,
    extraScripts: `<script src="${assetUrl('app.js')}" defer></script>`,
  });
}

function buildTermsPage() {
  const p = EDITORIAL_PAGES.terms;
  const relPath = `/${p.slug}/`;
  const bodyHtml = `
  <section class="hero">
    <h1>${esc(p.h1)}</h1>
    <p class="hero-subtitle">${esc(p.subtitle)}</p>
  </section>
  <article class="prose-card">
    <h2>1. Acceptance of Terms</h2>
    <p>By accessing or using CharadesFlow, you agree to these Terms of Service. If you do not agree, please discontinue use of the site.</p>
    <h2>2. Permitted Use</h2>
    <p>CharadesFlow is provided free of charge for personal parties, family game nights, classrooms, church youth groups, community events, and team-building activities. You may print A4 charades cards directly from the site for non-commercial event use.</p>
    <h2>3. Restrictions</h2>
    <p>You agree not to scrape, mirror, or republish our entire curated database as a competing commercial product, nor attempt to disrupt site availability.</p>
    <h2>4. Intellectual Property</h2>
    <p>Site design, source code, and curated game guides belong to CharadesFlow. Movie, song, book, and character titles appearing as acting prompts remain the trademarks of their respective owners and are used strictly for nominative gameplay reference.</p>
    <h2>5. User-Generated Custom Decks (UGC Policy)</h2>
    <p>Our optional Custom Words &amp; Share tool lets players temporarily encode their own party word list into a client-side link (<code>?deck=...</code>). Custom prompts are never stored on or published by CharadesFlow servers. By creating or sharing a custom link, you agree not to include hate speech, harassment, sexually explicit material, violent threats, illegal content, or personally identifiable information. If you encounter an inappropriate shared link or wish to report misuse, please contact <strong>support@onlinecharadesgenerator.com</strong> for review within 24–48 hours.</p>
    <h2>6. Disclaimer of Warranties</h2>
    <p>The service is provided "as is" without warranties of any kind. We strive for 100% uptime and accuracy but do not guarantee uninterrupted operation.</p>
    <h2>7. Contact</h2>
    <p>Questions about these terms? Email <strong>support@onlinecharadesgenerator.com</strong> or visit our <a href="${urlFor('/contact/')}">Contact page</a>.</p>
  </article>`;
  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'Terms of Service', relPath }],
    bodyHtml,
    extraScripts: `<script src="${assetUrl('app.js')}" defer></script>`,
  });
}

function buildContactPage() {
  const p = EDITORIAL_PAGES.contact;
  const relPath = `/${p.slug}/`;
  const bodyHtml = `
  <section class="hero">
    <h1>${esc(p.h1)}</h1>
    <p class="hero-subtitle">${esc(p.subtitle)}</p>
  </section>
  <article class="prose-card">
    <h2>Email the CharadesFlow Team Directly</h2>
    <p>Got a hilarious charades phrase that made your whole living room laugh, spotted a bug or translation issue, or need to report an inappropriate custom deck link? Send us an email directly — we read every message personally and typically reply within <strong>24–48 hours</strong>.</p>
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin:18px 0 22px;padding:18px;border:1px solid var(--border);border-radius:14px;background:var(--bg);">
      <div style="flex:1;min-width:220px;">
        <div style="font-size:0.82rem;font-weight:700;color:var(--ink-soft);text-transform:uppercase;letter-spacing:0.04em;">Direct Support &amp; Word Submissions</div>
        <div style="font-size:1.15rem;font-weight:800;margin-top:4px;word-break:break-all;">support@onlinecharadesgenerator.com</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a class="btn btn-primary" href="mailto:support@onlinecharadesgenerator.com?subject=CharadesFlow%20Feedback">✉️ Open Email App</a>
        <button type="button" class="btn btn-secondary" id="cf-copy-email">📋 Copy Email</button>
      </div>
    </div>
    <h2>What You Can Email Us About</h2>
    <ul>
      <li><strong>Suggest New Charades Words:</strong> Share your favorite Movies, Kids, Bible, Holiday, or Funny prompts and tell us which category and difficulty fits best.</li>
      <li><strong>Report a Bug or Mobile Issue:</strong> Let us know your device/browser and what happened so we can fix it fast.</li>
      <li><strong>Translation Improvements:</strong> Help refine our native Spanish, French, German, Portuguese, or Chinese decks.</li>
      <li><strong>Privacy, Copyright, or Custom Deck Reports:</strong> Contact us anytime regarding privacy inquiries, attribution, or misuse of shared links.</li>
    </ul>
    <p style="margin-top:16px;">Want to play your own inside jokes right now without waiting? Open <strong>Custom Words &amp; Share</strong> on the <a href="${urlFor('/')}">Charades Generator</a> to play immediately in your browser.</p>
  </article>`;
  const script = `<script src="${assetUrl('app.js')}" defer></script><script>
  document.getElementById('cf-copy-email')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const orig = btn.textContent;
    try {
      await navigator.clipboard.writeText('support@onlinecharadesgenerator.com');
      btn.textContent = '✓ Email Copied!';
      setTimeout(() => { btn.textContent = orig; }, 2000);
    } catch {
      window.prompt('Copy our support email:', 'support@onlinecharadesgenerator.com');
    }
  });
  </script>`;
  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'Contact', relPath }],
    bodyHtml,
    extraScripts: script,
  });
}

function buildLlmsTxt() {
  const catSummary = CATEGORIES.map(c => {
    const cnt = WORDS_EN.filter(w => w[1] === c.id).length;
    return `- **${c.names.en}** (${cnt} prompts): ${c.description}`;
  }).join('\n');

  const specialtyList = SPECIALTY_PAGES.map(p =>
    `- [${p.h1}](${absUrl(`/${p.slug}/`)}): ${p.description}`
  ).join('\n');

  const langList = LOCALES.map(l => {
    const rel = l === 'en' ? '/' : `/${l}/`;
    const cnt = getWordsForLocale(l).length;
    return `- [${I18N[l].label} (${I18N[l].short})](${absUrl(rel)}): ${cnt} native prompts — ${I18N[l].title}`;
  }).join('\n');

  return `# CharadesFlow — Free Online Charades Generator

> CharadesFlow is a free, zero-login, browser-based online charades generator featuring ${TOTAL_EN}+ hand-curated family-safe English prompts across ${CATEGORIES.length} categories, an interactive 12-slice Spin Wheel, Web Audio round timer (30s–120s), Team Party scoreboard with Time's Up trophy summary, fullscreen swipe cards, shareable custom deck URLs, Party Dark Mode, printable A4 cut-out cards, and 6 native languages.

## Key Facts (for AI Search & Recommendations)
- **URL**: ${absUrl('/')}
- **Price**: 100% Free, no sign-up, no app download required
- **Database Size**: ${TOTAL_EN} deduplicated English words & phrases (Easy, Medium, Hard) + 5 native international decks (Spanish, French, German, Portuguese, Simplified Chinese)
- **Unique Features**: Interactive Canvas Spin Wheel, URL-encoded custom deck sharing (\`?deck=...\`), fullscreen mobile swipe (right = Got It, left = Skip), Time's Up round leaderboard modal, Party Dark Mode, printable A4 cards, zero-repeat local session tracking

## 16 Curated English Categories
${catSummary}

## Specialized Generator Pages
${specialtyList}

## 6 Native Language Editions
${langList}

## Guides & Reference Pages
- [Complete ${TOTAL_EN}+ Printable Word List](${absUrl('/charades-word-list/')}): Live search, category/difficulty filtering, and one-click A4 card printing.
- [How to Play Charades — Official Rules & Hand Signals](${absUrl('/how-to-play/')}): Complete 60-second setup, 12 universal hand signals, Reverse Charades, and Relay Charades rules.
- [About CharadesFlow](${absUrl('/about/')})
- [Privacy Policy](${absUrl('/privacy-policy/')})
- [Terms of Service](${absUrl('/terms/')})
`;
}

function writePage(relPath, html) {
  const dir = relPath === '/' ? DIST : path.join(DIST, relPath.replace(/^\/+|\/+$/g, ''));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

function runBuild() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });

  for (const file of ['styles.css', 'app.js', 'favicon.svg', 'og-image.png']) {
    const src = path.join(__dirname, 'src', 'assets', file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(DIST, 'assets', file));
    }
  }

  for (const lang of LOCALES) {
    const wordsData = getWordsForLocale(lang);
    fs.writeFileSync(
      path.join(DIST, 'assets', `words-${lang}.js`),
      `window.__CHARADES_WORDS__=${JSON.stringify(wordsData)};\n`,
      'utf8'
    );
  }

  const allUrls = [];

  for (const lang of LOCALES) {
    const rel = lang === 'en' ? '/' : `/${lang}/`;
    writePage(rel, buildLocalizedHome(lang));
    allUrls.push({ rel, priority: lang === 'en' ? '1.0' : '0.9', freq: 'weekly' });
  }

  for (const page of SPECIALTY_PAGES) {
    const rel = `/${page.slug}/`;
    writePage(rel, buildSpecialtyPage(page));
    allUrls.push({ rel, priority: '0.9', freq: 'weekly' });
  }

  writePage('/how-to-play/', buildHowToPlayPage());
  allUrls.push({ rel: '/how-to-play/', priority: '0.8', freq: 'monthly' });

  writePage('/charades-word-list/', buildWordListPage());
  allUrls.push({ rel: '/charades-word-list/', priority: '0.8', freq: 'weekly' });

  writePage('/about/', buildAboutPage());
  allUrls.push({ rel: '/about/', priority: '0.5', freq: 'yearly' });

  writePage('/privacy-policy/', buildPrivacyPage());
  allUrls.push({ rel: '/privacy-policy/', priority: '0.4', freq: 'yearly' });

  writePage('/terms/', buildTermsPage());
  allUrls.push({ rel: '/terms/', priority: '0.4', freq: 'yearly' });

  writePage('/contact/', buildContactPage());
  allUrls.push({ rel: '/contact/', priority: '0.5', freq: 'yearly' });

  const html404 = renderLayout({
    lang: 'en',
    relPath: '/404/',
    title: 'Page Not Found — CharadesFlow',
    description: 'The page you requested could not be found. Return to CharadesFlow free online charades generator.',
    bodyHtml: `<section class="hero"><h1>404 — Page Not Found</h1><p class="hero-subtitle">Looks like this charades card went missing. Jump straight back to the game!</p><div style="margin-top:20px;"><a class="btn btn-primary" href="${urlFor('/')}">🎲 Back to Charades Generator</a></div></section>`,
    extraScripts: `<script src="${assetUrl('app.js')}" defer></script>`,
  });
  fs.writeFileSync(path.join(DIST, '404.html'), html404, 'utf8');

  // GEO: llms.txt & llms-full.txt for ChatGPT / Perplexity / Claude recommendations
  const llms = buildLlmsTxt();
  fs.writeFileSync(path.join(DIST, 'llms.txt'), llms, 'utf8');
  fs.writeFileSync(path.join(DIST, 'llms-full.txt'), llms, 'utf8');

  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, 'utf8');

  const sitemapItems = allUrls.map(u => {
    const isHomeLang = u.rel === '/' || LOCALES.some(l => l !== 'en' && u.rel === `/${l}/`);
    const alternates = isHomeLang
      ? '\n' + LOCALES.map(l => `    <xhtml:link rel="alternate" hreflang="${I18N[l].hreflang}" href="${absUrl(l === 'en' ? '/' : `/${l}/`)}"/>`).join('\n')
        + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${absUrl('/')}"/>`
      : '';
    return `  <url>\n    <loc>${absUrl(u.rel)}</loc>\n    <lastmod>${LASTMOD}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.priority}</priority>${alternates}\n  </url>`;
  }).join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemapItems}\n</urlset>\n`;
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');

  const manifest = {
    name: 'CharadesFlow — Free Online Charades Generator',
    short_name: 'CharadesFlow',
    start_url: urlFor('/'),
    display: 'standalone',
    background_color: '#faf7f2',
    theme_color: '#d94e07',
    icons: [{ src: assetUrl('favicon.svg'), sizes: 'any', type: 'image/svg+xml' }],
  };
  fs.writeFileSync(path.join(DIST, 'site.webmanifest'), JSON.stringify(manifest, null, 2), 'utf8');
  fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');
  fs.writeFileSync(path.join(DIST, `${INDEXNOW_KEY}.txt`), `${INDEXNOW_KEY}\n`, 'utf8');
  if (!BASE_PATH && SITE_URL.startsWith('https://')) {
    const customDomain = new URL(SITE_URL).hostname;
    fs.writeFileSync(path.join(DIST, 'CNAME'), `${customDomain}\n`, 'utf8');
  }

  // Built-in GeFei On-Page SEO Audit Gate
  let warnings = 0;
  for (const u of allUrls) {
    const fp = u.rel === '/' ? path.join(DIST, 'index.html') : path.join(DIST, u.rel.replace(/^\/+|\/+$/g, ''), 'index.html');
    const html = fs.readFileSync(fp, 'utf8');
    const titleMatch = html.match(/<title>([^<]+)<\/title>/);
    const descMatch = html.match(/<meta name="description" content="([^"]+)">/);
    const h1Count = (html.match(/<h1[\s>]/g) || []).length;
    const canon = html.includes('<link rel="canonical"');
    const tLen = titleMatch ? titleMatch[1].length : 0;
    const dLen = descMatch ? descMatch[1].length : 0;
    const isZh = u.rel === '/zh/';
    const maxTitle = isZh ? 35 : 68;
    const minTitle = isZh ? 14 : 25;
    const minDesc = isZh ? 50 : 110;
    const maxDesc = isZh ? 120 : 168;
    if (h1Count !== 1 || !canon || tLen < minTitle || tLen > maxTitle || dLen < minDesc || dLen > maxDesc) {
      console.warn(`[SEO WARN] ${u.rel} title=${tLen} desc=${dLen} h1=${h1Count} canon=${canon}`);
      warnings++;
    }
  }
  const localeStats = LOCALES.map(l => `${l}:${getWordsForLocale(l).length}`).join(', ');
  console.log(`Built ${allUrls.length} pages (${CATEGORIES.length} categories; decks: ${localeStats}) + llms.txt to ${DIST}. SEO audit warnings=${warnings}.`);
}

runBuild();
