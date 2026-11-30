// 로고 렌더: projects/what-to-wear 에서 `node tools/render-logo.mjs`
// (projects/_tools/render-logos.mjs 와 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 해+구름+트렌치코트+목도리 그림)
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

const html = `<html><body style="margin:0"><div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:linear-gradient(160deg,#a9dcff 0%,#4a9af5 100%)">
<div style="position:absolute;left:560px;top:70px;width:400px;height:400px;border-radius:50%;background:radial-gradient(circle,#fff6c2aa,#fff6c200 70%)"></div>
<img src="${artUri('sun')}" style="position:absolute;left:600px;top:110px;width:320px">
<img src="${artUri('trench')}" style="position:absolute;left:150px;top:200px;width:640px;filter:drop-shadow(0 24px 40px #0b3a7a55)">
<img src="${artUri('scarf')}" style="position:absolute;left:250px;top:160px;width:440px;transform:rotate(-6deg)">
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
