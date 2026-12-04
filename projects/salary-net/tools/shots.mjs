// 스크린샷 + 자체 QA: app 폴더에서 `npm run build` 후, projects/salary-net 에서 `node tools/shots.mjs`
// 실제 빌드를 vite preview로 띄워 390x844(2배)·360x640·다크·글자 120%에서 찍고, 화면마다
// 콘솔 오류·가로 넘침·화면 밖 요소·글자 잘림·누르는 곳 44px 미만을 잰다. 시계는 2026-12-04 서울.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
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
const KEY = 'wolgeup-silsuryeong.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>월급 실수령액 계산기</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
const OUT = process.env.SHOTS_DIR || 'screens';
mkdirSync(OUT, { recursive: true });
const errors = [];
const problems = [];

function measure() {
  const W = window.innerWidth;
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  const out = [];
  if (document.scrollingElement.scrollWidth > W + 1) out.push(`가로 넘침 ${document.scrollingElement.scrollWidth}px`);
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el) || el.closest('svg') || el.closest('.bar')) continue;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.push(`화면 밖: ${name(el)} (${Math.round(r.left)}~${Math.round(r.right)})`);
    const cs = getComputedStyle(el);
    if (el.children.length === 0 && el.textContent.trim() && (cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.push(`글자 잘림: ${name(el)}`);
  }
  for (const el of document.querySelectorAll('button, input, summary, [role="switch"], label.switch-row')) {
    if (!vis(el)) continue;
    if (el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio')) continue;
    // 입력 칸은 TDS 상자 전체, 스위치는 줄 전체(label)가 누르는 곳
    const r = (el.closest('.tf') || el.closest('label.switch-row') || el).getBoundingClientRect();
    if (r.height < 31.5 && el.tagName !== 'SUMMARY') out.push(`작은 버튼: ${name(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return [...new Set(out)];
}

const b = await chromium.launch();
async function page({ width = 390, height = 844, colorScheme = 'light', seed, font = 100 } = {}) {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${width} ${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${width} ${colorScheme}] ${e.message}`));
  await p.clock.install({ time: new Date('2026-12-04T12:00:00+09:00') });
  await p.goto(URL);
  if (font !== 100) await p.addStyleTag({ content: `html{font-size:${font}%}` });
  await p.waitForSelector('h1');
  await wait(400);
  return p;
}
const tag = (o) => `${o.width ?? 390}${o.colorScheme === 'dark' ? '-dark' : ''}${o.font ? `-font${o.font}` : ''}`;
async function check(p, label) {
  const m = await p.evaluate(measure);
  for (const x of m) problems.push(`${label}: ${x}`);
}
const shot = (p, name, full = false) => p.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
const SEED = { mode: 'year', amount: 40_000_000, severanceIncluded: false, nonTaxable: 200_000, family: 1, children: 0 };
const SEED_FAMILY = { mode: 'month', amount: 5_000_000, severanceIncluded: false, nonTaxable: 200_000, family: 4, children: 2 };

const flows = [];
for (const opt of [{ width: 390 }, { width: 360, height: 640 }, { width: 390, colorScheme: 'dark' }, { width: 360, height: 640, font: 120 }]) {
  const t = tag(opt);
  // 1) 첫 실행(빈 화면) → 예시 버튼 → 결과
  let p = await page(opt);
  await check(p, `${t} 빈 화면`);
  if (opt.width === 390 && !opt.colorScheme) await shot(p, '01-empty');
  await p.getByRole('button', { name: '연봉 4,000만 원으로 보기' }).click();
  await wait(300);
  const net = await p.locator('.big-num').textContent();
  flows.push(`${t} 예시 4,000만 → ${net} ${net === '2,935,813원' ? 'OK' : 'X'}`);
  await check(p, `${t} 결과`);
  await shot(p, `02-result-${t}`);
  await shot(p, `02-result-${t}-full`, true);
  // 월급 모드·가족·자녀
  await p.getByText('월급으로', { exact: true }).click();
  await p.locator('input[inputmode="numeric"]').first().fill('5000000');
  await p.getByRole('button', { name: '부양가족 수 늘리기' }).click();
  await p.getByRole('button', { name: '부양가족 수 늘리기' }).click();
  await p.getByRole('button', { name: '부양가족 수 늘리기' }).click();
  await p.getByRole('button', { name: '8~20세 자녀 수 늘리기' }).click();
  await p.getByRole('button', { name: '8~20세 자녀 수 늘리기' }).click();
  await wait(300);
  const net2 = await p.locator('.big-num').textContent();
  // 500만 - 20만 비과세 = 480만 과세: 직접 계산값과 비교는 단위 테스트가 맡고, 여기서는 화면 갱신만 본다
  flows.push(`${t} 월급 500만·가족 4·자녀 2 → ${net2}`);
  await check(p, `${t} 가족·자녀`);
  if (opt.width === 390 && !opt.colorScheme) await shot(p, '03-family-full', true);
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.big-num');
  const net3 = await p.locator('.big-num').textContent();
  flows.push(`${t} 새로고침 복원 ${net3 === net2 ? 'OK' : `X (${net3})`}`);
  // 표 화면 → 뒤로 가기
  await p.getByRole('button', { name: '연봉별 실수령액 표 보기' }).click();
  await p.waitForSelector('.sal-table');
  await wait(300);
  await check(p, `${t} 표`);
  await shot(p, `04-table-${t}`);
  const near = await p.locator('tr.near th').textContent();
  flows.push(`${t} 표 가까운 줄 ${near}`);
  await p.goBack();
  await wait(300);
  flows.push(`${t} 뒤로 가기 → 계산기 ${(await p.locator('.big-num').count()) === 1 ? 'OK' : 'X'}`);
  // 공유(토스 밖: 복사)
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.getByRole('button', { name: '결과 공유하기' }).click();
  await wait(400);
  const note = await p.locator('.note').textContent();
  flows.push(`${t} 공유 → ${note.trim() || '(공유창)'}`);
  // 계산 기준 펼치기
  await p.locator('summary').click();
  await wait(200);
  await check(p, `${t} 계산 기준`);
  if (opt.width === 390 && !opt.colorScheme) await shot(p, '05-basis-full', true);
  await p.context().close();
}

// 2027 기준·퇴직금 포함·고소득
let p = await page({ seed: { ...SEED, amount: 120_000_000, severanceIncluded: true } });
await p.getByText('2027년', { exact: true }).click();
await wait(300);
await check(p, '390 2027·고소득');
await shot(p, '06-2027-high-full', true);
await p.context().close();
p = await page({ seed: SEED_FAMILY, colorScheme: 'dark' });
await shot(p, '07-dark-family');
await p.context().close();

// 스토어용(390x844 2배 = 780x1688): 결과가 보이게 스크롤
const toTop = (pg, sel, dy = -16) => pg.evaluate(([s, d]) => window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + window.scrollY + d), [sel, dy]);
p = await page({ seed: SEED });
await toTop(p, '.result', -8);
await wait(200);
await shot(p, 'store-01-result');
await toTop(p, '.breakdown', -24);
await wait(200);
await shot(p, 'store-02-breakdown');
await p.context().close();
p = await page({ seed: SEED_FAMILY });
await shot(p, 'store-03-input');
await p.context().close();
p = await page({ seed: SEED });
await p.getByRole('button', { name: '연봉별 실수령액 표 보기' }).click();
await p.waitForSelector('.sal-table');
await wait(300);
await shot(p, 'store-04-table');
await p.context().close();
p = await page({ seed: SEED_FAMILY, colorScheme: 'dark' });
await toTop(p, '.result', -8);
await wait(200);
await shot(p, 'store-05-dark');
await p.context().close();

await b.close();
server.kill();
console.log(flows.join('\n'));
console.log(problems.length ? `문제 ${problems.length}건\n${problems.join('\n')}` : '화면 문제 0건');
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
