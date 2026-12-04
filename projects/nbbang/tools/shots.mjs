// 스크린샷 + 자체 QA: app 폴더에서 `npm run build` 후, projects/nbbang 에서 `node tools/shots.mjs`
// 390x844·360x780(2배), 밝게·어둡게 + 320 화면·글자 130%. 시계는 서울 시간으로 고정.
// 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·작은 탭(44px 미만)을 재고,
// 흐름(첫 안내·간단 N빵·예시·항목 넣기 연타·고치기·끝전·공유 카드 연타·새로고침 복원·지난 모임)을 확인한다.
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
const OUT = 'screens';
const ROOT = join('app', 'dist');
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
const KEY = 'nbbang.v1';
mkdirSync(OUT, { recursive: true });
const T = '2026-12-04T22:30:00+09:00';

// 0.1.0 사용자 기록(안내 없이 항목별 정산으로 열려야 함)
const legacy = { title: '동기 모임', names: ['나', '민수', '지영'], items: [{ id: 'a', name: '고기', amount: 90000, payer: 0, sharers: [] }], unit: 1 };

const problems = [];
const errors = [];
let previewOnly = 0;
const b = await chromium.launch();

async function page({ w, h, dark, seed, font, motion }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'Asia/Seoul', reducedMotion: motion ? 'reduce' : 'no-preference' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  if (font) await c.addInitScript((f) => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html{font-size:${f}%}`; document.head.appendChild(s); }), font);
  const p = await c.newPage();
  const tag = `${w}${dark ? '-dark' : ''}`;
  // 'SafeAreaInsets를 가져오는 중 에러'는 토스 밖 미리보기에서만 TDS 입력칸이 남기는 안내(토스 브릿지 없음)라 따로 센다
  p.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (m.text().startsWith('SafeAreaInsets')) previewOnly++;
    else errors.push(`[${tag}] ${m.text()}`);
  });
  p.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await p.clock.install({ time: new Date(T) });
  await p.goto(BASE);
  await p.waitForSelector('.head');
  await p.waitForTimeout(350);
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
      if (!clipped && (rc.right > W + 1 || rc.left < -1)) out.push(`화면 밖: ${el.tagName}.${String(el.className).slice(0, 30)} (${Math.round(rc.left)}~${Math.round(rc.right)})`);
      if (/^(P|SPAN|H1|H2|H3|B|STRONG|TD|TH)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      // TDS 입력칸은 둘러싼 상자 전체를 눌러도 입력되므로 상자 크기로 잰다
      const tap = el.tagName === 'INPUT' && !el.closest('.people') ? el.parentElement.getBoundingClientRect() : rc;
      if ((el.tagName === 'BUTTON' || el.tagName === 'INPUT' || el.tagName === 'SUMMARY') && !el.closest('[role=tablist],[role=radiogroup]') && (tap.height < 43.5 || tap.width < 43.5)) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
    }
    return out;
  });
  for (const x of r) problems.push(`${name}: ${x}`);
}
const shot = async (p, name, full = false) => {
  await measure(p, name);
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
};
const btn = (p, name) => p.getByRole('button', { name, exact: true });
const stored = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
const clickTwice = (p, text) =>
  p.evaluate((t) => {
    const x = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === t);
    x.click();
    x.click();
  }, text);
const seg = (p, text) => p.getByText(text, { exact: true }).first().click();
const fill = async (p, label, v) => {
  const el = p.getByLabel(label, { exact: true }).first();
  await el.fill(v);
};
const scrollTo = (p, sel) => p.locator(sel).first().scrollIntoViewIfNeeded().catch(() => {});

for (const [w, h] of [[390, 844], [360, 780]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 처음 온 사람: 안내 → 닫기 저장
    let p = await page({ w, h, dark });
    if (!(await p.locator('.guide').count())) problems.push(`${sfx}: 첫 사용 안내가 안 보임`);
    await shot(p, `01-first-${sfx}`);
    await btn(p, '알겠어요').click();
    await p.waitForTimeout(150);
    await p.reload();
    await p.waitForSelector('.head');
    await p.waitForTimeout(250);
    if (await p.locator('.guide').count()) problems.push(`${sfx}: 안내 닫은 게 저장 안 됨`);
    // 2) 간단 N빵: 빈 화면 → 금액 → 인원 + 연타 → 끝전
    if (!(await p.locator('.empty').count())) problems.push(`${sfx}: 간단 N빵 빈 화면 안내 없음`);
    await fill(p, '총 금액', '100000');
    await clickTwice(p, '+'); // 4 → 6
    await p.waitForTimeout(100);
    const ppl = await p.textContent('.stepper b');
    if (ppl !== '6명') problems.push(`${sfx}: 인원 + 두 번 → ${ppl}`);
    await btn(p, '한 명 빼기').click();
    await btn(p, '한 명 빼기').click();
    await btn(p, '한 명 빼기').click(); // 3명
    await seg(p, '천원');
    await p.waitForTimeout(150);
    const each = await p.textContent('.big-num');
    if (each !== '34,000원') problems.push(`${sfx}: 100,000÷3 천원 올림 ${each}`);
    await seg(p, '총무가 더');
    await p.waitForTimeout(150);
    if ((await p.textContent('.big-num')) !== '33,000원' || !(await p.textContent('.result-sub')).includes('1,000원 더 내요')) problems.push(`${sfx}: 내림 결과 이상`);
    await shot(p, `02-simple-${sfx}`);
    await p.reload();
    await p.waitForSelector('.big-num');
    await p.waitForTimeout(200);
    if ((await p.textContent('.big-num')) !== '33,000원') problems.push(`${sfx}: 새로고침 뒤 간단 N빵 복원 안 됨`);

    // 3) 항목별 정산: 빈 화면 → 예시
    await seg(p, '항목별 정산');
    await p.waitForTimeout(200);
    if (!(await p.locator('.empty', { hasText: '아직 넣은 항목이 없어요' }).count())) problems.push(`${sfx}: 항목 빈 화면 안내 없음`);
    await shot(p, `03-detail-empty-${sfx}`);
    // 항목 넣기 연타 → 1개만
    await fill(p, '항목 이름', '치킨');
    await fill(p, '금액', '30000');
    await clickTwice(p, '1차에 넣기');
    await p.waitForTimeout(200);
    let s = await stored(p);
    if (s.items.length !== 1) problems.push(`${sfx}: 항목 넣기 연타로 ${s.items.length}개`);
    // 모두 빼면 막는다
    await fill(p, '금액', '1000');
    for (const nm of ['나', '친구1', '친구2']) await p.getByRole('group', { name: '빠진 사람' }).getByRole('button', { name: nm, exact: true }).click();
    await btn(p, '1차에 넣기').click();
    if (!(await p.locator('.error').count())) problems.push(`${sfx}: 모두 뺐는데 경고 없음`);
    s = await stored(p);
    if (s.items.length !== 1) problems.push(`${sfx}: 모두 뺀 항목이 들어감`);
    await p.context().close();

    // 4) 예시로 채워 보기 → 결과
    p = await page({ w, h, dark });
    await btn(p, '예시로 채워 보기').click();
    await p.waitForTimeout(300);
    s = await stored(p);
    if (s.items.length !== 4 || s.mode !== 'detail' || s.guide !== true) problems.push(`${sfx}: 예시 채우기 이상`);
    await shot(p, `04-example-top-${sfx}`);
    await scrollTo(p, '.transfers');
    await p.waitForTimeout(350);
    const tcount = await p.locator('.transfers li').count();
    if (tcount < 1 || tcount > 3) problems.push(`${sfx}: 예시 송금 ${tcount}건`);
    await shot(p, `05-result-${sfx}`);
    if (!dark && w === 390) await shot(p, `05b-full-${sfx}`, true);
    // 끝전: 보내는 사람이 더 내기
    await seg(p, '보내는 사람');
    await p.waitForTimeout(150);
    const hint = await p.locator('.hint', { hasText: '단위로' }).first().textContent().catch(() => '');
    if (!hint.includes('더 내요')) problems.push(`${sfx}: 끝전 안내 '${hint}'`);
    // 고치기
    await p.getByRole('button', { name: '삼겹살 고치기' }).click();
    await p.waitForTimeout(250);
    if ((await p.getByLabel('금액', { exact: true }).first().inputValue()) !== '128,000') problems.push(`${sfx}: 고치기에 금액이 안 들어옴`);
    await shot(p, `06-edit-${sfx}`);
    await fill(p, '금액', '120000');
    await btn(p, '고친 내용 저장').click();
    await p.waitForTimeout(200);
    s = await stored(p);
    if (s.items.length !== 4 || s.items[0].amount !== 120000) problems.push(`${sfx}: 고치기 저장 이상`);
    // 새로고침 복원
    await p.reload();
    await p.waitForSelector('.transfers');
    await p.waitForTimeout(250);
    const s2 = await stored(p);
    if (JSON.stringify(s2) !== JSON.stringify(s)) problems.push(`${sfx}: 새로고침 뒤 기록이 달라짐`);
    if ((await p.locator('.transfers li').count()) < 1) problems.push(`${sfx}: 새로고침 뒤 결과 없음`);
    // 공유 카드 연타 → 이미지 1장
    await scrollTo(p, '.actions');
    await clickTwice(p, '정산표 카드 보내기');
    await p.waitForSelector('.share-img img', { timeout: 5000 }).catch(() => problems.push(`${sfx}: 공유 카드 이미지가 안 뜸`));
    if ((await p.locator('.share-img img').count()) > 1) problems.push(`${sfx}: 공유 카드가 두 번 뜸`);
    await scrollTo(p, '.share-img');
    await p.waitForTimeout(350);
    await shot(p, `07-share-${sfx}`);
    if (!dark && w === 390) {
      const url = await p.getAttribute('.share-img img', 'src');
      if (url) writeFileSync(`${OUT}/share-card.png`, Buffer.from(url.split(',')[1], 'base64'));
    }
    // 새 모임 → 지난 모임 → 열기
    await btn(p, '새 모임 시작 (지금 모임은 기록에 저장)').click();
    await p.waitForTimeout(250);
    s = await stored(p);
    if (s.items.length !== 0 || s.history.length !== 1) problems.push(`${sfx}: 새 모임 시작 이상`);
    await scrollTo(p, '.foot');
    await p.waitForTimeout(200);
    await shot(p, `08-history-${sfx}`);
    await p.getByRole('button', { name: '금요일 회식 불러오기' }).click();
    await p.waitForTimeout(250);
    s = await stored(p);
    if (s.items.length !== 4 || s.history.length !== 0) problems.push(`${sfx}: 지난 모임 열기 이상`);
    // 사람 빼기: 낸 항목도 빠졌다고 알려 준다
    await p.getByRole('button', { name: '민수 빼기' }).click();
    await p.waitForTimeout(200);
    if (!(await p.textContent('.note')).includes('낸 항목 1개')) problems.push(`${sfx}: 사람 빼기 안내 없음`);
    await p.context().close();
  }
}

// 0.1.0 기록: 안내 없이 항목별 정산, 그대로 계산
{
  const p = await page({ w: 390, h: 844, dark: false, seed: legacy });
  if (await p.locator('.guide').count()) problems.push('0.1.0 기록: 안내가 다시 뜸');
  const t = await p.locator('.transfers li').count();
  if (t !== 2) problems.push(`0.1.0 기록: 송금 ${t}건`);
  await p.context().close();
}

// 작은 화면 320 + 글자 130%, 밝게·어둡게. 예시 모임 전체
for (const dark of [false, true]) {
  for (const [w, h, font] of [[320, 640, 130], [360, 780, 120]]) {
    const p = await page({ w, h, dark, font });
    await shot(p, `09-font${font}-${w}-first${dark ? '-dark' : ''}`, true);
    await btn(p, '예시로 채워 보기').click();
    await p.waitForTimeout(300);
    await seg(p, '100'); // 이미 100원이지만 다시 눌러도 괜찮아야
    await seg(p, '보내는 사람');
    await p.waitForTimeout(200);
    await shot(p, `10-font${font}-${w}-detail${dark ? '-dark' : ''}`, true);
    await p.getByRole('button', { name: '노래방 고치기' }).click();
    await p.waitForTimeout(250);
    await shot(p, `11-font${font}-${w}-edit${dark ? '-dark' : ''}`);
    await p.context().close();
  }
}

// 움직임 줄이기 설정
{
  const p = await page({ w: 360, h: 780, dark: false, motion: true });
  const anim = await p.evaluate(() => getComputedStyle(document.querySelector('.guide')).animationName);
  if (anim !== 'none') problems.push(`움직임 줄이기: 안내 애니메이션 ${anim}`);
  await p.context().close();
}

await b.close();
server.close();
const report = { problems, errors, previewOnlySafeAreaLogs: previewOnly };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 80)) console.log(' -', x);
