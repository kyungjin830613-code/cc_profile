// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/screen-ruler 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 날짜를 쓰지 않는 앱이라 시계는 고정하지 않는다.
// screens/ 에 모두 찍고, 스토어용 5장은 assets/store-01~05.png 로 복사한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('화면 자');
mkdirSync('screens', { recursive: true });
const KEY = 'hwamyeon-ja.v1';
const SEED = { v: 1, ppm: 6.3, calibrated: true, unit: 'cm', ref: 'card' };
const errors = [];
const b = await chromium.launch();
async function ctx(colorScheme, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  return p;
}
const shot = (p, name) => p.screenshot({ path: `screens/${name}.png` });
const measureTo = async (p, mm) => {
  const top = (await p.locator('.ruler').boundingBox()).y;
  await p.mouse.click(160, top + mm * 6.3 + 0.4);
  await wait(250);
};

// 1. 재는 중(5.4cm)
let p = await ctx('light', SEED);
await p.goto(URL);
await p.waitForSelector('.ruler .ticks text');
await measureTo(p, 54);
await shot(p, '01-measure');
// 2. 이어 재기(8cm + 4.5cm)
await measureTo(p, 80);
await p.getByRole('button', { name: '이어 재기' }).click();
await measureTo(p, 45);
await shot(p, '02-segments');
await p.close();

// 3. 처음 열었을 때(맞추기 안내)
p = await ctx('light', null);
await p.goto(URL);
await p.waitForSelector('.ruler .ticks text');
await shot(p, '06-first');
// 맞추기: 카드
await p.locator('.calib-nudge').click();
await p.waitForSelector('.card-ref');
await wait(300);
await shot(p, '03-calib-card');
await p.close();

// 4. 맞추기: 500원 동전(어둡게)
p = await ctx('dark', SEED);
await p.goto(URL);
await p.getByRole('button', { name: '화면 다시 맞추기' }).click();
await p.getByText('500원 동전', { exact: true }).last().click();
await wait(300);
await shot(p, '04-calib-coin-dark');
await p.close();

// 5. 어둡게 + inch
p = await ctx('dark', { ...SEED, unit: 'in' });
await p.goto(URL);
await p.waitForSelector('.ruler .ticks text');
await measureTo(p, 63.5);
await shot(p, '05-dark-inch');
await p.close();

await b.close();
server.kill();
const STORE = ['01-measure', '02-segments', '03-calib-card', '04-calib-coin-dark', '05-dark-inch'];
STORE.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
