// 스스로 QA: app 폴더에서 `npm run build` 후, projects/snowball-card 에서 `app/node_modules/.bin/vite-node tools/qa.mjs`
// 흐름: 첫 실행 → 안내 3장 → 처음 화면(D-day) → 빈 선반 → 만들기(장면 → 쓰기: 빈 칸·금지어·개인정보 경고 → 추천 문구)
//   → 미리보기 흔들기(문지르기) → 눈보라 → 메시지 카드 → 링크 보내기(복사) → 이미지 공유(1080x1350)
//   → 휴대폰 뒤로(미리보기 → 쓰기, 쓴 글 유지 → 장면 → 처음)
//   → [친구 기기] 받은 링크 → 주소 정리 → 톡톡 눌러 열기 → 메시지 → 답장(호칭 자동 채움) → 뒤로 → 선반(받은 1) → 새로고침 복원
//   → 잘못된 링크(잘림·너무 김·금지어) 거절 → 12/24 23:59:50 → 자정 넘김 → 크리스마스 연출
// 화면 설정 7가지: 390x844 밝게·어둡게, 360x640, 430x932 어둡게, 360x640 + 글자 120%, 320x640 어둡게, 320x568 + 글자 120%. 끝으로 움직임 줄이기.
// 화면마다 잰다: 콘솔 오류, 가로 넘침, 화면 밖 요소, 글자 잘림, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만. 흔드는 동안 fps.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { encodeCard } from '../app/src/lib/codec.ts';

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
const URL = `http://localhost:${PORT}/`;
const KEY = 'snowball-card.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>흔들면 눈 오는 스노우볼 카드</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');

