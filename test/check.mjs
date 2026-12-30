// 不用浏览器的检查：链接、站点地图、词库、页面上写的数字、各语言有没有漏翻
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { ok } from './lib.mjs'; import { I18N, LOCALES } from '../src/data/i18n.mjs'; import { SPECIALTY_PAGES } from '../src/data/pages.mjs'; import { CATEGORIES, WORDS_EN, LOCALIZED_PACKS } from '../src/data/words.mjs';
const D = fileURLToPath(new URL('../dist/', import.meta.url)), HOST = 'https://onlinecharadesgenerator.com', rd = f => readFileSync(D + f, 'utf8');
const files = readdirSync(D, { recursive: true }).filter(f => f.endsWith('.html')), H = Object.fromEntries(files.map(f => ['/' + f.replace('index.html', ''), rd(f)]));
const missing = new Set(), noId = new Set();
for (const [u, h] of Object.entries(H)) for (const [, raw] of h.matchAll(/(?:href|src|content)="(\/[^"]*|#(?![0-9a-f]{6}")[^"]*|https:\/\/onlinecharadesgenerator\.com[^"]*)"/g)) {
  const [path, hash] = raw.replace(HOST, '').split('#'), f = (path || u).split('?')[0]; const file = D + f.slice(1) + (f.endsWith('/') ? 'index.html' : '');
  if (!existsSync(file) || !statSync(file).isFile()) missing.add(`${u} → ${raw}`); else if (hash && file.endsWith('.html') && !['quick', 'wheel', 'team', ...CATEGORIES.map(c => c.id)].includes(hash) && !readFileSync(file, 'utf8').includes(`id="${hash}"`)) noId.add(`${u} → ${raw}`);
}
ok(!missing.size, '站内链接、图片、脚本都存在', [...missing]); ok(!noId.size, '页内锚点都存在', [...noId]);
const map = [...rd('sitemap.xml').matchAll(/<loc>([^<]+)/g)].map(m => m[1].replace(HOST, '')), idx = Object.keys(H).filter(u => u !== '/404.html');
ok(map.slice().sort().join() === idx.sort().join(), `站点地图正好是 ${idx.length} 个页面`, [map.length, idx.length]);
const lone = idx.filter(u => u !== '/' && !Object.entries(H).some(([v, h]) => v !== u && h.includes(`href="${u}"`))); ok(!lone.length, '每页都有别的页面链到', lone);
const bad = [], seenT = new Map();
for (const u of idx) {
  const h = H[u], t = h.match(/<title>([^<]*)/)?.[1], d = h.match(/name="description" content="([^"]*)/)?.[1], c = h.match(/rel="canonical" href="([^"]*)/)?.[1];
  if (!t || !d || c !== HOST + u || (h.match(/<h1/g) ?? []).length !== 1 || !/<html lang="/.test(h)) bad.push(u); if (seenT.has(t)) bad.push(`${u} 标题和 ${seenT.get(t)} 相同`); seenT.set(t, u);
  for (const [, j] of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) try { JSON.parse(j); } catch { bad.push(u + ' 结构化数据坏了'); }
  if (/undefined|\[object |\bNaN\b|\{\w+\}<|TODO|Lorem/.test(h.replace(/<script[\s\S]*?<\/script>/g, ''))) bad.push(u + ' 有没填上的内容');
}
ok(!bad.length, '标题、描述、规范网址、唯一大标题、结构化数据都在', bad);
const alt = u => [...H[u].matchAll(/rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m => m[1] + m[2]).sort().join(); ok(new Set(['/', '/es/', '/fr/', '/de/', '/pt/', '/zh/'].map(alt)).size === 1 && alt('/').includes('x-default'), '六种语言互相指向一致');
// 词库
const ids = new Set(CATEGORIES.map(c => c.id)), packs = { en: WORDS_EN, ...Object.fromEntries(LOCALES.slice(1).map(l => [l, LOCALIZED_PACKS[l]])) };
for (const [l, w] of Object.entries(packs)) {
  const rows = w.map(x => (Array.isArray(x) ? x : [x.text, x.cat, x.diff, x.hint])), low = rows.map(r => r[0].toLowerCase()), dup = low.filter((x, i) => low.indexOf(x) !== i), odd = rows.filter(r => !ids.has(r[1]) || !['easy', 'medium', 'hard'].includes(r[2]) || !r[3] || r[0] !== r[0].trim() || /\s{2}/.test(r[0] + r[3])).map(r => r[0]);
  const leak = rows.filter(r => r[3] && r[3].toLowerCase().includes(r[0].toLowerCase())).map(r => r[0]); ok(!dup.length && !odd.length && !leak.length, `${l} 词库 ${rows.length} 个：不重复、分类难度提示齐全、提示不含答案`, { dup, odd, leak });
}
// 页面上写的词数
const count = (cats, diff) => WORDS_EN.filter(w => { const [, c, d] = Array.isArray(w) ? w : [w.text, w.cat, w.diff]; return (cats === 'all' || cats.includes(c)) && (!diff || diff === 'all' || d === diff); }).length, wrong = [];
for (const s of SPECIALTY_PAGES) {
  const cats = s.defaultCategories ?? 'all', n = count(cats, s.defaultDifficulty), total = count(cats), txt = JSON.stringify(s);
  for (const [m, a, plus] of txt.matchAll(/(\d[\d,]*)(\+?) (?:[\w&'-]+ ){0,3}(?:prompts|cards|words|stories|scenarios|songs|phrases)\b/g)) { const v = +a.replace(/,/g, ''); if (v < 40 || v === 120 || /seconds|20\d\d/.test(m)) continue; const okay = plus ? [n, total, WORDS_EN.length].some(k => k >= v && k < v * 1.25) : [n, total, WORDS_EN.length, ...CATEGORIES.map(c => count([c.id]))].includes(v); if (!okay) wrong.push([s.slug ?? s.path, m, n, total]); }
}
ok(!wrong.length, '专题页写的词数都对得上', wrong); ok(!/1,019/.test(Object.values(H).join('') + rd('llms.txt') + rd('llms-full.txt') + readFileSync(new URL('../README.md', import.meta.url), 'utf8')), '没有过期的总数 1,019');
// 列出整副词库的专题页：每个词都在页面上，小标题写的数目对得上
for (const s of SPECIALTY_PAGES.filter(x => ['songs-books-charades', 'disney-cartoon-charades'].includes(x.slug))) {
  const h = H[`/${s.slug}/`], all = WORDS_EN.filter(w => s.defaultCategories.includes(w[1])), shown = [...h.matchAll(/<li><b>([^<]+)<\/b>/g)].map(m => m[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
  const gone = all.filter(w => !shown.includes(w[0])).map(w => w[0]), heads = s.defaultCategories.map(c => (s.lists ?? []).find(l => l.cat === c)?.title ?? '');
  ok(!gone.length && shown.length === all.length && heads.every((t, i) => t.includes(String(count([s.defaultCategories[i]])))), `${s.slug} 列全了 ${all.length} 个词`, { 缺: gone.length, 页上: shown.length, heads });
}
const game = H['/online-charades-generator/']; ok(/<title>[^<]*Charades Game Generator/.test(game) && /<h1[^>]*>[^<]*Charades Game Generator/.test(game) && !Object.values(H).some(h => />\s*Online Charades Generator\s*</.test(h)), '“在线版”页主打 charades game generator，站内链接文字一致');
// 漏翻：其他语言页里不该出现英文界面词
const flat = o => Object.values(o).flatMap(v => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? flat(v) : [])), en = flat(I18N.en.ui).concat(flat(I18N.en.sections)).filter(s => s.length > 6 && / /.test(s));
for (const l of LOCALES.slice(1)) { const body = H[`/${l}/`].replace(/<script[\s\S]*?<\/script>/g, '').replace(/<footer[\s\S]*?<\/footer>/, ''); const hit = en.filter(s => body.includes(s)); const ks = o => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? ks(v).map(x => k + '.' + x) : [k])); const diff = ks(I18N.en.ui).filter(k => !ks(I18N[l].ui).includes(k) && !/nav\./.test(k)); ok(!hit.length && !diff.length, `${l} 没有漏翻`, { hit, diff }); }
// 说明文件里的链接
const ext = [...(rd('llms.txt') + rd('llms-full.txt')).matchAll(/https:\/\/onlinecharadesgenerator\.com(\/[^\s)>\]]*)/g)].map(m => m[1]).filter(u => !existsSync(D + u.slice(1) + (u.endsWith('/') ? 'index.html' : ''))); ok(!ext.length, 'llms 文件里的链接都存在', ext);
