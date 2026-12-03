// 콘솔용 스크린샷 5장(780x1688 = 390x844 2배) → assets/store-01~05.png
// app 폴더에서 `npm run build` 후, projects/my-keyword-2026 에서 `node tools/store-shots.mjs`
// 토스 안 화면과 같게 보이도록 '(지금은 토스 밖 미리보기 화면이에요)' 꼬리 문구만 지우고 찍는다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/tmp/x.js')('playwright');

const PORT = 4182;
const URL = `http://localhost:${PORT}/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 40; i++) {
  try { if ((await fetch(URL)).ok) break; } catch { /* 아직 */ }
  await wait(250);
}
mkdirSync('assets', { recursive: true });
const errors = [];
const MY = [0, 2, 2, 2, 1, 2, 2, 2]; // → '성장'
const FRIEND = { code: 'RD6ZXK', name: '하늘' };

const b = await chromium.launch();
async function ctx(now) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'ko-KR' });
  await c.addInitScript(() => {
    const strip = () => {
      for (const el of document.querySelectorAll('.foot')) {
        for (const n of el.childNodes) {
          if (n.nodeType === 3 && n.textContent.includes('미리보기')) n.textContent = '';
        }
      }
    };
    new MutationObserver(strip).observe(document, { childList: true, subtree: true, characterData: true });
  });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.setFixedTime(now);
  return p;
}
const shot = (p, n) => p.screenshot({ path: `assets/store-0${n}.png` });

const p = await ctx(new Date('2026-12-03T20:10:00'));
await p.goto(URL);
await p.waitForSelector('.intro-body');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.start-hero');
await wait(700);
await shot(p, 1); // 시작 화면
await p.getByRole('button', { name: '테스트 시작하기' }).click();
for (let i = 0; i < MY.length; i++) {
  await p.waitForSelector('.opt');
  await wait(550);
  await p.locator('.opt').nth(MY[i]).click();
  if (i === 2) { await wait(120); await shot(p, 2); } // 질문(고른 보기)
  await wait(350);
}
await p.waitForSelector('.hero', { timeout: 5000 });
await wait(1000);
await shot(p, 3); // 결과 위쪽(키워드·그림·강점)
await p.getByRole('button', { name: '친구와 비교하기' }).click();
await p.locator('.form input').nth(0).fill(FRIEND.code);
await p.locator('.form input').nth(1).fill(FRIEND.name);
await p.getByRole('button', { name: '비교해 보기' }).click();
await p.waitForSelector('.match');
await wait(900);
await p.locator('.match').first().scrollIntoViewIfNeeded();
await wait(300);
await shot(p, 4); // 친구와 비교
const state = await p.evaluate(() => localStorage.getItem('mykeyword2026.v1'));

const n = await ctx(new Date('2027-01-01T09:00:00'));
await n.goto(URL);
await n.evaluate((s) => localStorage.setItem('mykeyword2026.v1', s), state);
await n.reload();
await n.waitForSelector('.hero');
await n.getByRole('button', { name: '2027 다짐 카드' }).click();
await n.waitForSelector('.resolve-card');
await wait(900);
await shot(n, 5); // 1월 1일 열린 다짐 카드

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
