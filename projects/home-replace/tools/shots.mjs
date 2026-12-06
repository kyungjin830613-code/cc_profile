// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/home-replace 에서 `node tools/shots.mjs [dist-preview|dist]`
// 390x844·320x640(2배), 밝게·어둡게. 시계는 서울 시간으로 고정(기기 시간대는 일부러 뉴욕으로 둬서 KST 계산을 같이 검사).
// 결과 사진은 SHOTS_OUT(없으면 screens/)에 둔다.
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
const KEY = 'gyoche-dallyeok.data';
mkdirSync(OUT, { recursive: true });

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
      if (/^(P|SPAN|H1|H2|H3|B|BUTTON)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1 && true) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      // 달력 날짜 칸은 7칸 격자라 좁은 화면에서 44px보다 작다(토스 달력과 같은 방식) → 따로 셈
      if ((el.tagName === 'BUTTON' || el.getAttribute('role') === 'checkbox') && !el.closest('[role=tablist],[role=radiogroup]') && (rc.height < 43.5 || rc.width < 43.5) && !el.classList.contains('toast-undo') && !el.classList.contains('cal-day')) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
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


const T0 = '2026-12-06T20:00:00+09:00';
const it = (id, name, icon, zone, every, unit, history, memo = '', catalogId = id) => ({ id, name, icon, zone, every, unit, last: history[0], history, memo, catalogId });
// 그럴듯한 예시 데이터(2026-12-06 기준): 오늘 2 · 곧 3 · 여유 5
const SEED = {
  v: 2,
  onboarded: true,
  items: [
    it('water-filter', '정수기 필터', 'purifier', 'kitchen', 6, 'month', ['2026-06-04', '2025-12-02', '2025-06-08', '2024-12-05'], '세디먼트·카본 2개 한 세트 · 동네 마트'),
    it('toothbrush', '칫솔', 'toothbrush', 'bath', 3, 'month', ['2026-09-06', '2026-06-05']),
    it('humidifier', '가습기 세척', 'humidifier', 'living', 1, 'week', ['2026-12-01', '2026-11-24', '2026-11-16']),
    it('scrubber', '수세미', 'sponge', 'kitchen', 1, 'month', ['2026-11-10', '2026-10-09']),
    it('bedding', '침구 세탁', 'bedding', 'bed', 2, 'week', ['2026-11-28', '2026-11-14']),
    it('shower-filter', '샤워기 필터', 'shower', 'bath', 1, 'month', ['2026-11-25']),
    it('washer-tub', '세탁조 청소', 'washer', 'etc', 1, 'month', ['2026-11-20']),
    it('fridge-deo', '냉장고 탈취제', 'fridge', 'kitchen', 3, 'month', ['2026-10-01']),
    it('air-filter', '공기청정기 필터', 'air', 'living', 6, 'month', ['2026-08-20', '2026-02-18']),
    it('boiler', '보일러 점검', 'boiler', 'etc', 12, 'month', ['2026-10-15']),
  ],
};
const LONG = { v: 2, onboarded: true, items: [it('x1', '아이방 가습기 물통 세척과 필터 교체', 'humidifier', 'bed', 3, 'day', ['2026-12-01'], '아주 긴 메모 줄도 화면을 넘지 않는지 보려고 적은 글이에요. 줄이 바뀌어야 해요.', undefined), ...SEED.items.slice(0, 3)] };

