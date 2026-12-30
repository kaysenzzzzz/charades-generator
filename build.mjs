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
const LASTMOD = '2026-12-28';
const ASSET_VER = '9';
const INDEXNOW_KEY = 'c8f4a2e9b1d7403e8a5c6f2d9b4e1a73';
const TOTAL_EN = WORDS_EN.length;
const TOTAL = TOTAL_EN.toLocaleString('en-US');
const MAIL = 'support@onlinecharadesgenerator.com';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

/** Line icons, drawn in the text colour. */
const ICONS = {
  quick: '<rect x="4" y="6" width="11" height="15" rx="2.5"/><path d="M9 3h8.500a2.500 2.500 0 0 1 2.500 2.500V17"/>',
  wheel: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9"/>',
  team: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 4.500 3.300 4.800M17 6h3c0 3-1 4.500-3.300 4.800M12 14v4M8 21h8"/>',
  theme: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17a8.500 8.500 0 0 0 0-17z" fill="currentColor"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M9 7l-5 5 5 5M4 12h11a5 5 0 0 1 0 10h-2" transform="translate(0 -3)"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.500-5.800M4 3.500V8h4.500"/>',
  timer: '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 9.500v4l2.500 1.500M9.500 2.500h5"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2.500"/><path d="M16 8V5.500A2.500 2.500 0 0 0 13.500 3h-7A2.500 2.500 0 0 0 4 5.500v9A2.500 2.500 0 0 0 6.500 17H8"/>',
  print: '<path d="M7 8V3h10v5M7 17H4.500V8h15v9H17M7 14h10v7H7z"/>',
  pencil: '<path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19z"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path class="waves" d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/><path class="cross" d="M16 9.500l5 5M21 9.500l-5 5"/>',
  shuffle: '<path d="M3 7h3.500c5 0 5.500 10 10.500 10h4M3 17h3.500c2 0 3.200-1.600 4.200-3.500M14 8.300c.9-.8 1.800-1.300 3-1.300h4M18.500 4L21.500 7l-3 3M18.500 14l3 3-3 3"/>',
};
const ico = name => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name].replace(/(\.\d)00/g, '$1')}</svg>`;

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

/** English pages link to the topic pages. Other languages stay on their own page and open a mode or topic there. */
function navLinks(lang) {
  const { nav, teamMode } = I18N[lang].ui;
  if (lang === 'en') {
    return [
      ['/', nav.home], ['/charades-wheel/', nav.wheel], ['/kids-charades-generator/', nav.kids], ['/movies-charades-generator/', nav.movies],
      ['/disney-cartoon-charades/', nav.disney], ['/holiday-new-year-charades/', nav.holiday], ['/bible-charades-generator/', nav.bible],
      ['/charades-word-list/', nav.wordList], ['/how-to-play/', nav.howToPlay],
    ].map(([rel, label]) => ({ rel, href: urlFor(rel), label }));
  }
  const home = urlFor(`/${lang}/`), topics = getCategoriesForLocale(lang).map(c => c.id);
  return [
    { rel: `/${lang}/`, href: home, label: nav.home },
    { href: `${home}#wheel`, label: nav.wheel }, { href: `${home}#team`, label: teamMode },
    ...[['kids', nav.kids], ['movies', nav.movies], ['disney', nav.disney], ['holidays', nav.holiday]].filter(([id]) => topics.includes(id)).map(([id, label]) => ({ href: `${home}#${id}`, label })),
    { href: `${home}#how`, label: nav.howToPlay },
  ];
}

const DECK_LINKS = [
  ['/', 'Charades Generator'], ['/charades-wheel/', 'Charades Spin Wheel'], ['/online-charades-generator/', 'Charades Game Generator'],
  ['/kids-charades-generator/', 'Kids Charades Generator'], ['/movies-charades-generator/', 'Movie Charades Generator'], ['/disney-cartoon-charades/', 'Disney & Cartoon Charades'],
  ['/songs-books-charades/', 'Songs & Books Charades'], ['/bible-charades-generator/', 'Bible Charades Generator'], ['/holiday-new-year-charades/', 'Christmas & New Year Charades'],
  ['/hard-charades-for-adults/', 'Hard Charades for Adults'], ['/funny-charades-words/', 'Funny Charades Words'], ['/animal-charades-generator/', 'Animal Charades Generator'],
  ['/action-charades-words/', 'Action Charades Words'], ['/printable-charades-cards/', 'Printable Charades Cards'], ['/zoom-charades-generator/', 'Zoom Virtual Charades'],
  ['/esl-charades-for-teachers/', 'ESL Classroom Charades'],
];

