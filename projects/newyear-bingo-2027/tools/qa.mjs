// 스스로 QA: app 폴더에서 `npm run build` 후, projects/newyear-bingo-2027 에서 `node tools/qa.mjs`
// 흐름(390 밝게): 첫 실행 → 안내 3장 → 처음 화면(D-29, '미리 만들기') → 크기(3×3 + 자유 칸) → 칸 쓰기(긴 목표·중복 막기·추천 고르기)
//   → 추천으로 채우기(겹침 없음) → 되돌리기 → 다시 채우기 → 자리 바꾸기(누르기·끌기) → 저장 → 도장 → 대각선 빙고 축하
//   → 도장 취소 창(휴대폰 뒤로 = 창 닫기) → 공유 카드(진행판·계획판 1080x1350) → 크기 5×5(목표 유지) → 3×3로 줄이기(보관함)
//   → 새로고침 복원 → 휴대폰 뒤로(칸 → 고치기 → 처음, 앱 안에 머묾) → 12/31 23:59:50 → 자정 넘김 → '2027년 첫날'
// 화면 설정 5가지(390 밝게·어둡게, 360x640, 430x932 어둡게, 360x640 + 글자 120%)마다 모든 화면을 잰다:
//   콘솔 오류, 가로 넘침, 화면 밖 요소, 글자 잘림, 칸 글자 넘침, 탭 44px 미만, 탭 겹침, 글자 대비 4.5:1 미만.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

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
const KEY = 'saehae-bingo-2027.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>2027 새해 목표 빙고</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');

/** 화면 하나를 재는 함수(브라우저 안에서 실행) */
function measure() {
  window.scrollTo(0, 0);
  const W = window.innerWidth;
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[aria-hidden="true"]');
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.className || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const out = { overflowX: document.scrollingElement.scrollWidth > W + 1, offscreen: [], clipped: [], cellOverflow: [], small: [], overlap: [], lowContrast: [] };
  const rgba = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; };
  const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      // TDS 버튼은 배경을 첫째 자식 층에 칠한다
      let c = rgba(e.classList.contains('tds-mobile-button') && e.firstElementChild ? getComputedStyle(e.firstElementChild).backgroundColor : cs.backgroundColor);
      // 버튼 배경이 TDS 변수로 칠해진 경우
      if ((!c || c[3] === 0) && cs.backgroundImage === 'none') c = null;
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; }
    }
    let base = [255, 255, 255, 1];
    if (!layers.length || layers[layers.length - 1][3] < 1) base = rgba(getComputedStyle(document.body).backgroundColor) || base;
    for (let i = layers.length - 1; i >= 0; i--) base = mix(layers[i], base);
    return base;
  };
  const opacityOf = (el) => { let o = 1; for (let e = el; e; e = e.parentElement) o *= Number(getComputedStyle(e).opacity); return o; };
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el) || el.tagName === 'CANVAS' || el.closest('svg')) continue;
    const r = el.getBoundingClientRect();
    const scroller = el.closest('.tabs');
    const inScroller = scroller && scroller !== el && getComputedStyle(scroller).overflowX === 'auto';
    if ((r.right > W + 1 || r.left < -1) && !inScroller && !el.closest('.confetti')) out.offscreen.push(name(el));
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
    if (textish && !el.closest('.cell') && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis' || cs.whiteSpace === 'nowrap') && el.scrollWidth > el.clientWidth + 1) out.clipped.push(name(el));
  }
  // 칸 글자가 칸 안쪽(여백 제외)에 다 들어가는지
  for (const cell of document.querySelectorAll('.cell')) {
    const t = cell.querySelector('.cell-text');
    if (!t) continue;
    const cr = cell.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(cell).paddingLeft);
    for (const ln of t.querySelectorAll('.ln')) {
      const lr = ln.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(ln);
      const tr = range.getBoundingClientRect();
      if (tr.width > cr.width - pad * 2 + 1.5 || lr.top < cr.top + pad - 2 || lr.bottom > cr.bottom - pad + 2) { out.cellOverflow.push(name(cell)); break; }
    }
    if (t.textContent.endsWith('…')) out.cellOverflow.push(`…줄임 ${name(cell)}`);
  }
  const taps = [...document.querySelectorAll('button, a[href], input, textarea, select, [role="button"], [role="tab"], [role="radio"]')].filter((el) => vis(el) && !el.disabled);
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
      if (!!a.closest('.dim') !== !!b.closest('.dim')) continue;
      if (!!a.closest('.toast') !== !!b.closest('.toast')) continue;
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 2 && oy > 2) out.overlap.push(`${name(a)} / ${name(b)}`);
    }
  const cta = document.querySelector('.cta.fixed');
  const foot = [...document.querySelectorAll('.foot')].pop();
  if (cta && foot && !document.querySelector('.dim')) {
    window.scrollTo(0, document.scrollingElement.scrollHeight);
    const fr = foot.getBoundingClientRect();
    const cr = cta.getBoundingClientRect();
    if (fr.bottom > cr.top + 8) out.overlap.push('[고정 버튼이 하단 고지를 가림]');
    window.scrollTo(0, 0);
  }
  return out;
}

