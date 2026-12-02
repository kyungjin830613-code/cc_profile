// 스스로 QA: app 폴더에서 `npm run build` 후, projects/daily-fortune 에서 `node tools/qa.mjs`
// 흐름: 첫 실행 → 안내 → 생년월일(빈 상태·입춘 안내·띠/별자리 미리보기) → 오늘 운세(띠) → 별자리 탭 → 분야 상세 → 이번 주 흐름
//   → 내일 미리보기(20:10 닫힘 → 21:00 열림) → 친구 빈 상태 → 5명 추가 → 6번째 막힘 → 친구 지우기 → 공유 카드
//   → 새로고침 복원 → 자정 넘김(어젯밤 본 내일 운세 = 오늘 운세, 도장 +1) → 달력 → 뒤로 가기
// 화면 설정 5가지: 390x844 밝게·어둡게, 360x640, 430x932, 360x640+글자 120%.
// 화면마다 잰다: 콘솔 오류, 가로 넘침, 화면 밖 요소, 글자 잘림, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만.
// 끝으로 움직임 줄이기(애니메이션 없음).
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
const KEY = 'oneul-unse-han-jang.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>오늘의 운세 한 장</title>'); } catch { /* 아직 */ }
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
  // 바탕이 그라데이션(밤하늘 카드)이면 가장 밝은 색 칸을 바탕으로 본다(보수적으로)
  const gradColor = (e) => {
    const bi = getComputedStyle(e).backgroundImage;
    if (!bi || bi === 'none' || !bi.includes('gradient')) return null;
    const cols = [...bi.matchAll(/rgba?\([^)]+\)/g)].map((m) => rgba(m[0])).filter((x) => x && x[3] > 0.9);
    if (!cols.length) return null;
    return cols.sort((a, b2) => lum(b2) - lum(a))[0];
  };
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      let c = rgba(getComputedStyle(e).backgroundColor);
      if ((!c || c[3] === 0) && e.tagName === 'BUTTON') {
        const layer = [...e.children].find((k) => getComputedStyle(k).position === 'absolute' && (rgba(getComputedStyle(k).backgroundColor) || [0, 0, 0, 0])[3] > 0);
        if (layer) c = rgba(getComputedStyle(layer).backgroundColor);
      }
      if (!c || c[3] === 0) c = gradColor(e);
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
    if (textish && !el.closest('button:disabled') && el.tagName !== 'OPTION' && opacityOf(el) > 0.9) {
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
  const taps = [...document.querySelectorAll('button, a[href], input, textarea, select, [role="button"], [role="switch"], [role="tab"]')].filter((el) => vis(el) && !el.disabled);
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
  // 글 덩어리끼리 겹침(카드 안 제목·별·문장)
  const blocks = [...document.querySelectorAll('.hero h2, .hero-day, .hero-total, .stars, .person-head, .person p, .field-row b, .field-row p, .lucky-grid b, .wg-day, .mg small')].filter(vis).map((e) => [e, e.getBoundingClientRect()]);
  for (let i = 0; i < blocks.length; i++)
    for (let j = i + 1; j < blocks.length; j++) {
      const [a, ra] = blocks[i];
      const [b, rb] = blocks[j];
      if (a.contains(b) || b.contains(a)) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`[글] ${name(a)} / ${name(b)}`);
    }
  return out;
}

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '430x932', vp: { width: 430, height: 932 }, scheme: 'dark' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'dark', big: true },
];
const FRIENDS = [['엄마', '1962', '9', '21'], ['아빠', '1960', '2', '3'], ['민지', '1994', '2', '11'], ['동생', '1996', '7', '30'], ['아주아주긴이름입니다', '2001', '12', '22']];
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
  await p.clock.install({ time: new Date('2026-12-03T20:10:00+09:00') });
  const rows = [];
  const check = async (screen) => {
    await wait(450);
    const m = await p.evaluate(measure);
    if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${cfg.id.replace(/[^\w가-힣%]+/g, '_')}-${rows.length}.png`, fullPage: true });
    rows.push({ screen, ...m });
  };
  const ok = {};
  const jump = async (iso) => {
    await p.clock.setSystemTime(new Date(iso));
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await p.clock.runFor(1100);
    await wait(300);
  };
  const pickBirth = async (idp, y, m, d) => {
    await p.selectOption(`#${idp}-y`, y);
    await p.selectOption(`#${idp}-m`, m);
    await p.selectOption(`#${idp}-d`, d);
  };
  await p.goto(URL);
  await p.waitForSelector('.intro-card');
  await check('안내 1/3');
  await p.getByRole('button', { name: '다음' }).click();
  await check('안내 2/3');
  await p.getByRole('button', { name: '생년월일 넣기' }).click();
  await p.waitForSelector('.birth-pick');
  ok.birthEmpty = (await p.locator('.small-empty').count()) === 1 && (await p.getByRole('button', { name: '오늘의 운세 보기' }).isDisabled());
  await check('생년월일(빈 상태)');
  await pickBirth('me', '1990', '1', '15');
  ok.lichunNote = (await p.locator('.bi-note').textContent()).includes('뱀띠');
  await pickBirth('me', '1990', '5', '3');
  const info = await p.locator('.birth-info').textContent();
  ok.birthInfo = info.includes('말띠') && info.includes('황소자리');
  await check('생년월일(말띠·황소자리)');
  await p.getByRole('button', { name: '오늘의 운세 보기' }).click();
  await p.waitForSelector('.hero');
  ok.home = (await p.locator('.hero h2').textContent()) === '90년생 말띠' && (await p.getByRole('tab', { name: '띠 운세' }).getAttribute('aria-selected')) === 'true';
  const ttiTotal = await p.locator('.hero-total').textContent();
  ok.fields = (await p.locator('.field-list .field-row').count()) === 4;
  ok.locked = (await p.locator('.tomorrow-card').textContent()).includes('밤 9시에 열려요');
  await check('오늘 운세(띠)');
  await p.getByRole('tab', { name: '별자리 운세' }).click();
  await wait(200);
  ok.starTab = (await p.locator('.hero h2').textContent()) === '황소자리' && (await p.locator('.hero-total').textContent()) !== ttiTotal;
  await check('별자리 탭');
  await p.getByRole('tab', { name: '띠 운세' }).click();
  await p.getByRole('button', { name: /^돈/ }).click();
  await p.waitForSelector('.field-detail');
  ok.fieldDetail = (await p.locator('.field-detail li.on h2').textContent()) === '돈' && (await p.locator('.field-detail li').count()) === 4;
  await check('분야 상세');
  await p.goBack();
  await p.waitForSelector('.hero');
  ok.backField = (await p.locator('.field-detail').count()) === 0;
  await p.getByRole('button', { name: '자세히' }).click();
  await p.waitForSelector('.week-graph');
  ok.week = (await p.locator('.wg-col').count()) === 7 && (await p.locator('.hidden-bar').count()) === 3 && (await p.locator('.past-row').count()) === 4;
  await check('이번 주 흐름(20:10)');
  await p.goBack();
  await p.waitForSelector('.hero');
  await jump('2026-12-03T21:00:05+09:00');
  await p.getByRole('button', { name: '내일 운세 보기' }).click();
  await p.waitForSelector('.hero');
  const tomorrowTotal = await p.locator('.hero-total').textContent();
  ok.tomorrow = (await p.locator('.hero-day').textContent()).includes('12월 4일') && tomorrowTotal !== ttiTotal;
  await check('내일 미리보기(21:00)');
  await p.goBack();
  await p.waitForSelector('.tomorrow-card.open');
  await p.getByRole('button', { name: '추가하기' }).click();
  await p.waitForSelector('.people');
  ok.friendEmpty = (await p.locator('.empty').count()) === 1;
  await check('친구(빈 상태)');
  for (const [name, y, m, d] of FRIENDS) {
    await p.getByRole('button', { name: '친구·가족 추가하기' }).click();
    await p.waitForSelector('#fname');
    await p.locator('#fname').fill(name);
    await pickBirth('fr', y, m, d);
    if (name === '엄마') await check('친구 추가');
    await p.getByRole('button', { name: '저장하기' }).click();
    await p.waitForSelector('.people');
  }
  ok.friendFive = (await p.locator('.person').count()) === 6 && (await p.getByRole('button', { name: '5명까지 저장할 수 있어요' }).isDisabled());
  ok.nameCut = (await p.locator('.person-head b').allTextContents()).includes('아주아주긴이름입');
  ok.match = (await p.locator('.match-chip').count()) === 2;
  await check('친구 5명');
  await p.getByRole('button', { name: '아빠 지우기' }).click();
  ok.friendDel = (await p.locator('.person').count()) === 5;
  await p.goBack();
  await p.waitForSelector('.hero');
  await p.getByRole('button', { name: '오늘 운세 카드로 나누기' }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  const size = await p.locator('img.shot').evaluate((img) => [img.naturalWidth, img.naturalHeight]);
  ok.shareCard = size[0] === 1080 && size[1] === 1350;
  await p.getByRole('button', { name: '공유하기' }).click();
  await wait(500);
  ok.shareStatus = ((await p.locator('.status').textContent()) || '').length > 0;
  await check('공유 카드');
  await p.goBack();
  await p.waitForSelector('.hero');
  await p.getByRole('tab', { name: '별자리 운세' }).click();
  await p.reload();
  await p.waitForSelector('.hero');
  ok.restore = (await p.locator('.hero h2').textContent()) === '황소자리' && (await p.getByRole('button', { name: '4명 보기' }).count()) === 1;
  await p.getByRole('tab', { name: '띠 운세' }).click();
  ok.sameDay = (await p.locator('.hero-total').textContent()) === ttiTotal;
  const run0 = await p.locator('.stamp-card h2').textContent();
  await jump('2026-12-04T00:00:30+09:00');
  ok.midnight = (await p.locator('.hero-total').textContent()) === tomorrowTotal && (await p.locator('.today-label').textContent()).startsWith('12월 4일') && (await p.locator('.tomorrow-card').textContent()).includes('밤 9시에 열려요');
  ok.stamp = run0 === '연속 1일째 확인' && (await p.locator('.stamp-card h2').textContent()) === '연속 2일째 확인';
  await check('자정 뒤 오늘 운세');
  await p.getByRole('button', { name: '달력 보기' }).click();
  await p.waitForSelector('.cal');
  ok.calendar = (await p.locator('.cal-d.on').count()) >= 1;
  await check('확인 달력');
  await p.goBack();
  await p.getByRole('button', { name: /내 생년월일/ }).click();
  await p.waitForSelector('.birth-pick');
  await check('생년월일 바꾸기');
  await p.goBack();
  await p.waitForSelector('.hero');
  ok.backBirth = (await p.locator('.birth-pick').count()) === 0;
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}
async function reducedCheck() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ v: 1, onboarded: true, birth: '1990-05-03' })), KEY);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForSelector('.hero');
  const still = await p.locator('.hero').evaluate((el) => getComputedStyle(el).animationName === 'none');
  await c.close();
  return { still, errs };
}
const R = await reducedCheck();
await b.close();
server.kill();
const LABEL = { birthEmpty: '생년월일 빈 상태', lichunNote: '입춘 전 안내(뱀띠)', birthInfo: '띠·별자리 미리보기', home: '오늘 운세(90년생 말띠)', fields: '분야 4개', locked: '내일 미리보기 잠김(20:10)', starTab: '별자리 탭', fieldDetail: '분야 상세', backField: '분야 상세에서 뒤로', week: '이번 주 7칸·비밀 3칸', tomorrow: '내일 미리보기 열림(21:00)', friendEmpty: '친구 빈 상태', friendFive: '친구 5명 제한', nameCut: '이름 8자', match: '잘 맞는 띠 2개', friendDel: '친구 지우기', shareCard: '공유 카드 1080x1350', shareStatus: '공유 결과 안내', restore: '새로고침 복원(탭·친구)', sameDay: '같은 날 같은 운세', midnight: '자정 갱신(미리 본 내일 = 오늘)', stamp: '연속 확인 도장', calendar: '확인 달력', backBirth: '생년월일 바꾸기에서 뒤로' };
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
console.log(`\n== 움직임 줄이기 == 애니메이션 없음 ${R.still ? 'OK' : '실패'} · 오류 ${R.errs.length}개`);
if (!R.still || R.errs.length) fail++;
console.log(fail ? `\n문제 ${fail}건` : '\n문제 0건');
process.exit(0);
