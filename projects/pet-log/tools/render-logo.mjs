// 로고 렌더: projects/pet-log 에서 `node tools/render-logo.mjs`
// (다른 앱과 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 강아지·고양이 실루엣 + 발자국 도장)
import { createRequire } from 'node:module';
import { pawSvg, petSvg, svgUri } from '../app/src/lib/art.ts';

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

const dog = svgUri(petSvg({ kind: 'dog', size: 'medium', color: '#f2b36b', mood: 'happy' }));
const cat = svgUri(petSvg({ kind: 'cat', color: '#c9c3bb', mood: 'happy' }));
const paw = svgUri(pawSvg('#e8743b'));
const html = `<html><body style="margin:0"><div style="position:relative;width:1024px;height:1024px;overflow:hidden;background:linear-gradient(160deg,#ffe9d2 0%,#ffb98a 100%)">
<div style="position:absolute;left:112px;top:112px;width:800px;height:800px;border-radius:50%;background:#fffaf4"></div>
<img src="${cat}" style="position:absolute;left:150px;top:240px;width:470px;transform:scaleX(-1)">
<img src="${dog}" style="position:absolute;left:420px;top:230px;width:500px">
<div style="position:absolute;left:716px;top:150px;width:170px;height:170px;border-radius:50%;background:#fff;box-shadow:0 8px 0 #f3d8c2;display:grid;place-items:center"><img src="${paw}" style="width:116px"></div>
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
