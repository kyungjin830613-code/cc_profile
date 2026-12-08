// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/fuel-log 에서 `node tools/shots.mjs [dist-preview|dist]`
// 390x844·320x640(2배), 밝게·어둡게. 기기 시간대는 LA로 둬서 '오늘'(KST) 계산도 같이 검사.
// 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·작은 탭(44px 미만)·글자 대비·금지어를 잰다.
// 결과 사진은 SHOTS_OUT(없으면 screens/)에 둔다. dist일 때 스토어 스크린샷 5장을 assets/로 복사.
// 로컬 서버는 5183 포트(다른 앱 작업과 겹치지 않게).
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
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
const OUT = (process.env.SHOTS_OUT || 'screens') + (DIST === 'dist' ? '/dist' : '');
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
await new Promise((r) => server.listen(5183, r));
const BASE = 'http://localhost:5183/';
const KEY = 'juyu-yeonbi.v1';
mkdirSync(OUT, { recursive: true });

const problems = [];
const errors = [];
const b = await chromium.launch();
const NOW = '2026-12-08T18:20:00+09:00';
const BANNED = /절약|보장|투자|수익|최저가|주유소|재테크|무조건/;

async function page({ w, h, dark, seed }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'America/Los_Angeles' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, seed]);
  const p = await c.newPage();
  const tag = `${w}${dark ? '-dark' : ''}`;
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await p.clock.install({ time: new Date(NOW) });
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
      if (/^(P|SPAN|H1|H2|H3|B|BUTTON)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      if ((el.tagName === 'BUTTON' || el.getAttribute('role') === 'checkbox') && !el.closest('[role=tablist]') && (rc.height < 43.5 || rc.width < 43.5) && !el.classList.contains('toast-undo')) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
      if (el.tagName === 'INPUT' && el.type !== 'checkbox' && rc.height < 39.5) out.push(`입력칸이 낮음 ${Math.round(rc.height)}: ${el.getAttribute('aria-label') || ''}`);
    }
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
        const cs = getComputedStyle(a);
        if (cs.backgroundImage.includes('gradient')) return null;
        const c = cs.backgroundColor;
        if (c && c !== 'rgba(0, 0, 0, 0)' && !c.includes(', 0)')) return c;
      }
      return getComputedStyle(document.body).backgroundColor;
    };
    for (const el of document.querySelectorAll('p, span, b, h1, h2, h3, small, button, em, pre, li, input')) {
      const hasText = el.tagName === 'INPUT' ? !!el.value : [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!hasText) continue;
      if (el.closest('.toast, [aria-hidden=true]') || el.closest('button:disabled')) continue;
      let op = 1;
      for (let a = el; a; a = a.parentElement) op *= Number(getComputedStyle(a).opacity);
      if (op < 1) continue;
      const fg = lum(getComputedStyle(el).color);
      const bc = bgOf(el);
      const bgL = bc ? lum(bc) : null;
      if (fg === null || bgL === null) continue;
      const ratio = (Math.max(fg, bgL) + 0.05) / (Math.min(fg, bgL) + 0.05);
      if (ratio < 4.5) out.push(`대비 ${ratio.toFixed(2)}: ${(el.value || el.textContent).trim().slice(0, 14)}`);
    }
    return out;
  });
  for (const x of r) problems.push(`${name}: ${x}`);
  const txt = await p.evaluate(() => document.body.innerText);
  const bad = txt.match(BANNED);
  if (bad) problems.push(`${name}: 금지어 '${bad[0]}'`);
}

