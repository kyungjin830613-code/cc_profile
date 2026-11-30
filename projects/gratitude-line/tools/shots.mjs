// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/gratitude-line 에서 `node tools/shots.mjs`
// 2026-11-30 21:10(서울)로 시계를 고정하고, 지난 기록 13개(중간중간 쉼표 포함)를 넣은 상태에서 찍는다.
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
const KEY = 'gamsa.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>한 줄 감사일기</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-11-30T21:10:00+09:00');

const seed = [
  ['2026-10-28', '퇴근길 붕어빵 아저씨가 하나 더 넣어 주셨다', 'glad'],
  ['2026-10-30', '비 오는데 동료가 우산을 같이 써 줬다', 'calm'],
  ['2026-11-03', '엄마가 보내 준 김치로 저녁을 해결했다', 'glad'],
  ['2026-11-05', '지하철에서 자리를 양보받았다', 'tired'],
  ['2026-11-08', '오랜만에 친구랑 통화하며 한참 웃었다', 'glad'],
  ['2026-11-12', '마감 끝! 나에게 따뜻한 라떼 한 잔', 'calm'],
  ['2026-11-15', '은행잎 깔린 길을 천천히 걸었다', 'calm'],
  ['2026-11-18', '회의가 생각보다 일찍 끝났다', 'soso'],
  ['2026-11-21', '조카가 그려 준 내 얼굴 그림', 'glad'],
  ['2026-11-24', '감기 기운에 동생이 죽을 사 왔다', 'blue'],
  ['2026-11-26', '택배 기사님이 문 앞까지 조심히 놓아 주셨다', 'calm'],
  ['2026-11-27', '퇴근 후 이불 속 귤 세 개', 'glad'],
  ['2026-11-28', '주말 아침 늦잠, 창으로 들어온 햇살', 'calm'],
];
const saved = { v: 1, onboarded: true, entries: Object.fromEntries(seed.map(([day, text, mood]) => [day, { text, mood, q: '', at: 1 }])) };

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
  const png = await p.locator('img.shot').getAttribute('src');
  writeFileSync(`screens/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
};

// 1) 처음 사용: 안내
const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(700);
await shot(p, '00-intro');
await p.getByRole('button', { name: '다음' }).click();
await wait(600);
await shot(p, '00-intro-2');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.question');
await wait(600);
await shot(p, '01-empty');

// 2) 지난 기록이 있는 상태에서 쓰기
await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, saved]);
await p.reload();
await p.waitForSelector('textarea');
await p.locator('textarea').fill('점심에 팀장님이 사 주신 뜨끈한 국밥 한 그릇');
await p.getByRole('button', { name: /기뻐요/ }).click();
await wait(500);
await shot(p, '02-write');

// 3) 저장 → 물 주는 장면 + 자란 화분
await p.getByRole('button', { name: '저장하고 물 주기' }).click();
await p.locator('.plant-card').scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, -170));
await wait(1100);
await shot(p, '03-saved-watering');
await wait(2200);
await shot(p, '03-saved-plant', true);

// 4) 달력(오늘 선택) → 지난날 하나 눌러 보기
await p.getByRole('button', { name: '달력', exact: true }).click();
await p.waitForSelector('.cal');
await p.getByRole('button', { name: /11월 24일/ }).click();
await wait(500);
await shot(p, '04-calendar', true);
await p.getByRole('button', { name: /11월 29일/ }).click();
await wait(300);
await shot(p, '04-calendar-rest');

// 5) 월말 돌아보기 + 공유 카드(기본 숨김 / 공개)
await p.getByRole('button', { name: '11월 돌아보기' }).click();
await p.waitForSelector('.rev-top');
await wait(500);
await shot(p, '05-review', true);
await p.getByRole('button', { name: '돌아보기 카드 공유하기' }).click();
await dataUrlToFile(p, '06-share-card-hidden');
await p.getByText('내용 공개', { exact: true }).click();
await wait(300);
await p.getByRole('button', { name: '돌아보기 카드 공유하기' }).click();
await dataUrlToFile(p, '06-share-card-open');
const state = await p.evaluate((k) => localStorage.getItem(k), KEY);

// 6) 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, s), [KEY, state]);
await d.reload();
await d.waitForSelector('.plant-card');
await wait(800);
await shot(d, '07-dark-home', true);
await d.getByRole('button', { name: '달력', exact: true }).click();
await d.waitForSelector('.cal');
await wait(500);
await shot(d, '07-dark-calendar');

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
