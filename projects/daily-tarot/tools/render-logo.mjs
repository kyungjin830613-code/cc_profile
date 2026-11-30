// 로고 렌더: projects/daily-tarot 에서 `node --experimental-strip-types tools/render-logo.mjs`
// (projects/_tools/render-logos.mjs 와 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 카드+별 그림)
import { createRequire } from 'node:module';
import { backSvg, cardSvg, svgUri } from '../app/src/lib/art.ts';
const { chromium } = createRequire('/tmp/x.js')('playwright');

const sparkle = (x, y, s) => `<svg style="position:absolute;left:${x}px;top:${y}px;width:${s}px" viewBox="0 0 20 20"><polygon points="10,0 12.5,7.5 20,10 12.5,12.5 10,20 7.5,12.5 0,10 7.5,7.5" fill="#ffe39a"/></svg>`;
const html = `<html><body style="margin:0"><div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:radial-gradient(circle at 50% 40%,#5a3fb8 0%,#2c2170 55%,#120d33 100%)">
<img src="${svgUri(backSvg())}" style="position:absolute;left:230px;top:200px;width:400px;transform:rotate(-14deg);filter:drop-shadow(0 20px 40px #0008)">
<img src="${svgUri(cardSvg(17))}" style="position:absolute;left:400px;top:170px;width:420px;transform:rotate(9deg);filter:drop-shadow(0 24px 48px #000a)">
${sparkle(150, 140, 90)}${sparkle(820, 760, 70)}${sparkle(140, 780, 50)}${sparkle(860, 150, 44)}
</div></body></html>`;
const b = await chromium.launch();
for (const size of [1024, 600]) {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: size / 1024 });
  await p.setContent(html);
  await p.waitForTimeout(500);
  await p.screenshot({ path: `assets/logo-${size}.png` });
  await p.close();
}
await b.close();
