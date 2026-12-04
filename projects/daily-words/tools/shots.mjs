// 스크린샷 + 자체 QA: app 폴더에서 `npm run build` 후, projects/daily-words 에서 `node tools/shots.mjs`
// 390x844·360x780(2배), 밝게·어둡게 + 글자 120%. 시계는 서울 시간으로 고정.
// 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·작은 탭(44px 미만)을 재고,
// 흐름(첫 안내·외우기·퀴즈 연타·결과·3일 연속·저장 복원·공유 카드·자정 넘김)을 확인한다.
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
const KEY = 'words.v1';
mkdirSync(OUT, { recursive: true });

// 12-02·12-03에 공부했고 오늘(12-04, 금) 아직 안 함 → 오늘 하면 3일 연속
const LEARNED = ['basic:borrow', 'basic:lend', 'basic:choose', 'basic:decide', 'basic:explain', 'basic:forget', 'basic:remember', 'basic:arrive'];
const keep = {
  level: 'basic',
  cards: Object.fromEntries(LEARNED.map((id, i) => [id, { stage: 1, due: i < 3 ? '2026-12-04' : '2026-12-06', wrong: i === 1 ? 2 : 0 }])),
  days: ['2026-12-02', '2026-12-03'],
  today: null,
  guide: true,
};
const restart = { ...keep, days: ['2026-11-20', '2026-11-21'] };
const doneToday = { ...keep, days: ['2026-12-02', '2026-12-03', '2026-12-04'] };
const T = '2026-12-04T20:00:00+09:00';

const problems = [];
const errors = [];
const b = await chromium.launch();