/** 화면 하나를 재는 함수(브라우저 안에서 실행) */
function measure() {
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
      const c = rgba(getComputedStyle(e).backgroundColor);
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let base = [255, 255, 255, 1];
    if (!layers.length || layers[layers.length - 1][3] < 1) base = rgba(getComputedStyle(document.body).backgroundColor) || base;
    for (let i = layers.length - 1; i >= 0; i--) base = mix(layers[i], base);
    return base;
  };
  const opacityOf = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el) || el.tagName === 'CANVAS') continue;
    const r = el.getBoundingClientRect();
    // 가로로 넘기는 칸(추천 문구 종류 탭) 안 요소는 손가락으로 밀어서 보므로 뺀다
    const scroller = el.closest('.tabs');
    const inScroller = scroller && scroller !== el && getComputedStyle(scroller).overflowX === 'auto';
    if ((r.right > W + 1 || r.left < -1) && !inScroller) out.offscreen.push(name(el));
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
    if (textish && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') && el.scrollWidth > el.clientWidth + 1) out.clipped.push(name(el));
  }
  const taps = [...document.querySelectorAll('button, a[href], input, textarea, select, [role="button"], [role="tab"], [role="radio"]')].filter((el) => vis(el) && !el.disabled);
  // 체크 상자는 감싼 label 전체가 누르는 곳이다
  const target = (el) => (el.type === 'checkbox' && el.closest('label') ? el.closest('label') : el);
  const rects = taps.map((el) => [el, target(el).getBoundingClientRect()]);
  for (const [el, r] of rects) {
    const sc = el.closest('.tabs');
    if (sc && (r.right > W || r.left < 0)) continue;
    if (r.width < 43.5 || r.height < 43.5) out.small.push(`${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const [a, ra] = rects[i];
      const [b, rb] = rects[j];
      if (a.contains(b) || b.contains(a) || target(a).contains(b) || target(b).contains(a)) continue;
      if (!!a.closest('.cta.fixed') !== !!b.closest('.cta.fixed')) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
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

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light', midnight: true },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '430x932', vp: { width: 430, height: 932 }, scheme: 'dark' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'light', big: true },
  { id: '320x640', vp: { width: 320, height: 640 }, scheme: 'dark' },
  { id: '320x568 글자120%', vp: { width: 320, height: 568 }, scheme: 'light', big: true },
];
const b = await chromium.launch();
const report = [];
let fail = 0;

/** 스노우볼을 손가락으로 세게 문지른다 */
async function rub(p) {
  const box = await p.locator('canvas.globe').boundingBox();
  const y = box.y + box.height * 0.4;
  await p.mouse.move(box.x + box.width * 0.25, y);
  await p.mouse.down();
  for (let i = 0; i < 4; i++) {
    await p.mouse.move(box.x + box.width * 0.75, y + 20, { steps: 3 });
    await p.mouse.move(box.x + box.width * 0.25, y - 10, { steps: 3 });
  }
  await p.mouse.up();
}
const fpsOf = (p) => p.locator('canvas.globe').getAttribute('data-fps').then((v) => Number(v || 0));
const fpsLog = [];

const unsafeCode = encodeCard({ scene: 1, to: '친구', msg: '씨발 진짜 고마워', from: '누군가' });
const goodFriendCode = encodeCard({ scene: 3, to: '우리 팀장님', msg: '한 해 동안 든든하게 이끌어 주셔서 감사합니다.\n내년에도 잘 부탁드려요 🎄', from: '지민' });

for (const cfg of CONFIGS) {
  const errors = [];
  const c = await b.newContext({ viewport: cfg.vp, deviceScaleFactor: 2, colorScheme: cfg.scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  if (cfg.big) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:120%}'; document.head.appendChild(s); }));
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date('2026-12-02T20:10:00+09:00') });
  const rows = [];
  const check = async (screen) => {
    await wait(400);
    const m = await p.evaluate(measure);
    if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${cfg.id.replace(/[^\w가-힣%]+/g, '_')}-${rows.length}.png`, fullPage: true });
    rows.push({ screen, ...m });
  };
  const ok = {};
  // 첫 실행 → 안내
  await p.goto(URL);
  await p.waitForSelector('.intro-body');
  await check('안내 1/3');
  await p.getByRole('button', { name: '다음' }).click();
  await p.getByRole('button', { name: '다음' }).click();
  await check('안내 3/3');
  await p.getByRole('button', { name: '시작하기' }).click();
  await p.waitForSelector('.home-head');
  ok.dday = (await p.locator('.dbadge').allTextContents()).join('|') === '크리스마스 D-23|새해 D-30';
  await wait(1200);
  ok.homeFps = (await fpsOf(p)) > 0;
  await check('처음 화면');
  // 빈 선반 → 휴대폰 뒤로
  await p.getByRole('button', { name: /내 스노우볼 선반/ }).click();
  await p.waitForSelector('.empty-art');
  ok.emptyShelf = (await p.locator('.empty-art h1').textContent()) === '아직 받은 스노우볼이 없어요';
  await check('선반(빈 상태)');
  await p.goBack();
  await p.waitForSelector('.home-head');
  // 사용 방법 다시 보기 → 휴대폰 뒤로 = 처음 화면(앱 밖으로 나가지 않음)
  await p.getByRole('button', { name: '사용 방법 다시 보기' }).click();
  await p.waitForSelector('.intro-body');
  await p.goBack();
  ok.introBack = await p.waitForSelector('.home-head', { timeout: 3000 }).then(() => true, () => false);
  // 만들기
  await p.getByRole('button', { name: '스노우볼 카드 만들기' }).click();
  await p.waitForSelector('.scenes');
  ok.scenes = (await p.locator('.scene').count()) === 8;
  await check('장면 고르기');
  await p.getByRole('radio', { name: /고양이/ }).click();
  await p.getByRole('button', { name: '다음: 메시지 쓰기' }).click();
  await p.waitForSelector('#to');
  await check('메시지 쓰기(빈 칸)');
  // 빈 칸으로 미리보기 → 오류
  await p.getByRole('button', { name: '미리보기' }).click();
  ok.emptyErr = (await p.locator('.err', { hasText: '받는 사람 호칭을 적어 주세요.' }).count()) === 1 && (await p.locator('.reveal').count()) === 0;
  // 길이 제한(호칭 10자)
  await p.fill('#to', '우리 팀의 든든한 팀장님 최고');
  ok.toLimit = (await p.inputValue('#to')).length === 10;
  await p.fill('#to', '우리 팀장님');
  // 금지어 → 경고, 막힘
  await p.fill('#msg', '씨 발 진짜 고마워');
  await p.getByRole('button', { name: '미리보기' }).click();
  ok.banned = (await p.locator('.err', { hasText: '욕설' }).count()) === 1 && (await p.locator('.reveal').count()) === 0;
  // 개인정보 → 안내(막지는 않음)
  await p.fill('#msg', '연락 줘 010-1234-5678');
  ok.pii = (await p.locator('.info', { hasText: '링크에 그대로 들어가서' }).count()) === 1;
  await check('메시지 쓰기(경고)');
  // 추천 문구 탭 → 문구
  await p.getByRole('tab', { name: '새해 인사' }).click();
  await p.locator('.phrase').nth(1).click();
  ok.phrase = (await p.inputValue('#msg')) === '새해에는 좋은 일만 소복소복 쌓이길 바라요.';
  await p.fill('#from', '수아');
  await check('메시지 쓰기(완성)');
  await p.getByRole('button', { name: '미리보기' }).click();
  await p.waitForSelector('.reveal');
  await check('미리보기(흔들기 전)');
  // 흔들기
  const rubbing = rub(p);
  ok.storm = await p.waitForFunction(() => document.querySelector('.hint')?.textContent === '눈이 가라앉는 중…', null, { polling: 30, timeout: 5000 }).then(() => true, () => false);
  await rubbing;
  await check('흔드는 순간');
  await wait(1100);
  fpsLog.push({ cfg: cfg.id, fps: await fpsOf(p) });
  await p.waitForSelector('.paper', { timeout: 6000 });
  ok.paper = (await p.locator('.paper-msg').textContent()) === '새해에는 좋은 일만 소복소복 쌓이길 바라요.' && (await p.locator('.paper-from').textContent()) === 'From. 수아';
  await wait(900);
  await check('메시지 카드');
  // 링크로 보내기(토스 밖: 복사)
  await p.getByRole('button', { name: '링크로 보내기' }).click();
  await p.waitForFunction(() => document.querySelector('.note')?.textContent?.includes('복사'));
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  const sentCode = new globalThis.URL(clip.split('\n').pop()).searchParams.get('s');
  ok.linkCopied = clip.startsWith('To. 우리 팀장님') && !!sentCode && sentCode.length < 40;
  // 이미지 공유
  await p.getByRole('button', { name: '이미지로 공유' }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  ok.shareImg = await p.locator('img.shot').evaluate((i) => i.naturalWidth === 1080 && i.naturalHeight === 1350);
  await check('공유 이미지');
  // 휴대폰 뒤로: 미리보기 → 쓰기(글 유지) → 장면 → 처음
  await p.goBack();
  await p.waitForSelector('#msg');
  await wait(300);
  ok.backWrite = (await p.inputValue('#to')) === '우리 팀장님' && (await p.inputValue('#msg')).startsWith('새해에는');
  await p.goBack();
  await p.waitForSelector('.scenes');
  await wait(300);
  ok.backPick = (await p.locator('.scene.sel strong').textContent()) === '고양이';
  await p.goBack();
  await p.waitForSelector('.home-head');
  ok.sentCount = (await p.locator('.shelf-text .sub').textContent()).includes('보낸 1개');
  ok.stayInApp = p.url().startsWith(URL);

  // ── 친구 기기에서 받은 링크 열기 ──
  await p.evaluate(() => localStorage.clear());
  await p.goto(`${URL}?s=${goodFriendCode}`);
  await p.waitForSelector('.reveal');
  ok.openTitle = (await p.locator('.reveal h1').textContent()) === '지민님이 스노우볼을 보냈어요';
  ok.cleanUrl = !(await p.evaluate(() => location.search));
  await check('받은 링크 첫 화면');
  // 톡톡 눌러 열기
  const box = await p.locator('canvas.globe').boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height * 0.4);
  await wait(150);
  ok.nudge = (await p.locator('.hint').textContent()) === '조금만 더 흔들어 보세요';
  await p.mouse.click(box.x + box.width / 2, box.y + box.height * 0.4);
  await p.waitForSelector('.paper', { timeout: 6000 });
  ok.openMsg = (await p.locator('.paper-msg').textContent()) === '한 해 동안 든든하게 이끌어 주셔서 감사합니다.\n내년에도 잘 부탁드려요 🎄';
  await wait(900);
  await check('받은 메시지');
  // 답장
  await p.getByRole('button', { name: '나도 답장 스노우볼 보내기' }).click();
  await p.waitForSelector('.scenes');
  ok.replyScene = (await p.locator('.scene.sel strong').textContent()) === '등대와 바다';
  await p.getByRole('button', { name: '다음: 메시지 쓰기' }).click();
  ok.replyTo = (await p.inputValue('#to')) === '지민';
  await check('답장 쓰기');
  await p.goBack();
  await p.waitForSelector('.scenes');
  await wait(300);
  await p.goBack();
  await p.waitForSelector('.paper');
  await p.getByRole('button', { name: '처음으로' }).click();
  await p.waitForSelector('.home-head');
  await p.getByRole('button', { name: /내 스노우볼 선반/ }).click();
  await p.waitForSelector('.shelf');
  ok.shelf = (await p.locator('.shelf-item').count()) === 1 && (await p.locator('.shelf-item strong').textContent()) === 'From. 지민';
  await check('선반(받은 1)');
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.home-head');
  ok.restore = (await p.locator('.shelf-text .sub').textContent()).includes('받은 1개');
  await p.getByRole('button', { name: /내 스노우볼 선반/ }).click();
  await p.locator('.shelf-item').first().click();
  await p.waitForSelector('.reveal');
  ok.viewAgain = (await p.locator('.reveal h1').textContent()) === '지민님이 스노우볼을 보냈어요';
  await p.goBack();
  await p.waitForSelector('.shelf');
  // 잘못된 링크
  const bads = [
    [goodFriendCode.slice(0, -3), '잘렸거나'],
    ['A'.repeat(700), '너무 길어서'],
    [unsafeCode, '불편할 수 있는 말'],
    ['%%%', '잘렸거나'],
  ];
  ok.badLinks = true;
  for (const [code, word] of bads) {
    await p.goto(`${URL}?s=${code}`);
    await p.waitForSelector('.bad-art');
    if (!(await p.locator('.bad-art .sub').textContent()).includes(word)) ok.badLinks = false;
  }
  await check('열 수 없는 링크');
  // 메신저가 끝에 마침표·괄호를 붙인 링크도 열린다, 깨진 퍼센트·이모지 꼬리표는 앱이 멈추지 않고 거절
  await p.goto(`${URL}?s=${goodFriendCode}).`);
  ok.tailLink = await p.waitForSelector('.reveal', { timeout: 4000 }).then(() => true, () => false);
  await p.goto(`${URL}?s=%E0%A4%A😀`);
  ok.oddLink = await p.waitForSelector('.bad-art', { timeout: 4000 }).then(() => true, () => false);
  // 자정 넘김: 12/24 23:59:50 → 12/25
  if (cfg.midnight) {
    await p.clock.setSystemTime(new Date('2026-12-24T23:59:50+09:00'));
    await p.goto(URL);
    await p.waitForSelector('.home-head');
    ok.eve = (await p.locator('.dbadge').first().textContent()) === '크리스마스 D-1';
    await p.clock.runFor(15_000);
    await wait(300);
    ok.midnight = (await p.locator('.dbadge').first().textContent()) === '오늘은 크리스마스' && (await p.locator('.home-head .sub').textContent()).includes('금빛');
    await check('12/25 처음 화면');
  }
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}

