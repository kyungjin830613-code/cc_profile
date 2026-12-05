// 스스로 QA: app 폴더에서 `npm run build` 후, projects/sunrise-alarm 에서 `node tools/qa.mjs`
// 흐름: 첫 실행 → 안내 → 동네 고르기(찾기) → 해맞이 모드 → 명소(지역 고르기) → 명소 상세 → 이곳으로 정하기 → 가장 먼저 순서
//   → 카운트다운(초가 흐름) → 소원 쓰기(기억하기) → 해 떠오르는 순간(소원 뜸) → 공유 카드 → 뒤로 3번 → 매일 모드 → 도장
//   → 7일 표 → 기록 → 새로고침 복원 → 1월 1일 0시 넘김(새해가 밝았어요) → 해 뜬 뒤(첫 해 봤어요) → 1월 2일(매일 모드만)
// 화면 설정 6가지: 390x844 밝게·어둡게, 360x640, 430x932, 360x640+글자 120%, 320x568+기기 시간대 LA(KST 고정 확인).
// 화면 읽기 전용 제목(.sr-only)은 일부러 1px로 숨긴 것이라 잘림 검사에서 뺀다.
// 화면마다 잰다: 콘솔 오류, 가로 넘침, 화면 밖 요소, 글자 잘림, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만.
// 끝으로: 움직임 줄이기(연출 없이 바로 끝·루프 없음), 성능(fps·숨기면 멈춤·화면 오간 뒤 루프 1개·메모리).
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
const KEY = 'haemaji-alimi.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>해맞이 알리미</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');

