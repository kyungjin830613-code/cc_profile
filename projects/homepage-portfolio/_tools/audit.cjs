// 포트폴리오 샘플 4종 자동 점검 + 스크린샷
// 사용: projects/homepage-portfolio 에서
//   python3 -m http.server 8765 &   (정적 서버)
//   node _tools/audit.cjs [interior|pilates|bakery|majeong ...] [--shots]
// 결과: 콘솔에 사이트·크기별 표, --shots 이면 <site>/screens/ 에 JPG 저장
const { chromium } = require('playwright');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:8765';
const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const SHOTS = args.includes('--shots');
const SITES = args.filter(a => !a.startsWith('--'));
const sites = SITES.length ? SITES : ['interior', 'pilates', 'bakery', 'majeong'];
const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]];
const FULL = new Set(['390x844', '1280x800']);

// 페이지 안에서 실행: 넘침·터치 영역·대비 측정
function inPage() {
  const W = window.innerWidth;
  const out = { overflow: [], small: [], lowContrast: [], minContrast: 99, imgs: [] };
  const vis = el => {
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const inScroller = el => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === 'auto' || ox === 'scroll' || ox === 'hidden') return true;
    }
    return false;
  };
  const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
  out.docOverflow = document.documentElement.scrollWidth - W;
  document.querySelectorAll('body *').forEach(el => {
    if (!vis(el) || el.closest('.sr-only,.visually-hidden')) return;
    const r = el.getBoundingClientRect();
    if ((r.right > W + 1 || r.left < -1) && !inScroller(el)) out.overflow.push(name(el) + ' ' + Math.round(r.left) + '~' + Math.round(r.right));
  });
  // 터치 영역 (문장 속 인라인 링크 제외)
  document.querySelectorAll('a[href], button, input, select, textarea, summary').forEach(el => {
    if (!vis(el) || el.closest('.sr-only,.visually-hidden,.skip,.skip-link')) return;
    const s = getComputedStyle(el);
    if (el.tagName === 'A' && s.display === 'inline') return;
    let r = el.getBoundingClientRect();
    if (el.type === 'checkbox') { const l = el.closest('label'); if (l) r = l.getBoundingClientRect(); }
    // ::after 로 넓힌 영역
    const after = getComputedStyle(el, '::after');
    let h = r.height;
    if (after.content !== 'none' && after.position === 'absolute') {
      const t = parseFloat(after.top) || 0, b = parseFloat(after.bottom) || 0;
      if (t < 0 || b < 0) h = r.height - Math.min(t, 0) - Math.min(b, 0);
    }
    if (h < 43.5 || r.width < 43.5) out.small.push(name(el) + ' ' + Math.round(r.width) + 'x' + Math.round(h) + ' "' + (el.textContent || el.value || '').trim().slice(0, 18) + '"');
  });
  // 대비
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const blend = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const bgOf = el => {
    const layers = [];
    for (let p = el; p; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage) && p !== document.body) return null; // 사진 위
      const c = parse(s.backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = blend(layers[i], bg);
    return bg;
  };
  // 사진 위 글자 여부: 같은 위치에 img 가 깔렸는지
  const overPhoto = el => {
    const r = el.getBoundingClientRect();
    for (let p = el.parentElement, n = 0; p && n < 4; p = p.parentElement, n++) {
      for (const img of p.querySelectorAll('img')) {
        const q = img.getBoundingClientRect();
        if (q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) return true;
      }
    }
    return false;
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const t = walker.currentNode;
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    if (seen.has(el) || !vis(el) || el.closest('.sr-only,.visually-hidden,script,style,option,.skip,.skip-link')) continue;
    seen.add(el);
    const s = getComputedStyle(el);
    const fg = parse(s.color); if (!fg) continue;
    const bg = bgOf(el); if (!bg) continue;
    const f = blend({ ...fg, a: fg.a * (parseFloat(s.opacity) || 1) }, bg);
    const L1 = lum(f), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight) >= 700;
    const need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
    // 사진 위 글자는 별도(그라데이션 가림막) — 측정에서 제외하고 개수만 표시
    if (overPhoto(el)) { out.onPhoto = (out.onPhoto || 0) + 1; continue; }
    if (ratio < out.minContrast) out.minContrast = ratio;
    if (ratio < need) out.lowContrast.push(name(el) + ' ' + ratio.toFixed(2) + ' "' + t.textContent.trim().slice(0, 16) + '"');
  }
  document.querySelectorAll('img').forEach(img => {
    const r = img.getBoundingClientRect();
    out.imgs.push({ src: img.currentSrc.split('/').pop(), nat: img.naturalWidth, shown: Math.round(r.width) });
  });
  out.fonts = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '') + ' ' + f.weight);
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const report = [];
  for (const site of sites) {
    for (const page of ['index.html', 'privacy.html']) {
      for (const [w, h] of VIEWPORTS) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, locale: 'ko-KR', timezoneId: 'Asia/Seoul', hasTouch: w < 768, isMobile: w < 768 });
        const p = await ctx.newPage();
        const logs = [], failed = [], bytes = { total: 0, img: 0, font: 0, external: [] };
        p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
        p.on('pageerror', e => logs.push('pageerror: ' + e.message));
        p.on('requestfailed', r => failed.push(r.url()));
        p.on('response', async r => {
          const u = r.url();
          if (!u.startsWith(BASE)) { bytes.external.push(u); return; }
          if (r.status() >= 400) failed.push(r.status() + ' ' + u);
          try { const b = await r.body(); bytes.total += b.length; if (/\.(webp|jpg|png)$/.test(u)) bytes.img += b.length; if (/\.woff2$/.test(u)) bytes.font += b.length; } catch (e) {}
        });
        const url = `${BASE}/${site}/${page}`;
        const resp = await p.goto(url, { waitUntil: 'networkidle' });
        if (!resp || resp.status() >= 400) { await ctx.close(); continue; }
        await p.evaluate(() => document.fonts.ready);
        const firstBytes = bytes.total;
        // 전체 스크롤해 lazy 이미지 로드
        await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 40)); } window.scrollTo({ top: 0, behavior: 'instant' }); });
        await p.waitForLoadState('networkidle');
        await p.waitForTimeout(150);
        const r = await p.evaluate(inPage);
        // 하단 고정 바가 맨 끝 내용을 가리는지
        const bar = await p.evaluate(() => {
          const bar = document.querySelector('.mobile-bar');
          if (!bar || getComputedStyle(bar).display === 'none') return 'none';
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
          const top = bar.getBoundingClientRect().top;
          const items = [...document.querySelectorAll('footer *')].filter(e => e.children.length === 0 && e.textContent.trim());
          const last = items[items.length - 1];
          const lb = last ? last.getBoundingClientRect().bottom : 0;
          window.scrollTo({ top: 0, behavior: 'instant' });
          return lb <= top + 0.5 ? 'ok' : 'covers footer (' + Math.round(lb - top) + 'px)';
        });
        const key = `${w}x${h}`;
        if (SHOTS) {
          const dir = path.join(ROOT, site, 'screens');
          const pre = page === 'privacy.html' ? 'privacy-' : '';
          if (!pre || FULL.has(key)) await p.screenshot({ path: path.join(dir, `${pre}${key}.jpg`), type: 'jpeg', quality: 72 });
          if (!pre && FULL.has(key)) await p.screenshot({ path: path.join(dir, `${pre}${key}-full.jpg`), type: 'jpeg', quality: 60, fullPage: true });
        }
        report.push({ site, page, key, console: logs, failed, external: bytes.external, firstKB: Math.round(firstBytes / 1024), totalKB: Math.round(bytes.total / 1024), imgKB: Math.round(bytes.img / 1024), fontKB: Math.round(bytes.font / 1024), docOverflow: r.docOverflow, overflow: r.overflow.slice(0, 5), small: r.small, minContrast: +r.minContrast.toFixed(2), lowContrast: r.lowContrast, bar, onPhoto: r.onPhoto || 0, fonts: [...new Set(r.fonts)], oversize: r.imgs.filter(i => i.nat > i.shown * 2.6 && i.shown > 0).map(i => i.src + ' ' + i.nat + '>' + i.shown) });
        await ctx.close();
      }
    }
  }
  await browser.close();
  for (const x of report) {
    const bad = x.console.length || x.failed.length || x.external.length || x.docOverflow > 0 || x.overflow.length || x.small.length || x.lowContrast.length || (x.bar !== 'ok' && x.bar !== 'none');
    console.log(`${bad ? '!!' : 'ok'} ${x.site}/${x.page} ${x.key} | 첫화면 ${x.firstKB}KB 전체 ${x.totalKB}KB (사진 ${x.imgKB} 글꼴 ${x.fontKB}) | 대비최저 ${x.minContrast} | 하단바 ${x.bar} | 사진 위 글자 ${x.onPhoto}`);
    if (x.console.length) console.log('   콘솔:', x.console);
    if (x.failed.length) console.log('   실패요청:', x.failed);
    if (x.external.length) console.log('   외부요청:', x.external);
    if (x.docOverflow > 0 || x.overflow.length) console.log('   넘침:', x.docOverflow, x.overflow);
    if (x.small.length) console.log('   44px 미만:', x.small);
    if (x.lowContrast.length) console.log('   대비 부족:', x.lowContrast);
    if (x.oversize.length) console.log('   큰 사진:', x.oversize);
  }
  console.log('글꼴:', [...new Set(report.map(x => x.site + ': ' + x.fonts.join(', ')))].join('\n      '));
})();
