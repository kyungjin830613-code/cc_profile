// 로고·그림 렌더: projects/daily-fortune 에서 `app/node_modules/.bin/vite-node tools/render-logo.mjs`
// app/src/lib/art.ts 의 logoSvg()(글자 없음)를 Playwright로 찍어 assets/logo-1024.png·logo-600.png, app/public/favicon.svg 를 만든다.
// GALLERY=경로 를 주면 12띠·12별자리 그림 모음도 한 장으로 찍는다(눈으로 확인용).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { logoSvg, signSvg, ttiSvg } from '../app/src/lib/art.ts';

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
if (process.env.GALLERY) {
  const cells = [...Array(12).keys()].map((i) => `<div style="width:160px;height:160px">${ttiSvg(i)}</div>`).join('') + [...Array(12).keys()].map((i) => `<div style="width:160px;height:160px">${signSvg(i)}</div>`).join('');
  const p = await b.newPage({ viewport: { width: 980, height: 680 } });
  await p.setContent(`<html><body style="margin:0;background:#f5efe4;display:flex;flex-wrap:wrap;gap:4px;padding:4px">${cells}</body></html>`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: process.env.GALLERY });
  await p.close();
}
await b.close();
console.log('로고 완료');
