// 스크린샷 + 자체 QA: app 폴더에서 `npm run build:preview`(또는 `npm run build`) 후,
// projects/ladder-team 에서 `node tools/shots.mjs [dist-preview|dist]`
// 390x844·320x640(2배), 밝게·어둡게. 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·작은 탭(44px 미만)·글자 대비를 잰다.
// 흐름: 예시 이름 → 이름 더하기·같은 이름·빼기/되돌리기 → 사다리(빠른 연타·모두 공개) → 공유 글·복사 → 다시 섞기 → 결과 코드로 같은 결과
// → 팀 나누기(3팀·같은 팀 금지) → 순서 정하기 → 명단 저장·불러오기 → 새로고침 복원 → 뒤로 가기.
// 따로: 12명 사다리(320), 13명 막힘, 글자 120%, 움직임 줄이기, 깨진 저장값, 화면 글 금지어.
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
await new Promise((r) => server.listen(5181, r));
const BASE = 'http://localhost:5181/';
const KEY = 'sadari-team.v1';
const BANNED = /내기|벌금|도박|베팅|배팅|판돈|술값|원 ?걸기|돈 ?걸기|복불복|벌칙|당첨|꽝|게임|점수|레벨/;
mkdirSync(OUT, { recursive: true });

const problems = [];
const errors = [];
const b = await chromium.launch();

async function page({ w, h, dark, seed, reduce }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference', locale: 'ko-KR' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, seed]);
  const p = await c.newPage();
  const tag = `${w}${dark ? '-dark' : ''}`;
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await p.goto(BASE);
  await p.waitForSelector('.app:not(.boot)');
  await p.waitForTimeout(300);
  return p;
}

async function measure(p, name) {
  const r = await p.evaluate((bannedSrc) => {
    const out = [];
    const W = window.innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`가로 넘침 ${document.documentElement.scrollWidth}>${W}`);
    if (new RegExp(bannedSrc).test(document.body.innerText)) out.push(`금지어: ${document.body.innerText.match(new RegExp(bannedSrc))[0]}`);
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
      if (el.closest('.toast, [aria-hidden=true]') || el.closest('button:disabled') || el.closest(':disabled')) continue;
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
  }, BANNED.source);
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
const cta = (p) => p.locator('.actions .tds-mobile-button').first();
const addInput = (p) => p.locator('.add-row input');
const chips = (p) => p.locator('.name-chip');
const toastHas = (p, re, label) => expectText(p, '.toast', re, label);
const codeNow = (p) => textOf(p.locator('.fair .code'));
const resultTop = async (p, off = 70) => {
  await p.locator('#result').evaluate((el, o) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - o), off);
  await p.waitForTimeout(250);
};
async function addNamesVia(p, text) {
  await addInput(p).fill(text);
  await addInput(p).press('Enter');
  await p.waitForTimeout(100);
}
async function copyShare(p) {
  await p.locator('#result').getByRole('button', { name: '공유하기', exact: true }).click();
  await p.waitForTimeout(450);
  await dialog(p).getByRole('button', { name: '글만 복사하기' }).click();
  await p.waitForTimeout(300);
  return p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
}

