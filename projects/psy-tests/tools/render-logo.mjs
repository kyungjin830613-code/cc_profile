// 로고 렌더: projects/psy-tests 에서 `app/node_modules/.bin/vite-node tools/render-logo.mjs`
// app/src/lib/art.ts 의 logoSvg()(글자 없음, 보라 바탕의 반짝이는 눈 캐릭터)를 Playwright로 찍어
// assets/logo-1024.png·logo-600.png, app/public/favicon.svg 를 만든다.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { logoSvg } from '../app/src/lib/art.ts';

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

const svg = logoSvg();
writeFileSync('app/public/favicon.svg', svg.replace(/\n/g, ''));
const html = `<html><body style="margin:0">${svg.replace('<svg ', '<svg width="1024" height="1024" ')}</body></html>`;
const b = await chromium.launch();
for (const size of [1024, 600]) {
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: size / 1024 });
  await p.setContent(html);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `assets/logo-${size}.png` });
  await p.close();
}
await b.close();
console.log('로고 완료');
