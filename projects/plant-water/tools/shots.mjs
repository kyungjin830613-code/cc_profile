// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/plant-water 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688), 서울 시간 2026-12-13 09:00 고정. 실제 TDS 빌드(dist) 화면.
// screens/ 에 모두 찍고, 스토어용 5장은 assets/store-01~05.png 로 복사한다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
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
const KEY = 'plant-water.v1';
const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
// 중간에 멈춰도 미리보기 서버를 남기지 않는다
process.on('exit', () => server.kill());
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 120 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>식물 물주기 달력</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });

export const SEED = {
  v: 1,
  onboarded: true,
  plants: [
    { id: 'p1', name: '거실 몬스테라', icon: 'monstera', every: 7, since: '2026-10-01', log: ['2026-10-04', '2026-10-11', '2026-10-19', '2026-10-25', '2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22', '2026-11-29', '2026-12-06'] },
    { id: 'p2', name: '스투키', icon: 'snake', every: 21, since: '2026-10-01', log: ['2026-10-09', '2026-10-30', '2026-11-20'] },
    { id: 'p3', name: '창가 바질', icon: 'herb', every: 3, since: '2026-11-20', log: ['2026-11-22', '2026-11-25', '2026-11-28', '2026-12-01', '2026-12-04', '2026-12-07', '2026-12-10'] },
    { id: 'p4', name: '다육이', icon: 'succulent', every: 14, since: '2026-10-01', log: ['2026-11-21', '2026-12-05'] },
    { id: 'p5', name: '제라늄', icon: 'flower', every: 5, since: '2026-11-01', log: ['2026-12-07', '2026-12-12'] },
    { id: 'p6', name: '스킨답서스', icon: 'pothos', every: 7, since: '2026-11-01', log: ['2026-12-04', '2026-12-11'] },
    { id: 'p7', name: '책상 선인장', icon: 'cactus', every: 30, since: '2026-10-01', log: ['2026-11-25'] },
  ],
};

const errors = [];
const b = await chromium.launch();
async function ctx(colorScheme, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.install({ time: new Date('2026-12-13T09:00:00+09:00') });
  return p;
}
const shot = (p, name, full = false) => p.screenshot({ path: `screens/${name}.png`, fullPage: full });

// 0) 첫 사용 안내
let p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-title');
await wait(400);
await shot(p, '00-intro');
await p.close();

// 1) 홈: 오늘 물 줄 식물 3개
p = await ctx('light', SEED);
await p.goto(URL);
await p.waitForSelector('.today-list');
await wait(400);
await shot(p, '01-home');
await shot(p, '01-home-full', true);
// 2) 한 개 물 주기(되돌리기 띠)
await p.getByRole('button', { name: '창가 바질 물 줬어요' }).click();
await wait(400);
await shot(p, '02-watered');
// 3) 몬스테라 자세히(달력)
await p.getByRole('button', { name: '거실 몬스테라 자세히' }).click();
await p.waitForSelector('.cal');
await wait(4300);
await shot(p, '03-detail');
await shot(p, '03-detail-full', true);
await p.goBack();
await p.waitForSelector('.today-list');
// 4) 나머지도 물 주기 → 모두 끝
await p.getByRole('button', { name: '스투키 물 줬어요' }).click();
await p.getByRole('button', { name: '거실 몬스테라 물 줬어요' }).click();
await wait(4500);
await shot(p, '04-all-done');
// 5) 식물 등록
await p.getByRole('button', { name: '식물 등록하기' }).click();
await p.waitForSelector('.icon-pick');
await p.getByPlaceholder('예: 거실 몬스테라').fill('침실 고무나무');
await p.getByRole('radio', { name: '나무' }).click();
await p.getByRole('button', { name: '10일', exact: true }).click();
await p.getByRole('radio', { name: '3일 전' }).click();
await wait(300);
await shot(p, '05-add');
await p.close();

// 6) 스투키 자세히(늦음) · 어둡게
p = await ctx('dark', SEED);
await p.goto(URL);
await p.waitForSelector('.today-list');
await wait(300);
await shot(p, '06-dark-home');
await p.getByRole('button', { name: '스투키 자세히' }).click();
await p.waitForSelector('.cal');
await wait(300);
await shot(p, '07-dark-late');
await p.close();

// 7) 빈 홈
p = await ctx('light', { v: 1, onboarded: true, plants: [] });
await p.goto(URL);
await p.waitForSelector('.empty-card');
await wait(300);
await shot(p, '08-empty');
await p.close();

await b.close();
server.kill();

const STORE = ['01-home', '03-detail', '05-add', '04-all-done', '07-dark-late'];
STORE.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
