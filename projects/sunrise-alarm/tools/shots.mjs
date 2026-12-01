// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/sunrise-alarm 에서 `node tools/shots.mjs`
// 390x844, 2배, 서울 시간. 어두운 화면 기본 + 라이트 모드. 공유 카드는 원본(1080x1350)도 저장.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';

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
const freePort = () => new Promise((res) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const KEY = 'haemaji-alimi.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>해맞이 알리미</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const SEEN = ['2026-11-21', '2026-11-23', '2026-11-26', '2026-11-27', '2026-11-29', '2026-12-01', '2026-12-02'];
const BASE = { v: 1, onboarded: true, placeId: 'seoul-mapo', spotId: 'ganjeolgot', wish: '', keepWish: false, wishOnCard: true, seen: SEEN, newYears: [] };

const b = await chromium.launch();
async function ctx(colorScheme, time, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.install({ time: new Date(time) });
  return p;
}
const shot = (p, name, full = false) => p.screenshot({ path: `screens/${name}.png`, fullPage: full });

// 1) 첫 사용 안내 → 동네 고르기
let p = await ctx('dark', '2026-12-03T20:10:00+09:00');
await p.goto(URL);
await p.waitForSelector('.intro-card');
await wait(400);
await shot(p, '00-intro');
await p.getByRole('button', { name: '다음' }).click();
await wait(300);
await shot(p, '00-intro-2');
await p.getByRole('button', { name: '내 동네 고르기' }).click();
await p.waitForSelector('.search-input');
await p.getByRole('radio', { name: '서울' }).click();
await wait(300);
await shot(p, '01-pick');
await p.close();

// 2) 해맞이 모드 · 명소 · 순서 · 소원 · 떠오르는 순간 · 공유
p = await ctx('dark', '2026-12-03T20:10:00+09:00', BASE);
await p.goto(URL);
await p.waitForSelector('.countdown-card');
await wait(500);
await shot(p, '02-newyear');
await shot(p, '02-newyear-full', true);
await p.getByRole('button', { name: '명소 바꾸기' }).click();
await p.waitForSelector('.card-list');
await wait(300);
await shot(p, '03-spots');
await p.getByRole('button', { name: /^호미곶/ }).click();
await p.waitForSelector('.spot-card');
await wait(300);
await shot(p, '03-spot-detail');
await p.goBack();
await p.goBack();
await p.waitForSelector('.countdown-card');
await p.getByRole('button', { name: /곳 모두/ }).click();
await p.waitForSelector('.order-list');
await wait(300);
await shot(p, '04-order');
await p.goBack();
await p.waitForSelector('.countdown-card');
await p.getByRole('button', { name: '소원 한 줄 띄우기' }).click();
await p.locator('.wish-input').fill('우리 가족 모두 건강하게');
await wait(200);
await shot(p, '05-wish');
await p.getByRole('button', { name: '해에 소원 띄우기' }).click();
await p.waitForSelector('.rise-page');
await p.clock.runFor(2200);
await wait(200);
await shot(p, '06-rise-moment');
await p.clock.runFor(6000);
await wait(700);
await shot(p, '06-rise-wish');
await p.getByRole('button', { name: '카드로 남기기' }).click();
await p.waitForSelector('img.shot', { timeout: 15000 });
await wait(300);
await shot(p, '09-share');
const card = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/09-share-card.png', Buffer.from(card.split(',')[1], 'base64'));
await p.close();

// 3) 매일 모드: 새벽 · 낮 · 노을 (서울 마포구)
for (const [name, time] of [['07-daily-dawn', '2026-12-03T07:12:00+09:00'], ['07-daily-noon', '2026-12-03T13:00:00+09:00'], ['07-daily-sunset', '2026-12-03T17:16:00+09:00']]) {
  p = await ctx('dark', time, BASE);
  await p.goto(URL);
  await p.getByRole('tab', { name: '오늘의 해' }).click();
  await p.waitForSelector('.hero.daily');
  await wait(500);
  await shot(p, name);
  if (name === '07-daily-noon') {
    await shot(p, '07-daily-full', true);
    await p.getByRole('button', { name: '7일 표 보기' }).click();
    await p.waitForSelector('.week-table');
    await wait(300);
    await shot(p, '08-week');
    await p.goBack();
    await p.getByRole('button', { name: '기록 보기' }).click();
    await p.waitForSelector('.cal');
    await wait(300);
    await shot(p, '10-record');
  }
  await p.close();
}

// 4) 라이트 모드
p = await ctx('light', '2026-12-03T20:10:00+09:00', { ...BASE, wish: '올해는 꼭 여행 가기', keepWish: true });
await p.goto(URL);
await p.waitForSelector('.countdown-card');
await wait(500);
await shot(p, '11-light-newyear');
await p.getByRole('tab', { name: '오늘의 해' }).click();
await wait(500);
await shot(p, '11-light-daily');
await p.close();

// 5) 1월 1일 새벽(새해가 밝았어요) · 해 뜬 뒤
p = await ctx('dark', '2027-01-01T06:40:00+09:00', BASE);
await p.goto(URL);
await p.waitForSelector('.countdown-card');
await wait(400);
await shot(p, '12-newyear-night');
await p.close();

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