// TDS SegmentedControl은 radio + label, 미리보기 대체품은 role=tab 버튼
async function seg(p, name, scope = p) {
  const lab = scope.locator('label', { hasText: new RegExp(`^${name.replace(/[()]/g, '\\$&')}$`) });
  if (await lab.count()) return lab.first().click();
  return scope.getByRole('tab', { name }).click();
}
const shot = async (p, name, full = false) => {
  await measure(p, name);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
};
const textOf = async (loc) => ((await loc.first().textContent({ timeout: 2000 }).catch(() => '')) ?? '').trim();
const expectText = async (p, sel, re, label) => {
  const t = await textOf(typeof sel === 'string' ? p.locator(sel) : sel);
  if (!re.test(t)) problems.push(`${label}: '${t.slice(0, 90)}'`);
};
const dialog = (p) => p.locator('[role=dialog]').last();
const stored = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const blur = async (p) => {
  await p.locator('.bar h1, .top').first().click({ position: { x: 2, y: 2 } }).catch(() => {});
  await p.waitForTimeout(80);
};
const field = (p, label) => p.getByLabel(label).first();
async function type(p, label, v) {
  await field(p, label).fill('');
  await field(p, label).click();
  await field(p, label).pressSequentially(v, { delay: 3 });
}
const cta = (p, name) => p.locator('.cta-bar').getByRole('button', { name });
const toastHas = (p, re, label) => expectText(p, '.toast', re, label);
const waitToastGone = async (p) => {
  await p.clock.runFor(4500);
  await p.waitForTimeout(150);
};
const scrollTo = async (p, sel, off = 70) => {
  await p.locator(sel).first().evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o), off);
  await p.waitForTimeout(250);
};

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // ── A. 직접 쓰는 흐름 ──
    const p = await page({ w, h, dark });
    await expectText(p, '.intro-title', /진짜 연비가 보여요/, `${sfx} 첫 화면`);
    await shot(p, `01-start-${sfx}`);
    await p.getByRole('button', { name: '출퇴근 차' }).click();
    // '시작하기' 빠르게 세 번 → 차는 하나
    await p.getByRole('button', { name: '시작하기' }).evaluate((el) => { for (let k = 0; k < 3; k++) el.click(); });
    await p.waitForSelector('.car-btn');
    if ((await stored(p))?.cars?.length !== 1) problems.push(`${sfx}: 시작하기 연타로 차 ${(await stored(p))?.cars?.length}대`);
    await expectText(p, '.car-btn b', /^출퇴근 차$/, `${sfx} 차 이름`);
    await expectText(p, '.empty-title', /첫 주유를 기록해 보세요/, `${sfx} 빈 홈`);

    // 1) 첫 기록: 누적 12,000km · 40L · 1,700원 → 금액 자동
    await cta(p, '주유 기록하기').click();
    await p.waitForSelector('.form');
    await type(p, '계기판 누적 주행거리', '12000');
    await type(p, '주유량', '40');
    await type(p, '단가', '1700');
    await blur(p);
    await expectText(p, '.auto-line', /금액 68,000원/, `${sfx} 금액 자동`);
    if ((await field(p, '계기판 누적 주행거리').inputValue()) !== '12,000') problems.push(`${sfx}: 주행거리 쉼표 다듬기`);
    await cta(p, '저장하기').click();
    await p.waitForSelector('.car-btn');
    await toastHas(p, /저장했어요/, `${sfx} 첫 저장`);
    await expectText(p, '.eff-wait', /출발점이 생겼어요/, `${sfx} 출발점 안내`);

    // 2) 주행거리가 줄면 막힘 → 고쳐서 부분 주유(금액+단가 → 주유량)
    await cta(p, '주유 기록하기').click();
    await p.waitForSelector('.form');
    await expectText(p, '.form .hint', /앞 기록: 12,000km/, `${sfx} 앞 기록 안내`);
    await type(p, '계기판 누적 주행거리', '11500');
    await type(p, '금액', '30000');
    await type(p, '단가', '1700');
    await blur(p);
    await cta(p, '저장하기').click();
    await p.waitForTimeout(150);
    await expectText(p, '.field.bad .err', /앞 기록\(12,000km\)보다 커야 해요/, `${sfx} 주행거리 줄어듦 막기`);
    if ((await stored(p)).entries.length !== 1) problems.push(`${sfx}: 줄어든 주행거리가 저장됨`);
    await type(p, '계기판 누적 주행거리', '12480');
    await p.getByRole('radio', { name: '조금만(부분)' }).click();
    await blur(p);
    await expectText(p, '.auto-line', /주유량 17.65L/, `${sfx} 주유량 자동`);
    await cta(p, '저장하기').click();
    await p.waitForSelector('.car-btn');
    await expectText(p, '.eff-wait', /출발점/, `${sfx} 부분 주유 뒤 아직 연비 없음`);

    // 3) 가득 주유 → 부분 포함 연비 (600km ÷ 47.65L = 12.6)
    await cta(p, '주유 기록하기').click();
    await p.waitForSelector('.form');
    await type(p, '계기판 누적 주행거리', '12600');
    await type(p, '주유량', '30');
    await type(p, '금액', '51000');
    await blur(p);
    await expectText(p, '.auto-line', /단가 1,700원\/L/, `${sfx} 단가 자동`);
    await cta(p, '저장하기').click();
    await p.waitForSelector('.car-btn');
    await toastHas(p, /이번 구간 연비 12.6km\/L/, `${sfx} 구간 연비 토스트`);
    await expectText(p, '.eff .big', /^12.6km\/L$/, `${sfx} 최근 연비`);
    await expectText(p, '.eff-sub', /부분 주유 1번 포함/, `${sfx} 부분 포함 표시`);
    await expectText(p, '.stat2', /12.6km\/L.*135원/, `${sfx} 평균·1km당`);
    await expectText(p, '.big.money', /^149,000원$/, `${sfx} 이번 달 주유비`);

    // 4) 셋 다 넣었는데 안 맞음 → 알림, 뒤로 가기로 나가면 저장 안 됨
    await cta(p, '주유 기록하기').click();
    await p.waitForSelector('.form');
    await type(p, '주유량', '40');
    await type(p, '금액', '80000');
    await type(p, '단가', '1700');
    await blur(p);
    await expectText(p, '.err-box', /금액과 달라요/, `${sfx} 세 값 안 맞음`);
    await type(p, '금액', '글자abc');
    if ((await field(p, '금액').inputValue()) !== '') problems.push(`${sfx}: 금액 칸에 글자가 들어감`);
    await p.goBack();
    await p.waitForTimeout(300);
    if (!(await p.locator('.car-btn').count())) problems.push(`${sfx}: 뒤로 가기로 홈에 안 감`);
    if ((await stored(p)).entries.length !== 3) problems.push(`${sfx}: 뒤로 가기 뒤 기록 ${(await stored(p)).entries.length}개`);

    // 5) 저장 연타 → 한 번만
    await cta(p, '주유 기록하기').click();
    await p.waitForSelector('.form');
    await type(p, '계기판 누적 주행거리', '13,150');
    await type(p, '주유량', '45');
    await type(p, '단가', '1,680');
    await blur(p);
    await cta(p, '저장하기').evaluate((el) => { for (let k = 0; k < 4; k++) el.click(); });
    await p.waitForTimeout(300);
    if ((await stored(p)).entries.length !== 4) problems.push(`${sfx}: 저장 연타로 기록 ${(await stored(p)).entries.length}개`);
    await top(p);
    await waitToastGone(p);
    await shot(p, `02-home-own-${sfx}`);

    // 6) 전체 기록 → 고치기 → 지우기·되돌리기
    await p.getByRole('button', { name: /전체 기록/ }).click();
    await p.waitForSelector('.month-group');
    await expectText(p, '.rec-note', /./, `${sfx} 기록 상태 글`);
    if ((await p.locator('.month-group .rec').count()) !== 4) problems.push(`${sfx}: 기록 목록 ${await p.locator('.month-group .rec').count()}개`);
    await expectText(p, p.locator('.rec').filter({ hasText: '부분' }).locator('.rec-note'), /다음 가득 주유 때/, `${sfx} 부분 주유 안내`);
    await shot(p, `03-log-own-${sfx}`);
    await p.locator('.rec-main').first().click();
    await p.waitForSelector('.form');
    await expectText(p, '.bar h1', /기록 고치기/, `${sfx} 고치기 화면`);
    await field(p, '메모').fill('고속도로 위주');
    await blur(p);
    await cta(p, '고치기').click();
    await p.waitForTimeout(250);
    await toastHas(p, /고쳤어요|저장했어요/, `${sfx} 고친 토스트`);
    if ((await stored(p)).entries.find((e) => e.memo === '고속도로 위주') === undefined) problems.push(`${sfx}: 메모 고치기 안 됨`);
    await waitToastGone(p);
    await p.getByRole('button', { name: /전체 기록/ }).click();
    await p.locator('.rec-main').first().click();
    await p.getByRole('button', { name: '이 기록 지우기' }).click();
    await p.waitForTimeout(200);
    if ((await stored(p)).entries.length !== 3) problems.push(`${sfx}: 지우기`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.waitForTimeout(200);
    if ((await stored(p)).entries.length !== 4) problems.push(`${sfx}: 지우기 되돌리기`);
    // 휴대폰 뒤로 가기: 기록 화면 → 홈
    await p.goBack();
    await p.waitForTimeout(300);
    if (!(await p.locator('.car-btn').count())) problems.push(`${sfx}: 기록 화면에서 뒤로 가기`);

    // 7) 새로고침 뒤 그대로
    await p.reload();
    await p.waitForSelector('.car-btn');
    await expectText(p, '.eff .big', /km\/L/, `${sfx} 새로고침 복원`);

    // 8) 두 번째 차(전기) → kWh, 지우기·되돌리기
    await p.locator('.car-btn').click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('button', { name: '차 더하기' }).click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('button', { name: '우리 차' }).click();
    await dialog(p).getByRole('radio', { name: '전기' }).click();
    await dialog(p).getByRole('button', { name: '더하기', exact: true }).click();
    await p.waitForTimeout(300);
    await expectText(p, '.car-btn', /우리 차.*전기/, `${sfx} 새 차로 바뀜`);
    await cta(p, '주유 기록하기').click();
    await p.waitForSelector('.form');
    await expectText(p, '.fields.three', /주유량\(kWh\)/, `${sfx} 전기차 kWh`);
    await p.goBack();
    await p.waitForTimeout(300);
    await p.locator('.car-btn').click();
    await p.waitForTimeout(400);
    if ((await dialog(p).locator('.car-list li').count()) !== 2) problems.push(`${sfx}: 차 목록 2대`);
    await dialog(p).getByRole('button', { name: '우리 차 고치기' }).click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('button', { name: '이 차와 기록 지우기' }).click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('button', { name: '지우기', exact: true }).click();
    await p.waitForTimeout(300);
    await expectText(p, '.car-btn b', /출퇴근 차/, `${sfx} 차 지운 뒤`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.waitForTimeout(200);
    if ((await stored(p)).cars.length !== 2) problems.push(`${sfx}: 차 되돌리기`);

    // 9) 정비 메모
    await p.locator('.car-btn').click();
    await p.waitForTimeout(400);
    await dialog(p).locator('.car-pick').first().click();
    await p.waitForTimeout(300);
    await p.getByRole('button', { name: '정비 메모' }).click();
    await expectText(p, '.empty-title', /정비 메모가 없어요/, `${sfx} 정비 빈 화면`);
    await cta(p, '정비 메모 남기기').click();
    await p.waitForTimeout(400);
    if ((await dialog(p).getByLabel('바꾼 때 주행거리').inputValue()) !== '13,150') problems.push(`${sfx}: 정비 km 기본값 '${await dialog(p).getByLabel('바꾼 때 주행거리').inputValue()}'`);
    await dialog(p).getByLabel('바꾼 때 주행거리').fill('4,000');
    await dialog(p).getByRole('button', { name: '남기기' }).click();
    await p.waitForTimeout(300);
    await expectText(p, '.due-list', /엔진오일: 교체까지 850km 남았어요/, `${sfx} 다음 교체`);
    await p.goBack();
    await p.waitForTimeout(300);
    await expectText(p, '.due-banner', /엔진오일: 교체까지 850km/, `${sfx} 홈 정비 안내`);

    // 10) 달 요약 공유 → 복사, 기록 내보내기
    await p.getByRole('button', { name: '달 요약 보내기' }).click();
    await p.waitForTimeout(400);
    await expectText(p, '.share-preview', /^\[출퇴근 차\] 12월 주유 기록/, `${sfx} 공유 글`);
    await dialog(p).getByRole('button', { name: '글만 복사하기' }).click();
    await p.waitForTimeout(300);
    await toastHas(p, /요약 글을 복사했어요/, `${sfx} 요약 복사`);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    if (!clip.includes('직접 입력한 기록으로 계산했어요')) problems.push(`${sfx}: 클립보드 '${clip.slice(0, 30)}'`);
    await waitToastGone(p);
    await p.getByRole('button', { name: /전체 기록/ }).click();
    await p.getByRole('button', { name: '기록을 글로 복사(표)' }).click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('button', { name: '복사하기' }).click();
    await p.waitForTimeout(300);
    const csv = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    if (!csv.startsWith('날짜,차,누적 주행거리') || csv.split('\n').length !== 5) problems.push(`${sfx}: CSV '${csv.slice(0, 40)}' ${csv.split('\n').length}줄`);
    await p.context().close();

    // ── B. 예시 기록(스토어용 화면) ──
    const q = await page({ w, h, dark });
    await q.getByRole('button', { name: '예시 기록으로 둘러보기' }).evaluate((el) => { el.click(); el.click(); });
    await q.waitForSelector('.eff');
    if ((await stored(q)).entries.length !== 10) problems.push(`${sfx}: 예시 연타 ${(await stored(q)).entries.length}개`);
    await expectText(q, '.due-banner', /엔진오일: 교체까지 550km/, `${sfx} 예시 정비 안내`);
    await waitToastGone(q);
    await shot(q, `04-home-${sfx}`);
    await scrollTo(q, '[aria-label="달별 주유비"]', 12);
    await shot(q, `05-charts-${sfx}`);
    await scrollTo(q, '[aria-label="다음 주유까지 예상 비용"]', 12);
    await q.getByRole('button', { name: '800km', exact: true }).click();
    await expectText(q, '.fc', /약 .*원 · .*L/, `${sfx} 예상 비용`);
    await field(q, '앞으로 달릴 거리').fill('99999');
    await expectText(q, '[aria-label="다음 주유까지 예상 비용"] .err', /1~20,000km/, `${sfx} 예상 거리 한도`);
    await q.getByRole('button', { name: '500km', exact: true }).click();
    await shot(q, `06-forecast-${sfx}`);
    // 기록 넣는 화면(예시 차: 지난 단가 넣기)
    await cta(q, '주유 기록하기').click();
    await q.waitForSelector('.form');
    await type(q, '계기판 누적 주행거리', '46890');
    await type(q, '금액', '70000');
    await blur(q);
    await q.getByRole('button', { name: /지난 단가 .* 넣기/ }).click();
    await expectText(q, '.auto-line', /주유량 42.04L/, `${sfx} 지난 단가로 주유량`);
    await top(q);
    await shot(q, `07-entry-${sfx}`);
    await q.goBack();
    await q.waitForTimeout(300);
    await q.getByRole('button', { name: /전체 기록/ }).click();
    await q.waitForSelector('.month-group');
    await shot(q, `08-log-${sfx}`);
    await q.goBack();
    await q.waitForTimeout(300);
    await q.getByRole('button', { name: '달 요약 보내기' }).click();
    await q.waitForTimeout(500);
    await seg(q, '지난달(11월)', dialog(q));
    await q.waitForTimeout(200);
    await expectText(q, '.share-preview', /11월 주유 기록[\s\S]*주유 3번/, `${sfx} 지난달 요약`);
    await shot(q, `09-share-${sfx}`);
    await q.context().close();
  }
}

