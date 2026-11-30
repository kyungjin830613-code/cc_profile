// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/name-match 에서 `node tools/shots.mjs`
// 2026-11-30 19:30(서울)로 시계를 고정하고, 화면에서 직접 궁합 5개를 계산해 기록을 만든 뒤 찍는다.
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
const KEY = 'ireum.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>이름 궁합</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-11-30T19:30:00+09:00');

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
async function fill(p, a, bName, rel) {
  await p.getByRole('textbox', { name: '내 이름' }).fill(a);
  await p.getByRole('textbox', { name: '상대 이름' }).fill(bName);
  await p.getByRole('radio', { name: rel }).click();
}
/** 궁합 계산 → 바로 결과 → 입력 화면으로 */
async function quick(p, a, bName, rel) {
  await fill(p, a, bName, rel);
  await p.getByRole('button', { name: '궁합 계산하기' }).click();
  await p.getByRole('button', { name: '바로 결과 보기' }).click();
  await p.waitForSelector('.hero');
  await p.getByRole('button', { name: '뒤로' }).click();
  await p.waitForSelector('.form');
}

// 1) 처음 사용: 안내
const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(700);
await shot(p, '00-intro');
await p.getByRole('button', { name: '다음' }).click();
await wait(600);
await shot(p, '00-intro-2');
await p.getByRole('button', { name: '다음' }).click();
await wait(600);
await shot(p, '00-intro-3');
await p.getByRole('button', { name: '궁합 보러 가기' }).click();
await p.waitForSelector('.form');
await wait(400);
await shot(p, '01-input-empty');

// 2) 입력 검증
await fill(p, '김', 'Lee', '친구');
await p.getByRole('button', { name: '궁합 계산하기' }).click();
await wait(300);
await shot(p, '01-input-error');

// 3) 기록 만들기(4개)
await quick(p, '박하늘', '최솔', '연인');
await quick(p, '윤서', '도현', '동료');
await quick(p, '정다온', '한별', '가족');
await quick(p, '서지우', '강하람', '짝사랑');

// 4) 입력 → 계산 연출 → 결과
await fill(p, '김민수', '이지은', '친구');
await wait(200);
await shot(p, '01-input');
await p.getByRole('button', { name: '궁합 계산하기' }).click();
await p.waitForSelector('.pyr-card');
await wait(1250);
await shot(p, '02-calc');
await p.waitForSelector('.calc-pct.on', { timeout: 5000 });
await wait(500);
await shot(p, '02-calc-done');
await p.waitForSelector('.hero', { timeout: 5000 });
await wait(700);
await shot(p, '03-result');
await shot(p, '03-result-full', true);
await p.getByText('이 먼저', { exact: true }).click();
await wait(300);
await p.locator('.pyr.small').scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, -260));
await wait(300);
await shot(p, '03-result-swap');

// 5) 공유 카드(기본 첫 글자만 / 이름 전체)
await p.getByRole('button', { name: '공유 카드 만들기' }).click();
await dataUrlToFile(p, '05-share-card');
await p.locator('img.shot').scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, -200));
await wait(300);
await shot(p, '05-share-in-app');
await p.getByText('이름 전체', { exact: true }).click();
await wait(300);
await p.getByRole('button', { name: '공유 카드 만들기' }).click();
await dataUrlToFile(p, '05-share-card-full');

// 6) 기록: 즐겨찾기 하나 켜고
await p.getByRole('button', { name: '궁합 기록' }).click();
await p.waitForSelector('.rec-list');
await p.getByRole('button', { name: '박하늘 최솔 즐겨찾기', exact: true }).click();
await wait(400);
await shot(p, '04-history');
await p.getByRole('button', { name: '뒤로' }).click();
await p.waitForSelector('.hero');
await p.getByRole('button', { name: '뒤로' }).click();
await p.waitForSelector('.form');
await wait(300);
await shot(p, '01-input-recent', true);
const state = await p.evaluate((k) => localStorage.getItem(k), KEY);

// 7) 친구가 보낸 링크로 들어온 첫 화면(이름 없이 %와 관계만)
const l = await ctx('light');
await l.goto(`${URL}?r=77&rel=lover`);
await l.waitForSelector('.invite');
await wait(500);
await shot(l, '06-link-landing');

// 8) 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, s), [KEY, state]);
await d.reload();
await d.waitForSelector('.form');
await wait(600);
await d.getByRole('textbox', { name: '상대 이름' }).fill('이지은');
await wait(200);
await shot(d, '07-dark-input');
await d.getByRole('button', { name: '궁합 계산하기' }).click();
await d.waitForSelector('.pyr-card');
await wait(1250);
await shot(d, '07-dark-calc');
await d.waitForSelector('.hero', { timeout: 6000 });
await wait(700);
await shot(d, '07-dark-result');
await d.getByRole('button', { name: '궁합 기록' }).click();
await d.waitForSelector('.rec-list');
await wait(400);
await shot(d, '07-dark-history');

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
