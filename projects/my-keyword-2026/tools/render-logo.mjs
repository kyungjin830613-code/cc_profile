// 로고 렌더: projects/my-keyword-2026 에서 `node --experimental-strip-types tools/render-logo.mjs`
// (projects/_tools/render-logos.mjs 와 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 키워드 그림 3장 + 꽃가루)
import { createRequire } from 'node:module';
import { artSvg, svgUri } from '../app/src/lib/art.ts';
const { chromium } = createRequire('/tmp/x.js')('playwright');

const confetti = [[120, 140, '#ffd23f', 20], [860, 120, '#ffffff', -30], [140, 860, '#7cc84a', 40], [880, 860, '#4aa3ff', -15], [520, 90, '#ff8fb0', 60], [90, 500, '#ffffff', 10], [930, 520, '#ffd23f', -40]]
  .map(([x, y, c, r]) => `<div style="position:absolute;left:${x}px;top:${y}px;width:46px;height:20px;border-radius:6px;background:${c};transform:rotate(${r}deg)"></div>`).join('');
const tile = (id, x, y, w, r, z) => `<img src="${svgUri(artSvg(id))}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;transform:rotate(${r}deg);z-index:${z};filter:drop-shadow(0 24px 40px #0005)">`;
const html = `<html><body style="margin:0"><div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:radial-gradient(circle at 50% 38%,#ff8a5c 0%,#f0532f 55%,#c93a1c 100%)">
${confetti}
${tile(3, 150, 350, 380, -14, 1)}${tile(15, 500, 350, 380, 12, 1)}${tile(8, 297, 270, 430, 0, 2)}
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
