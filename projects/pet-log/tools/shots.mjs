// 화면 스크린샷 찍기: app 폴더에서 `npm run build` 후, projects/pet-log 에서 `node tools/shots.mjs`
// 2026-12-03(목) 19:40(서울)로 시계를 고정하고, 두 마리(강아지 보리·고양이 나비)와 이번 주 기록을 넣은 상태에서 찍는다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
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

// 다른 앱 미리보기와 포트가 겹치지 않게, 비어 있는 포트를 골라 띄우고 제목으로 이 앱인지 확인한다
const freePort = () => new Promise((res) => { const s = createServer(); s.listen(0, () => { const { port } = s.address(); s.close(() => res(port)); }); });
const PORT = await freePort();
const URL = `http://localhost:${PORT}/`;
const KEY = 'petlog.v1';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: 'app', stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try { ready = (await (await fetch(URL)).text()).includes('<title>우리 집 반려 기록장</title>'); } catch { /* 아직 */ }
  if (!ready) await wait(250);
}
if (!ready) throw new Error('미리보기 서버가 뜨지 않았어요');
mkdirSync('screens', { recursive: true });
const errors = [];
const NOW = new Date('2026-12-03T19:40:00+09:00');

// ── 넣어 둘 기록 ──
const e = (id, item, at, by, min) => ({ id, item, at, ...(by ? { by } : {}), ...(min ? { min } : {}) });
const seed = {
  v: 1, onboarded: true, current: 'dog1', family: ['엄마', '아빠', '나'], by: '엄마', cardName: true,
  pets: [
    { id: 'dog1', name: '보리', kind: 'dog', size: 'small', birth: '2021-04-10', birthKnown: true, since: '2021-06-01', color: 0, meds: ['아침 약'] },
    { id: 'cat1', name: '나비', kind: 'cat', birth: '2019-12-05', birthKnown: true, since: '2020-02-14', color: 2, meds: [] },
  ],
  logs: {
    dog1: {
      '2026-11-30': [e('a1', 'meal', '07:40', '엄마'), e('a2', 'water', '07:41', '엄마'), e('a3', 'walk', '08:10', '아빠', 35), e('a4', 'meal', '18:30', '나'), e('a5', 'snack', '20:00', '나'), e('a6', 'poop', '08:30', '아빠')],
      '2026-12-01': [e('b1', 'meal', '07:35', '엄마'), e('b2', 'water', '07:36', '엄마'), e('b3', 'walk', '19:20', '나', 50), e('b4', 'teeth', '21:00', '엄마'), e('b5', 'med:아침 약', '07:50', '엄마'), e('b6', 'poop', '19:40', '나')],
      '2026-12-02': [e('c1', 'meal', '07:50', '아빠'), e('c2', 'water', '07:51', '아빠'), e('c3', 'walk', '08:20', '아빠', 25), e('c4', 'snack', '15:00', '나'), e('c5', 'meal', '18:40', '엄마'), e('c6', 'walk', '21:00', '나', 20)],
      '2026-12-03': [e('d1', 'meal', '07:45', '엄마'), e('d2', 'med:아침 약', '07:50', '엄마'), e('d3', 'poop', '08:30', '아빠')],
    },
    cat1: {
      '2026-12-01': [e('k1', 'meal', '08:00', '나'), e('k2', 'water', '08:00', '나'), e('k3', 'walk', '22:00', '나', 15)],
      '2026-12-02': [e('k4', 'meal', '08:00', '엄마'), e('k5', 'water', '08:01', '엄마')],
      '2026-12-03': [e('k6', 'meal', '08:10', '엄마'), e('k7', 'water', '08:11', '엄마'), e('k8', 'walk', '19:00', '나', 10)],
    },
  },
  events: [
    { id: 'v1', petId: 'dog1', kind: 'bath', title: '목욕', day: '2026-12-03' },
    { id: 'v2', petId: 'dog1', kind: 'groom', title: '여름컷 말고 겨울 미용', day: '2026-12-06' },
    { id: 'v3', petId: 'cat1', kind: 'vet', title: '동물병원 예약', day: '2026-12-10' },
    { id: 'v4', petId: 'dog1', kind: 'vaccine', title: '예방접종', day: '2026-12-18' },
    { id: 'v5', petId: 'cat1', kind: 'etc', title: '나비 생일 사진', day: '2026-12-05' },
    { id: 'v6', petId: 'dog1', kind: 'groom', title: '발톱 정리', day: '2026-11-22' },
  ],
  weights: { dog1: { '2026-09-01': 5.1, '2026-09-20': 5.2, '2026-10-10': 5.15, '2026-10-31': 5.3, '2026-11-15': 5.25, '2026-11-29': 5.35 } },
};

