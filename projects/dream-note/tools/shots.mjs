// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/dream-note 에서 `node tools/shots.mjs`
// 2026-11-30 07:40(서울)로 시계를 고정하고, 지난 기록 9개(+기억 안 난 날 2개)를 넣은 상태에서 찍는다.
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
const KEY = 'kkum.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>꿈 해몽 노트</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-11-30T07:40:00+09:00');

const seed = [
  ['2026-11-12', '큰 뱀이 방 안으로 스르르 들어왔다', ['뱀', '집'], 'wonder'],
  ['2026-11-14', '시험지를 받았는데 글씨가 안 보였다', ['시험'], 'uneasy'],
  ['2026-11-17', '하늘을 날아서 바다 위를 건넜다', ['날아다니는', '바다'], 'flutter'],
  ['2026-11-19', '돼지 세 마리가 마당에서 뛰놀았다', ['돼지'], 'flutter'],
  ['2026-11-22', '누군가에게 계속 쫓겼다', ['쫓기는'], 'scary'],
  ['2026-11-24', '초록 뱀이 손목을 감았다', ['뱀'], 'wonder'],
  ['2026-11-26', '맑은 물이 집 앞까지 차올랐다', ['물', '집'], 'calm'],
  ['2026-11-27', '시험장에 늦어서 뛰어갔다', ['시험', '지각하는'], 'uneasy'],
  ['2026-11-29', '작은 뱀 여러 마리를 봤다', ['뱀'], 'calm'],
];
const saved = {
  v: 1,
  onboarded: true,
  entries: Object.fromEntries(seed.map(([day, text, tags, mood]) => [day, { text, tags, mood, at: 1 }])),
  blanks: ['2026-11-25', '2026-11-28'],
  recent: ['뱀', '시험', '돼지'],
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
await p.waitForSelector('.search');
await wait(500);
await shot(p, '01-home-empty');

// 2) 지난 기록이 있는 첫 화면
await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, saved]);
await p.reload();
await p.waitForSelector('.attend');
await wait(700);
await shot(p, '01-home');
await shot(p, '01-home-full', true);

// 3) 검색: 초성, 부분
await p.getByRole('searchbox', { name: '꿈 검색' }).fill('ㄷㅈ');
await wait(300);
await shot(p, '02-search-chosung');
await p.getByRole('searchbox', { name: '꿈 검색' }).fill('빠지');
await wait(300);
await shot(p, '02-search-partial');

// 4) 해몽 상세
await p.getByRole('searchbox', { name: '꿈 검색' }).fill('뱀');
await wait(200);
await p.locator('.dream-row', { hasText: '뱀 꿈' }).first().click();
await p.waitForSelector('.hero');
await wait(600);
await shot(p, '03-detail');
await shot(p, '03-detail-full', true);

// 5) 갈래 목록
await p.getByRole('button', { name: '뒤로' }).click();
await p.getByRole('searchbox', { name: '꿈 검색' }).fill('');
await p.locator('.cat', { hasText: '동물' }).click();
await p.waitForSelector('.dream-list');
await wait(400);
await shot(p, '04-category');
await p.getByRole('button', { name: '뒤로' }).click();

// 6) 기록장: 상세에서 '오늘 꾼 꿈으로 기록하기' → 쓰기 → 저장
await p.locator('.chip', { hasText: '돼지' }).first().click();
await p.waitForSelector('.hero');
await p.getByRole('button', { name: '오늘 꾼 꿈으로 기록하기' }).click();
await p.waitForSelector('.write');
await p.getByRole('textbox', { name: '오늘 꾼 꿈 한 줄' }).fill('분홍 돼지가 품에 안겨서 꿀꿀거렸다');
await p.getByRole('textbox', { name: '꿈 키워드 찾기' }).fill('ㅁ');
await wait(200);
await p.locator('.sugg .chip', { hasText: '+ 물' }).first().click();
await p.getByRole('button', { name: /설레요/ }).click();
await wait(400);
await shot(p, '05-journal-write');
await p.getByRole('button', { name: '저장하고 출석 도장' }).click();
await wait(600);
await shot(p, '05-journal', true);

// 7) 공유 카드(기본 숨김 / 공개)
await p.getByRole('button', { name: '돼지 꿈 풀이' }).click();
await p.waitForSelector('.hero');
await p.getByRole('button', { name: '공유 카드 만들기' }).click();
await dataUrlToFile(p, '06-share-card');
await p.getByText('꿈 내용 공개', { exact: true }).click();
await wait(300);
await p.getByRole('button', { name: '공유 카드 만들기' }).click();
await dataUrlToFile(p, '06-share-card-open');
await p.locator('img.shot').scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, -220));
await wait(300);
await shot(p, '06-share-in-app');
const state = await p.evaluate((k) => localStorage.getItem(k), KEY);

// 8) 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, s), [KEY, state]);
await d.reload();
await d.waitForSelector('.attend');
await wait(800);
await shot(d, '07-dark-home');
await d.locator('.chip', { hasText: '뱀' }).first().click();
await d.waitForSelector('.hero');
await wait(600);
await shot(d, '07-dark-detail');
await d.getByRole('button', { name: '뒤로' }).click();
await d.getByRole('button', { name: '기록장', exact: true }).click();
await d.waitForSelector('.write');
await wait(500);
await shot(d, '07-dark-journal', true);

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
