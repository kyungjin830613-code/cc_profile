// 스크린샷 + 자체 QA: app 폴더에서 `npm run build`(필요하면 `npm run build:preview`) 후,
// projects/moving-checklist 에서 `node tools/shots.mjs [dist|dist-preview]`
// 360x780·390x844(2배), 밝게·어둡게. 시계는 서울 시간으로 고정.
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
const DIST = process.argv[2] || 'dist';
const OUT = DIST === 'dist' ? 'screens' : 'screens/preview';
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
const KEY = 'isa-checklist-dday.v1';
mkdirSync(OUT, { recursive: true });

const MOVE = '2027-02-27';
const profile = { moveDate: MOVE, house: 'apt', pack: 'full', tenure: 'lease' };
const DONE_BEFORE = ['quote', 'deposit-plan', 'contract-mover', 'pack-full', 'elevator', 'declutter', 'lease-report', 'bulky', 'internet'];
const using = { v: 1, profile, done: Object.fromEntries(DONE_BEFORE.map((id) => [id, '2027-02-10'])), custom: [{ id: 'c-curtain', title: '새 집 커튼 길이 재기', offset: -7 }], hidden: [] };
const after = { ...using, done: { ...using.done, gas: '2027-02-20', 'address-list': '2027-02-20', fridge: '2027-02-21', ltrf: '2027-02-24', 'fee-settle': '2027-02-24', valuables: '2027-02-24', 'day-bag': '2027-02-26', 'fridge-off': '2027-02-26', registry: '2027-02-26', meters: MOVE, walkthrough: MOVE, 'deposit-get': MOVE, damage: MOVE, 'c-curtain': '2027-02-20' } };

const problems = [];
const errors = [];
const b = await chromium.launch();

async function page({ w, h, dark, seed, time }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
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
      if (/^(P|SPAN|H1|H2|H3|B|BUTTON)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      if ((el.tagName === 'BUTTON' || el.getAttribute('role') === 'checkbox') && !el.closest('[role=tablist],[role=radiogroup]') && (rc.height < 43.5 || rc.width < 43.5) && !el.classList.contains('toast-undo')) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
    }
    return out;
  });
  for (const x of r) problems.push(`${name}: ${x}`);
}

// TDS SegmentedControl은 radio + label, 미리보기 대체품은 role=tab 버튼
async function seg(p, name) {
  const lab = p.locator('label', { hasText: new RegExp(`^${name}$`) });
  if (await lab.count()) return lab.first().click();
  return p.getByRole('tab', { name, exact: true }).click();
}

const shot = async (p, name, full = false) => {
  await measure(p, name);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
};