const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light', full: true },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640', vp: { width: 360, height: 640 }, scheme: 'light' },
  { id: '430x932 어둡게', vp: { width: 430, height: 932 }, scheme: 'dark' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'light', big: true },
];

// 긴 목표만 모은 5x5 판(칸 글자 줄이기 확인용)
const LONG = ['매달 책 두 권 읽고 기록 남기기', '하루 물 여섯 잔 마시기', '부모님과 단둘이 식사', '안 쓰는 물건 30개 비우기', 'Learn Python basics', '스트레칭 100일', '자전거로 한강 달리기', '영어 원서 한 권 읽기', '가족 단톡에 사진 올리기', '외국어 인사 100마디', '비상금 통장 만들기', '한 해 돌아보기 글쓰기', '매주 금요일엔 일찍 퇴근하고 산책', '사진 정리해서 앨범 만들기', '배달 음식 반으로 줄이기', '마라톤 10km 나가 보기', '좋아하는 노래 목록 만들기', '연락 끊긴 친구에게 안부', '컴퓨터 파일 정리하기', '🏃‍♀️ 아침 달리기 50번', '친구에게 책 선물하기', '계절마다 옷 바꿔 정리', '타자 속도 올리기', '가나다라마바사아자차카타파하가나다라마', '혼자 여행 떠나기'];
const longBoard = (done) => ({ v: 1, onboarded: true, started: true, spare: ['보관한 목표 하나'], celebrated: [], board: { size: 5, free: false, cells: LONG.map((text, i) => ({ text, done: done.includes(i), ...(done.includes(i) ? { doneAt: '2027-02-01' } : {}) })) } });

const b = await chromium.launch();
const report = [];
let fail = 0;

