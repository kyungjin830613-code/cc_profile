// 자체 QA + 스크린샷: app 폴더에서 `npm run build` 후, projects/byeolbit-expedition 에서 `node tools/qa.mjs`
// 1) 흐름 시험(390x844 밝게): 첫 실행 안내 → 소환(별사탕 모자람) → 끌어서 합치기 → 눌러서 합치기 → 자동 전투로 스테이지 오름
//    → 보스 등장·제한 시간 → 보스 실패(반복)·다시 도전 → 강화 → 자리 비움 보상(3시간·광고 2배·8시간 상한·시계 뒤로)
//    → 출석(1일째 → 서울 자정 넘겨 2일째) → 임무 3개·보너스 → 귀환 → 새로고침 복원 → 휴대폰 뒤로(창 닫기·멈춤)
//    → 화면 숨김 동안 멈춤 → 돌아오면 보상
// 2) 화면 측정: 설정 5가지(390 밝게·어둡게, 360x640, 430x932 어둡게, 360x640 글자 120%) × 주요 화면 11개
//    콘솔 오류, 가로 넘침, 화면 밖 요소, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만
// 3) 스크린샷(390x844 @2x) → screens/
import { mkdirSync } from 'node:fs';
import { KEY, loadPlaywright, makeSave, startServer, wait } from './common.mjs';

const { chromium } = loadPlaywright();
const { url: URL, stop } = await startServer();
const T = Date.parse('2026-12-03T11:10:00Z'); // 서울 20:10
const SHOTS = 'screens';
mkdirSync(SHOTS, { recursive: true });
const results = [];
const errors = [];
const check = (name, ok, info = '') => {
  results.push({ name, ok: !!ok, info });
  console.log(`${ok ? 'OK ' : 'NG '} ${name}${info ? ` — ${info}` : ''}`);
};

const browser = await chromium.launch();

async function open({ save, vp = { width: 390, height: 844 }, scheme = 'light', query = '', time = T } = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time });
  if (save !== undefined)
    await p.addInitScript(([k, v]) => {
      if (!sessionStorage.getItem('seeded')) {
        if (v) localStorage.setItem(k, v);
        sessionStorage.setItem('seeded', '1');
      }
    }, [KEY, save ? JSON.stringify(save) : '']);
  await p.goto(URL + query);
  await p.waitForSelector('.app:not(.loading)');
  await p.clock.runFor(300);
  return { p, ctx };
}
const stageOf = async (p) => Number((await p.textContent('[data-testid=stage]')).replace(/\D/g, ''));
const coinsOf = async (p) => (await p.getAttribute('[data-testid=coins]', 'aria-label')).replace('별사탕 ', '').replace('개', '');
const tiers = async (p) => p.$$eval('.cell', (els) => els.map((e) => Number(e.getAttribute('data-tier'))));
async function drag(p, from, to) {
  const a = await p.locator(`[data-cell="${from}"]`).boundingBox();
  const b = await p.locator(`[data-cell="${to}"]`).boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await p.mouse.down();
  for (let i = 1; i <= 8; i++) await p.mouse.move(a.x + a.width / 2 + ((b.x - a.x) * i) / 8, a.y + a.height / 2 + ((b.y - a.y) * i) / 8);
  return async () => {
    await p.mouse.up();
  };
}
const shot = async (p, name) => {
  await wait(400); // 창이 올라오는 움직임(실제 시간)이 끝난 뒤 찍는다
  await p.screenshot({ path: `${SHOTS}/${name}.png` });
};