for (const [w, h] of [[390, 844], [360, 780]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 처음: 설정 → 만들기
    let p = await page({ w, h, dark, time: '2026-12-04T20:00:00+09:00' });
    await shot(p, `01-setup-${sfx}`);
    await p.fill('input[type=date]', MOVE);
    await seg(p, '반포장');
    await p.waitForTimeout(100);
    if (!dark) await shot(p, `01b-setup-filled-${sfx}`);
    await p.getByRole('button', { name: '체크리스트 만들기' }).click();
    await p.waitForSelector('.hero');
    await p.waitForTimeout(400);
    const dd = await p.textContent('.dday');
    if (dd !== 'D-85') problems.push(`${sfx}: D-day 표시 ${dd} (기대 D-85)`);
    await shot(p, `02-home-first-${sfx}`);
    // 체크 → 진행률 변화 → 새로고침 복원
    await p.locator('.rows .check').first().click();
    await p.waitForTimeout(150);
    const pct = await p.textContent('.prog b');
    await p.reload();
    await p.waitForSelector('.hero');
    if ((await p.textContent('.prog b')) !== pct || pct === '0%') problems.push(`${sfx}: 체크 저장·복원 실패 (${pct})`);
    await p.context().close();

    // 2) 쓰는 중: D-10
    p = await page({ w, h, dark, seed: using, time: '2027-02-17T09:00:00+09:00' });
    await shot(p, `03-home-d10-${sfx}`);
    if (!dark) await shot(p, `03b-home-d10-full-${sfx}`, true);
    // 법·제도 줄 펼치기
    await p.locator('.row-title-btn', { hasText: '전입신고하기' }).click();
    await p.locator('.row.open').scrollIntoViewIfNeeded();
    await p.evaluate(() => window.scrollBy(0, 120));
    await p.waitForTimeout(150);
    await shot(p, `04-law-${sfx}`);
    // 할 일 추가
    await p.getByRole('button', { name: '할 일 추가' }).click();
    await p.fill('input[placeholder^="예:"]', '반려식물 옮길 화분 받침 사기');
    await p.getByRole('radio', { name: 'D-3' }).click();
    await p.waitForTimeout(250);
    await shot(p, `05-add-${sfx}`);
    await p.getByRole('button', { name: '넣기' }).click();
    await p.waitForTimeout(700);
    if (!(await p.locator('.row-title', { hasText: '반려식물 옮길 화분 받침 사기' }).count())) problems.push(`${sfx}: 할 일 추가 실패`);
    // 숨기기 → 되돌리기
    const before = await p.locator('.rows .row').count();
    await p.locator('.row-title-btn', { hasText: '냉장고 음식 줄이기' }).click();
    await p.getByRole('button', { name: '우리 집엔 필요 없어요' }).click();
    await p.waitForTimeout(150);
    if ((await p.locator('.rows .row').count()) !== before - 1) problems.push(`${sfx}: 숨기기 실패`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.waitForTimeout(150);
    if ((await p.locator('.rows .row').count()) !== before) problems.push(`${sfx}: 되돌리기 실패`);
    // 남은 일 거르기
    await seg(p, '남은 일');
    await p.waitForTimeout(150);
    if (await p.locator('.rows .row.done').count()) problems.push(`${sfx}: 남은 일에 끝낸 일이 보임`);
    // 휴대폰 뒤로: 시트 닫힘
    await p.getByRole('button', { name: '할 일 추가' }).click();
    await p.waitForTimeout(150);
    await p.goBack();
    await p.waitForTimeout(800);
    if (await p.getByRole('button', { name: '넣기' }).count()) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);
    if (!(await p.locator('.hero').count())) problems.push(`${sfx}: 뒤로 가기로 앱을 벗어남`);
    await p.context().close();

    // 3) 이사 후 3일, 전입신고 아직
    p = await page({ w, h, dark, seed: after, time: '2027-03-02T09:00:00+09:00' });
    await shot(p, `06-after-${sfx}`);
    await p.getByRole('button', { name: '신고했어요' }).click();
    await p.waitForTimeout(150);
    if (await p.locator('.alert').count()) problems.push(`${sfx}: 신고했어요 눌러도 알림이 남음`);
    await p.context().close();

    // 4) 자정 넘김: 켜 둔 채 D-1 → D-Day
    if (!dark && w === 390) {
      p = await page({ w, h, dark, seed: using, time: '2027-02-26T23:59:50+09:00' });
      const d1 = await p.textContent('.dday');
      await p.clock.runFor(15_000);
      await p.waitForTimeout(200);
      const d0 = await p.textContent('.dday');
      if (d1 !== 'D-1' || d0 !== 'D-Day') problems.push(`자정 넘김: ${d1} → ${d0}`);
      await shot(p, `07-dday-${sfx}`);
      await p.context().close();
    }
  }
}

// 글자 120%
{
  const p = await page({ w: 360, h: 780, dark: false, seed: using, time: '2027-02-17T09:00:00+09:00' });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await p.waitForTimeout(150);
  await shot(p, '08-font120-360');
  await p.context().close();
}

await b.close();
server.close();
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 60)) console.log(' -', x);
