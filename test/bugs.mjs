// 2026-12-28 在旧版上复现过的错，逐条回归
import { U, ok, phone, word, text, left, store, score, pressed, stub, all } from './lib.mjs';
export default page => all(
  async () => { // 空格只在没有焦点时换词
    const p = await page(); await p.go(U + '/'); const a = await word(p);
    await p.ev('document.querySelector("details summary").focus();1'); const was = await p.ev('document.querySelector("details").open');
    await p.key('Space', 32); ok(await word(p) === a, '焦点在常见问题上按空格，词不换');
    await p.ev('document.activeElement.blur();scrollTo(0,0);1'); await p.key('Space', 32); ok(await word(p) !== a, '没有焦点时按空格换词');
  },
  async () => { // 从“全部”点一个分类
    const p = await page(phone); await p.go(U + '/'); await p.click('[data-topic=animals]');
    ok(String(await pressed(p, 'topic')) === 'animals', '从“全部”点动物，只选中动物', await pressed(p, 'topic')); ok(/Animals/.test(await text(p, 'cf-tag')), '卡片换成动物词');
    await p.click('[data-topic=food]'); ok(String(await pressed(p, 'topic')) === 'animals,food', '再点美食，两类都选中');
    await p.click('[data-topic=animals]'); await p.click('[data-topic=food]'); ok(String(await pressed(p, 'topic')) === 'all', '全部取消后回到“全部”');
  },
  async () => { // 自己的词没有提示
    const p = await page(phone); await p.go(U + '/'); await p.click('#cf-custom-btn'); await p.type('Uncle Bob singing'); await p.click('#cf-custom-save'); await p.sleep(200);
    ok(await word(p) === 'Uncle Bob singing', '自己的词上了卡片', await word(p)); ok(await p.ev('getComputedStyle(document.getElementById("cf-hint")).display') === 'none', '没有提示时不显示提示按钮');
  },
  ...['/', '/disney-cartoon-charades/', '/es/', '/fr/', '/de/', '/pt/', '/zh/'].map(u => async () => {
    const p = await page(phone); await p.go(U + u);
    const r = await p.ev('["cf-word","cf-generate-btn"].map(i=>Math.round(document.getElementById(i).getBoundingClientRect().bottom))'); ok(r[1] <= 700, `手机第一屏能看到词和抽词按钮 ${u}`, r);
  }),
  async () => { // 转盘不再乱加分
    const p = await page(phone); await p.go(U + '/'); await p.click('[data-mode-btn=wheel]'); const n = await left(p);
    for (let i = 0; i < 3; i++) await p.click('#cf-spin'); await p.sleep(200); ok(String((await store(p)).teams.map(t => t.score)) === '0,0', '转盘连点三次，分数不动'); ok(n - await left(p) <= 2, '转盘连点三次，不多耗词', n - await left(p));
  },
  async () => { // 没得分也能分享战绩图
    const p = await page(phone); await p.go(U + '/'); await stub(p); await p.click('[data-mode-btn=team]'); await p.click('#cf-start'); await p.click('#cf-skip'); await p.ev('__jump(61000);1'); await p.sleep(500);
    await p.click('#cf-sum-share'); await p.sleep(700); ok((await p.ev('__down.length')) === 1, '没得分时点分享战绩图，能生成图片'); ok(!await p.ev('!document.getElementById("cf-toast").hidden'), '没有失败提示');
  },
  async () => { // 别人的词单不覆盖自己的
    const p = await page(phone); await p.go(U + '/'); await stub(p); await p.click('#cf-custom-btn'); await p.type('Mine one\nMine two'); await p.click('#cf-custom-save');
    const deck = Buffer.from(JSON.stringify(['Shared one', 'Shared two', 'Ça va 你好'])).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    await p.go(`${U}/?deck=${deck}`); ok(/^(Shared|Ça)/.test(await word(p)), '分享链接直接出对方的词', await word(p)); ok(await p.ev('!document.getElementById("cf-shared").hidden'), '说明这是分享的词单');
    await p.click('#cf-generate-btn'); ok(String((await store(p)).customWords) === 'Mine one,Mine two', '自己存的词没被覆盖', (await store(p)).customWords);
    await p.go(U + '/'); ok(/^Mine/.test(await word(p)), '回到首页还是自己的词', await word(p));
  },
  async () => { // 刷新不丢词
    const p = await page(phone); await p.go(U + '/'); for (let i = 0; i < 3; i++) await p.click('#cf-generate-btn'); const a = await word(p), n = await left(p);
    await p.go(U + '/'); ok(await word(p) === a, '刷新后还是那个词'); ok(await left(p) === n, '刷新后剩余数不变', [n, await left(p)]);
  },
  async () => { // 锁屏时计时器照走
    const p = await page(phone); await p.go(U + '/'); await p.click('#cf-timer'); await p.ev('__jump(30000);1'); await p.sleep(400); ok(/^0:(29|30)$/.test(await text(p, 'cf-time')), '锁屏 30 秒，计时器走了 30 秒', await text(p, 'cf-time'));
    await p.ev('__jump(40000);1'); await p.sleep(400); ok(await text(p, 'cf-time') === '0:00' && /up/i.test(await text(p, 'cf-time-label')), '到点停在 0:00 并写明时间到');
    await p.click('#cf-timer'); ok(await text(p, 'cf-time') === '1:00', '再点一下从头计时', await text(p, 'cf-time'));
  },
);
