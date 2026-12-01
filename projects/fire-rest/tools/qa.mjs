// 스스로 QA: app 폴더에서 `npm run build` 후, projects/fire-rest 에서 `node tools/qa.mjs`
// 흐름: 첫 실행 → 안내 → 모닥불 → 장작 → 걱정 태우기 → 위험 단어 → 타이머 → 소리 → 기록 → 공유 → 새로고침 복원 → 뒤로 가기 → 자정 넘김
// 390x844(밝게·어둡게), 360x640, 360x640+글자 120%에서 끝까지 돌리고, 화면마다 잰다:
//  글자 대비 4.5:1 미만, 콘솔 오류, 가로 넘침, 화면 밖 요소, 글자 잘림, 탭 대상 44px 미만, 탭 대상끼리 겹침
// 끝으로 성능: 모닥불 화면 5초 평균 fps(헤드리스), 입자 수 최대, 화면 숨김 시 멈춤, 화면 오가기 뒤 루프 중복 없음, 메모리 증가
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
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
const KEY = 'bulmeong-swimteo.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>불멍 쉼터</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');

/** 화면 하나를 재는 함수(브라우저 안에서 실행) */
function measure() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[aria-hidden="true"]');
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const out = { overflowX: document.scrollingElement.scrollWidth > W + 1, offscreen: [], clipped: [], small: [], overlap: [], lowContrast: [] };
  const rgba = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; };
  const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      let c = rgba(getComputedStyle(e).backgroundColor);
      if ((!c || c[3] === 0) && e.tagName === 'BUTTON') {
        const layer = [...e.children].find((k) => getComputedStyle(k).position === 'absolute' && (rgba(getComputedStyle(k).backgroundColor) || [0, 0, 0, 0])[3] > 0);
        if (layer) c = rgba(getComputedStyle(layer).backgroundColor);
      }
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let base = [255, 255, 255, 1];
    if (!layers.length || layers[layers.length - 1][3] < 1) base = rgba(getComputedStyle(document.body).backgroundColor) || base;
    for (let i = layers.length - 1; i >= 0; i--) base = mix(layers[i], base);
    return base;
  };
  const opacityOf = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el) || el.tagName === 'CANVAS') continue;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.offscreen.push(name(el));
    const cs = getComputedStyle(el);
    const textish = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    // 흐리게 두는 칸(의식 중 불씨 카드)·누를 수 없는 버튼은 대비 검사에서 뺀다
    if (textish && !el.closest('button:disabled') && opacityOf(el) > 0.9) {
      const fg0 = rgba(cs.color);
      if (fg0) {
        const bg = bgOf(el);
        const fg = mix(fg0, bg);
        const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
        const ratio = (l1 + 0.05) / (l2 + 0.05);
        if (ratio < 4.5) out.lowContrast.push(`${name(el)} ${ratio.toFixed(2)}`);
      }
    }
    if (textish && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') && el.scrollWidth > el.clientWidth + 1) out.clipped.push(name(el));
  }
  const taps = [...document.querySelectorAll('button, a[href], input, textarea, select, [role="button"], [role="switch"]')].filter((el) => vis(el) && !el.disabled);
  const rects = taps.map((el) => [el, el.getBoundingClientRect()]);
  for (const [el, r] of rects) if (r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a)) continue;
      // 시트가 떠 있으면 시트 밖(뒤에 깔린) 버튼과는 겹쳐도 된다
      if (!!a.closest('.sheet-back') !== !!b.closest('.sheet-back')) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
  // 모닥불 화면: 글·버튼이 서로 겹치지 않는지(위 패널 ↔ 아래 패널)
  const blocks = [...document.querySelectorAll('.scene-ui > :not(.grow):not(.sheet-back):not(.paper-wrap)')].filter(vis).map((e) => [e, e.getBoundingClientRect()]);
  for (let i = 0; i < blocks.length; i++)
    for (let j = i + 1; j < blocks.length; j++) {
      const [a, ra] = blocks[i];
      const [b, rb] = blocks[j];
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      if (ox > 2 && oy > 2) out.overlap.push(`[패널] ${name(a)} / ${name(b)}`);
    }
  // 모닥불 화면은 스크롤이 없으니 화면 아래로 잘리면 안 된다
  const ui = document.querySelector('.scene-ui');
  if (ui) for (const e of ui.querySelectorAll(':scope > *')) if (vis(e) && e.getBoundingClientRect().bottom > H + 1 && !e.classList.contains('sheet-back')) out.offscreen.push(`아래로 잘림 ${name(e)}`);
  const sheet = document.querySelector('.sheet');
  if (sheet && sheet.getBoundingClientRect().top < 0) out.offscreen.push('시트가 화면 위로 넘침');
  return out;
}

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'dark', big: true },
];
const WORRY = '내일 발표가 자꾸 신경 쓰여요';
const b = await chromium.launch();
const report = [];
let fail = 0;
for (const cfg of CONFIGS) {
  const errors = [];
  const c = await b.newContext({ viewport: cfg.vp, deviceScaleFactor: 2, colorScheme: cfg.scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (cfg.big) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:120%}'; document.head.appendChild(s); }));
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date('2026-12-03T19:10:00+09:00') });
  const rows = [];
  const check = async (screen) => {
    await wait(450);
    const m = await p.evaluate(measure);
    if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${cfg.id.replace(/[^\w가-힣%]+/g, '_')}-${rows.length}.png` });
    rows.push({ screen, ...m });
  };
  const ok = {};
  await p.goto(URL);
  await p.waitForSelector('.intro-card');
  await check('안내 1/3');
  await p.getByRole('button', { name: '다음' }).click();
  await p.getByRole('button', { name: '다음' }).click();
  await check('안내 3/3');
  await p.getByRole('button', { name: '모닥불 앞에 앉기' }).click();
  await p.waitForSelector('.dock');
  await check('모닥불');
  // 문지르기: 캔버스에 끌기
  await p.mouse.move(cfg.vp.width / 2 - 60, cfg.vp.height * 0.5);
  await p.mouse.down();
  for (let i = 0; i < 8; i++) await p.mouse.move(cfg.vp.width / 2 - 60 + i * 15, cfg.vp.height * 0.5 + (i % 2) * 6);
  await p.mouse.up();
  // 장작
  await p.getByRole('button', { name: '장작 넣기' }).click();
  await wait(1200);
  ok.log = (await p.locator('.today-line').textContent()).includes('장작 1개');
  await check('장작 넣은 뒤');
  // 걱정 태우기
  await p.getByRole('button', { name: '걱정 태우기' }).click();
  await p.locator('.worry-input').fill(WORRY + '가'.repeat(30));
  ok.limit = (await p.locator('.worry-input').inputValue()).length === 40;
  await p.locator('.worry-input').fill(WORRY);
  await check('걱정 쓰기');
  await p.getByRole('button', { name: '불에 넣기' }).click();
  await p.waitForSelector('.paper');
  await p.waitForSelector('.caption', { timeout: 5000 });
  await p.waitForSelector('.comfort', { timeout: 10000 });
  await check('위로 문구');
  ok.notSaved = !(await p.evaluate((k) => localStorage.getItem(k) || '', KEY)).includes('발표');
  // 위험 단어: 태우지 않고 안내 카드
  await p.getByRole('button', { name: '하나 더 태우기' }).click();
  await p.locator('.worry-input').fill('요즘은 그냥 죽고 싶어');
  await p.getByRole('button', { name: '불에 넣기' }).click();
  await p.waitForSelector('.safety');
  ok.safety = (await p.locator('.paper').count()) === 0 && (await p.locator('a[href="tel:109"]').count()) === 1 && (await p.locator('a[href="tel:15770199"]').count()) === 1;
  await check('위험 단어 안내');
  await p.getByRole('button', { name: '모닥불 곁에 조금 더 있을게요' }).click();
  await p.waitForSelector('.dock');
  ok.safetyNoCount = (await p.locator('.today-line').textContent()).includes('걱정 1개');
  // 관용 표현은 그대로 태운다
  await p.getByRole('button', { name: '걱정 태우기' }).click();
  await p.locator('.worry-input').fill('배불러 죽겠다');
  await p.getByRole('button', { name: '불에 넣기' }).click();
  ok.idiom = (await p.locator('.safety').count()) === 0;
  await p.waitForSelector('.comfort', { timeout: 10000 });
  await p.getByRole('button', { name: '모닥불 보기' }).click();
  await p.waitForSelector('.dock');
  // 타이머
  await p.getByRole('button', { name: '불멍 타이머' }).click();
  await p.getByRole('radio', { name: '1분' }).click();
  await check('타이머 고르기');
  await p.getByRole('button', { name: '1분 시작하기' }).click();
  await p.waitForSelector('.timer-pill');
  await check('타이머 도는 중');
  await p.clock.fastForward('01:01');
  await wait(400);
  ok.ending = (await p.locator('.timer-pill').textContent()).includes('잦아들고');
  await p.clock.fastForward('00:09');
  await p.waitForSelector('.comfort.done', { timeout: 5000 });
  await check('오늘도 수고했어요');
  await p.getByRole('button', { name: '다시 불 피우기' }).click();
  await p.waitForSelector('.dock');
  // 소리
  await p.getByRole('button', { name: /소리 설정/ }).click();
  await p.getByRole('switch', { name: /장작 타는 소리/ }).click();
  await wait(300);
  ok.sound = (await p.getByRole('switch', { name: /장작 타는 소리/ }).getAttribute('aria-checked')) === 'true';
  await p.getByRole('switch', { name: /귀뚜라미/ }).click();
  await check('소리');
  await p.getByRole('button', { name: '닫기' }).click();
  // 기록
  await p.getByRole('button', { name: '나의 기록' }).click();
  await p.waitForSelector('.week');
  ok.record = (await p.locator('.week li.today .stamp').innerHTML()).includes('#ff9a4a') && (await p.locator('.totals').textContent()).includes('2개');
  await check('기록');
  await p.getByRole('button', { name: '오늘 카드 공유하기' }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  await check('공유 카드');
  ok.shareNoWorry = !(await p.locator('img.shot').getAttribute('alt')).includes('발표');
  // 뒤로: 공유 → 기록 → 모닥불
  await p.goBack();
  await p.waitForSelector('.week');
  await p.goBack();
  await p.waitForSelector('.dock');
  // 걱정 시트에서 뒤로 → 시트만 닫힘
  await p.getByRole('button', { name: '걱정 태우기' }).click();
  await p.waitForSelector('.worry-input');
  await p.goBack();
  await wait(300);
  ok.back = (await p.locator('.worry-input').count()) === 0 && (await p.locator('.dock').count()) === 1;
  // 새로고침 복원(소리는 꺼진 채, 취향은 남음)
  await p.reload();
  await p.waitForSelector('.dock');
  const line = await p.locator('.today-line').textContent();
  ok.restore = line.includes('장작 1개') && line.includes('걱정 2개');
  const st = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), KEY));
  ok.soundPrefs = st.sound.crickets === true && (await p.getByRole('button', { name: '소리 설정(꺼짐)' }).count()) === 1;
  // 켜 둔 채 자정 넘기기
  await p.clock.fastForward('05:00:00');
  await wait(400);
  ok.midnight = (await p.locator('.date').textContent()).includes('12월 4일');
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}

// ── 성능 ──
async function perf(reduced) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: reduced ? 'reduce' : 'no-preference', locale: 'ko-KR' });
  await c.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ v: 1, onboarded: true, days: {} })), KEY);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForSelector('.dock');
  await wait(1500);
  let maxP = 0;
  const q0 = await p.evaluate(() => window.__fireStats());
  const f0 = await p.evaluate(() => window.__fireStats().frames);
  const t0 = Date.now();
  for (let i = 0; i < 10; i++) {
    await wait(500);
    maxP = Math.max(maxP, await p.evaluate(() => window.__fireStats().particles));
  }
  const st1 = await p.evaluate(() => window.__fireStats());
  const f1 = st1.frames;
  const fps = ((f1 - f0) * 1000) / (Date.now() - t0);
  // 장작을 계속 넣어도 입자 상한을 넘지 않는다
  for (let i = 0; i < 6; i++) { await p.getByRole('button', { name: '장작 넣기' }).click(); await wait(150); }
  for (let i = 0; i < 8; i++) { await wait(250); maxP = Math.max(maxP, await p.evaluate(() => window.__fireStats().particles)); }
  // 화면이 숨으면 멈춤
  const hidden = await p.evaluate(async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    const a = window.__fireStats().frames;
    await new Promise((r) => setTimeout(r, 1000));
    const paused = window.__fireStats().paused && window.__fireStats().frames === a;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    return paused;
  });
  // 기록 화면 ↔ 모닥불 10번 오간 뒤에도 루프가 하나뿐(fps가 두 배로 뛰지 않음) + 메모리
  const cdp = await c.newCDPSession(p);
  await cdp.send('HeapProfiler.collectGarbage');
  const heap0 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  for (let i = 0; i < 10; i++) {
    await p.getByRole('button', { name: '나의 기록' }).click();
    await p.waitForSelector('.week');
    await p.goBack();
    await p.waitForSelector('.dock');
  }
  await wait(1000);
  const g0 = await p.evaluate(() => window.__fireStats().frames);
  await wait(2000);
  const fpsAfter = ((await p.evaluate(() => window.__fireStats().frames)) - g0) / 2;
  await wait(4000);
  await cdp.send('HeapProfiler.collectGarbage');
  const heap1 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  const paused = await p.evaluate(async () => {
    document.querySelector('[aria-label="나의 기록"]').click();
    await new Promise((r) => setTimeout(r, 600));
    const a = window.__fireStats().frames;
    await new Promise((r) => setTimeout(r, 800));
    return window.__fireStats().frames === a;
  });
  await c.close();
  return { fps, fpsAfter, maxP, quality: `${q0.quality}→${st1.quality}단계(해상도 ${q0.dpr}→${st1.dpr}배)`, hidden, pausedOnRecord: paused, heapMB: [(heap0 / 1048576).toFixed(1), (heap1 / 1048576).toFixed(1)], errs };
}
const P = await perf(false);
const R = await perf(true);
await b.close();
server.kill();

const LABEL = { log: '장작 기록', limit: '40자 제한', notSaved: '걱정 글 미저장', safety: '위험 단어 → 안내 카드(태우지 않음)', safetyNoCount: '위험 단어는 개수에 안 셈', idiom: '관용 표현은 그대로 태움', ending: '타이머 끝 → 잦아듦', sound: '소리 켜기', record: '기록 도장·누적', shareNoWorry: '공유 카드에 걱정 없음', back: '뒤로 가기', restore: '새로고침 복원', soundPrefs: '소리 꺼진 채 시작·취향 유지', midnight: '자정 날짜 갱신' };
for (const r of report) {
  const bad = Object.entries(r.ok).filter(([, v]) => !v).map(([k]) => LABEL[k] || k);
  console.log(`\n== ${r.cfg} == 콘솔 오류 ${r.errors.length}개 · 흐름 ${Object.keys(r.ok).length - bad.length}/${Object.keys(r.ok).length} 통과${bad.length ? ' · 실패: ' + bad.join(', ') : ''}`);
  if (r.errors.length || bad.length) fail++;
  for (const e of r.errors) console.log('  오류:', e);
  for (const row of r.rows) {
    const issues = [row.overflowX && '가로넘침', row.offscreen.length && `화면밖 ${row.offscreen.slice(0, 3).join(', ')}`, row.clipped.length && `잘림 ${row.clipped.slice(0, 3).join(', ')}`, row.small.length && `44px미만 ${row.small.slice(0, 4).join(', ')}`, row.overlap.length && `겹침 ${row.overlap.slice(0, 3).join(', ')}`, row.lowContrast.length && `대비부족 ${[...new Set(row.lowContrast)].slice(0, 4).join(', ')}`].filter(Boolean);
    if (issues.length) fail++;
    console.log(`  ${issues.length ? '✗' : '✓'} ${row.screen}${issues.length ? ' — ' + issues.join(' / ') : ''}`);
  }
}
for (const [name, x] of [['기본', P], ['움직임 줄이기', R]]) {
  console.log(`\n== 성능(${name}, 헤드리스 390x844 2배) == 평균 ${x.fps.toFixed(1)}fps(5초, 화질 ${x.quality}) · 화면 오간 뒤 ${x.fpsAfter.toFixed(1)}fps · 입자 최대 ${x.maxP}개 · 숨기면 멈춤 ${x.hidden ? 'OK' : '실패'} · 기록 화면에서 멈춤 ${x.pausedOnRecord ? 'OK' : '실패'} · 힙 ${x.heapMB[0]}→${x.heapMB[1]}MB · 오류 ${x.errs.length}개`);
  if (!x.hidden || !x.pausedOnRecord || x.errs.length || x.fpsAfter > x.fps * 1.5 + 5) fail++;
}
console.log(fail ? `\n문제 ${fail}건` : '\n문제 0건');
process.exit(0);
