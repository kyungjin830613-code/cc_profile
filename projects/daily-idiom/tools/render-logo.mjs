// 로고 렌더: projects/daily-idiom 에서 `node --experimental-strip-types tools/render-logo.mjs`
// 글자 없는 그림(한지 + 원상 + 벼루 + 먹 묻은 붓 + 먹 방울 + 매화 무늬 낙관)을 Playwright로 PNG로 찍는다.
import { createRequire } from 'node:module';
import { logoUri } from '../app/src/lib/art.ts';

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

const html = `<html><body style="margin:0;background:#fff"><img src="${logoUri()}" style="display:block;width:1024px;height:1024px"></body></html>`;
const b = await chromium.launch();
for (const size of [1024, 600]) {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: size / 1024 });
  await p.setContent(html);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `assets/logo-${size}.png` });
  await p.close();
}
await b.close();
console.log('로고 저장: assets/logo-1024.png, assets/logo-600.png');
