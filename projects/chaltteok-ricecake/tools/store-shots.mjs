// 콘솔 등록용 스크린샷: app 폴더에서 `npm run build` 후, projects/chaltteok-ricecake 에서 `node tools/store-shots.mjs`
// 실제 빌드(dist)를 vite preview로 띄워 Playwright Chromium으로 찍는다. 390x844, 2배(= 780x1688 PNG), 서울 2026-12-03 20:10 고정.
// 만드는 것: assets/store-01.png ~ store-05.png(손님 주문, 피버, 자리 비움 보상, 가게 꾸미기, 떡 도감). 콘솔 오류가 하나라도 있으면 실패로 끝난다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const OUT = join(ROOT, 'assets');
const KEY = 'game.v1';
const T = Date.parse('2026-12-03T11:10:00Z'); // 서울 20:10

function loadPlaywright() {
  for (const base of [import.meta.url, '/tmp/x.js', '/opt/node22/lib/node_modules/x.js']) {
    try {
      return createRequire(base)('playwright');
    } catch {
      /* 다음 위치 */
    }
  }
  throw new Error('playwright를 찾지 못했어요');
}
const { chromium } = loadPlaywright();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: APP, stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* 이미 꺼짐 */ } };
let ready = false;
for (let i = 0; i < 80 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>찰떡 떡집 키우기</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) { stop(); throw new Error('미리보기 서버가 뜨지 않았어요'); }
mkdirSync(OUT, { recursive: true });

/** 한참 키운 떡집(실제로 1~2시간 플레이하면 닿는 정도) */
const save = (over = {}) => ({
  version: 2,
  coins: 48_200,
  total: 215_000,
  tapLevel: 4,
  helpers: { apprentice: 18, master: 12, mill: 7, branch: 2 },
  decor: 4,
  lastTick: T,
  streak: 4,
  lastCheckIn: '2026-12-03',
  stats: { taps: 2400, orders: 38, customers: 41, fevers: 9, hires: 39, missions: 14 },
  missions: [],
  nextMission: 14,
  tutorial: 5,
  ...over,
});

const errors = [];
const b = await chromium.launch();
async function open(seed, query = '') {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ko-KR', timezoneId: 'Asia/Seoul', hasTouch: false });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: T });
  if (seed) await p.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(seed)]);
  await p.goto(URL + query);
  await p.waitForSelector('.app:not(.loading)');
  await p.clock.runFor(300);
  return { p, ctx };
}
const shot = async (p, n) => { await wait(350); await p.screenshot({ path: join(OUT, `store-${n}.png`) }); console.log(`store-${n}.png`); };
const tapCake = async (p, times, gap = 90) => {
  const box = await p.locator('.cake-btn').boundingBox();
  for (let i = 0; i < times; i++) {
    await p.mouse.move(box.x + box.width / 2 + ((i * 17) % 40) - 20, box.y + box.height / 2 + ((i * 11) % 30) - 15);
    await p.mouse.down();
    await p.mouse.up();
    await p.clock.runFor(gap);
  }
};

// 1) 손님 주문: 손님이 와서 떡을 주문, 일부 채운 상태
{
  const { p, ctx } = await open(save());
  await p.clock.runFor(3500); // 첫 손님(3초)
  await p.waitForSelector('.bubble');
  await tapCake(p, 3, 260);
  await p.clock.runFor(200);
  await shot(p, '01');
  await ctx.close();
}
// 2) 피버: 쉬지 않고 연타 → 6초 동안 3배
{
  const { p, ctx } = await open(save({ decor: 5 }));
  await tapCake(p, 26, 70);
  await p.clock.runFor(900); // 떠오르는 숫자가 겹쳐 쌓이지 않게 비운 뒤
  await tapCake(p, 1, 0);
  await p.clock.runFor(150);
  await shot(p, '02');
  await ctx.close();
}
// 3) 다시 들어오면: 자리 비운 3시간 동안 도우미가 판 떡(광고 없이 받는 기본 보상)
{
  const { p, ctx } = await open(save({ lastTick: T - 3 * 3600_000 }));
  await p.waitForSelector('[role=dialog]');
  await shot(p, '03');
  await ctx.close();
}
// 4) 가게 꾸미기(큰 가마솥까지 단 가게)
{
  const { p, ctx } = await open(save({ decor: 6, coins: 1_250_000, total: 3_400_000, helpers: { apprentice: 25, master: 20, mill: 14, branch: 8, factory: 3 } }));
  await p.getByRole('tab', { name: '가게 꾸미기' }).click();
  await p.clock.runFor(200);
  await shot(p, '04');
  await ctx.close();
}
// 5) 떡 도감(7종 열림)
{
  const { p, ctx } = await open(save({ decor: 6, coins: 2_100_000, total: 18_500_000, helpers: { apprentice: 30, master: 25, mill: 18, branch: 10, factory: 5, delivery: 1 } }));
  await p.getByRole('tab', { name: '떡 도감' }).click();
  await p.clock.runFor(200);
  await shot(p, '05');
  await ctx.close();
}

await b.close();
stop();
if (errors.length) {
  console.log('콘솔 오류:', errors);
  process.exit(1);
}
console.log('완료, 콘솔 오류 0개');