function renderLayout({
  lang = 'en',
  relPath = '/',
  title,
  description,
  isLocalizedHome = false,
  breadcrumbs = [],
  jsonLdList = [],
  tableHtml = '',
  bodyHtml = '',
  extraScripts = `<script src="${assetUrl('app.js')}" defer></script>`,
}) {
  const t = I18N[lang];
  const htmlLang = t.lang || lang;
  const canonical = absUrl(relPath);
  const ogImage = absAssetUrl('og-image.png');
  const home = urlFor(lang === 'en' ? '/' : `/${lang}/`);
  const brand = `<a class="brand" href="${home}"><img src="${assetUrl('favicon.svg')}" alt="" width="36" height="36"><span>CharadesFlow</span></a>`;
  const inEnglish = lang === 'en' ? '' : ' lang="en" hreflang="en"';

  const breadcrumbSchema = breadcrumbs.length > 1 ? [{
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, item: absUrl(b.relPath) })),
  }] : [];
  const schemaScripts = [...jsonLdList, ...breadcrumbSchema].map(obj => `  <script type="application/ld+json">${JSON.stringify(obj)}</script>`).join('\n');
  const crumbs = breadcrumbs.length > 1 ? `
      <nav class="crumbs shell" aria-label="Breadcrumb"><ol>${breadcrumbs.map((b, i) => i === breadcrumbs.length - 1
        ? `<li aria-current="page">${esc(b.name)}</li>`
        : `<li><a href="${urlFor(b.relPath)}">${esc(b.name)}</a></li>`).join('')}</ol></nav>` : '';

  return `<!doctype html>
<html lang="${esc(htmlLang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="CharadesFlow">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="theme-color" content="#ffd43b">
  <link rel="canonical" href="${canonical}">
${renderHreflang(isLocalizedHome)}
  <link rel="icon" type="image/svg+xml" href="${assetUrl('favicon.svg')}">
  <link rel="apple-touch-icon" href="${assetUrl('touch-icon.png')}">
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
  <meta property="og:image:alt" content="CharadesFlow, Free Online Charades Generator. A pink charades card reads: Walking a giant invisible dog.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${ogImage}">
  <link rel="preload" href="${assetUrl('party-800.woff2')}" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${assetUrl('styles.css')}">
  <script>(function(d){var t;try{t=localStorage.getItem('charadesflow_theme_v1')}catch(e){}d.dataset.theme=t==='dark'||t==='light'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'})(document.documentElement)</script>
  <script defer src="https://www.pvuv.ai/f.js" data-site="5yCapraE" data-api="https://in.pvuv.ai" data-sensors="off"></script>
${schemaScripts}
</head>
<body>
  <a class="skip" href="#main-content">${esc(t.ui.skipLink)}</a>
  <header class="top">
    <div class="shell">
      ${brand}
      <nav id="cf-nav" aria-label="${esc(t.ui.menu)}">
        <div class="links">${navLinks(lang).map(n => `<a href="${n.href}"${n.rel === relPath ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`).join('')}</div>
        <div class="langs" role="group" aria-label="${esc(t.ui.language)}">${LOCALES.map(l => `<a href="${urlFor(l === 'en' ? '/' : `/${l}/`)}" hreflang="${I18N[l].hreflang}" lang="${I18N[l].lang}" aria-label="${esc(I18N[l].label)}"${l === lang ? ' aria-current="true"' : ''}>${I18N[l].short}</a>`).join('')}</div>
      </nav>
      <button type="button" class="icon-btn" id="cf-theme" aria-pressed="false" aria-label="${esc(t.ui.dark)}">${ico('theme')}</button>
      <button type="button" class="icon-btn" id="cf-menu" aria-expanded="false" aria-controls="cf-nav" aria-label="${esc(t.ui.menu)}">${ico('menu')}</button>
    </div>
  </header>
  <main id="main-content">
    <div class="table">
      ${tableHtml}${crumbs}
    </div>
    ${bodyHtml}
  </main>
  <footer class="foot">
    <div class="shell">
      <div class="about">${brand}<p>${esc(t.ui.footer.tagline)}</p></div>
      <div class="decks"><h2>${esc(t.ui.footerHeads[0])}</h2><ul>${DECK_LINKS.map(([rel, label]) => `<li><a href="${urlFor(rel)}"${inEnglish}>${esc(label)}</a></li>`).join('')}</ul></div>
      <div><h2>${esc(t.ui.footerHeads[1])}</h2><ul>
        <li><a href="${urlFor('/charades-word-list/')}"${inEnglish}>1,000+ Charades Word List</a></li>
        <li><a href="${urlFor('/how-to-play/')}"${inEnglish}>How to Play Charades</a></li>
        ${LOCALES.filter(l => l !== 'en').map(l => `<li><a href="${urlFor(`/${l}/`)}" hreflang="${I18N[l].hreflang}" lang="${I18N[l].lang}">${esc(I18N[l].h1)}</a></li>`).join('\n        ')}
      </ul></div>
      <div><h2>${esc(t.ui.footerHeads[2])}</h2><ul>
        ${[['/about/', 'about'], ['/contact/', 'contact'], ['/privacy-policy/', 'privacy'], ['/terms/', 'terms']].map(([rel, k]) => `<li><a href="${urlFor(rel)}"${lang === 'en' ? '' : ' hreflang="en"'}>${esc(t.ui.footer[k])}</a></li>`).join('')}
        <li><a href="${BASE_PATH}/llms.txt">llms.txt</a></li>
      </ul></div>
      <p class="copyright">© 2026 CharadesFlow</p>
    </div>
  </footer>
  ${extraScripts}
</body>
</html>`;
}

/** Title above, the game right below it. On phones the subtitle moves under the game, so the first card is on the first screen. */
const table = (h1, subtitle, game = '') => `<div class="shell title"><h1>${esc(h1)}</h1></div>
      ${game}
      <p class="shell sub">${esc(subtitle)}</p>`;

