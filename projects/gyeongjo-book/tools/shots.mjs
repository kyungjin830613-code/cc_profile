// 스크린샷 + 자체 QA: app 폴더에서 `npm run build` 후, projects/gyeongjo-book 에서 `node tools/shots.mjs`
// 390x844·360x780·320x640(2배), 밝게·어둡게 + 글자 120%·130%. 시계는 서울 시간 2026-12-04 저녁으로 고정.
// 화면마다 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·작은 탭(44px 미만)을 재고,
// 흐름(첫 안내·첫 기록·저장 연타·새로고침 복원·0.1.x 기록 옮기기·사람 화면·뒤로 가기·검색·한 해 정리·공유 카드·
// 백업 왕복·깨진 백업·장례식 기록의 차분한 반응·지우기 두 번 확인)을 확인한다.
// 예시 이름은 모두 옛이야기 인물에 '예시'를 붙인 지어낸 이름이다.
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
const K2 = 'book.v2';
const K1 = 'entries.v1';
mkdirSync(OUT, { recursive: true });

const M = 10_000;
let n = 0;
const E = (name, direction, amount, event, date, relation = 'friend', memo = '') => ({ id: `s${n++}`, name, relation, event, direction, amount: amount * M, date, memo });
const SAMPLE = [
  E('예시 이몽룡', 'gave', 10, 'wedding', '2026-12-12', 'friend', '토요일 낮 12시'),
  E('예시 홍길동', 'gave', 10, 'wedding', '2026-10-17', 'closeCoworker'),
  E('예시 심청', 'gave', 5, 'funeral', '2026-09-03', 'coworker'),
  E('예시 성춘향', 'gave', 5, 'firstBirthday', '2026-06-20', 'bestFriend'),
  E('예시 성춘향', 'gave', 20, 'wedding', '2026-05-09', 'bestFriend'),
  E('예시 흥부', 'received', 10, 'wedding', '2025-11-08', 'family', '부부가 같이 오심'),
  E('예시 홍길동', 'received', 15, 'wedding', '2025-11-08', 'closeCoworker'),
  E('예시 성춘향', 'received', 20, 'wedding', '2025-11-08', 'bestFriend'),
  E('예시 심청', 'received', 5, 'wedding', '2025-11-08', 'coworker'),
  E('예시 흥부', 'gave', 30, 'wedding', '2026-03-14', 'family'),
];
const SEED = { v: 2, entries: SAMPLE, guide: true };
const T = '2026-12-04T20:00:00+09:00';

const problems = [];
const errors = [];
const browser = await chromium.launch();
// TDS 아이콘은 토스 서버(static.toss.im)에서 받아 온다. 이 점검 환경은 밖으로 못 나가므로 빈 그림으로 대신한다.
const outside = [];
const b = {
  close: () => browser.close(),
  async newContext(o) {
    const c = await browser.newContext(o);
    await c.route(/^https?:\/\/(?!localhost)/, (r) => {
      outside.push(new URL(r.request().url()).host);
      return r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"/>' });
    });
    return c;
  },
};

