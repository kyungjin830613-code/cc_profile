// 로고 렌더: projects/subscription-box 에서 `node tools/render-logo.mjs`
// (projects/_tools/render-logos.mjs 와 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 상자+구독 카드+동전 그림)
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

const html = `<html><body style="margin:0"><div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:linear-gradient(155deg,#ffe7c2 0%,#ff9b57 100%)">
<div style="position:absolute;left:140px;top:150px;width:740px;height:740px;border-radius:50%;background:radial-gradient(circle,#ffffffaa,#ffffff00 68%)"></div>
<img src="${artUri('box')}" style="position:absolute;left:142px;top:150px;width:740px;filter:drop-shadow(0 26px 40px #7a2e0055)">
<img src="${artUri('coin')}" style="position:absolute;left:660px;top:620px;width:270px;transform:rotate(-8deg);filter:drop-shadow(0 14px 24px #7a2e0055)">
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
