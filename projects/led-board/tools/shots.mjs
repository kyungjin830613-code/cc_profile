// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/led-board 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 날짜를 쓰지 않는 앱이라 시계는 고정하지 않는다(흐르는 글자 움직임이 멈추지 않게).
// screens/ 에 모두 찍고, 스토어용 5장은 assets/store-01~05.png 로 복사한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('손 전광판');
mkdirSync('screens', { recursive: true });
const KEY = 'son-jeonkwangpan.v1';
const SEED = {
  v: 1, text: '민지야 여기야!', color: 'amber', bg: 'black', mode: 'scroll', speed: 2, size: 'l', blink: false, turn: true, dots: true,
  recent: ['민지야 여기야!', '3번 출구로 와', '앵콜!', '주문할게요'],
  stars: ['민지야 여기야!', '사랑해요'],
};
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
const shot = (p, name, full = false) => p.screenshot({ path: `screens/${name}.png`, fullPage: full });
/** 흐르는 글자가 화면 안쪽(가로 또는 세로 기준)으로 들어왔을 때 찍기 */
async function shotWhenIn(p, sel, name, frac = 0.08) {
  for (let i = 0; i < 400; i++) {
    const ok = await p.evaluate(([s, f]) => {
      const t = document.querySelector(`${s} .led-text`);
      const box = document.querySelector(`${s} .board`).getBoundingClientRect();
      if (!t) return false;
      const r = t.getBoundingClientRect();
      const turned = box.height > box.width && r.height > r.width;
      return turned ? r.top < box.top + box.height * f && r.bottom > box.bottom - box.height * 0.1 : r.left < box.left + box.width * f && r.right > box.right - box.width * 0.1;
    }, [sel, frac]);
    if (ok) break;
    await wait(15);
  }
  await shot(p, name);
}

let p = await ctx('light', SEED);
await p.goto(URL);
await p.waitForSelector('.preview .led-text');
await shotWhenIn(p, '.preview', '01-home', 0.12);
await shot(p, '01-home-full', true);
await p.getByRole('button', { name: '전광판 켜기' }).click();
await p.waitForSelector('.show .led-text');
await wait(3300);
await shotWhenIn(p, '.show', '02-show-turn', 0.1);
await p.getByRole('button', { name: '전광판 버튼 보이기' }).click();
await wait(300);
await shot(p, '06-show-controls');
await p.close();

// 멈춤·분홍: 가로로(돌림) / 세로로
for (const [turn, name] of [[true, '03-show-still'], [false, '07-show-still-portrait']]) {
  p = await ctx('light', { ...SEED, text: '사랑해요', color: 'pink', mode: 'still', turn, size: 'xl' });
  await p.goto(URL);
  await p.getByRole('button', { name: '전광판 켜기' }).click();
  await p.waitForSelector('.show .led-text');
  await wait(3300);
  await shot(p, name);
  await p.close();
}

// 모양 고르기: 흰 바탕 + 빨강(안 보이는 색은 막힘)
p = await ctx('light', { ...SEED, text: '조용히 부탁드려요', color: 'red', bg: 'white', mode: 'still', dots: false });
await p.goto(URL);
await p.waitForSelector('.preview .led-text');
await p.evaluate(() => { const c = [...document.querySelectorAll('.card')].find((x) => x.querySelector('h2')?.textContent === '모양'); window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 170); });
await wait(400);
await shot(p, '04-style');
await p.close();

// 어둡게: 처음 열었을 때(기본 문구) + 바로 쓰는 문구
p = await ctx('dark', { ...SEED, text: '앵콜!', color: 'cyan', bg: 'navy', recent: [], stars: [] });
await p.goto(URL);
await p.waitForSelector('.preview .led-text');
await shotWhenIn(p, '.preview', '05-dark-home', 0.3);
await p.close();

await b.close();
server.kill();
const STORE = ['01-home', '02-show-turn', '03-show-still', '04-style', '05-dark-home'];
STORE.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
