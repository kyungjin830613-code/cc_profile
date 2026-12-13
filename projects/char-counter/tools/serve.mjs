// shots.mjs·qa.mjs 공용: Playwright 불러오기 + 빌드 폴더를 띄우는 작은 정적 서버
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

export function loadPlaywright() {
  for (const base of [import.meta.url, '/tmp/x.js', '/opt/node22/lib/node_modules/x.js']) {
    try {
      return createRequire(base)('playwright');
    } catch {
      /* 다음 위치 */
    }
  }
  throw new Error('playwright를 찾지 못했어요');
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

/** root 폴더를 띄우고 { url, close } */
export async function serve(root) {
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
  return { url: `http://localhost:${server.address().port}/`, close: () => server.close() };
}

/** 화면 하나를 잰다(브라우저 안에서 실행): 가로 넘침·화면 밖·글자 잘림·작은 탭 */
export function measure() {
  const out = [];
  const W = window.innerWidth;
  if (document.documentElement.scrollWidth > W + 1) out.push(`가로 넘침 ${document.documentElement.scrollWidth}>${W}`);
  // 일부러 말줄임하는 칸(문항 이름·첫 줄 미리 보기)·화면 읽기 전용 글·TDS 버튼(안쪽 겹 때문에 넘침처럼 재짐, 화면으로 확인)은 뺀다
  const skipClip = (el) => el.closest('.title-text, .draft-preview, .sr-only, .tds-mobile-button');
  // TDS SegmentedControl의 숨은 라디오 칸(39.5px, 눌리는 곳은 바깥 칸 전체)은 크기 검사에서 뺀다
  const tdsSeg = (el) => /segmented-control/.test(el.getAttribute('name') || '');
  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || el.closest('svg') || el.closest('.sr-only')) continue;
    const rc = el.getBoundingClientRect();
    if (rc.width < 2 || rc.height < 2) continue;
    let clipped = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { clipped = true; break; }
    if (!clipped && (rc.right > W + 1 || rc.left < -1)) out.push(`화면 밖: ${el.tagName}.${el.className} (${Math.round(rc.left)}~${Math.round(rc.right)})`);
    if (/^(P|SPAN|H1|H2|H3|B|BUTTON|DD|DT)$/.test(el.tagName) && !skipClip(el) && (s.overflow === 'hidden' || s.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.push(`글자 잘림: ${el.textContent.slice(0, 20)}`);
    const tappable = el.tagName === 'BUTTON' || el.getAttribute('role') === 'radio';
    if (tdsSeg(el)) continue;
    if (tappable && !el.disabled && !el.closest('[role=tablist]') && (rc.height < 43.5 || rc.width < 43.5)) out.push(`작은 탭 ${Math.round(rc.width)}x${Math.round(rc.height)}: ${(el.textContent || el.getAttribute('aria-label') || '').slice(0, 16)}`);
    if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && rc.height < 43.5) out.push(`입력칸이 낮음 ${Math.round(rc.height)}`);
    if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && parseFloat(s.fontSize) < 16) out.push(`입력 글자 16px 미만(아이폰 확대): ${s.fontSize}`);
  }
  return out;
}
