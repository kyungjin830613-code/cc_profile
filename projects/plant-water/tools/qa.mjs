// 스스로 QA: app 폴더에서 `npm run build` 후, projects/plant-water 에서 `node tools/qa.mjs`
// 흐름: 첫 실행 → 안내 → 식물 등록(기억 안 나요 → 오늘 줄 차례) → 홈(맨 앞 칸) → 물 줬어요 → 되돌리기 → 다시 물 줬어요
//   → 두 번째 식물 등록 → 자세히(달력, 지난 날 기록 넣기, 지난달) → 고치기 → 휴대폰 뒤로 2번 → 새로고침 복원
//   → 자정 넘김(다음 날로 바뀜) → 지우기(확인) → 빈 홈
// 화면 설정 5가지: 390x844 밝게·어둡게, 360x640, 360x640+글자 120%, 320x568+기기 시간대 LA(KST 고정 확인).
// 화면마다 잰다: 콘솔 오류, 가로 넘침, 화면 밖 요소, 글자 잘림, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만.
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
  // TDS 입력칸은 안쪽 <input>보다 바깥 상자가 눌리는 영역이다(상자 전체를 누르면 입력칸에 초점)
  const hitRect = (el) => {
    if (el.tagName !== 'INPUT') return el.getBoundingClientRect();
    for (let e = el.parentElement, i = 0; e && i < 3; e = e.parentElement, i++) { const r = e.getBoundingClientRect(); if (r.height >= 43.5) return r; }
    return el.getBoundingClientRect();
  };
  const rects = taps.map((el) => [el, hitRect(el)]);
  // 달력 날짜 칸은 높이 44px·너비는 화면에 맞춤(좁은 화면에서 7칸이 44px보다 좁다)
  for (const [el, r] of rects) if (el.classList.contains('cal-d') ? r.height < 43.5 : r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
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
  return out;
}

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'dark', big: true },
  { id: '320x568 LA시간대', vp: { width: 320, height: 568 }, scheme: 'light', tz: 'America/Los_Angeles' },
];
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
  // KST 12월 13일 23:58(LA 시간대에서는 아직 12월 13일 06:58)
  await p.clock.install({ time: new Date('2026-12-13T23:58:00+09:00') });
  const rows = [];
  const check = async (screen) => {
    await wait(350);
    const m = await p.evaluate(measure);
    if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${cfg.id.replace(/[^\w가-힣%]+/g, '_')}-${rows.length}.png` });
    rows.push({ screen, ...m });
  };
  const ok = {};
  const nav = () => p.evaluate(() => history.state);
  const toastGone = async () => { await p.clock.runFor(4500); await wait(100); };

  await p.goto(URL);
  await p.waitForSelector('.intro-title');
  await check('첫 안내');
  await p.getByRole('button', { name: '첫 식물 등록하기' }).click();
  await p.waitForSelector('.icon-pick');
  await check('식물 등록(빈 칸)');
  // 휴대폰 '뒤로' → 홈(안내로 돌아가지 않음)
  await p.goBack();
  await p.waitForSelector('.empty-card');
  ok.backFromAdd = (await p.locator('.intro-title').count()) === 0 && (await nav())?.depth === 0;
  await check('빈 홈');
  await p.getByRole('button', { name: '식물 등록하기' }).click();
  await p.waitForSelector('.icon-pick');
  await p.getByPlaceholder('예: 거실 몬스테라').fill('아주아주아주긴식물이름입니다요');
  ok.nameLimit = [...(await p.getByPlaceholder('예: 거실 몬스테라').inputValue())].length === 12;
  await p.getByPlaceholder('예: 거실 몬스테라').fill('거실 몬스테라');
  await p.getByRole('radio', { name: '큰 잎' }).click();
  await p.getByRole('button', { name: '하루 늘리기' }).click();
  ok.stepper = (await p.locator('.every-val').textContent()) === '8일마다';
  await p.getByRole('button', { name: '7일', exact: true }).click();
  await p.getByRole('radio', { name: '기억 안 나요' }).click();
  ok.preview = (await p.locator('.preview-box').textContent()).includes('12월 13일 일요일 (오늘)');
  await check('식물 등록(채움)');
  await p.getByRole('button', { name: '등록하기' }).click();
  await p.waitForSelector('.today-list');
  await wait(500);
  ok.navRoot = (await nav())?.screen === 'home' && (await nav())?.depth === 0;
  ok.kst = (await p.locator('.eyebrow').textContent()) === '12월 13일 일요일';
  ok.due = (await p.locator('.today-card').count()) === 1 && (await p.locator('.summary').textContent()).includes('1개 남았어요');
  await check('홈(오늘 1개)');
  await p.getByRole('button', { name: '거실 몬스테라 물 줬어요' }).click();
  await p.waitForSelector('.toast-undo');
  ok.watered = (await p.locator('.today-card.done').count()) === 1 && (await p.locator('.summary').textContent()).includes('모두 끝냈어요');
  await check('물 줬어요(되돌리기 띠)');
  await p.getByRole('button', { name: '되돌리기' }).click();
  ok.undo = (await p.locator('.today-card.done').count()) === 0;
  await p.getByRole('button', { name: '거실 몬스테라 물 줬어요' }).click();
  await toastGone();
  // 두 번째 식물: 3일 전에 줬고 5일마다 → 2일 뒤
  await p.getByRole('button', { name: '식물 등록하기' }).click();
  await p.getByPlaceholder('예: 거실 몬스테라').fill('제라늄');
  await p.getByRole('radio', { name: '꽃' }).click();
  await p.getByRole('button', { name: '5일', exact: true }).click();
  await p.getByRole('radio', { name: '3일 전' }).click();
  await p.getByRole('button', { name: '등록하기' }).click();
  await p.waitForSelector('.plant-list');
  await toastGone();
  ok.second = (await p.locator('.plant-row', { hasText: '제라늄' }).textContent()).includes('2일 뒤');
  await check('홈(식물 2개)');
  // 자세히
  await p.locator('.plant-row', { hasText: '제라늄' }).click();
  await p.waitForSelector('.cal');
  ok.calDone = (await p.locator('.cal-d.on').count()) === 1 && (await p.locator('.cal-d.plan').count()) >= 3;
  await check('자세히(달력)');
  await p.getByRole('gridcell', { name: /12월 12일 토요일/ }).click();
  ok.backfill = (await p.locator('.cal-d.on').count()) === 2 && (await p.locator('.pill').textContent()).includes('4일 뒤');
  ok.future = await p.getByRole('gridcell', { name: /12월 20일 일요일/ }).isDisabled();
  await p.getByRole('button', { name: '이전 달' }).click();
  ok.prevMonth = (await p.locator('.cal-head h2').textContent()).includes('11월');
  await toastGone();
  await check('자세히(지난달)');
  await p.getByRole('button', { name: '이름·그림·간격 고치기' }).click();
  await p.waitForSelector('.icon-pick');
  await check('고치기');
  // 휴대폰 '뒤로' 2번: 고치기 → 자세히 → 홈
  await p.goBack();
  await p.waitForSelector('.cal');
  await p.goBack();
  await p.waitForSelector('.plant-list');
  ok.back = (await nav())?.depth === 0;
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.plant-list');
  ok.restore = (await p.locator('.plant-row').count()) === 2 && (await p.locator('.today-card.done').count()) === 1;
  // 자정 넘김: 12월 14일, 몬스테라는 7일 뒤가 6일 뒤로
  await p.clock.runFor(3 * 60_000);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await wait(300);
  ok.midnight = (await p.locator('.eyebrow').textContent()) === '12월 14일 월요일' && (await p.locator('.plant-row', { hasText: '몬스테라' }).textContent()).includes('6일 뒤');
  await check('자정 넘긴 홈');
  // 지우기
  await p.locator('.plant-row', { hasText: '제라늄' }).click();
  await p.waitForSelector('.cal');
  await p.getByRole('button', { name: '이름·그림·간격 고치기' }).click();
  await p.getByRole('button', { name: '이 식물 지우기' }).click();
  await check('지우기 확인');
  await p.getByRole('button', { name: '지우기', exact: true }).click();
  await p.waitForSelector('.plant-list');
  await wait(500);
  ok.deleted = (await p.locator('.plant-row').count()) === 1 && (await nav())?.depth === 0;
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}
await b.close();
server.kill();

const LABEL = { backFromAdd: '등록에서 뒤로 → 홈', nameLimit: '이름 12자', stepper: '간격 +1', preview: '다음 물 줄 날 미리 보기', navRoot: '등록 뒤 홈이 맨 앞 칸', kst: '기기 시간대 달라도 KST 날짜', due: '오늘 물 줄 식물 1개', watered: '물 줬어요', undo: '되돌리기', second: '두 번째 식물 2일 뒤', calDone: '달력 물 준 날·예정일', backfill: '지난 날 기록 넣기', future: '미래 날짜 막힘', prevMonth: '지난달', back: '뒤로 2번 → 홈', restore: '새로고침 복원', midnight: '자정 넘김', deleted: '지우기' };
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
console.log(fail ? `\n문제 ${fail}건` : '\n문제 0건');
process.exit(0);