/** 화면 하나를 재는 함수(브라우저 안에서 실행) */
function measure() {
  const W = window.innerWidth;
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
      // TDS 버튼은 바탕색을 안쪽 절대 위치 칸에 칠한다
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
    if (textish && !el.classList.contains('sr-only') && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') && el.scrollWidth > el.clientWidth + 1) out.clipped.push(name(el));
  }
  const taps = [...document.querySelectorAll('button, a[href], input, textarea, select, [role="button"], [role="switch"], [role="tab"]')].filter((el) => vis(el) && !el.disabled);
  const rects = taps.map((el) => [el, el.getBoundingClientRect()]);
  for (const [el, r] of rects) if (r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a)) continue;
      // 아래 고정 버튼(cta)과 그 뒤로 지나가는 목록은 겹쳐 보일 수 있다(스크롤해서 누름)
      if (!!a.closest('.cta.fixed') !== !!b.closest('.cta.fixed')) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
  // 고정 버튼이 맨 아래 내용(하단 고지)을 가리지 않는지: 끝까지 내리면 고지가 버튼 위에 있어야 한다
  const cta = document.querySelector('.cta.fixed');
  const foot = [...document.querySelectorAll('.foot')].pop();
  if (cta && foot) {
    window.scrollTo(0, document.scrollingElement.scrollHeight);
    const fr = foot.getBoundingClientRect();
    const cr = cta.getBoundingClientRect();
    if (fr.bottom > cr.top + 8) out.overlap.push('[고정 버튼이 하단 고지를 가림]');
    window.scrollTo(0, 0);
  }
  // 해 떠오르는 화면: 글·버튼이 서로 겹치지 않는지
  const rise = document.querySelector('.rise-page');
  if (rise) {
    const blocks = [...rise.querySelectorAll('.rise-top, .wish-float, .rise-actions.show')].filter(vis).map((e) => [e, e.getBoundingClientRect()]);
    for (let i = 0; i < blocks.length; i++)
      for (let j = i + 1; j < blocks.length; j++) {
        const [a, ra] = blocks[i];
        const [b, rb] = blocks[j];
        // 위·아래 띠는 그라데이션 여백이 있어 실제 글 영역만 본다
        const ta = a.classList.contains('rise-top') ? a.querySelector('.rise-when').getBoundingClientRect() : a.classList.contains('rise-actions') ? a.querySelector('.rise-msg').getBoundingClientRect() : ra;
        const tb = b.classList.contains('rise-top') ? b.querySelector('.rise-when').getBoundingClientRect() : b.classList.contains('rise-actions') ? b.querySelector('.rise-msg').getBoundingClientRect() : rb;
        const oy = Math.min(ta.bottom, tb.bottom) - Math.max(ta.top, tb.top);
        const ox = Math.min(ta.right, tb.right) - Math.max(ta.left, tb.left);
        if (ox > 2 && oy > 2) out.overlap.push(`[연출] ${name(a)} / ${name(b)}`);
      }
  }
  return out;
}

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '430x932', vp: { width: 430, height: 932 }, scheme: 'dark' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'dark', big: true },
  // 가장 좁은 화면 + 기기 시간대가 한국이 아닐 때(해외 체류·시간대 설정이 다른 폰): 화면 시각·날짜는 그대로 KST여야 한다
  { id: '320x568 LA시간대', vp: { width: 320, height: 568 }, scheme: 'light', tz: 'America/Los_Angeles' },
];
const WISH = '우리 가족 모두 건강하게';
const b = await chromium.launch();
const report = [];
let fail = 0;
for (const cfg of CONFIGS) {
  const errors = [];
  const c = await b.newContext({ viewport: cfg.vp, deviceScaleFactor: 2, colorScheme: cfg.scheme, locale: 'ko-KR', timezoneId: cfg.tz ?? 'Asia/Seoul' });
  if (cfg.big) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:120%}'; document.head.appendChild(s); }));
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date('2026-12-03T20:10:00+09:00') });
  const rows = [];
  const check = async (screen) => {
    await wait(350);
    const m = await p.evaluate(measure);
    if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${cfg.id.replace(/[^\w가-힣%]+/g, '_')}-${rows.length}.png` });
    rows.push({ screen, ...m });
  };
  const ok = {};
  // 시계를 그 시각으로 옮기고, 앱에 돌아온 것처럼 알린다(앱은 돌아오면 바로 시각을 갱신)
  const jump = async (iso) => {
    await p.clock.setSystemTime(new Date(iso));
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await p.clock.runFor(1100);
  };
  await p.goto(URL);
  await p.waitForSelector('.intro-card');
  await check('안내 1/3');
  await p.getByRole('button', { name: '다음' }).click();
  await check('안내 2/3');
  // 안내 2장에서 휴대폰 '뒤로' → 1장(앱이 닫히지 않음)
  await p.goBack();
  await p.waitForSelector('.intro-card');
  ok.introBack = (await p.getByRole('button', { name: '다음' }).count()) === 1;
  await p.getByRole('button', { name: '다음' }).click();
  await p.getByRole('button', { name: '내 동네 고르기' }).click();
  await p.waitForSelector('.search-input');
  await check('동네 고르기');
  await p.locator('.search-input').fill('없는동네');
  await p.waitForSelector('.empty');
  await check('동네 찾기 결과 없음');
  await p.locator('.search-input').fill('마포');
  await p.getByRole('button', { name: /서울 마포구/ }).click();
  await p.waitForSelector('.countdown-card');
  ok.onboard = (await p.getByRole('tab', { name: /새해 해맞이/ }).getAttribute('aria-selected')) === 'true';
  // 시간대와 상관없이 오늘 날짜(KST 12월 3일 목요일)·내 동네 첫 해(마포 07:47)
  ok.kst = (await p.locator('.today-label').textContent()) === '12월 3일 목요일' && (await p.locator('.hero-time').textContent()) === '07:47';
  // 안내를 마치면 홈이 기록의 맨 앞 칸(홈에서 '뒤로' = 앱 닫기, 안내가 다시 나오지 않음)
  await wait(300);
  ok.navRootOnboard = await p.evaluate(() => history.state?.screen === 'home' && history.state?.depth === 0);
  await check('해맞이 모드(내 동네)');
  // 명소
  await p.getByRole('button', { name: '명소 고르기' }).click();
  await p.waitForSelector('.card-list');
  await check('명소 목록');
  await p.getByRole('radio', { name: '강원' }).click();
  ok.area = (await p.locator('.card-list li').count()) === 10;
  await p.getByRole('button', { name: /^정동진/ }).click();
  await p.waitForSelector('.spot-card');
  await check('명소 상세');
  await p.getByRole('button', { name: '여기서 해맞이할래요' }).click();
  await p.waitForSelector('.countdown-card');
  await wait(300);
  // 명소를 고르고 홈에 오면 명소 목록·상세가 홈 뒤에 쌓이지 않는다
  ok.navRootSpot = await p.evaluate(() => history.state?.screen === 'home' && history.state?.depth === 0);
  ok.spot = (await p.locator('.hero-where').textContent()) === '정동진' && (await p.locator('.hero-time').textContent()) === '07:39';
  // 가장 먼저
  await p.getByRole('button', { name: /곳 모두/ }).click();
  await p.waitForSelector('.order-list');
  ok.order = (await p.locator('.order-list li').first().textContent()).includes('우리나라에서 가장 먼저') && (await p.locator('.order-list li', { hasText: '간절곶' }).textContent()).includes('육지에서 가장 먼저');
  await check('가장 먼저 해 뜨는 곳');
  await p.goBack();
  await p.waitForSelector('.countdown-card');
  // 카운트다운이 흐른다
  const s0 = await p.locator('.cd').getAttribute('aria-label');
  await p.clock.runFor(3000);
  await wait(200);
  const s1 = await p.locator('.cd').getAttribute('aria-label');
  ok.countdown = s0 !== s1 && s0.startsWith('28일');
  // 소원
  await p.getByRole('button', { name: '소원 한 줄 띄우기' }).click();
  await p.locator('.wish-input').fill(WISH + '그리고 '.repeat(10));
  ok.wishLimit = [...(await p.locator('.wish-input').inputValue())].length === 30;
  await p.locator('.wish-input').fill(WISH);
  await p.getByRole('switch', { name: '이 기기에 소원 기억하기' }).click();
  await check('소원 쓰기');
  await p.getByRole('button', { name: '해에 소원 띄우기' }).click();
  await p.waitForSelector('.rise-page');
  await p.clock.runFor(2500);
  await check('해 떠오르는 중');
  await p.clock.runFor(6000);
  await p.waitForSelector('.rise-actions.show', { timeout: 5000 });
  ok.wishFloat = (await p.locator('.wish-float').textContent()) === WISH;
  await check('해 떠오른 뒤(소원)');
  await p.getByRole('button', { name: '카드로 남기기' }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  ok.shareSwitch = (await p.getByRole('switch', { name: '카드에 소원 넣기' }).count()) === 1;
  await check('공유 카드');
  // 뒤로: 공유 → 떠오름 → 소원 → 홈
  await p.goBack();
  await p.waitForSelector('.rise-page');
  await p.goBack();
  await p.waitForSelector('.wish-input');
  await p.goBack();
  await p.waitForSelector('.countdown-card');
  ok.back = true;
  // 매일 모드
  await p.getByRole('tab', { name: '오늘의 해' }).click();
  await p.waitForSelector('.hero.daily');
  ok.daily = (await p.locator('.len-diff').textContent()).startsWith('어제') && (await p.locator('.times li').count()) === 6;
  await check('매일 모드');
  await p.getByRole('button', { name: '오늘 해 뜨는 걸 봤어요' }).click();
  ok.stamp = (await p.locator('.check-btn').getAttribute('aria-pressed')) === 'true';
  await p.getByRole('button', { name: '7일 표 보기' }).click();
  await p.waitForSelector('.week-table');
  ok.week = (await p.locator('.week-table tbody tr').count()) === 7;
  await check('7일 표');
  await p.goBack();
  await p.getByRole('button', { name: '기록 보기' }).click();
  await p.waitForSelector('.cal');
  ok.record = (await p.locator('.cal-d.on').count()) === 1;
  await check('기록');
  await p.goBack();
  await p.waitForSelector('.hero');
  // 동네 바꾸기 화면에서 뒤로
  await p.getByRole('button', { name: /내 동네 서울 마포구/ }).click();
  await p.waitForSelector('.search-input');
  await p.goBack();
  await p.waitForSelector('.hero');
  ok.backPick = (await p.locator('.search-input').count()) === 0;
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.countdown-card');
  ok.restore = (await p.locator('.hero-where').textContent()) === '정동진' && (await p.locator('.wish-text').textContent()).includes(WISH);
  await p.getByRole('tab', { name: '오늘의 해' }).click();
  ok.restoreStamp = (await p.locator('.check-btn').getAttribute('aria-pressed')) === 'true';
  await p.getByRole('tab', { name: /새해 해맞이/ }).click();
  // 1월 1일 0시 넘김(켜 둔 채)
  await jump('2027-01-01T00:00:05+09:00');
  await wait(1300);
  ok.newYearNight = (await p.locator('.countdown-card h2').textContent()).includes('새해가 밝았어요');
  await check('1월 1일 0시 뒤');
  await jump('2027-01-01T07:45:00+09:00');
  await wait(1300);
  await p.getByRole('button', { name: '첫 해 봤어요' }).click();
  ok.risen = (await p.locator('.countdown-card .check-btn').getAttribute('aria-pressed')) === 'true';
  await check('첫 해가 떴어요');
  await jump('2027-01-02T09:00:00+09:00');
  await wait(400);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await wait(400);
  ok.offSeason = (await p.locator('.tabs').count()) === 0 && (await p.locator('.soon-card').count()) === 1;
  await check('1월 2일(매일 모드만)');
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}

// ── 움직임 줄이기 ──
async function reducedCheck() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ v: 1, onboarded: true, placeId: 'seoul-mapo', spotId: 'ganjeolgot' })), KEY);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForSelector('.hero');
  await wait(800);
  const f0 = await p.evaluate(() => window.__skyStats.frames);
  await wait(1500);
  const still = (await p.evaluate(() => window.__skyStats.frames)) === f0 && (await p.evaluate(() => window.__skyStats.loops)) === 0;
  let instant = true;
  if (await p.getByRole('button', { name: '소원 한 줄 띄우기' }).count()) {
    await p.getByRole('button', { name: '소원 한 줄 띄우기' }).click();
    await p.locator('.wish-input').fill('건강');
    await p.getByRole('button', { name: '해에 소원 띄우기' }).click();
    await p.waitForSelector('.rise-page');
    await wait(400);
    instant = (await p.locator('.rise-actions.show').count()) === 1 && (await p.locator('.wish-float').count()) === 1;
  }
  await c.close();
  return { still, instant, errs };
}

// ── 성능(시계 그대로) ──
async function perf() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ v: 1, onboarded: true, placeId: 'seoul-mapo', spotId: 'ganjeolgot' })), KEY);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForSelector('.hero');
  if (await p.getByRole('tab', { name: '오늘의 해' }).count()) await p.getByRole('tab', { name: '오늘의 해' }).click();
  await wait(1200);
  const fpsOf = async (ms) => { const a = await p.evaluate(() => window.__skyStats.frames); await wait(ms); return (((await p.evaluate(() => window.__skyStats.frames)) - a) * 1000) / ms; };
  const live = await fpsOf(5000);
  // 화면 숨김 → 멈춤
  const hidden = await p.evaluate(async () => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    const a = window.__skyStats.frames;
    await new Promise((r) => setTimeout(r, 1000));
    const paused = window.__skyStats.paused && window.__skyStats.frames === a && window.__skyStats.loops === 0;
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    return paused;
  });
  // 떠오르는 연출 fps(매 프레임)
  let rise = 0;
  if (await p.getByRole('tab', { name: /새해 해맞이/ }).count()) {
    await p.getByRole('tab', { name: /새해 해맞이/ }).click();
    await p.getByRole('button', { name: /소원/ }).first().click();
    await p.getByRole('button', { name: /해돋이 보기|소원 띄우기/ }).click();
    await p.waitForSelector('.rise-page');
    await wait(300);
    rise = await fpsOf(3000);
    await p.goBack();
    await p.goBack();
    await p.waitForSelector('.hero');
  }
  // 화면 10번 오간 뒤 루프는 1개, 메모리
  const cdp = await c.newCDPSession(p);
  await cdp.send('HeapProfiler.collectGarbage');
  const heap0 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  for (let i = 0; i < 10; i++) {
    await p.getByRole('button', { name: /곳 모두|7일 표 보기/ }).first().click();
    await wait(150);
    await p.goBack();
    await p.waitForSelector('.hero');
  }
  await wait(800);
  const loops = await p.evaluate(() => window.__skyStats.loops);
  const after = await fpsOf(2000);
  await cdp.send('HeapProfiler.collectGarbage');
  const heap1 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  // 다른 화면에서는 그리지 않음
  await p.getByRole('button', { name: /곳 모두|7일 표 보기/ }).first().click();
  await wait(500);
  const offScreen = (await p.evaluate(() => window.__skyStats.loops)) === 0;
  await c.close();
  return { live, rise, after, hidden, loops, offScreen, heapMB: [(heap0 / 1048576).toFixed(1), (heap1 / 1048576).toFixed(1)], errs };
}
const R = await reducedCheck();
const P = await perf();
await b.close();
server.kill();

const LABEL = { onboard: '첫 실행 → 해맞이 모드', area: '지역 고르기(강원 10곳)', spot: '명소 정하기(정동진 07:39)', order: '가장 먼저(독도 → 간절곶)', countdown: '카운트다운 흐름', wishLimit: '소원 30자 제한', wishFloat: '해 위에 소원', shareSwitch: '카드 소원 스위치', back: '뒤로 가기(공유→연출→소원→홈)', daily: '매일 모드', stamp: '일출 도장', week: '7일 표', record: '기록 달력', backPick: '동네 바꾸기에서 뒤로', restore: '새로고침 복원(명소·소원)', restoreStamp: '새로고침 복원(도장)', newYearNight: '1월 1일 0시 넘김', risen: '첫 해 봤어요', offSeason: '1월 2일 매일 모드만', kst: '기기 시간대 달라도 KST(12월 3일·07:47)', navRootOnboard: '안내 마친 뒤 홈이 맨 앞 칸', navRootSpot: '명소 고른 뒤 홈이 맨 앞 칸', introBack: '안내 2장에서 뒤로 → 1장' };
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
console.log(`\n== 움직임 줄이기 == 하늘 카드 멈춤 ${R.still ? 'OK' : '실패'} · 떠오름 연출 생략(바로 끝·소원 표시) ${R.instant ? 'OK' : '실패'} · 오류 ${R.errs.length}개`);
if (!R.still || !R.instant || R.errs.length) fail++;
console.log(`== 성능(헤드리스 390x844 2배) == 하늘 카드 ${P.live.toFixed(1)}fps(30fps 상한) · 떠오르는 연출 ${P.rise.toFixed(1)}fps · 화면 10번 오간 뒤 ${P.after.toFixed(1)}fps·루프 ${P.loops}개 · 숨기면 멈춤 ${P.hidden ? 'OK' : '실패'} · 다른 화면에선 멈춤 ${P.offScreen ? 'OK' : '실패'} · 힙 ${P.heapMB[0]}→${P.heapMB[1]}MB · 오류 ${P.errs.length}개`);
if (!P.hidden || !P.offScreen || P.loops !== 1 || P.errs.length || P.after > P.live * 1.5 + 3) fail++;
console.log(fail ? `\n문제 ${fail}건` : '\n문제 0건');
process.exit(0);
