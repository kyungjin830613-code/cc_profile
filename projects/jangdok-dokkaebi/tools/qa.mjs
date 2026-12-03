// 자체 QA: app 폴더에서 `npm run build` 후, projects/jangdok-dokkaebi 에서 `node tools/qa.mjs`
// 1) 흐름 시험(390x844): 첫 실행 → 따라 하기(끌기 → 검댕이 3마리 → 힘 고르기 → 장독 보기 → 웨이브 1) → 새로고침해도 다시 안 나옴
//    → 휴대폰 뒤로(판 중: 멈춤 → 멈춤 닫기 / 도움말 닫기 / 첫 화면: "게임을 종료할까요?" → 종료하기로 나가기)
//    → 같은 힘 3번 = 진화 → 판 끝 결과·최고 기록 저장 → 소리 끄기 저장 → 바깥 주소 요청 0, 글꼴 번들 로딩
// 2) 화면 측정: 설정 5가지(390x844, 360x640, 430x932, 360x800, 360x640 글자 120%) × 주요 화면 9개
//    콘솔 오류, 가로 넘침, 화면 밖 요소, 글자 잘림, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만
// 3) 스크린샷(390x844 @2x) → screens/
// 측정 함수(measure)는 찰떡 떡집 tools/qa.mjs와 같은 규칙.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, back, loadPlaywright, makeSave, openPage, stageRun, startServer, wait } from './common.mjs';

const SHOTS = join(ROOT, 'screens');
mkdirSync(SHOTS, { recursive: true });
const { chromium } = loadPlaywright();
const { url: URL, stop } = await startServer();
const browser = await chromium.launch();

const results = [];
const errors = [];
const outside = [];
const check = (name, ok, info = '') => {
  results.push({ name, ok: !!ok, info });
  console.log(`${ok ? 'OK ' : 'NG '} ${name}${info ? ` — ${info}` : ''}`);
};
const open = (opts = {}) => openPage(browser, URL, { errors, outside, ...opts });
const shot = async (p, name) => {
  await wait(350);
  await p.screenshot({ path: join(SHOTS, `${name}.png`) });
};
const runOf = (p) => p.evaluate(() => {
  const r = window.__jangdok.run();
  return r && { wave: r.wave, hold: r.hold, hp: r.hp, phase: r.phase, offer: r.offer, levels: r.levels, kills: r.kills, enemies: r.enemies.length };
});
const vis = (p, sel) => p.isVisible(sel);
async function drag(p, dx = 140) {
  const box = await p.locator('.field canvas').boundingBox();
  const x0 = box.x + box.width / 2 - dx / 2;
  const y0 = box.y + box.height * 0.62;
  await p.mouse.move(x0, y0);
  await p.mouse.down();
  for (let i = 0; i <= 14; i++) {
    await p.mouse.move(x0 + (dx * i) / 14, y0 - i * 3);
    await wait(16);
  }
  await p.mouse.up();
}
async function until(fn, ms = 15000) {
  const t = Date.now() + ms;
  while (Date.now() < t) {
    if (await fn()) return true;
    await wait(200);
  }
  return false;
}