async function page({ w, h, dark, seed, seedV1, time = T, font }) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.addInitScript(
    ([k2, v2, k1, v1]) => {
      if (v2 && !localStorage.getItem(k2) && !sessionStorage.getItem('seeded')) localStorage.setItem(k2, v2);
      if (v1 && !sessionStorage.getItem('seeded')) localStorage.setItem(k1, v1);
      sessionStorage.setItem('seeded', '1');
      window.__vib = 0;
      navigator.vibrate = () => {
        window.__vib++;
        return true;
      };
    },
    [K2, seed ? JSON.stringify(seed) : null, K1, seedV1 ? JSON.stringify(seedV1) : null],
  );
  const p = await c.newPage();
  const tag = `${w}${dark ? '-dark' : ''}`;
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(`[${tag}] ${m.text()}`);
  });
  p.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await p.clock.install({ time: new Date(time) });
  await p.goto(BASE);
  await p.waitForSelector('.head');
  if (font) await p.addStyleTag({ content: `html{font-size:${font}%}` });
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
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement)
        if (getComputedStyle(a).overflowX !== 'visible') {
          clipped = true;
          break;
        }
      if (!clipped && (rc.right > W + 1 || rc.left < -1)) out.push(`화면 밖: ${el.tagName}.${el.className} (${Math.round(rc.left)}~${Math.round(rc.right)})`);
      if (/^(P|SPAN|H1|H2|H3|B|STRONG|TD|TH)$/.test(el.tagName) && !el.closest('.tds-mobile-button, button') && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1)
        out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      if (el.tagName === 'BUTTON' && !el.closest('[role=tablist],[role=radiogroup]') && (rc.height < 43.5 || rc.width < 43.5)) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
    }
    return out;
  });
  for (const x of r) problems.push(`${name}: ${x}`);
}
let saveFiles = true;
const shot = async (p, name, full = false) => {
  await measure(p, name);
  if (saveFiles) await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
};
const btn = (p, name) => p.getByRole('button', { name, exact: true });
const stored = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), K2);
const tab = async (p, name) => {
  await p.locator('[role=tab]', { hasText: name }).first().click();
  await p.waitForTimeout(250);
};
async function fillRecord(p, { name, amount, event }) {
  await p.getByLabel('이름', { exact: true }).fill(name);
  await p.getByLabel('금액(만원)', { exact: true }).fill(String(amount));
  if (event) await p.locator('[aria-label="경조사"] button', { hasText: event }).click();
}
/** 저장 버튼을 한 순간에 두 번 누른다(연타) */
async function saveTwice(p) {
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '저장');
    b.click();
    b.click();
  });
  await p.waitForTimeout(400);
}

