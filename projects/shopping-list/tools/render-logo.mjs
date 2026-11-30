// 로고 렌더: projects/shopping-list 에서 `node tools/render-logo.mjs`
// (projects/_tools/render-logos.mjs 와 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 장바구니 카트+메모지 그림)
import { createRequire } from 'node:module';
import { artUri } from '../app/src/lib/art.ts';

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

const html = `<html><body style="margin:0"><div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:linear-gradient(155deg,#d9f7e3 0%,#3ccf7a 100%)">
<div style="position:absolute;left:150px;top:160px;width:720px;height:720px;border-radius:50%;background:radial-gradient(circle,#ffffffaa,#ffffff00 68%)"></div>
<img src="${artUri('memo')}" style="position:absolute;left:600px;top:110px;width:300px;transform:rotate(10deg);filter:drop-shadow(0 14px 24px #0a4a2455)">
<img src="${artUri('cart')}" style="position:absolute;left:112px;top:200px;width:760px;filter:drop-shadow(0 26px 40px #0a4a2455)">
</div></body></html>`;
const b = await chromium.launch();
for (const size of [1024, 600]) {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: size / 1024 });
  await p.setContent(html);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `assets/logo-${size}.png` });
  await p.close();
}
await b.close();
