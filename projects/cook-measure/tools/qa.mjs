// 자체 QA: app 폴더에서 `npm run build`(실제 TDS) 또는 `npm run build:preview` 후,
// projects/cook-measure 에서 `node tools/qa.mjs [dist|dist-preview]` (기본 dist)
// 화면 설정 5가지(320x568·360x640·390x844 밝게/어둡게·360x640 글자 120%) x 흐름(첫 안내 → 변환 → 재료 → 즐겨찾기 → 인분 조절 → 휴대폰 뒤로 가기),
// 깨진 저장값, 화면마다 가로 넘침·작은 탭·글자 잘림·콘솔 오류. 결과는 screens/qa/ 와 screens/qa/report.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { KEY, loadPlaywright, measure, seg, serve } from './lib.mjs';

const { chromium } = loadPlaywright();
const DIST = process.argv[2] || 'dist';
const OUT = 'screens/qa';
mkdirSync(OUT, { recursive: true });
const srv = await serve(DIST);
const b = await chromium.launch();
const problems = [];
const errors = [];
let passed = 0;
let total = 0;

const CONFIGS = [
  { name: '320', w: 320, h: 568 },
  { name: '360', w: 360, h: 640 },
  { name: '390', w: 390, h: 844 },
  { name: '390-dark', w: 390, h: 844, dark: true },
  { name: '360-font120', w: 360, h: 640, font: 1.2 },
];

async function check(tag, label, fn) {
  total++;
  try {
    const ok = await fn();
    if (ok === false) problems.push(`[${tag}] ${label}: 실패`);
    else passed++;
  } catch (e) {
    problems.push(`[${tag}] ${label}: ${String(e.message).split('\n')[0]}`);
  }
}

async function look(p, tag, step) {
  for (const x of await measure(p)) problems.push(`[${tag}] ${step}: ${x}`);
  await p.screenshot({ path: `${OUT}/${tag}-${step}.png` });
}

const h1 = (p) => p.locator('.top h1').textContent();

