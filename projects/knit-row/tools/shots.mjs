// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/knit-row 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 시계는 2026-12-31(목) 오후 8시(서울)로 고정한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('뜨개 단수 카운터');
mkdirSync('screens', { recursive: true });
const heart = ['........', '.##.##..', '#######.', '#######.', '.#####..', '..###...', '...#....', '........'].reverse().join('').replace(/\./g, '0').replace(/#/g, '1');
const P = (o) => ({ shape: 'flat', target: 0, repeat: 0, memos: [], chart: null, log: {}, ...o });
const seed = (current) => ({
  v: 1,
  current,
  projects: [
    P({ id: 'k1', name: '겨울 목도리', row: 47, target: 120, repeat: 8, memos: [{ id: 'k1', text: '양쪽 코 늘리기', start: 8, every: 8 }], log: { '2026-12-28': 14, '2026-12-29': 9, '2026-12-31': 6 } }),
    P({ id: 'k2', name: '하트 모자', shape: 'round', row: 20, target: 56, chart: { w: 8, h: 8, cells: heart }, log: { '2026-12-30': 12, '2026-12-31': 8 } }),
    P({ id: 'k3', name: '코바늘 가방', row: 32, target: 32, log: { '2026-12-26': 10 } }),
  ],
});
const errors = [];
const b = await chromium.launch();
async function shot(name, scheme, current, act) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.clock.setFixedTime(new Date('2026-12-31T20:00:00+09:00'));
  await c.addInitScript((v) => localStorage.setItem('tteugae-dansu.v1', v), JSON.stringify(seed(current)));
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  p.on('console', (m) => m.type() === 'error' && errors.push(`[${name}] ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.count');
  await act(p, (n) => p.getByRole('button', { name: n }));
  await wait(400);
  await p.screenshot({ path: `screens/${name}.png` });
  await c.close();
}
await Promise.all([
  shot('01-knit', 'light', 'k1', async () => {}),
  shot('02-chart', 'light', 'k2', async () => {}),
  shot('03-paint', 'light', 'k2', async (p, btn) => { await btn('배색 도안 고치기').click(); }),
  shot('04-edit', 'light', 'k1', async (p, btn) => { await btn('작품 고치기').click(); }),
  shot('05-dark-list', 'dark', 'k1', async (p, btn) => { await btn('작품 목록').click(); }),
]);
await b.close();
server.kill();
['01-knit', '02-chart', '03-paint', '04-edit', '05-dark-list'].forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
