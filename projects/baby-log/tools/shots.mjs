// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/baby-log 에서 `node tools/shots.mjs [dist-preview|dist]`
// 390x844·320x640(2배), 밝게·어둡게. 기기 시간대는 서울, 자정 넘김·LA 시간대는 따로 검사.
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
const KEY = 'agi-haru-girok.v1';
mkdirSync(OUT, { recursive: true });

const problems = [];
const errors = [];
const b = await chromium.launch();
const NOW = '2026-12-08T18:20:00+09:00';
const K = (s) => new Date(`2026-12-${s}:00+09:00`).getTime();
const MIN = 60000;

// 예시 하루(콩이): 오늘 + 지난 6일(7일 막대용)
function seedData() {
  const e = [];
  let n = 0;
  const add = (x) => e.push({ id: `s${++n}`, baby: 'b1', ...x });
  const today = [
    { kind: 'sleep', at: K('07T23:10'), end: K('08T05:40') },
    { kind: 'breast', at: K('08T00:40'), l: 12 * MIN, r: 8 * MIN, side: 'R', end: K('08T01:02') },
    { kind: 'diaper', at: K('08T01:10'), diaper: 'pee' },
    { kind: 'formula', at: K('08T03:30'), ml: 100 },
    { kind: 'diaper', at: K('08T03:50'), diaper: 'both' },
    { kind: 'breast', at: K('08T06:20'), l: 10 * MIN, r: 0, side: 'L', end: K('08T06:31') },
    { kind: 'diaper', at: K('08T07:00'), diaper: 'poo' },
    { kind: 'sleep', at: K('08T08:30'), end: K('08T10:10') },
    { kind: 'pumped', at: K('08T10:30'), ml: 80 },
    { kind: 'food', at: K('08T11:00'), note: '쌀미음 반 그릇' },
    { kind: 'formula', at: K('08T13:20'), ml: 120 },
    { kind: 'diaper', at: K('08T13:40'), diaper: 'pee' },
    { kind: 'sleep', at: K('08T14:00'), end: K('08T15:30') },
    { kind: 'breast', at: K('08T16:00'), l: 9 * MIN, r: 11 * MIN, side: 'R', end: K('08T16:21') },
    { kind: 'diaper', at: K('08T16:20'), diaper: 'pee' },
  ];
  today.forEach(add);
  // 지난 6일: 날마다 조금씩 다르게
  for (let d = 1; d <= 6; d++) {
    const day = new Date(K('08T00:00') - d * 86400000);
    const at = (h, m = 0) => day.getTime() + h * 3600000 + m * MIN;
    const feeds = 6 + ((d * 3) % 4);
    for (let i = 0; i < feeds; i++) add(i % 2 ? { kind: 'formula', at: at(1 + i * 2, 10), ml: 90 + ((d + i) % 4) * 10 } : { kind: 'breast', at: at(1 + i * 2), l: 10 * MIN, r: 8 * MIN, side: 'L', end: at(1 + i * 2, 20) });
    for (let i = 0; i < 5 + (d % 3); i++) add({ kind: 'diaper', at: at(2 + i * 4, 5), diaper: i % 3 === 1 ? 'poo' : 'pee' });
    add({ kind: 'sleep', at: at(9), end: at(10, 20 + d * 5) });
    add({ kind: 'sleep', at: at(13), end: at(15, d * 7) });
    add({ kind: 'sleep', at: at(0, 30), end: at(5, 30 + d * 4) });
  }
  return JSON.stringify({ v: 1, babies: [{ id: 'b1', name: '콩이' }], cur: 'b1', entries: e, runs: {}, prefs: { theme: 'auto', formulaMl: 120, pumpedMl: 80 } });
}
const SEED = seedData();

async function page({ w, h, dark, seed, tz = 'Asia/Seoul', now = NOW }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: tz });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, seed]);
  const p = await c.newPage();
  const tag = `${w}${dark ? '-dark' : ''}`;
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await p.clock.install({ time: new Date(now) });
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
      if (el.tagName === 'INPUT' && rc.height < 39.5) out.push(`입력칸이 낮음 ${Math.round(rc.height)}: ${el.getAttribute('aria-label') || ''}`);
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
}