// ───────── 1. 흐름 ─────────
{
  // 첫 실행
  const { p, ctx } = await open({ save: null });
  check('첫 실행: 따라 하기 안내', await p.isVisible('.tut[data-step=summon]'));
  await shot(p, '00-intro');
  await p.click('.tut-skip');
  check('안내 닫힘(건너뛰기)', !(await p.isVisible('.tut')));
  let t = await tiers(p);
  check('처음 요정 2명(1단계)', t.filter(Boolean).join() === '1,1', t.join(''));
  await p.click('[data-testid=summon]');
  await p.click('[data-testid=summon]');
  t = await tiers(p);
  check('소환 2번 → 요정 4명', t.filter(Boolean).length === 4);
  await p.click('[data-testid=summon]');
  check('별사탕 모자라면 알림', (await p.textContent('.toast'))?.includes('별사탕이 모자라요'));
  // 끌어서 합치기
  t = await tiers(p);
  const ones = t.map((v, i) => (v === 1 ? i : -1)).filter((i) => i >= 0);
  const up = await drag(p, ones[0], ones[1]);
  check('끄는 동안 같은 요정 칸이 빛남', (await p.$$('.cell.can-merge')).length >= 1);
  await shot(p, '02-drag-merge');
  await up();
  t = await tiers(p);
  check('끌어서 합치기 → 2단계', t[ones[1]] === 2 && t[ones[0]] === 0, t.join(''));
  // 눌러서 합치기
  await p.click(`[data-cell="${ones[2]}"]`);
  await p.click(`[data-cell="${ones[3]}"]`);
  t = await tiers(p);
  check('두 칸 차례로 누르기 → 합치기', t[ones[3]] === 2, t.join(''));
  // 다른 단계로 끌면 자리 바꾸기
  const twos = t.map((v, i) => (v === 2 ? i : -1)).filter((i) => i >= 0);
  const u2 = await drag(p, twos[0], 14);
  await u2();
  t = await tiers(p);
  check('빈 칸으로 끌면 옮기기', t[14] === 2 && t[twos[0]] === 0);
  const u3 = await drag(p, 14, twos[1]);
  await u3();
  t = await tiers(p);
  check('2단계 둘 합치기 → 3단계', t.includes(3), t.join(''));
  // 자동 전투
  const s0 = await stageOf(p);
  await p.clock.runFor(15000);
  const s1 = await stageOf(p);
  check('자동 전투로 스테이지가 오른다', s1 > s0, `${s0} → ${s1}`);
  // 새로고침 복원
  await p.clock.runFor(3500);
  const before = { t: await tiers(p), st: await stageOf(p) };
  await p.reload();
  await p.waitForSelector('.app:not(.loading)');
  await p.clock.runFor(200);
  const after = { t: await tiers(p), st: await stageOf(p) };
  check('새로고침해도 요정·스테이지 그대로', before.t.join() === after.t.join() && after.st >= before.st, `${before.st} → ${after.st}`);
  check('다시 열면 안내 안 나옴', !(await p.isVisible('.tut')));
  await ctx.close();
}

