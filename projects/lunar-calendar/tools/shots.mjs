// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/lunar-calendar 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 시계는 2026-12-25(금) 오전 9시(서울)로 고정한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('큰글씨 음력달력');
mkdirSync('screens', { recursive: true });
const KEY = 'keun-eumnyeok-dallyeok.v1';
const seed = {
  v: 1,
  family: [
    { id: 'n1', name: '할아버지 제사', kind: 'jesa', m: 11, d: 20 },
    { id: 'n2', name: '어머니 생신', kind: 'birth', m: 12, d: 8 },
    { id: 'n3', name: '할머니 제사', kind: 'jesa', m: 3, d: 14 },
  ],
  markets: [{ id: 'n1', name: '우리 동네 장', end: 0 }, { id: 'n2', name: '읍내 장', end: 2 }],
};
const errors = [];
const b = await chromium.launch();
async function shot(name, scheme, act) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.clock.setFixedTime(new Date('2026-12-25T09:00:00+09:00'));
  await c.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  p.on('console', (m) => m.type() === 'error' && errors.push(`[${name}] ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.today');
  await act(p, (n) => p.getByRole('button', { name: n }));
  await wait(400);
  await p.screenshot({ path: `screens/${name}.png` });
  await c.close();
}
const top = (p, sel) => p.evaluate((s) => window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + window.scrollY - 12), sel);
await Promise.all([
  shot('01-today', 'light', async () => {}),
  shot('02-calendar', 'light', async (p, btn) => {
    await btn('다음 달').click();
    await btn('다음 달').click();
    await btn('2월 7일, 음력').click();
    await top(p, '.cal');
  }),
  shot('03-family', 'light', async (p, btn) => {
    await btn('더하기·고치기').click();
    await p.locator('#fam-m').selectOption('3');
    await p.locator('#fam-d').selectOption('14');
  }),
  shot('04-market', 'light', async (p, btn) => {
    await btn('장날 고치기').click();
    await btn('4·9').click();
  }),
  shot('05-dark-find', 'dark', async (p, btn) => {
    await btn('음력·양력 바꿔 보기').click();
    await p.locator('#fd-m').selectOption('4');
    await p.locator('#fd-d').selectOption('12');
  }),
]);
await b.close();
server.kill();
['01-today', '02-calendar', '03-family', '04-market', '05-dark-find'].forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