function renderGame({ lang = 'en', relPath, defaultMode = 'quick', defaultCategories = 'all', defaultDifficulty = 'all' }) {
  const { nav, footer, footerHeads, ...ui } = I18N[lang].ui;
  const words = getWordsForLocale(lang), categories = getCategoriesForLocale(lang);
  const topics = defaultCategories === 'all' ? categories.map(c => c.id) : defaultCategories;
  const deck = words.filter(w => topics.includes(w.cat) && (defaultDifficulty === 'all' || w.diff === defaultDifficulty));
  const first = deck[0], topic = categories.find(c => c.id === first.cat);
  const config = { lang, categories: categories.map(({ id, icon, name }) => ({ id, icon, name })), ui, defaultMode, defaultCategories: topics, defaultDifficulty };
  const seg = (attr, list, now) => list.map(([v, label]) => `<button type="button" data-${attr}="${v}" aria-pressed="${v === now}">${esc(label)}</button>`).join('');
  const T = Object.fromEntries(Object.entries(ui).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, esc(v)]));

  return `<section class="game shell" id="cf-game" data-mode="${defaultMode}" aria-label="${esc(I18N[lang].h1)}">
        <p class="shared" id="cf-shared" hidden><span>${T.sharedBanner}</span> <a href="${urlFor(relPath)}">${T.leave}</a></p>
        <div class="stage">
          <div class="modes">${[['quick', T.quickMode], ['wheel', T.wheelMode], ['team', T.teamMode]].map(([m, label]) => `<button type="button" data-mode-btn="${m}" aria-pressed="${m === defaultMode}">${ico(m)}<span>${label}</span></button>`).join('')}</div>
          <div class="deck" id="cf-deck"${defaultMode === 'wheel' ? ' hidden' : ''}>
            <div class="pile"><div class="card" id="cf-card" data-c="${first.cat}">
              <span class="tag" id="cf-tag">${topic.icon} ${esc(topic.name)} · ${esc(ui[first.diff])}</span>
              <button type="button" class="icon-btn" id="cf-full-btn" aria-label="${T.fullscreen}">${ico('full')}</button>
              <div class="word-box"><p class="word" id="cf-word">${esc(first.text)}</p></div>
              <ul class="many" id="cf-many" hidden></ul>
              <button type="button" class="hint" id="cf-hint">${T.hintLabel}</button>
            </div></div>
            <div class="act quick-only">
              <button type="button" class="icon-btn" id="cf-back" aria-label="${T.back}" disabled>${ico('back')}</button>
              <button type="button" class="big" id="cf-generate-btn">${T.generateBtn}</button>
            </div>
            <div class="act team-only">
              <button type="button" class="big" id="cf-start">${T.startRound}</button>
              <button type="button" class="soft" id="cf-end" hidden>${T.endRound}</button>
            </div>
          </div>
          <div class="wheel" id="cf-wheel"${defaultMode === 'wheel' ? '' : ' hidden'}>
            <div class="dial">
              <div class="disc"><canvas id="cf-canvas" width="680" height="680" role="img" aria-label="${T.wheelMode}"></canvas></div>
              <span class="pin" id="cf-pin"></span>
              <button type="button" class="hub" id="cf-hub">${T.spin}</button>
              <div class="win" id="cf-win" aria-live="polite" hidden>
                <span class="tag" id="cf-win-tag"></span><b id="cf-win-word"></b><p id="cf-win-hint"></p>
                <button type="button" class="soft" id="cf-win-show" hidden>${T.showWord}</button>
              </div>
            </div>
            <div class="act"><button type="button" class="big" id="cf-spin">${T.spinWheelBtn}</button></div>
            <div class="wheel-set">
              <div class="field"><span>${T.onWheel}</span><div class="seg">${seg('kind', [['words', ui.wheelWords], ['topics', ui.wheelTopics]], 'words')}</div></div>
              <button type="button" class="soft" id="cf-refill">${ico('shuffle')}${T.reloadWheelBtn}</button>
            </div>
          </div>
        </div>
        <div class="tray">
          <div class="clock">
            <button type="button" id="cf-timer">${ico('timer')}<b id="cf-time">1:00</b><span id="cf-time-label">${T.startTimer}</span><i class="bar"><i id="cf-bar"></i></i></button>
            <button type="button" class="icon-btn" id="cf-timer-reset" aria-label="${T.resetTimer}" disabled>${ico('reset')}</button>
            <label><span>${T.timerDuration}</span><select id="cf-secs">${[30, 45, 60, 90, 120].map(s => `<option value="${s}"${s === 60 ? ' selected' : ''}>${s}s</option>`).join('')}</select></label>
          </div>
          <div class="team-only">
            <ul class="teams" id="cf-teams"></ul>
            <div class="field"><span>${T.teams}</span><div class="seg">${seg('teams', [[2, '2'], [3, '3'], [4, '4']], 2)}</div><button type="button" class="soft" id="cf-new-game">${T.newGame}</button></div>
          </div>
          <div class="topics">
            <h2>${T.categories}</h2>
            <div class="chips">
              <button type="button" data-topic="all" aria-pressed="${topics.length === categories.length}">${T.all}</button>
              <button type="button" data-topic="shared" hidden></button><button type="button" data-topic="own" hidden></button>
              ${categories.map(c => `<button type="button" data-topic="${c.id}" aria-pressed="${topics.length < categories.length && topics.includes(c.id)}"><span aria-hidden="true">${c.icon}</span> ${esc(c.name)}</button>`).join('')}
            </div>
          </div>
          <div class="field"><span>${T.difficulty}</span><div class="seg">${seg('level', [['all', ui.all], ['easy', ui.easy], ['medium', ui.medium], ['hard', ui.hard]], defaultDifficulty)}</div></div>
          <div class="field quick-only"><span>${T.wordsPerDraw}</span><div class="seg">${seg('many', [[1, '1'], [3, '3'], [5, '5'], [10, '10']], 1)}</div></div>
          <div class="field"><span>${T.remainingPrefix} <b id="cf-left">${deck.length} / ${deck.length}</b></span><button type="button" class="soft" id="cf-reshuffle">${ico('shuffle')}${T.reshuffle}</button></div>
        </div>
        <div class="tools">
          <button type="button" class="soft" id="cf-custom-btn" aria-expanded="false" aria-controls="cf-custom">${ico('pencil')}${T.customDeck}</button>
          <span class="join"><button type="button" class="soft" id="cf-print">${ico('print')}${T.printCards}</button><select id="cf-print-n" aria-label="${T.printCards}: ${T.cards}"><option value="24">24</option><option value="48">48</option><option value="all">${T.all}</option></select></span>
          <button type="button" class="soft quick-only" id="cf-copy">${ico('copy')}<span>${T.copyWords}</span></button>
          <button type="button" class="soft" id="cf-sound" aria-pressed="true">${ico('sound')}<span id="cf-sound-label">${T.soundOn}</span></button>
          <span class="tip">${T.spaceTip}</span>
          <div class="custom" id="cf-custom" hidden>
            <label for="cf-custom-text">${T.customDeck}</label>
            <textarea id="cf-custom-text" rows="6" placeholder="${T.customPlaceholder}"></textarea>
            <div class="row"><button type="button" class="big" id="cf-custom-save">${T.saveCustom}</button><button type="button" class="soft" id="cf-custom-share">${T.shareDeck}</button><button type="button" class="soft" id="cf-custom-clear">${T.clearCustom}</button></div>
          </div>
        </div>
        <p class="sr" id="cf-say" role="status"></p>
        <div class="toast" id="cf-toast" role="status" hidden></div>
      </section>
      <dialog class="full" id="cf-full" aria-label="${T.fullscreen}">
        <div class="full-top">
          <button type="button" id="cf-full-clock"><b id="cf-full-time">1:00</b><i class="bar"><i id="cf-full-bar"></i></i></button>
          <b class="hits" id="cf-full-hits"></b>
          <button type="button" class="icon-btn" id="cf-full-close" aria-label="${T.exitFullscreen}">${ico('close')}</button>
        </div>
        <div class="pile"><div class="card" id="cf-full-card" tabindex="-1" autofocus><span class="tag" id="cf-full-tag"></span><div class="word-box"><p class="word" id="cf-full-word"></p></div><p class="swipe team-only">${T.swipeHint}</p></div></div>
        <div class="full-act">
          <button type="button" class="icon-btn" id="cf-undo" aria-label="${T.undo}">${ico('back')}</button>
          <button type="button" class="big skip-btn team-only" id="cf-skip">${T.skip}</button>
          <button type="button" class="big got-btn team-only" id="cf-got">${T.gotIt}</button>
          <button type="button" class="big quick-only" id="cf-full-next">${T.nextWord}</button>
        </div>
      </dialog>
      <dialog class="sum" id="cf-sum" aria-labelledby="cf-sum-title">
        <h2 id="cf-sum-title" tabindex="-1" autofocus></h2>
        <p class="score" id="cf-sum-hits"></p>
        <p id="cf-sum-fix">${T.tapFix}</p>
        <ul class="log" id="cf-sum-words"></ul>
        <ol class="rank" id="cf-sum-teams"></ol>
        <button type="button" class="big" id="cf-sum-next"></button>
        <div class="row"><button type="button" class="soft" id="cf-sum-finish">${T.finishGame}</button><button type="button" class="soft" id="cf-sum-share">${T.shareResultBtn}</button><button type="button" class="soft" id="cf-sum-copy">${T.copyChallengeBtn}</button></div>
      </dialog>
      <script id="charades-config" type="application/json">${JSON.stringify(config).replace(/</g, '\\u003c')}</script>`;
}