const b = await chromium.launch();
async function ctx(colorScheme) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (er) => errors.push(`[${colorScheme}] ${er.message}`));
  await p.clock.install({ time: NOW });
  return p;
}
const shot = (p, name, fullPage = false) => p.screenshot({ path: `screens/${name}.png`, fullPage });
const tab = (p, name) => p.locator('.tabbar').getByRole('button', { name, exact: true }).click();
const loadSeed = async (p, s = seed) => {
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, s]);
  await p.reload();
  await p.waitForSelector('.hero');
  await wait(600);
};

// 1) 처음 사용: 안내 3장 → 첫 등록 → 빈 오늘 체크
const p = await ctx('light');
await p.goto(URL);
await p.waitForSelector('.intro-body');
await wait(800);
await shot(p, '00-intro');
await p.getByRole('button', { name: '다음' }).click();
await wait(700);
await shot(p, '00-intro-2');
await p.getByRole('button', { name: '다음' }).click();
await wait(700);
await shot(p, '00-intro-3');
await p.getByRole('button', { name: '우리 아이 등록하기' }).click();
await p.waitForSelector('#pname');
await p.locator('#pname').fill('보리');
await p.getByRole('button', { name: '소형', exact: true }).click();
await p.locator('#pbirth').fill('2021-04-10');
await p.locator('#psince').fill('2021-06-01');
await wait(400);
await shot(p, '01-register');
await shot(p, '01-register-full', true);
await p.getByRole('button', { name: '등록하기' }).click();
await p.waitForSelector('.hero');
await wait(600);
await shot(p, '02-today-empty');

// 2) 오늘 체크: 엄마가 물·산책 30분 체크 → 꼬리 흔들기 + 도장 완료
await loadSeed(p);
await shot(p, '03-today-before');
await p.getByRole('button', { name: /^물/ }).click();
await wait(300);
await p.getByRole('button', { name: /^산책/ }).click();
await wait(300);
await shot(p, '03-today-walk-pick');
await p.locator('.walk-btns').getByRole('button', { name: '30분' }).click();
await p.evaluate(() => window.scrollTo(0, 0));
await wait(250);
await shot(p, '03-today-check'); // 꼬리 흔드는 중
await wait(1200);
await shot(p, '03-today-done');
await shot(p, '03-today-full', true);
const state = await p.evaluate((k) => localStorage.getItem(k), KEY);

// 3) 여러 마리 전환: 나비(고양이)
await p.locator('.pets-row').getByRole('button', { name: '나비' }).click();
await wait(500);
await shot(p, '04-switch-cat');
await p.locator('.pets-row').getByRole('button', { name: '보리' }).click();

// 4) 나이 환산·생일·함께한 날·몸무게
await tab(p, '우리 아이');
await p.waitForSelector('.age-card');
await wait(600);
await shot(p, '05-age');
await p.getByRole('button', { name: /환산표 보기/ }).click();
await wait(300);
await shot(p, '05-age-full', true);
await p.locator('.pets-row').getByRole('button', { name: '나비' }).click();
await wait(500);
await shot(p, '05-age-cat');
await p.locator('.pets-row').getByRole('button', { name: '보리' }).click();

// 5) 일정
await tab(p, '일정');
await p.waitForSelector('.ev-list');
await p.getByRole('button', { name: '미용', exact: true }).click();
await p.getByLabel('일정 이름').fill('발톱 다듬기');
await p.getByLabel('일정 날짜').fill('2026-12-27');
await p.getByRole('button', { name: '넣기', exact: true }).click();
await wait(400);
await shot(p, '06-plan');
await shot(p, '06-plan-full', true);

// 6) 주간 돌아보기 → 공유 카드
await tab(p, '돌아보기');
await p.waitForSelector('.week-card');
await wait(700);
await shot(p, '07-week');
await shot(p, '07-week-full', true);
await p.getByRole('button', { name: '돌아보기 카드 공유하기' }).click();
await p.waitForSelector('img.shot', { timeout: 10000 });
const png = await p.locator('img.shot').first().getAttribute('src');
writeFileSync('screens/08-share-card.png', Buffer.from(png.split(',')[1], 'base64'));

// 7) 가족·반려동물 관리
await tab(p, '우리 아이');
await p.getByText('가족·반려동물 관리', { exact: true }).click();
await p.waitForSelector('.pet-line');
await wait(400);
await shot(p, '09-settings');

// 8) 다크모드
const d = await ctx('dark');
await d.goto(URL);
await d.evaluate(([k, s]) => localStorage.setItem(k, s), [KEY, state]);
await d.reload();
await d.waitForSelector('.hero');
await wait(800);
await shot(d, '10-dark-today');
await tab(d, '우리 아이');
await d.waitForSelector('.age-card');
await wait(600);
await shot(d, '10-dark-age');
await tab(d, '돌아보기');
await d.waitForSelector('.week-card');
await wait(700);
await shot(d, '10-dark-week');

await b.close();
server.kill();
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '콘솔 오류 0개');
process.exit(0);
