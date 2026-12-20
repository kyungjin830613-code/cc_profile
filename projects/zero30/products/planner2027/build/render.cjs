// Usage: node render.cjs jobs.json
// jobs: [{type:"pdf", html, out} | {type:"png", html, out, width, height}]
const path = require('path');
let pw;
try { pw = require('playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }
const jobs = require(path.resolve(process.argv[2]));

(async () => {
  const browser = await pw.chromium.launch();
  for (const j of jobs) {
    const ctx = await browser.newContext(j.type === 'png'
      ? { viewport: { width: j.width, height: j.height }, deviceScaleFactor: 1 } : {});
    const page = await ctx.newPage();
    await page.goto('file://' + path.resolve(j.html), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    if (j.type === 'pdf') {
      await page.pdf({ path: j.out, preferCSSPageSize: true, printBackground: true, tagged: false, outline: false });
    } else {
      await page.screenshot({ path: j.out, fullPage: false });
    }
    console.log('wrote', j.out);
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