const gameScripts = lang => `<script src="${assetUrl(`words-${lang}.js`)}" defer></script>\n  <script src="${assetUrl('app.js')}" defer></script>`;

const section = (id, title, lead, body) => `
    <section class="shell part"${id ? ` id="${id}"` : ''}>
      <h2>${esc(title)}</h2>${lead ? `\n      <p class="lead">${esc(lead)}</p>` : ''}
      ${body}
    </section>`;

const renderFaq = (title, faqs) => section('faq', title, '', `<div class="faq">${faqs.map((f, i) => `
        <details${i ? '' : ' open'}><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}
      </div>`);

const renderSignals = (rows, [meaning, signal]) => `<table class="signals">
        <thead><tr><th scope="col">${esc(meaning)}</th><th scope="col">${esc(signal)}</th></tr></thead>
        <tbody>${rows.map(([cue, how]) => `<tr><th scope="row">${esc(cue)}</th><td>${esc(how)}</td></tr>`).join('')}</tbody>
      </table>`;

/** Topic pages as cards in their topic colour. */
const renderTiles = tiles => `<div class="tiles">${tiles.map(([slug, c, title, text]) => `
        <a data-c="${c}" href="${urlFor(`/${slug}/`)}"><h3>${esc(title)}</h3><p>${esc(text)}</p></a>`).join('')}
      </div>`;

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

const countOf = (cats, diff = 'all') => WORDS_EN.filter(w => cats.includes(w[1]) && (diff === 'all' || w[2] === diff)).length;
const deckOf = page => [page.defaultCategories === 'all' ? CATEGORIES.map(c => c.id) : page.defaultCategories, page.defaultDifficulty];
/** Tile colour and one line for every topic page. */
const TILES = Object.fromEntries([
  ['charades-wheel', 'tricky', 'Charades Spin Wheel', 'Spin for a word, or spin topics with everyone watching.'],
  ['online-charades-generator', 'actions', 'Charades Game Generator', 'Teams, timer and scoreboard, for the living room or a video call.'],
  ['kids-charades-generator', 'kids', 'Kids Charades Generator', `${countOf(['kids', 'animals', 'disney', 'school'])} family-safe animals, Disney and school words for ages 5–12.`],
  ['movies-charades-generator', 'movies', 'Movie Charades Generator', `${countOf(['movies', 'disney'])} films and TV shows, from easy classics to hard cinephile picks.`],
  ['disney-cartoon-charades', 'disney', 'Disney & Cartoon Charades', `${countOf(['disney'])} animated heroes, Pixar films, Bluey, SpongeBob and anime hits.`],
  ['bible-charades-generator', 'bible', 'Bible & Sunday School', `${countOf(['bible'])} Old and New Testament stories for church groups and VBS.`],
  ['songs-books-charades', 'songs', 'Songs & Books Charades', `${countOf(['songs', 'books'])} dance hits, fairy tales and classic novels.`],
  ['holiday-new-year-charades', 'holidays', 'Christmas & New Year 2027', `${countOf(['holidays'])} Christmas traditions, winter mishaps and midnight countdowns.`],
  ['hard-charades-for-adults', 'jobs', 'Hard Charades for Adults', 'Idioms, awkward moments and tough titles for experienced groups.'],
  ['funny-charades-words', 'food', 'Funny Charades Words', 'Everyday mishaps, jobs and kitchen disasters.'],
  ['animal-charades-generator', 'animals', 'Animal Charades Generator', 'From penguins and frogs to narwhals.'],
  ['action-charades-words', 'sports', 'Action Charades Words', 'Verbs, sports and cooking, all easy to see.'],
  ['printable-charades-cards', 'objects', 'Printable Charades Cards', '24 cut-out cards per page, on A4 or US Letter.'],
  ['zoom-charades-generator', 'travel', 'Zoom Virtual Charades', 'Charades for remote teams and long-distance family.'],
  ['esl-charades-for-teachers', 'school', 'ESL Classroom Charades', 'Easy, medium and hard vocabulary for English lessons.'],
].map(row => [row[0], row]));

function buildLocalizedHome(lang) {
  const t = I18N[lang], S = t.sections, en = lang === 'en';
  const relPath = en ? '/' : `/${lang}/`;
  const words = getWordsForLocale(lang), categories = getCategoriesForLocale(lang);

  const samples = `<div class="samples">${categories.map(c => `
        <div data-c="${c.id}"><h3>${esc(c.name)}</h3><ul>${words.filter(w => w.cat === c.id).slice(0, 5).map(w => `<li>${esc(w.text)}</li>`).join('')}</ul></div>`).join('')}
      </div>${en ? `\n      <p class="more">All ${TOTAL} words are in the <a href="${urlFor('/charades-word-list/')}">charades word list</a>, ready to search or print.</p>` : ''}`;
  const steps = `<ol class="steps">${S.steps.map(s => `<li><h3>${esc(s.title.replace(/^\d+\.\s*/, ''))}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>`;
  const tips = `<div class="tips">${S.tips.map(s => `<div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>`).join('')}</div>`;

  const bodyHtml = [
    en ? section('', S.popularModesTitle, S.popularModesDesc, renderTiles(['charades-wheel', 'online-charades-generator', 'kids-charades-generator', 'movies-charades-generator', 'disney-cartoon-charades', 'bible-charades-generator', 'songs-books-charades', 'holiday-new-year-charades', 'hard-charades-for-adults'].map(s => TILES[s]))) : '',
    section('how', S.howItWorksTitle, '', steps),
    section('', S.sampleWordsTitle, S.sampleWordsDesc, samples),
    section('', S.tipsTitle, '', tips),
    section('', S.gesturesTitle, '', renderSignals(S.gestures.map(g => [g.cue, g.gesture]), t.ui.signal) + (en ? `\n      <p class="more">Full rules, scoring and Reverse Charades are in <a href="${urlFor('/how-to-play/')}">How to Play Charades</a>.</p>` : '')),
    renderFaq(S.faqTitle, S.faqs),
  ].join('');

  return renderLayout({
    lang,
    relPath,
    title: t.title,
    description: t.description,
    isLocalizedHome: true,
    jsonLdList: [
      makeWebAppSchema({ name: `${t.siteName} — ${t.h1}`, description: t.description, url: absUrl(relPath), lang: t.lang }),
      makeFaqSchema(S.faqs),
    ],
    tableHtml: table(t.h1, t.subtitle, renderGame({ lang, relPath })),
    bodyHtml,
    extraScripts: gameScripts(lang),
  });
}

function buildSpecialtyPage(page) {
  const relPath = `/${page.slug}/`;
  const [cats, diff] = deckOf(page);
  const deck = WORDS_EN.filter(w => cats.includes(w[1]) && (diff === 'all' || w[2] === diff));
  // A few words from every topic on the page, not just the first one.
  const sample = level => cats.flatMap(c => deck.filter(w => w[1] === c && w[2] === level).map((w, i) => [i, w])).sort((a, b) => a[0] - b[0]).slice(0, 10).map(x => x[1]);
  const levels = pick => `<div class="levels">${['easy', 'medium', 'hard'].map(l => [I18N.en.ui[l], pick(l)]).filter(([, list]) => list.length).map(([name, list]) => `
        <div><h3>${name}</h3><ul>${list.map(w => `<li><b>${esc(w[0])}</b> <span>${esc(w[3])}</span></li>`).join('')}</ul></div>`).join('')}
      </div>`;
  // Pages with `lists` show every word, one section per topic. The others show a sample.
  const words = page.lists
    ? page.lists.map(l => section('', l.title, l.text, levels(level => deck.filter(w => w[1] === l.cat && w[2] === level)))).join('')
    : section('', `Sample Words in This Deck (${deck.length.toLocaleString('en-US')} Prompts)`, 'Draw them above, put them on the wheel, or print them as cards.', levels(sample));
  const at = SPECIALTY_PAGES.indexOf(page), others = [...SPECIALTY_PAGES.slice(at + 1), ...SPECIALTY_PAGES.slice(0, at)].slice(0, 6);

  const bodyHtml = `
    <section class="shell part prose">
      <h2>${esc(page.introTitle)}</h2>
      ${page.introParagraphs.map(p => `<p>${esc(p)}</p>`).join('\n      ')}
      <h2>${esc(page.tipsTitle)}</h2>
      <ul>${page.tips.map(tip => `<li>${esc(tip)}</li>`).join('')}</ul>
    </section>${words}${renderFaq('Frequently Asked Questions', page.faqs)}${section('', 'Explore More Charades Generators', '', renderTiles(others.map(p => TILES[p.slug])))}`;

  return renderLayout({
    relPath,
    title: page.title,
    description: page.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: page.h1, relPath }],
    jsonLdList: [makeWebAppSchema({ name: page.h1, description: page.description, url: absUrl(relPath), lang: 'en' }), makeFaqSchema(page.faqs)],
    tableHtml: table(page.h1, page.subtitle, renderGame({ relPath, defaultMode: page.defaultMode, defaultCategories: page.defaultCategories, defaultDifficulty: diff })),
    bodyHtml,
    extraScripts: gameScripts('en'),
  });
}

