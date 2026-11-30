// 로고 렌더: projects/gratitude-line 에서 `node tools/render-logo.mjs`
// (projects/_tools/render-logos.mjs 와 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 꽃 핀 화분 + 물방울 그림)
import { createRequire } from 'node:module';
import { plantUri } from '../app/src/lib/art.ts';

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

const drop = (l, t, s) => `<div style="position:absolute;left:${l}px;top:${t}px;width:${s}px;height:${s * 1.35}px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;background:#5aa9f0;border:7px solid #2b2f38"></div>`;
const html = `<html><body style="margin:0"><div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:linear-gradient(160deg,#ffe3cf 0%,#ffb48a 100%)">
<div style="position:absolute;left:142px;top:150px;width:740px;height:740px;border-radius:50%;background:radial-gradient(circle,#fff7efee 55%,#fff7ef00 72%)"></div>
<img src="${plantUri(7)}" style="position:absolute;left:112px;top:96px;width:800px;filter:drop-shadow(0 22px 36px #a4482055)">
${drop(150, 330, 58)}${drop(820, 420, 46)}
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
