// 스스로 QA: app 폴더에서 `npm run build` 후, projects/recycle-helper 에서 `node tools/qa.mjs`
// 첫 실행 → 요일 설정 → 홈 → 체크 → 검색 → 상세 → 공유 → 새로고침 복원 → 뒤로 가기 → 링크 가져오기 → 자정 넘김 흐름을
// 390x844(밝게·어둡게), 360x640, 360x640+글자 120%에서 끝까지 돌리고, 화면마다 아래를 잰다.
//  - 글자 대비 4.5:1 미만, 콘솔 오류, 가로 넘침(화면 밖으로 나간 요소), 글자 잘림, 탭 대상 44px 미만, 탭 대상끼리 겹침, 하단 고정 버튼이 내용을 가림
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
const KEY = 'bunri-alimi.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>분리수거 알리미</title>'); } catch { /* 아직 */ }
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
  const out = { overflowX: document.scrollingElement.scrollWidth > W + 1, offscreen: [], clipped: [], small: [], overlap: [], ctaCover: false, lowContrast: [] };
  // 글자 대비: 글자색과 가장 가까운 불투명 바탕색(조상 따라 올라가며 반투명은 섞는다)으로 WCAG 대비를 잰다. 기준 4.5:1(모든 글자)
  const rgba = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; };
  const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      let c = rgba(getComputedStyle(e).backgroundColor);
      // TDS 버튼은 바탕색을 버튼 안의 절대 위치 칸에 칠한다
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
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.offscreen.push(name(el));
    const cs = getComputedStyle(el);
    const textish = el.children.length === 0 && el.textContent.trim();
    if (textish && !el.closest('button:disabled') && cs.opacity !== '0') {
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
  const taps = [...document.querySelectorAll('button, a[href], input, select, [role="button"], [role="switch"]')].filter((el) => vis(el) && !el.disabled);
  const rects = taps.map((el) => [el, el.getBoundingClientRect()]);
  for (const [el, r] of rects) if (r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a)) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      const fixedPair = !a.closest('.actions.fixed') !== !b.closest('.actions.fixed'); // 고정 버튼 아래로 지나가는 내용은 겹침이 아니다
      if (ox > 2 && oy > 2 && !fixedPair) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
  // 맨 아래로 내려 하단 고정 버튼이 마지막 내용(고지 문구)을 가리는지
  const cta = document.querySelector('.actions.fixed');
  if (cta) {
    window.scrollTo(0, document.scrollingElement.scrollHeight);
    const foot = [...document.querySelectorAll('.page > *:not(.actions.fixed)')].pop();
    const ct = cta.getBoundingClientRect().top + 12; // 버튼 위 그라데이션 여백 12px은 겹쳐도 된다
    if (foot && foot.getBoundingClientRect().bottom > ct) out.ctaCover = true;
    window.scrollTo(0, 0);
  }
  return out;
}

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'light', big: true },
];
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
    // QA_SHOTS=폴더 를 주면 화면마다 전체 스크린샷도 남긴다(눈으로 한 번 더 보기)
    if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${cfg.id.replace(/[^\w가-힣%]+/g, '_')}-${rows.length}.png`, fullPage: true });
    rows.push({ screen, ...m });
  };
  await p.goto(URL);
  await p.waitForSelector('.intro-body');
  await check('안내');
  await p.getByRole('button', { name: '건너뛰기' }).click();
  await p.waitForSelector('.presets');
  await check('요일 방식 고르기');
  await p.getByRole('button', { name: /단독주택/ }).click();
  await p.waitForSelector('.group-list');
  // 요일 고치기에서 휴대폰 '뒤로' → 방식 고르기로 돌아와야 한다
  await p.goBack();
  const setupBack = (await p.locator('.presets').count()) === 1;
  await p.getByRole('button', { name: /단독주택/ }).click();
  await p.waitForSelector('.group-list');
  await p.getByRole('button', { name: '유리병 화요일' }).click();
  await p.locator('.group-list li', { hasText: '유리병' }).getByRole('button', { name: '격주' }).click();
  await p.locator('.group-list li', { hasText: '유리병' }).getByRole('button', { name: '다음 주부터' }).click();
  await check('요일 고치기(격주 켬)');
  await p.getByRole('button', { name: '이대로 저장하기' }).click();
  await p.waitForSelector('.today-card');
  // 저장한 뒤 홈에서 '뒤로' → 설정 화면이 다시 나오면 안 된다(앱 밖으로 나가야 한다)
  await p.goBack();
  await wait(300);
  const noSetupAfterSave = (await p.locator('.presets, .group-list').count()) === 0;
  await p.goForward();
  await p.waitForSelector('.today-card');
  await check('홈');
  await p.getByRole('button', { name: '내놓았어요', exact: true }).click();
  await check('홈(체크 후)');
  await p.locator('.search-entry').click();
  await p.waitForSelector('.search-input');
  await check('검색 시작');
  await p.locator('.search-input').fill('ㄷㄱ');
  await check('검색 결과(초성)');
  await p.locator('.search-input').fill('없는물건이름');
  await check('검색 결과 없음');
  await p.locator('.search-input').fill('계란껍질');
  await p.locator('.item-row').first().click();
  await p.waitForSelector('.item-top');
  const title = await p.locator('.item-top h1').textContent();
  await check(`품목 상세(${title})`);
  await p.locator('.chip.ghost').click();
  await p.waitForSelector('.items');
  await check('분류 목록');
  await p.goBack();
  await p.goBack();
  await p.waitForSelector('.search-input');
  await p.getByRole('button', { name: '검색어 지우기' }).click();
  const recent = await p.locator('.chip', { hasText: '계란껍질' }).count();
  await p.goto(URL);
  await p.waitForSelector('.today-card');
  await p.getByText('우리 집 배출표', { exact: true }).click();
  await p.waitForSelector('.sched');
  await p.getByRole('button', { name: '가족에게 배출표 보내기' }).click();
  await p.waitForSelector('img.shot', { timeout: 10000 });
  await check('배출표·공유 카드');
  await p.reload();
  await p.waitForSelector('.today-card');
  const restored = (await p.getByRole('button', { name: /도장 찍었어요/ }).count()) === 1;
  const st = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), KEY));
  await check('새로고침 후 홈');
  // 휴대폰 뒤로 가기: 홈 → 검색 → 상세 → 뒤로 → 검색 → 뒤로 → 홈
  await p.locator('.search-entry').click();
  await p.locator('.search-input').fill('영수증');
  await p.locator('.item-row').first().click();
  await p.waitForSelector('.item-top');
  await p.goBack();
  const backToSearch = (await p.locator('.search-input').count()) === 1;
  await p.goBack();
  const backToHome = (await p.locator('.today-card').count()) === 1;
  // 가족이 보낸 링크로 들어오기(?s=…): 배출표 가져오기 화면 → '그냥 둘게요'면 내 설정 그대로
  await p.goto(`${URL}?s=1.18.24.5h0g0g0g0g0g0g0g`);
  await p.waitForSelector('.sched');
  await check('가족 배출표 가져오기');
  await p.getByRole('button', { name: '그냥 둘게요' }).click();
  await p.waitForSelector('.today-card');
  const keptMine = JSON.parse(await p.evaluate((k) => localStorage.getItem(k), KEY)).settings.rules.glass.biweekly === true;
  // 켜 둔 채 자정 넘기기: 19:10 → 다음 날 00:10, 화면 날짜가 바뀌어야 한다
  await p.clock.fastForward('05:00:00');
  await wait(300);
  const midnight = (await p.locator('.head').first().textContent()).includes('12월 4일');
  report.push({ cfg: cfg.id, errors, rows, restored, recent: recent > 0, biweekly: st.settings.rules.glass.biweekly === true, back: backToSearch && backToHome && setupBack && noSetupAfterSave, keptMine, midnight });
  await c.close();
}
await b.close();
server.kill();

for (const r of report) {
  console.log(`\n== ${r.cfg} == 콘솔 오류 ${r.errors.length}개 · 새로고침 복원 ${r.restored ? 'OK' : '실패'} · 최근 검색 ${r.recent ? 'OK' : '실패'} · 격주 저장 ${r.biweekly ? 'OK' : '실패'} · 뒤로 가기 ${r.back ? 'OK' : '실패'} · 링크 거절 시 내 설정 유지 ${r.keptMine ? 'OK' : '실패'} · 자정 날짜 갱신 ${r.midnight ? 'OK' : '실패'}`);
  if (r.errors.length || !r.restored || !r.recent || !r.biweekly || !r.back || !r.keptMine || !r.midnight) fail++;
  for (const e of r.errors) console.log('  오류:', e);
  for (const row of r.rows) {
    const bad = [row.overflowX && '가로넘침', row.offscreen.length && `화면밖 ${row.offscreen.slice(0, 3).join(', ')}`, row.clipped.length && `잘림 ${row.clipped.slice(0, 3).join(', ')}`, row.small.length && `44px미만 ${row.small.slice(0, 4).join(', ')}`, row.overlap.length && `겹침 ${row.overlap.slice(0, 3).join(', ')}`, row.ctaCover && '하단버튼이 가림', row.lowContrast.length && `대비부족 ${[...new Set(row.lowContrast)].slice(0, 4).join(', ')}`].filter(Boolean);
    if (bad.length) fail++;
    console.log(`  ${bad.length ? '✗' : '✓'} ${row.screen}${bad.length ? ' — ' + bad.join(' / ') : ''}`);
  }
}
console.log(fail ? `\n문제 ${fail}건` : '\n문제 0건');
process.exit(0);
