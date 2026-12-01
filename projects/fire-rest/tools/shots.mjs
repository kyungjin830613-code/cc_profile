// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/fire-rest 에서 `node tools/shots.mjs`
// 390x844, 2배, 2026-12-03(목) 21:40(서울). 어두운 화면 기본 + 라이트 모드 몇 장.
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
const KEY = 'bulmeong-swimteo.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>불멍 쉼터</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-12-03T21:40:00+09:00');
// 지난 9일 중 8일 불을 피운 기록(밤바다 배경이 열린 상태)
const DAYS = {};
for (const [d, l, w, m] of [['2026-11-24', 2, 1, 3], ['2026-11-25', 1, 0, 5], ['2026-11-26', 3, 2, 0], ['2026-11-28', 1, 1, 3], ['2026-11-29', 2, 0, 10], ['2026-11-30', 1, 1, 0], ['2026-12-01', 2, 1, 5], ['2026-12-02', 1, 2, 3]]) DAYS[d] = { logs: l, worries: w, minutes: m };

const b = await chromium.launch();
async function ctx(colorScheme, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.install({ time: NOW });
  return p;
}
const shot = (p, name) => p.screenshot({ path: `screens/${name}.png` });

// 1) 처음 사용 안내
let p = await ctx('dark');
await p.goto(URL);
await p.waitForSelector('.intro-card');
await wait(1800);
await shot(p, '00-intro');
await p.close();

// 2) 모닥불 · 장작 · 걱정 · 위험 단어 · 타이머 (어둡게)
p = await ctx('dark', { v: 1, onboarded: true, days: DAYS, theme: 'night' });
await p.goto(URL);
await p.waitForSelector('.dock');
await wait(2500);
await shot(p, '01-fire');
await p.getByRole('button', { name: '장작 넣기' }).click();
await wait(480);
await shot(p, '02-log');
await wait(2000);
await p.getByRole('button', { name: '걱정 태우기' }).click();
await p.locator('.worry-input').fill('내일 발표가 자꾸 신경 쓰여요');
await wait(500);
await shot(p, '03-worry-write');
await p.getByRole('button', { name: '불에 넣기' }).click();
await wait(560);
await shot(p, '04-worry-fold');
await p.waitForSelector('.caption');
await wait(1300);
await shot(p, '05-worry-burning');
await p.waitForSelector('.comfort');
await wait(900);
await shot(p, '06-comfort');
await p.getByRole('button', { name: '하나 더 태우기' }).click();
await p.locator('.worry-input').fill('요즘은 그냥 다 사라지고 싶어');
await p.getByRole('button', { name: '불에 넣기' }).click();
await p.waitForSelector('.safety');
await wait(500);
await shot(p, '07-safety-card');
await p.getByRole('button', { name: '모닥불 곁에 조금 더 있을게요' }).click();
await p.getByRole('button', { name: '불멍 타이머' }).click();
await wait(500);
await shot(p, '08-timer-pick');
await p.getByRole('button', { name: '3분 시작하기' }).click();
await p.waitForSelector('.timer-pill');
await p.clock.fastForward('00:41');
await wait(1200);
await shot(p, '08-timer-running');
await p.clock.fastForward('02:20');
await wait(600);
await p.clock.fastForward('00:09');
await p.waitForSelector('.comfort.done');
await wait(3500);
await shot(p, '08-timer-done');
await p.getByRole('button', { name: '다시 불 피우기' }).click();
await p.getByRole('button', { name: /소리 설정/ }).click();
await wait(400);
await shot(p, '09-sound');
await p.getByRole('button', { name: '닫기' }).click();
await p.getByRole('button', { name: '나의 기록' }).click();
await p.waitForSelector('.week');
await wait(500);
await shot(p, '10-record');
await p.screenshot({ path: 'screens/10-record-full.png', fullPage: true });
await p.getByRole('button', { name: '오늘 카드 공유하기' }).click();
await p.waitForSelector('img.shot', { timeout: 15000 });
await wait(400);
await shot(p, '11-share');
const card = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/11-share-card.png', Buffer.from(card.split(',')[1], 'base64'));
await p.close();

// 3) 밤바다 배경
p = await ctx('dark', { v: 1, onboarded: true, days: DAYS, theme: 'sea' });
await p.goto(URL);
await p.waitForSelector('.dock');
await wait(2500);
await shot(p, '12-theme-sea');
await p.close();

// 4) 라이트 모드
p = await ctx('light', { v: 1, onboarded: true, days: DAYS, theme: 'night' });
await p.goto(URL);
await p.waitForSelector('.dock');
await wait(2500);
await shot(p, '13-light-fire');
await p.getByRole('button', { name: '걱정 태우기' }).click();
await p.locator('.worry-input').fill('이번 달 카드값이 걱정돼요');
await wait(500);
await shot(p, '13-light-worry');
await p.getByRole('button', { name: '닫기' }).click();
await p.getByRole('button', { name: '나의 기록' }).click();
await p.waitForSelector('.week');
await wait(500);
await shot(p, '13-light-record');
await p.close();

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
