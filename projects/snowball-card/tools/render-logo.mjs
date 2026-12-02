// 로고 렌더: projects/snowball-card 에서 `node tools/render-logo.mjs`
// 앱의 스노우볼 그리기 코드(app/src/lib/globe.ts, 눈사람 장면)를 개발 서버에서 불러와 그대로 그린다(글자 없음).
// assets/logo-1024.png·logo-600.png, app/public/favicon.png 를 만든다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { writeFileSync } from 'node:fs';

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
const freePort = () => new Promise((res) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch { /* 아직 */ }
  await wait(250);
}
const b = await chromium.launch();
const p = await b.newPage();
await p.goto(`http://localhost:${PORT}/`);
const urls = await p.evaluate(async () => {
  const g = await import('/src/lib/globe.ts');
  const draw = (size) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const x = c.getContext('2d');
    const bg = x.createRadialGradient(size * 0.5, size * 0.38, size * 0.05, size * 0.5, size * 0.5, size * 0.75);
    bg.addColorStop(0, '#3c6bc4');
    bg.addColorStop(1, '#12204e');
    x.fillStyle = bg;
    x.fillRect(0, 0, size, size);
    // 바탕 눈
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    x.fillStyle = '#ffffff';
    for (let i = 0; i < 60; i++) {
      x.globalAlpha = 0.25 + rnd() * 0.45;
      x.beginPath();
      x.arc(rnd() * size, rnd() * size, size * (0.002 + rnd() * 0.006), 0, Math.PI * 2);
      x.fill();
    }
    x.globalAlpha = 1;
    const globe = g.stillGlobe('snowman', size * 0.86, size * 0.92, 1, 'normal', 220);
    x.drawImage(globe, size * 0.07, size * 0.06);
    return c.toDataURL('image/png');
  };
  return { 1024: draw(1024), 600: draw(600), 64: draw(64) };
});
writeFileSync('assets/logo-1024.png', Buffer.from(urls[1024].split(',')[1], 'base64'));
writeFileSync('assets/logo-600.png', Buffer.from(urls[600].split(',')[1], 'base64'));
writeFileSync('app/public/favicon.png', Buffer.from(urls[64].split(',')[1], 'base64'));
await b.close();
server.kill();
console.log('로고 완료');
process.exit(0);
