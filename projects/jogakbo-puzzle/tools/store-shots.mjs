// 콘솔 등록용 스크린샷: app 폴더에서 `npm run build` 후, projects/jogakbo-puzzle 에서 `node tools/store-shots.mjs`
// 실제 빌드(dist)를 vite preview로 띄워 Playwright Chromium으로 찍는다. 390x844, 2배(= 780x1688 PNG), 서울 2026-12-03 20:10 고정.
// 판은 게임 규칙(app/src/lib)으로 실제로 둔 수를 저장값에 넣어 만든다(꾸민 판 아님).
// 만드는 것: assets/store-01.png ~ store-05.png(끌어 놓기, 바느질, 시작 화면, 결과, 무늬 모으기). 콘솔 오류가 있으면 실패로 끝난다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer as netServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const OUT = join(ROOT, 'assets');
const appRequire = createRequire(join(APP, 'package.json'));
const KEY = 'jogakbo-puzzle.v1';
const TIME = '2026-12-03T20:10:00+09:00';
const TODAY = '2026-12-03';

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

// 게임 규칙(TS)을 vite로 불러온다
const vite = await import(appRequire.resolve('vite'));
const vs = await vite.createServer({ root: APP, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const L = await vs.ssrLoadModule('/src/lib/game.ts');
const B = await vs.ssrLoadModule('/src/lib/board.ts');
const PC = await vs.ssrLoadModule('/src/lib/pieces.ts');
const R = await vs.ssrLoadModule('/src/lib/rng.ts');
await vs.close();

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = netServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: APP, stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch { /* 이미 꺼짐 */ } };
let ready = false;
for (let i = 0; i < 80 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>조각보 퍼즐</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) { stop(); throw new Error('미리보기 서버가 뜨지 않았어요'); }
mkdirSync(OUT, { recursive: true });

// ---------- 규칙으로 판 만들기 ----------
function allMoves(g) {
  const out = [];
  g.tray.forEach((t, slot) => {
    if (!t) return;
    const piece = PC.pieceById(t.id);
    for (const [r, c] of B.placements(g.board, piece)) out.push({ slot, r, c, piece });
  });
  return out;
}
/** 줄을 많이 지우는 수, 같으면 왼쪽 위 */
function bestMove(g) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of allMoves(g)) {
    const res = L.placeFromTray(g, m.slot, m.r, m.c);
    const lines = res.rows.length + res.cols.length;
    const s = lines * 100 - m.r - m.c * 0.1;
    if (s > bestScore) { bestScore = s; best = { ...m, res, lines }; }
  }
  return best;
}
// 오늘의 보자기를 규칙대로 두다가, 칸이 꽤 찼고 다음 수가 줄을 지우는 순간에서 멈춘다
let g = L.newGame('daily', R.dailySeed(TODAY), TODAY);
let stopAt = null;
for (let i = 0; i < 60; i++) {
  const m = bestMove(g);
  if (!m) break;
  if (i >= 8 && m.lines >= 1 && B.filledCount(g.board) >= 22 && g.tray.filter(Boolean).length >= 2) { stopAt = m; break; }
  g = m.res.state;
}
if (!stopAt) { stop(); throw new Error('찍기 좋은 판을 못 찾았어요'); }
const SAVE = {
  v: 1,
  onboarded: true,
  stats: { totalLines: 140, gamesPlayed: 12, bestFree: 1520 },
  streak: { count: 4, last: '2026-12-02', best: 5 },
  history: [
    { dateKey: '2026-12-02', score: 640, lines: 12 },
    { dateKey: '2026-12-01', score: 520, lines: 9 },
    { dateKey: '2026-11-30', score: 710, lines: 13 },
    { dateKey: '2026-11-29', score: 480, lines: 8 },
  ],
  games: { daily: g, free: null },
  palette: 'spring',
  haptics: true,
};

// ---------- 브라우저 ----------
const errors = [];
const browser = await chromium.launch();
async function open(seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'ko-KR', timezoneId: 'Asia/Seoul', hasTouch: true });
  await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(seed)]);
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date(TIME) });
  await p.goto(URL);
  await p.waitForSelector('.app:not(.boot)');
  return { p, ctx };
}
const shot = async (p, n) => { await p.screenshot({ path: join(OUT, `store-${n}.png`) }); console.log(`store-${n}.png`); };
async function fingerFor(p, piece, r, c) {
  const m = await p.evaluate(() => {
    const a = document.querySelector('[data-i="0"]').getBoundingClientRect();
    const b = document.querySelector('[data-i="1"]').getBoundingClientRect();
    return { ox: a.left, oy: a.top, cell: a.width, pitch: b.left - a.left };
  });
  const gap = m.pitch - m.cell;
  const lift = Math.max(44, Math.round(m.cell * 1.1));
  const w = piece.cols * m.pitch - gap;
  const h = piece.rows * m.pitch - gap;
  return { x: m.ox + c * m.pitch + w / 2, y: m.oy + r * m.pitch + h + lift };
}

// 1) 끌어 놓는 중(놓일 자리 미리보기) → 2) 놓자마자 줄이 바느질되어 사라짐
{
  const { p, ctx } = await open(SAVE);
  await p.getByRole('button', { name: '이어서 하기' }).click();
  await p.waitForSelector('[data-testid="board"]');
  await p.clock.runFor(3000); // '하던 판을 이어서 해요' 알림이 사라진 뒤
  await p.waitForTimeout(400);
  const sb = await p.locator(`[data-slot="${stopAt.slot}"]`).boundingBox();
  const t = await fingerFor(p, stopAt.piece, stopAt.r, stopAt.c);
  await p.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await p.mouse.down();
  await p.mouse.move(t.x, t.y, { steps: 12 });
  await p.waitForTimeout(150);
  await shot(p, '01');
  await p.mouse.up();
  await p.waitForTimeout(180);
  await shot(p, '02');
  await ctx.close();
}
// 3) 시작 화면(연속 4일째, 오늘 판 진행 중)
{
  const { p, ctx } = await open(SAVE);
  await p.waitForTimeout(300);
  await shot(p, '03');
  await ctx.close();
}
// 4) 오늘의 보자기 결과(그만하고 지금 점수로 기록 → 연속 5일째)
{
  const { p, ctx } = await open(SAVE);
  await p.getByRole('button', { name: '이어서 하기' }).click();
  await p.waitForSelector('[data-testid="board"]');
  await p.clock.runFor(3000); // '하던 판을 이어서 해요' 알림이 사라진 뒤
  await p.getByRole('button', { name: '일시정지' }).click();
  await p.getByRole('button', { name: /그만하고 지금 점수로 기록|그만하기/ }).click();
  await p.waitForTimeout(500);
  await shot(p, '04');
  await ctx.close();
}
// 5) 무늬 모으기(색 묶음 4개 열림)
{
  const { p, ctx } = await open({ ...SAVE, palette: 'obang' });
  await p.getByRole('button', { name: /무늬 모으기/ }).click();
  await p.waitForTimeout(400);
  await shot(p, '05');
  await ctx.close();
}

await browser.close();
stop();
if (errors.length) {
  console.log('콘솔 오류:', errors);
  process.exit(1);
}
console.log('완료, 콘솔 오류 0개');
