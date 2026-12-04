// 콘솔용 스토어 스크린샷 5장: app 폴더에서 `npm run build` 후, projects/recycle-helper 에서 `node tools/store-shots.mjs`
// 390x844 2배 = 780x1688(다른 12월 앱과 같은 크기). 시계 2026-12-03(목) 19:10 서울 고정. 밝은 화면.
// 실제 빌드 화면 그대로 찍는다. 글자를 덧씌우지 않는다. 토스 밖에서만 나오는 개발용 한 줄("토스 밖 미리보기")만 지운다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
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
mkdirSync('assets', { recursive: true });
const errors = [];
const NOW = new Date('2026-12-03T19:10:00+09:00');

// 아파트 주 1회(재활용 목요일, 일반·음식물 매일), 배출 시간 저녁 6시~밤 12시 — 사용자가 요일을 정한 뒤의 예
const R = (days, biweekly = false, parity = 0) => ({ days, biweekly, parity });
const ALL = [0, 1, 2, 3, 4, 5, 6];
const SETTINGS = { rules: { general: R(ALL), food: R(ALL), paper: R([4]), plastic: R([4]), vinyl: R([4]), can: R([4]), glass: R([4]), styro: R([4]) }, start: 18, end: 24 };
const CHECKS = ['2026-11-05', '2026-11-12', '2026-11-19', '2026-11-26', '2026-11-30', '2026-12-01', '2026-12-02'];
const SEED = { v: 1, onboarded: true, settings: SETTINGS, checks: CHECKS, recent: ['우유팩', '치킨 뼈'] };

const b = await chromium.launch();
async function ctx(seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: NOW });
  return p;
}
const shot = async (p, n) => {
  await p.evaluate(() => {
    for (const f of document.querySelectorAll('.foot')) f.innerHTML = f.innerHTML.replace(/<br>\(지금은 토스 밖 미리보기 화면이에요\)/, '');
  });
  const leftover = await p.evaluate(() => document.body.innerText.includes('토스 밖'));
  if (leftover) errors.push(`store-0${n}: 개발용 문구가 남았어요`);
  await p.screenshot({ path: `assets/store-0${n}.png` });
};

// 1) 홈: 오늘 내놓을 것
let p = await ctx(SEED);
await p.goto(URL);
await p.waitForSelector('.today-card');
await wait(800);
await shot(p, 1);

// 2) 초성 검색(ㄷㄱ → 달걀 껍데기 …)
await p.locator('.search-entry').click();
await p.waitForSelector('.search-input');
await p.locator('.search-input').fill('ㄷㄱ');
await p.locator('.search-input').blur();
await wait(400);
await shot(p, 2);

// 3) 품목 상세(아이스팩: 지역마다 달라요 · 이렇게 버려요)
await p.locator('.search-input').fill('아이스팩');
await p.locator('.item-row', { hasText: '아이스팩' }).first().click();
await p.waitForSelector('.item-top');
await wait(700);
await shot(p, 3);

// 4) 우리 집 배출표 → 가족에게 보낼 카드
await p.goto(URL);
await p.waitForSelector('.today-card');
await p.getByText('우리 집 배출표', { exact: true }).click();
await p.waitForSelector('.sched');
await p.getByRole('button', { name: '가족에게 배출표 보내기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
await wait(400);
await p.evaluate(() => {
  const st = document.querySelector('[role="status"]');
  if (st) st.textContent = ''; // 토스 밖 대체 안내 문구(토스 안에서는 공유창이 뜬다)
  document.querySelector('.actions')?.scrollIntoView({ block: 'start' });
  window.scrollBy(0, -16);
});
await wait(300);
await shot(p, 4);
await p.close();

// 5) 처음 사용: 방식 고르기 → 요일 고치기(예시 요일 안내가 보이는 화면)
p = await ctx(null);
await p.goto(URL);
await p.waitForSelector('.intro-body');
await p.getByRole('button', { name: '건너뛰기' }).click();
await p.waitForSelector('.presets');
await p.getByRole('button', { name: /아파트 주 1회/ }).click();
await p.waitForSelector('.group-list');
await wait(600);
await shot(p, 5);

await b.close();
server.kill();
console.log(errors.length ? `오류 ${errors.length}개\n${errors.join('\n')}` : '스토어 스크린샷 5장 · 콘솔 오류 0개');
process.exit(0);
