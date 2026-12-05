// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/reading-log 에서 `node tools/shots.mjs [dist-preview|dist]`
// 390x844·320x640(2배), 밝게·어둡게. 시계는 서울 시간으로 고정(기기 시간대는 일부러 뉴욕으로 둬서 KST 계산을 같이 검사).
// 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·작은 탭(44px 미만)을 잰다.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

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
const DIST = process.argv[2] || 'dist-preview';
const OUT = DIST === 'dist' ? 'screens/dist' : 'screens';
const ROOT = join('app', DIST);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(ROOT, path === '/' ? 'index.html' : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html; charset=utf-8' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const KEY = 'dokseo-girokjang.v1';
mkdirSync(OUT, { recursive: true });

// ── 쓰는 중 데이터(2027-03-15 기준) ──
const TODAY = '2027-03-15';
const addDays = (day, n) => {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
};
const B = (id, title, author, pages, hue, extra = {}) => ({ id, title, author, pages, startPage: 0, status: 'reading', added: '2027-01-02', finished: null, rating: null, memo: '', hue, ...extra });
const books = [
  B('b-1', '어린 왕자', '생텍쥐페리', 140, 2, { status: 'done', finished: '2027-01-12', rating: 5, memo: '어른이 된 나에게 다시 묻는 책' }),
  B('b-2', '노인과 바다', '헤밍웨이', 160, 1, { status: 'done', finished: '2027-01-27', rating: 4, memo: '짧은데 오래 남는다' }),
  B('b-3', '변신', '카프카', 120, 6, { status: 'done', finished: '2027-02-09', rating: 4 }),
  B('b-4', '동물농장', '조지 오웰', 200, 4, { status: 'done', finished: '2027-02-24', rating: 5, memo: '지금 읽어도 무섭다' }),
  B('b-5', '이방인', '카뮈', 180, 7, { status: 'done', finished: '2027-03-08', rating: 3 }),
  B('b-6', '데미안', '헤르만 헤세', 240, 0, { added: '2027-03-01' }),
  B('b-7', '오만과 편견', '제인 오스틴', 480, 5, { added: '2027-02-20' }),
  B('b-8', '죄와 벌', '도스토옙스키', null, 3, { added: '2027-03-10' }),
];
const logs = [];
let n = 0;
const L = (bookId, day, pages, minutes = 0) => logs.push({ id: `l-${n++}`, day, bookId, pages, minutes, at: Date.parse(`${day}T21:00:00+09:00`) + n });
// 다 읽은 책: 쪽수를 며칠에 나눠 기록
const spread = (id, pages, from, to) => {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const pick = days.filter((_, i) => i % 3 !== 2);
  const per = Math.floor(pages / pick.length);
  pick.forEach((d, i) => L(id, d, i === pick.length - 1 ? pages - per * (pick.length - 1) : per));
};
spread('b-1', 140, '2027-01-02', '2027-01-12');
spread('b-2', 160, '2027-01-14', '2027-01-27');
spread('b-3', 120, '2027-01-29', '2027-02-09');
spread('b-4', 200, '2027-02-11', '2027-02-24');
spread('b-5', 180, '2027-02-26', '2027-03-08');
for (const [d, p] of [['2027-03-09', 22], ['2027-03-10', 18], ['2027-03-11', 30], ['2027-03-12', 26], ['2027-03-13', 32], ['2027-03-14', 20]]) L('b-6', d, p);
L('b-6', TODAY, 20);
for (const [d, p] of [['2027-02-21', 30], ['2027-02-22', 12], ['2027-03-02', 25], ['2027-03-12', 25]]) L('b-7', d, p);
for (const [d, m] of [['2027-03-10', 40], ['2027-03-11', 25], ['2027-03-13', 30]]) L('b-8', d, 0, m);
const using = { v: 1, goals: { '2027': 24 }, books, logs, unit: 'pages', onboarded: true };

const problems = [];
const errors = [];
const b = await chromium.launch();

async function page({ w, h, dark, seed, time }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'America/New_York' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  const tag = `${w}${dark ? '-dark' : ''}`;
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await p.clock.install({ time: new Date(time) });
  await p.goto(BASE);
  await p.waitForSelector('.app:not(.boot)');
  await p.waitForTimeout(300);
  return p;
}

async function measure(p, name) {
  const r = await p.evaluate(() => {
    const out = [];
    const W = window.innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`가로 넘침 ${document.documentElement.scrollWidth}>${W}`);
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || el.closest('svg')) continue;
      const rc = el.getBoundingClientRect();
      if (rc.width < 2 || rc.height < 2) continue;
      let clipped = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { clipped = true; break; }
      if (!clipped && (rc.right > W + 1 || rc.left < -1)) out.push(`화면 밖: ${el.tagName}.${el.className} (${Math.round(rc.left)}~${Math.round(rc.right)})`);
      if (/^(P|SPAN|H1|H2|H3|B|BUTTON)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1 && !el.classList.contains('mini-shelf')) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      // 달력 날짜 칸은 7칸 격자라 좁은 화면에서 44px보다 작다(토스 달력과 같은 방식) → 따로 셈
      if ((el.tagName === 'BUTTON' || el.getAttribute('role') === 'checkbox') && !el.closest('[role=tablist],[role=radiogroup]') && !el.classList.contains('cal-c') && (rc.height < 43.5 || rc.width < 43.5) && !el.classList.contains('toast-undo')) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
    }
    // 글자와 바탕 대비(본문 글자만 대략): 4.5:1 미만이면 알림
    const lum = (c) => {
      const m = c.match(/\d+(\.\d+)?/g);
      if (!m) return null;
      const [r, g, b, a] = m.map(Number);
      if (a !== undefined && a < 1) return null;
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const bgOf = (el) => {
      for (let a = el; a; a = a.parentElement) {
        const c = getComputedStyle(a).backgroundColor;
        if (c && c !== 'rgba(0, 0, 0, 0)' && !c.includes(', 0)') && !getComputedStyle(a).backgroundImage.includes('gradient')) return c;
        if (getComputedStyle(a).backgroundImage.includes('gradient')) return null;
      }
      return getComputedStyle(document.body).backgroundColor;
    };
    for (const el of document.querySelectorAll('p, span, b, h1, h2, h3, small, button')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (el.closest('.toast, [aria-hidden=true]') || getComputedStyle(el).opacity < 1 || el.closest('button:disabled')) continue;
      const fg = lum(getComputedStyle(el).color);
      const bc = bgOf(el);
      const bgL = bc ? lum(bc) : null;
      if (fg === null || bgL === null) continue;
      const ratio = (Math.max(fg, bgL) + 0.05) / (Math.min(fg, bgL) + 0.05);
      if (ratio < 4.5) out.push(`대비 ${ratio.toFixed(2)}: ${el.textContent.trim().slice(0, 14)}`);
    }
    return out;
  });
  for (const x of r) problems.push(`${name}: ${x}`);
}