// 고정 버튼(아래 CTA)에 가리지 않게 가운데로 스크롤한 뒤 누른다
const btn = (p, name) => {
  const l = p.getByRole('button', { name }).first();
  const o = {
    click: async () => {
      await l.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await l.click();
    },
    isDisabled: () => l.isDisabled(),
    first: () => o,
  };
  return o;
};
const count = async (p, sel) => p.locator(sel).count();

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 처음: 고르기 → 마지막 교체일 → 달력
    let p = await page({ w, h, dark, time: T0 });
    await expectText(p, '.onb-top h1', /무엇부터 챙길까요/, `${sfx} 첫 안내`);
    if (!(await btn(p, '챙길 것을 골라 주세요').isDisabled())) problems.push(`${sfx}: 0개인데 다음 버튼이 켜짐`);
    for (const n of ['정수기 필터', '칫솔', '침구 세탁', '세탁조 청소']) await p.locator('.pick', { hasText: n }).click();
    await p.waitForTimeout(300);
    await shot(p, `01-onb-pick-${sfx}`);
    if ((await p.locator('.pick[aria-pressed=true]').count()) !== 4) problems.push(`${sfx}: 4개 고르기`);
    await btn(p, '4개 고르고 다음').click();
    await p.waitForTimeout(200);
    await p.getByRole('group', { name: '정수기 필터 마지막으로 바꾼 때' }).getByRole('button', { name: '6달 전' }).click();
    await p.getByRole('group', { name: '칫솔 마지막으로 바꾼 때' }).getByRole('button', { name: '3달 전' }).click();
    await shot(p, `02-onb-when-${sfx}`);
    // 휴대폰 뒤로 → 고르기 화면(고른 것 유지)
    await p.goBack();
    await p.waitForTimeout(400);
    if ((await p.locator('.pick[aria-pressed=true]').count()) !== 4) problems.push(`${sfx}: 안내 2단계에서 뒤로 가기`);
    await btn(p, '4개 고르고 다음').click();
    await btn(p, '교체 달력 만들기').click();
    await p.waitForTimeout(300);
    await expectText(p, '.hero-line', /오늘 바꿀 게 2개 있어요/, `${sfx} 안내 뒤 첫 화면`);
    if ((await count(p, '.item')) !== 4) problems.push(`${sfx}: 안내 뒤 항목 4개`);
    await p.reload();
    await p.waitForSelector('.hero');
    if ((await count(p, '.item')) !== 4) problems.push(`${sfx}: 새로고침 뒤 복원`);
    await p.context().close();

    // 2) 예시 데이터 홈
    p = await page({ w, h, dark, seed: SEED, time: T0 });
    await expectText(p, '.hero-line', /오늘 바꿀 게 2개 있어요/, `${sfx} 홈 문장`);
    const chips = await p.locator('.dchip').allTextContents();
    if (chips.slice(0, 5).join(',') !== '2일 지남,오늘,D-2,D-4,D-6') problems.push(`${sfx}: 칩 순서 ${chips.join(',')}`);
    await shot(p, `03-home-${sfx}`);
    if (!dark && w === 390) await shot(p, `03b-home-full-${sfx}`, true);
    // 장소 거르기
    await p.getByRole('group', { name: '장소로 보기' }).getByRole('button', { name: /^욕실/ }).click();
    if ((await count(p, '.item')) !== 2) problems.push(`${sfx}: 욕실 거르기 ${await count(p, '.item')}`);
    await p.getByRole('group', { name: '장소로 보기' }).getByRole('button', { name: /^전체/ }).click();
    // 교체했어요 → 되돌리기
    await btn(p, '정수기 필터 오늘 교체했어요').click();
    await p.waitForTimeout(150);
    await expectText(p, '.toast', /정수기 필터 교체를 기록했어요\. 다음은 2027년 6월 6일/, `${sfx} 교체 토스트`);
    await shot(p, `04-replaced-${sfx}`);
    await btn(p, '되돌리기').click();
    await expectText(p, '.dchip', /2일 지남/, `${sfx} 되돌리기`);
    // 두 개 다 바꾸면 '모두 끝났어요'
    await btn(p, '정수기 필터 오늘 교체했어요').click();
    await btn(p, '칫솔 오늘 교체했어요').click();
    await expectText(p, '.toast', /오늘 바꿀 건 모두 끝났어요/, `${sfx} 오늘 끝`);
    await expectText(p, '.hero-line', /이번 주에 3개 바꿀 차례예요/, `${sfx} 오늘 끝 문장`);
    await p.reload();
    await p.waitForSelector('.hero');
    await expectText(p, '.hero-line', /이번 주에 3개/, `${sfx} 교체 저장`);
    await p.context().close();

    // 3) 항목 자세히
    p = await page({ w, h, dark, seed: SEED, time: T0 });
    await p.getByRole('button', { name: /^정수기 필터, 2일 지났어요/ }).click();
    await p.waitForSelector('.detail-hero');
    await expectText(p, '.detail-hero .big', /2일 지났어요/, `${sfx} 자세히`);
    await expectText(p, '.avg', /평균 182일마다/, `${sfx} 평균 간격`);
    await shot(p, `05-item-${sfx}`);
    if (!dark && w === 390) await shot(p, `05b-item-full-${sfx}`, true);
    // 주기 바꾸기: 6 → 5개월
    await btn(p, '주기 줄이기').click();
    await expectText(p, '.cycle-now', /^5개월마다$/, `${sfx} 주기 줄이기`);
    await expectText(p, '.detail-hero .s', /5개월마다/, `${sfx} 주기 반영`);
    await btn(p, '보통 주기로 되돌리기').click();
    await expectText(p, '.cycle-now', /^6개월마다$/, `${sfx} 보통 주기`);
    // 다른 날 바꿨어요(시트) → 휴대폰 뒤로는 시트만 닫음
    await btn(p, '다른 날 바꿨어요').click();
    await p.waitForTimeout(500);
    await shot(p, `06-otherday-${sfx}`);
    await p.goBack();
    await p.waitForTimeout(400);
    if (await count(p, '[role=dialog]')) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);
    if (!(await count(p, '.detail-hero'))) problems.push(`${sfx}: 시트 뒤로 가기로 화면을 벗어남`);
    await btn(p, '다른 날 바꿨어요').click();
    await p.waitForTimeout(300);
    await p.getByLabel('바꾼 날짜').fill('2026-12-03');
    await p.locator('[role=dialog]').getByRole('button', { name: /12월 3일\(목\)에 바꾼 걸로 기록하기/ }).click();
    await p.waitForTimeout(200);
    await expectText(p, '.detail-hero .big', /179일 남았어요/, `${sfx} 다른 날 기록`);
    // 휴대폰 뒤로 → 홈
    await p.goBack();
    await p.waitForTimeout(400);
    if (!(await count(p, '.hero'))) problems.push(`${sfx}: 자세히에서 뒤로 가기`);
    // 지우기 → 되돌리기
    await p.getByRole('button', { name: /^칫솔, 오늘 바꿀 날이에요/ }).click();
    await btn(p, '이 항목 지우기').click();
    await p.waitForTimeout(400);
    await expectText(p, '[role=dialog]', /칫솔을 지울까요/, `${sfx} 지우기 조사`);
    await p.locator('[role=dialog]').getByRole('button', { name: '지우기' }).click();
    await p.waitForTimeout(400);
    if (!(await count(p, '.hero'))) problems.push(`${sfx}: 지운 뒤 홈으로`);
    await expectText(p, '.toast', /칫솔을 지웠어요/, `${sfx} 지움 토스트`);
    await btn(p, '되돌리기').click();
    if ((await count(p, '.item')) !== 10) problems.push(`${sfx}: 지우기 되돌리기`);
    // 뒤로 가기 한 번 더 해도 앱 안(쌓인 기록이 없어야)
    await p.context().close();

    // 4) 달력
    p = await page({ w, h, dark, seed: SEED, time: T0 });
    await btn(p, '이번 달 보기').click();
    await p.waitForSelector('.cal');
    await expectText(p, '.month-sum', /12월에 바꿀 것 \d+개 · 바꾼 것 \d+개/, `${sfx} 달력 요약`);
    await shot(p, `07-month-${sfx}`);
    if (!dark && w === 390) await shot(p, `07b-month-full-${sfx}`, true);
    await p.getByRole('button', { name: /^12월 8일\(화\)/ }).click();
    await expectText(p, '.month-sum', /12월 8일\(화\) · 1개/, `${sfx} 날짜 고르기`);
    await btn(p, '다음 달').click();
    await expectText(p, '.month-nav h2', /2027년 1월/, `${sfx} 다음 달`);
    await btn(p, '이전 달').click();
    await btn(p, '이전 달').click();
    await expectText(p, '.month-sum', /11월에 바꾼 것 \d+개/, `${sfx} 지난 달`);
    await p.goBack();
    await p.waitForTimeout(400);
    if (!(await count(p, '.hero'))) problems.push(`${sfx}: 달력에서 뒤로 가기`);
    // 5) 공유 시트
    await btn(p, '가족에게 보내기').first().click();
    await p.waitForTimeout(600);
    await expectText(p, '.share-pre', /이번 주 교체할 것 5개/, `${sfx} 공유 글`);
    await shot(p, `08-share-${sfx}`);
    await p.goBack();
    await p.waitForTimeout(400);
    // 6) 항목 추가 → 목록에서 → 직접 만들기
    await btn(p, '항목 추가하기').click();
    await p.waitForSelector('.cat-row');
    await shot(p, `09-add-${sfx}`);
    await p.getByRole('button', { name: /^주방 후드 필터 청소 추가/ }).click();
    await p.waitForTimeout(400);
    await p.locator('[role=dialog]').getByRole('button', { name: '1달 전' }).click();
    await p.locator('[role=dialog]').getByRole('button', { name: '추가하기' }).click();
    await p.waitForTimeout(200);
    await expectText(p, '.toast', /주방 후드 필터 청소를 넣었어요\. 다음은 2027년 2월 6일/, `${sfx} 목록 추가`);
    await btn(p, /^직접 만들기/).click();
    await p.waitForSelector('.icon-grid');
    if (!(await btn(p, '이름을 적어 주세요').isDisabled())) problems.push(`${sfx}: 이름 없이 만들기 켜짐`);
    await p.getByPlaceholder('예: 전기밥솥 패킹').fill('전기밥솥 패킹');
    await p.getByRole('group', { name: '장소' }).getByRole('button', { name: '주방' }).click();
    await btn(p, '그림 3').click();
    for (let i = 0; i < 5; i++) await btn(p, '주기 늘리기').click();
    await shot(p, `10-custom-${sfx}`);
    await btn(p, '6개월마다 챙기기').click();
    await p.waitForTimeout(300);
    if ((await count(p, '.item')) !== 12) problems.push(`${sfx}: 직접 만들기 뒤 12개 (${await count(p, '.item')})`);
    await expectText(p, '.toast', /전기밥솥 패킹을 넣었어요/, `${sfx} 직접 만들기 토스트`);
    await p.context().close();
  }
}

