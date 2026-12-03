// 자체 QA: app 폴더에서 `npm run build` 후, projects/chaltteok-ricecake 에서 `node tools/qa.mjs`
// 1) 흐름 시험(390x844): 첫 실행 따라 하기 → 휴대폰 뒤로(따라 하기 그만 → "게임을 종료할까요?" → 뒤로/계속하기로 닫기 → 종료하기로 나가기)
//    → 도움말·자리 비움 창은 뒤로로 닫힘 → 떡 누르기·도우미 고용·새로고침 복원 → 출석 → 새 떡 열림 창
//    → 바깥 주소 요청 0(글꼴 포함), 글꼴(Jua·Gowun Dodum)이 번들에서 실제로 불러와졌는지
// 2) 화면 측정: 설정 5가지(390 밝게·어둡게, 360x640, 430x932, 360x640 글자 120%) × 주요 화면 12개
//    콘솔 오류, 가로 넘침, 화면 밖 요소, 글자 잘림, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만
// 3) 스크린샷(390x844 @2x) → screens/
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = join(ROOT, 'app');
const SHOTS = join(ROOT, 'screens');
const KEY = 'game.v1';
const T = Date.parse('2026-12-03T11:10:00Z'); // 서울 20:10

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
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = createServer();
    s.listen(0, () => {
      const { port } = s.address();
      s.close(() => res(port));
    });
  });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: APP, stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    /* 이미 꺼짐 */
  }
};
let ready = false;
for (let i = 0; i < 80 && !ready; i++) {
  try {
    ready = (await (await fetch(URL)).text()).includes('<title>찰떡 떡집 키우기</title>');
  } catch {
    /* 아직 */
  }
  if (!ready) await wait(250);
}
if (!ready) {
  stop();
  throw new Error('미리보기 서버가 뜨지 않았어요');
}
mkdirSync(SHOTS, { recursive: true });

const results = [];
const errors = [];
const outside = [];
const check = (name, ok, info = '') => {
  results.push({ name, ok: !!ok, info });
  console.log(`${ok ? 'OK ' : 'NG '} ${name}${info ? ` — ${info}` : ''}`);
};

/** 한참 키운 떡집(store-shots.mjs와 같은 모양) */
const makeSave = (over = {}) => ({
  version: 2,
  coins: 48_200,
  total: 215_000,
  tapLevel: 4,
  helpers: { apprentice: 18, master: 12, mill: 7, branch: 2 },
  decor: 4,
  lastTick: T,
  streak: 4,
  lastCheckIn: '2026-12-03',
  stats: { taps: 2400, orders: 38, customers: 41, fevers: 9, hires: 39, missions: 14 },
  missions: [],
  nextMission: 14,
  tutorial: 5,
  ...over,
});

const browser = await chromium.launch();
async function open({ save, vp = { width: 390, height: 844 }, scheme = 'light', query = '', before = null } = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await ctx.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(URL) && !u.startsWith('data:') && !u.startsWith('blob:') && u !== 'about:blank') outside.push(u);
  });
  await p.clock.install({ time: T });
  if (save !== undefined)
    await p.addInitScript(
      ([k, v]) => {
        try {
          if (!sessionStorage.getItem('seeded')) {
            if (v) localStorage.setItem(k, v);
            sessionStorage.setItem('seeded', '1');
          }
        } catch {
          /* 그림 파일 등 저장소가 없는 문서 */
        }
      },
      [KEY, save ? JSON.stringify(save) : ''],
    );
  if (before) await p.goto(URL + before);
  await p.goto(URL + query);
  await p.waitForSelector('.app:not(.loading)');
  await p.clock.runFor(300);
  return { p, ctx };
}
const shot = async (p, name) => {
  await wait(400); // 창이 올라오는 움직임(실제 시간)이 끝난 뒤 찍는다
  await p.screenshot({ path: join(SHOTS, `${name}.png`) });
};
const coinsOf = async (p) => Number((await p.textContent('.coins')).replace(/[^\d]/g, ''));
const exitAsk = (p) => p.isVisible('[role=dialog][aria-labelledby=exit-title]');
async function tapCake(p, times, gap = 300) {
  const box = await p.locator('.cake-btn').boundingBox();
  for (let i = 0; i < times; i++) {
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.up();
    await p.clock.runFor(gap);
  }
}
/** 휴대폰 뒤로 = 브라우저 뒤로(토스 밖에서는 history 한 칸으로 받는다) */
async function back(p) {
  await p.goBack({ waitUntil: 'commit' }).catch(() => {});
  await p.clock.runFor(200);
}

