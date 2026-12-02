// 스크린샷: app 폴더에서 `npm run build` 후, projects/snowball-card 에서 `app/node_modules/.bin/vite-node tools/shots.mjs`
// 390x844, deviceScaleFactor 2, 시계 2026-12-02(수) 20:10 서울 고정. screens/ 에 저장한다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { writeFileSync } from 'node:fs';
import { encodeCard } from '../app/src/lib/codec.ts';
import { PHRASES } from '../app/src/lib/phrases.ts';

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
const freePort = () => new Promise((res) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const KEY = 'snowball-card.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60; i++) {
  try { if ((await (await fetch(URL)).text()).includes('<title>흔들면 눈 오는 스노우볼 카드</title>')) break; } catch { /* 아직 */ }
  await wait(250);
}

const b = await chromium.launch();
const errors = [];
async function ctx(scheme = 'light', time = '2026-12-02T20:10:00+09:00') {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date(time) });
  return { c, p };
}
const shot = async (p, name, full = false) => {
  await wait(600);
  await p.screenshot({ path: `screens/${name}.png`, fullPage: full });
};
async function rub(p, n = 3) {
  const box = await p.locator('canvas.globe').boundingBox();
  const y = box.y + box.height * 0.4;
  await p.mouse.move(box.x + box.width * 0.25, y);
  await p.mouse.down();
  for (let i = 0; i < n; i++) {
    await p.mouse.move(box.x + box.width * 0.75, y + 20, { steps: 3 });
    await p.mouse.move(box.x + box.width * 0.25, y - 10, { steps: 3 });
  }
  await p.mouse.up();
}
const day = (s) => new Date(`${s}+09:00`).getTime();
const shelfSeed = () => {
  const rec = [
    [{ scene: 3, to: '우리 팀장님', msg: PHRASES[0], from: '지민' }, day('2026-12-02T19:00:00')],
    [{ scene: 5, to: '수아', msg: '올겨울엔 꼭 만나서 붕어빵 먹자!', from: '민호' }, day('2026-12-01T21:00:00')],
    [{ scene: 0, to: '언니', msg: PHRASES[12], from: '막내' }, day('2026-11-30T10:00:00')],
    [{ scene: 4, to: '수아님', msg: PHRASES[24], from: '디자인팀' }, day('2026-11-29T18:00:00')],
    [{ scene: 7, to: '친구야', msg: PHRASES[17], from: '' }, day('2026-11-28T08:00:00')],
  ];
  const sent = [[{ scene: 5, to: '우리 팀장님', msg: PHRASES[13], from: '수아' }, day('2026-12-02T20:00:00')]];
  const pack = (l) => l.map(([c, at]) => [encodeCard(c), at]);
  return JSON.stringify({ v: 1, o: true, r: pack(rec), s: pack(sent), n: '수아', m: false });
};
const friendCode = encodeCard({ scene: 3, to: '우리 팀장님', msg: '한 해 동안 든든하게 이끌어 주셔서 감사합니다.\n내년에도 잘 부탁드려요!', from: '지민' });

// ── 라이트: 안내 → 처음 → 장면 → 쓰기 → 흔들기 → 메시지 → 공유 ──
{
  const { c, p } = await ctx();
  await p.goto(URL);
  await p.waitForSelector('.intro-body');
  await shot(p, '00-intro');
  await p.getByRole('button', { name: '건너뛰기' }).click();
  await p.waitForSelector('.home-head');
  await wait(1500);
  await shot(p, '01-home');
  await p.getByRole('button', { name: '스노우볼 카드 만들기' }).click();
  await p.waitForSelector('.scenes');
  await p.getByRole('radio', { name: /고양이/ }).click();
  await shot(p, '02-pick');
  await p.getByRole('button', { name: '다음: 메시지 쓰기' }).click();
  await p.fill('#to', '우리 팀장님');
  await p.getByRole('tab', { name: '고마워요' }).click();
  await p.locator('.phrase').nth(3).click();
  await p.fill('#from', '수아');
  await shot(p, '03-write');
  await p.getByRole('button', { name: '미리보기' }).click();
  await p.waitForSelector('.reveal');
  await rub(p, 2);
  await wait(120);
  await p.screenshot({ path: 'screens/04-shaking.png' });
  await p.waitForSelector('.paper', { timeout: 8000 });
  await wait(1200);
  await shot(p, '05-message-card');
  await p.getByRole('button', { name: '이미지로 공유' }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  const src = await p.locator('img.shot').getAttribute('src');
  writeFileSync('screens/09-share-card.png', Buffer.from(src.split(',')[1], 'base64'));
  await p.locator('.check input').check();
  await p.getByRole('button', { name: '이미지로 공유' }).click();
  await p.waitForFunction((old) => document.querySelector('img.shot')?.getAttribute('src') !== old, src);
  const src2 = await p.locator('img.shot').getAttribute('src');
  writeFileSync('screens/09b-share-card-with-message.png', Buffer.from(src2.split(',')[1], 'base64'));
  await p.locator('img.shot').scrollIntoViewIfNeeded();
  await shot(p, '09-share-screen');
  await c.close();
}
// ── 받은 링크 → 열기 → 답장 / 선반 ──
{
  const { c, p } = await ctx();
  await p.goto(`${URL}?s=${friendCode}`);
  await p.waitForSelector('.reveal');
  await wait(800);
  await shot(p, '06-received-link');
  await rub(p, 2);
  await p.waitForSelector('.paper', { timeout: 8000 });
  await wait(1200);
  await shot(p, '06b-received-message');
  await p.getByRole('button', { name: '나도 답장 스노우볼 보내기' }).click();
  await p.getByRole('button', { name: '다음: 메시지 쓰기' }).click();
  await p.getByRole('tab', { name: '회사·모임' }).click();
  await p.locator('.phrase').nth(3).click();
  await shot(p, '07-reply');
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, shelfSeed()]);
  await p.goto(URL);
  await p.getByRole('button', { name: /내 스노우볼 선반/ }).click();
  await p.waitForSelector('.shelf');
  await shot(p, '08-shelf');
  await c.close();
}
// ── 다크 ──
{
  const { c, p } = await ctx('dark');
  await c.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, shelfSeed()]);
  await p.goto(URL);
  await p.waitForSelector('.home-head');
  await wait(1500);
  await shot(p, '10-dark-home');
  await p.goto(`${URL}?s=${friendCode}`);
  await p.waitForSelector('.reveal');
  await p.getByRole('button', { name: '흔들기' }).click();
  await p.waitForSelector('.paper', { timeout: 8000 });
  await wait(1200);
  await shot(p, '11-dark-message');
  await c.close();
}
// ── 12/25 · 1/1 특별 연출 ──
for (const [time, name] of [['2026-12-25T10:00:00+09:00', '12-christmas'], ['2027-01-01T09:00:00+09:00', '13-newyear']]) {
  const { c, p } = await ctx('light', time);
  await c.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, shelfSeed()]);
  await p.goto(URL);
  await p.waitForSelector('.home-head');
  await rub(p, 2);
  await wait(1800);
  await shot(p, name);
  await c.close();
}
await b.close();
server.kill();
console.log(`스크린샷 완료 · 콘솔 오류 ${errors.length}개`);
for (const e of errors) console.log('  오류:', e);
process.exit(0);
