// 手感和版面：按钮够大、不横向溢出、连点不丢、减少动态效果、字放得下、颜色看得清
import { readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { U, ok, phone, small, word, left, all } from './lib.mjs';
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const pages = readdirSync(DIST, { recursive: true }).filter(f => f.endsWith('index.html')).map(f => '/' + f.replace('index.html', ''));
const HOMES = ['/', '/es/', '/fr/', '/de/', '/pt/', '/zh/'];
/** 看得见的按钮里，点按区域小于 44 的。 */
const tiny = `[...document.querySelectorAll('button,select,.links a,.langs a,.foot li a,.tiles a,summary,.brand')].filter(e=>e.checkVisibility()).map(e=>{const r=e.getBoundingClientRect();return [e.id||e.textContent.trim().slice(0,20),Math.round(r.width),Math.round(r.height)]}).filter(([,w,h])=>w<44||h<43.5)`;
/** 文字和底色的对比度，低于标准的列出来。 */
const faint = `(()=>{const L=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])},P=s=>(s.match(/[\\d.]+/g)||[]).map(Number),out=[];
for(const e of document.querySelectorAll('body *')){if(!e.checkVisibility()||e.closest('[disabled],svg,.ghost,[inert]')||![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()))continue;const s=getComputedStyle(e);if(s.clipPath!=='none')continue;let bg=[255,255,255],st=[];for(let n=e;n;n=n.parentElement){const c=P(getComputedStyle(n).backgroundColor);if(c.length===3||c[3]>0){st.push(c);if(c.length===3||c[3]===1)break}}bg=st.pop()||bg;while(st.length){const t=st.pop();bg=bg.slice(0,3).map((v,i)=>v*(1-t[3])+t[i]*t[3])}
const f=P(s.color),a=L(f),b=L(bg),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),px=parseFloat(s.fontSize),big=px>=24||(px>=18.66&&s.fontWeight>=700);if(r<(big?3:4.5))out.push([e.textContent.trim().slice(0,24),+r.toFixed(2)])}return [...new Map(out.map(o=>[o[0],o])).values()].slice(0,8)})()`;
/** 按钮和标题里被从中间断开的单词。 */
const split = `[...document.querySelectorAll('button,h1,h2,h3,.tiles a,.word')].filter(e=>e.checkVisibility()).flatMap(e=>{const w=document.createTreeWalker(e,4),out=[];for(let n;n=w.nextNode();)for(const m of n.data.matchAll(/[\\p{L}\\p{N}]+/gu)){if(/[\\u4e00-\\u9fff]/.test(m[0]))continue;const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);if(new Set([...r.getClientRects()].map(q=>Math.round(q.top))).size>1)out.push(m[0])}return out})`;
export default page => all(
  ...[small, phone].map(d => async () => { // 单词不从中间断开
    const p = await page(d); for (const u of HOMES) { await p.go(U + u); const bad = []; for (const m of ['quick', 'wheel', 'team']) { await p.click(`[data-mode-btn=${m}]`); await p.sleep(200); bad.push(...await p.ev(split)); } ok(!bad.length, `${d.w} 宽按钮和标题里的单词不断开 ${u}`, [...new Set(bad)]); }
  }),
  ...[0, 1, 2].map(k => async () => { // 全部页面：320 宽不横向滚动、按钮够大
    const p = await page(small);
    for (const u of pages.filter((_, i) => i % 3 === k)) {
      await p.go(U + u); const w = await p.ev('document.documentElement.scrollWidth'), t = await p.ev(tiny);
      ok(w <= 320, `320 宽不横向溢出 ${u}`, w); ok(!t.length, `点按区域都不小于 44 ${u}`, t);
    }
  }),
  async () => { // 其余宽度
    const bad = []; await Promise.all([[360, 640], [768, 1024], [852, 393], [1024, 768], [1280, 800]].map(async ([w, h]) => { const p = await page({ w, h, touch: w < 1000 }); for (const u of ['/', '/de/', '/fr/', '/charades-word-list/']) { await p.go(U + u); const s = await p.ev('document.documentElement.scrollWidth'); if (s > w) bad.push([w, u, s]); } }));
    ok(!bad.length, '360 到 1280 宽都不横向溢出', bad);
  },
  ...HOMES.map(u => async () => { // 全屏和结算：没有东西顶出屏幕边
    const p = await page(small), out = d => p.ev(`[...document.querySelectorAll('#${d} button,#${d} .card,#${d} h2')].filter(e=>e.checkVisibility()).filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth-12}).map(e=>[e.id||e.textContent.trim().slice(0,20),Math.round(e.getBoundingClientRect().right)])`);
    await p.go(U + u + '#team'); await p.click('#cf-start'); await p.sleep(400); let bad = [...await out('cf-full'), ...await p.ev(split)]; await p.click('#cf-got'); await p.click('#cf-skip'); await p.ev('__jump(61000);1'); await p.sleep(500); bad.push(...await out('cf-sum')); ok(!bad.length, `320 宽全屏和结算都在屏内、单词不断开 ${u}`, bad);
  }),
  async () => { // 往下滚过再转，转盘和结果要看得全
    const p = await page(phone); await p.go(U + '/charades-wheel/'); await p.ev('scrollTo(0,380);1'); await p.click('#cf-spin'); await p.sleep(700); await p.ev('document.getElementById("cf-spin").click();1'); await p.sleep(500); const r = await p.ev('(()=>{const w=document.getElementById("cf-win"),r=w.getBoundingClientRect();return [w.hidden,Math.round(r.top),Math.round(r.bottom)]})()'); ok(!r[0] && r[1] >= 0 && r[2] <= 700, '往下滚过再转，结果卡完整可见', r);
  },
  async () => { // 团队、转盘、结算里的按钮
    const p = await page(small); await p.go(U + '/de/'); await p.click('[data-mode-btn=wheel]'); await p.sleep(200); let t = await p.ev(tiny); ok(!t.length, '转盘里的按钮够大', t); await p.click('[data-mode-btn=team]'); await p.sleep(200); t = await p.ev(tiny); ok(!t.length, '团队里的按钮够大', t);
    await p.click('#cf-start'); const f = await p.ev('["cf-got","cf-skip","cf-full-word"].map(i=>Math.round(document.getElementById(i).getBoundingClientRect().bottom))'); ok(Math.max(...f) <= 568, '全屏卡一屏放得下', f); for (let i = 0; i < 14; i++) await p.click('#cf-got');
    await p.ev('__jump(61000);1'); await p.sleep(500); const b = await p.ev('Math.round(document.getElementById("cf-sum-next").getBoundingClientRect().bottom)'); ok(b <= 568, '结算很长时，“下一队”按钮仍在屏内', b); t = await p.ev(tiny.replace("'button,", "'#cf-sum button,").replace(',select,.links a,.langs a,.foot li a,.tiles a,summary,.brand', '')); ok(!t.length, '结算里的按钮够大', t);
  },
  async () => { // 连点
    const p = await page(phone); await p.go(U + '/'); const n = await left(p), [x, y] = await p.ev('(()=>{const r=document.getElementById("cf-generate-btn").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()');
    for (let i = 0; i < 10; i++) { await p.c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await p.c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.sleep(45); }
    await p.sleep(300); ok(await left(p) === n - 10, '飞快点 10 下，正好换 10 个', n - await left(p)); await p.sleep(400); ok(await p.ev('!document.querySelector(".ghost")'), '飞走的卡片都清掉了');
    const q = await page(phone); await q.go(U + '/#team'); await q.click('#cf-start'); const z = await q.ev('(()=>{const r=document.getElementById("cf-got").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()');
    for (let i = 0; i < 8; i++) { await q.c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: z[0], y: z[1] }] }); await q.c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await q.sleep(45); }
    await q.sleep(200); ok(await q.ev('document.getElementById("cf-full-hits").textContent') === '8', '猜对连点 8 下，正好 8 分');
  },
  async () => { // 减少动态效果
    const p = await page(phone); await p.c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await p.go(U + '/'); await p.ev('document.getElementById("cf-generate-btn").click();1'); ok(await p.ev('document.getAnimations().length===0&&!document.querySelector(".ghost")'), '减少动态效果时，换词没有动画');
    await p.click('[data-mode-btn=wheel]'); await p.click('#cf-spin'); await p.sleep(150); ok(await p.ev('!document.getElementById("cf-win").hidden'), '减少动态效果时，转盘直接出结果');
  },
  ...HOMES.map(u => async () => { // 全部词按真实点按过一遍：小屏的卡片和全屏卡都放得下，不在词中间断开
    const p = await page(small); await p.c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await p.go(U + u); if (await p.ev('document.getElementById("cf-sound").getAttribute("aria-pressed")') === 'true') await p.click('#cf-sound');
    const bad = await p.ev(`(async()=>{await document.fonts.ready;const n=window.__CHARADES_WORDS__.length,out=[],id=i=>document.getElementById(i),look=e=>{const b=e.parentNode,h=parseFloat(getComputedStyle(e).fontSize),r=document.createRange(),s=e.textContent,f=e.firstChild;if(e.scrollWidth>b.clientWidth||e.offsetHeight>b.clientHeight)return out.push(s);for(const m of s.matchAll(/[\\p{L}\\p{N}]+/gu)){if(/[\\u4e00-\\u9fff]/.test(m[0]))continue;r.setStart(f,m.index);r.setEnd(f,m.index+m[0].length);const q=r.getBoundingClientRect();if(q.height>h*1.6)out.push(s)}};
for(let i=0;i<n;i++){id('cf-generate-btn').click();look(id('cf-word'))}id('cf-full-btn').click();for(let i=0;i<n;i++){id('cf-full-next').click();look(id('cf-full-word'))}return [n,[...new Set(out)]]})()`);
    ok(!bad[1].length, `全部 ${bad[0]} 个词在 320 宽都放得下、不断开 ${u}`, bad[1].slice(0, 20));
  }),
  ...[false, true].map(dark => async () => { // 颜色
    const p = await page({ dark }); for (const u of ['/', '/charades-word-list/', '/how-to-play/', '/privacy-policy/', '/charades-wheel/']) { await p.go(U + u); const f = await p.ev(faint); ok(!f.length, `${dark ? '深色' : '浅色'}文字看得清 ${u}`, f); }
    await p.go(U + '/#team'); let f = await p.ev(faint); await p.click('#cf-start'); f = [...f, ...await p.ev(faint)]; await p.click('#cf-got'); await p.ev('__jump(61000);1'); await p.sleep(500); f = [...f, ...await p.ev(faint)]; ok(!f.length, `${dark ? '深色' : '浅色'}团队、全屏、结算文字看得清`, f);
  }),
);