for (const [w, h] of [[390, 844], [360, 780]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}${dark ? '-dark' : ''}`;
    // 1) 처음 온 사람: 안내 → 첫 기록(저장 연타) → 새로고침 복원
    let p = await page({ w, h, dark });
    if (!(await p.locator('.guide').count())) problems.push(`${sfx}: 첫 사용 안내가 안 보임`);
    if (!(await p.locator('.empty').count())) problems.push(`${sfx}: 빈 화면 안내가 안 보임`);
    await shot(p, `01-first-${sfx}`);
    await btn(p, '첫 기록 적기').click();
    await p.waitForTimeout(400);
    await fillRecord(p, { name: '예시 홍길동', amount: 10 });
    await shot(p, `02-add-sheet-${sfx}`);
    await saveTwice(p);
    const s1 = await stored(p);
    if (s1?.entries?.length !== 1) problems.push(`${sfx}: 저장 연타로 ${s1?.entries?.length}건(기대 1)`);
    if (s1?.guide !== true) problems.push(`${sfx}: 안내 닫힘이 저장 안 됨`);
    await p.reload();
    await p.waitForSelector('.head');
    await p.waitForTimeout(300);
    if (await p.locator('.guide').count()) problems.push(`${sfx}: 새로고침 뒤 안내가 다시 뜸`);
    if (!(await p.getByText('예시 홍길동').count())) problems.push(`${sfx}: 새로고침 뒤 기록이 사라짐`);
    await p.context().close();

    // 2) 기록이 쌓인 장부
    p = await page({ w, h, dark, seed: SEED });
    if (!(await p.locator('.soon li').count())) problems.push(`${sfx}: 다가오는 날이 안 보임`);
    await shot(p, `03-home-${sfx}`);
    if (!dark && w === 390) await shot(p, `03b-home-full-${sfx}`, true);
    // 검색: 띄어쓰기·'님' 무시
    await p.getByPlaceholder('이름으로 찾기').fill('성 춘향님');
    await p.waitForTimeout(200);
    const found = await p.locator('.list li, .list > *').filter({ hasText: '예시 성춘향' }).count();
    if (!found) problems.push(`${sfx}: '성 춘향님' 검색에 안 나옴`);
    await p.getByPlaceholder('이름으로 찾기').fill('');
    // 사람 화면 + 뒤로 가기
    await p.getByText('예시 성춘향', { exact: true }).first().click();
    await p.waitForSelector('.two');
    const two = await p.textContent('.two');
    if (!two.includes('20만원') || !two.includes('25만원')) problems.push(`${sfx}: 성춘향 주고받은 합계 이상 '${two}'`);
    await shot(p, `04-person-${sfx}`);
    await p.goBack();
    await p.waitForTimeout(300);
    if (!(await p.locator('.stats').count())) problems.push(`${sfx}: 뒤로 가기로 목록에 안 돌아옴`);
    // 기록 탭
    await tab(p, '기록');
    await shot(p, `05-book-${sfx}`);
    // 얼마 낼까
    await tab(p, '얼마 낼까');
    await p.getByLabel('누구 경조사예요?').fill('예시 홍길동');
    await p.waitForTimeout(200);
    if (!(await p.locator('.basis').count())) problems.push(`${sfx}: 장부 기록 기준이 안 뜸`);
    await shot(p, `06-advise-${sfx}`);
    await p.locator('[aria-label="어떤 경조사"] button', { hasText: '장례식' }).click();
    await p.waitForTimeout(150);
    if (await p.getByRole('button', { name: /공유/ }).count()) problems.push(`${sfx}: 장례식인데 공유 버튼이 보임`);
    // 한 해
    await tab(p, '한 해');
    await shot(p, `07-year-${sfx}`);
    if (!dark && w === 390) await shot(p, `07b-year-full-${sfx}`, true);
    await btn(p, '한 해 정리 카드 만들기').click();
    await p.waitForSelector('.preview');
    await p.waitForTimeout(300);
    await shot(p, `08-card-${sfx}`);
    if (!dark && w === 390) {
      const url = await p.getAttribute('.preview', 'src');
      if (url) writeFileSync(`${OUT}/share-card.png`, Buffer.from(url.split(',')[1], 'base64'));
    }
    // 공유(토스 밖: 복사 + 이미지 띄우기), 연타해도 한 번
    await p.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '공유하기');
      b.click();
      b.click();
    });
    await p.waitForTimeout(600);
    if ((await p.locator('.share-img img').count()) > 1) problems.push(`${sfx}: 공유 카드가 두 번 뜸`);
    // 깨진 백업 불러오기 → 이유 보이고 장부 그대로
    await btn(p, '백업 불러오기').click();
    await p.waitForTimeout(400);
    await p.getByLabel('백업 글').fill('{"entries": [ 깨진 글');
    await btn(p, '불러오기').click();
    await p.waitForTimeout(200);
    if (!(await p.locator('.error').count())) problems.push(`${sfx}: 깨진 백업에 안내가 없음`);
    await shot(p, `09-import-bad-${sfx}`);
    const s2 = await stored(p);
    if (s2.entries.length !== SAMPLE.length) problems.push(`${sfx}: 깨진 백업으로 장부가 바뀜`);
    await p.context().close();
  }
}

// 백업 왕복: 장부 A의 백업 글을 빈 장부 B에 붙여 넣기(두 번 넣어도 늘지 않음)
{
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul', permissions: ['clipboard-read', 'clipboard-write'] });
  await c.addInitScript(([k, v]) => {
    if (!sessionStorage.getItem('s')) localStorage.setItem(k, v);
    sessionStorage.setItem('s', '1');
  }, [K2, JSON.stringify(SEED)]);
  const p = await c.newPage();
  await p.goto(BASE);
  await p.waitForSelector('.head');
  await tab(p, '한 해');
  await btn(p, '백업 글 복사하기').click();
  await p.waitForTimeout(300);
  const text = await p.evaluate(() => navigator.clipboard.readText());
  await p.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 2, entries: [], guide: true })), K2);
  await p.reload();
  await p.waitForSelector('.head');
  await tab(p, '한 해');
  for (let i = 0; i < 2; i++) {
    await btn(p, '백업 불러오기').click();
    await p.waitForTimeout(400);
    await p.getByLabel('백업 글').fill(text);
    await btn(p, '불러오기').click();
    await p.waitForTimeout(400);
  }
  const s = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), K2);
  if (s.entries.length !== SAMPLE.length) problems.push(`백업 왕복: ${s.entries.length}건(기대 ${SAMPLE.length})`);
  await c.close();
}

// 0.1.x 기록(entries.v1)에서 업데이트
{
  const old = SAMPLE.slice(5).map((e) => ({ ...e, date: e.date }));
  const p = await page({ w: 360, h: 780, dark: false, seedV1: old });
  if (await p.locator('.guide').count()) problems.push('옛 기록: 써 본 사람인데 첫 안내가 뜸');
  const note = await p.textContent('.note');
  if (!note.includes(`이전 기록 ${old.length}건`)) problems.push(`옛 기록: 옮김 안내 '${note}'`);
  await shot(p, '10-migrated-360');
  const s = await stored(p);
  if (s?.entries?.length !== old.length) problems.push(`옛 기록: v2에 ${s?.entries?.length}건`);
  await p.reload();
  await p.waitForSelector('.head');
  await p.waitForTimeout(300);
  if ((await p.textContent('.note')).includes('이전 기록')) problems.push('옛 기록: 새로고침마다 옮김 안내가 다시 뜸');
  await p.context().close();
}

// 장례식 기록은 차분하게: 진동·강조 없음 / 결혼식은 가벼운 진동·강조
{
  const p = await page({ w: 390, h: 844, dark: false, seed: { v: 2, entries: [], guide: true } });
  await btn(p, '드렸어요').click();
  await p.waitForTimeout(400);
  await fillRecord(p, { name: '예시 심청', amount: 5, event: '장례식' });
  await btn(p, '저장').click();
  await p.waitForTimeout(150);
  const vib1 = await p.evaluate(() => window.__vib);
  const flash1 = await p.locator('.flash-row').count();
  if (vib1 !== 0 || flash1 !== 0) problems.push(`장례식 저장: 진동 ${vib1}, 강조 ${flash1}`);
  await p.waitForTimeout(500);
  await btn(p, '드렸어요').click();
  await p.waitForTimeout(400);
  await fillRecord(p, { name: '예시 흥부', amount: 10, event: '결혼식' });
  await btn(p, '저장').click();
  await p.waitForTimeout(150);
  const vib2 = await p.evaluate(() => window.__vib);
  if (vib2 !== 1) problems.push(`결혼식 저장: 진동 ${vib2}(기대 1)`);
  // 지우기는 두 번 눌러야
  await tab(p, '기록');
  await p.getByText('예시 심청', { exact: true }).click();
  await p.waitForTimeout(400);
  await btn(p, '이 기록 지우기').click();
  await p.waitForTimeout(100);
  if ((await stored(p)).entries.length !== 2) problems.push('지우기: 한 번에 지워짐');
  await btn(p, '한 번 더 누르면 지워져요').click();
  await p.waitForTimeout(300);
  if ((await stored(p)).entries.length !== 1) problems.push('지우기: 두 번 눌러도 안 지워짐');
  await p.context().close();
}

// 작은 화면 320, 글자 120%·130%
for (const [w, h, font] of [[320, 640, 100], [320, 640, 130], [360, 780, 120], [360, 780, 130]]) {
  for (const dark of [false, true]) {
    const sfx = `${w}-f${font}${dark ? '-dark' : ''}`;
    // 파일은 320·130%와 360·120%만 남기고, 나머지는 재기만 한다(저장소 크기)
    saveFiles = (w === 320 && font === 130) || (w === 360 && font === 120);
    let p = await page({ w, h, dark, font, seed: SEED });
    await shot(p, `11-home-${sfx}`, true);
    await p.getByText('예시 성춘향', { exact: true }).first().click();
    await p.waitForSelector('.two');
    await shot(p, `12-person-${sfx}`, true);
    await p.goBack();
    await p.waitForTimeout(250);
    await tab(p, '한 해');
    await shot(p, `13-year-${sfx}`, true);
    await tab(p, '얼마 낼까');
    await shot(p, `14-advise-${sfx}`, true);
    await p.context().close();
    p = await page({ w, h, dark, font });
    await shot(p, `15-first-${sfx}`, true);
    await btn(p, '첫 기록 적기').click();
    await p.waitForTimeout(400);
    await shot(p, `16-sheet-${sfx}`);
    await p.context().close();
  }
}

saveFiles = true;
// 움직임 줄이기 설정이면 강조 애니메이션 없음
{
  const c = await b.newContext({ viewport: { width: 360, height: 780 }, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await c.newPage();
  await p.goto(BASE);
  await p.waitForSelector('.head');
  const anim = await p.evaluate(() => {
    const d = document.createElement('div');
    d.className = 'flash-row';
    document.body.appendChild(d);
    return getComputedStyle(d).animationName;
  });
  if (anim !== 'none') problems.push(`움직임 줄이기: 강조 애니메이션 ${anim}`);
  await c.close();
}

await b.close();
server.close();
const report = { problems, errors, outsideHosts: [...new Set(outside)] };
writeFileSync(`${OUT}/qa-report.json`, JSON.stringify(report, null, 2));
console.log(`문제 ${problems.length}건, 콘솔 오류 ${errors.length}개, 바깥 주소 ${[...new Set(outside)].join(' ') || '없음'}`);
for (const x of [...problems, ...errors].slice(0, 80)) console.log(' -', x);
