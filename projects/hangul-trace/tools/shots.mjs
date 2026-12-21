// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/hangul-trace 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 손가락 대신 마우스로 글자 모양을 따라 그린다.
// screens/ 에 모두 찍고, 스토어용 5장은 assets/store-01~05.png 로 복사한다.
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

// qa.mjs 의 glyphRuns(앱과 같은 방법으로 글자 줄 조각 구하기)를 그대로 가져온다
const qaSrc = readFileSync(new URL('./qa.mjs', import.meta.url), 'utf8');
const glyphRuns = new Function(`return ${qaSrc.slice(qaSrc.indexOf('function glyphRuns'), qaSrc.indexOf('\nfor (const cfg'))}`)();

const { URL: APP, server } = await startServer('한글 따라쓰기');
mkdirSync('screens', { recursive: true });
const KEY = 'hangeul-ttarasseugi.v1';
const done = {};
for (let i = 0; i < 9; i++) done[`consonant:${i}`] = 1 + (i % 3);
for (let i = 0; i < 4; i++) done[`vowel:${i}`] = 1;
for (let i = 0; i < 3; i++) done[`syllable:${i}`] = 2;
done['word:0'] = 1;
const SEED = { v: 1, set: 'syllable', idx: 3, color: 'blue', guide: true, done };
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
async function trace(p, ch, keep = 1) {
  const runs = await p.evaluate(glyphRuns, [ch, 'all']);
  const box = await p.locator('.pad-c.ink').boundingBox();
  const n = Math.ceil(runs.length * keep);
  for (const [x0, x1, y] of runs.slice(0, n)) {
    await p.mouse.move(box.x + (x0 + 0.01) * box.width, box.y + y * box.height);
    await p.mouse.down();
    await p.mouse.move(box.x + (x1 - 0.01) * box.width, box.y + y * box.height, { steps: 5 });
    await p.mouse.up();
  }
}

// 1. 글자 '라' 잘 썼어요
let p = await ctx('light', SEED);
await p.goto(APP);
await p.waitForSelector('.pad-c.ink');
await trace(p, '라');
await p.getByRole('button', { name: '다 썼어요' }).click();
await wait(300);
await shot(p, '01-good');
await p.close();

// 2. 낱말 '엄마'의 '마' 쓰는 중
p = await ctx('light', { ...SEED, set: 'word', idx: 1, color: 'red' });
await p.goto(APP);
await p.waitForSelector('.pad-c.ink');
await trace(p, '마', 0.55);
await wait(200);
await shot(p, '02-word');
await p.close();

// 3. 자음 'ㅊ' 조금 더(아래쪽만 씀)
p = await ctx('light', { ...SEED, set: 'consonant', idx: 9, color: 'green' });
await p.goto(APP);
await p.waitForSelector('.pad-c.ink');
await trace(p, 'ㅊ', 0.35);
await p.getByRole('button', { name: '다 썼어요' }).click();
await wait(300);
await shot(p, '03-more');
await p.close();

// 4. 써 본 글자
p = await ctx('light', SEED);
await p.goto(APP);
await p.getByRole('button', { name: '써 본 글자', exact: true }).click();
await p.waitForSelector('.all-grid');
await wait(200);
await shot(p, '04-all');
await p.close();

// 5. 어둡게: 모음 'ㅑ' 보라 크레용
p = await ctx('dark', { ...SEED, set: 'vowel', idx: 1, color: 'purple' });
await p.goto(APP);
await p.waitForSelector('.pad-c.ink');
await trace(p, 'ㅑ');
await wait(200);
await shot(p, '05-dark-vowel');
await p.close();

await b.close();
server.kill();
const STORE = ['01-good', '02-word', '03-more', '04-all', '05-dark-vowel'];
STORE.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
