// HTML → PDF(A4) + 첫 쪽 PNG. 쪽마다 내용이 넘치면 실패로 멈춘다(글자 잘림 방지).
// node render.cjs in.html out.pdf out.png
const { chromium } = require('playwright');
const [,, inp, pdf, png] = process.argv;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 794, height: 1123 }, deviceScaleFactor: 1.5 });
  await p.goto('file://' + require('path').resolve(inp), { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const over = await p.evaluate(() => [...document.querySelectorAll('.pg')].map((s, i) => {
    const inn = s.querySelector('.in'); return inn.scrollHeight > inn.clientHeight + 1 ? i + 1 : 0; }).filter(Boolean));
  if (over.length) { console.error('OVERFLOW pages:', over.join(',')); await b.close(); process.exit(2); }
  await p.pdf({ path: pdf, format: 'A4', printBackground: true, preferCSSPageSize: true });
  const first = await p.$('.pg');
  if (png) await first.screenshot({ path: png });
  await b.close();
})();
