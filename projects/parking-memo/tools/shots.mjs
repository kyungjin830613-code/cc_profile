// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/parking-memo 에서 `node tools/shots.mjs [dist-preview|dist]`
// 390x844·320x640(2배), 밝게·어둡게. 시계는 서울 시간으로 고정(기기 시간대는 일부러 뉴욕으로 둬서 KST 계산을 같이 검사).
// 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·작은 탭(44px 미만)·글자 대비를 잰다.
// dist로 찍으면 스토어용 5장을 assets/store-01~05.png로 복사한다.
import { createRequire } from 'node:module';
import { mkdirSync, copyFileSync } from 'node:fs';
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
const KEY = 'jucha-memo.v1';
mkdirSync(OUT, { recursive: true });

const problems = [];
const errors = [];
const b = await chromium.launch();
const at = (hhmm, day = '2026-12-06') => Date.parse(`${day}T${hhmm}:00+09:00`);

async function page({ w, h, dark, seed, time, scale }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'America/New_York', permissions: ['clipboard-read', 'clipboard-write'] });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  if (scale) await c.addInitScript((s) => { document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = `${s * 100}%`; }); }, scale);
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
      if (s.display === 'none' || s.visibility === 'hidden' || el.closest('svg') || el.closest('.sr')) continue;
      const rc = el.getBoundingClientRect();
      if (rc.width < 2 || rc.height < 2) continue;
      let clipped = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { clipped = true; break; }
      if (!clipped && (rc.right > W + 1 || rc.left < -1)) out.push(`화면 밖: ${el.tagName}.${el.className} (${Math.round(rc.left)}~${Math.round(rc.right)})`);
      if (/^(P|SPAN|H1|H2|H3|B|BUTTON|DD)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      if ((el.tagName === 'BUTTON' || el.getAttribute('role') === 'checkbox') && !el.closest('[role=tablist]') && (rc.height < 43.5 || rc.width < 43.5) && !el.classList.contains('toast-undo')) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
      if ((el.tagName === 'BUTTON' || el.tagName === 'INPUT') && !el.closest('.time-pick') && !(el.textContent.trim() || el.getAttribute('aria-label') || el.labels?.length || el.closest('label'))) out.push(`이름 없는 조작: ${el.tagName}.${el.className}`);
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
    for (const el of document.querySelectorAll('p, span, b, h1, h2, h3, small, button, dt, dd')) {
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

async function seg(p, name) {
  const lab = p.locator('label', { hasText: new RegExp(`^${name}`) });
  if (await lab.count()) return lab.first().click();
  return p.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}
const shot = async (p, name, full = false) => {
  await measure(p, name);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
};
const text = async (p, sel) => ((await p.locator(sel).first().textContent().catch(() => '')) ?? '').trim();
const expectText = async (p, sel, re, label) => {
  const t = await text(p, sel);
  if (!re.test(t)) problems.push(`${label}: '${t.slice(0, 60)}'`);
};
const ph = (p, placeholder, n = 0) => p.getByPlaceholder(placeholder, { exact: true }).nth(n);
const typeIn = async (loc, v) => { await loc.click(); await loc.fill(''); await loc.pressSequentially(v); };
const btn = (p, name) => p.getByRole('button', { name, exact: true }).first();
const settle = (p) => p.waitForTimeout(350);
const scrollTo = (p, sel) => p.locator(sel).first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64));

const fee = (o = {}) => ({ freeMin: '', freeMode: 'grace', baseMin: '', baseFee: '', unitMin: '', unitFee: '', dayMax: '', ...o });
const mallFee = fee({ freeMin: '30', baseMin: '30', baseFee: '1000', unitMin: '10', unitFee: '500', dayMax: '20000' });
const rec = (id, place, floor, zone, memo, start, end, feeWon) => ({ id, parkedAt: start, place, floor, zone, memo, exit: '', fee: fee(), endedAt: end, minutes: Math.floor((end - start) / 60000), feeWon });
const sampleRecords = [
  rec('r1', '하늘몰', 'B2', 'D-07', '엘리베이터 옆', at('11:20'), at('13:05'), 4500),
  rec('r2', '회사', 'B4', 'A-31', '', at('08:42', '2026-12-05'), at('18:55', '2026-12-05'), null),
  rec('r3', '시립병원', '3', 'C', '주황 기둥', at('15:10', '2026-12-04'), at('16:02', '2026-12-04'), 2000),
  rec('r4', '', 'B1', 'F-2', '', at('19:30', '2026-12-03'), at('21:44', '2026-12-03'), null),
];
const samplePresets = [
  { id: 'p1', place: '하늘몰', floor: 'B3', fee: mallFee },
  { id: 'p2', place: '회사', floor: 'B4', fee: fee() },
  { id: 'p3', place: '시립병원', floor: '3', fee: fee({ freeMin: '10', baseMin: '60', baseFee: '1000', unitMin: '30', unitFee: '500' }) },
];

