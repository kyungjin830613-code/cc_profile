// 스스로 QA: app 폴더에서 `npm run build` 후, projects/psy-tests 에서 `node tools/qa.mjs`
// 흐름: 첫 실행 → 안내 → 목록(잠김·새 배지·D-n·도장) → 빈 도감 → 테스트 진행(휴대폰 뒤로·이전) → 분석 중 → 결과 → 공유 카드
//   → 찰떡 유형 → 뒤로 → 친구 링크 → 나도 해 보기 → 친구 궁합 → 잘못된 링크 → 도감 → 새로고침 복원 → 다음 날·월요일(새 공개)
// 화면 설정 5가지: 390x844 밝게·어둡게, 360x640, 430x932, 360x640+글자 120%. 끝으로 움직임 줄이기.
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
const KEY = 'simsim-psytest.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>심심풀이 심리테스트</title>'); } catch { /* 아직 */ }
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
    // 넘친 부분을 감춘 부모(overflow hidden) 안에서 움직이는 막대(TDS 진행 막대 등)는 화면에 보이지 않으므로 뺀다
    const clippedBy = (e) => { for (let a = e.parentElement; a; a = a.parentElement) { if (getComputedStyle(a).overflow === 'hidden') { const ar = a.getBoundingClientRect(); return ar.left >= -1 && ar.right <= W + 1; } } return false; };
    if ((r.right > W + 1 || r.left < -1) && !clippedBy(el)) out.offscreen.push(name(el));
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
  { id: '430x932', vp: { width: 430, height: 932 }, scheme: 'dark' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'light', big: true },
];
const b = await chromium.launch();
const report = [];
let fail = 0;

/** 질문에 차례로 답한다(answers: 보기 번호). 넘어가는 연출 시간을 기다린다 */
async function answerAll(p, answers, onStep) {
  for (let i = 0; i < answers.length; i++) {
    await p.waitForFunction((n) => document.querySelector('.count')?.textContent?.startsWith(`${n}/`), i + 1);
    if (onStep) await onStep(i);
    await p.locator('.opt').nth(answers[i]).click();
    await wait(330);
  }
}

