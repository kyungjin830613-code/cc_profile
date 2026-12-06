// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/yearend-check 에서 `node tools/shots.mjs [dist-preview|dist]`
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
const KEY = 'yeonmal-check.v1';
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
      if ((el.tagName === 'BUTTON' || el.getAttribute('role') === 'checkbox') && !el.closest('[role=tablist],[role=radiogroup]') && (rc.height < 43.5 || rc.width < 43.5) && !el.classList.contains('toast-undo')) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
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
const ALL = ['preview', 'card25', 'pension', 'donation', 'rent', 'family', 'receipts', 'split', 'rate'];
const seven = { v: 1, checks: { '2026': ALL.slice(0, 6).concat(['rate']) }, wh: { decided: '', base: '', mode: 'month' }, card: { salary: '', spent: '' } };
const checkbox = (p, re) => p.getByRole('checkbox', { name: re });

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 처음(2026-12-06): 빈 체크리스트
    let p = await page({ w, h, dark, time: T0 });
    await expectText(p, '.hero-kicker', /^12월 31일까지 25일 남았어요$/, `${sfx} 남은 날`);
    await expectText(p, '.ring', /0\/9/, `${sfx} 처음 0/9`);
    await shot(p, `01-home-first-${sfx}`);
    // 왜? 펼치기
    await p.getByRole('button', { name: /카드 사용액이 총급여 25%/ }).click();
    await p.waitForTimeout(150);
    if ((await p.getByRole('button', { name: /카드 사용액이 총급여 25%/ }).getAttribute('aria-expanded')) !== 'true') problems.push(`${sfx}: 왜? 펼치기 aria-expanded`);
    await p.locator('#why-card25').scrollIntoViewIfNeeded();
    await shot(p, `02-why-${sfx}`);
    await p.getByRole('button', { name: /카드 사용액이 총급여 25%/ }).click(); // 접기
    // 체크 7개
    for (const re of [/미리보기/, /카드 사용액/, /연금저축/, /기부금/, /월세/, /부양가족/, /비율/]) await checkbox(p, re).click();
    if ((await checkbox(p, /월세/).getAttribute('aria-checked')) !== 'true') problems.push(`${sfx}: 체크 aria-checked`);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(450);
    await expectText(p, '.ring', /7\/9/, `${sfx} 7/9`);
    await expectText(p, '.hero-line', /거의 다 왔어요\. 2개 남았어요/, `${sfx} 진행 문구`);
    await shot(p, `03-home-checked-${sfx}`);
    if (!dark && w === 390) await shot(p, `03b-home-full-${sfx}`, true);
    // 새로고침 뒤 복원
    await p.reload();
    await p.waitForSelector('.ring');
    await expectText(p, '.ring', /7\/9/, `${sfx} 새로고침 복원`);
    // 나머지 2개 → 다 함
    await checkbox(p, /간소화에/).click();
    await checkbox(p, /분납/).click();
    await p.waitForTimeout(200);
    await expectText(p, '.toast', /9개 모두 확인했어요/, `${sfx} 다 함 토스트`);
    await checkbox(p, /분납/).click(); // 다시 끄기 → 8/9
    await expectText(p, '.ring', /8\/9/, `${sfx} 끄기`);

    // 2) 카드 25%: '왜?' 안 버튼으로 들어가기
    await p.getByRole('button', { name: /카드 사용액이 총급여 25%/ }).click();
    await p.getByRole('button', { name: '내 25% 문턱 계산하기' }).click();
    await p.waitForSelector('.bar');
    await p.getByPlaceholder('예: 50,000,000').fill('40,000,000원');
    await expectText(p, '.threshold .big', /^1,000만 원$/, `${sfx} 숫자만 받기`);
    await p.getByRole('button', { name: '가상 예시 넣기' }).click();
    await p.waitForTimeout(150);
    await expectText(p, '.threshold .big', /^1,250만 원$/, `${sfx} 25% 문턱`);
    await expectText(p, '.threshold .settle', /문턱을 750만 원 넘었어요/, `${sfx} 문턱 넘음`);
    await expectText(p, '.ex-tag', /가상 예시/, `${sfx} 가상 예시 표시`);
    await p.evaluate(() => document.querySelector('.threshold').scrollIntoView({ block: 'end' }));
    await p.waitForTimeout(100);
    await shot(p, `05-card-${sfx}`);
    // 휴대폰 뒤로 → 홈
    await p.goBack();
    await p.waitForTimeout(500);
    if (!(await p.locator('.ring').count())) problems.push(`${sfx}: 카드 화면에서 뒤로 가기 실패`);

    // 3) 원천징수 비교
    await p.getByRole('button', { name: /원천징수 80·100·120% 비교/ }).click();
    await p.waitForSelector('.bar');
    await p.getByPlaceholder('예: 3,387,500').fill('3387500');
    { const al = await p.getByRole('alert').allTextContents(); if (al.length) problems.push(`${sfx}: 첫 칸만 쳤는데 오류가 보임 ${al.join('|')}`); }
    await shot(p, `06-wh-typing-${sfx}`);
    await p.getByPlaceholder('예: 250,000').fill('0');
    await expectText(p, '[role=alert]', /매달 떼는 세금을 적어/, `${sfx} 0원 오류`);
    await p.getByRole('button', { name: '지우기' }).click();
    await p.getByRole('button', { name: '가상 예시 넣기' }).click();
    await p.waitForTimeout(200);
    await expectText(p, '.same', /셋 다 338만 7,500원으로 같아요/, `${sfx} 핵심 문장`);
    const settles = await p.locator('.settle').allTextContents();
    if (settles.join('|') !== '2월 정산: 98만 7,500원 더 내요(추가 납부)|2월 정산: 38만 7,500원 더 내요(추가 납부)|2월 정산: 21만 2,500원 돌려받아요(환급)') problems.push(`${sfx}: 정산 결과 ${settles.join('|')}`);
    await p.locator('.same').scrollIntoViewIfNeeded();
    await shot(p, `07-wh-example-${sfx}`);
    if (!dark && w === 390) await shot(p, `07b-wh-full-${sfx}`, true);
    // 1년 합계로 바꾸기
    await seg(p, '1년 합계로');
    await p.waitForTimeout(150);
    await expectText(p, '.same', /338만 7,500원/, `${sfx} 1년 합계 모드`);
    await p.goBack();
    await p.waitForTimeout(500);

    // 4) 공유 카드
    await p.getByRole('button', { name: '준비도 카드 만들기' }).click();
    await p.waitForSelector('img.shot');
    await p.waitForTimeout(1200); // TDS 버튼이 켜지며 서서히 진해짐
    await shot(p, `08-share-${sfx}`);
    if (!dark && w === 390) {
      const src = await p.locator('img.shot').getAttribute('src');
      writeFileSync(`${OUT}/card-8of9.png`, Buffer.from(src.split(',')[1], 'base64'));
    }
    await p.goBack();
    await p.waitForTimeout(500);
    // 5) 지우기 확인 시트 → 지우기 → 되돌리기
    await p.getByRole('button', { name: '체크 모두 지우기' }).click();
    await p.waitForTimeout(700);
    await shot(p, `09-reset-${sfx}`);
    await p.goBack(); // 시트만 닫힘
    await p.waitForTimeout(500);
    if (await p.locator('[role=dialog]').count()) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);
    if (!(await p.locator('.ring').count())) problems.push(`${sfx}: 시트 뒤로 가기로 앱을 벗어남`);
    await p.getByRole('button', { name: '체크 모두 지우기' }).click();
    await p.waitForTimeout(300);
    await p.locator('[role=dialog]').getByRole('button', { name: '모두 지우기' }).click();
    await p.waitForTimeout(200);
    await expectText(p, '.ring', /0\/9/, `${sfx} 지우기`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await expectText(p, '.ring', /8\/9/, `${sfx} 되돌리기`);
    // 기준과 출처
    await p.getByRole('button', { name: '기준과 출처' }).click();
    await p.waitForTimeout(700);
    if (!dark && w === 390) await shot(p, `10-about-${sfx}`);
    await p.context().close();
  }
}

