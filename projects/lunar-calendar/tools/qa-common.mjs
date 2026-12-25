// QA 공통: 미리보기 서버 띄우기, 화면 재기(measure), 화면 설정 5가지, 결과 출력.
// 화면마다 잰다: 가로 넘침, 화면 밖 요소, 글자 잘림, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만.
import { createRequire } from 'node:module';
import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';

function loadPlaywright() {
  for (const base of [import.meta.url, '/tmp/x.js', '/opt/node22/lib/node_modules/x.js'])
    for (const mod of ['playwright', 'playwright-core']) {
      try {
        const pw = createRequire(base)(mod);
        // Windows 노트북: 설치된 Playwright 크로미움을 직접 쓴다(tools/에 playwright-core만 깔림)
        const exe = process.platform === 'win32' && process.env.LOCALAPPDATA ? `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1255/chrome-win64/chrome.exe` : undefined;
        if (mod === 'playwright' || !exe) return pw;
        return { ...pw, chromium: { launch: (o = {}) => pw.chromium.launch({ executablePath: exe, ...o }) } };
      } catch {
        /* 다음 위치 */
      }
    }
  throw new Error('playwright를 찾지 못했어요');
}
export const { chromium } = loadPlaywright();
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** app/dist 를 작은 정적 서버로 띄우고 주소를 돌려준다(Windows 노트북에서 vite preview가 큰 JS 전송 중 멈춰서 바꿈) */
export async function startServer(title) {
  const root = path.resolve('app/dist');
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };
  const server = http.createServer(async (req, res) => {
    let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(root, rel);
    try {
      if (!file.startsWith(root)) throw new Error('밖');
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Content-Length': body.length, 'Cache-Control': 'no-store', Connection: 'close' });
      res.end(body);
    } catch {
      const body = await readFile(path.join(root, 'index.html'));
      res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Content-Length': body.length, Connection: 'close' });
      res.end(body);
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const URL_ = `http://127.0.0.1:${server.address().port}/`;
  const html = await (await fetch(URL_)).text();
  if (!html.includes(`<title>${title}</title>`)) throw new Error('미리보기 서버가 뜨지 않았어요');
  process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
  return { URL: URL_, server: { kill: () => server.close() } };
}

export const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'dark', big: true },
  { id: '320x568 LA시간대', vp: { width: 320, height: 568 }, scheme: 'light', tz: 'America/Los_Angeles' },
];

/** 화면 설정 하나로 새 창을 연다(콘솔 오류 모음 포함) */
export async function openPage(b, cfg) {
  const errors = [];
  const c = await b.newContext({ viewport: cfg.vp, deviceScaleFactor: 2, colorScheme: cfg.scheme, locale: 'ko-KR', timezoneId: cfg.tz ?? 'Asia/Seoul' });
  if (cfg.big) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:120%}'; document.head.appendChild(s); }));
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  return { c, p, errors };
}

export function printReport(report, LABEL) {
  let fail = 0;
  let flows = 0;
  for (const r of report) {
    const bad = Object.entries(r.ok).filter(([, v]) => !v).map(([k]) => LABEL[k] || k);
    flows = Object.keys(r.ok).length;
    console.log(`\n== ${r.cfg} == 콘솔 오류 ${r.errors.length}개 · 흐름 ${Object.keys(r.ok).length - bad.length}/${Object.keys(r.ok).length} 통과${bad.length ? ' · 실패: ' + bad.join(', ') : ''}`);
    if (r.errors.length || bad.length) fail++;
    for (const e of r.errors) console.log('  오류:', e);
    for (const row of r.rows) {
      const issues = [row.overflowX && '가로넘침', row.offscreen.length && `화면밖 ${row.offscreen.slice(0, 3).join(', ')}`, row.clipped.length && `잘림 ${row.clipped.slice(0, 3).join(', ')}`, row.small.length && `44px미만 ${row.small.slice(0, 4).join(', ')}`, row.overlap.length && `겹침 ${row.overlap.slice(0, 3).join(', ')}`, row.lowContrast.length && `대비부족 ${[...new Set(row.lowContrast)].slice(0, 4).join(', ')}`].filter(Boolean);
      if (issues.length) fail++;
      console.log(`  ${issues.length ? '✗' : '✓'} ${row.screen}${issues.length ? ' — ' + issues.join(' / ') : ''}`);
    }
  }
  console.log(fail ? `\n문제 ${fail}건` : `\n문제 0건 · 화면 설정 ${report.length}가지 × 흐름 ${flows}개`);
}

