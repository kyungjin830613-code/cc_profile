// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/daily-idiom 에서 `node tools/shots.mjs`
// 2026-12-03(목) 08:10(서울)로 시계를 고정하고, 9일 연속 공부한 기록(배운 성어 16개)을 넣은 상태에서 찍는다.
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
const KEY = 'idiom.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>하루 사자성어</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-12-03T08:10:00+09:00');

// 지난 9일(11-24 ~ 12-02) 동안 공부한 기록
const days = ['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'];
const card = (stage, due, wrong, last) => ({ stage, due, wrong, last });
const saved = {
  v: 1,
  onboarded: true,
  days,
  today: null,
  cards: {
    일석이조: card(5, '2027-01-01', 0, '2026-12-02'),
    우공이산: card(5, '2027-01-01', 1, '2026-12-02'),
    새옹지마: card(4, '2026-12-16', 0, '2026-12-02'),
    역지사지: card(3, '2026-12-03', 2, '2026-11-26'),
    유비무환: card(3, '2026-12-08', 0, '2026-12-01'),
    고진감래: card(2, '2026-12-03', 1, '2026-11-30'),
    과유불급: card(2, '2026-12-05', 0, '2026-12-02'),
    동병상련: card(1, '2026-12-03', 3, '2026-12-02'),
    사필귀정: card(2, '2026-12-04', 0, '2026-12-01'),
    자업자득: card(1, '2026-12-03', 1, '2026-12-02'),
    작심삼일: card(1, '2026-12-03', 0, '2026-12-02'),
    이심전심: card(3, '2026-12-09', 0, '2026-12-02'),
    금상첨화: card(1, '2026-12-04', 2, '2026-12-03'),
    설상가상: card(2, '2026-12-06', 0, '2026-12-03'),
    오리무중: card(0, '2026-12-03', 2, '2026-12-02'),
    대기만성: card(1, '2026-12-04', 0, '2026-12-03'),
  },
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

// 퀴즈를 끝까지 푼다. 처음 만난 뜻 문제·빈칸 문제를 (안 푼 상태/푼 상태로) 찍는다
async function playQuiz(p, prefix) {
  const took = { meaning: false, blank: false };
  for (let i = 0; i < 40; i++) {
    if (!(await p.locator('.choices').count())) break;
    const type = (await p.locator('.choices.blank').count()) ? 'blank' : 'meaning';
    if (!took[type] && prefix) {
      await wait(350);
      await shot(p, `${prefix}-${type}`);
    }
    // 보기를 돌아가며 고른다(맞힌 화면·틀린 화면이 모두 나오도록)
    await p.locator('.choice').nth(i % 4).click();
    if (!took[type] && prefix) {
      await wait(300);
      await shot(p, `${prefix}-${type}-answered`);
      took[type] = true;
    }
    const nextBtn = p.getByRole('button', { name: /다음 문제|결과 보기/ });
    await nextBtn.click();
    await wait(120);
  }
}

// 1) 처음 사용: 안내 3장 → 첫 화면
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
await p.getByRole('button', { name: '오늘의 사자성어 보기' }).click();
await p.waitForSelector('.today-card');
await wait(600);
await shot(p, '01-home-first');
// 빈 상태: 처음 사용자의 내 성어장
await p.getByRole('button', { name: '내 성어장' }).click();
await p.waitForSelector('.empty');
await wait(400);
await shot(p, '01-book-empty');

// 2) 기록이 있는 첫 화면(오늘의 3개)
await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, saved]);
await p.goto(URL);
await p.waitForSelector('.today-card');
await wait(800);
await shot(p, '02-home');
await shot(p, '02-home-full', true);

// 3) 상세(첫 번째 성어)
await p.locator('.today-card').first().click();
await p.waitForSelector('.hero');
await wait(700);
await shot(p, '03-detail');
await shot(p, '03-detail-full', true);

// 4) 공유 카드
await p.getByRole('button', { name: '공유 카드 만들기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
const png = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/07-share-card.png', Buffer.from(png.split(',')[1], 'base64'));
await p.locator('img.shot').scrollIntoViewIfNeeded();
await p.evaluate(() => window.scrollBy(0, -200));
await wait(300);
await shot(p, '07-share-in-app');

// 5) 나머지 두 개 보기 → 퀴즈
await p.getByRole('button', { name: '다음 성어 보기' }).click();
await wait(300);
await p.getByRole('button', { name: '다음 성어 보기' }).click();
await wait(300);
await p.getByRole('button', { name: '퀴즈로 확인하기' }).click();
await p.waitForSelector('.choices');
await playQuiz(p, '04-quiz');

// 6) 결과
await p.waitForSelector('.result-card');
await wait(700);
await shot(p, '05-result');
await shot(p, '05-result-full', true);

// 7) 내 성어장: 배운 것 / 내 것 / 자주 틀린 것 / 초성 검색
await p.getByRole('button', { name: '내 성어장 보기' }).click();
await p.waitForSelector('.idiom-list');
await wait(400);
await shot(p, '06-book');
await p.getByText(/^내 것 \d+/).click();
await wait(400);
await shot(p, '06-book-mine');
await p.getByText(/^자주 틀린 것 \d+/).click();
await wait(400);
await shot(p, '06-book-wrong');
await p.getByRole('searchbox', { name: '성어 검색' }).fill('ㄱㅈㄱㄹ');
await wait(300);
await shot(p, '06-search-chosung');
await p.getByRole('searchbox', { name: '성어 검색' }).fill('새옹');
await wait(300);
await shot(p, '06-search');
const state = await p.evaluate((k) => localStorage.getItem(k), KEY);

// 8) 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, s), [KEY, state]);
await d.reload();
await d.waitForSelector('.today-card');
await wait(800);
await shot(d, '08-dark-home');
await d.locator('.today-card').nth(1).click();
await d.waitForSelector('.hero');
await wait(600);
await shot(d, '08-dark-detail');
await d.getByRole('button', { name: '뒤로' }).click();
await d.getByRole('button', { name: '내 성어장' }).click();
await d.waitForSelector('.idiom-list');
await wait(400);
await shot(d, '08-dark-book');

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
