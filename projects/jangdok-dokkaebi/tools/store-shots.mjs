// 콘솔 등록용 스크린샷: app 폴더에서 `npm run build` 후, projects/jangdok-dokkaebi 에서 `node tools/store-shots.mjs`
// 실제 빌드(dist)를 vite preview로 띄워 Playwright Chromium으로 찍는다. 390x844, 2배(= 780x1688 PNG).
// 판 모양은 미리보기 전용 window.__jangdok 으로 만든다(웨이브·힘 단계). 그림·글자는 실제 게임 화면 그대로.
// 만드는 것: assets/store-01.png ~ store-05.png. 콘솔 오류가 하나라도 있으면 실패로 끝난다.
import { join } from 'node:path';
import { ROOT, loadPlaywright, makeSave, openPage, stageRun, startServer, wait } from './common.mjs';

const OUT = join(ROOT, 'assets');
const { chromium } = loadPlaywright();
const { url, stop } = await startServer();
const browser = await chromium.launch();
const errors = [];
const open = (save = makeSave()) => openPage(browser, url, { save, errors });
const snap = async (p, n) => {
  await wait(300);
  await p.screenshot({ path: join(OUT, `store-0${n}.png`) });
  console.log(`store-0${n}.png`);
};

// 1. 한창 싸우는 웨이브 7: 반딧불 친구·금줄·초롱·솔잎
{
  const { p, ctx } = await open();
  await p.click('text=장독대 지키러 가기');
  await stageRun(p, { wave: 7, levels: { orb: 2, flies: 2, rope: 2, lamp: 2, needle: 1 }, maxHp: 100, hp: 88, ff: 14, need: 31, runFor: 6500 });
  await snap(p, 1);
  await ctx.close();
}
// 2. 힘 고르기: 진화 카드
{
  const { p, ctx } = await open();
  await p.click('text=장독대 지키러 가기');
  await stageRun(p, { wave: 5, levels: { flies: 2, moon: 1, lamp: 1 }, ff: 0, need: 24, runFor: 3500 });
  await p.evaluate(() => {
    const r = window.__jangdok.run();
    r.pending = 1;
    r.offer = ['flies', 'needle', 'lid'];
  });
  await snap(p, 2);
  await ctx.close();
}
// 3. 대장 웨이브 10: 진화한 힘들
{
  const { p, ctx } = await open();
  await p.click('text=장독대 지키러 가기');
  await stageRun(p, { wave: 10, levels: { orb: 3, gust: 3, flies: 3, moon: 2, lid: 1 }, maxHp: 120, hp: 104, ff: 22, need: 43, runFor: 8000 });
  await snap(p, 3);
  await ctx.close();
}
// 4. 첫 화면: 기록·오늘 밤의 축복
{
  const { p, ctx } = await open(makeSave({ bestWave: 16, streak: 6 }));
  await snap(p, 4);
  await ctx.close();
}
// 5. 결과: 새 최고 기록
{
  const { p, ctx } = await open(makeSave({ bestWave: 11 }));
  await p.click('text=장독대 지키러 가기');
  await stageRun(p, { wave: 13, levels: { orb: 3, needle: 3, rope: 2, lamp: 1, lid: 2 }, maxHp: 140, hp: 140, need: 52, runFor: 4000 });
  await p.evaluate(() => {
    const r = window.__jangdok.run();
    r.kills = 286;
    r.t = 263;
    r.hp = 0;
  });
  await p.waitForSelector('#result-title');
  await snap(p, 5);
  await ctx.close();
}

await browser.close();
stop();
if (errors.length) {
  console.error('콘솔 오류:', errors);
  process.exit(1);
}
console.log('스크린샷 5장 완료');
