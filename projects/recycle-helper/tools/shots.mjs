// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/recycle-helper 에서 `node tools/shots.mjs`
// 2026-12-03(목) 19:10(서울)로 시계를 고정하고, 처음 사용 → 요일 설정 → 홈 → 체크 → 검색 → 상세 → 공유 → 다크모드 순서로 찍는다.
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

const freePort = () => new Promise((res) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const KEY = 'bunri-alimi.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>분리수거 알리미</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-12-03T19:10:00+09:00');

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

// 1) 처음 사용: 안내 → 요일 설정
const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(600);
await shot(p, '00-intro');
await p.getByRole('button', { name: '다음' }).click();
await p.getByRole('button', { name: '다음' }).click();
await p.getByRole('button', { name: '우리 집 배출 요일 정하기' }).click();
await p.waitForSelector('.presets');
await wait(400);
await shot(p, '01-setup-preset');
await p.getByRole('button', { name: /아파트 주 1회/ }).click();
await p.waitForSelector('.group-list');
await p.getByRole('group', { name: '재활용 요일' }).getByRole('button', { name: '목' }).click();
await wait(300);
await shot(p, '02-setup-days');
await shot(p, '02-setup-days-full', true);
await p.getByRole('button', { name: '이대로 저장하기' }).click();
await p.waitForSelector('.today-card');
await wait(600);

// 2) 지난 2주 체크 기록을 넣고 홈(오늘 카드)
const saved = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), KEY));
saved.checks = ['2026-11-21', '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'];
saved.recent = ['우유팩', '치킨뼈'];
await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, saved]);
await p.reload();
await p.waitForSelector('.today-card');
await wait(700);
await shot(p, '03-home');
await shot(p, '03-home-full', true);

// 3) 내놓았어요 → 도장
await p.getByRole('button', { name: '내놓았어요', exact: true }).click();
await wait(1500);
await shot(p, '04-checked');

// 4) 검색 → 결과 → 상세
await p.locator('.search-entry').click();
await p.waitForSelector('.search-input');
await wait(300);
await shot(p, '05-search-start');
await p.locator('.search-input').fill('아이스');
await wait(300);
await shot(p, '05-search');
await p.locator('.search-input').fill('ㄷㄱ');
await wait(300);
await shot(p, '05-search-choseong');
await p.locator('.search-input').fill('아이스팩');
await p.locator('.item-row', { hasText: '아이스팩' }).first().click();
await p.waitForSelector('.item-top');
await wait(500);
await shot(p, '06-item');
await shot(p, '06-item-full', true);

// 5) 배출표 → 가족에게 보내기(토스 밖이라 카드가 화면에 뜬다)
await p.goto(URL);
await p.waitForSelector('.today-card');
await p.getByText('우리 집 배출표', { exact: true }).click();
await p.waitForSelector('.sched');
await wait(300);
await shot(p, '07-table');
await p.getByRole('button', { name: '가족에게 배출표 보내기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
const png = await p.locator('img.shot').first().getAttribute('src');
writeFileSync('screens/07-share-card.png', Buffer.from(png.split(',')[1], 'base64'));
const state = await p.evaluate((k) => localStorage.getItem(k), KEY);

// 6) 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, s), [KEY, state]);
await d.reload();
await d.waitForSelector('.today-card');
await wait(700);
await shot(d, '08-dark-home');
await d.locator('.daily-main').click();
await d.waitForSelector('.item-top');
await wait(500);
await shot(d, '08-dark-item');

// 7) 링크로 받은 배출표 가져오기(새 기기). 인코딩은 app/src/lib/link.ts와 같은 규칙
const GROUP_IDS = ['general', 'food', 'paper', 'plastic', 'vinyl', 'can', 'glass', 'styro'];
const encodeSettings = (s) => `1.${s.start}.${s.end}.` + GROUP_IDS.map((g) => {
  const r = s.rules[g];
  let v = r.days.reduce((a, x) => a | (1 << x), 0);
  if (r.biweekly) v += 128 + (r.parity ? 256 : 0);
  return v.toString(36).padStart(2, '0');
}).join('');
const imp = JSON.parse(state).settings;
imp.rules.glass = { days: [3], biweekly: true, parity: 0 };
const i = await ctx('light');
await i.goto(`${URL}?s=${encodeSettings(imp)}`);
await i.waitForSelector('.sched');
await wait(400);
await shot(i, '09-import');

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
