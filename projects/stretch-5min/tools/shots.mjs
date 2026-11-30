// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/stretch-5min 에서 `node tools/shots.mjs`
// 2026-12-03(목) 15:10(서울)로 시계를 고정하고, 지난 기록 11일을 넣은 상태에서 찍는다.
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

// 다른 앱 미리보기와 포트가 겹치지 않게, 비어 있는 포트를 골라 띄우고 제목으로 이 앱인지 확인한다
const freePort = () => new Promise((res) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const KEY = 'stretch5.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>5분 스트레칭</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-12-03T15:10:00+09:00');

const seedDays = ['2026-11-21', '2026-11-22', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'];
const saved = {
  v: 1, onboarded: true, voice: true,
  days: Object.fromEntries(seedDays.map((d, i) => [d, { sec: 200 + (i % 4) * 40, n: 1 }])),
  custom: [],
};

const b = await chromium.launch();
async function ctx(colorScheme) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.install({ time: NOW });
  return p;
}
const shot = (p, name, fullPage = false) => p.screenshot({ path: `screens/${name}.png`, fullPage });
const dataUrlToFile = async (p, name) => {
  await p.waitForSelector('img.shot', { timeout: 10000 });
  const png = await p.locator('img.shot').first().getAttribute('src');
  writeFileSync(`screens/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
};
const tickFor = async (p, sec) => {
  for (let i = 0; i < sec; i++) await p.clock.runFor(1000);
};

// 1) 처음 사용: 안내 → 빈 첫 화면
const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(700);
await shot(p, '00-intro');
await p.getByRole('button', { name: '다음' }).click();
await wait(600);
await shot(p, '00-intro-2');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.today-card');
await wait(600);
await shot(p, '01-home-empty');

// 2) 지난 기록이 있는 첫 화면(오후 3시 → 업무 중 목·어깨 추천)
await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, saved]);
await p.reload();
await p.waitForSelector('.today-card');
await wait(700);
await shot(p, '01-home');
await shot(p, '01-home-full', true);

// 3) 루틴 목록(부위: 목) → 전체 → 루틴 상세
await p.getByRole('button', { name: /목$/ }).first().click();
await p.waitForSelector('.r-card');
await wait(400);
await p.getByRole('button', { name: '전체', exact: true }).click();
await wait(300);
await shot(p, '02-routines', true);
await p.getByRole('button', { name: /퇴근 후 허리 풀기/ }).click();
await p.waitForSelector('.steps');
await wait(400);
await shot(p, '02-routine-detail');

// 4) 동작 사전(하나 펼쳐 보기)
await p.getByRole('button', { name: '돌아가기' }).click();
await p.getByRole('button', { name: '처음으로' }).click();
await p.getByText('동작 사전', { exact: true }).click();
await p.waitForSelector('.moves');
await p.getByRole('button', { name: /어깨 뒤로 굴리기/ }).click();
await wait(500);
await shot(p, '03-library');

// 5) 내 루틴 만들기
await p.getByRole('button', { name: '처음으로' }).click();
await p.getByText('내 루틴 만들기', { exact: true }).click();
await p.waitForSelector('.pick-list');
await p.locator('#rname').fill('오후 세 시 목 풀기');
const pick = async (name) => p.locator('.pick-list li', { hasText: name }).getByRole('button', { name: '담기' }).click();
await pick('턱 살짝 당기기');
await pick('목 옆선 늘이기');
await p.getByRole('button', { name: '어깨', exact: true }).click();
await pick('어깨 뒤로 굴리기');
await p.getByRole('button', { name: '눈 휴식', exact: true }).click();
await pick('먼 곳 바라보기');
await p.getByRole('button', { name: '먼 곳 바라보기 위로' }).click();
await wait(400);
await shot(p, '04-builder');
await p.getByRole('button', { name: /저장하기/ }).click();
await p.waitForSelector('.steps');
await wait(300);
await shot(p, '04-my-routine');

// 6) 플레이어: 오늘의 추천 시작 → 진행 중
await p.getByRole('button', { name: '돌아가기' }).click();
await p.getByRole('button', { name: '처음으로' }).click();
await p.waitForSelector('.today-card');
await p.locator('.today-card').getByRole('button', { name: '시작' }).click();
await p.waitForSelector('.ring');
await tickFor(p, 1);
await wait(300);
await shot(p, '05-player-prep');
await tickFor(p, 13);
await wait(1100);
await shot(p, '05-player');
await p.getByRole('button', { name: '일시정지' }).click();
await wait(300);
await shot(p, '05-player-paused');
await p.getByRole('button', { name: '이어서' }).click();

// 7) 끝까지 → 완료 화면 → 공유 카드
await tickFor(p, 270);
await p.waitForSelector('.done-top', { timeout: 10000 });
await wait(700);
await shot(p, '06-done');
await shot(p, '06-done-full', true);
await p.getByRole('button', { name: '이번 주 도장판 공유하기' }).click();
await dataUrlToFile(p, '07-share-card');
const state = await p.evaluate((k) => localStorage.getItem(k), KEY);

// 8) 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, s), [KEY, state]);
await d.reload();
await d.waitForSelector('.today-card');
await wait(800);
await shot(d, '08-dark-home');
await d.locator('.today-card').getByRole('button', { name: '시작' }).click();
await d.waitForSelector('.ring');
await tickFor(d, 10);
await wait(1100);
await shot(d, '08-dark-player');

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
