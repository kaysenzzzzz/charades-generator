import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, WORDS_EN, LOCALIZED_PACKS } from './src/data/words.mjs';
import { LOCALES, I18N } from './src/data/i18n.mjs';
import { SPECIALTY_PAGES, EDITORIAL_PAGES } from './src/data/pages.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, 'dist');
const SITE_URL = (process.env.SITE_URL || 'https://kaysenzzzzz.github.io/charades-generator').replace(/\/+$/, '');
const BASE_PATH = (process.env.BASE_PATH ?? '/charades-generator').replace(/\/+$/, '');
const LASTMOD = '2026-12-26';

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

const ASSET_VER = '2';
function assetUrl(file) {
  const ver = /\.(js|css)$/.test(file) ? `?v=${ASSET_VER}` : '';
  return `${BASE_PATH}/assets/${file}${ver}`;
}

function absAssetUrl(file) {
  return `${SITE_URL}/assets/${file}`;
}

function getWordsForLocale(lang) {
  if (lang === 'en') {
    return WORDS_EN.map(([text, cat, diff, hint]) => ({ text, cat, diff, hint }));
  }
  const native = (LOCALIZED_PACKS[lang] || []).map(([text, cat, diff, hint]) => ({ text, cat, diff, hint }));
  const nativeSet = new Set(native.map(w => w.text.toLowerCase()));
  const fallback = WORDS_EN.filter(([text]) => !nativeSet.has(text.toLowerCase())).slice(0, 120)
    .map(([text, cat, diff, hint]) => ({ text, cat, diff, hint }));
  return [...native, ...fallback];
}

