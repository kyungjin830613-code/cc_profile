// 스스로 QA: app 폴더에서 `npm run build` 후, projects/school-timetable 에서 `node tools/qa.mjs`
// 시계를 '2026-12-23(수) 저녁 8시'(그 화면 설정의 시간대 기준)로 멈추고 돌린다.
// 흐름: 처음 화면 → 예시 시간표 → 내일(목) 준비물 다 챙기기(1일째) → 그날만 더하기·빼기 → 오늘/내일 바꾸기 → 글로 복사
//   → 시간표 고치기(칸 누르기·과목 고르기·다음 칸·직접 넣기·빈 시간·교시 수) → 휴대폰 뒤로 → 준비물 정하기(요일)
//   → 아이 더하기(빈 첫 화면·아이 고르기) → 아이 지우기(두 번) → 새로고침 복원 → 깨진 저장값
//   → 토요일 아침(월요일이 먼저) → 수요일 오후 2시(오늘이 먼저)
// 화면 설정 5가지(qa-common.mjs)마다 화면을 재고(넘침·잘림·44px·겹침·대비), 콘솔 오류를 모은다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('내일 시간표');
const b = await chromium.launch();
const report = [];
const KEY = 'naeil-siganpyo.v1';
const OFFSET = { 'Asia/Seoul': '+09:00', 'America/Los_Angeles': '-08:00' };
const at = (cfg, local) => new Date(`${local}:00${OFFSET[cfg.tz ?? 'Asia/Seoul']}`);