// ───────── 1. 흐름 ─────────
{
  const { p, ctx } = await open({ save: null, before: 'favicon.png' });
  check('첫 실행: 따라 하기 안내', await p.isVisible('.coach'));
  await shot(p, '00-tutorial');
  await back(p);
  check('뒤로: 따라 하기 그만(앱은 그대로)', !(await p.isVisible('.coach')) && p.url() === URL && !(await exitAsk(p)));
  await back(p);
  check('뒤로(가게 화면): "게임을 종료할까요?"', (await exitAsk(p)) && (await p.textContent('#exit-title')) === '게임을 종료할까요?');
  await shot(p, '01-exit-ask');
  await back(p);
  check('뒤로: 종료 창만 닫힘', !(await exitAsk(p)) && p.url() === URL);
  await back(p);
  await p.click('text=계속하기');
  check('계속하기 → 창 닫힘', !(await exitAsk(p)) && p.url() === URL);
  // 떡 누르기·도우미
  const c0 = await coinsOf(p);
  await tapCake(p, 12);
  check('떡을 누르면 떡이 는다', (await coinsOf(p)) > c0, `${c0} → ${await coinsOf(p)}`);
  await p.click('[data-tut=buy-apprentice]');
  check('도우미 고용', (await p.textContent('.shop-list li .own')).includes('×1'));
  await p.clock.runFor(5200); // 5초마다 저장
  const before = await coinsOf(p);
  await p.reload();
  await p.waitForSelector('.app:not(.loading)');
  await p.clock.runFor(200);
  check('새로고침해도 그대로', (await coinsOf(p)) >= before - 1 && (await p.textContent('.shop-list li .own')).includes('×1'));
  // 종료하기 → 이전 페이지로 나감
  await back(p);
  check('새로고침 뒤에도 뒤로 → 종료 묻기', await exitAsk(p));
  await p.click('text=종료하기');
  await p.waitForURL(/favicon\.png$/, { timeout: 3000 }).catch(() => {});
  check('종료하기 → 게임 밖으로 나감', p.url().endsWith('favicon.png'), p.url());
  await ctx.close();
}
// (이전 페이지가 없을 때 '종료하기'를 눌러도 앱이 남고 뒤로를 계속 받는지는 app/src/lib/backNav.test.ts에서 시험)
{
  // 도움말·자리 비움 창은 뒤로로 닫힌다
  const { p, ctx } = await open({ save: makeSave({ lastTick: T - 3 * 3600_000 }) });
  check('3시간 비움 → 보상 창', (await p.isVisible('#notice-title')) && (await p.textContent('#notice-title')).includes('어서 와요'));
  await shot(p, '02-offline');
  await back(p);
  check('뒤로: 보상 창 닫힘(종료 안 물음)', !(await p.isVisible('#notice-title')) && !(await exitAsk(p)));
  await p.click('[aria-label="게임 방법 보기"]');
  check('? → 도움말', (await p.textContent('#notice-title')) === '떡집 운영 방법');
  await shot(p, '03-help');
  await back(p);
  check('뒤로: 도움말 닫힘', !(await p.isVisible('#notice-title')) && !(await exitAsk(p)));
  await p.click('[aria-label="게임 방법 보기"]');
  await p.click('text=따라 하기 다시 보기');
  check('따라 하기 다시 보기', await p.isVisible('.coach'));
  await back(p);
  check('뒤로: 다시 보기 그만', !(await p.isVisible('.coach')) && !(await exitAsk(p)));
  // 글꼴: 번들 안 파일로 실제로 그려지는지
  const fonts = await p.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, ''));
  });
  check('글꼴 Jua·Gowun Dodum 번들에서 불러옴', fonts.includes('Jua') && fonts.includes('Gowun Dodum'), fonts.join(', '));
  await ctx.close();
}
{
  // 출석 + 새 떡 열림(출석 보상 250 → 79,950, 떡 10번 누르면 백설기 80,000)
  const { p, ctx } = await open({ save: makeSave({ lastCheckIn: '2026-12-02', total: 79_700, helpers: {} }) });
  await p.click('[aria-label="오늘 출석 보상 받기"]');
  check('출석 → 5일 연속 창', (await p.textContent('#notice-title')).includes('5일 연속'));
  await back(p);
  check('뒤로: 출석 창 닫힘', !(await p.isVisible('#notice-title')));
  // 창이 뜨면 바로 멈춘다(계속 누르면 바깥을 눌러 창이 닫힘)
  for (let i = 0; i < 20 && !(await p.isVisible('#notice-title')); i++) await tapCake(p, 1);
  const title = (await p.isVisible('#notice-title')) ? await p.textContent('#notice-title') : '(창 없음)';
  check('새 떡 열림 창', title.includes('백설기'), `${title} / ${await p.textContent('.goal')}`);
  await shot(p, '04-unlock');
  await ctx.close();
}