for (const [w, h] of [[390, 844], [320, 640]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    const p = await page({ w, h, dark });
    // 1) 첫 화면
    await expectText(p, '.intro-title', /당번·팀·순서를 공정하게 정해요/, `${sfx} 첫 화면`);
    if (!(await cta(p).isDisabled())) problems.push(`${sfx}: 이름 없이 만들기가 눌림`);
    await shot(p, `01-start-${sfx}`);

    // 2) 이름 넣기
    await p.getByRole('button', { name: '예시 6명 넣어 보기' }).click();
    if ((await chips(p).count()) !== 6) problems.push(`${sfx}: 예시 6명`);
    await addNamesVia(p, '지수, 유나');
    await toastHas(p, /지수는 이미 있어요/, `${sfx} 같은 이름`);
    if ((await chips(p).count()) !== 7) problems.push(`${sfx}: 유나 더하기 ${await chips(p).count()}`);
    await chips(p).last().click();
    if ((await chips(p).count()) !== 6) problems.push(`${sfx}: 이름 빼기`);
    await p.getByRole('button', { name: '되돌리기' }).click();
    if ((await chips(p).count()) !== 7) problems.push(`${sfx}: 빼기 되돌리기`);
    await chips(p).last().click(); // 다시 6명

    // 3) 사다리 만들기 → 빠른 연타 → 모두 공개
    await cta(p).click();
    await p.waitForTimeout(500);
    if ((await p.locator('.lad-name').count()) !== 6) problems.push(`${sfx}: 사다리 이름 6개`);
    if ((await p.locator('.lad-end').filter({ hasText: /^\?$/ }).count()) !== 6) problems.push(`${sfx}: 처음엔 결과가 가려져야`);
    await resultTop(p);
    const names = p.locator('.lad-name');
    // 같은 순간 여러 번(연타): 같은 이름 3번 + 다른 이름 2개
    await p.evaluate(() => { const bs = [...document.querySelectorAll('.lad-name')]; for (const i of [0, 0, 0, 2, 4, 2]) bs[i].click(); });
    await p.waitForTimeout(250);
    const routes = await p.locator('.route').count();
    if (routes !== 3) problems.push(`${sfx}: 연타 뒤 줄 ${routes}개(3개여야)`);
    await p.waitForTimeout(400);
    if (w === 390) {
      await p.locator('.toast').waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
      await resultTop(p, 16);
      await shot(p, `02-ladder-trace-${sfx}`);
    }
    await p.waitForTimeout(2300);
    if ((await p.locator('.lad-list li').count()) !== 3) problems.push(`${sfx}: 결과 목록 ${await p.locator('.lad-list li').count()}개(3개여야)`);
    await p.getByRole('button', { name: '모두 공개' }).click();
    await p.waitForTimeout(2800);
    if ((await p.locator('.lad-list li').count()) !== 6) problems.push(`${sfx}: 모두 공개 뒤 ${await p.locator('.lad-list li').count()}개`);
    const duty = await p.locator('.lad-end.open').filter({ hasText: /^당번$/ }).count();
    if (duty !== 1) problems.push(`${sfx}: 당번 ${duty}명`);
    await expectText(p, '#result h2', /^사다리 결과$/, `${sfx} 결과 제목`);
    await expectText(p, '.fair', /공정하게 섞었어요 · 코드 [2-9A-Z]{3}-[2-9A-Z]{3}/, `${sfx} 공정 안내`);
    await resultTop(p, 10);
    await shot(p, `03-ladder-open-${sfx}`);

    // 4) 공유 글 → 복사
    const code1 = await codeNow(p);
    await p.locator('#result').getByRole('button', { name: '공유하기', exact: true }).click();
    await p.waitForTimeout(450);
    await expectText(p, '.share-preview', /^사다리 결과 \(6명\)/, `${sfx} 공유 글`);
    await shot(p, `05-share-${sfx}`);
    await dialog(p).getByRole('button', { name: '글만 복사하기' }).click();
    await p.waitForTimeout(300);
    await toastHas(p, /결과 글을 복사했어요/, `${sfx} 복사`);
    const clip1 = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    if (!clip1.includes(`결과 코드 ${code1}`) || !clip1.includes('당번: ')) problems.push(`${sfx}: 클립보드 '${clip1.slice(0, 40)}'`);

    // 5) 다시 섞기 → 코드가 바뀜 → 옛 코드로 확인하면 같은 결과
    await cta(p).click();
    await p.waitForTimeout(400);
    const code2 = await codeNow(p);
    if (code2 === code1) problems.push(`${sfx}: 다시 섞어도 코드가 같음`);
    if ((await p.locator('.lad-list li').count()) !== 0) problems.push(`${sfx}: 다시 섞은 뒤 결과가 남음`);
    await p.locator('#result').getByRole('button', { name: '코드로 확인' }).click();
    await p.waitForTimeout(400);
    await dialog(p).locator('input').fill('AB12');
    await dialog(p).getByRole('button', { name: '이 코드로 보기' }).click();
    await expectText(p, dialog(p).locator('.err'), /6글자/, `${sfx} 잘못된 코드`);
    await dialog(p).locator('input').fill(code1.toLowerCase());
    await dialog(p).getByRole('button', { name: '이 코드로 보기' }).click();
    await p.waitForTimeout(400);
    if ((await codeNow(p)) !== code1) problems.push(`${sfx}: 코드로 확인 뒤 코드 ${await codeNow(p)}`);
    const clip2 = await copyShare(p);
    if (clip2 !== clip1) problems.push(`${sfx}: 같은 코드인데 다른 결과`);

    // 6) 팀 나누기: 3팀 + 같은 팀 금지(지수·하늘)
    await p.evaluate(() => window.scrollTo(0, 0));
    await seg(p, '팀 나누기');
    await p.waitForTimeout(200);
    await p.getByRole('button', { name: '팀 수 늘리기' }).click();
    await expectText(p, '.set-card .hint', /6명 → 3팀 \(2·2·2명\)/, `${sfx} 팀 미리 보기`);
    await p.getByRole('button', { name: '+ 더하기' }).click();
    await p.waitForTimeout(450);
    await dialog(p).getByRole('checkbox', { name: '지수' }).click();
    await dialog(p).getByRole('checkbox', { name: '하늘' }).click();
    await dialog(p).getByRole('button', { name: /지수·하늘 다른 팀으로/ }).click();
    await p.waitForTimeout(300);
    if ((await p.locator('.pair-list li').count()) !== 1) problems.push(`${sfx}: 짝 조건 1개`);
    await cta(p).click();
    await p.waitForTimeout(600);
    const teams = await p.locator('.team-names').allTextContents();
    if (teams.length !== 3) problems.push(`${sfx}: 팀 ${teams.length}개`);
    if (teams.some((t) => t.includes('지수') && t.includes('하늘'))) problems.push(`${sfx}: 같은 팀 금지가 안 지켜짐`);
    await resultTop(p, 10);
    await shot(p, `04-team-${sfx}`);

    // 7) 순서 정하기
    await p.evaluate(() => window.scrollTo(0, 0));
    await seg(p, '순서');
    await p.waitForTimeout(200);
    await cta(p).click();
    await p.waitForTimeout(500);
    await p.getByRole('button', { name: '한 번에 보기' }).click();
    await p.waitForTimeout(300);
    if ((await p.locator('.order li.open').count()) !== 6) problems.push(`${sfx}: 순서 6명 모두 열림`);
    await p.waitForTimeout(2200); // 돌던 시간이 끝나도 다시 닫히지 않아야
    if ((await p.locator('.order li.open').count()) !== 6) problems.push(`${sfx}: 한 번에 보기 뒤 다시 닫힘`);
    await resultTop(p, 10);
    await shot(p, `06-order-${sfx}`);

    // 8) 명단 저장 → 명단 화면 → 뒤로 → 새로고침 복원
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.getByRole('button', { name: '이 명단 저장' }).click();
    await p.waitForTimeout(450);
    await dialog(p).getByRole('button', { name: '친구 모임' }).click();
    await dialog(p).getByRole('button', { name: '저장하기' }).click();
    await p.waitForTimeout(300);
    await toastHas(p, /명단을 저장했어요/, `${sfx} 명단 저장`);
    await p.evaluate(() => { const ls = JSON.parse(localStorage.getItem('sadari-team.v1')); ls.lists.push({ id: 'l9', title: '회사 팀', names: ['민지', '준호', '서연', '태오', '수아', '건우', '하린', '시우'] }); localStorage.setItem('sadari-team.v1', JSON.stringify(ls)); });
    await p.reload();
    await p.waitForSelector('.app:not(.boot)');
    if ((await chips(p).count()) !== 6) problems.push(`${sfx}: 새로고침 뒤 명단`);
    if (!(await p.locator('.order').count())) problems.push(`${sfx}: 새로고침 뒤 순서 결과가 없음`);
    await p.getByRole('button', { name: /저장한 명단/ }).click();
    await p.waitForSelector('.bar');
    if ((await p.locator('.rec').count()) !== 2) problems.push(`${sfx}: 저장한 명단 ${await p.locator('.rec').count()}개`);
    await shot(p, `07-lists-${sfx}`);
    await p.goBack();
    await p.waitForTimeout(300);
    if (await p.locator('.bar').count()) problems.push(`${sfx}: 뒤로 가기로 명단 화면이 안 닫힘`);
    await p.getByRole('button', { name: /저장한 명단/ }).click();
    await p.locator('.rec-main').nth(1).click();
    await p.waitForTimeout(300);
    await toastHas(p, /'친구 모임' 명단을 불러왔어요|'회사 팀' 명단을 불러왔어요/, `${sfx} 명단 불러오기`);
    // 시트는 뒤로 가기로 닫힌다
    await p.getByRole('button', { name: '어떻게 공정하게 섞나요?' }).click();
    await p.waitForTimeout(400);
    await p.goBack();
    await p.waitForTimeout(400);
    if (await p.locator('[role=dialog]').count()) problems.push(`${sfx}: 뒤로 가기로 시트가 안 닫힘`);
    await p.context().close();
  }
}

