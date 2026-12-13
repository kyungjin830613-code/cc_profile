// 스토어 스크린샷: app 폴더에서 `npm run build` 후, projects/char-counter 에서 `node tools/shots.mjs [dist|dist-preview]`
// 390x844, 2배(=780x1688), 시계 2026-12-13 15:05 서울 고정. 예시 문항 4개를 저장해 두고 찍는다.
// screens/ 에 모두 저장하고, dist(실제 TDS 빌드)일 때 다섯 장을 assets/store-01~05.png 로 복사한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { loadPlaywright, serve } from './serve.mjs';
import { GROWTH, MOTIVE, SHORT } from './samples.mjs';

const { chromium } = loadPlaywright();
const DIST = process.argv[2] || 'dist';
const OUT = DIST === 'dist' ? 'screens' : 'screens/preview';
mkdirSync(OUT, { recursive: true });
const srv = await serve(`app/${DIST}`);
const KEY = 'char-counter.v1';
const NOW = Date.parse('2026-12-13T15:05:00+09:00');
const MIN = 60_000;
const seed = (cur) =>
  JSON.stringify({
    v: 1,
    cur,
    nl: 1,
    drafts: [
      { id: 'd1', title: '지원 동기', text: MOTIVE, limit: 500, basis: 'with', updated: NOW - 3 * MIN },
      { id: 'd2', title: '성장 과정', text: GROWTH, limit: 450, basis: 'with', updated: NOW - 40 * MIN },
      { id: 'd3', title: '입사 후 포부', text: SHORT, limit: 300, basis: 'without', updated: NOW - 26 * 60 * MIN },
      { id: 'd4', title: '성격의 장단점', text: '', limit: 700, basis: 'byte2', updated: NOW - 3 * 24 * 60 * MIN },
    ],
  });

const errors = [];
const b = await chromium.launch();
async function open(cur, dark = false) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, seed(cur)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date(NOW) });
  await p.goto(srv.url);
  await p.waitForSelector('.editor');
  await p.waitForTimeout(400);
  return p;
}
const shot = async (p, name) => {
  await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/${name}.png` });
};

// 1) 쓰는 대로 바로 세기(지원 동기 365/500)
let p = await open('d1');
await shot(p, '01-edit');
// 3) 제한·기준 시트
await p.getByRole('button', { name: /^기준 바꾸기/ }).click();
await p.waitForSelector('.basis-grid');
await shot(p, '03-limit');
await p.context().close();

// 2) 넘친 부분(성장 과정 488/450)
p = await open('d2');
await shot(p, '02-over-edit');
await p.getByRole('button', { name: '넘친 부분 보기' }).click();
await p.waitForSelector('.over-box');
await shot(p, '02-over-sheet');
await p.context().close();

// 4) 문항 목록
p = await open('d1');
await p.getByRole('button', { name: /^문항 목록/ }).click();
await p.waitForSelector('.drafts');
await shot(p, '04-list');
await p.context().close();

// 5) 자세한 수(공백·바이트·줄·문단), 어두운 화면 + (덤) 복사 알림
p = await open('d1', true);
await p.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
await shot(p, '05-stats-dark');
await p.getByRole('button', { name: '복사', exact: true }).click();
await p.waitForSelector('.toast');
await shot(p, '08-copy-dark');
await p.context().close();

// 덤: 밝은 화면 자세한 수, 안내 시트
p = await open('d1');
await p.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
await shot(p, '06-stats-light');
await p.getByRole('button', { name: '세는 법 안내' }).click();
await p.waitForSelector('.help');
await shot(p, '07-help');
await p.context().close();

await b.close();
srv.close();
if (DIST === 'dist') {
  const pick = ['01-edit', '02-over-sheet', '03-limit', '04-list', '05-stats-dark'];
  pick.forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
}
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : `스크린샷 완료(${OUT}) · 콘솔 오류 0개`);