/** Text pages: rules, about, privacy, terms, contact. */
function buildTextPage(key, crumb, article, extra = {}) {
  const p = EDITORIAL_PAGES[key], relPath = `/${p.slug}/`;
  return renderLayout({
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: crumb, relPath }],
    tableHtml: table(p.h1, p.subtitle),
    bodyHtml: `
    <article class="shell part prose">${article}
    </article>${extra.after ?? ''}`,
    ...extra.layout,
  });
}

function buildHowToPlayPage() {
  const faqs = [
    { q: 'Can you make sound effects in charades?', a: 'No. Standard charades rules forbid speaking, whispering, lip-syncing words, or making sound effects. Only silent gestures, posture, and facial expressions are allowed.' },
    { q: 'How long should each charades round last?', a: 'Most groups play 60-second rounds. For kids under 10 or hard multi-word adult idioms, 90 seconds keeps rounds fun and rewarding.' },
    { q: 'Can the actor point to objects in the room?', a: 'Pointing to colors or real objects in the room is usually discouraged because it replaces miming, though house rules vary. Decide before Round 1.' },
  ];
  const signals = [
    ['Movie / Film', 'Hold one hand near your eye and crank an old-fashioned cinema camera with the other.'],
    ['TV Show', 'Trace a rectangular television screen in the air with both index fingers.'],
    ['Book', 'Press palms together and open them like reading a hardcover book.'],
    ['Song', 'Pretend to sing silently into an invisible handheld microphone.'],
    ['Number of Words', 'Hold up the exact number of fingers (3 fingers for "The Lion King").'],
    ['Which Word You Are Acting', 'Hold up fingers again right before acting that word (2 fingers = 2nd word).'],
    ['Number of Syllables', 'Lay the matching number of fingers across your opposite forearm.'],
    ['Sounds Like', 'Cup your hand behind your ear or gently tug your earlobe.'],
    ['Small Word (a, the, of, in)', 'Pinch your thumb and index finger close together.'],
    ['Longer / Shorter Version', 'Pull hands apart (make the word longer or plural) or chop a hand inward (make it shorter).'],
    ['Keep Going / Almost There', 'Roll your hands forward in a circle toward the guesser.'],
    ['Correct / On the Nose', 'Tap your own nose with one hand and point straight at the teammate who guessed right.'],
  ];
  return buildTextPage('howToPlay', 'How to Play', `
      <h2>1. Quick Setup (Under 60 Seconds)</h2>
      <p>Charades is a classic parlor game that needs no equipment. Divide players into two or more roughly equal teams (4 to 16 people is the sweet spot). Open our <a href="${urlFor('/')}">free Charades Generator</a> or <a href="${urlFor('/charades-wheel/')}">Charades Spin Wheel</a> on any phone or tablet, pick from 16 categories, and set your round timer (60 seconds is the classic default).</p>
      <h2>2. Basic Turn Rules</h2>
      <ol>
        <li><strong>Select an Actor:</strong> One player from Team A steps forward and looks at the secret word in private.</li>
        <li><strong>Start the Clock:</strong> Once the actor nods ready, start the timer. Speaking, whispering, mouthing words, and sound effects are forbidden.</li>
        <li><strong>Use Standard Hand Signals:</strong> Show the category (film crank for Movies, open palms for Books, invisible mic for Songs) and hold up fingers for the total number of words.</li>
        <li><strong>Guess Out Loud:</strong> Teammates shout guesses while the clock runs. In Team Party, swipe right for <strong>Got It (+1)</strong> or left to skip, and the next card comes up at once.</li>
        <li><strong>Alternate Teams:</strong> At the buzzer, check the list of words, fix any mistakes, and pass the phone to the next team. Play 3 to 5 rounds per team. The highest total score wins.</li>
      </ol>
      <h2>3. Common Charades Hand Signals</h2>
      ${renderSignals(signals, ['Meaning', 'How to signal silently'])}
      <h2>4. Fun Variations to Try Next</h2>
      <ul>
        <li><strong>Spin Wheel Charades:</strong> Put the <a href="${urlFor('/charades-wheel/')}">Charades Wheel</a> on a TV or video call and set it to Topics. Everyone watches the wheel pick a topic, then the actor draws a word from it on their own phone.</li>
        <li><strong>Reverse Charades:</strong> The entire team acts out the prompt together while just one player tries to guess. It works well with <a href="${urlFor('/hard-charades-for-adults/')}">Hard Adult Charades</a>.</li>
        <li><strong>Relay Charades (Telephone):</strong> Line up 5 players facing away. Only Player 1 sees the card and mimes it to Player 2, down the chain, until Player 5 guesses.</li>
        <li><strong>Three-Round Fishbowl:</strong> Reuse the same custom deck link across three rounds: describe the word without saying it, act it out, then give a one-word clue.</li>
      </ul>
      <p class="row"><a class="big" href="${urlFor('/')}">Open the Charades Generator</a> <a class="soft" href="${urlFor('/charades-wheel/')}">Try the Spin Wheel</a></p>`,
  { after: renderFaq('Charades Rules FAQ', faqs), layout: { jsonLdList: [makeFaqSchema(faqs)] } });
}

