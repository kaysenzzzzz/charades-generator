// 各套测试共用的小工具
export const U = process.env.SITE ?? 'http://127.0.0.1:4313';
export const ok = (c, m, got) => { console.log(c ? '通过' : '不通过', m, c || got === undefined ? '' : `｜实际 ${JSON.stringify(got)}`); if (!c) process.exitCode = 1; };
export const phone = { w: 393, h: 700, touch: true }, small = { w: 320, h: 568, touch: true };
export const word = p => p.ev('document.getElementById("cf-word").textContent');
export const text = (p, id) => p.ev(`document.getElementById("${id}").textContent`);
export const left = async p => +(await text(p, 'cf-left')).split('/')[0];
export const store = (p, lang = 'en') => p.ev(`JSON.parse(localStorage.getItem("charadesflow_state_v2_${lang}"))`);
export const score = p => p.ev('[...document.querySelectorAll("#cf-teams b")].map(b=>+b.textContent)');
export const pressed = (p, a) => p.ev(`[...document.querySelectorAll("[data-${a}][aria-pressed=true]")].map(b=>b.dataset.${a.replace(/-(\w)/g, (_, c) => c.toUpperCase())})`);
/** 剪贴板、下载、打印在无头浏览器里会弹窗，换成记数。 */
export const stub = p => p.ev(`(()=>{window.__copied=[];window.__down=[];window.__print=[];navigator.clipboard.writeText=async t=>{__copied.push(t)};navigator.canShare=undefined;HTMLAnchorElement.prototype.click=function(){__down.push(this.download)};window.print=()=>__print.push(document.querySelectorAll('.print-card').length);return 1})()`);
export const swipe = async (p, sel, dx) => {
  const [x, y] = await p.ev(`(()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return [r.x+r.width/2,r.y+60]})()`);
  await p.c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 4; i++) await p.c('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 4, y }] });
  await p.c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.sleep(200);
};
/** 最多同时开 6 页：再多机器忙不过来，点击和滚动会晚到，测试会误报。 */
export const all = (...jobs) => Promise.all(Array.from({ length: 6 }, async () => { while (jobs.length) await jobs.shift()(); }));
