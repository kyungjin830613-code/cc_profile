// 화면 스크린샷: app 폴더에서 `npm run build` 후, projects/scoreboard 에서 `node tools/shots.mjs`
// 390x844, 2배(= 780x1688), 서울 시간 2026-12-15 20:00 고정. 실제 TDS 빌드(dist) 화면.
// screens/ 에 모두 찍고, 스토어용 5장은 assets/store-01~05.png 로 복사한다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { chromium, startServer, wait } from './qa-common.mjs';
import { addPoint, nextSet, preset, toRecord } from '../app/src/lib/score.ts';

const { URL, server } = await startServer('생활체육 점수판');
mkdirSync('screens', { recursive: true });
const KEY = 'saenghwal-jeomsupan.v1';
const T = Date.parse('2026-12-15T20:00:00+09:00');
const play = (m, seq) => seq.reduce((x, s) => addPoint(x, s), m);
/** a:b까지 번갈아 넣기(마지막 점수는 lastSide) */
const to = (m, a, b) => { const seq = []; let x = 0; let y = 0; while (x < a || y < b) { if (x < a && (x <= y || y >= b)) { seq.push(0); x++; } else { seq.push(1); y++; } } return play(m, seq); };
const mk = (sport, names, first = 0, patch = {}) => ({ rule: { ...preset(sport), ...patch }, names, first, points: [[]], startedAt: T - 40 * 60e3 });

// 배드민턴: 1세트 21:18 → 2세트 20:17 (매치 포인트)
let bad = mk('badminton', ['민수·지영', '현우·서연']);
bad = nextSet(play(to(bad, 18, 18), [0, 0, 0]));
bad = play(to(bad, 17, 17), [0, 0, 0]);
// 탁구 10:10 듀스
let tt = mk('tabletennis', ['김 과장', '이 대리'], 1);
tt = nextSet(play(tt, Array(11).fill(1)));
tt = to(tt, 10, 10);
// 배구 1세트 끝
let vb = mk('volleyball', ['3반', '5반'], 0, { bestOf: 3 });
vb = play(to(vb, 23, 23), [1, 0, 1, 1]);
const records = [
  toRecord(play(nextSet(play(mk('badminton', ['민수·지영', '현우·서연']), Array(21).fill(0))), Array(21).fill(1)), T - 26 * 3600e3),
  toRecord(play(nextSet(play(mk('tabletennis', ['김 과장', '이 대리']), Array(11).fill(0))), [...Array(11).fill(0)]), T - 2 * 86400e3),
  toRecord(nextSet(play(nextSet(play(mk('volleyball', ['3반', '5반'], 0, { bestOf: 3 }), Array(25).fill(1))), Array(25).fill(0))), T - 5 * 86400e3),
];
records[0].sets = [[21, 19], [17, 21], [21, 16]];
records[0].winner = 0;
records[1].sets = [[11, 8], [9, 11], [11, 7], [12, 10]];
records[1].winner = 0;
records[2].sets = [[25, 22], [20, 25]];
records[2].winner = null;
const SEED = (match) => ({ v: 1, match, records, setup: null });

const errors = [];
const b = await chromium.launch();
async function ctx(colorScheme, seed) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  if (seed) await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(seed)]);
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`[${colorScheme}] ${m.text()}`); });
  p.on('pageerror', (e) => errors.push(`[${colorScheme}] ${e.message}`));
  await p.clock.setFixedTime(new Date(T));
  return p;
}
const shot = (p, name, full = false) => p.screenshot({ path: `screens/${name}.png`, fullPage: full });
const toBoard = async (p) => { await p.getByRole('button', { name: '이어서 하기' }).click(); await p.waitForSelector('.halves'); await wait(400); };

let p = await ctx('light', SEED(bad));
await p.goto(URL);
await p.waitForSelector('.resume');
await wait(300);
await shot(p, '04-home');
await toBoard(p);
await shot(p, '01-board-badminton');
await p.close();

p = await ctx('light', SEED(tt));
await p.goto(URL);
await toBoard(p);
await shot(p, '02-board-tt-deuce');
await p.close();

p = await ctx('light', SEED(vb));
await p.goto(URL);
await toBoard(p);
await shot(p, '03-set-over');
await p.close();

p = await ctx('dark', SEED(null));
await p.goto(URL);
await p.getByRole('button', { name: /탁구/ }).click();
await p.waitForSelector('.pick2');
await wait(400);
await shot(p, '05-setup-dark');
await p.close();

p = await ctx('dark', SEED(bad));
await p.goto(URL);
await toBoard(p);
await shot(p, '06-board-dark');
await p.close();

p = await ctx('light', { v: 1, match: null, records: [], setup: null });
await p.goto(URL);
await p.waitForSelector('.sport-grid');
await wait(300);
await shot(p, '07-home-empty');
await p.getByRole('button', { name: /직접 정하기/ }).click();
await p.waitForSelector('.pick3');
await wait(300);
await shot(p, '08-setup-custom');
await p.close();

await b.close();
server.kill();
const STORE = ['01-board-badminton', '02-board-tt-deuce', '03-set-over', '04-home', '05-setup-dark'];
STORE.forEach((n, i) => copyFileSync(`screens/${n}.png`, `assets/store-0${i + 1}.png`));
console.log(errors.length ? `콘솔 오류 ${errors.length}개\n${errors.join('\n')}` : '스크린샷 완료 · 콘솔 오류 0개');