function buildWordListPage() {
  const p = EDITORIAL_PAGES.wordList, relPath = `/${p.slug}/`, ui = I18N.en.ui;
  const names = Object.fromEntries(CATEGORIES.map(c => [c.id, c.names.en]));
  const pages = Math.ceil(TOTAL_EN / 24);
  return renderLayout({
    relPath,
    title: p.title,
    description: p.description,
    breadcrumbs: [{ name: 'Charades Generator', relPath: '/' }, { name: 'Word List', relPath }],
    tableHtml: table(p.h1, p.subtitle),
    bodyHtml: `
    <section class="shell part">
      <div class="finder">
        <input type="search" id="wl-search" placeholder="Search ${TOTAL} words" aria-label="Search charades words">
        <select id="wl-cat" aria-label="Category"><option value="all">All ${CATEGORIES.length} categories</option>${CATEGORIES.map(c => `<option value="${c.id}">${esc(c.names.en)}</option>`).join('')}</select>
        <select id="wl-diff" aria-label="Difficulty"><option value="all">All levels</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
        <button type="button" class="big" id="wl-print">Print ${TOTAL} cards (${pages} pages)</button>
      </div>
      <p class="more"><b id="wl-count" role="status">${TOTAL} words</b> · Want a random one? <a href="${urlFor('/')}">Open the charades generator</a>.</p>
      <p id="wl-none" hidden>No words match. Try a shorter search or another category.</p>
      <ul class="wordlist" id="wl-list">${WORDS_EN.map(([text, cat, diff, hint]) => `<li data-c="${cat}" data-d="${diff}"><b>${esc(text)}</b><small>${esc(names[cat])} · ${ui[diff]}</small><span>${esc(hint)}</span></li>`).join('')}</ul>
    </section>`,
    extraScripts: `<script src="${assetUrl('app.js')}" defer></script>
  <script>
  (() => {
    const get = id => document.getElementById(id), plain = s => s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f’']/g, ''), rows = [...get('wl-list').children], n = v => v.toLocaleString('en-US');
    const shown = () => rows.filter(el => !el.hidden);
    function filter() {
      const q = plain(get('wl-search').value.trim()), c = get('wl-cat').value, d = get('wl-diff').value;
      rows.forEach(el => { el.hidden = !((!q || plain(el.firstChild.textContent).includes(q)) && (c === 'all' || el.dataset.c === c) && (d === 'all' || el.dataset.d === d)); });
      const count = shown().length, pages = Math.ceil(count / 24);
      get('wl-count').textContent = n(count) + (count === 1 ? ' word' : ' words');
      get('wl-print').textContent = 'Print ' + n(count) + (count === 1 ? ' card' : ' cards') + ' (' + pages + (pages === 1 ? ' page)' : ' pages)');
      get('wl-print').disabled = !count; get('wl-none').hidden = !!count;
    }
    get('wl-search').addEventListener('input', filter); get('wl-cat').addEventListener('change', filter); get('wl-diff').addEventListener('change', filter);
    get('wl-print').addEventListener('click', () => cfPrint(shown().map(el => ({ text: el.children[0].textContent, note: el.children[1].textContent }))));
    filter();
  })();
  </script>`,
  });
}