async function seg(p, name, scope = p) {
  const lab = scope.locator('label', { hasText: new RegExp(`^${name}$`) });
  if (await lab.count()) return lab.first().click();
  return scope.getByRole('tab', { name: new RegExp(`^${name}$`) }).click();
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
const btn = (p, re) => p.getByRole('button', { name: re });
const toastHas = (p, re, label) => expectText(p, '.toast', re, label);
const rows = (p) => p.locator('.tl-card').first().locator('.tl-row');
const tick = async (p, ms) => {
  await p.clock.runFor(ms);
  await p.waitForTimeout(80);
};
const top = async (p) => {
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(150);
};
const waitToastGone = async (p) => {
  await tick(p, 5000);
  await p.waitForTimeout(150);
};
const BANNED = /정상|비정상|권장|부족|진단|치료|질병|발달 ?지연|발열|체온/;

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 0) 처음 연 화면(기록 없음)
    {
      const p = await page({ w, h, dark });
      await expectText(p, '.top h1', /^아기의 하루$/, `${sfx} 첫 제목`);
      await expectText(p, '.status-main', /아직 수유 기록이 없어요/, `${sfx} 빈 상태`);
      await expectText(p, '.tl-empty', /시간 순서로 쌓여요/, `${sfx} 빈 기록 안내`);
      await shot(p, `00-empty-${sfx}`);
      if (BANNED.test(await p.locator('body').innerText())) problems.push(`${sfx}: 화면에 금지어`);
      await p.context().close();
    }
    const p = await page({ w, h, dark, seed: SEED });
    // 1) 홈: 마지막 수유 카드
    await expectText(p, '.top h1', /^콩이의 하루$/, `${sfx} 제목`);
    await expectText(p, '.status-main', /^마지막 수유 2시간 20분 전 \(오른쪽\)$/, `${sfx} 마지막 수유`);
    await expectText(p, '.status-sub', /오후 4:00 시작/, `${sfx} 마지막 수유 시각`);
    await expectText(p, '.status-chips', /기저귀 2시간 전.*깬 지 2시간 50분/, `${sfx} 기저귀·깬 지`);
    await shot(p, `01-home-${sfx}`);

    // 2) 모유 타이머: 왼쪽 3분 → 오른쪽 2분, 연타는 한 번만
    await btn(p, /^모유 왼쪽/).click();
    await tick(p, 3 * MIN);
    if (!(await p.locator('.run-card').count())) problems.push(`${sfx}: 모유 타이머 카드 없음`);
    await p.locator('.side-btn').nth(1).evaluate((el) => { el.click(); el.click(); el.click(); });
    await tick(p, 2 * MIN);
    await expectText(p, '.side-btn >> nth=1', /^오른쪽0(1:5\d|2:0\d)재는 중/, `${sfx} 오른쪽 재는 중(연타 무시)`);
    await expectText(p, '.side-btn >> nth=0', /^왼쪽03:0\d/, `${sfx} 왼쪽 3분`);
    await expectText(p, '.status-main', /지금 수유 중 5분 \(오른쪽\)/, `${sfx} 수유 중 상태`);
    await top(p);
    await shot(p, `02-timer-${sfx}`);
    // 새로고침(앱을 닫았다 연 것처럼) → 타이머가 이어짐
    await p.reload();
    await p.waitForSelector('.run-card');
    await tick(p, MIN);
    await expectText(p, '.run-clock', /^06:0\d$/, `${sfx} 새로고침 뒤 타이머 이어짐`);
    await btn(p, /^수유 끝$/).click();
    await toastHas(p, /모유 6분 기록했어요/, `${sfx} 모유 기록 토스트`);
    await expectText(p, rows(p).first(), /모유 왼쪽 3분 · 오른쪽 3분/, `${sfx} 타임라인 맨 위 모유`);
    await expectText(p, '.status-main', /마지막 수유 6분 전 \(오른쪽\)/, `${sfx} 끝낸 뒤 마지막 수유`);

    // 3) 기저귀 연타 → 한 번만, 되돌리기
    await waitToastGone(p);
    const before = await rows(p).count();
    await btn(p, /^소변$/).evaluate((el) => { for (let k = 0; k < 5; k++) el.click(); });
    await p.waitForTimeout(150);
    const after = await rows(p).count();
    if (after !== Math.min(before + 1, 12)) problems.push(`${sfx}: 소변 연타 ${before}→${after}`);
    await toastHas(p, /방금 같은 기록|기저귀 소변 기록했어요/, `${sfx} 기저귀 토스트`);
    await btn(p, /^대변$/).click();
    await btn(p, /^되돌리기$/).click();
    await expectText(p, rows(p).first(), /기저귀 소변/, `${sfx} 대변 되돌리기`);

    // 4) 분유: 지난 값(120) → +10 → 기록
    await btn(p, /^분유/).click();
    await p.waitForTimeout(400);
    if ((await dialog(p).locator('input[aria-label=ml]').inputValue()) !== '120') problems.push(`${sfx}: 분유 기본값`);
    await dialog(p).getByRole('button', { name: '10ml 늘리기' }).click();
    await shot(p, `04-formula-${sfx}`);
    await dialog(p).getByRole('button', { name: '기록하기' }).click();
    await p.waitForTimeout(300);
    await toastHas(p, /분유 기록했어요/, `${sfx} 분유 토스트`);
    await expectText(p, rows(p).first(), /분유 130ml/, `${sfx} 분유 130`);
    await expectText(p, '.big-btn >> nth=2', /130ml/, `${sfx} 분유 버튼에 지난 값`);

    // 5) 지난 시간으로: 미래 시각 오류 → 어제 밤 수면
    await waitToastGone(p);
    await btn(p, /지난 시간으로 넣기/).first().click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('button', { name: '목욕' }).click();
    await p.waitForTimeout(300);
    await dialog(p).locator('input[type=time]').fill('23:00');
    await dialog(p).getByRole('button', { name: '기록하기' }).click();
    await expectText(p, dialog(p).locator('.err'), /아직 오지 않은 시각/, `${sfx} 미래 시각 오류`);
    await dialog(p).getByRole('radio', { name: '어제' }).click();
    await dialog(p).getByRole('button', { name: '기록하기' }).click();
    await p.waitForTimeout(300);
    await toastHas(p, /목욕 기록했어요 \(어제\)/, `${sfx} 어제 목욕`);
    await btn(p, /^되돌리기$/).click();

    // 6) 기록 고치기 → 지우기 → 되돌리기
    await rows(p).first().click();
    await p.waitForTimeout(400);
    if (!(await dialog(p).innerText()).includes('분유 고치기')) problems.push(`${sfx} 고치기 시트 제목 없음`);
    await dialog(p).locator('input[aria-label=ml]').fill('140');
    await dialog(p).getByRole('button', { name: '고친 내용 저장' }).click();
    await p.waitForTimeout(300);
    await expectText(p, rows(p).first(), /분유 140ml/, `${sfx} 고친 값`);
    await rows(p).first().click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('button', { name: '이 기록 지우기' }).click();
    await p.waitForTimeout(300);
    await expectText(p, rows(p).first(), /^오후 6:2\d기저귀 소변/, `${sfx} 지운 뒤 맨 위`);
    await btn(p, /^되돌리기$/).click();
    await expectText(p, rows(p).first(), /분유 140ml/, `${sfx} 지우기 되돌리기`);
    // 시트를 휴대폰 뒤로 가기로 닫기
    await rows(p).first().click();
    await p.waitForTimeout(400);
    await p.goBack();
    await p.waitForTimeout(400);
    if (await p.locator('[role=dialog]').count()) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);

    // 7) 오늘 합계
    await waitToastGone(p);
    const tiles = await textOf(p.locator('.today .tiles'));
    if (!/수유8회/.test(tiles.replace(/\s/g, ''))) problems.push(`${sfx}: 합계 수유 '${tiles}'`);
    if (!/440ml/.test(tiles)) problems.push(`${sfx}: 합계 ml '${tiles}'`);
    if (!/기저귀6회/.test(tiles.replace(/\s/g, ''))) problems.push(`${sfx}: 합계 기저귀 '${tiles}'`);
    if (!tiles.includes('8시간 50분')) problems.push(`${sfx}: 합계 수면 '${tiles}'`);
    await p.locator('.today').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70));
    await p.waitForTimeout(200);
    await shot(p, `03-today-${sfx}`);

    // 8) 오늘 요약 보내기 → 복사
    await btn(p, /오늘 요약 보내기/).click();
    await p.waitForTimeout(500);
    await expectText(p, '.share-preview', /^콩이 12월 8일 \(화\) 기록/, `${sfx} 요약 첫 줄`);
    await shot(p, `05-share-${sfx}`);
    await dialog(p).getByRole('button', { name: '글만 복사하기' }).click();
    await p.waitForTimeout(300);
    await toastHas(p, /오늘 요약을 복사했어요/, `${sfx} 복사 토스트`);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    if (!clip.includes('수유 8회') || !clip.includes('기저귀 6회') || BANNED.test(clip)) problems.push(`${sfx}: 클립보드 '${clip.slice(0, 60)}'`);

    // 9) 7일 보기 → 수면 → 막대 눌러 그날 → 뒤로 두 번
    await top(p);
    await btn(p, /^7일 보기$/).first().click();
    await p.waitForSelector('.bars');
    if ((await p.locator('.bars li').count()) !== 7) problems.push(`${sfx}: 7일 막대 수`);
    await expectText(p, '.bars li.today .bar-val', /^8회$/, `${sfx} 오늘 막대 값`);
    await shot(p, `06-week-${sfx}`);
    await seg(p, '수면');
    await p.waitForTimeout(150);
    await expectText(p, '.bars li.today .bar-val', /^8시간 50분$/, `${sfx} 수면 막대`);
    await btn(p, /^날짜별 보기$/).click();
    await p.waitForSelector('.day-nav');
    await p.getByRole('button', { name: '전날' }).click();
    await expectText(p, '.day-nav h2', /12월 7일 \(월\)어제/, `${sfx} 어제 보기`);
    await shot(p, `07-day-${sfx}`);
    await p.getByRole('button', { name: '다음 날' }).click();
    await expectText(p, '.day-nav h2', /12월 8일 \(화\)오늘/, `${sfx} 다음 날`);
    if (!(await p.getByRole('button', { name: '다음 날' }).isDisabled())) problems.push(`${sfx}: 오늘 다음 날이 막히지 않음`);
    await p.goBack();
    await p.waitForTimeout(300);
    await p.goBack();
    await p.waitForTimeout(300);
    if (!(await p.locator('.top h1').count())) problems.push(`${sfx}: 뒤로 두 번에 홈이 아님`);

    // 10) 수면 타이머 → 깼어요
    await btn(p, /^잠들었어요/).click();
    await tick(p, 25 * MIN);
    await expectText(p, '.status-chips', /잠든 지 25분/, `${sfx} 잠든 지`);
    await btn(p, /^깼어요$/).click();
    await toastHas(p, /수면 25분 기록했어요/, `${sfx} 수면 기록`);

    // 11) 쌍둥이: 아기 더하기 → 이름 → 고르기 → 빼기
    await waitToastGone(p);
    await p.getByRole('button', { name: '아기·설정' }).click();
    await p.waitForSelector('.baby-row');
    await btn(p, /아기 더하기/).click();
    await p.getByLabel('2번째 아기 이름').fill('두부');
    await p.getByLabel('2번째 아기 이름').blur();
    if (!dark && w === 390) await shot(p, `08-settings-${sfx}`);
    await p.goBack();
    await p.waitForTimeout(300);
    await expectText(p, '.top h1', /^두부의 하루$/, `${sfx} 새 아기로 바뀜`);
    await expectText(p, '.status-main', /아직 수유 기록이 없어요/, `${sfx} 두부는 기록 없음`);
    await p.getByRole('tab', { name: /^콩이/ }).click();
    await expectText(p, '.top h1', /^콩이의 하루$/, `${sfx} 콩이로 돌아옴`);
    if (!dark && w === 390) await shot(p, `09-twins-${sfx}`);
    await p.getByRole('button', { name: '아기·설정' }).click();
    await p.getByRole('button', { name: '두부 빼기' }).click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('button', { name: '빼기' }).click();
    await p.waitForTimeout(300);
    if ((await p.locator('.baby-row').count()) !== 1) problems.push(`${sfx}: 아기 빼기`);
    // 화면 밝기 고정
    if (!dark) {
      await seg(p, '어둡게');
      await p.waitForTimeout(200);
      if ((await p.evaluate(() => document.documentElement.dataset.theme)) !== 'dark') problems.push(`${sfx}: 어둡게 고정 안 됨`);
      await seg(p, '자동');
    }
    await p.context().close();
  }
}