for (const cfg of CONFIGS) {
  const errors = [];
  const c = await b.newContext({ viewport: cfg.vp, deviceScaleFactor: 2, colorScheme: cfg.scheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL });
  if (cfg.big) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:120%}'; document.head.appendChild(s); }));
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install({ time: new Date('2026-12-03T20:10:00+09:00') });
  const rows = [];
  const check = async (screen) => {
    await wait(350);
    const m = await p.evaluate(measure);
    if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${cfg.id.replace(/[^\w가-힣%]+/g, '_')}-${rows.length}.png`, fullPage: true });
    rows.push({ screen, ...m });
  };
  const ok = {};
  const cellText = (i) => p.locator(`.cell[data-idx="${i}"]`).getAttribute('aria-label');
  const texts = () => p.locator('.board .cell').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').replace(/^\d+번째 칸, /, '').replace(/, 달성$/, '')));
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);

  // 첫 실행 → 안내
  await p.goto(URL);
  await p.waitForSelector('.intro-card');
  await check('안내 1/3');
  await p.getByRole('button', { name: '다음' }).click();
  await p.getByRole('button', { name: '다음' }).click();
  await check('안내 3/3');
  await p.getByRole('button', { name: '시작하기' }).click();
  await p.waitForSelector('.hero');
  ok.homeCopy = (await p.locator('.hero h1').textContent()) === '2027 빙고판 미리 만들기' && (await p.locator('.hero .kicker').textContent()) === '2027년까지 D-29';
  await check('처음 화면(만들기 전)');

  // 크기 고르기
  await p.getByRole('button', { name: '빙고판 만들기' }).click();
  await p.waitForSelector('.sizes');
  await p.getByRole('radio', { name: /3×3/ }).click();
  await p.locator('.switch-row').click();
  await check('크기 고르기');
  await p.getByRole('button', { name: '3×3로 시작하기' }).click();
  await p.waitForSelector('.board');
  ok.created = (await p.locator('.board .cell').count()) === 9 && (await p.locator('.cell.free').count()) === 1 && (await p.locator('.cell[data-idx="4"]').isDisabled());
  await check('빙고판 채우기(빈 판)');

  // 칸 쓰기: 긴 목표
  await p.locator('.cell[data-idx="0"]').click();
  await p.waitForSelector('#goal-in');
  await p.fill('#goal-in', '매달 책 두 권 읽고 기록 남기기 그리고 더 길게 써 보기');
  ok.limit20 = [...(await p.inputValue('#goal-in'))].length === 20;
  await p.fill('#goal-in', '매달 책 두 권 읽고 기록 남기기');
  await check('칸 쓰기');
  await p.getByRole('button', { name: '이 목표로 저장' }).click();
  await p.waitForSelector('.board');
  ok.saved = (await cellText(0)).includes('매달 책 두 권 읽고 기록 남기기');
  // 중복 막기 → 추천 골라 넣기
  await p.locator('.cell[data-idx="1"]').click();
  await p.fill('#goal-in', '매달책 두 권 읽고 기록 남기기');
  ok.dup = (await p.locator('.help.error').count()) === 1 && (await p.getByRole('button', { name: '이 목표로 저장' }).isDisabled());
  await check('칸 쓰기(중복)');
  await p.getByRole('tab', { name: '돈', exact: true }).click();
  await p.getByRole('button', { name: '비상금 통장 만들기' }).click();
  ok.suggest = (await p.inputValue('#goal-in')) === '비상금 통장 만들기';
  await p.getByRole('button', { name: '이 목표로 저장' }).click();
  await p.waitForSelector('.board');
  // 추천으로 채우기
  await p.getByRole('button', { name: /빈칸 6개 채우기/ }).click();
  await wait(200);
  let t = await texts();
  const goals = t.filter((x) => x !== '가운데 자유 칸(늘 달성)');
  ok.fill = goals.length === 8 && new Set(goals).size === 8 && !goals.includes('비어 있음') && goals[0] === '매달 책 두 권 읽고 기록 남기기';
  await check('추천으로 채움 + 되돌리기 알림');
  await p.getByRole('button', { name: '되돌리기' }).click();
  await wait(200);
  ok.undoFill = (await texts()).filter((x) => x === '비어 있음').length === 6;
  await p.getByRole('button', { name: /빈칸 6개 채우기/ }).click();
  await wait(200);
  // 자리 바꾸기: 누르기
  t = await texts();
  await p.getByRole('tab', { name: '자리 바꾸기' }).click();
  await p.locator('.cell[data-idx="0"]').click();
  await p.locator('.cell[data-idx="8"]').click();
  await wait(150);
  let t2 = await texts();
  ok.swapTap = t2[0] === t[8] && t2[8] === t[0];
  // 끌어서 놓기
  const b1 = await p.locator('.cell[data-idx="1"]').boundingBox();
  const b7 = await p.locator('.cell[data-idx="7"]').boundingBox();
  await p.mouse.move(b1.x + b1.width / 2, b1.y + b1.height / 2);
  await p.mouse.down();
  await p.mouse.move(b1.x + b1.width / 2 + 10, b1.y + b1.height / 2 + 20, { steps: 3 });
  await p.mouse.move(b7.x + b7.width / 2, b7.y + b7.height / 2, { steps: 8 });
  await check('자리 바꾸기(끄는 중)');
  await p.mouse.up();
  await wait(150);
  const t3 = await texts();
  ok.swapDrag = t3[1] === t2[7] && t3[7] === t2[1];
  ok.freeFixed = t3[4] === '가운데 자유 칸(늘 달성)';
  await p.getByRole('tab', { name: '글 쓰기' }).click();
  await p.getByRole('button', { name: '다 채웠어요' }).click();
  await p.waitForSelector('.stats');
  await check('빙고판(도장 전)');

  // 도장 → 대각선(0, 4 자유, 8) 빙고
  await p.locator('.cell[data-idx="0"]').click();
  ok.stamp = (await p.locator('.cell[data-idx="0"]').getAttribute('aria-pressed')) === 'true' && (await p.locator('.cell[data-idx="0"] .stamp').count()) === 1;
  ok.noEarly = (await p.locator('.celebrate').count()) === 0;
  await p.locator('.cell[data-idx="8"]').click();
  await p.waitForSelector('.celebrate', { timeout: 3000 }).catch(() => null);
  ok.bingo = (await p.locator('.cel-big').textContent().catch(() => '')) === '빙고!' && (await p.locator('.lines line').count()) === 1;
  await wait(500);
  await check('빙고 축하');
  await p.getByRole('button', { name: '계속하기' }).click();
  ok.stats = (await p.locator('.stats b').nth(1).textContent()) === '1줄';
  await check('빙고판(빙고 1줄)');
  // 도장 취소 창: 취소 / 휴대폰 뒤로 = 창 닫기
  await p.locator('.cell[data-idx="0"]').click();
  await p.waitForSelector('.dialog');
  await check('도장 지우기 창');
  await p.getByRole('button', { name: '취소' }).click();
  ok.undoCancel = (await p.locator('.cell[data-idx="0"]').getAttribute('aria-pressed')) === 'true';
  await p.locator('.cell[data-idx="0"]').click();
  await p.waitForSelector('.dialog');
  await p.goBack();
  await wait(300);
  ok.backClosesModal = (await p.locator('.dialog').count()) === 0 && (await p.locator('.stats').count()) === 1 && p.url().startsWith(URL);
  // 도장 지우고 다시 찍으면 또 축하
  await p.locator('.cell[data-idx="0"]').click();
  await p.getByRole('button', { name: '도장 지우기' }).click();
  await wait(100);
  ok.unmark = (await p.locator('.stats b').nth(1).textContent()) === '0줄';
  await p.locator('.cell[data-idx="0"]').click();
  ok.recelebrate = await p.waitForSelector('.celebrate', { timeout: 3000 }).then(() => true, () => false);
  await p.getByRole('button', { name: '계속하기' }).click();

  // 공유 카드
  await p.getByRole('button', { name: '빙고 카드로 공유하기' }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  ok.shareProgress = await p.locator('img.shot').evaluate((i) => i.naturalWidth === 1080 && i.naturalHeight === 1350);
  const srcA = await p.locator('img.shot').getAttribute('src');
  await check('공유(진행판)');
  await p.getByRole('tab', { name: /계획판/ }).click();
  await p.waitForSelector('img.shot', { timeout: 15000 });
  const srcB = await p.locator('img.shot').getAttribute('src');
  ok.sharePlan = srcA !== srcB;
  await p.getByRole('button', { name: '이미지로 공유하기' }).click();
  await p.waitForFunction(() => document.querySelector('.status')?.textContent?.length > 0, null, { timeout: 5000 }).catch(() => null);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok.shareText = clip.startsWith('2027 나의 빙고') && !clip.includes('매달 책');
  await check('공유(계획판)');
  await p.goBack();
  await p.waitForSelector('.stats');

  // 크기 키우기 3 → 5(목표·도장 유지)
  await p.getByRole('button', { name: '빙고판 고치기' }).click();
  await p.getByRole('button', { name: /크기 바꾸기/ }).click();
  await p.getByRole('radio', { name: /5×5/ }).click();
  await p.getByRole('button', { name: '5×5로 바꾸기' }).click();
  await p.waitForSelector('.board');
  await wait(150);
  const big = await texts();
  ok.grow = big.length === 25 && big.filter((x) => x !== '비어 있음' && !x.startsWith('가운데')).length === 8 && big[12].startsWith('가운데') && big[0] === t3[0];
  await p.getByRole('button', { name: /빈칸 16개 채우기/ }).click();
  await wait(150);
  await check('빙고판 채우기(5×5 가득)');
  // 줄이기 5 → 3: 넘치는 목표는 보관함
  await p.getByRole('button', { name: /크기 바꾸기/ }).click();
  await p.getByRole('radio', { name: /3×3/ }).click();
  await p.getByRole('button', { name: '3×3로 바꾸기' }).click();
  await p.waitForSelector('.dialog');
  ok.shrinkWarn = (await p.locator('.dialog p').textContent()).includes('목표 16개');
  await check('줄이기 확인 창');
  await p.getByRole('button', { name: '바꾸기', exact: true }).click();
  await p.waitForSelector('.edit-top');
  await wait(200);
  ok.shrink = (await p.locator('.board .cell').count()) === 9 && (await stored()).spare.length === 16;
  await p.locator('.cell[data-idx="2"]').click();
  await p.waitForSelector('#goal-in');
  ok.spareTab = (await p.getByRole('tab', { name: /보관함 16/ }).getAttribute('aria-selected')) === 'true';
  await check('칸 쓰기(보관함)');
  // 휴대폰 뒤로: 칸 → 고치기 → 처음, 앱 안에 머묾
  await p.goBack();
  await p.waitForSelector('.edit-top');
  await p.goBack();
  await p.waitForSelector('.stats');
  ok.backNav = p.url().startsWith(URL) && (await p.locator('.edit-top').count()) === 0;

  // 새로고침 복원
  const before = await texts();
  await p.reload();
  await p.waitForSelector('.stats');
  ok.restore = JSON.stringify(await texts()) === JSON.stringify(before);

  // 긴 목표 5x5(칸 글자 줄이기) + 다크/작은 화면 확인
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(longBoard([0, 6, 18, 24, 1, 2, 3]))]);
  await p.reload();
  await p.waitForSelector('.stats');
  await check('긴 목표 5×5');
  await p.getByRole('button', { name: '빙고판 고치기' }).click();
  await check('긴 목표 5×5 고치기');
  await p.goBack();
  await p.waitForSelector('.stats');
  // 4×4 긴 목표
  const four = longBoard([0, 5, 10, 15]);
  four.board = { size: 4, free: false, cells: four.board.cells.slice(0, 16) };
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(four)]);
  await p.reload();
  await p.waitForSelector('.stats');
  ok.four = (await p.locator('.board .cell').count()) === 16 && (await p.locator('.stats b').nth(1).textContent()) === '1줄';
  await check('긴 목표 4×4(대각선 빙고)');
  // 올빙고
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(longBoard(Array.from({ length: 24 }, (_, i) => i)))]);
  await p.reload();
  await p.waitForSelector('.stats');
  await p.locator('.cell[data-idx="24"]').click();
  ok.allBingo = (await p.locator('.cel-big').textContent({ timeout: 3000 }).catch(() => '')) === '올빙고!';
  await check('올빙고 축하');
  await p.getByRole('button', { name: '계속하기' }).click();

  // 자정 넘김: 12/31 23:59:50 → 2027-01-01
  if (cfg.full) {
    await p.clock.setSystemTime(new Date('2026-12-31T23:59:50+09:00'));
    await p.reload();
    await p.waitForSelector('.stats');
    ok.eve = (await p.locator('.head .kicker').textContent()) === '내일이면 2027년이에요';
    await p.clock.runFor(15_000);
    await wait(300);
    ok.midnight = (await p.locator('.head .kicker').textContent()) === '2027년 첫날이에요';
  }
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}

// 움직임 줄이기: 축하 색종이 없음
async function reducedCheck() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.addInitScript(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(longBoard([0, 1, 2, 3]))]);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForSelector('.stats');
  await p.locator('.cell[data-idx="4"]').click();
  await p.waitForSelector('.celebrate');
  const confetti = await p.locator('.confetti').count();
  await c.close();
  return { ok: confetti === 0 && !errs.length, confetti, errs };
}
const R = await reducedCheck();
await b.close();
server.kill();

const LABEL = { homeCopy: "처음 화면 '미리 만들기'·D-29", created: '3×3 + 자유 칸 생성', limit20: '20자 제한', saved: '긴 목표 저장', dup: '중복 목표 막기', suggest: '추천 골라 넣기', fill: '추천으로 채우기(겹침 없음)', undoFill: '채우기 되돌리기', swapTap: '두 칸 눌러 자리 바꾸기', swapDrag: '끌어서 자리 바꾸기', freeFixed: '자유 칸 고정', stamp: '도장 찍기', noEarly: '빙고 전 축하 없음', bingo: '대각선 빙고 축하·줄', stats: '빙고 1줄 표시', undoCancel: '도장 지우기 취소', backClosesModal: '휴대폰 뒤로 = 창 닫기', unmark: '도장 지우면 빙고 0줄', recelebrate: '다시 완성하면 다시 축하', shareProgress: '진행판 1080x1350', sharePlan: '계획판 다른 그림', shareText: '공유 글(목표 글 없음)', grow: '3→5 목표·자리 유지', shrinkWarn: '줄이기 경고(16개)', shrink: '5→3 보관함 16개', spareTab: '보관함 탭', backNav: '휴대폰 뒤로(앱 안에 머묾)', restore: '새로고침 복원', allBingo: '올빙고', four: '4×4 대각선 빙고', eve: '12/31 문구', midnight: '자정 넘김 → 2027년 첫날' };
for (const r of report) {
  const bad = Object.entries(r.ok).filter(([, v]) => !v).map(([k]) => LABEL[k] || k);
  console.log(`\n== ${r.cfg} == 콘솔 오류 ${r.errors.length}개 · 흐름 ${Object.keys(r.ok).length - bad.length}/${Object.keys(r.ok).length} 통과${bad.length ? ' · 실패: ' + bad.join(', ') : ''}`);
  if (r.errors.length || bad.length) fail++;
  for (const e of r.errors) console.log('  오류:', e);
  for (const row of r.rows) {
    const issues = [row.overflowX && '가로넘침', row.offscreen.length && `화면밖 ${row.offscreen.slice(0, 3).join(', ')}`, row.clipped.length && `잘림 ${row.clipped.slice(0, 3).join(', ')}`, row.cellOverflow.length && `칸글자 ${row.cellOverflow.slice(0, 3).join(', ')}`, row.small.length && `44px미만 ${row.small.slice(0, 4).join(', ')}`, row.overlap.length && `겹침 ${row.overlap.slice(0, 3).join(', ')}`, row.lowContrast.length && `대비부족 ${[...new Set(row.lowContrast)].slice(0, 4).join(', ')}`].filter(Boolean);
    if (issues.length) fail++;
    console.log(`  ${issues.length ? '✗' : '✓'} ${row.screen}${issues.length ? ' — ' + issues.join(' / ') : ''}`);
  }
}
console.log(`\n== 움직임 줄이기 == 색종이 ${R.confetti}개 · 오류 ${R.errs.length}개`);
if (!R.ok) fail++;
console.log(fail ? `\n문제 ${fail}건` : '\n문제 0건');
process.exit(0);
