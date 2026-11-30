// 로고 렌더: projects/name-match 에서 `node tools/render-logo.mjs`
// (꿈 해몽 노트와 같은 방식: HTML을 Playwright로 찍는다. 글자 없는 살구빛 바탕 + 두 색 점 피라미드 + 하트)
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

const html = `<html><body style="margin:0"><img src="${logoUri()}" style="display:block;width:1024px;height:1024px"></body></html>`;
const b = await chromium.launch();
for (const size of [1024, 600]) {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: size / 1024 });
  await p.setContent(html);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `assets/logo-${size}.png` });
  await p.close();
}
await b.close();
