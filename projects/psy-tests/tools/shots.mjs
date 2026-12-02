// 스크린샷: app 폴더에서 `npm run build` 후, projects/psy-tests 에서 `node tools/shots.mjs`
// 390x844, deviceScaleFactor 2, 시계 2026-12-02(수) 20:10 서울 고정. screens/ 에 저장한다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { writeFileSync } from 'node:fs';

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
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60; i++) {
  try { if ((await (await fetch(URL)).text()).includes('<title>심심풀이 심리테스트</title>')) break; } catch { /* 아직 */ }
  await wait(250);
}

const b = await chromium.launch();
const errors = [];
async function ctx(scheme = 'light') {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date('2026-12-02T20:10:00+09:00') });
  return { c, p };
}
const shot = async (p, name, full = false) => {
  await wait(700);
  await p.screenshot({ path: `screens/${name}.png`, fullPage: full });
};
async function answerAll(p, answers, stopAt = -1, from = 0) {
  for (let i = from; i < answers.length; i++) {
    await p.waitForFunction((n) => document.querySelector('.count')?.textContent?.startsWith(`${n}/`), i + 1);
    if (i === stopAt) return;
    await p.locator('.opt').nth(answers[i]).click();
    await wait(330);
  }
}
// 방문 기록(도장 3일)을 넣어 둔 상태
const seed = (extra = {}) => JSON.stringify({ v: 1, onboarded: true, results: {}, visits: ['2026-11-30', '2026-12-01'], friend: null, ...extra });

// ── 라이트 ──
{
  const { c, p } = await ctx();
  await p.goto(URL);
  await p.waitForSelector('.intro-body');
  await shot(p, '00-intro');
  await p.evaluate((s) => localStorage.setItem('simsim-psytest.v1', s), seed());
  await p.reload();
  await p.waitForSelector('.tests');
  await shot(p, '01-list');
  await shot(p, '01-list-full', true);
  await p.getByRole('button', { name: /나를 동물로/ }).click();
  const otter = [0, 0, 3, 0, 0, 3, 0, 0, 3, 0];
  await answerAll(p, otter, 2);
  await shot(p, '02-question');
  await p.locator('.opt').nth(3).click();
  await wait(120);
  await p.screenshot({ path: 'screens/02b-question-picked.png' });
  await wait(300);
  await answerAll(p, otter, -1, 3);
  await p.waitForSelector('.analyzing');
  await wait(800);
  await p.screenshot({ path: 'screens/03-analyzing.png' });
  await p.waitForSelector('.result-page', { timeout: 6000 });
  await shot(p, '04-result-animal');
  await shot(p, '04-result-animal-full', true);
  await p.getByRole('button', { name: '결과 카드 공유하기' }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  const data = await p.locator('img.shot').getAttribute('src');
  writeFileSync('screens/06-share-card.png', Buffer.from(data.split(',')[1], 'base64'));
  await p.locator('img.shot').scrollIntoViewIfNeeded();
  await shot(p, '06-share');
  // 음식 테스트
  await p.getByRole('button', { name: '다른 테스트 하러 가기' }).click();
  await p.getByRole('button', { name: /음식으로/ }).click();
  await answerAll(p, [0, 2, 0, 1, 3, 0, 0, 2, 1, 0]);
  await p.waitForSelector('.result-page', { timeout: 6000 });
  await shot(p, '05-result-food');
  // 도감
  await p.getByRole('button', { name: '다른 테스트 하러 가기' }).click();
  await p.getByRole('button', { name: /도감/ }).click();
  await p.waitForSelector('.dex-grid');
  await shot(p, '08-dex');
  await c.close();
}
// ── 친구 링크로 들어온 화면 ──
{
  const { c, p } = await ctx();
  await p.goto(URL + '?t=friends&r=cheer');
  await p.waitForSelector('.friend');
  await shot(p, '07-friend-link');
  await p.getByRole('button', { name: '나도 해 보기' }).click();
  await answerAll(p, [2, 2, 1, 2, 2, 1, 2, 2, 1, 2]);
  await p.waitForSelector('.result-page', { timeout: 6000 });
  await p.locator('.friend-match').scrollIntoViewIfNeeded();
  await shot(p, '07b-friend-match');
  await c.close();
}
// ── 다크 ──
{
  const { c, p } = await ctx('dark');
  await p.goto(URL);
  await p.waitForSelector('.intro-body');
  await p.evaluate((s) => localStorage.setItem('simsim-psytest.v1', s), seed({ results: { office: { r: 'vitamin', day: '2026-12-01', seen: ['vitamin', 'leader'] } } }));
  await p.reload();
  await p.waitForSelector('.tests');
  await shot(p, '09-dark-list');
  await p.getByRole('button', { name: /회사에서/ }).click();
  await p.waitForSelector('.result-page');
  await shot(p, '09-dark-result');
  await p.getByRole('button', { name: '다시 해 보기' }).click();
  await answerAll(p, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 4);
  await shot(p, '09-dark-question');
  await c.close();
}
await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
process.exit(0);