// ───────── 2. 화면 측정 ─────────
function measure() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[aria-hidden="true"], [aria-hidden]');
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const out = { overflowX: document.scrollingElement.scrollWidth > W + 1, offscreen: [], clipped: [], small: [], overlap: [], lowContrast: [] };
  const hex = (h) => {
    const m = h.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16), 1] : null;
  };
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
  // 그라데이션 배경(피버 막대·간판 등)은 그 안의 색 중 글자와 대비가 가장 나쁜 색으로 본다
  const gradStops = (img) => [...img.matchAll(/rgba?\([^)]+\)/g)].map((m) => rgba(m[0])).filter((c) => c && c[3] > 0);
  const ratio = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const bgsOf = (el) => {
    const layers = [];
    let bases = null;
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const c = rgba(cs.backgroundColor);
      if (c && c[3] > 0) {
        layers.push(c);
        if (c[3] >= 1) break;
      }
      if (cs.backgroundImage.includes('gradient') && e !== document.body) {
        const st = gradStops(cs.backgroundImage);
        if (st.length) {
          bases = st.map((s) => (s[3] >= 1 ? s : mix(s, [255, 255, 255, 1])));
          break;
        }
      }
    }
    if (!bases) bases = [layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop() : rgba(getComputedStyle(document.body).backgroundColor) || hex('#7cc576')];
    // 피버 막대: 글자 뒤로 차오르는 색 막대도 본다
    const fb = el.closest('.fever-bar');
    if (fb) {
      const fill = fb.querySelector('i');
      if (fill) bases = bases.concat(gradStops(getComputedStyle(fill).backgroundImage));
    }
    return bases.map((b) => {
      let base = b;
      for (let i = layers.length - 1; i >= 0; i--) base = mix(layers[i], base);
      return base;
    });
  };
  const opacityOf = (el) => {
    let o = 1;
    for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity);
    return o;
  };
  const clipAncestor = (el) => {
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') return [e, cs];
    }
    return null;
  };
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el) || el.closest('svg') || el.closest('.pop-num') || el.closest('.confetti')) continue;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.offscreen.push(name(el));
    const cs = getComputedStyle(el);
    const textish = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!textish) continue;
    // 글자 잘림: 자기 칸보다 글이 길거나(말줄임·숨김), 잘라 내는 부모 밖으로 나감
    if ((cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.clipped.push(`${name(el)} (가로)`);
    if (cs.overflowY !== 'visible' && cs.overflowY !== 'auto' && cs.overflowY !== 'scroll' && el.scrollHeight > el.clientHeight + 1) out.clipped.push(`${name(el)} (세로)`);
    const anc = clipAncestor(el);
    if (anc) {
      const [a, acs] = anc;
      const ar = a.getBoundingClientRect();
      const scrollsY = acs.overflowY === 'auto' || acs.overflowY === 'scroll';
      if (r.left < ar.left - 1 || r.right > ar.right + 1 || (!scrollsY && (r.top < ar.top - 1 || r.bottom > ar.bottom + 1))) out.clipped.push(`${name(el)} (부모 밖)`);
    }
    if (!el.closest('button:disabled:not(.mission)') && opacityOf(el) > 0.9) {
      const fg0 = rgba(cs.color);
      if (fg0) {
        // 글자 테두리 그림자(떠오르는 숫자·바닥 글)는 테두리 색을 배경으로 본다
        const worst = Math.min(...bgsOf(el).map((bg) => ratio(mix(fg0, bg), bg)));
        const shadow = cs.textShadow !== 'none' && rgba(cs.textShadow);
        const best = shadow && shadow[3] >= 0.5 ? Math.max(worst, ratio(mix(fg0, shadow), shadow)) : worst;
        if (best < 4.5) out.lowContrast.push(`${name(el)} ${best.toFixed(2)}`);
      }
    }
  }
  const topLayer = document.querySelector('.modal');
  const taps = [...document.querySelectorAll('button, input, [role="button"]')].filter((el) => vis(el) && !el.disabled && (!topLayer || topLayer.contains(el)));
  const rects = taps.map((el) => [el, el.getBoundingClientRect()]);
  for (const [el, r] of rects) {
    if (r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (r.bottom > H + 1 && !el.closest('.panel, .sheet')) out.offscreen.push(`[탭이 화면 아래 밖] ${name(el)}`);
  }
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a)) continue;
      // 따라 하기 카드는 맨 위 층(아래 탭은 어둡게 덮여 눌리지 않음)
      if (!!a.closest('.coach') !== !!b.closest('.coach')) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
  // 가게 화면의 고정 영역(위 막대·무대·미션·탭)이 화면 안에 다 들어오는지, 목록이 남는지
  const tabs = document.querySelector('.tabs')?.getBoundingClientRect();
  if (tabs && tabs.bottom > H + 1) out.offscreen.push('[아래 탭이 화면 밖]');
  const panel = document.querySelector('.panel')?.getBoundingClientRect();
  if (panel && panel.height < 80) out.offscreen.push(`[목록이 ${Math.round(panel.height)}px만 보임]`);
  return out;
}

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '430x932', vp: { width: 430, height: 932 }, scheme: 'light' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'light', big: true },
];
const rich = { coins: 123_456_789, total: 987_654_321, tapLevel: 22, decor: 7, helpers: { apprentice: 60, master: 55, mill: 40, branch: 30, factory: 22, delivery: 14 } };
let problems = 0;
let measured = 0;
for (const cfg of CONFIGS) {
  const run = async (label, fn, saveOver = {}) => {
    const { p, ctx } = await open({ save: makeSave(saveOver), vp: cfg.vp, scheme: cfg.scheme });
    await fn(p);
    await p.clock.runFor(2000); // 알림 문구(1.8초)가 지나간 뒤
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
    if (cfg.id === '390 밝게' && label === '가게(도우미)') await shot(p, '10-main');
    if (cfg.id === '360x640' && label === '가게(도우미)') await shot(p, '11-360');
    if (cfg.id === '360x640 글자120%' && label === '종료 확인') await shot(p, '12-360-big-exit');
    await ctx.close();
  };
  await run('가게(도우미)', async () => {});
  await run('가게 꾸미기', async (p) => p.getByRole('tab', { name: '가게 꾸미기' }).click());
  await run('떡 도감', async (p) => p.getByRole('tab', { name: '떡 도감' }).click(), rich);
  await run('부자 떡집', async () => {}, rich);
  await run('손님 주문', async (p) => {
    await p.clock.runFor(3500);
    await p.waitForSelector('.bubble');
  });
  await run('피버', async (p) => tapCake(p, 26, 70));
  await run('자리 비움', async () => {}, { lastTick: T - 9 * 3600_000 });
  await run('미션 받기', async () => {}, { missions: [{ kind: 'taps', target: 10, base: 0, reward: 25 }, { kind: 'orders', target: 3, base: 0, reward: 150 }, { kind: 'hires', target: 5, base: 0, reward: 30 }], nextMission: 3 });
  await run('도움말', async (p) => p.click('[aria-label="게임 방법 보기"]'));
  await run('종료 확인', async (p) => back(p));
  await run('따라 하기', async () => {}, { tutorial: 0, total: 0, coins: 0, helpers: {}, decor: 0, tapLevel: 1 });
  await run('첫 손님(따라 하기 끝)', async (p) => p.clock.runFor(4000), { tutorial: 4 });
}
check(`화면 측정 ${measured}화면`, problems === 0, `문제 ${problems}건`);
check('콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | '));
check('바깥 주소 요청 0(글꼴·광고 포함)', outside.length === 0, [...new Set(outside)].slice(0, 3).join(' | '));

await browser.close();
stop();
const ng = results.filter((r) => !r.ok);
console.log(`\n흐름·측정 ${results.length - ng.length}/${results.length} 통과`);
process.exit(ng.length ? 1 : 0);