{
  // 보스 등장 → 이김
  const strong = makeSave({ lastSeen: T, stage: 9, runBest: 9, bestStage: 9, killsInStage: 4, enemyHp: 1, coins: 2400, grid: [5, 4, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 5 });
  const { p, ctx } = await open({ save: strong });
  await p.clock.runFor(1200);
  check('10스테이지에서 큰 먹구름 등장', (await stageOf(p)) === 10 && (await p.isVisible('.boss-timer')));
  check('보스 알림', (await p.textContent('.banner'))?.includes('큰 먹구름'));
  await p.clock.runFor(1500);
  await shot(p, '03-boss');
  await p.clock.runFor(20000);
  check('보스를 걷으면 11스테이지', (await stageOf(p)) >= 11, String(await stageOf(p)));
  await ctx.close();
}
{
  // 보스 실패 → 반복 → 다시 도전
  const weak = makeSave({ lastSeen: T, stage: 10, runBest: 10, bestStage: 10, enemyHp: 1e7, bossLeft: 30, coins: 50, grid: [3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 3 });
  const { p, ctx } = await open({ save: weak });
  await p.clock.runFor(31000);
  check('보스 시간 초과 → 9스테이지 반복', (await stageOf(p)) === 9 && (await p.isVisible('.farm-label')));
  await shot(p, '04-farming');
  await p.click('text=보스 도전');
  await p.clock.runFor(200);
  check('보스 다시 도전 → 10스테이지', (await stageOf(p)) === 10 && !(await p.isVisible('.farm-label')));
  await ctx.close();
}
{
  // 강화
  const { p, ctx } = await open({ save: makeSave({ lastSeen: T, coins: 50000, stage: 12, runBest: 12, bestStage: 12, grid: [5, 4, 4, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 5 }) });
  await p.click('.tab:has-text("강화")');
  const c0 = await coinsOf(p);
  await p.click('[data-testid=buy-atk]');
  await p.click('[data-testid=buy-atk]');
  await p.click('[data-testid=buy-summon]');
  const txt = await p.textContent('.sheet');
  check('강화: 별빛 세기 Lv.2·소환 단계 Lv.1', txt.includes('별빛 세기 Lv.2') && txt.includes('소환 단계 Lv.1'));
  check('강화하면 별사탕이 준다', (await coinsOf(p)) !== c0, `${c0} → ${await coinsOf(p)}`);
  await shot(p, '05-upgrade');
  await p.click('[aria-label=닫기]');
  check('소환 단계 강화 → 2단계 요정 부르기', (await p.textContent('[data-testid=summon]')).includes('2단계'));
  await ctx.close();
}
{
  // 자리 비움 보상 3시간 + 광고 2배(미리보기 가짜 광고)
  const base = { stage: 15, runBest: 15, bestStage: 15, coins: 100, grid: [6, 5, 5, 4, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 6 };
  const { p, ctx } = await open({ save: makeSave({ ...base, lastSeen: T - 3 * 3600_000 }), query: '?adMock=1' });
  check('3시간 비움 → 보상 창', (await p.isVisible('[aria-label="자리 비움 보상"]')) && (await p.textContent('.modal')).includes('3시간'));
  const one = await p.textContent('[data-testid=offline-coins]');
  await p.click('text=광고 보고 2배 받기');
  await p.clock.runFor(1200);
  check('광고 보고 2배', (await p.textContent('[data-testid=offline-coins]')).includes('2배'), `${one} → ${await p.textContent('[data-testid=offline-coins]')}`);
  await shot(p, '06-offline');
  await p.click('text=좋아요');
  check('보상 창 닫힘', !(await p.isVisible('[aria-label="자리 비움 보상"]')));
  await ctx.close();
  const c2 = await open({ save: makeSave({ ...base, lastSeen: T - 3 * 86400_000 }) });
  check('3일 비움 → 8시간까지만', (await c2.p.textContent('.modal')).includes('8시간 동안') && (await c2.p.textContent('.modal')).includes('최대 8시간'));
  check('광고 없으면 광고 버튼 숨김', !(await c2.p.isVisible('text=광고 보고 2배 받기')));
  await c2.ctx.close();
  const c3 = await open({ save: makeSave({ ...base, lastSeen: T + 86400_000 }) });
  check('시계를 뒤로 돌리면 보상 없음', !(await c3.p.isVisible('[aria-label="자리 비움 보상"]')));
  await c3.ctx.close();
}
{
  // 출석 + 임무
  const { p, ctx } = await open({ save: makeSave({ lastSeen: T, stage: 8, runBest: 8, bestStage: 8, coins: 100, grid: [4, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 4, quests: { day: '2026-12-03', summon: 20, merge: 12, kill: 150, claimed: [false, false, false], bonus: false } }) });
  check('출석·임무 빨간 점', (await p.$$('.tab .dot')).length === 2);
  await p.click('.tab:has-text("출석")');
  await shot(p, '07-attend');
  await p.click('text=오늘 출석하기 (1일째)');
  check('1일째 출석 도장', (await p.$$('.day .stamp')).length === 1 && (await p.isDisabled('.sheet .primary')));
  await p.click('[aria-label=닫기]');
  await p.clock.setSystemTime(Date.parse('2026-12-03T15:00:30Z')); // 서울 12/4 00:00:30
  await p.clock.runFor(1500);
  await p.click('.tab:has-text("출석")');
  check('서울 자정 지나면 2일째 출석', await p.isVisible('text=오늘 출석하기 (2일째)'));
  await p.click('text=오늘 출석하기 (2일째)');
  check('2일째 도장 2개', (await p.$$('.day .stamp')).length === 2);
  await p.click('[aria-label=닫기]');
  // 자정이 지나 임무가 새로 → 다시 채운 상태로 시험
  await ctx.close();
  const q = await open({ save: makeSave({ lastSeen: T, stage: 8, runBest: 8, bestStage: 8, coins: 100, grid: [4, 3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 4, quests: { day: '2026-12-03', summon: 20, merge: 12, kill: 150, claimed: [false, false, false], bonus: false } }) });
  await q.p.click('.tab:has-text("임무")');
  await shot(q.p, '08-quest');
  for (let i = 0; i < 3; i++) await q.p.click('.sheet .row:not(.bonus) .buy:not(.off)');
  check('임무 3개 받기', (await q.p.$$eval('.sheet .buy', (b) => b.map((x) => x.textContent))).filter((x) => x === '받음').length === 3);
  await q.p.click('.row.bonus .buy');
  check('보너스 별가루 1', (await q.p.getAttribute('.money.dust', 'aria-label')) === '별가루 1개');
  await q.ctx.close();
}
{
  // 귀환 + 새로고침
  const { p, ctx } = await open({ save: makeSave({ lastSeen: T, stage: 31, runBest: 31, bestStage: 31, coins: 9e6, dust: 0, grid: [9, 8, 8, 7, 6, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0], maxTier: 9, upg: { atk: 20, coin: 12, summon: 3 }, summonCount: 120 }) });
  check('귀환 빨간 점', await p.isVisible('.tab:has-text("귀환") .dot'));
  await p.click('.tab:has-text("귀환")');
  check('지금 귀환하면 별가루 +2', (await p.textContent('[data-testid=prestige-gain]')) === '별가루 +2개');
  await shot(p, '09-prestige');
  await p.click('text=귀환하기 (별가루 +2)');
  check('귀환 확인 창', await p.isVisible('[aria-label="귀환 확인"]'));
  await p.click('[aria-label="귀환 확인"] >> text=귀환하기');
  await p.clock.runFor(200);
  const t = await tiers(p);
  check('귀환 → 스테이지 1·별가루 2·요정 처음', (await stageOf(p)) === 1 && (await p.getAttribute('.money.dust', 'aria-label')) === '별가루 2개' && t.filter(Boolean).join() === '1,1');
  await p.click('.tab:has-text("도감")');
  check('도감은 남는다(9/12)', (await p.textContent('.sheet')).includes('만난 요정 9/12'));
  await shot(p, '10-codex');
  await p.click('[aria-label=닫기]');
  await p.reload();
  await p.waitForSelector('.app:not(.loading)');
  check('새로고침 후에도 귀환 상태', (await stageOf(p)) <= 2 && (await p.getAttribute('.money.dust', 'aria-label')) === '별가루 2개');
  // 휴대폰 뒤로
  await p.click('.tab:has-text("강화")');
  await p.goBack();
  await p.clock.runFor(300);
  check('뒤로: 창만 닫힘', !(await p.isVisible('.sheet')) && !(await p.isVisible('[role=dialog][aria-label="잠깐 멈춤"]')));
  await p.goBack();
  await p.clock.runFor(300);
  check('뒤로(첫 화면): 잠깐 멈춤', await p.isVisible('[role=dialog][aria-label="잠깐 멈춤"]'));
  const st = await stageOf(p);
  const k = await p.$$eval('.dots i.on', (x) => x.length);
  await p.clock.runFor(5000);
  check('멈춘 동안 전투 멈춤', (await stageOf(p)) === st && (await p.$$eval('.dots i.on', (x) => x.length)) === k);
  await shot(p, '11-pause');
  await p.click('text=계속하기');
  await p.clock.runFor(4000);
  check('계속하기 → 다시 진행', !(await p.isVisible('[role=dialog][aria-label="잠깐 멈춤"]')) && ((await stageOf(p)) > st || (await p.$$eval('.dots i.on', (x) => x.length)) !== k));
  // 화면 숨김 동안 멈춤 → 돌아오면 보상
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const st2 = await stageOf(p);
  await p.clock.runFor(6000);
  check('화면 숨김 동안 멈춤', (await stageOf(p)) === st2);
  // 페이지 시계 기준으로 2시간(Node의 실제 시각을 쓰면 실행 시각에 따라 '3시간' 등으로 어긋남)
  await p.clock.setSystemTime((await p.evaluate(() => Date.now())) + 2 * 3600_000);
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await p.clock.runFor(300);
  check('돌아오면 자리 비움 보상(2시간)', (await p.isVisible('[aria-label="자리 비움 보상"]')) && (await p.textContent('.modal')).includes('2시간'));
  await ctx.close();
}

// ───────── 2. 화면 측정 ─────────
function measure() {
  const W = window.innerWidth;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[aria-hidden="true"]');
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const out = { overflowX: document.scrollingElement.scrollWidth > W + 1, offscreen: [], small: [], overlap: [], lowContrast: [] };
  const rgba = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return [v[0], v[1], v[2], v[3] ?? 1];
  };
  const lum = ([r, g, b]) => {
    const f = (x) => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const mix = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
  const bgOf = (el) => {
    const layers = [];
    let base = null;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const c = rgba(cs.backgroundColor);
      if (c && c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) break;
      }
      // 그라데이션 하늘(전투·위 막대)은 가장 밝은 쪽 색으로 본다
      if (cs.backgroundImage !== 'none' && (e.classList.contains('battle') || e.classList.contains('hud'))) {
        base = e.classList.contains('is-boss') ? [90, 53, 112, 1] : rgba(getComputedStyle(document.documentElement).getPropertyValue('--sky3').trim().replace(/^#(..)(..)(..)$/, (_, a, b, c2) => `rgb(${parseInt(a, 16)},${parseInt(b, 16)},${parseInt(c2, 16)})`)) || [107, 79, 158, 1];
        break;
      }
    }
    if (!base) base = layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop() : rgba(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) base = mix(layers[i], base);
    return base;
  };
  const opacityOf = (el) => {
    let o = 1;
    for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
    return o;
  };
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el) || el.closest('svg') || el.closest('.floats')) continue;
    const r = el.getBoundingClientRect();
    if ((r.right > W + 1 || r.left < -1) && !el.closest('.hill') && !el.classList.contains('hill')) out.offscreen.push(name(el));
    const cs = getComputedStyle(el);
    const textish = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (textish && !el.closest('button:disabled') && opacityOf(el) > 0.9) {
      const fg0 = rgba(cs.color);
      if (fg0) {
        const bg = bgOf(el);
        const fg = mix(fg0, bg);
        const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
        const ratio = (l1 + 0.05) / (l2 + 0.05);
        if (ratio < 4.5) out.lowContrast.push(`${name(el)} ${ratio.toFixed(2)}`);
      }
    }
  }
  const taps = [...document.querySelectorAll('button, input, [role="button"]')].filter((el) => vis(el) && !el.disabled);
  const target = (el) => (el.type === 'checkbox' && el.closest('label') ? el.closest('label') : el);
  const rects = taps.map((el) => [el, target(el).getBoundingClientRect()]);
  for (const [el, r] of rects) if (r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  const top = document.querySelector('.dim');
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a) || target(a).contains(b) || target(b).contains(a)) continue;
      if (!!a.closest('.dim') !== !!b.closest('.dim')) continue;
      if (top && !a.closest('.dim')) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
  // 위 막대·메뉴가 화면 안에 다 보이는지
  const tabs = document.querySelector('.tabs')?.getBoundingClientRect();
  if (tabs && tabs.bottom > window.innerHeight + 1) out.offscreen.push('[아래 메뉴가 화면 밖]');
  return out;
}

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '430x932 어둡게', vp: { width: 430, height: 932 }, scheme: 'dark' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'light', big: true },
];
const mid = makeSave({ lastSeen: T, stage: 23, runBest: 27, bestStage: 27, coins: 123456789, dust: 3, grid: [9, 8, 8, 7, 6, 6, 5, 4, 3, 2, 1, 1, 0, 0, 0], maxTier: 9, upg: { atk: 14, coin: 9, summon: 2 }, summonCount: 88, quests: { day: '2026-12-03', summon: 20, merge: 4, kill: 99, claimed: [false, false, false], bonus: false } });
const SCREENS = [
  ['메인', null],
  ['강화', '강화'],
  ['임무', '임무'],
  ['출석', '출석'],
  ['귀환', '귀환'],
  ['도감', '도감'],
];
let problems = 0;
let measured = 0;
for (const cfg of CONFIGS) {
  const run = async (label, fn, saveOver = {}, query = '') => {
    const { p, ctx } = await open({ save: { ...mid, ...saveOver }, vp: cfg.vp, scheme: cfg.scheme, query });
    await fn(p);
    await p.clock.runFor(400);
    await wait(450); // CSS 등장 움직임(실제 시간)이 끝나길 기다림
    if (cfg.big)
      await p.evaluate(() => {
        // 안드로이드 글자 크기 120%(웹뷰 textZoom)처럼 글자만 키운다
        for (const el of document.querySelectorAll('.app *')) {
          if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * 1.2}px`;
        }
      });
    const m = await p.evaluate(measure);
    measured++;
    const bad = Object.entries(m).filter(([k, v]) => (k === 'overflowX' ? v : v.length));
    if (bad.length) {
      problems += bad.length;
      console.log(`  [${cfg.id}] ${label}:`, JSON.stringify(Object.fromEntries(bad)));
    }
    if (cfg.id === '390 어둡게' && label === '메인') await shot(p, '12-dark');
    if (cfg.id === '360x640' && label === '메인') await shot(p, '13-360');
    if (cfg.id === '390 밝게' && label === '메인') await shot(p, '01-main');
    await ctx.close();
  };
  for (const [label, tab] of SCREENS) await run(label, async (p) => tab && p.click(`.tab:has-text("${tab}")`));
  await run('자리 비움(광고)', async () => {}, { lastSeen: T - 5 * 3600_000 }, '?adMock=1');
  await run('잠깐 멈춤', async (p) => p.click('[aria-label="멈춤 메뉴"]'));
  await run('보스', async (p) => p.clock.runFor(500), { stage: 30, enemyHp: 1e12, bossLeft: 30 });
  await run('반복 중', async () => {}, { stage: 29, farming: true });
  await run('첫 안내', async () => {}, { introSeen: false });
}
check(`화면 측정 ${measured}화면`, problems === 0, `문제 ${problems}건`);
check('콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
stop();
const ng = results.filter((r) => !r.ok);
console.log(`\n흐름·측정 ${results.length - ng.length}/${results.length} 통과`);
process.exit(ng.length ? 1 : 0);
