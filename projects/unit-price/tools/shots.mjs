// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/unit-price 에서 `node tools/shots.mjs [dist-preview|dist]`
// 390x844·320x640(2배), 밝게·어둡게. 기기 시간대는 LA로 둬서 기록 시간(KST) 글도 같이 검사.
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
const KEY = 'danga-bigyo.v1';
mkdirSync(OUT, { recursive: true });

const problems = [];
const errors = [];
const b = await chromium.launch();
const NOW = '2026-12-08T18:20:00+09:00';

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
const textOf = async (loc) => ((await loc.first().textContent({ timeout: 2000 }).catch(() => '')) ?? '').trim();
const expectText = async (p, sel, re, label) => {
  const t = await textOf(typeof sel === 'string' ? p.locator(sel) : sel);
  if (!re.test(t)) problems.push(`${label}: '${t.slice(0, 80)}'`);
};
const dialog = (p) => p.locator('[role=dialog]').last();
const item = (p, i) => p.locator('section.item').nth(i);
const priceIn = (p, i) => item(p, i).locator('.field input').nth(0);
const amountIn = (p, i) => item(p, i).locator('.field input').nth(1);
async function fill(p, i, { name, price, amount, unit }) {
  if (name !== undefined) await item(p, i).locator('.name-in').fill(name);
  if (unit) await item(p, i).getByRole('radio', { name: unit, exact: true }).click();
  if (price !== undefined) {
    await priceIn(p, i).click();
    await priceIn(p, i).pressSequentially(price, { delay: 5 });
  }
  if (amount !== undefined) {
    await amountIn(p, i).click();
    await amountIn(p, i).pressSequentially(amount, { delay: 5 });
  }
  await p.locator('.top h1').click(); // 입력칸에서 나가기
  await p.waitForTimeout(100);
}
const toastHas = (p, re, label) => expectText(p, '.toast', re, label);
const top = async (p) => {
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
};
const waitToastGone = async (p) => {
  await p.clock.runFor(4500);
  await p.waitForTimeout(200);
};

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    const p = await page({ w, h, dark });
    // 1) 첫 화면
    await expectText(p, '.intro-title', /어느 쪽이 더 싼지 바로 알려 드려요/, `${sfx} 첫 화면`);
    if ((await p.locator('section.item').count()) !== 2) problems.push(`${sfx}: 처음 칸 2개`);
    await expectText(p, '.verdict-bar', /가격과 양을 넣으면/, `${sfx} 아래 줄 안내`);
    await shot(p, `01-start-${sfx}`);

    // 2) 직접 입력(우유 900ml vs 2.3L)
    await fill(p, 0, { name: '우유 작은 것', unit: 'ml', price: '2650', amount: '900' });
    if ((await priceIn(p, 0).inputValue()) !== '2,650') problems.push(`${sfx}: 가격 쉼표 다듬기 '${await priceIn(p, 0).inputValue()}'`);
    await expectText(p, '.result-need', /하나만 더 채우면/, `${sfx} 하나만 채움`);
    await fill(p, 1, { name: '우유 큰 것', unit: 'L', price: '5,480', amount: '2.3' });
    await expectText(p, '.verdict', /^우유 큰 것이 우유 작은 것보다 100ml당 56원\(19%\) 싸요$/, `${sfx} 결과 문장`);
    await expectText(p, '.vb-text', /우유 큰 것이 우유 작은 것보다 100ml당 56원\(19%\) 싸요/, `${sfx} 아래 줄 결과`);
    if (!(await item(p, 1).locator('.tag.good').count())) problems.push(`${sfx}: 가장 싼 칸 표시 없음`);
    // 입력 중에는 아래 줄을 숨긴다(키보드 가림 방지)
    await priceIn(p, 0).focus();
    if (await p.locator('.verdict-bar').count()) problems.push(`${sfx}: 입력 중에도 아래 줄이 보임`);
    await p.locator('.top h1').click();
    await top(p);
    await waitToastGone(p);
    await shot(p, `02-compare-${sfx}`);

    // 3) 결과로 이동 + 기준 바꾸기
    await p.getByRole('button', { name: '결과 보기' }).click();
    await p.waitForTimeout(700);
    await seg(p, '1L');
    await p.waitForTimeout(150);
    await expectText(p, '.verdict', /1L당 562원\(19%\) 싸요/, `${sfx} 1L당`);
    await seg(p, '100ml');
    await p.waitForTimeout(150);
    await shot(p, `03-result-${sfx}`);

    // 4) 빠르게 여러 번 '하나 더' → 6개에서 멈춤, 빼기 → 되돌리기
    // 한 번에 8번 연달아 누른 것처럼(같은 순간) → 6개를 넘지 않아야 한다
    await p.locator('.add-btn').evaluate((el) => { for (let k = 0; k < 8; k++) el.click(); });
    await p.waitForTimeout(200);
    if ((await p.locator('section.item').count()) !== 6) problems.push(`${sfx}: 빠르게 눌러 ${await p.locator('section.item').count()}개`);
    if (!(await p.locator('.add-btn').isDisabled())) problems.push(`${sfx}: 6개에서 더하기가 막히지 않음`);
    if ((await item(p, 5).getByRole('radio', { name: 'L', exact: true }).getAttribute('aria-checked')) !== 'true') problems.push(`${sfx}: 새 칸이 앞 칸 단위를 따르지 않음`);
    for (let k = 5; k >= 2; k--) await item(p, k).getByRole('button', { name: /빼기$/ }).click();
    if ((await p.locator('section.item').count()) !== 2) problems.push(`${sfx}: 빼고 나서 ${await p.locator('section.item').count()}개`);
    if (await item(p, 0).getByRole('button', { name: /빼기$/ }).count()) problems.push(`${sfx}: 2개일 때 빼기 버튼이 보임`);
    await item(p, 1).locator('.name-in').fill('');
    await p.waitForTimeout(100);
    await expectText(p, '.verdict', /^나가 우유 작은 것보다/, `${sfx} 이름 지우면 '나'`);
    await item(p, 1).locator('.name-in').fill('우유 큰 것');

    // 5) 잘못된 값·한글 숫자
    await priceIn(p, 0).fill('0');
    await expectText(p, '.item >> nth=0 >> .err', /0보다 큰 값/, `${sfx} 0원 오류`);
    await priceIn(p, 0).fill('999999999');
    await expectText(p, '.item >> nth=0 >> .err', /1억/, `${sfx} 너무 큰 값`);
    await priceIn(p, 0).fill('2천650');
    await p.locator('.top h1').click();
    await p.waitForTimeout(100);
    if ((await priceIn(p, 0).inputValue()) !== '2,650') problems.push(`${sfx}: 한글 숫자 '${await priceIn(p, 0).inputValue()}'`);
    // 단위 종류가 다르면
    await item(p, 1).getByRole('radio', { name: 'kg', exact: true }).click();
    await expectText(p, '.result .notice', /단위 종류가 달라 비교할 수 없어요/, `${sfx} 단위 종류 다름`);
    if (!dark) {
      await p.locator('#result').scrollIntoViewIfNeeded();
      await shot(p, `07-mixed-${sfx}`);
    }
    await item(p, 1).getByRole('radio', { name: 'L', exact: true }).click();

    // 6) 묶음·행사 시트(1+1) → 뒤로 가기로 닫기 → 다시 없음
    await item(p, 1).locator('.opt-row').click();
    await p.waitForTimeout(500);
    await dialog(p).getByRole('radio', { name: '1+1' }).click();
    await expectText(p, '.opt-sum', /5,480원 내고 4.6L 받아요/, `${sfx} 1+1 계산`);
    await dialog(p).getByRole('radio', { name: '% 할인' }).click();
    await dialog(p).locator('input').fill('150');
    await expectText(p, dialog(p).locator('.err'), /100보다 작게/, `${sfx} 150% 오류`);
    await dialog(p).locator('input').fill('10');
    await expectText(p, '.opt-sum', /4,932원 내고 2.3L/, `${sfx} 10% 할인`);
    await dialog(p).getByRole('button', { name: '묶음 개수 늘리기' }).click();
    await p.goBack();
    await p.waitForTimeout(500);
    if (await p.locator('[role=dialog]').count()) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);
    await expectText(p, item(p, 1).locator('.opt-row b'), /2개 묶음 · 10% 할인/, `${sfx} 묶음·행사 요약`);
    await item(p, 1).locator('.opt-row').click();
    await p.waitForTimeout(400);
    await dialog(p).getByRole('radio', { name: '없음' }).click();
    await dialog(p).getByRole('button', { name: '낱개' }).click();
    await dialog(p).getByRole('button', { name: '다 했어요' }).click();
    await p.waitForTimeout(300);

    // 7) 새로고침 뒤 그대로
    await p.reload();
    await p.waitForSelector('section.item');
    await expectText(p, '.verdict', /^우유 큰 것이 우유 작은 것보다 100ml당 56원\(19%\) 싸요$/, `${sfx} 새로고침 복원`);

    // 8) 공유 시트 → 복사
    await p.locator('.result').getByRole('button', { name: '결과 보내기' }).click();
    await p.waitForTimeout(500);
    await expectText(p, '.share-preview', /^단가 비교 결과 \(100ml당\)/, `${sfx} 공유 글`);
    await shot(p, `05-share-${sfx}`);
    await dialog(p).getByRole('button', { name: '글만 복사하기' }).click();
    await p.waitForTimeout(300);
    await toastHas(p, /결과 글을 복사했어요/, `${sfx} 복사 토스트`);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    if (!clip.startsWith('단가 비교 결과') || !clip.includes('입력한 값으로 계산한 결과예요')) problems.push(`${sfx}: 클립보드 '${clip.slice(0, 30)}'`);

    // 9) 기록 남기기 → 새로(되돌리기) → 새로 → 휴지 예시 → 새로 → 기록 화면
    await waitToastGone(p);
    await p.getByRole('button', { name: '기록 남기기' }).click();
    await toastHas(p, /이미 기록에 있어요|최근 기록에 남겼어요/, `${sfx} 기록 토스트`);
    await p.getByRole('button', { name: '새로 비교' }).click();
    await p.waitForTimeout(150);
    if (!(await p.locator('.intro').count())) problems.push(`${sfx}: 새로 비교 뒤 빈 칸이 아님`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.waitForTimeout(150);
    if ((await priceIn(p, 1).inputValue()) !== '5,480') problems.push(`${sfx}: 새로 비교 되돌리기`);
    await p.getByRole('button', { name: '새로 비교' }).click();
    await p.getByRole('button', { name: /예시: 휴지/ }).click();
    await p.waitForTimeout(200);
    await expectText(p, '.verdict', /휴지 24롤이 휴지 30롤보다 1롤당 174원\(28%\) 싸요/, `${sfx} 휴지 예시`);
    // 휴지 1+1 시트(스토어용)
    await item(p, 1).locator('.opt-row').click();
    await p.waitForTimeout(600);
    await expectText(p, '.opt-sum', /21,900원 내고 48롤 받아요/, `${sfx} 휴지 1+1`);
    await shot(p, `04-promo-${sfx}`);
    await p.goBack();
    await p.waitForTimeout(500);
    await p.getByRole('button', { name: '새로 비교' }).click();
    await p.waitForTimeout(150);
    await waitToastGone(p);
    await p.getByRole('button', { name: /최근 기록/ }).click();
    await p.waitForSelector('.bar');
    const recs = await p.locator('.rec').count();
    if (recs !== 2) problems.push(`${sfx}: 기록 ${recs}개(2개여야)`);
    await expectText(p, '.rec-when', /^오늘 오후 6:2\d$/, `${sfx} 기록 시간(KST)`);
    await expectText(p, '.rec-title', /휴지 24롤이 휴지 30롤보다/, `${sfx} 기록 맨 위`);
    await shot(p, `06-history-${sfx}`);
    // 기록 지우기 → 되돌리기 → 기록 열기
    await p.locator('.rec-del').first().click();
    if ((await p.locator('.rec').count()) !== 1) problems.push(`${sfx}: 기록 하나 지우기`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    await p.locator('.rec-main').nth(1).click();
    await p.waitForTimeout(300);
    await expectText(p, '.verdict', /우유 큰 것이 우유 작은 것보다/, `${sfx} 기록 열기`);
    await toastHas(p, /기록을 불러왔어요/, `${sfx} 기록 불러옴`);
    // 홈에서 뒤로 가기를 눌러도 기록 화면으로 돌아가지 않음(첫 화면)
    if (await p.locator('.bar').count()) problems.push(`${sfx}: 기록 열고 기록 화면에 남음`);

    // 10) 세제 4가지(스토어용 결과)
    await p.getByRole('button', { name: '예시 4가지 넣어 보기' }).click();
    await p.waitForTimeout(200);
    if ((await p.locator('.rank li').count()) !== 4) problems.push(`${sfx}: 4가지 결과`);
    await expectText(p, '.rank li.best .rank-name', /세제 3kg/, `${sfx} 세제 가장 싼 것`);
    await waitToastGone(p);
    await p.locator('#result').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 140));
    await p.waitForTimeout(300);
    await shot(p, `08-four-${sfx}`);
    if (!dark && w === 390) await shot(p, `08b-four-full-${sfx}`, true);
    await p.context().close();
  }
}

