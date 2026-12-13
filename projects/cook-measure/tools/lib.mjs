// shots.mjs·qa.mjs 공통: playwright 찾기, 빌드 폴더 서버, 화면 측정, TDS 세그먼트 누르기.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

export function loadPlaywright() {
  for (const base of [import.meta.url, '/tmp/x.js', '/opt/node22/lib/node_modules/x.js', '/opt/node-tools/node_modules/x.js']) {
    try {
      return createRequire(base)('playwright');
    } catch {
      /* 다음 위치 */
    }
  }
  throw new Error('playwright를 찾지 못했어요');
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

/** app/<dist> 를 localhost로 띄운다. { base, close } */
export async function serve(dist) {
  const root = join('app', dist);
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try {
      const body = await readFile(join(root, path === '/' ? 'index.html' : path));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html; charset=utf-8' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, r));
  return { base: `http://localhost:${server.address().port}/`, close: () => server.close() };
}

export const KEY = 'cook-measure.v1';

/** 가로 넘침·화면 밖 요소·작은 탭(44px 미만)·글자 잘림·낮은 입력칸 */
export async function measure(p) {
  return p.evaluate(() => {
    const out = [];
    const W = window.innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`가로 넘침 ${document.documentElement.scrollWidth}>${W}`);
    for (const el of document.querySelectorAll('body *')) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || el.closest('svg')) continue;
      const rc = el.getBoundingClientRect();
      if (rc.width < 2 || rc.height < 2) continue;
      let clipped = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { clipped = true; break; }
      if (!clipped && (rc.right > W + 1 || rc.left < -1)) out.push(`화면 밖: ${el.tagName}.${el.className} (${Math.round(rc.left)}~${Math.round(rc.right)})`);
      if (/^(P|SPAN|H1|H2|H3|B|BUTTON)$/.test(el.tagName) && !el.closest('.tds-mobile-button') && el.scrollWidth > el.clientWidth + 1 && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis')) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
      if (el.tagName === 'BUTTON' && !el.closest('[role=tablist]') && (rc.height < 43.5 || rc.width < 43.5)) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${el.textContent.slice(0, 16) || el.getAttribute('aria-label')}`);
      // 버튼 글자가 옆으로 넘치면(nowrap) 잘린 것
      if (el.tagName === 'BUTTON' && !el.classList.contains('tds-mobile-button') && s.whiteSpace === 'nowrap' && el.scrollWidth > el.clientWidth + 1) out.push(`버튼 글자 넘침: ${el.textContent.slice(0, 16)}`);
      if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && rc.height < 43.5) out.push(`입력칸이 낮음 ${Math.round(rc.height)}`);
    }
    return out;
  });
}

/** TDS SegmentedControl은 radio + label, 미리보기 대체품은 role=tab 버튼. 이름이 name으로 시작하면 누른다 */
export async function seg(p, name) {
  const lab = p.locator('label', { hasText: new RegExp(`^${name}`) });
  if (await lab.count()) return lab.first().click();
  return p.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}

export const FAVS = [
  ['sugar', '1', 'cup'],
  ['flour', '1', 'cup'],
  ['soy', '1', 'tbsp'],
  ['rice', '1', 'paper'],
  ['chili', '2', 'tbsp'],
  ['salt', '1', 'tsp'],
].map(([ing, amount, unit], i) => ({ id: `f${i}`, ing, amount, unit, at: 1765000000000 - i * 1000 }));

export function seedData(over = {}) {
  return JSON.stringify({ v: 1, last: { ing: 'sugar', amount: '1', unit: 'cup' }, favs: FAVS, recipe: { title: '', from: 2, to: 4, text: '' }, introDone: true, ...over });
}
