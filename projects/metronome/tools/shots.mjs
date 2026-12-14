// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/metronome 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688), 서울 시간 2026-12-15 19:30 고정. 실제 TDS 빌드(dist) 화면.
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
const KEY = 'yeonseup-metronome.v1';
const server = spawn('node_modules/.bin/vite', ['preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
process.on('exit', () => server.kill());
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 120 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>연습 메트로놈</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });

const T = Date.parse('2026-12-15T19:30:00+09:00');
const SEED = {
  v: 1, bpm: 96, beats: 4, unit: 4, sub: 1, sound: 'wood', volume: 0.8, accent: true, flash: true,
  trainer: { on: true, bars: 4, step: 2, target: 120 },
  songs: [
    { id: 's1', name: '캐논 변주곡', bpm: 96, beats: 4, unit: 4, sub: 1, best: 104, updated: T - 3600e3 },
    { id: 's2', name: '찬양 3번 (주일)', bpm: 72, beats: 6, unit: 8, sub: 1, best: 72, updated: T - 86400e3 },
    { id: 's3', name: '체르니 30번 12', bpm: 132, beats: 2, unit: 4, sub: 4, best: 138, updated: T - 2 * 86400e3 },
    { id: 's4', name: '드럼 8비트 기본', bpm: 110, beats: 4, unit: 4, sub: 2, best: 118, updated: T - 4 * 86400e3 },
    { id: 's5', name: '왈츠 연습', bpm: 150, beats: 3, unit: 4, sub: 1, best: 150, updated: T - 6 * 86400e3 },
  ],
  practice: { '2026-12-09': 1500, '2026-12-10': 900, '2026-12-12': 2400, '2026-12-13': 1800, '2026-12-14': 600, '2026-12-15': 1260 },
  cur: 's1',
};

const errors = [];
const b = await chromium.launch();
// 시계를 고정하면 TDS 바텀시트 움직임(requestAnimationFrame)이 멈춘다 → 시트 화면은 고정하지 않는다
async function ctx(colorScheme, seed, fixed = true) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  if (fixed) await p.clock.setFixedTime(new Date(T));
  return p;
}
const shot = (p, name, full = false) => p.screenshot({ path: `screens/${name}.png`, fullPage: full });
// 재생 중 박 표시가 첫 박(금색)일 때 찍기
async function shotOnBeat(p, name, idx = 0) {
  for (let i = 0; i < 200; i++) {
    const n = await p.evaluate((k) => { const d = [...document.querySelectorAll('.dot')]; return d.findIndex((x) => x.classList.contains('now')) === k && !document.querySelector('.dial[class*="flash"]'); }, idx);
    if (n) break;
    await wait(8);
  }
  await shot(p, name);
}

let p = await ctx('light', SEED);
await p.goto(URL);
await p.waitForSelector('.bpm-num');
await wait(300);
await shot(p, '00-home-still');
await p.getByRole('button', { name: '시작' }).click();
await wait(900);
await shotOnBeat(p, '01-home-playing', 1);
await p.getByRole('button', { name: '멈춤' }).click();
await p.evaluate(() => { const c = [...document.querySelectorAll('.card')].find((x) => x.textContent.startsWith('박자')); window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 12); });
await wait(300);
await shot(p, '02-trainer');
await shot(p, '02-home-full', true);
await p.evaluate(() => window.scrollTo(0, 0));
await p.getByRole('button', { name: /내 곡/ }).click();
await p.waitForSelector('.song-list');
await wait(300);
await shot(p, '03-songs');
await p.close();

p = await ctx('light', SEED, false);
await p.goto(URL);
await p.getByRole('button', { name: /내 곡/ }).click();
await p.getByRole('button', { name: /지금 설정 저장/ }).click();
await p.getByPlaceholder('예: 캐논 변주곡').fill('엘리제를 위하여');
await wait(900);
await shot(p, '06-save-sheet');
await p.close();

p = await ctx('light', SEED, false);
await p.goto(URL);
await p.waitForSelector('.bpm-num');
await p.getByRole('button', { name: /소리 설정/ }).click();
await wait(900);
await shot(p, '04-sound');
await p.close();

p = await ctx('dark', { ...SEED, bpm: 72, beats: 6, unit: 8, sub: 1, cur: 's2', trainer: { ...SEED.trainer, on: false } });
await p.goto(URL);
await p.waitForSelector('.bpm-num');
await p.getByRole('button', { name: '시작' }).click();
await wait(1200);
await shotOnBeat(p, '05-dark-playing', 0);
await p.getByRole('button', { name: '멈춤' }).click();
await p.close();

p = await ctx('light', { ...SEED, songs: [], cur: null, practice: {} });
await p.goto(URL);
await p.getByRole('button', { name: /내 곡/ }).click();
await p.waitForSelector('.empty-songs');
await wait(300);
await shot(p, '07-songs-empty');
await p.close();

await b.close();
server.kill();
const STORE = ['01-home-playing', '02-trainer', '03-songs', '04-sound', '05-dark-playing'];
STORE.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
