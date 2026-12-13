// 로고 렌더: projects/cook-measure 에서 `node tools/render-logo.mjs`
// tools/logo.mjs 의 그림(글자 없음)을 Playwright로 찍어 assets/logo-1024.png·logo-600.png, app/public/favicon.png 를 만든다.
import { createRequire } from 'node:module';
import { logoSvg } from './logo.mjs';

function loadPlaywright() {
  for (const base of [import.meta.url, '/tmp/x.js', '/opt/node22/lib/node_modules/x.js', '/opt/node-tools/node_modules/x.js']) {
    try {
      return createRequire(base)('playwright');
    } catch {
      /* 다음 위치 */
    }
  }
  throw new Error('playwright를 찾지 못했어요');
}
const { chromium } = loadPlaywright();
const html = `<html><body style="margin:0">${logoSvg().replace('<svg ', '<svg width="1024" height="1024" ')}</body></html>`;
const b = await chromium.launch();
for (const [size, path] of [
  [1024, 'assets/logo-1024.png'],
  [600, 'assets/logo-600.png'],
  [128, 'app/public/favicon.png'],
]) {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: size / 1024 });
  await p.setContent(html);
  await p.waitForTimeout(200);
  await p.screenshot({ path });
  await p.close();
}
await b.close();
console.log('로고 완료');
