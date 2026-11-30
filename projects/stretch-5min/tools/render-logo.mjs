// 로고 렌더: projects/stretch-5min 에서 `node tools/render-logo.mjs`
// (gratitude-line과 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 기지개 켜는 사람 실루엣 + 둥근 시계 테두리)
import { createRequire } from 'node:module';
import { poseSvg, svgUri } from '../app/src/lib/art.ts';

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

const figure = svgUri(poseSvg({ view: 'front', frames: [{ t: 8, la: [-160, -175, -175], ra: [128, 160, 160], ll: [-8, -3, -90], rl: [10, 4, 90] }] }, { animate: false }));
const html = `<html><body style="margin:0"><div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:linear-gradient(160deg,#dfe9ff 0%,#9fb7f7 100%)">
<div style="position:absolute;left:132px;top:132px;width:760px;height:760px;border-radius:50%;background:#ffffffe6"></div>
<svg style="position:absolute;left:132px;top:132px;width:760px;height:760px;transform:rotate(-90deg)" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#5b7fe6" stroke-width="5" stroke-linecap="round" stroke-dasharray="289" stroke-dashoffset="72"/></svg>
<img src="${figure}" style="position:absolute;left:212px;top:196px;width:600px">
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