const buildAboutPage = () => buildTextPage('about', 'About', `
      <h2>Why We Built CharadesFlow</h2>
      <p>Many online party games are cluttered, repeat the same few words, or hide the timer, wheel and scoreboard behind an app install. We wanted a charades page that opens fast and has everything on one screen.</p>
      <h2>How We Choose Words</h2>
      <p>There are ${TOTAL} English prompts in ${CATEGORIES.length} categories, plus decks written for Spanish, French, German, Portuguese and Simplified Chinese. We pick words against four rules:</p>
      <ul>
        <li><strong>Easy to act:</strong> you can act it out without props or obscure trivia.</li>
        <li><strong>Clear levels:</strong> Easy cards work for kids and newcomers, Medium cards need more movement, and Hard cards are longer phrases and tougher titles.</li>
        <li><strong>Clean:</strong> no profanity and nothing explicit. Movies, songs and books are real titles, and some of them were made for adults, so for a group of children start with our <a href="${urlFor('/kids-charades-generator/')}">Kids Charades Generator</a>.</li>
        <li><strong>A hint on every card:</strong> one short movement idea for players who get stuck.</li>
      </ul>
      <h2>Private by Design</h2>
      <p>Your scores and custom words are saved in your own browser. A custom deck leaves your device only when you share its link. Our <a href="${urlFor('/privacy-policy/')}">Privacy Policy</a> explains the visit statistics we collect.</p>
      <p>Have an idea for a new category or word? <a href="${urlFor('/contact/')}">Contact us</a>.</p>`);

const buildPrivacyPage = () => buildTextPage('privacy', 'Privacy Policy', `
      <h2>1. Overview</h2>
      <p>You can use the CharadesFlow generator, wheel, timer, scoreboard, custom words and printable cards without an account. We never ask for your name or email address to play.</p>
      <h2>2. What Stays in Your Browser</h2>
      <p>The words you have played, your custom words, team names, scores, and your theme, sound and game settings are saved in your browser's <code>localStorage</code>. They are not sent to us. Clearing your browser data erases them.</p>
      <h2>3. Shared Deck Links</h2>
      <p>When you tap Copy Share Link, your custom words are written into the link itself (after <code>deck=</code>). We do not keep a separate copy. Anyone who has the link can read the words in it. Opening a link sends its address, words included, to our hosting and statistics providers like any other page address. In links to very long decks the words come after a <code>#</code> sign: browsers don't send that part to our host, but our statistics provider may still receive it. So please don't put private information in a deck.</p>
      <h2>4. Visit Statistics</h2>
      <p>We count visits with <a href="https://www.pvuv.ai/privacy" rel="noopener">PVUV.ai</a>. It sets first-party cookies and may keep a visitor ID in your browser's local storage, so that a returning visitor is not counted twice. The visitor cookie lasts about 13 months.</p>
      <p>It records the pages you open, the site that sent you, your browser, device type, screen size, language and approximate location. To tell people from bots it also uses signals such as time on page, scrolling, clicks and pointer movement, and hashes of your IP address and device details. We have turned off its motion sensor signals.</p>
      <h2>5. Hosting</h2>
      <p>The site is hosted on GitHub Pages and delivered through Cloudflare. Both may log technical details of a request, such as the IP address, browser type and time, to keep the service running and secure.</p>
      <h2>6. Advertising</h2>
      <p>CharadesFlow does not show ads at the moment. We may add ads from Google AdSense or a similar network later to cover costs. If we do, we will update this page first, and this is how it would work:</p>
      <ul>
        <li>Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites.</li>
        <li>You can opt out of personalized ads in <a href="https://www.google.com/settings/ads" rel="noopener noreferrer" target="_blank">Google Ads Settings</a> or at <a href="https://www.aboutads.info/choices/" rel="noopener noreferrer" target="_blank">aboutads.info</a>.</li>
        <li>Visitors in the European Economic Area, the United Kingdom and Switzerland would be asked for consent before any advertising cookies are set. Every feature would keep working without consent.</li>
      </ul>
      <h2>7. Children</h2>
      <p>CharadesFlow is a general-audience game for families, classrooms and parties. The game never asks children for personal information. Parents or teachers who have a question about a child's visit can write to us.</p>
      <h2>8. Your Choices</h2>
      <p>You can clear or block cookies and local storage in your browser settings, and the game still works. To ask about, correct or delete data connected with your visits, email us.</p>
      <h2>9. Contact</h2>
      <p>Questions about privacy? Email <a href="mailto:${MAIL}">${MAIL}</a> or see our <a href="${urlFor('/contact/')}">Contact page</a>.</p>`);

const buildTermsPage = () => buildTextPage('terms', 'Terms of Service', `
      <h2>1. Acceptance of Terms</h2>
      <p>By accessing or using CharadesFlow, you agree to these Terms of Service. If you do not agree, please stop using the site.</p>
      <h2>2. Permitted Use</h2>
      <p>CharadesFlow is free for personal parties, family game nights, classrooms, church youth groups, community events, and team-building activities. You may print charades cards from the site for non-commercial event use.</p>
      <h2>3. Restrictions</h2>
      <p>You agree not to scrape, mirror, or republish our entire word database as a competing commercial product, nor attempt to disrupt the site.</p>
      <h2>4. Intellectual Property</h2>
      <p>Site design, source code, and game guides belong to CharadesFlow. Movie, song, book, and character titles that appear as acting prompts belong to their respective owners and are used only to name them in the game. CharadesFlow is not affiliated with or endorsed by those owners.</p>
      <h2>5. Custom Decks</h2>
      <p>Custom Words &amp; Share writes your own word list into a link (after <code>deck=</code>). We do not publish or host these lists. By creating or sharing a link, you agree not to include hate speech, harassment, sexually explicit material, violent threats, illegal content, or personal information about others. To report misuse, email <a href="mailto:${MAIL}">${MAIL}</a>.</p>
      <h2>6. Disclaimer of Warranties</h2>
      <p>The service is provided "as is" without warranties of any kind. We do our best to keep it accurate and online but cannot guarantee uninterrupted operation.</p>
      <h2>7. Contact</h2>
      <p>Questions about these terms? Email <a href="mailto:${MAIL}">${MAIL}</a> or see our <a href="${urlFor('/contact/')}">Contact page</a>.</p>`);

