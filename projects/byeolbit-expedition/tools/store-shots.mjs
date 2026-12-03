// 콘솔 등록용 스크린샷: app 폴더에서 `npm run build` 후, projects/byeolbit-expedition 에서 `node tools/store-shots.mjs`
// 실제 빌드(dist)를 vite preview로 띄워 Playwright Chromium으로 찍는다. 390x844, 2배(= 780x1688 PNG), 서울 2026-12-03 20:10 고정.
// 만드는 것: assets/store-01.png ~ store-05.png(메인 자동 전투, 끌어서 합치기, 큰 먹구름, 자리 비움 보상, 요정 도감).
// 광고는 아직 꺼져 있으므로 광고 버튼이 없는 실제 출시 화면 그대로 찍는다. 콘솔 오류가 있으면 실패로 끝난다.
import { mkdirSync } from 'node:fs';
import { KEY, loadPlaywright, makeSave, startServer, wait } from './common.mjs';

const { chromium } = loadPlaywright();
const { url: URL, stop } = await startServer();
const T = Date.parse('2026-12-03T11:10:00Z'); // 서울 20:10
const OUT = 'assets';
mkdirSync(OUT, { recursive: true });
const errors = [];
const browser = await chromium.launch();

async function open(save) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: T });
  await p.addInitScript(([k, v]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(k, v);
      sessionStorage.setItem('seeded', '1');
    }
  }, [KEY, JSON.stringify(save)]);
  await p.goto(URL);
  await p.waitForSelector('.app:not(.loading)');
  await p.clock.runFor(300);
  return { p, ctx };
}
const shot = async (p, n) => {
  await wait(450); // 창이 올라오는 움직임(실제 시간)이 끝난 뒤
  await p.screenshot({ path: `${OUT}/store-${n}.png` });
  console.log(`store-${n}.png`);
};

/** 떠오르는 '+숫자'가 두 개 이상 겹쳐 보이지 않을 때까지 시계를 조금씩 돌린다 */
async function calm(p) {
  for (let i = 0; i < 80; i++) {
    if ((await p.$$('.float')).length <= 1) return;
    await p.clock.runFor(100);
  }
}

const mid = makeSave({ lastSeen: T, stage: 23, runBest: 27, bestStage: 27, coins: 123456789, dust: 3, grid: [9, 8, 8, 7, 6, 6, 5, 4, 3, 2, 1, 1, 0, 0, 0], maxTier: 9, upg: { atk: 14, coin: 9, summon: 2 }, summonCount: 88, prestiges: 1, quests: { day: '2026-12-03', summon: 20, merge: 4, kill: 99, claimed: [false, false, false], bonus: false } });

// 1) 메인: 요정들이 자동으로 먹구름을 걷는 중
{
  const { p, ctx } = await open(mid);
  await p.clock.runFor(2600);
  await calm(p);
  await shot(p, '01');
  await ctx.close();
}
// 2) 같은 요정끼리 끌어서 합치기(끄는 동안 합칠 수 있는 칸이 금빛)
{
  const { p, ctx } = await open(mid);
  await p.clock.runFor(1200);
  await calm(p);
  const a = await p.locator('[data-cell="1"]').boundingBox();
  const b = await p.locator('[data-cell="2"]').boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  for (let i = 1; i <= 8; i++) await p.mouse.move(a.x + a.width / 2 + ((b.x - a.x) * i * 0.8) / 8, a.y + a.height / 2 - 10 * (i / 8));
  await shot(p, '02');
  await p.mouse.up();
  await ctx.close();
}
// 3) 10스테이지마다 나오는 큰 먹구름(30초 막대)
{
  const strong = makeSave({ lastSeen: T, stage: 9, runBest: 9, bestStage: 9, killsInStage: 4, enemyHp: 1, coins: 2400, grid: [5, 4, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 5 });
  const { p, ctx } = await open(strong);
  await p.clock.runFor(2700);
  await shot(p, '03');
  await ctx.close();
}
// 4) 자리 비운 3시간 동안 모은 별사탕
{
  const { p, ctx } = await open(makeSave({ stage: 15, runBest: 15, bestStage: 15, coins: 100, grid: [6, 5, 5, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 6, lastSeen: T - 3 * 3600_000 }));
  await p.waitForSelector('[aria-label="자리 비움 보상"]');
  await shot(p, '04');
  await ctx.close();
}
// 5) 요정 도감
{
  const { p, ctx } = await open(mid);
  await p.click('.tab:has-text("도감")');
  await p.clock.runFor(300);
  await calm(p);
  await shot(p, '05');
  await ctx.close();
}

await browser.close();
stop();
if (errors.length) {
  console.log('콘솔 오류:', errors);
  process.exit(1);
}
console.log('완료, 콘솔 오류 0개');
