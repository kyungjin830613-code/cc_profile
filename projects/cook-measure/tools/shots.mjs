// 스토어 스크린샷: app 폴더에서 `npm run build`(실제 TDS) 또는 `npm run build:preview` 후,
// projects/cook-measure 에서 `node tools/shots.mjs [dist|dist-preview]` (기본 dist)
// 390x844 2배 = 780x1688. 결과는 screens/(dist-preview는 screens/preview/), dist일 때 assets/store-01~05.png로 복사.
import { copyFileSync, mkdirSync } from 'node:fs';
import { KEY, loadPlaywright, seedData, seg, serve } from './lib.mjs';
import { EXAMPLE } from './example.mjs';

const { chromium } = loadPlaywright();
const DIST = process.argv[2] || 'dist';
const OUT = DIST === 'dist' ? 'screens' : 'screens/preview';
mkdirSync(OUT, { recursive: true });
const srv = await serve(DIST);
const b = await chromium.launch();
const errors = [];

async function open(seed, dark = false) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', locale: 'ko-KR' });
  await c.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, seed]);
  const p = await c.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(srv.base);
  await p.waitForSelector('.app:not(.boot)');
  await p.waitForTimeout(300);
  return p;
}
const shot = async (p, name) => {
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/${name}.png` });
  await p.context().close();
};

// 1. 설탕 1컵 = 약 170g
let p = await open(seedData());
await shot(p, '01-convert');

// 2. 재료 고르기 시트(간장 2큰술 상태에서)
p = await open(seedData({ last: { ing: 'soy', amount: '2', unit: 'tbsp' } }));
await p.getByRole('button', { name: /재료:/ }).click();
await shot(p, '02-ingredients');

// 3. 인분 조절: 김치찌개 2 → 4인분, 결과가 보이게 내림
p = await open(seedData({ recipe: { title: EXAMPLE.title, from: 2, to: 4, text: EXAMPLE.text } }));
await seg(p, '인분 조절');
await p.waitForTimeout(200);
await p.evaluate(() => {
  const r = document.querySelector('.result');
  window.scrollTo(0, r.getBoundingClientRect().top + window.scrollY - 150);
});
await shot(p, '03-scale');

// 4. 즐겨찾기
p = await open(seedData());
await seg(p, '즐겨찾기');
await shot(p, '04-favs');

// 5. 기준표(대략)
p = await open(seedData());
await p.getByRole('button', { name: '기준표' }).click();
await shot(p, '05-table');

// 다크모드(스토어에는 안 씀, 확인용)
p = await open(seedData({ last: { ing: 'flour', amount: '1/2', unit: 'cup' } }), true);
await shot(p, '06-dark');

await b.close();
srv.close();
if (DIST === 'dist') ['01-convert', '02-ingredients', '03-scale', '04-favs', '05-table'].forEach((n, i) => copyFileSync(`${OUT}/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}:\n${errors.join('\n')}` : '콘솔 오류 0');
console.log('스크린샷 완료:', OUT);