// 11) 깨진 저장값 → 빈 칸 + 백업
{
  const p = await page({ w: 390, h: 844, dark: false, seed: '{broken' });
  if (!(await p.locator('.intro').count())) problems.push('깨진 값에서 첫 화면 아님');
  const bk = await p.evaluate(() => localStorage.getItem('danga-bigyo.backup'));
  if (bk !== '{broken') problems.push(`백업 ${bk}`);
  await p.context().close();
}
// 12) 글자 120% (320)
{
  const p = await page({ w: 320, h: 640, dark: false });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await fill(p, 0, { price: '18900', amount: '30', unit: '롤' });
  await fill(p, 1, { price: '21900', amount: '24', unit: '롤' });
  await item(p, 1).locator('.opt-row').click();
  await p.waitForTimeout(400);
  await dialog(p).getByRole('radio', { name: '1+1' }).click();
  await shot(p, '10-font120-promo-320');
  await dialog(p).getByRole('button', { name: '다 했어요' }).click();
  await p.waitForTimeout(300);
  await expectText(p, '.verdict', /나가 가보다 1롤당 174원\(28%\) 싸요/, '글자 120% 결과');
  await shot(p, '09-font120-320', true);
  await p.context().close();
}

await b.close();
server.close();
if (DIST === 'dist') {
  ['02-compare-390', '08-four-390', '04-promo-390', '05-share-390', '06-history-390'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 80)) console.log(' -', x);
