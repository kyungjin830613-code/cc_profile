// 자체 QA + 스크린샷: app 폴더에서 `npm run build` 후, projects/jogakbo-puzzle 에서 `node tools/qa.mjs`
// 빌드한 앱을 Playwright Chromium으로 열고, 게임 규칙(app/src/lib)을 그대로 불러와 '놓을 수 있는 자리'를 골라
// 실제로 조각을 끌어다 놓는다(마우스 + 터치). 놓을 때마다 앱 저장값이 규칙 계산 결과와 같은지 확인한다.
// 확인: 첫 실행 안내, 끌어 놓기·고스트·줄 미리보기, 바느질(줄 지우기), 눌러서 놓기, 점수판 끝 → 결과·연속,
//   하루 1번 잠금(연습판), 새로고침 이어하기, 뒤로 가기 = 일시정지, 화면 숨김 = 일시정지, 광고 이어하기(가짜 어댑터),
//   광고 어댑터 꺼짐이면 버튼 숨김, 공유 카드 1080x1350, 무늬 모으기, 자정 넘김(어제 판 마감), 다크 모드, 360px.
// 화면마다: 콘솔 오류, 가로 넘침, 화면 밖 요소, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer as netServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const appRequire = createRequire(join(APP, 'package.json'));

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

const freePort = () => new Promise((res) => { const s = netServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const KEY = 'jogakbo-puzzle.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: APP, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>조각보 퍼즐</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync(join(ROOT, 'screens'), { recursive: true });

const results = [];
const issues = [];
const errors = [];
const ok = (name, cond, detail = '') => {
  results.push({ name, pass: !!cond, detail });
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

/** 화면 하나를 재는 함수(브라우저 안) */
function measure() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[aria-hidden="true"]');
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const out = { overflowX: document.scrollingElement.scrollWidth > W + 1, offscreen: [], small: [], overlap: [], lowContrast: [] };
  const rgba = (c) => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; };
  const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const c = rgba(e.classList.contains('tds-mobile-button') && e.firstElementChild ? getComputedStyle(e.firstElementChild).backgroundColor : cs.backgroundColor);
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let base = rgba(getComputedStyle(document.documentElement).backgroundColor) || [255, 255, 255, 1];
    if (base[3] < 1) base = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) base = mix(layers[i], base);
    return base;
  };
  const opacityOf = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  const modal = document.querySelector('.modal');
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el) || el.tagName === 'CANVAS' || el.closest('svg') || el.closest('.float')) continue;
    if (modal && !modal.contains(el) && !el.closest('.toast')) continue; // 모달이 떠 있으면 모달만
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.offscreen.push(name(el));
    if (document.querySelector('.game-screen') && (r.bottom > H + 1) && !el.closest('.modal')) out.offscreen.push(`아래로 넘침 ${name(el)}`);
    const cs = getComputedStyle(el);
    const textish = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    // 흐린 글자(투명도로 옅어진 버튼·글자) — 끌기 중 흐리게 한 조각 칸은 제외
    if (textish && !el.closest('button:disabled') && opacityOf(el) <= 0.9 && !el.closest('.toast')) out.lowContrast.push(`흐림 ${name(el)} opacity ${opacityOf(el).toFixed(2)}`);
    if (textish && !el.closest('button:disabled') && opacityOf(el) > 0.9) {
      const fg0 = rgba(cs.color);
      if (fg0) {
        const bg = bgOf(el);
        const fg = mix(fg0, bg);
        const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
        const ratio = (l1 + 0.05) / (l2 + 0.05);
        const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5)) out.lowContrast.push(`${name(el)} ${ratio.toFixed(2)}`);
      }
    }
  }
  const taps = [...document.querySelectorAll('button, a[href], [role="button"]')].filter((el) => vis(el) && !el.disabled && (!modal || modal.contains(el)));
  const rects = taps.map((el) => [el, el.getBoundingClientRect()]);
  for (const [el, r] of rects) if (r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a)) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
  return out;
}