// 6) 12월 31일 자정 넘김: 켜 둔 채 → 1월 1일(지난해 몫 그대로)
{
  const p = await page({ w: 390, h: 844, dark: false, seed: seven, time: '2026-12-31T23:59:50+09:00' });
  const a = await p.textContent('.hero-kicker');
  await p.clock.runFor(15_000);
  await p.waitForTimeout(200);
  const z = await p.textContent('.hero-kicker');
  if (a !== '오늘이 12월 31일, 올해 몫 마지막 날이에요' || z !== '2026년 몫 연말정산 기간이에요. 체크한 서류를 회사에 내요') problems.push(`자정 넘김: ${a} → ${z}`);
  await expectText(p, '.ring', /7\/9/, '1월에도 지난해 체크 유지');
  await shot(p, '11-january-390');
  await p.context().close();
}
// 7) 3월(2027): 새 해 목록 + '아직 반영 전' 안내
{
  const p = await page({ w: 390, h: 844, dark: false, seed: seven, time: '2027-03-10T12:00:00+09:00' });
  await expectText(p, '.notice', /2027년 몫은 이 앱이 확인한 기준\(2026년 몫\)과 다를 수 있어요/, '2027 안내');
  await expectText(p, '.ring', /0\/9/, '2027 새 목록');
  await shot(p, '12-2027-390');
  await p.context().close();
}
// 8) 글자 120%
{
  const p = await page({ w: 320, h: 640, dark: false, seed: seven, time: T0 });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await p.waitForTimeout(150);
  await shot(p, '13-font120-320', true);
  await p.getByRole('button', { name: /원천징수 80·100·120% 비교/ }).click();
  await p.getByRole('button', { name: '가상 예시 넣기' }).click();
  await p.waitForTimeout(150);
  await shot(p, '14-font120-wh-320', true);
  await p.context().close();
}

await b.close();
server.close();
// 스토어 스크린샷 5장(780x1688 = 390x844 2배): 실제 TDS 빌드(dist)에서 찍은 것을 assets/로 복사
if (DIST === 'dist') {
  const { copyFileSync } = await import('node:fs');
  ['03-home-checked-390', '02-why-390', '07-wh-example-390', '05-card-390', '08-share-390'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 80)) console.log(' -', x);
