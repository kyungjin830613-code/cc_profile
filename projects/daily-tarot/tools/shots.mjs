// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/daily-tarot 에서 `node tools/shots.mjs`
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire('/tmp/x.js')('playwright');

const PORT = 4179;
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
// 지난 5일 기록(연속 출석·도감이 보이도록)
const history = { v: 1, salt: 'demo1', onboarded: true, draws: {
  '2026-11-25': { topic: 'work', card: 17, slot: 0, check: 'yes' },
  '2026-11-26': { topic: 'love', card: 6, slot: 1, check: 'meh' },
  '2026-11-27': { topic: 'self', card: 19, slot: 2, check: 'yes' },
  '2026-11-28': { topic: 'money', card: 4, slot: 1, check: 'no' },
  '2026-11-29': { topic: 'relation', card: 10, slot: 0, check: 'yes' },
} };

const b = await chromium.launch();
async function ctx(colorScheme) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR' });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.setFixedTime(NOW);
  return p;
}
const shot = (p, name, fullPage = false) => p.screenshot({ path: `screens/${name}.png`, fullPage });

const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(700);
await shot(p, '00-intro');
await p.evaluate((h) => localStorage.setItem('tarot.v1', JSON.stringify(h)), history);
await p.reload();
await p.waitForSelector('.topic-grid');
await wait(500);
await shot(p, '01-home');
await p.getByRole('button', { name: '💗 연애' }).click();
await p.waitForSelector('.spread');
await wait(900);
await shot(p, '02-pick');
await p.locator('.flip').nth(1).click();
await wait(1000);
await shot(p, '03-flip');
await p.waitForSelector('.hero-card');
await wait(800);
await shot(p, '04-result', true);
await p.getByRole('button', { name: '결과 카드 공유하기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
const png = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/08-share-card.png', Buffer.from(png.split(',')[1], 'base64'));
await p.getByRole('button', { name: '도감 보기' }).click();
await p.waitForSelector('.grid');
await p.locator('.cell.has').first().click();
await wait(600);
await shot(p, '05-book', true);
const state = await p.evaluate(() => localStorage.getItem('tarot.v1'));

const d = await ctx('dark');
await d.goto(URL);
await d.evaluate((s) => localStorage.setItem('tarot.v1', s), state);
await d.reload();
await d.waitForSelector('.today-card');
await wait(500);
await shot(d, '06-home-dark', true);
await d.getByRole('button', { name: '오늘 카드 다시 보기' }).click();
await d.waitForSelector('.hero-card');
await wait(800);
await shot(d, '07-result-dark', true);

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