async function top(p) {
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
}

// 11) 깨진 저장값 → 첫 화면 + 백업
{
  const p = await page({ w: 390, h: 844, dark: false, seed: '{broken' });
  if (!(await p.locator('.intro').count())) problems.push('깨진 값에서 첫 화면 아님');
  const bk = await p.evaluate(() => localStorage.getItem('juyu-yeonbi.backup'));
  if (bk !== '{broken') problems.push(`백업 ${bk}`);
  await p.context().close();
}
// 12) 글자 120% (320)
{
  const p = await page({ w: 320, h: 640, dark: false });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await shot(p, '10-font120-start-320', true);
  await p.getByRole('button', { name: '예시 기록으로 둘러보기' }).click();
  await p.waitForSelector('.eff');
  await waitToastGone(p);
  await shot(p, '11-font120-home-320', true);
  await cta(p, '주유 기록하기').click();
  await p.waitForSelector('.form');
  await type(p, '주유량', '40');
  await type(p, '단가', '1700');
  await blur(p);
  await shot(p, '12-font120-entry-320', true);
  await p.context().close();
}

await b.close();
server.close();
if (DIST === 'dist') {
  ['04-home-390', '07-entry-390', '05-charts-390', '08-log-390', '09-share-390'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 100)) console.log(' -', x);