// TDS SegmentedControl은 radio + label, 미리보기 대체품은 role=tab 버튼
async function seg(p, name) {
  const lab = p.locator('label', { hasText: new RegExp(`^${name}`) });
  if (await lab.count()) return lab.first().click();
  return p.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}
const shot = async (p, name, full = false) => {
  await measure(p, name);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
};
const expectText = async (p, sel, re, label) => {
  const t = (await p.locator(sel).first().textContent().catch(() => '')) ?? '';
  if (!re.test(t)) problems.push(`${label}: '${t.slice(0, 40)}'`);
};

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 처음: 안내 → 목표 → 첫 책 → 홈 (2026-12-05, 12월이라 2027 목표 미리 세우기)
    let p = await page({ w, h, dark, time: '2026-12-05T20:00:00+09:00' });
    await shot(p, `01-intro-${sfx}`);
    await p.getByRole('button', { name: '시작하기' }).click();
    await p.getByRole('radio', { name: '24권' }).click();
    await p.getByRole('button', { name: '한 권 늘리기' }).click();
    await p.getByRole('button', { name: '한 권 줄이기' }).click();
    await shot(p, `02-goal-${sfx}`);
    await expectText(p, '.setup-title', /2027년에 몇 권/, `${sfx} 12월 첫 안내는 2027 목표`);
    await p.getByRole('button', { name: '24권으로 정하기' }).click();
    await p.getByRole('button', { name: '이 책으로 시작하기' }).click();
    if (!(await p.getByRole('alert').count())) problems.push(`${sfx}: 빈 제목 오류 안 보임`);
    await p.getByPlaceholder('예: 작별하지 않는다').fill('데미안');
    await p.getByPlaceholder('예: 한강').fill('헤르만 헤세');
    await p.getByPlaceholder('예: 332').fill('240');
    await shot(p, `03-first-book-${sfx}`);
    await p.getByRole('button', { name: '이 책으로 시작하기' }).click();
    await p.waitForSelector('.hero');
    await expectText(p, '.dday-pill', /^D-27$/, `${sfx} 새해까지 D-27`);
    await shot(p, `04-home-first-${sfx}`);
    // 두 번 눌러 기록
    await p.getByRole('button', { name: '오늘 읽었어요' }).click();
    await p.waitForTimeout(250);
    await p.waitForTimeout(700);
    await shot(p, `05-log-sheet-${sfx}`);
    await p.getByRole('button', { name: '+20쪽' }).click();
    await p.waitForTimeout(250);
    await expectText(p, '.toast', /20쪽 기록했어요 · 오늘 첫 기록/, `${sfx} 기록 토스트`);
    await expectText(p, '.streak-num', /1일/, `${sfx} 연속 1일`);
    await shot(p, `06-home-logged-${sfx}`);
    await p.reload();
    await p.waitForSelector('.hero');
    await expectText(p, '.r-card .book-meta', /20 \/ 240쪽/, `${sfx} 새로고침 뒤 복원`);
    // 휴대폰 뒤로: 시트만 닫힘
    await p.getByRole('button', { name: '더 읽었어요' }).click();
    await p.waitForTimeout(200);
    await p.goBack();
    await p.waitForTimeout(600);
    if (await p.getByRole('button', { name: '기록하기' }).count()) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);
    if (!(await p.locator('.hero').count())) problems.push(`${sfx}: 뒤로 가기로 앱을 벗어남`);
    await p.context().close();

    // 2) 쓰는 중(2027-03-15 09:00)
    p = await page({ w, h, dark, seed: using, time: `${TODAY}T09:00:00+09:00` });
    await expectText(p, '.hero-line', /이 속도면 12월까지 \d+권/, `${sfx} 속도 문구`);
    await expectText(p, '.streak-num', /^9일$/, `${sfx} 9일 연속`);
    await shot(p, `07-home-${sfx}`);
    if (!dark && w === 390) await shot(p, `07b-home-full-${sfx}`, true);
    // 직접 적기(몇 쪽까지) + 오류
    await p.locator('.r-card', { hasText: '오만과 편견' }).getByRole('button', { name: '오늘 읽었어요' }).click();
    await p.locator('.log-sheet input[inputmode=numeric]').fill('50');
    await p.getByRole('button', { name: '기록하기' }).click();
    await expectText(p, '[role=alert]', /이미 92쪽까지/, `${sfx} 이미 읽은 쪽 오류`);
    await p.locator('.log-sheet input[inputmode=numeric]').fill('120');
    await p.waitForTimeout(700);
    await shot(p, `08-log-topage-${sfx}`);
    await p.getByRole('button', { name: '기록하기' }).click();
    await p.waitForTimeout(200);
    await expectText(p, '.toast', /28쪽 기록했어요/, `${sfx} 몇 쪽까지 기록`);
    // 되돌리기
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.waitForTimeout(150);
    await expectText(p, '.r-card:has-text("오만과 편견") .book-meta', /92 \/ 480쪽/, `${sfx} 되돌리기`);
    // 달력
    await p.getByRole('button', { name: /독서 달력 보기/ }).click();
    await p.waitForSelector('.cal-grid');
    await shot(p, `09-calendar-${sfx}`);
    await p.getByRole('button', { name: '이전 달' }).click();
    await p.getByRole('button', { name: /2월 24일/ }).click();
    await p.waitForTimeout(100);
    if (!dark && w === 390) await shot(p, `09b-calendar-feb-${sfx}`);
    await p.goBack();
    await p.waitForTimeout(500);
    if (!(await p.locator('.hero').count())) problems.push(`${sfx}: 달력에서 뒤로 가기 실패`);
    // 책 자세히 → 다 읽음 시트
    await p.getByRole('button', { name: '데미안 자세히 보기' }).click();
    await p.waitForSelector('.book-hero');
    await shot(p, `10-book-${sfx}`);
    await p.getByRole('button', { name: '다 읽었어요' }).click();
    await p.getByRole('radio', { name: '5점' }).click();
    await p.getByPlaceholder('예: 마지막 장에서 오래 멈췄다').fill('알을 깨고 나오는 이야기, 스무 살에 다시');
    await p.waitForTimeout(200);
    await p.waitForTimeout(700);
    await shot(p, `11-finish-${sfx}`);
    await p.getByRole('button', { name: '책장에 꽂기' }).click();
    await p.waitForTimeout(300);
    await expectText(p, '.toast', /2027년 책장에 6번째 책/, `${sfx} 다 읽음 토스트`);
    await expectText(p, '.hero-big', /^6/, `${sfx} 다 읽은 권 수 6`);
    // 서재
    await p.getByRole('button', { name: '서재' }).click();
    await seg(p, '다 읽음');
    await p.waitForTimeout(150);
    await shot(p, `12-library-${sfx}`);
    await p.goBack();
    await p.waitForTimeout(400);
    // 공유 카드
    await p.getByRole('button', { name: '책장 카드 만들기' }).click();
    await p.waitForSelector('img.shot');
    await p.waitForTimeout(200);
    await shot(p, `13-share-${sfx}`);
    if (!dark && w === 390) {
      const src = await p.locator('img.shot').getAttribute('src');
      writeFileSync(`${OUT}/card-2027.png`, Buffer.from(src.split(',')[1], 'base64'));
    }
    // 책 지우기(확인) → 되돌리기
    await p.goBack();
    await p.waitForTimeout(400);
    await p.getByRole('button', { name: '죄와 벌 자세히 보기' }).click();
    await p.getByRole('button', { name: '지우기', exact: true }).click();
    await p.waitForTimeout(150);
    if (!dark && w === 390) await p.waitForTimeout(700);
    await shot(p, `14-delete-confirm-${sfx}`);
    await p.locator('[role=dialog]').getByRole('button', { name: '지우기', exact: true }).click();
    await p.waitForTimeout(300);
    if (await p.getByRole('button', { name: '죄와 벌 자세히 보기' }).count()) problems.push(`${sfx}: 책 지우기 실패`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.waitForTimeout(150);
    if (!(await p.getByRole('button', { name: '죄와 벌 자세히 보기' }).count())) problems.push(`${sfx}: 책 지우기 되돌리기 실패`);
    await p.context().close();
  }
}

