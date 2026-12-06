// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/chore-rotation 에서 `node tools/shots.mjs [dist-preview|dist]`
// 390x844·320x640(2배), 밝게·어둡게. 시계는 서울 시간으로 고정(기기 시간대는 일부러 LA로 둬서 KST 계산을 같이 검사).
// 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·작은 탭(44px 미만)·글자 대비를 잰다.
// 결과 사진은 SHOTS_OUT(없으면 screens/)에 둔다. dist일 때 스토어 스크린샷 5장을 assets/로 복사.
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
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const KEY = 'jibanil-dangbeon.v1';
mkdirSync(OUT, { recursive: true });

const problems = [];
const errors = [];
const b = await chromium.launch();

async function page({ w, h, dark, time, seed }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'America/Los_Angeles' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, seed]);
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
      if (/^(P|SPAN|H1|H2|H3|B|BUTTON)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      // 요일 고르기(7칸)는 좁은 화면에서 폭이 44px보다 작다(높이는 44px, 토스 달력과 같은 방식) → 따로 셈
      if ((el.tagName === 'BUTTON' || el.getAttribute('role') === 'checkbox') && !el.closest('[role=tablist],[role=radiogroup]:not(.pick-list),.day-pick') && (rc.height < 43.5 || rc.width < 43.5) && !el.classList.contains('toast-undo')) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
      if (el.closest('.day-pick') && el.tagName === 'BUTTON' && (rc.height < 43.5 || rc.width < 32)) out.push(`요일 칸이 너무 작음 ${Math.round(rc.width)}x${Math.round(rc.height)}`);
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
    for (const el of document.querySelectorAll('p, span, b, h1, h2, h3, small, button, th, td, em, pre, li')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (el.closest('.toast, [aria-hidden=true]') || el.closest('button:disabled')) continue;
      let op = 1;
      for (let a = el; a; a = a.parentElement) op *= Number(getComputedStyle(a).opacity);
      if (op < 1) continue;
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
async function seg(p, name, scope = p) {
  const lab = scope.locator('label', { hasText: new RegExp(`^${name}$`) });
  if (await lab.count()) return lab.first().click();
  return scope.getByRole('tab', { name: new RegExp(`^${name}$`) }).click();
}
const shot = async (p, name, full = false) => {
  await measure(p, name);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
};
const expectText = async (p, sel, re, label) => {
  const t = (await p.locator(sel).first().textContent({ timeout: 2000 }).catch(() => '')) ?? '';
  if (!re.test(t)) problems.push(`${label}: '${t.slice(0, 60)}'`);
};
const dialog = (p) => p.locator('[role=dialog]').last();
const closeSheet = async (p) => {
  await p.goBack();
  await p.waitForTimeout(500);
};
/** 오늘 화면의 안 한 칸을 n개(없으면 모두) 누른다 */
async function checkSome(p, n = Infinity) {
  for (let i = 0; i < n; i++) {
    const box = p.locator('.check[aria-checked=false]').first();
    if (!(await box.count())) break;
    await box.click();
    await p.waitForTimeout(60);
  }
}
async function setTime(p, iso) {
  await p.clock.setSystemTime(new Date(iso));
  await p.reload();
  await p.waitForSelector('.app:not(.boot)');
  await p.waitForTimeout(250);
}

const MON = '2026-12-07T08:00:00+09:00';
const THU = '2026-12-10T19:30:00+09:00';

/** 4인 가족으로 시작 → 첫째 목요일 쉬기(학원) → 월~수 다 하고 목요일 2개 */
async function familyWeek(p, sfx, record) {
  await p.getByRole('button', { name: /4인 가족/ }).click();
  await p.waitForSelector('.person');
  await expectText(p, '.toast', /이번 주 당번표를 만들었어요/, `${sfx} 시작 토스트`);
  const persons = await p.locator('.person h2').allTextContents();
  if (persons.join() !== '엄마,아빠,첫째,둘째') problems.push(`${sfx}: 식구 ${persons.join()}`);
  // 식구·집안일 → 첫째 수요일 쉬기
  await p.getByRole('button', { name: '식구·집안일 고치기' }).click();
  await p.waitForSelector('.bar');
  await p.getByRole('button', { name: /^첫째/ }).click();
  await p.waitForTimeout(500);
  await dialog(p).getByRole('checkbox', { name: '목요일 쉬어요' }).click();
  if (record) await shot(p, `07-member-${sfx}`);
  await dialog(p).getByRole('button', { name: '저장하기' }).click();
  await p.waitForTimeout(300);
  await expectText(p, '.row-text', /엄마/, `${sfx} 관리 목록`);
  if ((await p.locator('.row', { hasText: '첫째' }).textContent()).indexOf('목 쉬어요') < 0) problems.push(`${sfx}: 쉬는 요일 표시`);
  await p.goBack(); // 휴대폰 뒤로 → 홈
  await p.waitForTimeout(500);
  if (!(await p.locator('.person').count())) problems.push(`${sfx}: 관리에서 뒤로 가기 실패`);
  await checkSome(p);
  await expectText(p, '.summary-line', /오늘 집안일이 모두 끝났어요/, `${sfx} 월요일 다 함`);
  for (const d of ['2026-12-08T21:00:00+09:00', '2026-12-09T21:00:00+09:00']) {
    await setTime(p, d);
    await checkSome(p);
  }
  await setTime(p, THU);
  await checkSome(p, 2);
  await p.waitForTimeout(1000);
}

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 첫 화면
    const p = await page({ w, h, dark, time: MON });
    await expectText(p, '.intro h1', /우리집 집안일, 돌아가며 공평하게/, `${sfx} 첫 화면`);
    if ((await p.locator('.tpl').count()) !== 3) problems.push(`${sfx}: 틀 3개`);
    await shot(p, `01-start-${sfx}`);
    await familyWeek(p, sfx, !dark);

    // 2) 오늘(수요일 저녁)
    await expectText(p, '.date-line', /^12월 10일 목요일$/, `${sfx} 오늘 날짜(LA 기기에서도 KST)`);
    await expectText(p, '.summary-line', /오늘 할 일 \d+개 중 2개 했어요/, `${sfx} 진행 문구`);
    const kid = p.locator('.person', { hasText: '첫째' });
    await expectText(kid, '.tag', /오늘 쉬는 날/, `${sfx} 쉬는 날 표시`);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.clock.runFor(4500); // 토스트가 사라진 뒤 찍는다
    await p.waitForTimeout(300);
    await shot(p, `02-today-${sfx}`);
    if (!dark && w === 390) await shot(p, `02b-today-full-${sfx}`, true);
    // 했어요 → 축하 → 되돌리기
    const box = p.locator('.check[aria-checked=false]').first();
    const label = await box.getAttribute('aria-label');
    await box.click();
    await p.waitForTimeout(120);
    if (!(await p.locator('.task.pop').count())) problems.push(`${sfx}: 축하 움직임 없음`);
    if ((await p.getByRole('checkbox', { name: label }).getAttribute('aria-checked')) !== 'true') problems.push(`${sfx}: 했어요 표시`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    if ((await p.getByRole('checkbox', { name: label }).getAttribute('aria-checked')) !== 'false') problems.push(`${sfx}: 되돌리기 실패`);
    // 새로고침 뒤 복원
    await p.reload();
    await p.waitForSelector('.summary');
    await expectText(p, '.summary-line', /중 2개 했어요/, `${sfx} 새로고침 복원`);

    // 3) 한 주 표
    await seg(p, '주간 표');
    await p.waitForSelector('.grid');
    await expectText(p, '.week-nav', /이번 주12월 7일 ~ 13일/, `${sfx} 주 범위`);
    await expectText(p, '.fair-head .tag', /고르게 나눴어요|조금 차이 나요/, `${sfx} 고르게`);
    const wedKid = await p.locator('tr', { hasText: '오늘' }).locator('td').nth(2).locator('.chip').count();
    if (wedKid) problems.push(`${sfx}: 쉬는 요일(첫째 목)에 칸이 있음`);
    await shot(p, `03-week-${sfx}`);
    if (!dark && w === 390) await shot(p, `03b-week-full-${sfx}`, true);
    // 칸 눌러 바꾸기
    const chip = p.locator('tr.today .chip:not(.done)').first();
    const chipLabel = await chip.getAttribute('aria-label');
    await chip.click();
    await p.waitForTimeout(500);
    await expectText(p, '[role=dialog] .sheet-sub', /누가 할까요/, `${sfx} 바꾸기 시트`);
    await shot(p, `04-swap-${sfx}`);
    await closeSheet(p);
    if (await p.locator('[role=dialog]').count()) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);
    if (!(await p.locator('.grid').count())) problems.push(`${sfx}: 시트 뒤로 가기로 표를 벗어남`);
    await p.getByRole('button', { name: chipLabel }).click();
    await p.waitForTimeout(400);
    const other = dialog(p).locator('.pick[aria-checked=false]').first();
    const otherName = (await other.locator('b').textContent()).trim();
    await other.click();
    await p.waitForTimeout(200);
    await expectText(p, '.toast', new RegExp(`${otherName}에게 맡겼어요`), `${sfx} 바꾸기 토스트`);
    // 다시 나누기(한 일은 그대로)
    const doneBefore = await p.locator('.chip.done').count();
    await p.getByRole('button', { name: /남은 날 다시 나누기/ }).click();
    await p.waitForTimeout(200);
    if ((await p.locator('.chip.done').count()) !== doneBefore) problems.push(`${sfx}: 다시 나누기 뒤 한 일 수가 바뀜`);
    await expectText(p, '.toast', /남은 날을 다시 나눴어요/, `${sfx} 다시 나누기 토스트`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.waitForTimeout(800);

    // 4) 공유
    await p.getByRole('button', { name: /가족에게 이번 주 표 보내기/ }).click();
    await p.waitForTimeout(600);
    await expectText(p, '.share-preview', /^이번 주 집안일 당번표 \(12월 7일 ~ 13일\)/, `${sfx} 공유 글`);
    await shot(p, `05-share-${sfx}`);
    await seg(p, '사람별로', dialog(p));
    await p.waitForTimeout(150);
    await expectText(p, '.share-preview', /\[엄마\]/, `${sfx} 사람별 글`);
    await dialog(p).getByRole('button', { name: '글만 복사하기' }).click();
    await p.waitForTimeout(300);
    await expectText(p, '.toast', /글을 복사했어요/, `${sfx} 복사 토스트`);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    if (!clip.startsWith('이번 주 집안일 당번표')) problems.push(`${sfx}: 클립보드 '${clip.slice(0, 20)}'`);
    await p.waitForTimeout(300);

    // 5) 다음 주
    await p.getByRole('button', { name: '다음 주 보기' }).click();
    await p.waitForTimeout(300);
    await expectText(p, '.week-nav', /다음 주12월 14일 ~ 20일/, `${sfx} 다음 주`);
    if ((await p.locator('.chip').count()) < 20) problems.push(`${sfx}: 다음 주 표가 비었음`);
    if (!dark && w === 390) await shot(p, `06-next-week-${sfx}`);
    await p.getByRole('button', { name: '이번 주 보기' }).click();

    // 6) 집안일 더하기(제안 → 매월 31일 → 힘듦)
    await seg(p, '오늘');
    await p.getByRole('button', { name: '식구·집안일 고치기' }).click();
    await p.waitForSelector('.bar');
    if (!dark) await shot(p, `08-manage-${sfx}`, w === 390);
    await p.getByRole('button', { name: /집안일 더하기/ }).click();
    await p.waitForTimeout(500);
    await dialog(p).getByRole('button', { name: '이불 빨래' }).click();
    await dialog(p).getByRole('radio', { name: '매월' }).click();
    for (let i = 0; i < 30; i++) await dialog(p).getByRole('button', { name: '매월 며칠 늘리기' }).click();
    await expectText(p, '.freq-sum', /매월 31일\(없으면 말일\)/, `${sfx} 매월 31일 안내`);
    if (!dark) await shot(p, `09-chore-${sfx}`);
    await dialog(p).getByRole('button', { name: '집안일 더하기' }).click();
    await p.waitForTimeout(300);
    await expectText(p, '.toast', /이불 빨래을\(를\) 더했어요/, `${sfx} 집안일 더함`);
    if (!(await p.locator('.row', { hasText: '매월 31일' }).count())) problems.push(`${sfx}: 새 집안일 목록`);
    // 긴 이름 식구 더하기(8자)
    await p.getByRole('button', { name: /식구 더하기/ }).click();
    await p.waitForTimeout(500);
    await dialog(p).locator('input').fill('할머니할아버지손님여러분');
    if ((await dialog(p).locator('input').inputValue()) !== '할머니할아버지손') problems.push(`${sfx}: 이름 8자 제한`);
    await dialog(p).getByRole('button', { name: '식구 더하기' }).last().click();
    await p.waitForTimeout(300);
    await p.goBack();
    await p.waitForTimeout(500);
    await seg(p, '주간 표');
    await p.waitForTimeout(300);
    if ((await p.locator('.grid thead th').count()) !== 6) problems.push(`${sfx}: 식구 5명 표 머리`);
    if ((await p.locator('.fair-num').last().textContent()).trim().startsWith('0')) problems.push(`${sfx}: 새 식구가 남은 날 몫을 못 받음`);
    await shot(p, `10-week-5people-${sfx}`);

    // 7) 처음부터(지우기 → 되돌리기)
    await p.getByRole('button', { name: '식구·집안일 고치기' }).click();
    await p.getByRole('button', { name: '처음부터 다시 시작' }).click();
    await p.waitForTimeout(500);
    await dialog(p).getByRole('button', { name: '모두 지우고 처음으로' }).click();
    await p.waitForTimeout(300);
    if (!(await p.locator('.intro').count())) problems.push(`${sfx}: 지운 뒤 첫 화면 아님`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.waitForTimeout(300);
    if ((await p.locator('.person').count()) !== 5) problems.push(`${sfx}: 지우기 되돌리기`);
    await p.context().close();
  }
}

// 8) 일요일 밤 → 월요일 0시: 켜 둔 채로 새 주 표
{
  const p = await page({ w: 390, h: 844, dark: false, time: '2026-12-13T23:59:50+09:00' });
  await p.getByRole('button', { name: /둘이 살아요/ }).click();
  await p.waitForSelector('.person');
  await expectText(p, '.date-line', /12월 13일 일요일/, '일요일');
  await p.clock.runFor(15_000);
  await p.waitForTimeout(300);
  await expectText(p, '.date-line', /12월 14일 월요일/, '자정 넘김');
  await seg(p, '주간 표');
  await expectText(p, '.week-nav', /12월 14일 ~ 20일/, '새 주 표');
  const stored = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).plans.map((x) => x.weekStart), KEY);
  if (stored.join() !== '2026-12-07,2026-12-14,2026-12-21') problems.push(`새 주 저장 ${stored.join()}`);
  await p.context().close();
}
// 9) 직접 만들기 → 집안일 없음 빈 화면
{
  const p = await page({ w: 320, h: 640, dark: false, time: MON });
  await p.getByRole('button', { name: '처음부터 직접 만들기' }).click();
  await p.waitForSelector('.bar');
  await expectText(p, '.empty-line', /아직 집안일이 없어요/, '직접 만들기 빈 목록');
  await p.goBack();
  await p.waitForTimeout(500);
  await expectText(p, '.empty .empty-title', /아직 집안일이 없어요/, '오늘 빈 화면');
  await shot(p, '11-empty-320');
  await p.context().close();
}
// 10) 깨진 저장값 → 첫 화면 + 백업
{
  const p = await page({ w: 390, h: 844, dark: false, time: MON, seed: '{broken' });
  if (!(await p.locator('.intro').count())) problems.push('깨진 값에서 첫 화면 아님');
  const bk = await p.evaluate(() => localStorage.getItem('jibanil-dangbeon.backup'));
  if (bk !== '{broken') problems.push(`백업 ${bk}`);
  await p.context().close();
}
// 11) 글자 120% (320)
{
  const p = await page({ w: 320, h: 640, dark: false, time: THU });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await p.getByRole('button', { name: /룸메이트 3명/ }).click();
  await p.waitForSelector('.person');
  await shot(p, '12-font120-today-320', true);
  await seg(p, '주간 표');
  await p.waitForTimeout(200);
  await shot(p, '13-font120-week-320', true);
  await p.context().close();
}

await b.close();
server.close();
if (DIST === 'dist') {
  ['02-today-390', '03-week-390', '04-swap-390', '05-share-390', '01-start-390'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 80)) console.log(' -', x);