for (const cfg of CONFIGS) {
  const errors = [];
  const c = await b.newContext({ viewport: cfg.vp, deviceScaleFactor: 2, colorScheme: cfg.scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (cfg.big) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:120%}'; document.head.appendChild(s); }));
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date('2026-12-02T20:10:00+09:00') });
  const rows = [];
  const check = async (screen) => {
    await wait(450);
    const m = await p.evaluate(measure);
    if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${cfg.id.replace(/[^\w가-힣%]+/g, '_')}-${rows.length}.png`, fullPage: true });
    rows.push({ screen, ...m });
  };
  const ok = {};
  // 첫 실행 → 안내
  await p.goto(URL);
  await p.waitForSelector('.intro-body');
  await check('안내 1/3');
  await p.getByRole('button', { name: '다음' }).click();
  await check('안내 2/3');
  await p.getByRole('button', { name: '다음' }).click();
  await p.getByRole('button', { name: '테스트 보러 가기' }).click();
  await p.waitForSelector('.tests');
  ok.list = (await p.locator('.tests li').count()) === 8 && (await p.locator('.test.locked').count()) === 4 && (await p.locator('.badge').count()) === 1 && (await p.locator('.dday').textContent()) === 'D-5';
  ok.stamp = (await p.locator('.stamps li.on').count()) === 1 && (await p.locator('.stamp-card h2').textContent()) === '연속 방문 1일째';
  await check('테스트 목록');
  // 빈 도감
  await p.getByRole('button', { name: /도감 0/ }).click();
  await p.waitForSelector('.empty');
  await check('도감(빈 상태)');
  await p.goBack();
  await p.waitForSelector('.tests');
  // 테스트 진행(동물) + 질문 중 뒤로 가기
  await p.getByRole('button', { name: /나를 동물로 표현하면/ }).click();
  await p.waitForSelector('.q-card');
  await check('질문 1');
  await p.locator('.opt').nth(0).click();
  await wait(330);
  await p.locator('.opt').nth(1).click();
  await wait(330);
  await p.goBack();
  await wait(300);
  ok.backQuestion = (await p.locator('.count').textContent()) === '2/10' && (await p.locator('.opt.sel').count()) === 1;
  await p.getByRole('button', { name: '이전 질문' }).click();
  await wait(300);
  ok.prevButton = (await p.locator('.count').textContent()) === '1/10';
  // 1번부터 다시: 수달(110)이 나오는 답 — a+, b+, c-
  const otter = [0, 0, 3, 0, 0, 3, 0, 0, 3, 0];
  await answerAll(p, otter, async (i) => { if (i === 5) await check('질문 6'); });
  await p.waitForSelector('.analyzing');
  await check('분석 중');
  await p.waitForSelector('.result-page', { timeout: 6000 });
  ok.result = (await p.locator('.hero-name').textContent()) === '노는 게 제일 좋은 수달' && (await p.locator('.traits li').count()) === 5;
  ok.noPercent = !(await p.locator('.page').textContent()).includes('%');
  await check('결과(동물)');
  // 공유
  await p.getByRole('button', { name: '결과 카드 공유하기' }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  ok.share = (await p.locator('img.shot').evaluate((i) => i.naturalWidth === 1080 && i.naturalHeight === 1350));
  await check('공유 카드');
  // 찰떡 유형 보기 → 뒤로 → 결과 → 뒤로 → 목록
  await p.locator('.mate').first().click();
  await p.waitForFunction(() => document.querySelector('.hero-name')?.textContent === '분위기 메이커 리트리버');
  await p.goBack();
  await p.waitForFunction(() => document.querySelector('.hero-name')?.textContent === '노는 게 제일 좋은 수달');
  await p.goBack();
  await p.waitForSelector('.tests');
  ok.backHome = (await p.locator('.tests .sub', { hasText: '내 결과: 노는 게 제일 좋은 수달' }).count()) === 1;
  // 친구 링크로 들어오기(회사: 척척 반장)
  await p.goto(URL + '?t=office&r=leader');
  await p.waitForSelector('.friend');
  ok.friend = (await p.locator('.hero-name').textContent()) === '척척 반장' && (await p.getByRole('button', { name: '나도 해 보기' }).count()) === 1;
  ok.cleanUrl = !(await p.evaluate(() => location.search));
  await check('친구 링크 화면');
  await p.getByRole('button', { name: '나도 해 보기' }).click();
  await answerAll(p, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  await p.waitForSelector('.result-page', { timeout: 6000 });
  ok.compat = (await p.locator('.friend-match .tier').count()) === 1;
  await check('결과(회사) + 친구 궁합');
  await p.goBack();
  await p.waitForSelector('.friend');
  ok.friendCompat = (await p.locator('.friend-match .tier').count()) === 1;
  await p.getByRole('button', { name: '처음 화면으로' }).click();
  await p.waitForSelector('.tests');
  // 잘못된 링크는 무시
  await p.goto(URL + '?t=office&r=otter');
  await p.waitForSelector('.tests');
  ok.badLink = (await p.locator('.friend').count()) === 0;
  // 도감
  await p.getByRole('button', { name: /도감 2/ }).click();
  await p.waitForSelector('.dex-grid');
  ok.dex = (await p.locator('button.dex-slot').count()) === 2;
  await check('도감');
  await p.locator('button.dex-slot').first().click();
  await p.waitForSelector('.result-page');
  await p.goBack();
  await p.waitForSelector('.dex-grid');
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.tests');
  ok.restore = (await p.locator('.tests .sub', { hasText: '내 결과' }).count()) === 2 && (await p.locator('.friend-row').count()) === 1;
  // 켜 둔 채 월요일 0시 → 새 테스트 공개, 방문 도장 2일째
  await p.clock.setSystemTime(new Date('2026-12-03T09:00:00+09:00'));
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await wait(300);
  ok.streak = (await p.locator('.stamp-card h2').textContent()) === '연속 방문 2일째';
  await p.clock.setSystemTime(new Date('2026-12-07T00:00:05+09:00'));
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await wait(300);
  ok.weekly = (await p.locator('.test.locked').count()) === 3 && (await p.locator('.badge').locator('xpath=..').textContent()).includes('연애') && (await p.locator('.dday').textContent()) === 'D-7';
  ok.streakBreak = (await p.locator('.stamp-card h2').textContent()) === '연속 방문 1일째';
  await check('월요일 새 테스트 공개');
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}

// ── 움직임 줄이기 ──
async function reducedCheck() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ v: 1, onboarded: true, results: {}, visits: [], friend: null })), KEY);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.getByRole('button', { name: /음식으로/ }).click();
  await p.waitForSelector('.q-card');
  const quizAnims = await p.evaluate(() => document.getAnimations().length);
  await answerAll(p, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  await p.waitForSelector('.analyzing');
  const anaAnims = await p.evaluate(() => document.getAnimations().length);
  await p.waitForSelector('.result-page', { timeout: 6000 });
  const resAnims = await p.evaluate(() => document.getAnimations().length);
  await c.close();
  return { none: quizAnims === 0 && anaAnims === 0 && resAnims === 0, counts: [quizAnims, anaAnims, resAnims], errs };
}
const R = await reducedCheck();
await b.close();
server.kill();

const LABEL = { list: '목록(8개·잠김 4·새 배지·D-5)', stamp: '방문 도장', backQuestion: '질문 중 휴대폰 뒤로 → 이전 질문', prevButton: '이전 버튼', result: '결과(수달·특징 5)', noPercent: '비율(%) 표시 없음', share: '공유 카드 1080x1350', backHome: '뒤로 → 결과 → 목록', friend: '친구 링크 화면', cleanUrl: '링크 주소 정리', compat: '친구 궁합', friendCompat: '친구 화면 궁합', badLink: '잘못된 링크 무시', dex: '도감 2칸', restore: '새로고침 복원', streak: '다음 날 연속 2일', weekly: '월요일 새 테스트 공개', streakBreak: '빠진 날 뒤 연속 1일' };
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
console.log(`\n== 움직임 줄이기 == 애니메이션 ${R.none ? '0개 OK' : '남음 ' + R.counts.join('/')} · 오류 ${R.errs.length}개`);
if (!R.none || R.errs.length) fail++;
console.log(fail ? `\n문제 ${fail}건` : '\n문제 0건');
process.exit(0);