// 12) 자정 넘김: 밤 11:50에 잠들어 0:10에 확인 → 오늘 수면 10분, 새로고침 뒤에도 이어짐, 깨면 어제·오늘에 나눠 더함
{
  const p = await page({ w: 390, h: 844, dark: true, now: '2026-12-08T23:50:00+09:00' });
  await btn(p, /^잠들었어요/).click();
  await tick(p, 20 * MIN);
  await p.reload();
  await p.waitForSelector('.run-card');
  await expectText(p, '.run-card .run-head span', /자는 중 · 어제 오후 11:50부터/, '자정 넘김 시작 표시');
  await expectText(p, '.run-clock', /^20:0\d$/, '자정 넘김 타이머');
  await expectText(p, '.today .tile.tone-sleep b', /^10분$/, '자정 넘김 오늘 수면(겹친 만큼)');
  await shot(p, '10-midnight-390-dark');
  await btn(p, /^깼어요$/).click();
  await p.waitForTimeout(200);
  await expectText(p, rows(p).first(), /어제.*수면.*어제 오후 11:50 ~ 오전 12:10 · 20분/, '자정 넘김 기록 줄');
  await btn(p, /^날짜별 보기$/).click();
  await p.getByRole('button', { name: '전날' }).click();
  await expectText(p, '.tile.tone-sleep b', /^(9|10)분$/, '자정 넘김 어제 수면');
  await p.context().close();
}
// 13) LA 시간대: 시각 글이 기기 시간을 따름
{
  const p = await page({ w: 390, h: 844, dark: false, tz: 'America/Los_Angeles' });
  await btn(p, /^소변$/).click();
  await expectText(p, rows(p).first(), /^오전 1:20/, 'LA 시각(서울 18:20 = LA 01:20)');
  await expectText(p, '.share-preview, .top h1', /아기의 하루/, 'LA 제목');
  await p.context().close();
}
// 14) 깨진 저장값 → 처음 화면 + 백업
{
  const p = await page({ w: 390, h: 844, dark: false, seed: '{broken' });
  await expectText(p, '.status-main', /아직 수유 기록이 없어요/, '깨진 값에서 첫 화면');
  const bk = await p.evaluate(() => localStorage.getItem('agi-haru-girok.backup'));
  if (bk !== '{broken') problems.push(`백업 ${bk}`);
  await p.context().close();
}
// 15) 글자 120% (320)
{
  const p = await page({ w: 320, h: 640, dark: true, seed: SEED });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await btn(p, /^모유 오른쪽/).click();
  await tick(p, 65 * MIN);
  await shot(p, '11-font120-320', true);
  await btn(p, /^수유 끝$/).click();
  await rows(p).first().click();
  await p.waitForTimeout(400);
  await shot(p, '12-font120-edit-320');
  await p.context().close();
}

await b.close();
server.close();
if (DIST === 'dist') {
  ['02-timer-390', '03-today-390-dark', '06-week-390', '04-formula-390', '05-share-390-dark'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 80)) console.log(' -', x);
