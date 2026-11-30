// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/what-to-wear 에서 `node tools/shots.mjs`
// 날씨 서버 대신 고정 샘플(app/src/lib/sample.ts)을 돌려준다(샌드박스에서 Open-Meteo 접속이 막혀 있어서).
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { sampleAir, sampleForecast } from '../app/src/lib/sample.ts';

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

const PORT = 4183;
const URL = `http://localhost:${PORT}/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 40; i++) {
  try { if ((await fetch(URL)).ok) break; } catch { /* 아직 */ }
  await wait(250);
}
mkdirSync('screens', { recursive: true });
const errors = [];
const TODAY = '2026-11-30';
const NOW = new Date(`${TODAY}T07:40:00+09:00`);
const FORECAST = JSON.stringify(sampleForecast(TODAY));
const AIR = JSON.stringify(sampleAir(TODAY));
// 지난 5일 확인 기록 + 체질·학습 기록(연속 도장·보정이 보이도록)
const saved = { v: 1, onboarded: true, place: 'seoul-mapo', body: 'normal', visits: ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'], feel: { '2026-11-27': 'cold', '2026-11-28': 'ok', '2026-11-29': 'cold' } };

const b = await chromium.launch();
async function ctx(colorScheme, { fail = false } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.route('https://api.open-meteo.com/**', (r) => (fail ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', body: FORECAST, headers: { 'access-control-allow-origin': '*' } })));
  await c.route('https://air-quality-api.open-meteo.com/**', (r) => (fail ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', body: AIR, headers: { 'access-control-allow-origin': '*' } })));
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error' && !(fail && /Failed to load resource|ERR_FAILED/.test(m.text()))) errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.setFixedTime(NOW);
  return p;
}
const shot = (p, name, fullPage = false) => p.screenshot({ path: `screens/${name}.png`, fullPage });

// 처음 사용: 안내 → 동네 고르기 → 결과
const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(700);
await shot(p, '00-intro');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.place-grid');
await wait(400);
await shot(p, '01-place');
// 기록이 있는 상태로 결과 화면
await p.evaluate((s) => localStorage.setItem('wear.v1', JSON.stringify(s)), saved);
await p.reload();
await p.waitForSelector('.outfit');
await wait(900);
await shot(p, '02-result');
await shot(p, '02-result-full', true);
await p.getByText('퇴근', { exact: true }).click();
await wait(900);
await shot(p, '03-slot-evening', true);
await p.getByRole('button', { name: '오늘 옷차림 공유하기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
const png = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/04-share-card.png', Buffer.from(png.split(',')[1], 'base64'));
await p.getByRole('button', { name: '추웠어요' }).click();
await wait(300);
await p.getByText('내 체질 설정').click();
await p.waitForSelector('.body-list');
await p.getByRole('button', { name: /추위 잘 탐/ }).click();
await wait(400);
await shot(p, '05-body', true);
const state = await p.evaluate(() => localStorage.getItem('wear.v1'));

// 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate((s) => localStorage.setItem('wear.v1', s), state);
await d.reload();
await d.waitForSelector('.outfit');
await wait(900);
await shot(d, '06-result-dark', true);

// 오류(다시 시도) 안내
const e = await ctx('light', { fail: true });
await e.goto(URL);
await e.evaluate((s) => localStorage.setItem('wear.v1', s), state);
await e.reload();
await e.waitForSelector('[role=alert]');
await wait(400);
await shot(e, '07-error');

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