// 9) 12명 사다리(320·390) + 13명이면 막힘 + 직접 쓰기
for (const [w, h, dark] of [[320, 640, false], [390, 844, false], [320, 640, true]]) {
  const sfx = `${w}${dark ? '-dark' : ''}`;
  const p = await page({ w, h, dark });
  await addNamesVia(p, '지수,하늘,도윤,민지,준호,서연,유나,태오,수아,건우,하린,시우');
  if ((await chips(p).count()) !== 12) problems.push(`12명 ${sfx}: ${await chips(p).count()}`);
  await p.locator('.kind-pick [role=radio]', { hasText: '직접 쓰기' }).click();
  await p.locator('.label-grid input').nth(0).fill('청소');
  await p.locator('.label-grid input').nth(1).fill('');
  await p.getByRole('button', { name: '+ 발표' }).click();
  if ((await p.locator('.label-grid input').nth(1).inputValue()) !== '발표') problems.push(`12명 ${sfx}: 빈 칸 채우기`);
  await cta(p).click();
  await p.waitForTimeout(500);
  await resultTop(p, 10);
  await p.getByRole('button', { name: '모두 공개' }).click();
  await p.getByRole('button', { name: '모두 공개' }).click({ force: true }).catch(() => {});
  await p.waitForTimeout(2900);
  if ((await p.locator('.lad-list li').count()) !== 12) problems.push(`12명 ${sfx}: 결과 ${await p.locator('.lad-list li').count()}개`);
  if ((await p.locator('.lad-end.open', { hasText: /^청소$/ }).count()) !== 1) problems.push(`12명 ${sfx}: 청소 칸`);
  await shot(p, `08-ladder12-${sfx}`);
  await shot(p, `08b-ladder12-full-${sfx}`, true);
  if (w === 320 && !dark) {
    await addNamesVia(p, '예준');
    await expectText(p, '.actions .err', /사다리는 12명까지예요/, '13명 막힘');
    if (!(await cta(p).isDisabled())) problems.push('13명인데 사다리 만들기가 눌림');
    if (await p.locator('#result').count()) problems.push('13명인데 사다리 결과가 남음');
  }
  await p.context().close();
}

