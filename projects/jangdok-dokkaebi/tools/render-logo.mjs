// 로고 렌더: projects/jangdok-dokkaebi 에서 `node tools/render-logo.mjs` (app 폴더에 npm install 되어 있어야 함)
// 글자 없는 그림: 밤 마당의 장독 3개 + 도깨비불 + 처마 끝 검댕이 둘 + 청사초롱(게임 속 그림 함수 TitleArt.paintArt 그대로).
// 만드는 것: assets/logo-1024.png, assets/logo-600.png, app/public/favicon.png
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP, ROOT, loadPlaywright } from './common.mjs';

const appRequire = createRequire(join(APP, 'package.json'));
const vite = await import(appRequire.resolve('vite'));
const server = await vite.createServer({ root: APP, logLevel: 'error', server: { port: 0, host: '127.0.0.1' } });
await server.listen();
const url = server.resolvedUrls.local[0];

const { chromium } = loadPlaywright();
const b = await chromium.launch();
const p = await b.newPage();
await p.goto(url);
const out = await p.evaluate(async () => {
  const { paintArt } = await import('/src/TitleArt.tsx');
  const big = document.createElement('canvas');
  big.width = big.height = 1024;
  paintArt(big.getContext('2d'), 1024, 1.3, false);
  const res = {};
  for (const size of [1024, 600, 128]) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(big, 0, 0, size, size);
    res[size] = c.toDataURL('image/png').split(',')[1];
  }
  return res;
});
for (const [size, path] of [
  [1024, 'assets/logo-1024.png'],
  [600, 'assets/logo-600.png'],
  [128, 'app/public/favicon.png'],
]) {
  writeFileSync(join(ROOT, path), Buffer.from(out[size], 'base64'));
  console.log(path);
}
await b.close();
await server.close();
console.log('로고 완료');
