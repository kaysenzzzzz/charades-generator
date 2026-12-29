// 用独立配置目录的无头 Chrome 跑脚本：node cdp.mjs steps.mjs
import { spawn } from 'node:child_process'; import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join, resolve } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'cdp-'));
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--host-resolver-rules=MAP *.pvuv.ai 127.0.0.1:9, MAP pvuv.ai 127.0.0.1:9', '--no-first-run', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const url = await new Promise((ok, no) => { let b = ''; ch.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(Error('Chrome 没起来 ' + b.slice(0, 300))), 15000); });
const ws = new WebSocket(url); await new Promise(r => { ws.onopen = r; });
let id = 0; const wait = new Map(), errors = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/pvuv/.test(m.params.entry.url)) errors.push(m.params.entry.text + ' ' + (m.params.entry.url ?? '')); };
const raw = (method, params = {}, sessionId) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
// 页面时钟固定从 2026-12-28 中午开始；at 可改起点，p.ev('__jump(毫秒)') 可往后拨；ctx 传另一页的 ctx 就是同一浏览器的第二个标签页
const CLOCK = at => `(()=>{const R=Date;let off=new R('${at}')-R.now();window.__jump=ms=>{off+=ms};window.Date=class extends R{constructor(...a){a.length?super(...a):super(R.now()+off)}static now(){return R.now()+off}}})()`;
export async function page({ w = 1280, h = 860, touch = false, dark = false, at = '2026-12-28T12:00:00', ctx } = {}) {
  ctx ??= (await raw('Target.createBrowserContext')).result.browserContextId;
  const t = (await raw('Target.createTarget', { url: 'about:blank', browserContextId: ctx, newWindow: true, width: w, height: h })).result.targetId, s = (await raw('Target.attachToTarget', { targetId: t, flatten: true })).result.sessionId;
  const c = (m, p) => raw(m, p, s); await c('Page.enable'); await c('Runtime.enable'); await c('Log.enable'); await c('Network.enable'); await c('Network.setBlockedURLs', { urls: ['*pvuv.ai*'] });   // 测试不计入访问统计
  await c('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK(at) });
  await c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: touch ? 2 : 1, mobile: touch }); if (touch) await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }, ...(touch ? [{ name: 'pointer', value: 'coarse' }] : [])] });
  const p = {
    c, ctx, errors, sleep: ms => new Promise(r => setTimeout(r, ms)),
    async go(u) { await c('Page.navigate', { url: u }); await p.sleep(900); for (let i = 0; i < 40 && !await p.ev('document.readyState==="complete"'); i++) await p.sleep(200); },
    async ev(js) { const r = (await c('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true, userGesture: true })).result; if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? 'eval'); return r.result.value; },
    async click(sel) { const at = () => p.ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); let b = await at(); for (let i = 0, was = ''; b && i < 30 && String(b) !== was; i++) { was = String(b); await p.sleep(40); b = await at(); }   /* 页面还在滚就等它停，免得点空 */ if (!b) throw Error('没有 ' + sel); if (touch) { await p.ev('window.__hit=0;addEventListener("click",()=>{window.__hit=1},{once:true,capture:true})'); /* 机器忙时点击来得晚，等它到了再往下走 */ await c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b[0], y: b[1] }] }); await c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); for (let i = 0; i < 50 && await p.ev('window.__hit===0').catch(() => false); i++) await p.sleep(30); } else for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: b[0], y: b[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); await p.sleep(160); },
    async type(t) { await c('Input.insertText', { text: t }); await p.sleep(60); },
    async key(k, code) { for (const type of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type, key: k === 'Space' ? ' ' : k, code: k, windowsVirtualKeyCode: code, ...(type === 'keyDown' && { Enter: { text: '\r' }, Space: { text: ' ' } }[k]) }); await p.sleep(80); },
    async shot(f, full) { const o = { format: 'png' }; if (full) { const m = (await c('Page.getLayoutMetrics')).result.cssContentSize; o.captureBeyondViewport = true; o.clip = { x: 0, y: 0, width: m.width, height: Math.min(m.height, 4000), scale: 1 }; } writeFileSync(f, Buffer.from((await c('Page.captureScreenshot', o)).result.data, 'base64')); },
  };
  return p;
}
try { await (await import(resolve(process.argv[2]))).default(page); } catch (e) { console.log('失败', e.message, e.stack.match(/[a-z]+\.mjs[^)]*/g)?.slice(0, 4).join(' ')); process.exitCode = 1; }
if (errors.length) console.log('页面报错', errors);
ws.close(); ch.kill('SIGKILL'); await new Promise(r => setTimeout(r, 400)); rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); process.exit();
