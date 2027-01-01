// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/next-shuttle 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 시계는 2027-01-13(수) 오후 6시 11분(서울)로 고정한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('다음 셔틀');
mkdirSync('screens', { recursive: true });
const every = (a, z, g) => Array.from({ length: Math.floor((z - a) / g) + 1 }, (_, i) => a + i * g);
const seed = {
  v: 1,
  override: null,
  lines: [
    { id: 'a', name: '퇴근 셔틀', walk: 7, when: 'pm', tables: { wd: [1020, 1050, 1080, 1110, 1140, 1170, 1200, 1260, 1330], sat: [], sun: [] } },
    { id: 'b', name: '아파트 셔틀', walk: 3, when: 'any', tables: { wd: every(390, 1350, 40), sat: every(480, 1320, 60), sun: every(540, 1260, 60) } },
    { id: 'c', name: '출근 셔틀', walk: 5, when: 'am', tables: { wd: [410, 430, 450, 470], sat: [], sun: [] } },
  ],
};
const errors = [];
const b = await chromium.launch();
async function shot(name, scheme, act) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.clock.setFixedTime(new Date('2027-01-13T18:11:00+09:00'));
  await c.addInitScript((v) => localStorage.setItem('daeum-shuttle.v1', v), JSON.stringify(seed));
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  p.on('console', (m) => m.type() === 'error' && errors.push(`[${name}] ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.now');
  await act(p, (n) => p.getByRole('button', { name: n }));
  await wait(400);
  await p.screenshot({ path: `screens/${name}.png` });
  await c.close();
}
const top = (p, sel) => p.evaluate((s) => window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + window.scrollY - 12), sel);
const openEdit = async (p, btn) => { await btn('하루 시각표 보기').click(); await btn('시각표·걷는 시간 고치기').click(); };
const NAMES = ['01-now', '02-paste', '03-table', '04-walk', '05-dark'];
await Promise.all([
  shot(NAMES[0], 'light', async () => {}),
  shot(NAMES[1], 'light', async (p, btn) => { await openEdit(p, btn); await wait(200); await top(p, '.times'); }),
  shot(NAMES[2], 'light', async (p, btn) => { await btn('아파트 셔틀').click(); await wait(200); await top(p, '.hours li:nth-child(8)'); }),
  shot(NAMES[3], 'light', openEdit),
  shot(NAMES[4], 'dark', async () => {}),
]);
await b.close();
server.kill();
NAMES.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
