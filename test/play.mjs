// 三种玩法从头玩到尾
import { U, ok, phone, word, text, left, store, score, pressed, stub, swipe, all } from './lib.mjs';
export default page => all(
  async () => { // 快速抽词
    const p = await page(phone); await p.go(U + '/'); await stub(p); const seen = [await word(p)]; const n = await left(p);
    for (let i = 0; i < 25; i++) { await p.click('#cf-generate-btn'); seen.push(await word(p)); }
    ok(new Set(seen).size === 26, '连抽 25 次不重复', new Set(seen).size); ok(await left(p) === n - 25, '剩余数正好少 25', [n, await left(p)]);
    await p.click('#cf-back'); ok(await word(p) === seen[24], '后退回到上一个词'); ok(await left(p) === n - 24, '后退后剩余数还回去');
    await p.click('#cf-hint'); const h = await text(p, 'cf-hint'); ok(h !== 'Show Acting Hint' && h.length > 3, '提示能看', h); await p.click('#cf-hint'); ok(await text(p, 'cf-hint') === 'Show Acting Hint', '再点收起提示');
    await p.click('[data-many="5"]'); await p.sleep(700); ok(await p.ev('new Set([...document.querySelectorAll("#cf-many b")].map(b=>b.textContent)).size') === 5, '一次抽 5 个，都不同');
    await p.click('#cf-copy'); ok((await p.ev('__copied[0]')).split('\n').length === 5, '复制 5 个词'); await p.sleep(2000); ok(await p.ev('!!document.querySelector("#cf-copy svg")') && await text(p, 'cf-copy') === 'Copy List', '复制后按钮图标和文字恢复');
    await p.click('[data-level=hard]'); ok(await p.ev('[...document.querySelectorAll("#cf-many small")].every(s=>/Hard/.test(s.textContent))'), '选困难后全是困难词');
    await p.go(U + '/'); ok(String(await pressed(p, 'many')) === '5' && String(await pressed(p, 'level')) === 'hard', '刷新后个数和难度还在');
    const m = await left(p); await p.click('#cf-reshuffle'); const f = await left(p); ok(f > m, '洗牌后剩余数回满'); await p.click('#cf-toast button'); ok(await left(p) === m, '洗牌能撤销', [m, await left(p)]);
  },
  async () => { // 抽完一整副
    const p = await page({}); await p.go(U + '/holiday-new-year-charades/'); await p.click('[data-level=hard]'); const n = await left(p), seen = [await word(p)];
    for (let i = 1; i < n; i++) { await p.ev('document.getElementById("cf-generate-btn").click();1'); seen.push(await word(p)); }
    ok(new Set(seen).size === n && n > 5, `抽完 ${n} 个才重复`, [new Set(seen).size, n]); await p.click('#cf-generate-btn'); ok(/played|Shuffled/.test(await text(p, 'cf-toast')) && await word(p), '抽完自动洗牌并说明', await text(p, 'cf-toast'));
  },
  async () => { // 团队一整场
    const p = await page(phone); await p.go(U + '/'); await stub(p); await p.click('[data-mode-btn=team]');
    await p.ev('const i=document.querySelector("[data-name=\\"0\\"]");i.focus();i.select();1'); await p.type('Foxes'); ok(await word(p) === 'Foxes', '改队名，卡片跟着变', await word(p));
    await p.click('#cf-start'); ok(await p.ev('document.getElementById("cf-full").open') && await p.ev('document.getElementById("cf-full-clock").classList.contains("on")'), '开始后全屏出词并计时');
    const w1 = await text(p, 'cf-full-word'); for (const b of ['#cf-got', '#cf-got', '#cf-skip', '#cf-got']) await p.click(b);
    ok(await text(p, 'cf-full-hits') === '3', '猜对 3 个，跳过 1 个', await text(p, 'cf-full-hits')); await p.click('#cf-undo'); ok(await text(p, 'cf-full-hits') === '2', '撤销退回一分');
    await swipe(p, '#cf-full-card', 130); ok(await text(p, 'cf-full-hits') === '3', '右滑加一分'); await swipe(p, '#cf-full-card', -130); ok(await text(p, 'cf-full-hits') === '3', '左滑不加分'); await swipe(p, '#cf-full-card', 25); ok((await store(p)).play.log.length === 5, '轻轻碰一下不算滑');
    await p.ev('__jump(20000);1'); await p.sleep(300); const cur = await text(p, 'cf-full-word'); await p.go(U + '/'); await stub(p);
    ok(await p.ev('!document.getElementById("cf-full").open') && await text(p, 'cf-start') === 'Resume', '刷新后可以继续这一轮', await text(p, 'cf-start')); ok(!(await p.ev('document.getElementById("cf-game").innerText')).includes(cur), '暂停时不露出当前的词');
    await p.click('#cf-start'); ok(await text(p, 'cf-full-word') === cur, '继续时还是那个词'); const s = +(await text(p, 'cf-full-time')).split(':')[1]; ok(s > 25 && s < 40, '继续时时间接着走', s);
    await p.click('#cf-full-clock'); const a = await text(p, 'cf-full-time'); await p.ev('__jump(9000);1'); await p.sleep(400); ok(await text(p, 'cf-full-time') === a, '暂停后不走'); await p.click('#cf-full-clock');
    await p.ev('__jump(60000);1'); await p.sleep(500); ok(await p.ev('document.getElementById("cf-sum").open') && await text(p, 'cf-sum-title') === "Time's up!", '到点出结算');
    const log = await p.ev('[...document.querySelectorAll("#cf-sum-words button")].map(b=>[b.textContent,b.getAttribute("aria-pressed")])'); ok(log.length === 6 && log.at(-1)[0] === w1 && log[0][1] === 'false', '结算列出每个词，压哨那个排最前，默认没猜对', log);
    await p.click('#cf-sum-words li:first-child button'); ok(/^4/.test(await text(p, 'cf-sum-hits')) && (await store(p)).teams[0].score === 4, '点一下压哨那个词补一分');
    await p.click('#cf-sum-next'); ok(await word(p) === 'Team Moon' && !await p.ev('document.getElementById("cf-sum").open'), '换到下一队', await word(p));
    await p.click('#cf-start'); await p.click('#cf-got'); await p.click('#cf-full-close'); await p.click('#cf-end'); await p.sleep(300); ok(await text(p, 'cf-sum-title') === 'Round over', '提前结束写“本轮结束”', await text(p, 'cf-sum-title'));
    await p.click('#cf-sum-finish'); ok(await text(p, 'cf-sum-title') === 'Foxes wins!', '终局报出赢家', await text(p, 'cf-sum-title')); await p.click('#cf-sum-share'); await p.sleep(600); ok(await p.ev('__down.length') === 1, '终局能分享战绩图'); await p.click('#cf-sum-copy'); ok(/Foxes: 4 pts/.test(await p.ev('__copied[0]')), '复制的战绩对得上', await p.ev('__copied[0]'));
    await p.click('#cf-sum-next'); ok(String(await score(p)) === '0,0' && /Round 1/.test(await text(p, 'cf-tag')), '再来一局，分数清零'); await p.click('#cf-toast button'); ok(String(await score(p)) === '4,1', '清零能撤销', await score(p));
  },
  async () => { // 队伍增减、手动改分
    const p = await page({}); await p.go(U + '/es/#team'); await p.click('[data-teams="4"]'); await p.click('[data-i="3"][data-add="1"]'); await p.click('[data-i="3"][data-add="1"]'); await p.click('[data-i="0"][data-add="-1"]');
    ok(String(await score(p)) === '0,0,0,2', '手动加减分，不会低于 0', await score(p)); await p.click('[data-teams="2"]'); ok((await score(p)).length === 2, '能减到两队'); await p.click('#cf-toast button'); ok(String(await score(p)) === '0,0,0,2', '减队误删分数能撤销', await score(p));
    await p.click('[data-turn="2"]'); ok(await word(p) === 'Equipo Estrella', '能指定哪队先来', await word(p));
  },
  async () => { // 转盘
    const p = await page({}); await p.go(U + '/charades-wheel/'); ok(await p.ev('!document.getElementById("cf-wheel").hidden'), '转盘页打开就是转盘');
    const n = await left(p); await p.click('#cf-spin'); await p.sleep(3300); const w = await text(p, 'cf-win-word'); ok(w && await p.ev('!document.getElementById("cf-win").hidden'), '转完给出一个词', w); ok(await left(p) === n - 1, '转一次用掉一个词');
    const hit = await p.ev(`(()=>{const c=document.getElementById('cf-canvas'),a=+c.style.transform.match(/rotate\\((.+)rad/)[1],arc=Math.PI/6,at=Math.floor((((-Math.PI/2-a)%(2*Math.PI))+2*Math.PI)%(2*Math.PI)/arc);const x=c.getContext('2d'),r=c.width/2,m=(at+.5)*arc,q=x.getImageData(r+Math.cos(m)*r*.3,r+Math.sin(m)*r*.3,1,1).data;return [at,...q]})()`); ok(hit[4] === 255, '指针对着的那一格有颜色', hit);
    await p.click('#cf-spin'); await p.sleep(120); await p.click('#cf-hub'); await p.sleep(400); ok(await text(p, 'cf-win-word') !== w, '转的时候再点一下，直接出结果，而且换了词');
    await p.click('[data-kind=topics]'); await p.click('#cf-spin'); await p.sleep(100); await p.click('#cf-hub'); await p.sleep(400); const topic = await text(p, 'cf-win-word'); ok(await p.ev('!document.getElementById("cf-win-show").hidden'), '转主题时词先藏着', topic);
    await p.click('#cf-win-show'); const v = await text(p, 'cf-win-word'); ok(v !== topic && topic.includes((await text(p, 'cf-win-tag')).split(' · ')[0].replace(/^\S+ /, '')), '点了才看到词，而且属于这个主题', [topic, v, await text(p, 'cf-win-tag')]);
    await p.click('[data-topic=animals]'); await p.click('[data-kind=words]'); await p.click('#cf-spin'); await p.sleep(100); await p.click('#cf-hub'); await p.sleep(400); ok(/Animals/.test(await text(p, 'cf-win-tag')), '只选动物，转出来的就是动物', await text(p, 'cf-win-tag'));
  },
  async () => { // 转动时方形画布的角不能把手机页面撑宽（撑宽后点按会偏位）
    const p = await page({ w: 390, h: 664, touch: true }); await p.go(U + '/charades-wheel/'); await p.click('[data-kind=topics]'); await p.click('#cf-spin'); let m = 0; for (let i = 0; i < 14; i++) { m = Math.max(m, await p.ev('Math.max(innerWidth,document.documentElement.scrollWidth)')); await p.sleep(230); } ok(m === 390, '转盘转动时页面不变宽', m);
    await p.click('#cf-win-show'); await p.click('#cf-timer'); ok(await text(p, 'cf-time-label') === 'Pause', '转完再点计时器，点得准', await text(p, 'cf-time-label'));
  },
  async () => { // 自己的词：存、分享、清空、撤销、上限
    const p = await page(phone); await p.go(U + '/zh/'); await stub(p); await p.click('#cf-custom-btn'); await p.type('老板来了\n老板来了\n  猫 & "狗" <b>  \n\nÉté 🎉'); await p.click('#cf-custom-share'); await p.sleep(150);
    ok(String((await store(p, 'zh')).customWords) === '老板来了,猫 & "狗" <b>,Été 🎉', '去重、去空行、保留特殊字符', (await store(p, 'zh')).customWords);
    const url = await p.ev('__copied[0]'), q = await page({}); await q.go(url); const got = new Set([await word(q)]); for (let i = 0; i < 2; i++) { await q.click('#cf-generate-btn'); got.add(await word(q)); } ok([...got].sort().join() === ['老板来了', '猫 & "狗" <b>', 'Été 🎉'].sort().join(), '分享链接在别人那里原样打开', [...got]); ok(!(await store(q, 'zh')).customWords.length, '对方自己的词单不受影响');
    await p.click('#cf-custom-clear'); ok(!(await store(p, 'zh')).customWords.length, '能清空'); await p.click('#cf-toast button'); ok((await store(p, 'zh')).customWords.length === 3, '清空能撤销');
    await p.ev(`document.getElementById('cf-custom-text').value=Array.from({length:130},(_,i)=>'词'+i).join('\\n');1`); await p.click('#cf-custom-save'); ok((await store(p, 'zh')).customWords.length === 120 && /120/.test(await text(p, 'cf-toast')), '超过 120 个会说明只留前 120 个');
  },
  async () => { // 坏链接、坏存档不崩
    const p = await page({}); await p.go(U + '/?deck=%%%notvalid'); ok(await word(p) === 'Titanic', '坏的分享链接照常打开', await word(p));
    await p.ev(`localStorage.setItem('charadesflow_state_v2_en','{"teams":[{"name":5}],"usedWords":"x","customWords":[null,3],"play":{"cur":1},"turn":9,"secs":7}');localStorage.setItem('charadesflow_view_v1_/','{"topics":["nope"],"cur":[1],"mode":"zzz","many":99}');1`); await p.go(U + '/'); await p.click('#cf-generate-btn'); ok((await word(p)).length > 1 && (await left(p)) > 1000, '坏存档照常打开', await word(p));
  },
  async () => { // 两个标签页
    const p = await page({}); await p.go(U + '/'); const q = await page({ ctx: p.ctx }); await q.go(U + '/'); await q.click('#cf-custom-btn'); await q.type('Tab two'); await q.click('#cf-custom-save'); await p.sleep(200); await p.click('#cf-generate-btn'); ok(String((await store(p)).customWords) === 'Tab two', '另一个标签页存的词不会被冲掉', (await store(p)).customWords);
  },
  async () => { // 打印
    const p = await page({}); await p.go(U + '/animal-charades-generator/'); await stub(p); await p.click('#cf-print'); ok(await p.ev('__print[0]') === 24, '默认打印 24 张', await p.ev('__print')); await p.ev('document.getElementById("cf-print-n").value="all";1'); await p.sleep(350); await p.click('#cf-print');
    const n = +(await text(p, 'cf-left')).split('/')[1]; ok(await p.ev('__print[1]') === n, '打印全部，张数等于词数', [await p.ev('__print'), n]); await p.sleep(350); await p.click('#cf-generate-btn'); ok(await p.ev('!document.querySelector(".print-sheet")&&!document.documentElement.classList.contains("printing")'), '打印完恢复页面');
    await p.go(U + '/charades-word-list/'); await stub(p); const row = 'getComputedStyle(e).display!=="none"', shown = () => p.ev(`+[...document.querySelectorAll('.big')].map(b=>b.textContent.replace(/,/g,'').match(/Print (\\d+)/)?.[1]).find(Boolean)`); ok(await shown() === 1020, '词表页打印按钮写着 1,020 张', await shown());
    await p.ev('document.querySelector("input[type=search],.finder input").focus();1'); await p.type('penguin'); await p.sleep(200); const k = await shown(); ok(k > 0 && k < 10, '搜索后张数跟着变', k); await p.ev('[...document.querySelectorAll(".big")].find(b=>/Print/.test(b.textContent)).click();1'); ok(await p.ev('__print[0]') === k, '打印的就是搜到的', await p.ev('__print'));
  },
  async () => { // 地址里的 #、菜单
    const p = await page(phone); await p.go(U + '/de/#movies'); ok(String(await pressed(p, 'topic')) === 'movies', '#movies 直接选电影', await pressed(p, 'topic')); await p.click('#cf-menu'); await p.click('#cf-nav a[href$="#wheel"]'); await p.sleep(200); ok(await p.ev('document.getElementById("cf-game").dataset.mode') === 'wheel' && await p.ev('!document.getElementById("cf-nav").classList.contains("open")'), '菜单点转盘，切过去并收起');
    await p.click('[data-mode-btn=quick]'); await p.click('#cf-menu'); await p.click('#cf-nav a[href$="#wheel"]'); await p.sleep(200); ok(await p.ev('document.getElementById("cf-game").dataset.mode') === 'wheel', '同一个链接再点一次也有反应');
  },
);