/** 화면 하나를 재는 함수(브라우저 안에서 실행) */
export function measure() {
  const W = window.innerWidth;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[aria-hidden="true"]');
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const out = { overflowX: document.scrollingElement.scrollWidth > W + 1, offscreen: [], clipped: [], small: [], overlap: [], lowContrast: [] };
  const rgba = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; };
  const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      let c = rgba(getComputedStyle(e).backgroundColor);
      // TDS 버튼은 바탕색을 안쪽 절대 위치 칸에 칠한다
      if ((!c || c[3] === 0) && e.tagName === 'BUTTON') {
        const layer = [...e.children].find((k) => getComputedStyle(k).position === 'absolute' && (rgba(getComputedStyle(k).backgroundColor) || [0, 0, 0, 0])[3] > 0);
        if (layer) c = rgba(getComputedStyle(layer).backgroundColor);
      }
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let base = [255, 255, 255, 1];
    if (!layers.length || layers[layers.length - 1][3] < 1) base = rgba(getComputedStyle(document.body).backgroundColor) || base;
    for (let i = layers.length - 1; i >= 0; i--) base = mix(layers[i], base);
    return base;
  };
  const opacityOf = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  // TDS 바텀시트가 열려 있으면 시트 안만 잰다(뒤 화면은 가려져 눌리지 않는다)
  const scope = [...document.querySelectorAll('[role="dialog"]')].find((d) => d.getAttribute('data-state') === 'open') || document.body;
  const tiny = (el) => { const r = el.getBoundingClientRect(); return r.width <= 2 || r.height <= 2; };
  for (const el of scope.querySelectorAll('*')) {
    if (!vis(el) || el.tagName === 'CANVAS' || tiny(el)) continue;
    const r = el.getBoundingClientRect();
    // 넘치는 부분을 일부러 잘라 내는 상자(overflow hidden) 안쪽은 화면 밖 검사에서 뺀다(흐르는 글자 등)
    let inClip = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { inClip = true; break; }
    if (!inClip && (r.right > W + 1 || r.left < -1)) out.offscreen.push(name(el));
    const cs = getComputedStyle(el);
    const textish = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (textish && !el.closest('button:disabled') && opacityOf(el) > 0.9) {
      const fg0 = rgba(cs.color);
      if (fg0) {
        const bg = bgOf(el);
        const fg = mix(fg0, bg);
        const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
        const ratio = (l1 + 0.05) / (l2 + 0.05);
        // 큰 글자(24px 이상, 굵게 18.66px 이상)는 WCAG 기준 3:1
        const fs = parseFloat(cs.fontSize);
        const large = fs >= 24 || (fs >= 18.66 && Number(cs.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5)) out.lowContrast.push(`${name(el)} ${ratio.toFixed(2)}`);
      }
    }
    if (textish && !el.classList.contains('sr-only') && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') && el.scrollWidth > el.clientWidth + 1) out.clipped.push(name(el));
  }
  const taps = [...scope.querySelectorAll('button, a[href], input, textarea, select, [role="button"], [role="switch"], [role="tab"]')].filter((el) => vis(el) && !el.disabled && !tiny(el) && !/segmented-control/.test(el.getAttribute('name') || ''));
  // TDS 입력칸은 안쪽 <input>보다 바깥 상자가 눌리는 영역이다(상자 전체를 누르면 입력칸에 초점)
  const hitRect = (el) => {
    if (el.tagName !== 'INPUT' || el.getBoundingClientRect().height >= 43.5) return el.getBoundingClientRect();
    for (let e = el.parentElement, i = 0; e && i < 3; e = e.parentElement, i++) { const r = e.getBoundingClientRect(); if (r.height >= 43.5) return r; }
    return el.getBoundingClientRect();
  };
  const rects = taps.map((el) => [el, hitRect(el)]);
  for (const [el, r] of rects) if (r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a)) continue;
      // 아래 고정 버튼(cta)과 그 뒤로 지나가는 목록은 겹쳐 보일 수 있다(스크롤해서 누름)
      if (!!a.closest('.cta.fixed') !== !!b.closest('.cta.fixed')) continue;
      // 바텀시트 아래 고정 버튼과 시트 안에서 스크롤되는 내용도 같은 경우
      if (!!a.closest('[class*="bottom-cta"]') !== !!b.closest('[class*="bottom-cta"]')) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
  // 고정 버튼이 맨 아래 내용(하단 고지)을 가리지 않는지: 끝까지 내리면 고지가 버튼 위에 있어야 한다
  const cta = document.querySelector('.cta.fixed');
  const foot = [...document.querySelectorAll('.foot')].pop();
  if (cta && foot) {
    window.scrollTo(0, document.scrollingElement.scrollHeight);
    const fr = foot.getBoundingClientRect();
    const cr = cta.getBoundingClientRect();
    if (fr.bottom > cr.top + 8) out.overlap.push('[고정 버튼이 하단 고지를 가림]');
    window.scrollTo(0, 0);
  }
  return out;
}
