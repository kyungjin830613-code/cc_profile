// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/shopping-list 에서 `node tools/shots.mjs`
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

const PORT = 4193;
const URL = `http://localhost:${PORT}/`;
const KEY = 'jangbogi.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 40; i++) {
  try { if ((await fetch(URL)).ok) break; } catch { /* 아직 */ }
  await wait(250);
}
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-11-30T09:10:00+09:00');

// 코너가 섞인 목록 12개(가격 일부) + 예산 + 지난 기록(10월 3회, 11월 4회) + 단골 + 템플릿
let n = 0;
const it = (name, corner, qty, unit, price = 0, memo = '') => ({ id: `s${n++}`, name, corner, qty, unit, memo, price, checked: false });
const trip = (day, amount, corners, names) => ({ day, amount, count: Object.values(corners).reduce((a, b) => a + b, 0), corners, names });
const saved = {
  v: 1,
  onboarded: true,
  items: [
    it('우유', 'dairy', 2, '개', 2980, '저지방'),
    it('계란', 'dairy', 1, '판', 7480),
    it('대파', 'veg', 1, '단', 2490),
    it('양파', 'veg', 1, '망', 4980),
    it('콩나물', 'veg', 1, '봉', 1290),
    it('삼겹살', 'meat', 1, '근', 15900),
    it('두부', 'processed', 2, '모', 1500, '부침용'),
    it('사과', 'fruit', 1, '봉', 9900),
    it('바나나', 'fruit', 1, '송이'),
    it('냉동만두', 'frozen', 1, '봉', 8980),
    it('휴지', 'living', 1, '팩'),
    it('고등어', 'fish', 2, '마리', 3990),
  ],
  order: ['fruit', 'veg', 'meat', 'fish', 'dairy', 'processed', 'grain', 'sauce', 'snack', 'drink', 'frozen', 'living', 'etc'],
  budget: 80000,
  prices: { 우유: 2980, 계란: 7480, 대파: 2490, 두부: 1500 },
  freq: { 우유: 7, 계란: 6, 대파: 5, 두부: 5, 양파: 4, 콩나물: 3, 라면: 3, 바나나: 3, 삼겹살: 2, 요구르트: 2, 휴지: 1 },
  known: {},
  last: [
    { name: '우유', corner: 'dairy', qty: 2, unit: '개' },
    { name: '계란', corner: 'dairy', qty: 1, unit: '판' },
    { name: '라면', corner: 'processed', qty: 1, unit: '봉' },
  ],
  templates: [{ id: 't1', name: '캠핑', items: [{ name: '삼겹살', corner: 'meat', qty: 2, unit: '근' }, { name: '생수', corner: 'drink', qty: 1, unit: '묶음' }, { name: '즉석밥', corner: 'processed', qty: 4, unit: '개' }] }],
  trips: [
    trip('2026-10-04', 68400, { veg: 4, dairy: 3, meat: 2 }, ['우유', '계란', '대파']),
    trip('2026-10-15', 42100, { veg: 3, processed: 3 }, ['두부', '라면']),
    trip('2026-10-27', 55900, { dairy: 2, fruit: 3, living: 2 }, ['우유', '바나나']),
    trip('2026-11-02', 51200, { veg: 4, dairy: 2, meat: 1 }, ['우유', '대파', '양파']),
    trip('2026-11-09', 38700, { dairy: 3, processed: 2 }, ['우유', '계란', '두부']),
    trip('2026-11-17', 46300, { veg: 3, fruit: 2, fish: 1 }, ['대파', '사과', '고등어']),
    trip('2026-11-24', 23800, { dairy: 2, veg: 2 }, ['우유', '콩나물']),
  ],
  hideNames: true,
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
const blurTop = (p) => p.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
const scrollTo = (p, sel) => p.evaluate((s) => { document.activeElement?.blur(); const el = document.querySelector(s); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 12); }, sel);

