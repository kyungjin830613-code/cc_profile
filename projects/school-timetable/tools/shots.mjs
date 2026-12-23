// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/school-timetable 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 시계는 2026-12-23(수) 저녁 8시(서울)로 고정한다.
// screens/ 에 모두 찍고, 스토어용 5장은 assets/store-01~05.png 로 복사한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('내일 시간표');
mkdirSync('screens', { recursive: true });
const KEY = 'naeil-siganpyo.v1';
const row = (r) => Array.from({ length: 7 }, (_, i) => r[i] ?? '');
const first = {
  id: 'k1', name: '첫째 민준', periods: 6,
  table: [
    ['국어', '수학', '체육', '사회', '음악'],
    ['국어', '과학', '영어', '수학', '미술', '미술'],
    ['수학', '국어', '도덕', '체육', '창체'],
    ['과학', '국어', '영어', '체육', '사회', '창체'],
    ['국어', '수학', '체육', '과학'],
  ].map(row),
  items: { 체육: '체육복, 물병', 음악: '리코더', 미술: '색연필, 풀, 가위', 영어: '영어 공책' },
  weekly: ['실내화', '', '', '', '실내화 가져오기'],
  extra: { '2026-12-24': '우유갑' },
  checked: { '2026-12-24': ['영어 공책'] },
  packed: ['2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23'],
};
const second = {
  id: 'k2', name: '둘째 서아', periods: 5,
  table: [
    ['국어', '수학', '바른생활', '즐거운생활'],
    ['국어', '국어', '슬기로운생활', '즐거운생활', '창체'],
    ['수학', '국어', '즐거운생활', '안전'],
    ['국어', '수학', '바른생활', '즐거운생활', '창체'],
    ['국어', '슬기로운생활', '즐거운생활'],
  ].map(row),
  items: { 즐거운생활: '색종이, 풀' },
  weekly: ['실내화', '', '', '', ''],
  extra: {},
  checked: { '2026-12-24': ['색종이'] },
  packed: ['2026-12-22', '2026-12-23'],
};
const one = { v: 1, kids: [first], cur: 0 };
const errors = [];
const b = await chromium.launch();
async function ctx(colorScheme, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await c.clock.setFixedTime(new Date('2026-12-23T20:00:00+09:00'));
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  return p;
}
const shot = (p, name) => p.screenshot({ path: `screens/${name}.png` });
const scrollTo = (p, sel, off = 64) => p.evaluate(([s, o]) => window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + window.scrollY - o), [sel, off]);

// 1. 저녁 8시: 내일(목) 시간표 + 준비물 하나 챙김
let p = await ctx('light', one);
await p.waitForSelector('.day-card');
await wait(300);
await shot(p, '01-tomorrow');
await p.close();

// 2. 준비물 다 챙김 → 이번 주 가방 5일째
p = await ctx('light', { ...one, kids: [{ ...first, checked: { '2026-12-24': ['영어 공책', '체육복', '물병', '우유갑'] }, packed: [...first.packed, '2026-12-24'] }] });
await p.waitForSelector('.pack');
await scrollTo(p, '.pack', 150);
await wait(300);
await shot(p, '02-packed');
await p.close();

// 3. 시간표 고치기: 칸 고르고 과목 고르는 중
p = await ctx('light', one);
await p.getByRole('button', { name: '시간표 고치기' }).click();
await p.getByRole('button', { name: '목 4교시 체육' }).click();
await p.waitForSelector('.picker');
await scrollTo(p, '.grid-card', 12);
await wait(300);
await shot(p, '03-edit');
await p.close();

// 4. 준비물 정하기
p = await ctx('light', one);
await p.getByRole('button', { name: '준비물 정하기' }).click();
await p.waitForSelector('#weekly-0');
await wait(300);
await shot(p, '04-items');
await p.close();

// 5. 어둡게: 아이 둘, 둘째(1학년) 내일 시간표
p = await ctx('dark', { v: 1, kids: [first, second], cur: 1 });
await p.waitForSelector('.day-card');
await wait(300);
await shot(p, '05-dark-kids');
await p.close();

await b.close();
server.kill();
const STORE = ['01-tomorrow', '02-packed', '03-edit', '04-items', '05-dark-kids'];
STORE.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
