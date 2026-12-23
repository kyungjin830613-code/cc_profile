// 동작 점검: 폼 데모(동의 안 하면 막힘), 모바일 메뉴, 키보드 이동
// 사용: projects/homepage-portfolio 에서 정적 서버(8765) 띄운 뒤 node _tools/interact.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765';

const FORMS = {
  interior: { form: '#quote-form', name: '#f-name', tel: '#f-tel', extra: [], agree: '#f-agree', done: '#form-done', err: '#form-error' },
  pilates: { form: '#booking-form', name: '#f-name', tel: '#f-phone', extra: [['select', '#f-time', '평일 저녁 7시']], agree: '#f-agree', done: '#form-result', err: '#e-agree' },
  bakery: { form: '#order-form', name: '#f-name', tel: '#f-phone', extra: [], agree: '#f-agree', done: '#form-done', err: '#form-error' },
  majeong: { form: '#order-form', name: '#f-name', tel: '#f-phone', extra: [], agree: '#f-agree', done: '#form-done', err: '#form-error' },
};

(async () => {
  const browser = await chromium.launch();
  let fails = 0;
  const ok = (cond, msg) => { console.log((cond ? 'ok  ' : 'FAIL') + ' ' + msg); if (!cond) fails++; };
  for (const site of Object.keys(FORMS)) {
    const f = FORMS[site];
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(`${BASE}/${site}/index.html`, { waitUntil: 'networkidle' });

    // 1) 동의 없이 제출 → 막힘
    await p.fill(f.name, '홍길동');
    await p.fill(f.tel, '010-1234-5678');
    for (const [kind, sel, val] of f.extra) if (kind === 'select') await p.selectOption(sel, val);
    await p.locator(`${f.form} [type=submit]`).click();
    const doneText1 = (await p.locator(f.done).textContent()) || '';
    const doneVisible1 = await p.locator(f.done).isVisible();
    const errVisible = await p.locator(f.err).isVisible();
    const focused = await p.evaluate(() => document.activeElement && document.activeElement.id);
    ok(!(doneVisible1 && doneText1.trim()) && errVisible && focused === 'f-agree', `${site}: 동의 안 하면 신청 막힘 (오류 표시, 동의 칸으로 이동)`);

    // 2) 동의 후 제출 → 데모 완료 문구
    await p.check(f.agree);
    await p.locator(`${f.form} [type=submit]`).click();
    const doneText2 = (await p.locator(f.done).textContent()) || '';
    ok(/샘플|시안/.test(doneText2) && await p.locator(f.done).isVisible(), `${site}: 동의 후 데모 완료 문구 "${doneText2.trim().slice(0, 28)}…"`);

    // 3) 모바일 메뉴 (있는 사이트만)
    const btn = p.locator('.menu-btn');
    if (await btn.count() && await btn.isVisible()) {
      await p.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await btn.click();
      ok(await p.locator('#site-nav').isVisible() && (await btn.getAttribute('aria-expanded')) === 'true', `${site}: 모바일 메뉴 열림`);
      await p.keyboard.press('Escape');
      ok(!(await p.locator('#site-nav').isVisible()) && (await btn.getAttribute('aria-expanded')) === 'false', `${site}: Esc 로 닫힘`);
      await btn.click();
      await p.locator('#site-nav a[href="#pricing"]').click();
      ok(!(await p.locator('#site-nav').isVisible()), `${site}: 메뉴 링크 누르면 닫힘`);
    } else {
      const links = await p.$$eval('header nav a', as => as.filter(a => a.getBoundingClientRect().width > 0).length);
      ok(links >= 3, `${site}: 모바일에서 상단 메뉴 ${links}개 바로 보임(햄버거 없음)`);
    }
    await ctx.close();

    // 4) 키보드 이동 (PC)
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const q = await ctx2.newPage();
    await q.goto(`${BASE}/${site}/index.html`, { waitUntil: 'networkidle' });
    await q.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    await q.keyboard.press('Tab');
    const first = await q.evaluate(() => document.activeElement.textContent.trim());
    ok(/본문/.test(first), `${site}: 첫 Tab = 건너뛰기 링크 ("${first}")`);
    let visibleFocus = 0, total = 25;
    for (let i = 0; i < total; i++) {
      await q.keyboard.press('Tab');
      await q.waitForTimeout(450);
      const s = await q.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return { id: e.tagName + ' ' + (e.type || '') + ' ' + e.id + ' ' + e.textContent.trim().slice(0, 12), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, box: cs.boxShadow !== 'none', inView: r.bottom > 0 && r.top < innerHeight }; });
      if ((s.outline || s.box) && s.inView) visibleFocus++; else console.log('     초점 안 보임:', JSON.stringify(s));
    }
    ok(visibleFocus === total, `${site}: Tab 25번 모두 초점 표시가 화면에 보임 (${visibleFocus}/${total})`);
    ok(errs.length === 0, `${site}: 스크립트 오류 없음 ${errs.join(' ')}`);
    await ctx2.close();
  }
  await browser.close();
  console.log(fails ? `실패 ${fails}건` : '모두 통과');
  process.exit(fails ? 1 : 0);
})();
