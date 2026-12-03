// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/newyear-bingo-2027 에서 `node tools/shots.mjs`
// 390x844, 2배, 서울 시간 2026-12-03(목) 20:10(12월 '미리 만들기' 시기) — 빙고판 사용 화면은 2027-03-14로.
// 라이트 기본 + 다크. 공유 카드는 원본(1080x1350)도 저장.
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
const KEY = 'saehae-bingo-2027.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>2027 새해 목표 빙고</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];

// 실제 쓰는 모습에 가까운 5x5 판(추천 목표 + 직접 쓴 목표)
const GOALS = [
  '책 12권 읽기', '일출 보러 가기', '비상금 통장 만들기', '수영 배우기', '감사 일기 100일',
  '부모님과 단둘이 식사', '가계부 석 달 쓰기', '혼자 여행 떠나기', '자격증 하나 따기', '옷장 정리하기',
  '5km 쉬지 않고 달리기', '손편지 세 통 쓰기', '', '화분 하나 키우기', '영어 원서 한 권 읽기',
  '바다 보러 가기', '건강검진 받기', '안 쓰는 구독 정리하기', '휴대폰 없이 하루', '가족사진 찍기',
  '매달 책 두 권 읽고 기록 남기기', '새 악기 배우기', '전시회 다섯 번 가기', '집밥 일주일 해 보기', '나에게 주는 선물 하나',
];
const DONE = { 0: '2027-01-15', 6: '2027-02-02', 18: '2027-02-20', 24: '2027-03-01', 2: '2027-01-31', 16: '2027-02-11', 3: '2027-03-10', 1: '2027-01-01', 4: '2027-03-12' };
const board = (done) => ({ size: 5, free: true, cells: GOALS.map((text, i) => (done[i] ? { text, done: true, doneAt: done[i] } : { text, done: false })) });
const STATE = { v: 1, onboarded: true, started: true, spare: [], celebrated: ['d0', 'r0'], board: board(DONE) };

const b = await chromium.launch();
async function ctx(colorScheme, seed, time = '2026-12-03T20:10:00+09:00') {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.install({ time: new Date(time) });
  return p;
}
const shot = (p, name, full = false) => p.screenshot({ path: `screens/${name}.png`, fullPage: full });

// 1) 첫 실행: 안내 → 처음 화면 → 크기 → 빈 판 → 칸 쓰기 → 추천 채우기 → 자리 바꾸기
let p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-card');
await wait(300);
await shot(p, '00-intro');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.hero');
await wait(300);
await shot(p, '01-home-december');
await p.getByRole('button', { name: '빙고판 만들기' }).click();
await p.locator('.switch-row').click();
await wait(200);
await shot(p, '02-size');
await p.getByRole('button', { name: '5×5로 시작하기' }).click();
await p.waitForSelector('.board');
await wait(300);
await shot(p, '03-edit-empty');
await p.locator('.cell[data-idx="0"]').click();
await p.fill('#goal-in', '매달 책 두 권 읽고 기록 남기기');
await p.getByRole('tab', { name: '여행' }).click();
await wait(200);
await shot(p, '04-cell');
await p.getByRole('button', { name: '이 목표로 저장' }).click();
await p.waitForSelector('.board');
await p.evaluate(() => { Math.random = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })(); });
await p.getByRole('button', { name: /빈칸 23개 채우기/ }).click();
await wait(300);
await shot(p, '05-recommend-filled');
await p.getByRole('tab', { name: '자리 바꾸기' }).click();
const a = await p.locator('.cell[data-idx="6"]').boundingBox();
const z = await p.locator('.cell[data-idx="18"]').boundingBox();
await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
await p.mouse.down();
await p.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 30, { steps: 4 });
await p.mouse.move(z.x + z.width / 2 - 6, z.y + z.height / 2 - 10, { steps: 8 });
await wait(150);
await shot(p, '06-swap-drag');
await p.mouse.up();
await p.context().close();

// 2) 쓰는 중(2027-03-14): 빙고판 · 도장 → 빙고 축하 · 공유
const almost = { ...DONE };
delete almost[3];
p = await ctx('light', { ...STATE, celebrated: ['d0'], board: board(almost) }, '2027-03-14T21:00:00+09:00');
await p.goto(URL);
await p.waitForSelector('.stats');
await wait(400);
await shot(p, '07-board');
await shot(p, '07-board-full', true);
await p.locator('.cell[data-idx="3"]').click();
await p.waitForSelector('.celebrate');
await wait(700);
await shot(p, '08-bingo');
await p.getByRole('button', { name: '자랑하기' }).click();
await p.waitForSelector('img.shot', { timeout: 15000 });
await wait(400);
await shot(p, '09-share-progress');
let src = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/09-share-card-progress.png', Buffer.from(src.split(',')[1], 'base64'));
await p.getByRole('tab', { name: /계획판/ }).click();
await p.waitForSelector('img.shot', { timeout: 15000 });
await wait(300);
await shot(p, '10-share-plan');
src = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/10-share-card-plan.png', Buffer.from(src.split(',')[1], 'base64'));
await p.context().close();

// 3) 다크 + 3×3
p = await ctx('dark', STATE, '2027-03-14T21:00:00+09:00');
await p.goto(URL);
await p.waitForSelector('.stats');
await wait(400);
await shot(p, '11-dark-board');
await p.context().close();
const small = { v: 1, onboarded: true, started: true, spare: [], celebrated: ['c1'], board: { size: 3, free: false, cells: ['책 12권 읽기', '수영 배우기', '가족 여행 한 번', '비상금 통장 만들기', '감사 일기 100일', '혼자 여행 떠나기', '옷장 정리하기', '자격증 하나 따기', '부모님께 먼저 전화하기'].map((text, i) => ({ text, done: [1, 4, 7, 0].includes(i), ...([1, 4, 7, 0].includes(i) ? { doneAt: '2027-02-01' } : {}) })) } };
p = await ctx('light', small, '2027-03-14T21:00:00+09:00');
await p.goto(URL);
await p.waitForSelector('.stats');
await wait(400);
await shot(p, '12-board-3x3');
await p.context().close();

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