const T0 = at('14:05');

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 처음: 빈 화면
    let p = await page({ w, h, dark, time: T0 });
    await expectText(p, '.hero-title', /^주차 어디 했더라\?$/, `${sfx} 첫 화면`);
    await shot(p, `01-home-empty-${sfx}`);

    // 2) 여기 주차했어요 → 주차 정보
    await btn(p, '여기 주차했어요').click();
    await settle(p);
    await expectText(p, '.bar h1', /^주차 정보$/, `${sfx} 주차 정보 화면`);
    await expectText(p, '.when .v', /^14:05/, `${sfx} 주차 시각 기록`);
    await typeIn(ph(p, '예: 하늘몰, 회사'), '하늘몰');
    await p.getByRole('radio', { name: 'B3층' }).click();
    if ((await p.getByRole('radio', { name: 'B3층' }).getAttribute('aria-checked')) !== 'true') problems.push(`${sfx}: 층 선택 aria-checked`);
    await typeIn(ph(p, '예: C-12'), 'c-12');
    await typeIn(ph(p, '예: 파란 기둥 옆, 출구 가까이'), '파란 기둥 옆, 엘리베이터 가까이');
    await btn(p, '+2시간').click();
    await settle(p);
    await expectText(p, '.exit-pick + .hint', /16:05 출차 예정 · 2시간 남았어요/, `${sfx} 출차 예정 남은 시간`);
    await p.clock.runFor(4000); // 토스트가 사라진 화면으로
    await p.evaluate(() => window.scrollTo(0, 0));
    await settle(p);
    await shot(p, `02-edit-${sfx}`);

    // 요금표: 숫자 아닌 글은 안 들어감, 모자란 칸이면 '다 했어요'가 막힌다
    await btn(p, '주차장 요금표 넣기').click();
    await settle(p);
    await typeIn(ph(p, '30'), '3O분');
    if ((await ph(p, '30').inputValue()) !== '3') problems.push(`${sfx}: 숫자만 받기 '${await ph(p, '30').inputValue()}'`);
    await typeIn(ph(p, '30'), '30');
    await typeIn(ph(p, '1,000'), '1000');
    if ((await ph(p, '1,000').inputValue()) !== '1,000') problems.push(`${sfx}: 쉼표 표시`);
    await typeIn(ph(p, '500'), '500');
    await btn(p, '다 했어요').click();
    await settle(p);
    if ((await text(p, '.bar h1')) !== '주차 정보') problems.push(`${sfx}: 요금표가 모자란데 넘어감`);
    await expectText(p, '[role=alert]', /추가 단위 시간\(분\)을 넣어 주세요/, `${sfx} 요금 오류 문구`);
    await typeIn(ph(p, '10'), '10');
    await typeIn(ph(p, '없으면 비워 두기', 0), '30');
    await typeIn(ph(p, '없으면 비워 두기', 1), '20000');
    await settle(p);
    await expectText(p, '.fee-now', /지금 나가면 0원/, `${sfx} 요금 미리보기(무료 30분 안)`);
    await scrollTo(p, '#fee-sec');
    await settle(p);
    await shot(p, `03-fee-${sfx}`);
    await p.getByRole('checkbox', { name: /자주 가는 곳에 저장/ }).click();
    await btn(p, '다 했어요').click();
    await settle(p);

    // 3) 주차 중 홈: 2시간 5분 뒤
    await expectText(p, '.spot-where', /^B3층 C-12$/, `${sfx} 위치 카드`);
    await p.clock.runFor(125 * 60_000);
    await settle(p);
    await expectText(p, '.spot-time div:nth-child(2) dd', /^2시간 5분$/, `${sfx} 30초마다 지난 시간 갱신`);
    await expectText(p, '.feebox .big', /^6,000원$/, `${sfx} 예상 요금`);
    await expectText(p, '.exit-line', /16:05 출차 예정 · 5분 지났어요/, `${sfx} 출차 예정 지남`);
    await expectText(p, '.share-preview', /하늘몰 B3층 C-12 \(파란 기둥 옆, 엘리베이터 가까이\), 14:05 주차/, `${sfx} 보낼 글`);
    await p.evaluate(() => window.scrollTo(0, 0));
    await settle(p);
    await shot(p, `04-home-parked-${sfx}`);
    await btn(p, '글 복사').click();
    await settle(p);
    await expectText(p, '.note', /복사했어요/, `${sfx} 복사`);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    if (!clip.includes('B3층 C-12')) problems.push(`${sfx}: 클립보드 '${clip}'`);

    // 뒤로 가기: 정보 고치기 → 휴대폰 뒤로 → 홈(고친 내용 유지)
    await btn(p, '정보 고치기').click();
    await settle(p);
    await scrollTo(p, '#fee-sec');
    await settle(p);
    await expectText(p, '.fee-now', /지금 나가면 6,000원/, `${sfx} 고치기 화면 요금`);
    await shot(p, `03b-fee-parked-${sfx}`);
    await typeIn(ph(p, '예: C-12'), 'c-13');
    await p.goBack();
    await settle(p);
    if (!(await p.locator('.spot').count())) problems.push(`${sfx}: 뒤로 가기로 홈에 안 옴`);
    await expectText(p, '.spot-where', /^B3층 C-13$/, `${sfx} 뒤로 가도 고친 내용 유지`);
    // 시트 열고 뒤로 → 시트만 닫힘
    await btn(p, '출차 완료').click();
    await settle(p);
    if (!(await p.getByRole('dialog').count())) problems.push(`${sfx}: 출차 시트 안 열림`);
    await p.goBack();
    await settle(p);
    if (await p.getByRole('dialog').count()) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);
    if (!(await p.locator('.spot').count())) problems.push(`${sfx}: 시트 닫다 홈을 벗어남`);
    // 4) 출차 완료 → 기록, 되돌리기
    await btn(p, '출차 완료').click();
    await settle(p);
    await p.getByRole('dialog').getByRole('button', { name: '출차 완료' }).click();
    await settle(p);
    await expectText(p, '.toast', /출차 완료\. 2시간 5분 주차했어요/, `${sfx} 출차 토스트`);
    await btn(p, '되돌리기').click();
    await settle(p);
    if (!(await p.locator('.spot').count())) problems.push(`${sfx}: 출차 되돌리기`);
    await btn(p, '출차 완료').click();
    await settle(p);
    await p.getByRole('dialog').getByRole('button', { name: '출차 완료' }).click();
    await settle(p);
    await expectText(p, '.preset-cards .tool b', /^하늘몰$/, `${sfx} 자주 가는 곳 저장`);
    await expectText(p, '.tool-text span', /B3층 · 요금표 있음/, `${sfx} 자주 가는 곳 요금표`);
    // 새로고침해도 남는다
    await p.reload();
    await p.waitForSelector('.app:not(.boot)');
    await settle(p);
    if (!(await p.locator('.sec-head', { hasText: '지난 주차' }).count())) problems.push(`${sfx}: 새로고침 뒤 기록`);
    // 프리셋 한 번에 채우기
    await p.locator('.preset-cards .tool').first().click();
    await settle(p);
    if ((await ph(p, '예: 하늘몰, 회사').inputValue()) !== '하늘몰') problems.push(`${sfx}: 프리셋 채우기`);
    if ((await ph(p, '1,000').inputValue()) !== '1,000') problems.push(`${sfx}: 프리셋 요금표`);
    await p.context().close();

    // 5) 기록 화면(예시 데이터), 지우기 확인 → 되돌리기
    p = await page({ w, h, dark, time: at('20:10'), seed: { v: 1, current: null, records: sampleRecords, presets: samplePresets } });
    await shot(p, `06-home-after-${sfx}`);
    await p.getByRole('button', { name: /^최근 기록/ }).click();
    await settle(p);
    await shot(p, `05-records-${sfx}`);
    await p.getByRole('button', { name: /회사 B4층 A-31 08:42 기록 지우기/ }).click();
    await settle(p);
    await p.getByRole('dialog').getByRole('button', { name: '지우기' }).click();
    await settle(p);
    if ((await p.locator('.rec').count()) !== 3) problems.push(`${sfx}: 기록 지우기 ${await p.locator('.rec').count()}`);
    await btn(p, '되돌리기').click();
    await settle(p);
    if ((await p.locator('.rec').count()) !== 4) problems.push(`${sfx}: 기록 되돌리기`);
    await p.goBack();
    await settle(p);
    if (!(await p.locator('.hero').count())) problems.push(`${sfx}: 기록에서 뒤로`);
    await p.getByRole('button', { name: /^자주 가는 곳/ }).click();
    await settle(p);
    await shot(p, `07-presets-${sfx}`);
    await p.context().close();

    // 6) 빈 기록·빈 자주 가는 곳
    p = await page({ w, h, dark, time: T0 });
    await p.getByRole('button', { name: /^최근 기록/ }).click();
    await settle(p);
    await expectText(p, '.empty-box p', /아직 기록이 없어요/, `${sfx} 빈 기록`);
    await shot(p, `08-records-empty-${sfx}`);
    await btn(p, '뒤로').click();
    await p.getByRole('button', { name: /^자주 가는 곳/ }).click();
    await settle(p);
    await expectText(p, '.empty-box p', /저장한 곳이 없어요/, `${sfx} 빈 자주 가는 곳`);
    // 잘못 눌렀을 때: 기록 없이 지우기
    await btn(p, '뒤로').click();
    await settle(p);
    await btn(p, '여기 주차했어요').click();
    await settle(p);
    await btn(p, '다 했어요').click();
    await settle(p);
    await p.getByRole('button', { name: /기록 없이 지우기/ }).click();
    await settle(p);
    await p.getByRole('dialog').getByRole('button', { name: '기록 없이 지우기' }).click();
    await settle(p);
    if (!(await p.locator('.hero').count()) || (await p.locator('.sec-head', { hasText: '지난 주차' }).count())) problems.push(`${sfx}: 기록 없이 지우기`);
    await p.context().close();

    // 7) 긴 글 + 자정 넘김: 23:30 주차, 출차 예정 01:00, 지금 00:40
    const long = { id: 'x', parkedAt: at('23:30'), place: '하늘몰하늘몰하늘몰하늘몰하늘몰하늘몰하늘', floor: '옥상주차장옥상', zone: 'WWWWWWWWWWWW', memo: '기둥이 아주 많은 곳이라 헷갈림주의 파란색 기둥 바로 옆 소화전 앞쪽 자리', exit: '01:00', fee: mallFee };
    p = await page({ w, h, dark, time: at('00:40', '2026-12-07'), seed: { v: 1, current: long, records: [], presets: [] } });
    await expectText(p, '.exit-line', /01:00 출차 예정 · 20분 남았어요/, `${sfx} 자정 넘김 출차 예정`);
    await expectText(p, '.spot-time dd', /^12월 6일 23:30$/, `${sfx} 어제 주차 날짜`);
    await expectText(p, '.spot-time div:nth-child(2) dd', /^1시간 10분$/, `${sfx} 자정 넘김 지난 시간`);
    await shot(p, `09-long-${sfx}`, true);
    await btn(p, '정보 고치기').click();
    await settle(p);
    await shot(p, `10-long-edit-${sfx}`, true);
    await p.context().close();
  }
}

// 글자 120%(320px)
{
  const p = await page({ w: 320, h: 640, dark: false, time: T0, scale: 1.2, seed: { v: 1, current: { id: 'y', parkedAt: at('13:00'), place: '하늘몰', floor: 'B3', zone: 'C-12', memo: '파란 기둥 옆', exit: '17:00', fee: mallFee }, records: sampleRecords, presets: samplePresets } });
  await shot(p, '11-font120-320', true);
  await btn(p, '정보 고치기').click();
  await settle(p);
  await shot(p, '12-font120-edit-320', true);
  await p.context().close();
}

await b.close();
server.close();
if (DIST === 'dist') {
  ['04-home-parked-390', '02-edit-390', '03b-fee-parked-390', '05-records-390', '06-home-after-390'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
console.log(`문제 ${problems.length}건`);
for (const x of problems) console.log(' -', x);
console.log(`콘솔 오류 ${errors.length}건`);
for (const x of [...new Set(errors)]) console.log(' -', x);