// 10) 움직임 줄이기: 누르면 바로 결과, 순서도 한 번에
{
  const p = await page({ w: 390, h: 844, dark: false, reduce: true });
  await p.getByRole('button', { name: '예시 6명 넣어 보기' }).click();
  await cta(p).click();
  await p.waitForTimeout(200);
  await p.locator('.lad-name').first().click();
  await p.waitForTimeout(100);
  if ((await p.locator('.lad-list li').count()) !== 1) problems.push('움직임 줄이기: 바로 결과가 안 나옴');
  await p.getByRole('button', { name: '모두 공개' }).click();
  await p.waitForTimeout(100);
  if ((await p.locator('.lad-list li').count()) !== 6) problems.push('움직임 줄이기: 모두 공개');
  await seg(p, '순서');
  await cta(p).click();
  await p.waitForTimeout(150);
  if ((await p.locator('.order li.open').count()) !== 6) problems.push('움직임 줄이기: 순서 한 번에');
  await p.context().close();
}
// 11) 깨진 저장값 → 빈 화면 + 백업
{
  const p = await page({ w: 390, h: 844, dark: false, seed: '{broken' });
  if (!(await p.locator('.intro').count())) problems.push('깨진 값에서 첫 화면 아님');
  const bk = await p.evaluate(() => localStorage.getItem('sadari-team.backup'));
  if (bk !== '{broken') problems.push(`백업 ${bk}`);
  await p.context().close();
}
// 12) 글자 120% (320): 팀 설정·사다리
{
  const p = await page({ w: 320, h: 640, dark: false });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await addNamesVia(p, '지수,하늘,도윤,민지,준호,서연,유나,태오');
  await cta(p).click();
  await p.waitForTimeout(400);
  await p.getByRole('button', { name: '모두 공개' }).click();
  await p.waitForTimeout(2800);
  await shot(p, '09-font120-ladder-320', true);
  await p.evaluate(() => window.scrollTo(0, 0));
  await seg(p, '팀 나누기');
  await seg(p, '한 팀 인원으로');
  await p.waitForTimeout(200);
  await cta(p).click();
  await p.waitForTimeout(500);
  await shot(p, '10-font120-team-320', true);
  await p.context().close();
}

await b.close();
server.close();
if (DIST === 'dist') {
  ['02-ladder-trace-390', '03-ladder-open-390', '04-team-390', '06-order-390', '05-share-390'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
const report = { dist: DIST, problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 80)) console.log(' -', x);