function getCategoriesForLocale(lang) {
  return CATEGORIES.map(c => ({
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
    return `  <link rel="alternate" hreflang="${l}" href="${absUrl(rel)}">`;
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
  const canonical = absUrl(relPath);
  const ogImage = absAssetUrl('og-image.png');

  const navLinks = [
    { href: urlFor(lang === 'en' ? '/' : `/${lang}/`), label: t.ui.nav.home, active: relPath === '/' || relPath === `/${lang}/` },
    { href: urlFor('/online-charades-generator/'), label: t.ui.nav.online, active: relPath === '/online-charades-generator/' },
    { href: urlFor('/kids-charades-generator/'), label: t.ui.nav.kids, active: relPath === '/kids-charades-generator/' },
    { href: urlFor('/movies-charades-generator/'), label: t.ui.nav.movies, active: relPath === '/movies-charades-generator/' },
    { href: urlFor('/holiday-new-year-charades/'), label: t.ui.nav.holiday, active: relPath === '/holiday-new-year-charades/' },
    { href: urlFor('/hard-charades-for-adults/'), label: t.ui.nav.adults, active: relPath === '/hard-charades-for-adults/' },
    { href: urlFor('/charades-word-list/'), label: t.ui.nav.wordList, active: relPath === '/charades-word-list/' },
    { href: urlFor('/how-to-play/'), label: t.ui.nav.howToPlay, active: relPath === '/how-to-play/' },
  ];

  const langLinks = LOCALES.map(l => {
    const href = urlFor(l === 'en' ? '/' : `/${l}/`);
    const active = l === lang ? 'active' : '';
    return `<a href="${href}" class="${active}" hreflang="${l}" lang="${l}">${I18N[l].short}</a>`;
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
<html lang="${esc(lang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="theme-color" content="#d94e07">
  <link rel="canonical" href="${canonical}">
${renderHreflang(isLocalizedHome)}
  <link rel="icon" type="image/svg+xml" href="${assetUrl('favicon.svg')}">
  <link rel="manifest" href="${BASE_PATH}/site.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="CharadesFlow">
  <meta property="og:locale" content="${esc(lang)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="CharadesFlow Free Online Charades Generator with Timer and Team Scoreboard">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${ogImage}">
  <link rel="stylesheet" href="${assetUrl('styles.css')}">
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
      <div class="lang-switcher" aria-label="Language switcher">
        ${langLinks}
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
            <li><a href="${urlFor('/online-charades-generator/')}">Online Charades Generator</a></li>
            <li><a href="${urlFor('/kids-charades-generator/')}">Kids Charades Generator</a></li>
            <li><a href="${urlFor('/movies-charades-generator/')}">Movie Charades Generator</a></li>
            <li><a href="${urlFor('/holiday-new-year-charades/')}">Holiday &amp; NYE 2027 Deck</a></li>
            <li><a href="${urlFor('/hard-charades-for-adults/')}">Hard Charades for Adults</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Resources &amp; Languages</h3>
          <ul>
            <li><a href="${urlFor('/charades-word-list/')}">560+ Printable Word List</a></li>
            <li><a href="${urlFor('/how-to-play/')}">How to Play Charades</a></li>
            <li><a href="${urlFor('/es/')}">Generador de Charadas (ES)</a></li>
            <li><a href="${urlFor('/fr/')}">Générateur de Mimes (FR)</a></li>
            <li><a href="${urlFor('/de/')}">Scharade Generator (DE)</a></li>
            <li><a href="${urlFor('/pt/')}">Gerador de Mímica (PT)</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>Site &amp; Legal</h3>
          <ul>
            <li><a href="${urlFor('/about/')}">${esc(t.ui.footer.about)}</a></li>
            <li><a href="${urlFor('/contact/')}">${esc(t.ui.footer.contact)}</a></li>
            <li><a href="${urlFor('/privacy-policy/')}">${esc(t.ui.footer.privacy)}</a></li>
            <li><a href="${urlFor('/terms/')}">${esc(t.ui.footer.terms)}</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© 2026 CharadesFlow. All rights reserved.</span>
        <span>Free browser-based party tool · Zero login required · Family-safe curated database</span>
      </div>
    </div>
  </footer>
  ${extraScripts}
</body>
</html>`;
}

function renderGeneratorWidget({ lang = 'en', defaultCategories = null, defaultDifficulty = 'all' }) {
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
    defaultCategories: defaultCategories || categories.map(c => c.id),
    defaultDifficulty,
  };

  return `
  <section class="app-shell" aria-label="Interactive Charades Generator">
    <div class="mode-bar">
      <div class="mode-tabs" role="tablist" aria-label="Game Mode">
        <button type="button" class="mode-tab active" data-mode="quick" role="tab" aria-selected="true">⚡ ${esc(ui.quickMode)}</button>
        <button type="button" class="mode-tab" data-mode="team" role="tab" aria-selected="false">🏆 ${esc(ui.teamMode)}</button>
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

      <div class="side-panel">
        <div class="panel-card">
          <h2 class="panel-title">
            <span>⏱ ${esc(ui.timerDuration)}</span>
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
        </div>
        <span style="font-size:0.82rem;color:var(--ink-soft);">Tip: Press <kbd>Space</kbd> for next word</span>
      </div>

      <div class="drawer-panel" id="cf-custom-drawer" hidden>
        <label for="cf-custom-textarea" class="filter-label" style="display:block;margin-bottom:8px;">${esc(ui.customDeck)}</label>
        <textarea id="cf-custom-textarea" placeholder="${esc(ui.customPlaceholder)}"></textarea>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="cf-custom-save" style="padding:8px 16px;font-size:0.9rem;">${esc(ui.saveCustom)}</button>
          <button type="button" class="btn btn-secondary" id="cf-custom-clear" style="padding:8px 14px;font-size:0.9rem;">${esc(ui.clearCustom)}</button>
        </div>
      </div>

      <div class="drawer-panel">
        <div class="filter-label" style="margin-bottom:8px;">${esc(ui.roundHistory)}</div>
        <div class="history-chips" id="cf-history-list"></div>
      </div>
    </div>
  </section>

  <!-- Fullscreen Party Card Overlay -->
  <div class="fullscreen-overlay" id="cf-fullscreen" hidden role="dialog" aria-modal="true" aria-label="Fullscreen Charades Card">
    <div class="fs-top">
      <div class="fs-timer" id="cf-fs-timer">1:00</div>
      <button type="button" class="btn btn-secondary" id="cf-fs-close">✕ ${esc(ui.exitFullscreen)}</button>
    </div>
    <div>
      <p class="fs-word" id="cf-fs-word"></p>
      <div class="fs-meta" id="cf-fs-meta"></div>
    </div>
    <div class="fs-actions">
      <button type="button" class="btn btn-success" id="cf-fs-gotit">✓ ${esc(ui.gotIt)}</button>
      <button type="button" class="btn btn-secondary" id="cf-fs-skip">→ ${esc(ui.skip)}</button>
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

  // Build SSR category sample previews so search engines index rich real words immediately
  const sampleBoxes = categories.slice(0, 8).map(c => {
    const picks = words.filter(w => w.cat === c.id).slice(0, 6);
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
      <a class="info-card mode-link-card" href="${urlFor('/online-charades-generator/')}">
        <div><h3>🌐 Online Charades Generator</h3><p>Pre-tuned for Zoom, FaceTime, Discord, and living room browser play with audio alerts.</p></div>
        <span class="mode-link-cta">Open Online Mode →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/kids-charades-generator/')}">
        <div><h3>🎈 Kids Charades Generator</h3><p>Family-safe, easy-to-act animals and fun actions for ages 5–12 with acting hints.</p></div>
        <span class="mode-link-cta">Open Kids Deck →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/movies-charades-generator/')}">
        <div><h3>🎬 Movie Charades Generator</h3><p>60+ iconic movies and binge-worthy TV shows sorted from Easy classics to Hard cinephile picks.</p></div>
        <span class="mode-link-cta">Open Movie Deck →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/holiday-new-year-charades/')}">
        <div><h3>🎉 Holiday &amp; New Year 2027</h3><p>Christmas traditions, winter laughs, and New Year Eve midnight countdown party prompts.</p></div>
        <span class="mode-link-cta">Open Holiday Deck →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/hard-charades-for-adults/')}">
        <div><h3>🧠 Hard Charades for Adults</h3><p>Hilarious relatable struggles, idioms, and brain-teasing phrases for seasoned groups.</p></div>
        <span class="mode-link-cta">Open Hard Mode →</span>
      </a>
      <a class="info-card mode-link-card" href="${urlFor('/charades-word-list/')}">
        <div><h3>🖨️ 560+ Printable Word List</h3><p>Browse every word by category and difficulty, copy lists, or print neat A4 game cards.</p></div>
        <span class="mode-link-cta">Browse Full List →</span>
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
  </section>

  <section class="content-section" aria-labelledby="scenarios-heading">
    <div class="section-header">
      <h2 id="scenarios-heading">Charades Generator Tips for Every Party &amp; Crowd Size</h2>
      <p>Tailor your charades generator settings to match your guests, room layout, and energy level.</p>
    </div>
    <div class="card-grid-2">
      <article class="info-card">
        <h3>🏡 Family Game Night &amp; Mixed Ages (4–10 Players)</h3>
        <p>When grandparents, parents, and kids play together, select Kids Friendly, Animals, Everyday Actions, and Food &amp; Cooking with Easy or Medium difficulty. Set the round timer to 90 seconds so younger actors have plenty of breathing room, and turn on Show Acting Hint whenever a child wants a gentle physical clue without giving away the answer. Pairing an adult with a younger child as a two-person mime team keeps everyone laughing and involved from the very first turn.</p>
      </article>
      <article class="info-card">
        <h3>🥂 New Year Eve &amp; Adult House Parties (6–16 Players)</h3>
        <p>For lively evening gatherings and holiday countdowns, switch to Team Party Mode with 2 to 4 teams and combine Movies &amp; TV, Holidays &amp; New Year, and Hard &amp; Funny prompts. A crisp 60-second timer with audio beeps builds instant suspense as the final five seconds tick down. Add five or ten custom inside jokes from your friend group using the Custom Words drawer so surprise prompts appear throughout the night.</p>
      </article>
      <article class="info-card">
        <h3>💻 Remote Zoom, Discord &amp; Office Team Building</h3>
        <p>Running a virtual icebreaker takes less than a minute with our online charades generator. Ask the active player to pin their camera, mute their microphone to avoid accidental hints, and pull up Fullscreen Card mode on a phone beside their monitor. Teammates shout guesses or type rapidly in chat while the host tracks points on the live scoreboard — no extra browser extensions, logins, or paid subscriptions required.</p>
      </article>
      <article class="info-card">
        <h3>🏫 Classrooms, ESL Practice &amp; Screen-Free Events</h3>
        <p>Teachers and ESL instructors use charades to reinforce action verbs, professions, everyday objects, and descriptive vocabulary through total physical response. Click Print A4 Cards to export a clean, dashed cut-out grid of 24 randomized prompts ready for small-group stations, summer camps, or rainy-day classroom brain breaks.</p>
      </article>
    </div>
    <figure style="margin:20px 0 0;background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:14px;text-align:center;">
      <img src="${assetUrl('og-image.png')}" alt="CharadesFlow free online charades generator interface preview with random word card and 60 second round timer" width="1200" height="630" loading="lazy" style="border-radius:12px;margin:0 auto;max-width:760px;width:100%;height:auto;">
      <figcaption style="margin-top:8px;font-size:0.86rem;color:var(--ink-soft);">CharadesFlow free online charades generator featuring curated categories, acting hints, audio round timer, and live team scoreboard.</figcaption>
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
      makeWebAppSchema({ name: `${t.siteName} — ${t.h1}`, description: t.description, url: absUrl(relPath), lang }),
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

  const siblingLinks = SPECIALTY_PAGES.filter(p => p.slug !== page.slug).map(p => `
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
      <p>Every prompt is ready to draw above or print onto A4 cut-out cards.</p>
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
    <p>Charades is one of the oldest and most universal parlor games in the world because it needs zero equipment. Divide players into two or more roughly equal teams (4 to 16 people is the sweet spot). Open our <a href="${urlFor('/')}">free Charades Generator</a> on any phone or tablet, choose your categories and difficulty, and pick a round timer (60 seconds is the classic default).</p>

    <h2>2. Basic Turn Rules</h2>
    <ol>
      <li><strong>Select an Actor:</strong> One player from Team A steps forward and views the secret word or phrase privately (or uses Fullscreen Card mode).</li>
      <li><strong>Start the Clock:</strong> Once the actor nods ready, start the timer. The actor may not speak, whisper, mouth letters, or make sound effects.</li>
      <li><strong>Use Standard Hand Signals:</strong> Before miming the idea, show the category (such as cranking an old film camera for Movies) and hold up fingers to indicate the total number of words.</li>
      <li><strong>Guess Out Loud:</strong> Teammates shout as many guesses as they want while the clock runs. When a teammate says the exact phrase, tap <strong>Got It (+1)</strong> and immediately act out the next prompt until time expires — or play one prompt per turn for classic tournament rules.</li>
      <li><strong>Alternate Teams:</strong> After the buzzer sounds, pass the turn to Team B. Play 3 to 5 rounds per team; highest total score wins!</li>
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
      <li><strong>Reverse Charades:</strong> Flip the script! The entire team acts out the prompt together while just one player tries to guess. Hilarious for <a href="${urlFor('/hard-charades-for-adults/')}">Hard Adult Charades</a> and large holiday gatherings.</li>
      <li><strong>Relay Charades (Telephone Charades):</strong> Line up 5 players facing away. Only Player 1 sees the word and mimes it to Player 2, who passes their interpretation silently down the line until Player 5 guesses.</li>
      <li><strong>Speed Round (30 Seconds):</strong> Set our timer to 30 seconds and see how many <a href="${urlFor('/kids-charades-generator/')}">Easy prompts</a> one actor can clear before the buzzer.</li>
      <li><strong>Three-Round Fishbowl:</strong> Reuse the same 25 words across three rounds — Round 1 Taboo (describe with words), Round 2 Classic Charades (silent acting), Round 3 One-Word Clue only!</li>
    </ul>

    <div style="margin-top:24px;display:flex;gap:12px;flex-wrap:wrap;">
      <a class="btn btn-primary" href="${urlFor('/')}">🎲 Launch Charades Generator Now</a>
      <a class="btn btn-secondary" href="${urlFor('/charades-word-list/')}">📋 Browse 560+ Word List</a>
    </div>
  </article>

  ${renderFaqSection('Charades Rules FAQ', faqs)}
  `;

  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [
      { name: 'Charades Generator', relPath: '/' },
      { name: 'How to Play', relPath },
    ],
    jsonLdList: [makeFaqSchema(faqs)],
    bodyHtml,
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
    <div class="hero-badge">${WORDS_EN.length} Hand-Curated Words · Free to Print</div>
    <h1>${esc(p.h1)}</h1>
    <p class="hero-subtitle">${esc(p.subtitle)}</p>
  </section>

  <section class="app-shell">
    <div class="wordlist-controls">
      <input type="search" id="wl-search" class="search-input" placeholder="Search 560+ words (e.g. Titanic, dinosaur, New Year)..." aria-label="Search charades words">
      <select id="wl-cat" class="pill-btn" aria-label="Filter by category">
        <option value="all">All 10 Categories</option>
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
    <p style="margin:0 0 14px;font-size:0.9rem;color:var(--ink-soft);">Showing <strong id="wl-count">${WORDS_EN.length}</strong> prompts · Prefer random draw with timer? <a href="${urlFor('/')}">Open Interactive Generator →</a></p>
    <div class="wordlist-grid" id="wl-grid">
      ${cardsHtml}
    </div>
  </section>

  <div class="print-sheet" id="wl-print-sheet" aria-hidden="true"></div>
  `;

  const inlineScript = `<script>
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
    breadcrumbs: [
      { name: 'Charades Generator', relPath: '/' },
      { name: 'Word List', relPath },
    ],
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
    <p>Too many online party game generators feel cluttered, recycle the same 20 boring nouns, or hide basic features like timers and team scoreboards behind paywalls and app downloads. We built CharadesFlow to be the fastest, cleanest, and most genuinely playable online charades tool on any screen.</p>
    <h2>Our Word Curation Standards</h2>
    <p>Every one of our ${WORDS_EN.length}+ English prompts and native multilingual packs (Spanish, French, German, and Portuguese) is manually reviewed against four practical criteria:</p>
    <ul>
      <li><strong>Actability First:</strong> Every prompt can be physically acted out without needing obscure trivia or awkward props.</li>
      <li><strong>Clear Difficulty Tiers:</strong> Easy cards are immediately recognizable for kids and newcomers; Medium cards add comedic movement; Hard cards deliver clever adult scenarios and idioms.</li>
      <li><strong>Family &amp; Classroom Friendly:</strong> Zero profanity, zero offensive stereotypes, and safe for multi-generational holiday tables and school events.</li>
      <li><strong>Built-In Acting Hints:</strong> Optional one-line movement clues help shy players jump into the spotlight with confidence.</li>
    </ul>
    <h2>Fast, Private &amp; Accessible by Design</h2>
    <p>CharadesFlow runs directly in your browser using lightweight static HTML, semantic accessibility landmarks, keyboard shortcuts, and local browser storage — meaning your custom word decks and team scores stay on your own device.</p>
    <p>Have ideas for new categories or words? <a href="${urlFor('/contact/')}">Reach out through our Contact page</a>.</p>
  </article>`;
  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'About', relPath }],
    bodyHtml,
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
    <p>CharadesFlow ("we", "our", or "the Site") respects your privacy. You can use our charades generator, timer, team scoreboard, custom word deck, and printable cards without creating an account or submitting personal identifying information.</p>

    <h2>2. Data Stored Locally on Your Device</h2>
    <p>To prevent repeating words during your party and remember your custom words, team names, scores, and sound preferences, CharadesFlow stores gameplay state in your browser's <code>localStorage</code>. This data stays strictly on your device and is never uploaded to our servers. You can clear it at any time via your browser settings or the Reset / Reshuffle buttons.</p>

    <h2>3. Log Files &amp; Basic Technical Information</h2>
    <p>Like standard web hosting providers, our static hosting infrastructure may automatically record routine request metadata (such as anonymized IP address, browser type, referring URL, and timestamps) strictly to maintain uptime, security, and performance.</p>

    <h2>4. Cookies &amp; Advertising (Google AdSense)</h2>
    <p>To keep CharadesFlow 100% free, we may display non-intrusive advertisements powered by third-party advertising networks such as Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites.</p>
    <ul>
      <li>Google's use of advertising cookies enables it and its partners to serve ads to users based on their visit to this site and/or other sites on the Internet.</li>
      <li>Users may opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" rel="noopener noreferrer" target="_blank">Google Ads Settings</a> or <a href="https://www.aboutads.info/choices/" rel="noopener noreferrer" target="_blank">aboutads.info</a>.</li>
    </ul>

    <h2>5. Children's Privacy</h2>
    <p>Our kids charades category is designed for family-safe gameplay supervised by parents or educators. We do not knowingly collect personal data from children under 13 (or the applicable age of digital consent in your jurisdiction).</p>

    <h2>6. Your Privacy Rights (GDPR / CCPA)</h2>
    <p>Depending on your region, you may have the right to request access to, deletion of, or opt-out of certain data processing practices. Because we do not maintain user accounts or store personal profiles, most privacy controls can be exercised directly through your browser cookie settings and the ad opt-out links above.</p>

    <h2>7. Contact Us</h2>
    <p>If you have questions about this Privacy Policy, please reach out via our <a href="${urlFor('/contact/')}">Contact page</a>.</p>
  </article>`;
  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'Privacy Policy', relPath }],
    bodyHtml,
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
    <p>CharadesFlow is provided free of charge for personal parties, family game nights, classrooms, community events, and team-building activities. You may print A4 charades cards directly from the site for non-commercial event use.</p>
    <h2>3. Restrictions</h2>
    <p>You agree not to scrape, mirror, or republish our entire curated database as a competing commercial product, nor attempt to disrupt site availability.</p>
    <h2>4. Intellectual Property</h2>
    <p>Site design, source code, and curated game guides belong to CharadesFlow. Movie titles and public cultural references appearing as acting prompts remain the trademarks of their respective owners and are used strictly for nominative gameplay reference.</p>
    <h2>5. Disclaimer of Warranties</h2>
    <p>The service is provided "as is" without warranties of any kind. We strive for 100% uptime and accuracy but do not guarantee uninterrupted operation.</p>
    <h2>6. Contact</h2>
    <p>Questions about these terms? Visit our <a href="${urlFor('/contact/')}">Contact page</a>.</p>
  </article>`;
  return renderLayout({
    lang: 'en',
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'Terms of Service', relPath }],
    bodyHtml,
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
    <h2>Send Feedback or Suggest Charades Words</h2>
    <p>Got a hilarious phrase that made your whole living room laugh, spotted a typo, or want us to add a new language pack? Send us a note below or email <strong>hello@charadesflow.example</strong> (placeholder contact — replace with your custom domain email before AdSense submission).</p>
    <form class="form-grid" id="cf-contact-form">
      <div class="form-field">
        <label for="c-name">Your Name</label>
        <input id="c-name" name="name" type="text" required placeholder="Alex">
      </div>
      <div class="form-field">
        <label for="c-topic">Topic</label>
        <select id="c-topic" name="topic">
          <option value="word">Suggest New Charades Words</option>
          <option value="bug">Report a Bug or Issue</option>
          <option value="lang">Translation / Language Request</option>
          <option value="general">General Inquiry</option>
        </select>
      </div>
      <div class="form-field">
        <label for="c-msg">Message or Suggested Words</label>
        <textarea id="c-msg" name="message" rows="5" required placeholder="Share your charades ideas or feedback..."></textarea>
      </div>
      <div>
        <button type="submit" class="btn btn-primary">Send Feedback</button>
      </div>
      <p id="cf-contact-status" role="status" style="margin:0;color:var(--success);font-weight:700;" hidden></p>
    </form>
  </article>`;
  const script = `<script>
  document.getElementById('cf-contact-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const st = document.getElementById('cf-contact-status');
    st.textContent = '✓ Thank you! Your suggestion has been noted locally. Tip: You can also paste custom words directly into the Custom Words drawer on the generator right now!';
    st.hidden = false;
    e.target.reset();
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

function writePage(relPath, html) {
  const dir = relPath === '/' ? DIST : path.join(DIST, relPath.replace(/^\/+|\/+$/g, ''));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

function runBuild() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });

  // Copy static assets
  for (const file of ['styles.css', 'app.js', 'favicon.svg', 'og-image.png']) {
    const src = path.join(__dirname, 'src', 'assets', file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(DIST, 'assets', file));
    }
  }

  // Emit external word deck scripts to keep HTML lean & fast
  for (const lang of LOCALES) {
    const wordsData = getWordsForLocale(lang);
    fs.writeFileSync(
      path.join(DIST, 'assets', `words-${lang}.js`),
      `window.__CHARADES_WORDS__=${JSON.stringify(wordsData)};\n`,
      'utf8'
    );
  }

  const allUrls = [];

  // 1. Localized Homes (EN + ES/FR/DE/PT)
  for (const lang of LOCALES) {
    const rel = lang === 'en' ? '/' : `/${lang}/`;
    writePage(rel, buildLocalizedHome(lang));
    allUrls.push({ rel, priority: lang === 'en' ? '1.0' : '0.9', freq: 'weekly' });
  }

  // 2. Specialty Long-Tail SEO Pages
  for (const page of SPECIALTY_PAGES) {
    const rel = `/${page.slug}/`;
    writePage(rel, buildSpecialtyPage(page));
    allUrls.push({ rel, priority: '0.9', freq: 'weekly' });
  }

  // 3. Editorial & AdSense Policy Pages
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

  // 4. Custom 404 Page
  const html404 = renderLayout({
    lang: 'en',
    relPath: '/404/',
    title: 'Page Not Found — CharadesFlow',
    description: 'The page you requested could not be found. Return to CharadesFlow free online charades generator.',
    bodyHtml: `<section class="hero"><h1>404 — Page Not Found</h1><p class="hero-subtitle">Looks like this charades card went missing. Jump straight back to the game!</p><div style="margin-top:20px;"><a class="btn btn-primary" href="${urlFor('/')}">🎲 Back to Charades Generator</a></div></section>`,
  });
  fs.writeFileSync(path.join(DIST, '404.html'), html404, 'utf8');

  // 5. robots.txt
  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, 'utf8');

  // 6. sitemap.xml (with xhtml:link hreflang for localized homes)
  const sitemapItems = allUrls.map(u => {
    const isHomeLang = u.rel === '/' || LOCALES.some(l => l !== 'en' && u.rel === `/${l}/`);
    const alternates = isHomeLang
      ? '\n' + LOCALES.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="${absUrl(l === 'en' ? '/' : `/${l}/`)}"/>`).join('\n')
        + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${absUrl('/')}"/>`
      : '';
    return `  <url>\n    <loc>${absUrl(u.rel)}</loc>\n    <lastmod>${LASTMOD}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.priority}</priority>${alternates}\n  </url>`;
  }).join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemapItems}\n</urlset>\n`;
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');

  // 7. site.webmanifest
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

  // 8. .nojekyll for GitHub Pages
  fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');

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
    if (h1Count !== 1 || !canon || tLen < 25 || tLen > 68 || dLen < 110 || dLen > 168) {
      console.warn(`[SEO WARN] ${u.rel} title=${tLen} desc=${dLen} h1=${h1Count} canon=${canon}`);
      warnings++;
    }
  }
  console.log(`Built ${allUrls.length} pages (${WORDS_EN.length} EN words + 4 localized packs) to ${DIST}. SITE_URL=${SITE_URL}. SEO audit warnings=${warnings}.`);
}

runBuild();