async function page({ w, h, dark, seed, time = T }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  const tag = `${w}${dark ? '-dark' : ''}`;
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await p.clock.install({ time: new Date(time) });
  await p.goto(BASE);
  await p.waitForSelector('.head, .flash');
  await p.waitForTimeout(400);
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
      if (/^(P|SPAN|H1|H2|H3|B|STRONG)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      if (el.tagName === 'BUTTON' && !el.closest('[role=tablist],[role=radiogroup]') && (rc.height < 43.5 || rc.width < 43.5)) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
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

/** 퀴즈를 끝까지: 매번 첫 보기 고르고 다음 */
async function finishQuiz(p) {
  for (let i = 0; i < 40; i++) {
    if (await p.locator('.done-title').count()) return;
    await p.locator('.choice button').first().click();
    await p.waitForTimeout(40);
    const nx = p.getByRole('button', { name: /다음 문제|오늘 공부 마치기/ });
    await nx.click();
    await p.waitForTimeout(60);
  }
}

for (const [w, h] of [[390, 844], [360, 780]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 처음 온 사람: 안내 → 외우기 → 퀴즈(연타) → 결과
    let p = await page({ w, h, dark });
    if (!(await p.locator('.guide').count())) problems.push(`${sfx}: 첫 사용 안내가 안 보임`);
    await shot(p, `01-first-${sfx}`);
    await btn(p, '알겠어요').click();
    await p.waitForTimeout(200);
    await p.reload();
    await p.waitForSelector('.head');
    await p.waitForTimeout(300);
    if (await p.locator('.guide').count()) problems.push(`${sfx}: 안내 닫은 게 저장 안 됨`);
    await btn(p, '오늘 단어 외우기').click();
    await p.waitForSelector('.flash');
    await btn(p, '뜻 보기').click();
    await p.waitForTimeout(350);
    await shot(p, `02-learn-${sfx}`);
    // '다음 단어' 연타: 5번째에서 멈춰야 함
    const nextWord = btn(p, '다음 단어');
    for (let i = 0; i < 8 && (await nextWord.count()); i++) await nextWord.click({ delay: 0 });
    if ((await p.textContent('.top-gap')).includes('6 /')) problems.push(`${sfx}: 다음 단어 연타로 범위를 넘음`);
    await btn(p, '외웠어요, 퀴즈 풀기').click();
    await p.waitForSelector('.choice');
    // 보기 두 개를 같은 순간에 누르기 → 하나만 반영
    await p.evaluate(() => {
      const bs = document.querySelectorAll('.choice button');
      bs[0].click();
      bs[1].click();
      bs[2].click();
    });
    await p.waitForTimeout(300);
    const pressed = await p.locator('.choice button[aria-pressed=true]').count();
    if (pressed !== 1) problems.push(`${sfx}: 보기 연타로 ${pressed}개가 눌림`);
    const s1 = await stored(p);
    const graded = Object.keys(s1.cards).length;
    if (graded !== 1) problems.push(`${sfx}: 보기 연타로 ${graded}개 기록됨(기대 1)`);
    await shot(p, `03-quiz-${sfx}`);
    // '다음 문제' 연타 → 문제를 건너뛰지 않음
    const before = await p.textContent('.top-gap');
    await p.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('다음 문제'));
      b.click();
      b.click();
    });
    await p.waitForTimeout(200);
    const afterTxt = await p.textContent('.top-gap');
    const n0 = Number(before.split(' /')[0]);
    const n1 = Number(afterTxt.split(' /')[0]);
    if (n1 !== n0 + 1) problems.push(`${sfx}: 다음 문제 연타로 ${n0}→${n1}`);
    await finishQuiz(p);
    await p.waitForSelector('.done-title');
    await p.waitForTimeout(350);
    await shot(p, `04-done-first-${sfx}`);
    const s2 = await stored(p);
    if (Object.keys(s2.cards).length !== 5 || s2.days.join() !== '2026-12-04') problems.push(`${sfx}: 첫 공부 기록 이상 ${Object.keys(s2.cards).length} ${s2.days}`);
    await btn(p, '처음 화면').click();
    await p.waitForTimeout(300);
    if ((await p.textContent('.big-num')) !== '1일') problems.push(`${sfx}: 첫날 연속 표시 ${await p.textContent('.big-num')}`);
    await shot(p, `05-home-after-first-${sfx}`);
    await p.context().close();

    // 2) 어제까지 2일 → 오늘 하면 3일 연속 축하
    p = await page({ w, h, dark, seed: keep });
    const line = await p.textContent('.hero-line');
    if (line !== '오늘 공부하면 3일 연속이에요') problems.push(`${sfx}: 이어짐 문구 '${line}'`);
    await shot(p, `06-home-keep-${sfx}`);
    if (!dark && w === 390) await shot(p, `06b-home-keep-full-${sfx}`, true);
    await btn(p, '오늘 단어 외우기').click();
    await p.waitForSelector('.flash');
    for (let i = 0; i < 4; i++) await btn(p, '다음 단어').click();
    await btn(p, '외웠어요, 퀴즈 풀기').click();
    await finishQuiz(p);
    await p.waitForSelector('.done-title');
    await p.waitForTimeout(350);
    if (!(await p.locator('.milestone', { hasText: '3일 연속 공부했어요!' }).count())) problems.push(`${sfx}: 3일 연속 축하가 안 보임`);
    await shot(p, `07-done-3days-${sfx}`);
    // 저장 복원: 새로고침해도 3일·축하 줄 유지
    await p.reload();
    await p.waitForSelector('.head');
    await p.waitForTimeout(300);
    if ((await p.textContent('.big-num')) !== '3일') problems.push(`${sfx}: 새로고침 뒤 연속 ${await p.textContent('.big-num')}`);
    if (!(await p.locator('.milestone', { hasText: '오늘로 3일 연속!' }).count())) problems.push(`${sfx}: 새로고침 뒤 이정표 줄 없음`);
    await shot(p, `08-home-3days-${sfx}`);
    // 공유 카드: 토스 밖에서는 이미지를 띄운다(연타해도 한 번)
    const share = btn(p, '오늘 단어 카드 공유하기');
    await share.scrollIntoViewIfNeeded();
    await p.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('오늘 단어 카드 공유하기'));
      b.click();
      b.click();
    });
    await p.waitForSelector('.share-img img', { timeout: 5000 }).catch(() => problems.push(`${sfx}: 공유 카드 이미지가 안 뜸`));
    if ((await p.locator('.share-img img').count()) > 1) problems.push(`${sfx}: 공유 카드가 두 번 뜸`);
    await p.locator('.share-img').scrollIntoViewIfNeeded().catch(() => {});
    await p.waitForTimeout(200);
    await shot(p, `09-share-${sfx}`);
    if (!dark && w === 390) {
      const url = await p.getAttribute('.share-img img', 'src');
      if (url) writeFileSync(`${OUT}/share-card.png`, Buffer.from(url.split(',')[1], 'base64'));
    }
    await p.context().close();

    // 3) 끊긴 뒤 다시 시작
    p = await page({ w, h, dark, seed: restart });
    const l2 = await p.textContent('.hero-line');
    if (!l2.includes('다시 시작해도 괜찮아요')) problems.push(`${sfx}: 다시 시작 문구 '${l2}'`);
    if ((await p.textContent('.big-num')) !== '0일') problems.push(`${sfx}: 끊긴 뒤 연속 ${await p.textContent('.big-num')}`);
    await shot(p, `10-home-restart-${sfx}`);
    await p.context().close();
  }
}