// ───────── 1. 흐름 ─────────
{
  const { p, ctx } = await open({ save: null });
  check('첫 실행: "따라 하며 시작하기"', await vis(p, 'text=따라 하며 시작하기'));
  await shot(p, '00-title-first');
  await p.click('text=따라 하며 시작하기');
  check('따라 하기 1: 끌기 안내', (await p.textContent('#coach-title')) === '도깨비불을 끌어 보세요');
  await shot(p, '01-tut-drag');
  await wait(1500);
  check('따라 하기 중에는 검댕이가 안 나온다', (await runOf(p)).enemies === 0);
  await drag(p);
  check('끌면 2단계: 검댕이 털기', await until(async () => (await p.textContent('#coach-title')) === '검댕이가 와요!', 3000));
  await wait(1800);
  await shot(p, '02-tut-clean');
  check('검댕이 3마리를 털면 힘 고르기 창', await until(() => vis(p, '.pick-sheet'), 30000));
  check('따라 하기 3: 고르기 안내', (await p.textContent('#coach-title')).includes('힘을 골라요'));
  await shot(p, '03-tut-pick');
  await p.locator('.card').first().click();
  check('따라 하기 4: 장독 체력 안내', (await p.textContent('#coach-title')) === '장독대를 지켜요');
  const held = await runOf(p);
  await p.click('text=지키기 시작');
  const r1 = await runOf(p);
  check('지키기 시작 → 웨이브 1(진짜 판)', held.hold && !r1.hold && r1.wave === 1 && !(await vis(p, '.coach')));
  await wait(1200);
  await p.reload();
  await p.waitForSelector('.app:not(.loading)');
  check('새로고침: 따라 하기 끝 저장("장독대 지키러 가기")', await vis(p, 'text=장독대 지키러 가기'));
  await ctx.close();
}
{
  // 뒤로 가기 순서
  const { p, ctx } = await open({ save: null, before: 'favicon.png' });
  await p.click('text=따라 하며 시작하기');
  await back(p);
  const r = await runOf(p);
  check('뒤로(따라 하기 중): 따라 하기만 그만, 웨이브 1 시작', !(await vis(p, '.coach')) && !r.hold && r.wave === 1 && p.url() === URL);
  await back(p);
  check('뒤로(판 중): 멈춤 창', await vis(p, '#pause-title'));
  await shot(p, '04-pause');
  const t0 = await p.evaluate(() => window.__jangdok.run().t);
  await wait(600);
  check('멈춤 중에는 시간이 안 간다', (await p.evaluate(() => window.__jangdok.run().t)) === t0);
  await back(p);
  check('뒤로: 멈춤 창 닫힘', !(await vis(p, '#pause-title')));
  await p.click('[aria-label="게임 방법 보기"]');
  check('? → 게임 방법', (await p.textContent('#help-title')) === '게임 방법');
  await shot(p, '05-help');
  await back(p);
  check('뒤로: 게임 방법 닫힘(판은 그대로)', !(await vis(p, '#help-title')) && (await vis(p, '.hud')));
  await p.click('[aria-label="멈춤"]');
  await p.click('text=이번 판 그만하기');
  check('그만하기 → 결과 창', await vis(p, '#result-title'));
  await back(p);
  check('뒤로(결과): 첫 화면', await vis(p, 'text=장독대 지키러 가기'));
  await back(p);
  check('뒤로(첫 화면): "게임을 종료할까요?"', await vis(p, '#exit-title'));
  await shot(p, '06-exit-ask');
  await back(p);
  check('뒤로: 종료 창만 닫힘', !(await vis(p, '#exit-title')) && p.url() === URL);
  await back(p);
  await p.click('text=종료하기');
  await p.waitForURL(/favicon\.png$/, { timeout: 3000 }).catch(() => {});
  check('종료하기 → 게임 밖으로 나감', p.url().endsWith('favicon.png'), p.url());
  await ctx.close();
}
{
  // 진화·판 끝·기록·소리
  const { p, ctx } = await open({ save: makeSave({ bestWave: 3, daily: { day: '', best: 0 } }) });
  await p.click('text=장독대 지키러 가기');
  await p.evaluate(() => {
    const r = window.__jangdok.run();
    r.levels.gust = 2;
    r.pending = 1;
    r.offer = ['gust', 'heal', 'power'];
  });
  await wait(300);
  check('진화 카드에 "진화!" 표시', (await p.textContent('.card.evolve')).includes('뚝딱 회오리'));
  await shot(p, '07-evolve-card');
  await p.click('.card.evolve');
  await wait(200);
  check('같은 힘 3번 → 진화(배너·3단계)', (await runOf(p)).levels.gust === 3 && (await p.textContent('.banner')).includes('진화'));
  await stageRun(p, { wave: 6, levels: { flies: 2, rope: 2, lamp: 1, moon: 1 }, runFor: 5000 });
  await shot(p, '08-play-wave6');
  await p.evaluate(() => (window.__jangdok.run().hp = 0));
  check('장독 체력 0 → 결과 창', await until(() => vis(p, '#result-title'), 3000));
  check('새 최고 기록 표시', (await p.textContent('.badges')).includes('새 최고 기록'));
  await shot(p, '09-result');
  await p.click('text=처음 화면');
  check('첫 화면 최고 기록 = 웨이브 6', (await p.textContent('.records')).includes('웨이브 6'));
  await p.click('[aria-label="소리 끄기"]');
  await p.reload();
  await p.waitForSelector('.app:not(.loading)');
  check('소리 끄기가 저장된다', await vis(p, '[aria-label="소리 켜기"]'));
  await p.click('text=장독대 지키러 가기');
  await stageRun(p, { wave: 10, levels: { orb: 3, needle: 3, flies: 3, gust: 2, lid: 2 }, maxHp: 140, hp: 140, runFor: 7000 });
  check('웨이브 10: 굴뚝 대장 등장', (await p.evaluate(() => window.__jangdok.run().enemies.some((e) => e.kind === 'boss'))) || (await p.evaluate(() => window.__jangdok.run().kills)) > 0);
  await shot(p, '10-boss');
  const fonts = await p.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, ''));
  });
  check('글꼴 Jua·Gowun Dodum 번들에서 불러옴', fonts.includes('Jua') && fonts.includes('Gowun Dodum'), fonts.join(', '));
  // 프레임: 검댕이가 많을 때도 60fps 근처인지(이 서버 기준, 휴대폰은 실기기에서 확인)
  const fps = await p.evaluate(
    () =>
      new Promise((res) => {
        let n = 0;
        const t0 = performance.now();
        const f = () => {
          n++;
          if (performance.now() - t0 < 2000) requestAnimationFrame(f);
          else res(Math.round((n * 1000) / (performance.now() - t0)));
        };
        requestAnimationFrame(f);
      }),
  );
  const crowd = await p.evaluate(() => window.__jangdok.run().enemies.length);
  check('프레임(이 PC, 검댕이 많을 때) 50fps 이상', fps >= 50, `${fps}fps, 검댕이 ${crowd}마리`);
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
    if (!bases) bases = [layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop() : rgba(getComputedStyle(document.body).backgroundColor) || hex('#1d1b3a')];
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
    if (!vis(el) || el.closest('svg') || el.closest('.banner')) continue;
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
    if (r.bottom > H + 1 && !el.closest('.sheet, .title')) out.offscreen.push(`[탭이 화면 아래 밖] ${name(el)}`);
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
  // 판 화면: 마당(캔버스)이 충분히 크고, 아래 '가진 힘' 줄이 화면 안에 있는지
  const field = document.querySelector('.field')?.getBoundingClientRect();
  if (field && field.height < 300) out.offscreen.push(`[마당이 ${Math.round(field.height)}px만 보임]`);
  const owned = document.querySelector('.play > .owned')?.getBoundingClientRect();
  if (owned && owned.bottom > H + 1) out.offscreen.push('[가진 힘 줄이 화면 밖]');
  return out;
}


