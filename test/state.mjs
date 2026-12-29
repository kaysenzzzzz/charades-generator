// 2026-12-28 审查里抓到的状态错乱：回合、比分、牌组、筛选要始终对得上眼前看到的
import { U, ok, phone, small, word, text, left, store, score, pressed, stub, all } from './lib.mjs';
const hidden = (p, id) => p.ev(`document.getElementById("${id}").hidden`), open = (p, id) => p.ev(`document.getElementById("${id}").open`);
const own = async (p, words) => { await p.click('#cf-custom-btn'); await p.type(words); await p.click('#cf-custom-save'); await p.sleep(600); };
const link = words => `/?deck=${Buffer.from(JSON.stringify(words)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
const spin = async p => { await p.click('#cf-spin'); await p.sleep(100); await p.click('#cf-hub'); for (let i = 0; i < 40 && await hidden(p, 'cf-win'); i++) await p.sleep(100); return text(p, 'cf-win-word'); };
const log = p => p.ev('[...document.querySelectorAll("#cf-sum-words button")].map(b=>b.textContent)');
export default page => all(
  async () => { // 减队伍时，被减掉那队的回合不能算到别人头上
    const p = await page(phone); await p.go(U + '/#team'); await p.click('[data-teams="3"]'); await p.click('[data-turn="2"]'); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('[data-teams="2"]');
    ok(await text(p, 'cf-start') === 'Start Round' && String(await score(p)) === '0,0', '减掉正在玩的队，它的回合一起撤掉', [await text(p, 'cf-start'), await score(p)]);
    await p.click('#cf-toast button'); ok(await text(p, 'cf-start') === 'Resume' && String(await score(p)) === '0,0,1', '撤销后那一队和它的回合都回来', [await text(p, 'cf-start'), await score(p)]);
  },
  async () => { // 手动减分后再撤销，分数不会变负
    const p = await page(phone); await p.go(U + '/#team'); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('[data-i="0"][data-add="-1"]'); await p.click('#cf-start'); await p.click('#cf-undo'); ok(String(await score(p)) === '0,0', '撤销不会扣成负分', await score(p));
  },
  async () => { // 分享词单和自己的局分开
    const p = await page(phone); await p.go(U + '/#team'); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); const w = (await store(p)).play.cur;
    await p.go(U + link(['Shared one', 'Shared two', 'Shared three'])); await p.click('[data-mode-btn=team]'); ok(await text(p, 'cf-start') === 'Start Round' && String(await score(p)) === '0,0', '打开别人的词单，是新的一局', [await text(p, 'cf-start'), await score(p)]);
    await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('#cf-shared a'); await p.sleep(900); await p.click('[data-mode-btn=team]'); ok((await store(p)).play?.cur === w && String(await score(p)) === '1,0', '离开后回到自己原来那局', [(await store(p)).play?.cur, await score(p)]);
    await p.click('#cf-start'); await p.click('#cf-got'); ok(!/^Shared/.test(await text(p, 'cf-full-word')), '自己的局里不混进别人的词');
    await p.go(U + link(['Shared one', 'Shared two', 'Shared three'])); await p.click('[data-mode-btn=team]'); ok(await text(p, 'cf-start') === 'Resume' && String(await score(p)) === '1,0', '再打开同一份词单，接着玩', [await text(p, 'cf-start'), await score(p)]);
  },
  async () => { // 两副分享词单轮着打开，各是各的局
    const p = await page(phone), A = U + link(['Alpha one', 'Alpha two', 'Alpha three']), B = U + link(['Beta one', 'Beta two', 'Beta three']); await p.go(A + '#team'); await p.click('#cf-start'); await p.click('#cf-got'); await p.ev('__jump(20000)'); await p.sleep(400); await p.click('#cf-full-close'); const t = await text(p, 'cf-hint');
    await p.go(B + '#team'); ok(await text(p, 'cf-start') === 'Start Round' && String(await score(p)) === '0,0', '另一副词单从头开始', await score(p)); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-got'); await p.click('#cf-full-close');
    await p.go(A + '#team'); ok(await text(p, 'cf-start') === 'Resume' && String(await score(p)) === '1,0' && await text(p, 'cf-hint') === t, '回到第一副，比分和剩余时间都在', [await score(p), await text(p, 'cf-hint'), t]);
  },
  async () => { // 转盘转着的时候改筛选、换玩法
    const p = await page(phone); await p.go(U + '/movies-charades-generator/#wheel'); await p.click('[data-kind=topics]'); await p.sleep(300); await p.click('#cf-spin'); await p.sleep(300); await p.click('[data-topic=movies]'); await p.sleep(3600); ok(await hidden(p, 'cf-win'), '转着时改筛选，旧盘面不再出结果', await text(p, 'cf-win-word'));
    const w = await spin(p); ok(await p.ev(`window.__CHARADES_WORDS__.some(x=>x.text===${JSON.stringify(w)}&&x.cat==='disney')`), '转着时取消一个分类，再转只出剩下那类的词', w);
    await p.click('#cf-spin'); await p.sleep(200); await p.click('[data-mode-btn=quick]'); await p.click('[data-topic=animals]'); await p.sleep(3400); ok(!p.errors.length, '转着时切走再改分类，不报错', p.errors);
  },
  async () => { // 全屏里按暂停后直接刷新，时间不能补回来
    const p = await page(phone); await p.go(U + '/#team'); await p.click('#cf-start'); await p.ev('__jump(25000)'); await p.sleep(400); await p.click('#cf-full-clock'); const t = await text(p, 'cf-full-time'); await p.go(U + '/#team'); ok((await text(p, 'cf-hint')).endsWith(t), '暂停后刷新，剩余时间不变', [t, await text(p, 'cf-hint')]);
  },
  async () => { // 改了自己的词单，返回不能退回删掉的词
    const p = await page(phone); await p.go(U + '/'); await own(p, 'Old word'); await p.click('#cf-custom-btn'); await p.type('x'); await p.ev('document.getElementById("cf-custom-text").value="New word";1'); await p.click('#cf-custom-save'); await p.sleep(600); ok(await word(p) === 'New word', '换成新词', await word(p)); if (!await p.ev('document.getElementById("cf-back").disabled')) await p.click('#cf-back'); ok(await word(p) !== 'Old word', '返回不会退到已删掉的词', await word(p));
  },
  async () => { // 回合留在开局的那一页：别的页看不到它的词，回来还能接着玩
    const p = await page(phone); await p.go(U + '/hard-charades-for-adults/#team'); await p.click('#cf-start'); await p.click('#cf-got'); await p.ev('__jump(20000)'); await p.sleep(400); await p.click('#cf-full-close'); const w = (await store(p)).play.cur, t = await text(p, 'cf-hint');
    await p.go(U + '/kids-charades-generator/#team'); ok(await text(p, 'cf-start') === 'Start Round' && String(await score(p)) === '1,0', '到儿童页是新回合，已得的分还在', [await text(p, 'cf-start'), await score(p)]);
    await p.go(U + '/hard-charades-for-adults/#team'); ok(await text(p, 'cf-start') === 'Resume' && await text(p, 'cf-hint') === t && (await store(p)).play.cur === w, '回到原来那页，词和剩余时间都在', [await text(p, 'cf-start'), await text(p, 'cf-hint'), t]);
    await p.go(U + '/kids-charades-generator/#team'); await p.click('#cf-start'); ok(await p.ev('document.getElementById("cf-undo").disabled') && /Kids|Animals|Disney|School/.test(await text(p, 'cf-full-tag')), '儿童页开的回合只有儿童页的词', await text(p, 'cf-full-tag'));
  },
  async () => { // 长词单的链接也要打得开（服务器只收约 8 KB 的网址）
    const p = await page(phone); await p.go(U + '/'); await stub(p); const words = Array.from({ length: 120 }, (_, i) => `这是一个比较长的自己写的词条第${i}号`); await p.click('#cf-custom-btn'); await p.ev(`document.getElementById("cf-custom-text").value=${JSON.stringify(words.join('\n'))};1`); await p.click('#cf-custom-share'); await p.sleep(200); const u = await p.ev('__copied[0]');
    ok(u.split('#')[0].length < 7000, '发给服务器的部分不超过 7000 字符', u.split('#')[0].length); const q = await page(phone); await q.go(u); ok(await left(q) === 120 && words.includes(await word(q)), '朋友打开能看到全部 120 个词', [await left(q), await word(q)]);
    await q.click('#cf-shared a'); await q.sleep(900); ok(!words.includes(await word(q)) && await left(q) > 900, '退出后回到普通词库', await left(q));
  },
  async () => { // 全屏里的小动作
    const p = await page({ w: 1280, h: 800 }); await p.go(U + '/#team'); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-skip'); const w = await text(p, 'cf-full-word'); await p.key('Space'); await p.sleep(100); ok((await score(p))[0] === 2 && await text(p, 'cf-full-word') !== w, '点过跳过再按空格，算猜对', await score(p));
    await p.click('#cf-full-clock'); ok(await p.ev('document.getElementById("cf-undo").disabled'), '暂停时不能撤销'); await p.click('#cf-full-close'); await p.click('[data-teams="3"]'); await p.click('#cf-end'); await p.click('#cf-sum-next'); await p.click('#cf-start'); await p.click('#cf-full-close'); await p.click('#cf-end'); await p.click('#cf-sum-next'); await p.click('#cf-start'); await p.click('#cf-full-close'); await p.click('[data-teams="2"]'); ok(!/cleared/i.test(await text(p, 'cf-toast')), '减队时比分没清，就不说清零了', await text(p, 'cf-toast'));
  },
  async () => { // 只有一个词的转盘：没有白线划过词面；结算“1 个”用单数
    const p = await page(phone); await p.go(U + '/es/'); await p.click('#cf-custom-btn'); await p.ev('document.getElementById("cf-custom-text").value="Uno";1'); await p.click('#cf-custom-save'); await p.click('[data-mode-btn=wheel]'); await p.sleep(200);
    const px = await p.ev('(()=>{const c=document.getElementById("cf-canvas"),r=c.width/2,x=c.getContext("2d");return [.1,.2,.3].map(k=>[...x.getImageData(r+r*k,r,1,1).data].slice(0,3).join())})()'); ok(!px.includes('255,255,255') && new Set(px).size === 1, '一格转盘上没有白线', px);
    await p.go(U + '/es/#team'); await p.click('[data-topic=all]'); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('#cf-end'); ok(/^1 Acierto ·/.test(await text(p, 'cf-sum-hits')), '猜对 1 个用单数', await text(p, 'cf-sum-hits'));
  },
  async () => { // 结算没点“下一队”就换页：轮到下一队，不带旧词
    const p = await page(phone); await p.go(U + '/hard-charades-for-adults/#team'); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('#cf-end'); await p.go(U + '/kids-charades-generator/#team');
    ok(!await p.ev('document.getElementById("cf-sum").open') && (await store(p)).turn === 1 && await text(p, 'cf-start') === 'Start Round' && String(await score(p)) === '1,0', '换页后轮到第二队，比分还在', [(await store(p)).turn, await text(p, 'cf-start'), await score(p)]);
  },
  async () => { // 返回只回到当时那副牌里还有的词
    const edit = async (p, t) => { await p.click('#cf-custom-btn'); await p.ev(`document.getElementById("cf-custom-text").value=${JSON.stringify(t)};1`); await p.click('#cf-custom-save'); await p.sleep(400); }, shut = (p, id) => p.ev(`document.getElementById("${id}").disabled`);
    const p = await page(phone); await p.go(U + '/'); await edit(p, 'Titanic\nElephant'); await p.click('#cf-generate-btn'); await edit(p, 'Brand new'); for (let i = 0; i < 5 && !await shut(p, 'cf-back'); i++) { await p.click('#cf-back'); const w = await word(p), t = String(await pressed(p, 'topic')); ok(t !== 'own' || w === 'Brand new', '改掉的词就算词库里也有，也不再冒充自己的词', [w, t]); }
    const q = await page(phone); await q.go(U + '/'); await edit(q, 'Custom alpha\nCustom beta\nCustom gamma'); await q.click('#cf-generate-btn'); await q.click('#cf-custom-btn'); await q.click('#cf-custom-clear'); await q.click('#cf-toast button'); await q.click('#cf-back'); ok(/^Custom/.test(await word(q)) && /\/ 3$/.test(await text(q, 'cf-left')), '清空、撤销、再返回，还在自己的 3 个词里', [await word(q), await text(q, 'cf-left')]);
    const r = await page(phone); await r.go(U + '/'); const w = await word(r); await r.ev('location.hash="animals";1'); await r.sleep(500); await r.click('#cf-back'); ok(await word(r) === w && /1020$/.test(await text(r, 'cf-left')), '从菜单进动物再返回，词和分类一起回来', [await word(r), w, await text(r, 'cf-left')]);
  },
  async () => { // 分享词单里点菜单，还在这副词单里；刷新也在
    const long = Array.from({ length: 120 }, (_, i) => `朋友写的一个比较长的词条第${i}号啊`);
    for (const [name, words] of [['短', ['Un', 'Deux', 'Trois']], ['长', long]]) {
      const code = link(words).slice(7), p = await page({ w: 1280, h: 800 }); await p.go(U + '/fr/' + (name === '长' ? '#' : '?') + 'deck=' + code); const n = words.length, here = async () => await left(p) >= n - 3 && (await text(p, 'cf-left')).endsWith(`/ ${n}`) && !await hidden(p, 'cf-shared');
      await p.click('#cf-nav a[href$="#wheel"]'); await p.sleep(700); ok(await here() && String(await pressed(p, 'mode-btn')) === 'wheel', `${name}链接：菜单里点转盘，还是朋友的词单`, [await text(p, 'cf-left'), await pressed(p, 'mode-btn')]);
      await p.click('#cf-nav a[href$="#how"]'); await p.sleep(700); ok(await here() && await p.ev('scrollY') > 300, `${name}链接：看规则也不离开词单`, [await text(p, 'cf-left'), await p.ev('scrollY')]);
      await p.ev('document.querySelector(".skip").click();1'); await p.sleep(500); await p.ev('location.reload();1').catch(() => {}); await p.sleep(1200); ok(await here(), `${name}链接：跳到正文、再刷新，词单还在`, await text(p, 'cf-left'));
      await p.click('#cf-shared a'); await p.sleep(900); ok(/ 141$/.test(await text(p, 'cf-left')) && await hidden(p, 'cf-shared'), `${name}链接：点退出才回普通词库`, await text(p, 'cf-left'));
    }
  },
  async () => { // 窄屏四队、最长的队名：四个比分和“下一队”都看得见
    for (const v of [{ w: 360, h: 640, touch: true }, small]) {
      const p = await page(v); await p.go(U + '/#team'); await p.click('[data-teams="4"]'); await p.ev('[...document.querySelectorAll("[data-name]")].forEach((e,i)=>{e.value=["WeekendTriviaChampions","InternationalFilmClub","WWWWWWWWWWWWWWWWWWWWWWWW","Team Sky"][i];e.dispatchEvent(new Event("input",{bubbles:true}))});1'); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('#cf-end');
      const see = () => p.ev('(()=>{const s=document.getElementById("cf-sum"),d=s.getBoundingClientRect();return [s.scrollWidth-s.clientWidth,...[...document.querySelectorAll("#cf-sum-teams b,#cf-sum-next")].map(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=d.left&&r.right<=d.right&&r.top>=d.top&&r.bottom<=Math.min(d.bottom,innerHeight)})]})()'), good = a => a[0] <= 0 && a.length === 6 && a.slice(1).every(Boolean);
      const a = await see(); ok(good(a), `${v.w} 宽轮末：长队名不挤掉比分`, a); await p.click('#cf-sum-finish'); await p.sleep(300); const b = await see(); ok(good(b), `${v.w} 宽终局：长队名不挤掉比分`, b);
    }
  },
  async () => { // 先选难度再选没有这种词的分类
    const p = await page(phone); await p.go(U + '/funny-charades-words/'); await p.click('[data-topic=all]'); await p.click('[data-level=easy]'); await p.click('[data-topic=tricky]'); ok(await left(p) > 0 && String(await pressed(p, 'level')) === 'all', '难度自动回到“全部”，不给空牌', [await left(p), await pressed(p, 'level')]);
    await p.go(U + '/404.html'); ok(await p.ev('document.querySelector(".sub").getBoundingClientRect().top<document.querySelector(".big").getBoundingClientRect().top'), '404 页先说明再给按钮');
  },
  async () => { // 短词单的团队轮：每个词只出一次
    const p = await page(phone); await p.go(U + '/'); await own(p, 'One\nTwo\nThree'); await p.click('[data-mode-btn=team]'); await p.click('#cf-start'); for (let i = 0; i < 3; i++) await p.click('#cf-got'); await p.sleep(200);
    ok(await open(p, 'cf-sum') && new Set(await log(p)).size === 3 && (await log(p)).length === 3 && (await store(p)).teams[0].score === 3, '3 个词的词单，一轮最多 3 分，词出完就结算', [await log(p), (await store(p)).teams]); ok(await text(p, 'cf-sum-title') === 'Round over', '词出完写“本轮结束”', await text(p, 'cf-sum-title'));
    await p.click('#cf-sum-next'); await p.click('#cf-start'); ok(['One', 'Two', 'Three'].includes(await text(p, 'cf-full-word')), '下一队照常有词');
  },
  async () => { // 短词单循环：每一圈都不漏词
    const p = await page(phone); await p.go(U + '/'); await own(p, 'One\nTwo\nThree'); const seen = [await word(p)]; for (let i = 0; i < 8; i++) { await p.click('#cf-generate-btn'); seen.push(await word(p)); }
    ok([0, 3, 6].every(i => new Set(seen.slice(i, i + 3)).size === 3), '3 个词连抽三圈，每圈都是 3 个不同的词', seen);
    await p.click('[data-mode-btn=wheel]'); await p.click('#cf-reshuffle'); await p.click('#cf-refill'); const got = []; for (let i = 0; i < 3; i++) got.push(await spin(p)); ok(new Set(got).size === 3, '3 个词的转盘，转三次出三个不同的词', got); ok(await left(p) === 0, '三个都转过才算用完', await left(p)); ok(['One', 'Two', 'Three'].includes(await spin(p)), '用完后自动洗牌接着转');
    ok(await p.ev('document.querySelector("[data-kind=topics]").disabled'), '自己的词单没有主题，主题转盘不可选');
  },
  async () => { // 主题转盘守住分类和难度
    const p = await page(phone); await p.go(U + '/movies-charades-generator/#wheel'); await p.click('[data-level=hard]'); await p.click('[data-kind=topics]'); const tags = [];
    for (let i = 0; i < 6; i++) { await spin(p); await p.click('#cf-win-show'); tags.push(await text(p, 'cf-win-tag')); } ok(tags.every(x => /(Movies|Disney).* · Hard/.test(x)), '主题转盘只出选中的分类和难度', tags);
  },
  async () => { // 返回要连筛选一起回去
    const p = await page(phone); await p.go(U + '/'); const w = await word(p); await p.click('[data-topic=animals]'); await p.click('#cf-back'); ok(await word(p) === w && String(await pressed(p, 'topic')) === 'all', '换分类后点返回，词和分类一起回到之前', [await word(p), await pressed(p, 'topic')]);
    await p.click('[data-many="5"]'); await p.sleep(700); await p.click('#cf-back'); ok(await word(p) === w && String(await pressed(p, 'many')) === '1', '从 5 个词返回，个数也回到 1', [await word(p), await pressed(p, 'many')]);
  },
  async () => { // 清空自己的词，撤销后整个状态回来
    const p = await page(phone); await p.go(U + '/'); await own(p, 'One\nTwo\nThree'); await p.sleep(600); const w = await word(p); await p.click('#cf-custom-btn'); await p.click('#cf-custom-clear'); await p.click('#cf-toast button'); ok(await word(p) === w && String(await pressed(p, 'topic')) === 'own', '清空后撤销，词单重新选中', [await word(p), await pressed(p, 'topic')]);
  },
  async () => { // 平局、同一副牌的挑战链接
    const p = await page(phone), url = link(['Shared one', 'Shared two']); await p.go(U + url); await stub(p); await p.click('[data-mode-btn=team]'); for (let i = 0; i < 2; i++) { await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('#cf-end'); await p.sleep(200); if (!i) await p.click('#cf-sum-next'); }
    await p.click('#cf-sum-finish'); await p.click('#cf-sum-copy'); const c = await p.ev('__copied[0]'); ok(/Team Sun \+ Team Moon: 1 pt\./.test(c), '平局时复制的战绩写两队', c); ok(c.endsWith(url), '别人的词单玩完，挑战链接还是这副牌', c);
  },
  async () => { // 全屏里暂停
    const secs = t => t.split(':').reduce((m, x) => m * 60 + +x, 0);
    const p = await page(phone); await p.go(U + '/#team'); await p.click('#cf-start'); const w = await text(p, 'cf-full-word'); await p.click('#cf-full-clock'); const s = await text(p, 'cf-full-time'); ok(await text(p, 'cf-full-word') !== w, '暂停时不露出词', await text(p, 'cf-full-word')); ok(await text(p, 'cf-got') === 'Resume', '暂停时大按钮变成继续', await text(p, 'cf-got'));
    await p.click('#cf-got'); ok(await text(p, 'cf-full-word') === w && (await score(p))[0] === 0 && [0, 1].includes(secs(s) - secs(await text(p, 'cf-full-time'))), '点继续：同一个词、不加分、时间接着走', [await text(p, 'cf-full-word'), await score(p), s]);
  },
  async () => { // 小屏选“每次 10 个”，要看得到这 10 个
    const p = await page(small); await p.go(U + '/'); await p.click('[data-many="10"]'); await p.sleep(700); const y = await p.ev('document.querySelector("#cf-many li").getBoundingClientRect().top'); ok(y > 0 && y < 300, '选 10 个后，第一个词就在眼前', y);
  },
  async () => { // 压哨那个词最常要改判，必须一眼看到
    const p = await page(small); await p.go(U + '/#team'); await p.click('[data-teams="4"]'); await p.click('#cf-start'); for (let i = 0; i < 12; i++) await p.click('#cf-got'); const w = await text(p, 'cf-full-word'); await p.ev('__jump(61000);1'); await p.sleep(500);
    const r = await p.ev(`(()=>{const b=[...document.querySelectorAll('#cf-sum-words button')].find(b=>b.textContent===${JSON.stringify(w)}).getBoundingClientRect(),e=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return [e?.textContent,b.top,innerHeight]})()`); ok(r[0] === w, '压哨词露在外面，点得到', r);
  },
  async () => { // 弹窗开着时点了带 # 的链接，弹窗要让开
    const p = await page(phone); await p.go(U + '/#team'); await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('#cf-end'); await p.ev('location.hash="#wheel";1'); await p.sleep(300); ok(!await open(p, 'cf-sum') && !await hidden(p, 'cf-wheel'), '切到转盘，结算弹窗自动关');
  },
  async () => { // 每种语言的每个分类都够玩，没有词的难度点不动
    for (const l of ['es', 'fr', 'de', 'pt', 'zh']) { const p = await page(phone); await p.go(`${U}/${l}/`); const n = await p.ev('(()=>{const c={};window.__CHARADES_WORDS__.forEach(w=>{c[w.cat]=(c[w.cat]||0)+1});return Object.entries(c).filter(x=>x[1]<6)})()'); ok(!n.length, `${l} 每个分类至少 6 个词`, n); }
    const p = await page(phone); await p.go(U + '/funny-charades-words/'); await p.click('[data-topic=all]'); await p.click('[data-topic=tricky]'); ok(await p.ev('document.querySelector("[data-level=easy]").disabled&&!document.querySelector("[data-level=hard]").disabled'), '没有简单词的分类，“简单”变灰');
  },
  async () => { // 坏的分享链接
    const p = await page(phone); await p.go(U + '/?deck=not_valid'); ok(!await hidden(p, 'cf-toast') && /link/i.test(await text(p, 'cf-toast')), '坏的分享链接会说明', await text(p, 'cf-toast')); await p.go(U + '/'); ok(await hidden(p, 'cf-toast'), '正常打开没有提示');
  },
  async () => { // 键盘
    const p = await page({}); await p.go(U + '/'); await p.click('[data-topic=animals]'); const a = await word(p); await p.key('Space', 32); ok(await word(p) !== a && String(await pressed(p, 'topic')) === 'animals', '点过分类再按空格，是换词不是取消分类', [a, await word(p), await pressed(p, 'topic')]);
    await p.click('#cf-full-btn'); const b = await text(p, 'cf-full-word'); await p.key('Space', 32); const c = await text(p, 'cf-full-word'); ok(c !== b, '全屏里空格换词'); await p.key('ArrowLeft', 37); ok(await text(p, 'cf-full-word') === b, '全屏里左键回到上一个', [b, await text(p, 'cf-full-word')]);
  },
  async () => { // 时间到了再转转盘，计时器回到开头
    const p = await page(phone); await p.go(U + '/#wheel'); await p.click('#cf-timer'); await p.ev('__jump(61000);1'); await p.sleep(400); await spin(p); ok(await text(p, 'cf-time') === '1:00', '时间到后再转，计时器回满', await text(p, 'cf-time'));
  },
  async () => { // 儿童页、词表搜索
    const p = await page({}); await p.go(U + '/kids-charades-generator/'); const bad = await p.ev('window.__CHARADES_WORDS__.filter(w=>["kids","animals","disney","school"].includes(w.cat)&&/rick and morty|south park|deadpool|beer|wine|tossing a salad/i.test(w.text)).map(w=>w.text)'); ok(!bad.length, '儿童页没有成人向的词', bad);
    await p.go(U + '/charades-word-list/'); await p.ev('document.getElementById("wl-search").focus();1'); await p.type('creme brulee'); await p.sleep(200); ok(/^1 /.test(await text(p, 'wl-count')), '不打重音也能搜到', await text(p, 'wl-count'));
  },
);
