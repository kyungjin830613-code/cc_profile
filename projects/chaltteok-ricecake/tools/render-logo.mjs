// 로고 렌더: projects/chaltteok-ricecake 에서 `node tools/render-logo.mjs` (app 폴더에 npm install 되어 있어야 함)
// 글자 없는 그림: 초록 바탕 + 분홍 줄무늬 차양 + 나무 진열대 위 떡 3개(게임 속 떡 그림 Cake.tsx 그대로).
// 만드는 것: assets/logo-1024.png, assets/logo-600.png, app/public/favicon.png
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const appRequire = createRequire(join(APP, 'package.json'));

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

const vite = await import(appRequire.resolve('vite'));
const vs = await vite.createServer({ root: APP, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const { cakeSvg } = await vs.ssrLoadModule('/src/Cake.tsx');
await vs.close();

const INK = '#2b1720';
const uri = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
// 차양: 분홍·흰 줄무늬, 아래 끝은 둥글게
const awning = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 300">
${Array.from({ length: 8 }, (_, i) => `<path d="M${i * 128} 0h128v200a64 64 0 0 1 -128 0z" fill="${i % 2 ? '#fff' : '#ff8fb4'}" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>`).join('')}
</svg>`;
const html = `<html><body style="margin:0">
<div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:#7cc576 radial-gradient(circle at 20% 10%, #8fd389 0 18%, transparent 19%) 0 0 / 150px 150px">
  <img src="${uri(awning)}" style="position:absolute;left:0;top:-40px;width:1024px">
  <div style="position:absolute;left:70px;right:70px;top:742px;height:96px;background:#b8743f;border:12px solid ${INK};border-radius:30px;box-shadow:0 18px 0 rgba(0,0,0,.12)"></div>
  <img src="${uri(cakeSvg(1, true))}" style="position:absolute;left:40px;top:470px;width:360px">
  <img src="${uri(cakeSvg(5, true))}" style="position:absolute;right:40px;top:470px;width:360px">
  <img src="${uri(cakeSvg(2, true))}" style="position:absolute;left:222px;top:300px;width:580px">
</div></body></html>`;

const b = await chromium.launch();
for (const [size, path] of [
  [1024, 'assets/logo-1024.png'],
  [600, 'assets/logo-600.png'],
  [128, 'app/public/favicon.png'],
]) {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: size / 1024 });
  await p.setContent(html);
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(ROOT, path) });
  await p.close();
}
await b.close();
console.log('로고 완료');