// 처음 사용: 안내 → 빈 상태 → 빠른 추가
const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(700);
await shot(p, '00-intro');
await p.getByRole('button', { name: '다음' }).click();
await wait(600);
await shot(p, '00-intro-2');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.empty-box');
await wait(600);
await shot(p, '01-empty');
await p.getByRole('button', { name: '빠른 추가로 시작하기' }).click();
await p.waitForSelector('.quick-row');
await p.locator('.quick-row input').fill('ㄱㄹ');
await p.locator('textarea').fill('우유 2, 계란 한 판\n- 대파 1단\n• 두부 두 모 (부침용)\n삼겹살 반 근\n사과 3개');
await wait(400);
await p.evaluate(() => window.scrollTo(0, 0));
await wait(200);
await shot(p, '02-quick-add');
await shot(p, '02-quick-add-full', true);
await p.getByRole('button', { name: /개 한 번에 담기/ }).click();
await p.locator('.quick-row input').fill('콩');
await p.locator('.sug button').first().click();
await wait(300);
await p.getByRole('button', { name: /목록 보기/ }).click();
await p.waitForSelector('.corner-card');
await wait(700);
await shot(p, '03-added');

// 쌓인 목록(코너별)
await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, saved]);
await p.reload();
await p.waitForSelector('.corner-card');
await wait(700);
await shot(p, '04-corner-list');
await shot(p, '04-corner-list-full', true);

// 담는 중(체크 + 줄 긋기)
for (const name of ['사과', '바나나', '대파', '양파', '콩나물']) await p.getByRole('checkbox', { name: `${name} 담기` }).click();
await wait(500);
await blurTop(p);
await wait(200);
await shot(p, '05-shopping');

// 예산
await scrollTo(p, '.budget');
await wait(300);
await shot(p, '06-budget');

// 가족에게 보내기
await p.getByRole('button', { name: '가족에게 보내기' }).click();
await p.waitForSelector('.bubble');
await wait(600);
await shot(p, '07-send');
await p.getByRole('button', { name: '닫기' }).click();
await p.waitForSelector('.corner-card');

// 다 담음 → 축하
const left = await p.locator('.item:not(.checked) .check').count();
for (let i = 0; i < left; i++) await p.locator('.item:not(.checked) .check').first().click();
await blurTop(p);
await wait(350);
await shot(p, '08-all-done');

// 월말 카드
await scrollTo(p, '.review');
await wait(300);
await shot(p, '09-month');
await p.getByRole('button', { name: '월말 장보기 카드 공유하기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
const png = await p.locator('img.shot').getAttribute('src');
writeFileSync('screens/09-month-card.png', Buffer.from(png.split(',')[1], 'base64'));

// 코너 순서·템플릿
await blurTop(p);
await p.getByText('코너 순서 바꾸기', { exact: true }).click();
await p.waitForSelector('.order-list');
await p.getByRole('button', { name: '냉동 위로' }).click();
await wait(400);
await shot(p, '10-order');
await p.getByRole('button', { name: '다 했어요' }).click();
await p.waitForSelector('.list');
await p.getByText('목록 템플릿', { exact: true }).click();
await p.waitForSelector('.templates');
await wait(500);
await shot(p, '11-templates');

// 링크로 받은 목록(가족이 보낸 것)
const code = Buffer.from('~우유.2,~계란:판,~대파:단,~두부.2:모,~귤:봉', 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const r = await ctx('light');
await r.goto(`${URL}?l=${code}`);
await r.waitForSelector('.import');
await wait(700);
await shot(r, '12-import');
await r.getByRole('button', { name: '내 목록에 담기' }).click();
await r.waitForSelector('.corner-card');
await wait(500);
await shot(r, '12-import-done');

// 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify({ ...s, items: s.items.map((x, i) => ({ ...x, checked: i % 3 === 0 })) })), [KEY, saved]);
await d.reload();
await d.waitForSelector('.corner-card');
await wait(700);
await shot(d, '13-dark');
await shot(d, '13-dark-full', true);

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
