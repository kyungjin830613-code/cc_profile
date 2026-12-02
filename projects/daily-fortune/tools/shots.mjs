// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/daily-fortune 에서 `node tools/shots.mjs`
// 390x844, 2배, 서울 시간 2026-12-03(목) 21:30(내일 미리보기 열림). 라이트 기본 + 다크. 공유 카드는 원본(1080x1350)도 저장.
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
const KEY = 'oneul-unse-han-jang.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>오늘의 운세 한 장</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const CHECKS = ['2026-11-24', '2026-11-25', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'];
const BASE = {
  v: 1, onboarded: true, birth: '1990-05-03', tab: 'tti', checks: CHECKS,
  friends: [
    { id: 'a', name: '엄마', birth: '1962-09-21' },
    { id: 'b', name: '민지', birth: '1994-02-11' },
    { id: 'c', name: '동생', birth: '1996-07-30' },
  ],
};
const TIME = '2026-12-03T21:30:00+09:00';

const b = await chromium.launch();
async function ctx(colorScheme, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.install({ time: new Date(TIME) });
  return p;
}
const shot = (p, name, full = false) => p.screenshot({ path: `screens/${name}.png`, fullPage: full });

// 1) 안내 → 생년월일
let p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-card');
await wait(400);
await shot(p, '00-intro');
await p.getByRole('button', { name: '다음' }).click();
await p.getByRole('button', { name: '생년월일 넣기' }).click();
await p.waitForSelector('.birth-pick');
await p.selectOption('#me-y', '1990');
await p.selectOption('#me-m', '1');
await p.selectOption('#me-d', '15');
await wait(300);
await shot(p, '01-birth');
await p.context().close();

// 2) 오늘 운세(띠) · 별자리 탭 · 분야 상세 · 주간 · 내일 · 친구 · 달력 · 공유
p = await ctx('light', BASE);
await p.goto(URL);
await p.waitForSelector('.hero');
await wait(500);
await shot(p, '02-today-tti');
await shot(p, '02-today-tti-full', true);
await p.getByRole('tab', { name: '별자리 운세' }).click();
await wait(400);
await shot(p, '03-star-tab');
await p.getByRole('tab', { name: '띠 운세' }).click();
await p.getByRole('button', { name: /^돈/ }).click();
await p.waitForSelector('.field-detail');
await wait(300);
await shot(p, '04-field');
await p.goBack();
await p.waitForSelector('.hero');
await p.getByRole('button', { name: '자세히' }).click();
await p.waitForSelector('.week-graph');
await wait(300);
await shot(p, '05-week');
await p.goBack();
await p.getByRole('button', { name: '내일 운세 보기' }).click();
await p.waitForSelector('.hero');
await wait(300);
await shot(p, '05-tomorrow');
await p.goBack();
await p.getByRole('button', { name: /명 보기/ }).click();
await p.waitForSelector('.people');
await wait(300);
await shot(p, '06-friends');
await p.goBack();
await p.getByRole('button', { name: '달력 보기' }).click();
await p.waitForSelector('.cal');
await wait(300);
await shot(p, '06-record');
await p.goBack();
await p.getByRole('button', { name: '오늘 운세 카드로 나누기' }).click();
await p.waitForSelector('img.shot', { timeout: 15000 });
await wait(400);
await shot(p, '07-share');
const src = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/07-share-card.png', Buffer.from(src.split(',')[1], 'base64'));
await p.context().close();

// 3) 다크
p = await ctx('dark', { ...BASE, tab: 'star' });
await p.goto(URL);
await p.waitForSelector('.hero');
await wait(500);
await shot(p, '08-dark');
await p.getByRole('button', { name: /명 보기/ }).click();
await p.waitForSelector('.people');
await wait(300);
await shot(p, '08-dark-friends');
await p.context().close();

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
