// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/seat-chart 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688). 실제 TDS 빌드(dist) 화면. 날짜를 쓰지 않는 앱이라 시계는 고정하지 않는다.
// screens/ 에 모두 찍고, 스토어용 5장은 assets/store-01~05.png 로 복사한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('자리 배치표');
mkdirSync('screens', { recursive: true });
const KEY = 'jari-baechipyo.v1';
const NAMES = ['민준', '서연', '도윤', '하은', '지호', '수아', '예준', '지유', '시우', '하린', '주원', '채원', '은우', '다은', '건우', '소율'];
const grid = (rows, cols, filled) => Array.from({ length: rows * cols }, (_, i) => (i < filled ? NAMES[i] : null));
const classroom = { v: 1, shape: 'grid', rows: 4, cols: 4, round: 8, names: NAMES, seats: grid(4, 4, 13), front: '칠판', plans: [] };
const wedding = { v: 1, shape: 'round', rows: 3, cols: 4, round: 8, names: ['큰이모', '큰이모부', '작은삼촌', '숙모', '사촌 지민', '사촌 지훈', '할머니', '할아버지', '고모'], seats: ['할머니', '할아버지', '큰이모', '큰이모부', null, '작은삼촌', '숙모', '사촌 지민'], front: '신랑·신부', plans: [] };
const plans = [
  { title: '3월 1주 자리', ...classroom, plans: undefined },
  { title: '결혼식 3번 테이블', ...wedding, plans: undefined },
  { title: '팀 회식', shape: 'round', rows: 3, cols: 4, round: 6, names: NAMES.slice(0, 6), seats: NAMES.slice(0, 6), front: '' },
].map(({ plans: _p, v: _v, ...rest }) => rest);
const errors = [];
const b = await chromium.launch();
async function ctx(colorScheme, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  return p;
}
const shot = (p, name) => p.screenshot({ path: `screens/${name}.png` });
const toBoard = (p) => p.evaluate(() => window.scrollTo(0, document.querySelector('.board-card').getBoundingClientRect().top + window.scrollY - 64));

// 1. 교실 4줄×4칸, 자리 없는 사람 고르는 중
let p = await ctx('light', classroom);
await p.goto(URL);
await p.waitForSelector('.grid-inner');
await p.locator('.name', { hasText: '다은' }).click();
await toBoard(p);
await wait(250);
await shot(p, '01-classroom');
await p.close();

// 2. 결혼식 둥근 테이블 8자리
p = await ctx('light', wedding);
await p.goto(URL);
await p.waitForSelector('.round-wrap');
await toBoard(p);
await wait(250);
await shot(p, '02-round');
await p.close();

// 3. 이름 넣기
p = await ctx('light', { ...classroom, names: [], seats: grid(4, 4, 0) });
await p.goto(URL);
await p.getByRole('button', { name: '이름 넣기', exact: true }).click();
await p.locator('#names').fill('민준\n서연\n도윤\n하은, 지호, 수아\n예준\n지유\n민준');
await wait(250);
await shot(p, '03-names');
await p.close();

// 4. 저장한 배치
p = await ctx('light', { ...classroom, plans });
await p.goto(URL);
await p.getByRole('button', { name: /^저장한 배치/ }).click();
await p.waitForSelector('.plan');
await wait(250);
await shot(p, '04-plans');
await p.close();

// 5. 어둡게: 자리끼리 바꾸기(자리 고름)
p = await ctx('dark', { ...classroom, seats: grid(4, 4, 16) });
await p.goto(URL);
await p.waitForSelector('.grid-inner');
await p.getByRole('button', { name: /^2줄 2번 / }).click();
await toBoard(p);
await wait(250);
await shot(p, '05-dark-swap');
await p.close();

await b.close();
server.kill();
const STORE = ['01-classroom', '02-round', '03-names', '04-plans', '05-dark-swap'];
STORE.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