const buildContactPage = () => buildTextPage('contact', 'Contact', `
      <h2>Email Us</h2>
      <p>Tell us about a charades phrase that made the whole room laugh, a bug, a translation that sounds off, or a shared deck that shouldn't exist. We read every message.</p>
      <p class="mail"><a href="mailto:${MAIL}?subject=CharadesFlow%20Feedback">${MAIL}</a> <button type="button" class="soft" id="cf-copy-email">Copy Email</button></p>
      <h2>What Helps Us Most</h2>
      <ul>
        <li><strong>New words:</strong> tell us which category and level you think fits.</li>
        <li><strong>Bugs:</strong> tell us your device, your browser and what happened.</li>
        <li><strong>Translations:</strong> tell us which language, which word and what you would say instead.</li>
        <li><strong>Privacy, copyright or misuse:</strong> include the page address or the shared link.</li>
      </ul>
      <p>Want to play your own words right now? Open <strong>Custom Words &amp; Share</strong> in the <a href="${urlFor('/')}">Charades Generator</a>.</p>`,
{ layout: { extraScripts: `<script src="${assetUrl('app.js')}" defer></script>
  <script>
  document.getElementById('cf-copy-email').addEventListener('click', async e => {
    const btn = e.currentTarget;
    try { await navigator.clipboard.writeText('${MAIL}'); btn.textContent = 'Copied!'; setTimeout(() => { btn.textContent = 'Copy Email'; }, 2000); } catch { prompt('Copy our email address:', '${MAIL}'); }
  });
  </script>` } });

function buildLlmsTxt() {
  const catSummary = CATEGORIES.map(c => `- **${c.names.en}** (${countOf([c.id])} prompts): ${c.description}`).join('\n');
  const specialtyList = SPECIALTY_PAGES.map(p => `- [${p.h1}](${absUrl(`/${p.slug}/`)}): ${p.description}`).join('\n');
  const langList = LOCALES.map(l => `- [${I18N[l].label} (${I18N[l].short})](${absUrl(l === 'en' ? '/' : `/${l}/`)}): ${getWordsForLocale(l).length} native prompts — ${I18N[l].title}`).join('\n');

  return `# CharadesFlow — Free Online Charades Generator

> CharadesFlow is a free, browser-based charades generator with ${TOTAL} English prompts in ${CATEGORIES.length} categories, a spin wheel, a round timer (30–120 seconds), team rounds with scores, custom decks shared by link, printable cut-out cards, and 6 languages. No login or app.

## Key Facts
- **URL**: ${absUrl('/')}
- **Price**: Free, no sign-up, no app download
- **Words**: ${TOTAL} English words and phrases (Easy, Medium, Hard), each with an acting hint, plus decks in Spanish, French, German, Portuguese and Simplified Chinese
- **Modes**: Quick Card (random word), Spin Wheel (spin words, or spin topics so everyone can watch without seeing the answer), Team Party (timed rounds for 2–4 teams, swipe right = Got It, left = Skip, fix the list after the buzzer)
- **Also**: no repeats until a deck runs out, custom words and share links (\`?deck=...\`), dark mode, printable cards (24 per page, A4 or US Letter)

## ${CATEGORIES.length} English Categories
${catSummary}

## Topic Pages
${specialtyList}

## 6 Languages
${langList}

## Guides & Reference Pages
- [${TOTAL}-Word Charades List](${absUrl('/charades-word-list/')}): Search, filter by category and difficulty, and print cards.
- [How to Play Charades: Rules & Hand Signals](${absUrl('/how-to-play/')}): Setup, 12 hand signals, Reverse Charades, and Relay Charades.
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

  for (const file of ['styles.css', 'app.js', 'favicon.svg', 'touch-icon.png', 'og-image.png', 'party-800.woff2', 'party-OFL.txt']) {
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
    allUrls.push({ rel, priority: '0.9', freq: 'weekly', lastmod: page.lastmod });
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
    relPath: '/404/',
    title: 'Page Not Found — CharadesFlow',
    description: 'The page you requested could not be found. Return to CharadesFlow free online charades generator.',
    tableHtml: `${table('This card is missing', 'The page you opened does not exist or has moved.')}<p class="shell"><a class="big" href="${urlFor('/')}">Open the Charades Generator</a></p>`,
  }).replace('content="index, follow, max-image-preview:large"', 'content="noindex"').replace(/\n  <(?:link rel="canonical"|meta property="og:url")[^\n]*/g, '');
  fs.writeFileSync(path.join(DIST, '404.html'), html404, 'utf8');

  // GEO: llms.txt & llms-full.txt for ChatGPT / Perplexity / Claude recommendations
  const llms = buildLlmsTxt();
  fs.writeFileSync(path.join(DIST, 'llms.txt'), llms, 'utf8');
  fs.writeFileSync(path.join(DIST, 'llms-full.txt'), `${llms}\n## All ${TOTAL} English prompts\n\n${CATEGORIES.map(c => `### ${c.names.en}\n${WORDS_EN.filter(w => w[1] === c.id).map(w => `- ${w[0]} (${w[2]}): ${w[3]}`).join('\n')}`).join('\n\n')}\n`, 'utf8');

  fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`, 'utf8');

  const sitemapItems = allUrls.map(u => {
    const isHomeLang = u.rel === '/' || LOCALES.some(l => l !== 'en' && u.rel === `/${l}/`);
    const alternates = isHomeLang
      ? '\n' + LOCALES.map(l => `    <xhtml:link rel="alternate" hreflang="${I18N[l].hreflang}" href="${absUrl(l === 'en' ? '/' : `/${l}/`)}"/>`).join('\n')
        + `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${absUrl('/')}"/>`
      : '';
    return `  <url>\n    <loc>${absUrl(u.rel)}</loc>\n    <lastmod>${u.lastmod ?? LASTMOD}</lastmod>\n    <changefreq>${u.freq}</changefreq>\n    <priority>${u.priority}</priority>${alternates}\n  </url>`;
  }).join('\n');

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${sitemapItems}\n</urlset>\n`;
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');

  const manifest = {
    name: 'CharadesFlow — Free Online Charades Generator',
    short_name: 'CharadesFlow',
    start_url: urlFor('/'),
    display: 'standalone',
    background_color: '#ffd43b',
    theme_color: '#ffd43b',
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