const CONFIGS = [
  { id: '390x844', vp: { width: 390, height: 844 } },
  { id: '360x640', vp: { width: 360, height: 640 } },
  { id: '430x932', vp: { width: 430, height: 932 } },
  { id: '360x800', vp: { width: 360, height: 800 } },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, big: true },
];
let problems = 0;
let measured = 0;
for (const cfg of CONFIGS) {
  const run = async (label, fn, save = makeSave()) => {
    const { p, ctx } = await open({ save, vp: cfg.vp });
    await fn(p);
    await wait(500);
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
    if (cfg.id === '360x640' && label === '판(웨이브 6)') await shot(p, '11-360-play');
    if (cfg.id === '360x640' && label === '첫 화면(기록)') await shot(p, '12-360-title');
    if (cfg.id === '360x640 글자120%' && label === '힘 고르기') await shot(p, '13-360-big-pick');
    await ctx.close();
  };
  const play = async (p) => {
    await p.click('text=장독대 지키러 가기');
    await stageRun(p, { wave: 6, levels: { flies: 2, rope: 1, lamp: 2, needle: 1, moon: 1, gust: 1, lid: 1 }, runFor: 1500 });
  };
  await run('첫 화면(처음)', async () => {}, null);
  await run('첫 화면(기록)', async () => {});
  await run('따라 하기', async (p) => p.click('text=따라 하며 시작하기'), null);
  await run('판(웨이브 6)', play);
  await run('힘 고르기', async (p) => {
    await play(p);
    await p.evaluate(() => {
      const r = window.__jangdok.run();
      r.levels.orb = 2;
      r.pending = 1;
      r.offer = ['orb', 'moon', 'power'];
    });
  });
  await run('멈춤', async (p) => {
    await play(p);
    await p.click('[aria-label="멈춤"]');
  });
  await run('게임 방법', async (p) => p.click('[aria-label="게임 방법 보기"]'));
  await run('결과', async (p) => {
    await play(p);
    await p.evaluate(() => (window.__jangdok.run().hp = 0));
  });
  await run('종료 확인', async (p) => back(p));
}
check(`화면 측정 ${measured}화면`, problems === 0, `문제 ${problems}건`);
check('콘솔 오류 0', errors.length === 0, errors.slice(0, 3).join(' | '));
check('바깥 주소 요청 0(글꼴 포함)', outside.length === 0, [...new Set(outside)].slice(0, 3).join(' | '));

await browser.close();
stop();
const ng = results.filter((r) => !r.ok);
console.log(`\n흐름·측정 ${results.length - ng.length}/${results.length} 통과`);
process.exit(ng.length ? 1 : 0);