let curCfg = '';
let checks = 0;
async function check(p, label) {
  await p.waitForTimeout(300); // 나타나는 효과(0.2초)가 끝난 뒤 잰다
  const m = await p.evaluate(measure);
  checks++;
  const probs = [];
  if (m.overflowX) probs.push('가로 넘침');
  for (const k of ['offscreen', 'small', 'overlap', 'lowContrast']) if (m[k].length) probs.push(`${k}: ${[...new Set(m[k])].slice(0, 4).join(' | ')}`);
  if (probs.length) issues.push(`[${curCfg}] ${label}: ${probs.join(' / ')}`);
  return m;
}

const browser = await chromium.launch();
async function newPage(cfg, { seed = null, time = '2026-12-03T20:10:00+09:00', query = '' } = {}) {
  const ctx = await browser.newContext({ viewport: cfg.vp, deviceScaleFactor: 2, colorScheme: cfg.scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul', hasTouch: true });
  if (seed) await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(seed)]);
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${cfg.id}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${cfg.id}] ${e.message}`));
  await p.clock.install({ time: new Date(time) });
  await p.goto(URL + query);
  await p.waitForSelector('.app:not(.boot)');
  return p;
}
const shot = (p, name) => p.screenshot({ path: join(ROOT, 'screens', `${name}.png`) });
const readSave = async (p) => JSON.parse(await p.evaluate((k) => localStorage.getItem(k), KEY));
const curGame = async (p, mode) => (await readSave(p)).games[mode];

/** 놓을 수 있는 모든 수 */
function allMoves(g) {
  const out = [];
  g.tray.forEach((t, slot) => {
    if (!t) return;
    const piece = PC.pieceById(t.id);
    for (const [r, c] of B.placements(g.board, piece)) out.push({ slot, r, c, piece });
  });
  return out;
}
/** good: 줄을 많이 지우는 수 / bad: 다음에 들어갈 모양을 가장 줄이는 수(빨리 끝내기) */
function chooseMove(g, style) {
  const moves = allMoves(g);
  if (!moves.length) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const m of moves) {
    const res = L.placeFromTray(g, m.slot, m.r, m.c);
    const lines = res.rows.length + res.cols.length;
    const s = style === 'good' ? lines * 100 - m.r - m.c * 0.1 : -L.fittingShapes(res.state.board).length * 10 - lines * 50 - B.filledCount(res.state.board) * 0.01;
    if (s > bestScore) { bestScore = s; best = { ...m, res }; }
  }
  return best;
}

async function boardMetrics(p) {
  return p.evaluate(() => {
    const a = document.querySelector('[data-i="0"]').getBoundingClientRect();
    const b = document.querySelector('[data-i="1"]').getBoundingClientRect();
    return { ox: a.left, oy: a.top, cell: a.width, pitch: b.left - a.left };
  });
}
/** 손가락 위치: 떠 있는 조각의 왼쪽 위가 (r,c)에 오도록(조각은 손가락 위로 lift만큼 떠 있음) */
async function fingerFor(p, piece, r, c) {
  const m = await boardMetrics(p);
  const gap = m.pitch - m.cell;
  const lift = Math.max(44, Math.round(m.cell * 1.1));
  const w = piece.cols * m.pitch - gap;
  const h = piece.rows * m.pitch - gap;
  return { x: m.ox + c * m.pitch + w / 2, y: m.oy + r * m.pitch + h + lift };
}
async function dragMouse(p, slot, piece, r, c, { hold = null } = {}) {
  const sb = await p.locator(`[data-slot="${slot}"]`).boundingBox();
  const t = await fingerFor(p, piece, r, c);
  await p.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await p.mouse.down();
  await p.mouse.move(t.x, t.y, { steps: 10 });
  await p.waitForTimeout(60);
  if (hold) await hold();
  await p.mouse.up();
}
async function dragTouch(p, slot, piece, r, c) {
  const cdp = await p.context().newCDPSession(p);
  const sb = await p.locator(`[data-slot="${slot}"]`).boundingBox();
  const t = await fingerFor(p, piece, r, c);
  const s = { x: sb.x + sb.width / 2, y: sb.y + sb.height / 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [s] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: s.x + ((t.x - s.x) * i) / 10, y: s.y + ((t.y - s.y) * i) / 10 }] });
    await p.waitForTimeout(16);
  }
  await p.waitForTimeout(60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** 한 수 두고 저장값 확인. 돌려줌: { expected, actual } */
async function playMove(p, mode, style, how = 'mouse') {
  const g = await curGame(p, mode);
  const mv = chooseMove(g, style);
  if (!mv) return null;
  if (how === 'touch') await dragTouch(p, mv.slot, mv.piece, mv.r, mv.c);
  else await dragMouse(p, mv.slot, mv.piece, mv.r, mv.c);
  await p.waitForTimeout(80);
  const after = await curGame(p, mode);
  return { mv, expected: mv.res.state, actual: after };
}

/** 끝날 때까지(또는 maxMoves) 둔다 */
async function playUntilOver(p, mode, goodMoves, maxMoves = 400) {
  let mismatches = 0;
  let clears = 0;
  let moves = 0;
  for (; moves < maxMoves; moves++) {
    const r = await playMove(p, mode, moves < goodMoves ? 'good' : 'bad');
    if (!r) break;
    if (!r.actual || r.actual.score !== r.expected.score || JSON.stringify(r.actual.board) !== JSON.stringify(r.expected.board)) mismatches++;
    if (r.mv.res.cleared.length) clears++;
    if (r.expected.over) break;
  }
  return { mismatches, clears, moves: moves + 1 };
}

const BASE = { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' };

// ===== 1) 첫 실행 → 안내 → 처음 화면 =====
curCfg = BASE.id;
let p = await newPage(BASE);
ok('첫 실행: 방법 안내가 먼저 뜸', await p.getByText('천 조각을 보자기에 놓아요').isVisible());
await check(p, '안내 1');
await shot(p, '00-howto');
await p.getByRole('button', { name: '다음' }).click();
await check(p, '안내 2');
await p.getByRole('button', { name: '다음' }).click();
await p.getByRole('button', { name: '시작하기' }).click();
ok('안내 끝 → 처음 화면', await p.getByText('오늘의 보자기 시작').isVisible());
await check(p, '처음 화면');
await shot(p, '01-home');

// ===== 2) 오늘의 보자기(점수판) =====
await p.getByRole('button', { name: '오늘의 보자기 시작' }).click();
await p.waitForSelector('[data-testid="board"]');
await check(p, '게임 화면(시작)');
await p.waitForTimeout(2400); // 안내 알림이 사라진 뒤 찍기
let g0 = await curGame(p, 'daily');
ok('오늘의 보자기: 점수판·오늘 날짜', g0 && !g0.practice && g0.dateKey === '2026-12-03');
// 끌기 중 고스트·줄 미리보기 화면: 판을 거의 채운 상태가 아니라 처음이라 고스트만
{
  const mv = chooseMove(g0, 'good');
  await dragMouse(p, mv.slot, mv.piece, mv.r, mv.c, {
    hold: async () => {
      const ghosts = await p.locator('.drop-ghost').count();
      ok('끌기 중: 떠 있는 조각 + 고스트 미리보기', (await p.locator('.float').count()) === 1 && ghosts === mv.piece.cells.length, `고스트 ${ghosts}칸`);
      const fl = await p.locator('.float').boundingBox();
      const sb = await fingerFor(p, mv.piece, mv.r, mv.c);
      ok('조각이 손가락 위로 떠 있음(가려지지 않음)', fl && fl.y + fl.height < sb.y - 30, `조각 아래 ${Math.round(fl.y + fl.height)} < 손가락 ${Math.round(sb.y)}`);
      await shot(p, '02-drag-ghost');
    },
  });
  await p.waitForTimeout(100);
  const g1 = await curGame(p, 'daily');
  ok('마우스 끌어 놓기 → 저장값 = 규칙 계산', g1.score === mv.res.state.score && JSON.stringify(g1.board) === JSON.stringify(mv.res.state.board), `점수 ${g1.score}`);
}
// 터치 끌기
{
  const r = await playMove(p, 'daily', 'good', 'touch');
  ok('터치로 끌어 놓기', r && r.actual.placed === r.expected.placed && r.actual.score === r.expected.score, `놓은 수 ${r?.actual.placed}`);
}
// 안 되는 자리: 겹치는 곳에 놓기 → 판 그대로 + 안내
{
  const g = await curGame(p, 'daily');
  const slot = g.tray.findIndex(Boolean);
  const piece = PC.pieceById(g.tray[slot].id);
  const filled = g.board.findIndex((v) => v);
  const r = Math.min(8 - piece.rows, Math.floor(filled / 8));
  const c = Math.min(8 - piece.cols, filled % 8);
  if (!B.canPlace(g.board, piece, r, c)) {
    await dragMouse(p, slot, piece, r, c, { hold: async () => ok('겹치는 자리: 빨간 고스트', (await p.locator('.drop-ghost.bad').count()) > 0) });
    await p.waitForTimeout(80);
    const g2 = await curGame(p, 'daily');
    ok('겹치는 자리에 놓기 → 안 놓임 + 안내', g2.placed === g.placed && (await p.getByText('여기엔 안 들어가요').count()) > 0);
  }
}
// 눌러서 고르고 칸 눌러 놓기(접근성)
{
  const g = await curGame(p, 'daily');
  const mv = chooseMove(g, 'good');
  await p.locator(`[data-slot="${mv.slot}"]`).click();
  ok('눌러서 고르기: 선택 표시', (await p.locator(`[data-slot="${mv.slot}"]`).getAttribute('aria-pressed')) === 'true');
  await shot(p, '03-tap-select');
  const [ar, ac] = mv.piece.cells[0];
  const m = await boardMetrics(p);
  await p.mouse.click(m.ox + (mv.c + ac) * m.pitch + m.cell / 2, m.oy + (mv.r + ar) * m.pitch + m.cell / 2);
  await p.waitForTimeout(80);
  const g2 = await curGame(p, 'daily');
  ok('칸 눌러 놓기 → 저장값 = 규칙 계산', g2.score === mv.res.state.score && g2.placed === g.placed + 1);
}
// 바느질이 나올 때까지 잘 두기 + 효과 화면
{
  let cleared = false;
  for (let i = 0; i < 40 && !cleared; i++) {
    const g = await curGame(p, 'daily');
    const mv = chooseMove(g, 'good');
    if (!mv) break;
    await dragMouse(p, mv.slot, mv.piece, mv.r, mv.c);
    if (mv.res.cleared.length) {
      await p.waitForTimeout(160);
      cleared = true;
      ok('바느질(줄 지우기) 효과 표시', (await p.locator('.stitch').count()) === mv.res.rows.length + mv.res.cols.length && (await p.locator('.unstitch').count()) === mv.res.cleared.length, `${mv.res.rows.length + mv.res.cols.length}줄`);
      await shot(p, '04-stitch');
      await p.waitForTimeout(1200);
      const g2 = await curGame(p, 'daily');
      ok('줄이 지워진 판 = 규칙 계산', JSON.stringify(g2.board) === JSON.stringify(mv.res.state.board) && g2.lines === mv.res.state.lines);
      ok('효과가 끝나면 사라짐', (await p.locator('.stitch').count()) === 0);
    }
  }
  ok('바느질이 한 번 이상 나옴', cleared);
}
await check(p, '게임 화면(진행)');
await shot(p, '05-play');

// 휴대폰 뒤로 = 일시정지, 한 번 더 = 처음 화면(판 저장)
await p.goBack();
await p.waitForTimeout(150);
ok('뒤로 가기 → 일시정지 창', await p.getByText('잠시 멈춤').isVisible());
await check(p, '일시정지');
await shot(p, '06-pause');
await p.getByRole('button', { name: '이어하기', exact: true }).click();
ok('이어하기 → 게임으로', !(await p.getByText('잠시 멈춤').isVisible()));
// 화면 숨김(앱 전환) = 일시정지
await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await p.waitForTimeout(100);
ok('화면 숨김 → 일시정지', await p.getByText('잠시 멈춤').isVisible());
await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await p.getByRole('button', { name: '이어하기', exact: true }).click();
// 새로고침 → 이어하기
const before = await curGame(p, 'daily');
await p.reload();
await p.waitForSelector('.app:not(.boot)');
ok('새로고침 → 처음 화면에 "이어서 하기"', await p.getByRole('button', { name: '이어서 하기' }).first().isVisible());
await p.getByRole('button', { name: '이어서 하기' }).first().click();
const afterReload = await curGame(p, 'daily');
ok('새로고침 뒤 같은 판·점수·조각', JSON.stringify(afterReload) === JSON.stringify(before), `점수 ${afterReload.score}`);
ok('이어진 판의 화면 점수', (await p.getByTestId('score').textContent()).replace(/,/g, '') === String(before.score));
await p.goBack();
await p.waitForTimeout(100);
await p.goBack();
await p.waitForTimeout(150);
ok('뒤로 두 번 → 처음 화면(앱 안)', await p.getByText('오늘의 보자기', { exact: true }).isVisible());
await p.getByRole('button', { name: '이어서 하기' }).first().click();

// 끝까지 → 결과
{
  const r = await playUntilOver(p, 'daily', 10);
  ok('점수판 끝까지: 놓을 때마다 저장값 = 규칙 계산', r.mismatches === 0, `${r.moves}수, 바느질 ${r.clears}번, 불일치 ${r.mismatches}`);
  await p.waitForTimeout(1100);
  ok('놓을 곳이 없으면 결과 창', await p.getByText('더 놓을 곳이 없어요').isVisible());
  const g = await curGame(p, 'daily');
  ok('결과 점수 = 판 점수', (await p.getByTestId('final-score').textContent()).replace(/[,점]/g, '') === String(g.score));
  ok('끝난 판에 정말 놓을 곳 없음(규칙)', !L.hasMove(g.board, g.tray));
  ok('광고 어댑터 꺼짐 → "광고 보고 이어하기" 숨김', (await p.getByTestId('ad-continue').count()) === 0);
  ok('결과: 연속 1일째', await p.getByText('1일째').isVisible());
  await check(p, '결과');
  await shot(p, '07-gameover');
  // 공유 카드
  await p.getByRole('button', { name: '결과 카드 공유' }).click();
  await p.waitForSelector('.share-img');
  const size = await p.evaluate(() => { const i = document.querySelector('.share-img'); return [i.naturalWidth, i.naturalHeight]; });
  ok('공유 카드 1080×1350', size[0] === 1080 && size[1] === 1350, size.join('×'));
  const data = await p.evaluate(() => document.querySelector('.share-img').src);
  writeFileSync(join(ROOT, 'screens', '08-share-card.png'), Buffer.from(data.split(',')[1], 'base64'));
  await shot(p, '08-share');
  await p.getByRole('button', { name: '닫기' }).click();
  await p.getByRole('button', { name: '처음 화면으로' }).click();
  const s = await readSave(p);
  ok('기록 1번 남음·연속 1', s.history.length === 1 && s.history[0].score === g.score && s.streak.count === 1);
}
// 하루 1번 잠금 → 연습판
ok('오늘 기록 뒤 처음 화면: "연습하기"', await p.getByRole('button', { name: '연습하기' }).isVisible());
await check(p, '처음 화면(오늘 완료)');
await shot(p, '09-home-done');
await p.getByRole('button', { name: '연습하기' }).click();
{
  const g = await curGame(p, 'daily');
  ok('연습판: practice + 같은 첫 조각', g.practice && JSON.stringify(g.tray) === JSON.stringify(g0.tray));
  ok('연습판 표시', await p.getByText('오늘의 보자기 · 연습').isVisible());
  await playUntilOver(p, 'daily', 0);
  await p.waitForTimeout(1100);
  await p.getByRole('button', { name: '처음 화면으로' }).click();
  const s = await readSave(p);
  ok('연습판은 기록·연속 그대로', s.history.length === 1 && s.streak.count === 1 && s.stats.gamesPlayed === 2);
}

// 무늬 모으기
await p.getByRole('button', { name: /무늬 모으기/ }).click();
await check(p, '무늬 모으기');
await shot(p, '10-collection');
await p.goBack();
await p.waitForTimeout(150);
ok('무늬 모으기에서 뒤로 → 처음 화면', await p.getByText('자유 모드', { exact: true }).isVisible());

// 자유 모드
await p.getByRole('button', { name: '자유 모드 시작' }).click();
for (let i = 0; i < 6; i++) await playMove(p, 'free', 'good');
await p.waitForTimeout(2400);
await check(p, '자유 모드');
await shot(p, '11-free');
await p.close();

// ===== 3) 광고 이어하기(가짜 어댑터 ?fakeAd=1) =====
p = await newPage(BASE, { seed: { v: 1, onboarded: true }, query: '?fakeAd=1' });
await p.getByRole('button', { name: '자유 모드 시작' }).click();
await playUntilOver(p, 'free', 0);
await p.waitForTimeout(1100);
ok('어댑터 켜짐 → "광고 보고 이어하기" 보임', await p.getByTestId('ad-continue').isVisible());
await shot(p, '12-ad-continue');
await p.getByTestId('ad-continue').click();
await p.waitForTimeout(700);
{
  const g = await curGame(p, 'free');
  ok('광고 보상 → 새 조각 3개, 모두 들어감, 한 판 1번', !g.over && g.continued && g.tray.every((t) => t && B.fitsAnywhere(g.board, PC.pieceById(t.id))));
  await playUntilOver(p, 'free', 0);
  await p.waitForTimeout(1100);
  ok('두 번째 끝에는 광고 버튼 없음', (await p.getByTestId('ad-continue').count()) === 0);
}
await p.close();

// ===== 4) 연속 일수·자정 =====
{
  // 어제까지 4일 연속 → 오늘 점수판 끝 → 5일째
  const seed = { v: 1, onboarded: true, streak: { count: 4, last: '2026-12-02', best: 4 }, history: [{ dateKey: '2026-12-02', score: 300, lines: 6 }], stats: { totalLines: 120, gamesPlayed: 9, bestFree: 800 } };
  p = await newPage(BASE, { seed });
  ok('처음 화면 연속 4일(어제까지)', (await p.locator('.streak').getAttribute('aria-label')) === '연속 4일');
  await p.getByRole('button', { name: '오늘의 보자기 시작' }).click();
  await playUntilOver(p, 'daily', 3);
  await p.waitForTimeout(1100);
  ok('오늘 끝내면 5일째', await p.getByText('5일째').isVisible());
  await p.getByRole('button', { name: '처음 화면으로' }).click();
  await p.close();
  // 이틀 비면 0
  p = await newPage(BASE, { seed: { ...seed, streak: { count: 4, last: '2026-11-30', best: 4 } } });
  ok('이틀 비면 연속 0', (await p.locator('.streak').getAttribute('aria-label')) === '연속 0일');
  await p.close();
  // 자정: 12/03 23:59 하던 점수판 → 12/04 0:00 넘어 열면 12/03로 마감
  p = await newPage(BASE, { seed: { v: 1, onboarded: true }, time: '2026-12-03T23:59:30+09:00' });
  await p.getByRole('button', { name: '오늘의 보자기 시작' }).click();
  await playMove(p, 'daily', 'good');
  const sc = (await curGame(p, 'daily')).score;
  await p.getByRole('button', { name: '일시정지' }).click();
  await p.getByRole('button', { name: '처음 화면으로(판 저장)' }).click();
  await p.clock.fastForward('01:00');
  await p.waitForTimeout(100);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForTimeout(100);
  ok('자정 넘김 → 처음 화면 날짜 12월 4일', await p.getByText('12월 4일 (금)').isVisible());
  await p.getByRole('button', { name: /오늘의 보자기 시작|이어서 하기/ }).click();
  await p.waitForTimeout(100);
  const s = await readSave(p);
  ok('어제 하던 점수판은 12/03 기록으로 마감, 오늘은 새 점수판', s.history[0]?.dateKey === '2026-12-03' && s.history[0].score === sc && s.games.daily.dateKey === '2026-12-04' && !s.games.daily.practice);
  await p.close();
}

// ===== 5) 화면 설정별 측정(다크·360·430) =====
const MID_SEED = async () => {
  // 규칙으로 12수 둔 판(바느질 포함)을 만들어 저장값으로 넣는다
  let g = L.newGame('free', 20261203, '2026-12-03');
  for (let i = 0; i < 12; i++) {
    const m = chooseMove(g, 'good');
    if (!m) break;
    g = m.res.state;
  }
  return { v: 1, onboarded: true, games: { daily: null, free: g }, stats: { totalLines: 140, gamesPlayed: 12, bestFree: 1520 }, streak: { count: 3, last: '2026-12-02', best: 5 }, history: [{ dateKey: '2026-12-02', score: 640, lines: 12 }, { dateKey: '2026-12-01', score: 520, lines: 9 }], palette: 'spring' };
};
const midSeed = await MID_SEED();
for (const cfg of [
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark', shots: true },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light', shots: true },
  { id: '430x932 어둡게', vp: { width: 430, height: 932 }, scheme: 'dark' },
  { id: '320x568', vp: { width: 320, height: 568 }, scheme: 'light' },
]) {
  curCfg = cfg.id;
  p = await newPage(cfg, { seed: midSeed });
  await check(p, '처음 화면');
  if (cfg.shots && cfg.scheme === 'dark') await shot(p, '13-dark-home');
  await p.getByRole('button', { name: /무늬 모으기/ }).click();
  await check(p, '무늬 모으기');
  await p.goBack();
  await p.waitForTimeout(120);
  await p.getByRole('button', { name: '이어서 하기' }).click();
  await p.waitForSelector('[data-testid="board"]');
  const fit = await p.evaluate(() => {
    const b = document.querySelector('.board').getBoundingClientRect();
    const t = document.querySelector('.tray').getBoundingClientRect();
    return { boardFits: b.left >= 0 && b.right <= innerWidth && b.top >= 0, trayFits: t.bottom <= innerHeight, noScroll: document.scrollingElement.scrollHeight <= innerHeight + 1, size: Math.round(b.width) };
  });
  ok(`[${cfg.id}] 판·조각 칸이 한 화면에(스크롤 없음)`, fit.boardFits && fit.trayFits && fit.noScroll, `판 ${fit.size}px`);
  await check(p, '게임');
  const r = await playMove(p, 'free', 'good');
  ok(`[${cfg.id}] 끌어 놓기`, r && r.actual.score === r.expected.score);
  await p.waitForTimeout(2400);
  if (cfg.shots) await shot(p, cfg.scheme === 'dark' ? '14-dark-play' : '15-360-play');
  await p.getByRole('button', { name: '일시정지' }).click();
  await check(p, '일시정지');
  await p.getByRole('button', { name: '그만하기' }).click();
  await p.waitForTimeout(150);
  ok(`[${cfg.id}] 그만하기 → 결과 창("한 판 끝!")`, await p.getByText('한 판 끝!').isVisible());
  await check(p, '결과');
  if (cfg.id === '360x640') await shot(p, '16-360-result');
  await p.close();
}

// ===== 6) 움직임 줄이기 =====
{
  const ctx = await browser.newContext({ viewport: BASE.vp, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(midSeed)]);
  const q = await ctx.newPage();
  q.on('pageerror', (e) => errors.push(`[reduce] ${e.message}`));
  await q.goto(URL);
  await q.getByRole('button', { name: '이어서 하기' }).click();
  const r = await playMove(q, 'free', 'good');
  ok('움직임 줄이기에서도 놓기 정상', r && r.actual.score === r.expected.score);
  await ctx.close();
}

await browser.close();
server.kill();
await vs.close();

const pass = results.filter((r) => r.pass).length;
console.log(`\n흐름 ${pass}/${results.length} 통과`);
console.log(`화면 측정 ${checks}화면, 문제 ${issues.length}건`);
for (const i of issues) console.log('  - ' + i);
console.log(`콘솔 오류 ${errors.length}개`);
for (const e of errors.slice(0, 10)) console.log('  - ' + e);
process.exit(pass === results.length && issues.length === 0 && errors.length === 0 ? 0 : 1);