// 3) 자정 넘김: 켜 둔 채 3/15 23:59:50 → 3/16 (오늘 기록 없음 → '오늘 읽으면')
{
  const p = await page({ w: 390, h: 844, dark: false, seed: using, time: `${TODAY}T23:59:50+09:00` });
  const a = await p.textContent('.streak-line');
  await p.clock.runFor(15_000);
  await p.waitForTimeout(200);
  const z = await p.textContent('.streak-line');
  if (a !== '9일째 이어 읽고 있어요' || z !== '9일 이어 읽는 중 · 오늘 읽으면 10일') problems.push(`자정 넘김: ${a} → ${z}`);
  await p.context().close();
}
// 4) 첫 2주(1월 5일): 예측 대신 한 달 권 수
{
  const p = await page({ w: 390, h: 844, dark: false, seed: { ...using, books: [], logs: [] }, time: '2027-01-05T12:00:00+09:00' });
  await expectText(p, '.hero-line', /한 달에 2권이면 24권/, '1월 초 안내');
  await shot(p, '15-early-390');
  await p.context().close();
}
// 5) 글자 120%
{
  const p = await page({ w: 320, h: 640, dark: false, seed: using, time: `${TODAY}T09:00:00+09:00` });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await p.waitForTimeout(150);
  await shot(p, '16-font120-320', true);
  await p.context().close();
}

await b.close();
server.close();
// 스토어 스크린샷 5장(780x1688 = 390x844 2배): 실제 TDS 빌드(dist)에서 찍은 것을 assets/로 복사
if (DIST === 'dist') {
  const { copyFileSync } = await import('node:fs');
  ['07-home-390', '08-log-topage-390', '09-calendar-390', '11-finish-390', '13-share-390'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 80)) console.log(' -', x);