for (const cfg of CONFIGS) {
  const { c, p, errors } = await openPage(b, cfg);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.clock.setFixedTime(at(cfg, '2026-12-23T20:00'));
  const rows = [];
  const check = async (screen) => {
    await wait(350);
    rows.push({ screen, ...(await p.evaluate(measure)) });
  };
  const ok = {};
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const kid0 = async () => (await stored()).kids[0];
  const short = () => p.locator('.day-short').textContent();
  const packNames = () => p.locator('.check .item-name').allTextContents();
  const tapCheck = (n) => p.getByRole('checkbox', { name: new RegExp(`^${n}`) }).click();

  await p.goto(URL, { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.welcome');
  await check('처음 화면');
  ok.welcome = (await btn('시간표 넣기').count()) === 1;

  // 예시 시간표 → 내일(목)
  await btn('예시 시간표로 둘러보기').click();
  await p.waitForSelector('.day-card');
  ok.sample = (await short()) === '내일' && (await p.locator('.lessons li').count()) === 6 && (await p.locator('.day-long').textContent()) === '12월 24일 목요일';
  ok.packList = JSON.stringify(await packNames()) === JSON.stringify(['영어 공책', '리코더']);
  await check('첫 화면(내일)');

  // 다 챙기기
  await tapCheck('영어 공책');
  await tapCheck('리코더');
  await wait(100);
  ok.packed = (await kid0()).packed.includes('2026-12-24') && (await p.locator('.done-msg').count()) === 1 && (await p.locator('.toast').textContent()).includes('1일째');
  ok.weekDot = (await p.locator('.dot.packed').count()) === 1 && (await p.locator('.dots + .hint').count()) === 1;
  await check('다 챙김');

  // 그날만 더하기 → 덜 챙김 → 빼기 → 다시 다 챙김
  await p.locator('#extra').fill('줄넘기, 우유갑');
  await btn('더하기').click();
  ok.extraAdd = (await packNames()).length === 4 && !(await kid0()).packed.includes('2026-12-24');
  await btn('줄넘기 빼기').click();
  await btn('우유갑 빼기').click();
  ok.extraRemove = (await packNames()).length === 2 && (await kid0()).packed.includes('2026-12-24');

  // 오늘/내일
  await p.locator('.seg label', { hasText: '오늘' }).click();
  ok.today = (await short()) === '오늘' && (await p.locator('.lessons li').count()) === 5;
  await check('오늘 보기');
  await p.locator('.seg label', { hasText: '내일' }).click();
  ok.back2next = (await short()) === '내일';

  // 글로 복사
  await btn('글로 복사하기').click();
  await wait(150);
  const clip = (await p.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  ok.copy = clip.startsWith('[내일 시간표] 첫째 · 12월 24일 목요일\n1교시 과학') && clip.endsWith('준비물: 영어 공책, 리코더');

  // 시간표 고치기
  await btn('시간표 고치기').click();
  await p.waitForSelector('.tt');
  await btn('목 1교시 과학').click();
  await p.waitForSelector('.picker');
  await check('시간표 고치기(과목 고르기)');
  await p.locator('.picker .subj', { hasText: /^체육$/ }).click();
  let k = await kid0();
  ok.setCell = k.table[3][0] === '체육' && k.items['체육'] === '체육복, 물병' && (await p.locator('.tt-cell.on').getAttribute('aria-label')) === '목 2교시 국어';
  await p.locator('#custom').fill('코딩 동아리 활동');
  await btn('넣기', true).click();
  await btn('빈 시간').click();
  k = await kid0();
  ok.custom = k.table[3][1] === '코딩 동아리' && k.table[3][2] === '' && (await p.locator('.tt-cell.on').getAttribute('aria-label')) === '목 4교시 음악';
  await btn('하루 교시 수 줄이기').click();
  ok.periods = (await kid0()).periods === 5 && (await p.locator('.tt-cell').count()) === 25;
  await btn('닫기').click();
  ok.close = (await p.locator('.picker').count()) === 0;

  // 휴대폰 뒤로 → 첫 화면에 바뀐 시간표
  await p.goBack();
  await p.waitForSelector('.day-card');
  const subs = await p.locator('.lessons li b').allTextContents();
  ok.backNav = JSON.stringify(subs) === JSON.stringify(['체육', '코딩 동아리', '빈 시간', '음악', '사회']) && (await packNames()).includes('체육복');

  // 준비물 정하기: 목요일 실내화
  await btn('준비물 정하기').click();
  await p.waitForSelector('#weekly-3');
  await p.locator('#weekly-3').fill('실내화');
  await check('준비물 정하기');
  await btn('다 했어요').click();
  await p.waitForSelector('.day-card');
  ok.weekly = (await packNames())[0] === '실내화';

  // 아이 더하기
  await btn('시간표 고치기').click();
  await btn('아이 더하기').click();
  await p.locator('#kid-name').fill('민서');
  ok.addKid = (await stored()).kids.length === 2 && (await stored()).cur === 1;
  await btn('다 했어요').click();
  await p.waitForSelector('.welcome');
  ok.kidTabs = (await p.getByRole('tab', { name: '민서' }).getAttribute('aria-selected')) === 'true';
  await check('둘째(빈 시간표)');
  await p.getByRole('tab', { name: '첫째' }).click();
  await p.waitForSelector('.day-card');
  ok.pickKid = (await stored()).cur === 0;

  // 아이 지우기(두 번 눌러야)
  await btn('시간표 고치기').click();
  await p.getByRole('tab', { name: '민서' }).click();
  await btn('민서 시간표 지우기').click();
  ok.removeAsk = (await stored()).kids.length === 2;
  await btn(/한 번 더 누르면/).click();
  ok.remove = (await stored()).kids.length === 1 && (await stored()).kids[0].name === '첫째';
  await btn('다 했어요').click();

  // 새로고침 복원
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.day-card');
  ok.restore = (await p.locator('.lessons li b').first().textContent()) === '체육' && (await p.locator('.dot.packed').count()) === 0;

  // 깨진 저장값
  const saved = await p.evaluate((key) => localStorage.getItem(key), KEY);
  await p.evaluate((key) => localStorage.setItem(key, '{'), KEY);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.welcome');
  ok.broken = (await p.locator('.toast').textContent()).includes('읽지 못해');
  await c.close();

  // 토요일 아침: 월요일이 먼저, 오늘/내일 고르기 없음
  const w = await openPage(b, cfg);
  await w.c.addInitScript(([key, v]) => localStorage.setItem(key, v), [KEY, saved]);
  await w.c.clock.setFixedTime(at(cfg, '2026-12-26T09:00'));
  await w.p.goto(URL, { waitUntil: 'domcontentloaded' });
  await w.p.waitForSelector('.day-card');
  ok.weekend = (await w.p.locator('.day-short').textContent()) === '월요일' && (await w.p.locator('.seg').count()) === 0;
  rows.push({ screen: '토요일(월요일 먼저)', ...(await (await wait(350), w.p.evaluate(measure))) });
  errors.push(...w.errors);
  await w.c.close();

  // 수요일 오후 2시: 오늘이 먼저
  const a = await openPage(b, cfg);
  await a.c.addInitScript(([key, v]) => localStorage.setItem(key, v), [KEY, saved]);
  await a.c.clock.setFixedTime(at(cfg, '2026-12-23T14:00'));
  await a.p.goto(URL, { waitUntil: 'domcontentloaded' });
  await a.p.waitForSelector('.day-card');
  ok.afternoon = (await a.p.locator('.day-short').textContent()) === '오늘' && (await a.p.locator('.seg input[value=today]').getAttribute('aria-checked')) === 'true';
  errors.push(...a.errors);
  await a.c.close();

  report.push({ cfg: cfg.id, rows, ok, errors });
}
await b.close();
server.kill();

const LABEL = {
  welcome: '처음 화면', sample: '예시 시간표', packList: '내일 준비물', packed: '다 챙김 기록', weekDot: '이번 주 동그라미', extraAdd: '그날만 더하기', extraRemove: '그날만 빼기',
  today: '오늘 보기', back2next: '내일로 돌아가기', copy: '글로 복사', setCell: '과목 고르기·다음 칸', custom: '직접 넣기·빈 시간', periods: '교시 수', close: '고르기 닫기',
  backNav: '휴대폰 뒤로', weekly: '요일 준비물', addKid: '아이 더하기', kidTabs: '아이 고르기 표시', pickKid: '아이 바꾸기', removeAsk: '지우기 한 번은 안 지움', remove: '아이 지우기',
  restore: '새로고침 복원', broken: '깨진 저장값', weekend: '토요일→월요일', afternoon: '오후 2시→오늘',
};
printReport(report, LABEL);
