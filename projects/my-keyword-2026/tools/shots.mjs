// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/my-keyword-2026 에서
// `node tools/shots.mjs`
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire('/tmp/x.js')('playwright');

const PORT = 4181;
const URL = `http://localhost:${PORT}/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 40; i++) {
  try { if ((await fetch(URL)).ok) break; } catch { /* 아직 */ }
  await wait(250);
}
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-11-30T20:10:00');
const MY = [0, 2, 2, 2, 1, 2, 2, 2]; // → '성장'
const FRIENDS = [
  { code: 'RD6ZXK', name: '하늘' }, // 쉼표,
  { code: 'DPX6F3', name: '민지' }, // 모험,
];

const b = await chromium.launch();
async function ctx(colorScheme, now = NOW) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR' });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.setFixedTime(now);
  return p;
}
const shot = (p, name, fullPage = false) => p.screenshot({ path: `screens/${name}.png`, fullPage });

const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(700);
await shot(p, '00-intro');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.start-hero');
await wait(600);
await shot(p, '01-start');
await p.getByRole('button', { name: '테스트 시작하기' }).click();
for (let i = 0; i < MY.length; i++) {
  await p.waitForSelector('.opt');
  await wait(550);
  if (i === 2) await shot(p, '02-question');
  await p.locator('.opt').nth(MY[i]).click();
  if (i === 2) {
    await wait(120);
    await shot(p, '02b-question-picked');
  }
  await wait(350);
}
await p.waitForSelector('.analyzing');
await wait(400);
await shot(p, '03-analyzing');
await p.waitForSelector('.hero', { timeout: 5000 });
await wait(900);
await shot(p, '04-result', true);
await p.getByRole('button', { name: '결과 카드 공유하기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
const png = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/08-share-card.png', Buffer.from(png.split(',')[1], 'base64'));
await p.getByRole('button', { name: '친구와 비교하기' }).click();
for (const f of FRIENDS) {
  await p.locator('.form input').nth(0).fill(f.code);
  await p.locator('.form input').nth(1).fill(f.name);
  await p.getByRole('button', { name: '비교해 보기' }).click();
  await p.waitForSelector('.match');
}
await p.locator('.list li').nth(1).click(); // 하늘 다시 보기
await wait(900);
await shot(p, '05-friends', true);
await p.getByRole('button', { name: '내 결과로' }).click();
await p.getByRole('button', { name: /다짐 카드 D-/ }).click();
await p.waitForSelector('.locked');
await wait(500);
await shot(p, '06-resolution-locked');
const state = await p.evaluate(() => localStorage.getItem('mykeyword2026.v1'));

// 다시 열면 내 결과(다크모드)
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate((s) => localStorage.setItem('mykeyword2026.v1', s), state);
await d.reload();
await d.waitForSelector('.hero');
await wait(900);
await shot(d, '07-result-dark', true);
await d.getByRole('button', { name: '친구와 비교하기' }).click();
await d.waitForSelector('.form');
await wait(400);
await shot(d, '07b-friends-dark', true);

// 1월 1일: 다짐 카드 열림
const n = await ctx('light', new Date('2027-01-01T09:00:00'));
await n.goto(URL);
await n.evaluate((s) => localStorage.setItem('mykeyword2026.v1', s), state);
await n.reload();
await n.waitForSelector('.hero');
await n.getByRole('button', { name: '2027 다짐 카드' }).click();
await n.waitForSelector('.resolve-card');
await wait(800);
await shot(n, '09-resolution-open', true);

// 링크로 들어온 친구(?friend=코드) 첫 화면
const l = await ctx('light');
await l.goto(`${URL}?friend=${FRIENDS[0].code}`);
await l.evaluate(() => localStorage.setItem('mykeyword2026.v1', JSON.stringify({ v: 1, onboarded: true, answers: null, doneAt: null, friends: [] })));
await l.reload();
await l.waitForSelector('.start-hero');
await wait(600);
await shot(l, '10-start-from-link');

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