// 자정 넘김: 오늘 공부한 채로 켜 두면 다음 날 '오늘 공부하면 4일 연속'
{
  const p = await page({ w: 390, h: 844, dark: false, seed: doneToday, time: '2026-12-04T23:59:40+09:00' });
  const a = await p.textContent('.hero-line');
  await p.clock.runFor(45_000);
  await p.waitForTimeout(300);
  const z = await p.textContent('.hero-line');
  if (a !== '7일 연속까지 4일 남았어요' || z !== '오늘 공부하면 4일 연속이에요') problems.push(`자정 넘김: '${a}' → '${z}'`);
  const today = await p.locator('.week li.today .dot').count();
  if (today !== 1) problems.push('자정 넘김: 오늘 점 표시 이상');
  await p.context().close();
}

// 첫 안내의 '바로 시작하기': 한 번에 외우기 화면으로, 안내는 다시 안 뜸
{
  const p = await page({ w: 360, h: 780, dark: false });
  await btn(p, '바로 시작하기').click();
  await p.waitForSelector('.flash');
  const s = await stored(p);
  if (!s || s.guide !== true) problems.push('바로 시작: 안내 닫힘이 저장 안 됨');
  await p.context().close();
}

// 해외 시간대(뉴욕)에서도 한국 날짜로
{
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'America/New_York' });
  await c.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(keep)]);
  const p = await c.newPage();
  // 뉴욕 12-03 저녁 9시 = 한국 12-04 오전 11시 → 12-02·03 기록이면 '오늘 공부하면 3일'
  await p.clock.install({ time: new Date('2026-12-03T21:00:00-05:00') });
  await p.goto(BASE);
  await p.waitForSelector('.head');
  const l = await p.textContent('.hero-line');
  if (l !== '오늘 공부하면 3일 연속이에요') problems.push(`뉴욕 시간대: '${l}'`);
  await c.close();
}

// 글자 120%, 작은 화면
for (const dark of [false, true]) {
  const p = await page({ w: 360, h: 780, dark, seed: keep });
  await p.addStyleTag({ content: 'html{font-size:120%}' });
  await p.waitForTimeout(200);
  await shot(p, `11-font120-360${dark ? '-dark' : ''}`, true);
  await p.context().close();
}

// 움직임 줄이기 설정
{
  const c = await b.newContext({ viewport: { width: 360, height: 780 }, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await c.newPage();
  await p.goto(BASE);
  await p.waitForSelector('.head');
  const anim = await p.evaluate(() => getComputedStyle(document.querySelector('.plant')).animationName);
  if (anim !== 'none') problems.push(`움직임 줄이기: 화분 애니메이션 ${anim}`);
  await c.close();
}

await b.close();
server.close();
const report = { problems, errors };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개`);
for (const x of [...problems, ...errors].slice(0, 60)) console.log(' -', x);