// 7) 긴 이름·글자 120%(320)
{
  const p = await page({ w: 320, h: 640, dark: false, seed: LONG, time: T0 });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await p.waitForTimeout(150);
  await shot(p, '11-long-font120-320', true);
  await p.getByRole('button', { name: /^아이방 가습기.*자세히 보기/ }).click();
  await p.waitForTimeout(200);
  await shot(p, '12-long-item-font120-320', true);
  await p.context().close();
}
// 8) 자정 넘김: 켜 둔 채 → 다음 날이면 D-day가 하루 줄어든다
{
  const p = await page({ w: 390, h: 844, dark: false, seed: SEED, time: '2026-12-06T23:59:50+09:00' });
  const a = (await p.locator('.dchip').allTextContents()).slice(0, 3).join(',');
  await p.clock.runFor(15_000);
  await p.waitForTimeout(200);
  const z = (await p.locator('.dchip').allTextContents()).slice(0, 3).join(',');
  if (a !== '2일 지남,오늘,D-2' || z !== '3일 지남,1일 지남,D-1') problems.push(`자정 넘김: ${a} → ${z}`);
  await p.context().close();
}
// 9) 빈 상태: 고르지 않고 시작 → 빈 화면 → 장소 빈 화면
{
  const p = await page({ w: 390, h: 844, dark: false, time: T0 });
  await btn(p, '고르지 않고 시작하기').click();
  await expectText(p, '.empty-box h2', /아직 챙기는 게 없어요/, '빈 홈');
  await shot(p, '13-empty-390');
  await p.context().close();
  const q = await page({ w: 390, h: 844, dark: true, seed: SEED, time: T0 });
  await q.getByRole('group', { name: '장소로 보기' }).getByRole('button', { name: /^침실/ }).click();
  await q.locator('.item').first().waitFor();
  await btn(q, '이번 달 보기').click();
  await btn(q, '다음 달').click();
  await btn(q, '다음 달').click();
  await q.waitForTimeout(150);
  await shot(q, '14-month-2027-02-390-dark');
  await q.context().close();
}
// 10) 깨진 저장값: 앱이 열리고 원본은 backup에
{
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'America/New_York' });
  await c.addInitScript(([k]) => { if (!sessionStorage.getItem('x')) { localStorage.setItem(k, '{broken'); sessionStorage.setItem('x', '1'); } }, [KEY]);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(`[broken] ${e.message}`));
  await p.goto(BASE);
  await p.waitForSelector('.onb-top');
  const bk = await p.evaluate(() => localStorage.getItem('gyoche-dallyeok.backup'));
  if (bk !== '{broken') problems.push(`깨진 값 보관: ${bk}`);
  await c.close();
}

await b.close();
server.close();
// 스토어 스크린샷 5장(780x1688 = 390x844 2배)
{
  const { copyFileSync } = await import('node:fs');
  if (process.env.STORE !== '0') ['03-home-390', '05-item-390', '07-month-390', '01-onb-pick-390', '08-share-390'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 120)) console.log(' -', x);