for (const cf of CONFIGS) {
  const tag = cf.name;
  const c = await b.newContext({ viewport: { width: cf.w, height: cf.h }, deviceScaleFactor: 1, colorScheme: cf.dark ? 'dark' : 'light', locale: 'ko-KR' });
  if (cf.font) await c.addInitScript((f) => document.addEventListener('DOMContentLoaded', () => (document.documentElement.style.fontSize = `${16 * f}px`)), cf.font);
  const p = await c.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(`[${tag}] ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`[${tag}] ${e.message}`));
  await p.goto(srv.base);
  await p.waitForSelector('.app:not(.boot)');
  await p.waitForTimeout(300);

  await check(tag, '첫 안내가 보인다', async () => (await p.locator('.intro').count()) === 1);
  await check(tag, '처음 값: 설탕 1컵 = 약 170g', async () => /설탕 1컵 = 약 170g/.test(await p.locator('.big-line').textContent()));
  await look(p, tag, '01-first');
  await p.getByRole('button', { name: '알겠어요' }).click();
  await check(tag, '안내 닫힘', async () => (await p.locator('.intro').count()) === 0);

  // 양을 '1과 1/2', 단위 큰술, 재료 간장
  await p.locator('.in-wrap input').fill('1과 1/2');
  await p.locator('.unit-pick button', { hasText: /^큰술$/ }).click();
  await p.getByRole('button', { name: /재료:/ }).click();
  await p.waitForTimeout(300);
  await look(p, tag, '02-ingredients');
  await p.locator('.ing-btn', { hasText: /^간장$/ }).click();
  await p.waitForTimeout(300);
  await check(tag, '간장 1과 1/2큰술 = 약 26g', async () => /간장 1과 1\/2큰술 = 약 26g/.test(await p.locator('.big-line').textContent()));
  await check(tag, '작은술 4과 1/2', async () => (await p.locator('.conv-list').textContent()).includes('4과 1/2작은술'));
  await look(p, tag, '03-convert');

  // 잘못된 양
  await p.locator('.in-wrap input').fill('abc');
  await check(tag, '잘못된 양 안내', async () => (await p.locator('.err').textContent()).includes('숫자로'));
  await p.locator('.chip-btn', { hasText: /^2$/ }).click();

  // 즐겨찾기
  await p.locator('.star').click();
  await check(tag, '즐겨찾기 담김 알림', async () => (await p.locator('.toast').textContent()).includes('담았어요'));
  await seg(p, '즐겨찾기');
  await p.waitForTimeout(200);
  await check(tag, '즐겨찾기 목록에 간장 2큰술', async () => (await p.locator('.rec-title').first().textContent()) === '간장 2큰술');
  await look(p, tag, '04-favs');

  // 인분 조절
  await seg(p, '인분 조절');
  await p.waitForTimeout(200);
  await check(tag, '빈 화면 안내', async () => (await p.locator('.empty-title').textContent()).includes('재료를'));
  await look(p, tag, '05-scale-empty');
  await p.getByRole('button', { name: '예시 넣기' }).click();
  await p.waitForTimeout(200);
  await check(tag, '예시 2→4인분: 김치 4컵·물 5컵·소금 약간', async () => {
    const t = await p.locator('.scaled-list').textContent();
    return t.includes('김치 4컵') && t.includes('물 5컵') && t.includes('소금 약간');
  });
  await p.getByRole('button', { name: '바꿀 인분 줄이기' }).click();
  await check(tag, '2→3인분: 돼지고기 225g', async () => (await p.locator('.scaled-list').textContent()).includes('돼지고기 225g'));
  await look(p, tag, '06-scale');
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await look(p, tag, '06-scale-bottom');

  // 휴대폰 뒤로: 시트 → 첫 탭 → (첫 탭에서는 앱 밖으로)
  await p.getByRole('button', { name: '기준표' }).click();
  await p.waitForTimeout(300);
  await look(p, tag, '07-table');
  await p.goBack({ waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(400);
  await check(tag, '뒤로: 기준표 닫힘, 인분 조절 그대로', async () => (await p.getByRole('button', { name: '알겠어요' }).count()) === 0 && (await h1(p)) === '인분 조절');
  await p.goBack({ waitUntil: 'commit' }).catch(() => {});
  await p.waitForTimeout(400);
  await check(tag, '뒤로: 계량 변환으로', async () => (await h1(p)) === '계량 변환');
  await check(tag, '첫 탭에서 기록이 쌓여 있지 않다', async () => (await p.evaluate(() => history.state?.inApp)) !== true);

  // 새로고침 뒤에도 남아 있다
  await p.reload();
  await p.waitForSelector('.app:not(.boot)');
  await p.waitForTimeout(300);
  await check(tag, '새로고침 뒤 마지막 값·즐겨찾기 유지', async () => /간장 2큰술/.test(await p.locator('.big-line').textContent()) && (await p.locator('.intro').count()) === 0);
  await c.close();
}

// 깨진 저장값
{
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript((k) => localStorage.setItem(k, '{깨짐'), KEY);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(`[broken] ${e.message}`));
  await p.goto(srv.base);
  await p.waitForSelector('.app:not(.boot)');
  await check('broken', '깨진 저장값이어도 첫 화면', async () => /설탕 1컵/.test(await p.locator('.big-line').textContent()));
  await check('broken', '깨진 원본은 backup 키에 보관', async () => (await p.evaluate(() => localStorage.getItem('cook-measure.backup'))) === '{깨짐');
  await c.close();
}

await b.close();
srv.close();
const report = { dist: DIST, passed, total, problems, errors };
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`흐름 ${passed}/${total}, 문제 ${problems.length}건, 콘솔 오류 ${errors.length}건`);
for (const x of [...problems, ...errors]) console.log(' -', x);
