// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/subscription-box 에서 `node tools/shots.mjs`
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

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

const PORT = 4187;
const URL = `http://localhost:${PORT}/`;
const KEY = 'gudok.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 40; i++) {
  try { if ((await fetch(URL)).ok) break; } catch { /* 아직 */ }
  await wait(250);
}
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-11-30T09:10:00+09:00');

// 구독 8개(월·연 결제, 4명 나눠 내기, 31일 아님 등 섞음) + 지난달 기록 + 최근 5일 확인
const sub = (id, name, amount, category, day, extra = {}) => ({ id, name, amount, cycle: 'month', day, month: 1, category, thinking: false, people: 1, ...extra });
const saved = {
  v: 1,
  onboarded: true,
  hideNames: true,
  subs: [
    sub('a', '넷플릭스', 17000, 'video', 2, { people: 4 }),
    sub('b', '유튜브 프리미엄', 14900, 'video', 1),
    sub('c', '쿠팡 와우', 7890, 'shop', 15),
    sub('d', '멜론', 10900, 'music', 21),
    sub('e', 'ChatGPT Plus', 29000, 'ai', 30),
    sub('f', 'iCloud+', 4400, 'cloud', 9),
    sub('g', '밀리의 서재', 99000, 'read', 12, { cycle: 'year', month: 3 }),
    sub('h', '배민클럽', 3990, 'delivery', 25),
  ],
  visits: ['2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'],
  history: { '2026-10': { count: 9, total: 92180 } },
};

const b = await chromium.launch();
async function ctx(colorScheme) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.setFixedTime(NOW);
  return p;
}
const shot = (p, name, fullPage = false) => p.screenshot({ path: `screens/${name}.png`, fullPage });

// 처음 사용: 안내 → 빈 상태 → 빠른 추가
const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(700);
await shot(p, '00-intro');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.empty-box');
await wait(600);
await shot(p, '01-empty');
await p.getByRole('button', { name: '인기 구독으로 시작하기' }).click();
await p.waitForSelector('.preset-grid');
for (const name of ['넷플릭스', '유튜브 프리미엄', '쿠팡 와우', '멜론', 'ChatGPT Plus']) await p.getByRole('button', { name: new RegExp(`^${name.replace('+', '\\+')}`) }).click();
await p.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
await wait(400);
await shot(p, '02-presets');
await p.getByRole('button', { name: /개 담기/ }).click();
await p.waitForSelector('.hero');
await wait(600);
await shot(p, '03-added');

// 구독이 쌓인 홈
await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, saved]);
await p.reload();
await p.waitForSelector('.hero');
await wait(700);
await shot(p, '04-home');
await shot(p, '04-home-full', true);

// 고민 중 표시 2개
await p.getByRole('button', { name: '고민', exact: true }).nth(3).click();
await p.getByRole('button', { name: '고민', exact: true }).nth(4).click();
await wait(300);
await p.evaluate(() => document.activeElement?.blur());
await p.evaluate(() => window.scrollTo(0, document.querySelector('.hero').getBoundingClientRect().top + window.scrollY - 12));
await wait(300);
await shot(p, '05-thinking');

// 나눠 내기(넷플릭스 고치기)
await p.getByRole('button', { name: '넷플릭스 고치기' }).click();
await p.waitForSelector('.split');
await wait(300);
await p.evaluate(() => document.querySelector('.split').scrollIntoView({ block: 'center' }));
await wait(200);
await shot(p, '06-split');
await p.getByRole('button', { name: '취소' }).click();
await p.waitForSelector('.hero');

// 공유 카드
await p.getByRole('button', { name: '돌아보기 카드 공유하기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
const png = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/07-share-card.png', Buffer.from(png.split(',')[1], 'base64'));
const state = await p.evaluate((k) => localStorage.getItem(k), KEY);

// 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, s), [KEY, state]);
await d.reload();
await d.waitForSelector('.hero');
await wait(700);
await shot(d, '08-home-dark');
await shot(d, '08-home-dark-full', true);

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
