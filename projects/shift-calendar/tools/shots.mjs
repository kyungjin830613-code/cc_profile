// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/shift-calendar 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 시계는 2027-01-06(수) 오후 8시(서울)로 고정한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('교대근무 달력');
mkdirSync('screens', { recursive: true });
const slots = { D: { name: '주간', start: 420, end: 1140 }, E: { name: '저녁', start: 900, end: 1380 }, N: { name: '야간', start: 1140, end: 420 } };
const seed = { v: 1, ready: true, cycle: 'DDOONNOO', anchor: '2027-01-02', slots, offName: '휴무', changes: { '2027-01-15': 'O', '2027-01-20': 'D' }, mate: { name: '배우자', mode: 'week', off: [0, 6], cycle: '', anchor: '2027-01-06' } };
const errors = [];
const b = await chromium.launch();
async function shot(name, scheme, act) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.clock.setFixedTime(new Date('2027-01-06T20:00:00+09:00'));
  await c.addInitScript((v) => localStorage.setItem('gyodae-dallyeok.v1', v), JSON.stringify(seed));
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  p.on('console', (m) => m.type() === 'error' && errors.push(`[${name}] ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.week');
  await act(p, (n) => p.getByRole('button', { name: n }));
  await wait(400);
  await p.screenshot({ path: `screens/${name}.png` });
  await c.close();
}
const top = (p, sel) => p.evaluate((s) => window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + window.scrollY - 12), sel);
await Promise.all([
  shot('01-now', 'light', async () => {}),
  shot('02-month', 'light', async (p, btn) => { await btn('달력 보기').click(); }),
  shot('03-shared', 'light', async (p) => { await top(p, '.shared'); }),
  shot('04-setup', 'light', async (p, btn) => { await btn('근무 순서·시각 고치기').click(); await wait(200); await top(p, '.page .card:nth-of-type(2)'); }),
  shot('05-dark-month', 'dark', async (p, btn) => { await btn('달력 보기').click(); }),
]);
await b.close();
server.kill();
['01-now', '02-month', '03-shared', '04-setup', '05-dark-month'].forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
