// 全部检查：node build.mjs && node test/run.mjs。自己起本地服务，一次跑两套（再多会把机器压垮），约一分半钟。
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const at = f => fileURLToPath(new URL(f, import.meta.url)), PORT = process.env.PORT ?? '4313';
const web = spawn('python3', ['-m', 'http.server', PORT, '--bind', '127.0.0.1', '--directory', at('../dist')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));
const run = args => new Promise(done => { let out = ''; const c = spawn('node', args, { env: { ...process.env, SITE: `http://127.0.0.1:${PORT}` } }); for (const s of [c.stdout, c.stderr]) s.on('data', d => { out += d; }); c.on('close', code => done({ code, out })); });
const pick = process.argv.slice(2), sets = [['check.mjs'], ['cdp.mjs', 'bugs.mjs'], ['cdp.mjs', 'play.mjs'], ['cdp.mjs', 'feel.mjs'], ['cdp.mjs', 'state.mjs']].filter(s => !pick.length || pick.some(p => s.at(-1).startsWith(p)));
const all = [], todo = sets.map((s, i) => [s, i]); await Promise.all([1, 2].map(async () => { while (todo.length) { const [s, i] = todo.shift(); all[i] = await run(s.map(at)); } })); web.kill();
all.forEach((r, i) => { const lines = r.out.trim().split('\n'); console.log(`== ${sets[i].at(-1)}：通过 ${lines.filter(l => l.startsWith('通过')).length}`); lines.filter(l => !l.startsWith('通过')).forEach(l => console.log(l.slice(0, 700))); if (r.code) process.exitCode = 1; });