// ── 움직임 줄이기 ──
async function reducedCheck() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${URL}?s=${goodFriendCode}`);
  await p.waitForSelector('.reveal');
  await wait(1500);
  const noLoop = (await p.locator('canvas.globe').getAttribute('data-fps')) === null;
  await p.getByRole('button', { name: '흔들기' }).click();
  await wait(100);
  const instant = (await p.locator('.paper').count()) === 1;
  const anims = await p.evaluate(() => document.getAnimations().length);
  await c.close();
  return { ok: noLoop && instant && anims === 0, noLoop, instant, anims, errs };
}
const R = await reducedCheck();
await b.close();
server.kill();

const LABEL = { dday: 'D-day 배지(D-23·D-30)', homeFps: '처음 화면 실시간 눈', emptyShelf: '빈 선반', scenes: '장면 8개', emptyErr: '빈 칸 오류', toLimit: '호칭 10자 제한', banned: '금지어 경고·막힘', pii: '개인정보 안내', phrase: '추천 문구', storm: '흔들면 눈보라', paper: '메시지 카드', linkCopied: '링크 복사(짧은 코드)', shareImg: '공유 이미지 1080x1350', backWrite: '뒤로 → 쓰기(글 유지)', backPick: '뒤로 → 장면', sentCount: '보낸 1개', stayInApp: '앱 안에 머묾', openTitle: '받은 링크 제목', cleanUrl: '주소 꼬리표 정리', openMsg: '받은 메시지(줄바꿈·이모지)', replyScene: '답장 장면 그대로', replyTo: '답장 호칭 자동 채움', shelf: '선반 받은 1', restore: '새로고침 복원', viewAgain: '선반에서 다시 보기', badLinks: '잘못된 링크 4종 거절', tailLink: '끝에 기호 붙은 링크 열림', oddLink: '깨진 퍼센트·이모지 링크 거절', nudge: '한 번 누르면 “조금만 더”', introBack: '안내 다시 보기 → 뒤로 = 처음', eve: '12/24 D-1', midnight: '자정 넘김 → 크리스마스 연출' };
for (const r of report) {
  const bad = Object.entries(r.ok).filter(([, v]) => !v).map(([k]) => LABEL[k] || k);
  console.log(`\n== ${r.cfg} == 콘솔 오류 ${r.errors.length}개 · 흐름 ${Object.keys(r.ok).length - bad.length}/${Object.keys(r.ok).length} 통과${bad.length ? ' · 실패: ' + bad.join(', ') : ''}`);
  if (r.errors.length || bad.length) fail++;
  for (const e of r.errors) console.log('  오류:', e);
  for (const row of r.rows) {
    const issues = [row.overflowX && '가로넘침', row.offscreen.length && `화면밖 ${row.offscreen.slice(0, 3).join(', ')}`, row.clipped.length && `잘림 ${row.clipped.slice(0, 3).join(', ')}`, row.small.length && `44px미만 ${row.small.slice(0, 4).join(', ')}`, row.overlap.length && `겹침 ${row.overlap.slice(0, 3).join(', ')}`, row.lowContrast.length && `대비부족 ${[...new Set(row.lowContrast)].slice(0, 4).join(', ')}`].filter(Boolean);
    if (issues.length) fail++;
    console.log(`  ${issues.length ? '✗' : '✓'} ${row.screen}${issues.length ? ' — ' + issues.join(' / ') : ''}`);
  }
}
console.log('\n== 흔드는 동안 fps ==', fpsLog.map((f) => `${f.cfg} ${f.fps}`).join(' · '));
console.log(`== 움직임 줄이기 == 실시간 루프 ${R.noLoop ? '없음' : '돌고 있음'} · 흔들면 바로 메시지 ${R.instant ? 'OK' : '안 됨'} · 애니메이션 ${R.anims}개 · 오류 ${R.errs.length}개`);
if (!R.ok || R.errs.length) fail++;
console.log(fail ? `\n문제 ${fail}건` : '\n문제 0건');
process.exit(0);
