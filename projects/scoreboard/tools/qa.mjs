// 스스로 QA: app 폴더에서 `npm run build` 후, projects/scoreboard 에서 `node tools/qa.mjs`
// 흐름: 빈 첫 화면 → 배드민턴 준비(이름 10자·첫 서브) → 휴대폰 뒤로 → 경기 시작 → 21점 세트 끝 → 되돌리기 → 2세트(좌우 자동 바뀜)
//   → 매치 포인트 → 휴대폰 뒤로(이어서 하기) → 새로고침 복원 → 경기 끝·기록 → 탁구(서브 2점마다) → 다른 경기 시작(버리기 확인)
//   → 그만하기(중단 기록) → 직접 정하기 규칙 → 기록 모두 지우기
// 화면 설정 5가지(qa-common.mjs)마다 화면을 재고(넘침·잘림·44px·겹침·대비), 콘솔 오류를 모은다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('생활체육 점수판');
const b = await chromium.launch();
const report = [];
for (const cfg of CONFIGS) {
  const { c, p, errors } = await openPage(b, cfg);
  if (process.env.QA_DEBUG) console.log('설정', cfg.id);
  const rows = [];
  const check = async (screen) => {
    await wait(450);
    rows.push({ screen, ...(await p.evaluate(measure)) });
  };
  const ok = {};
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const sheetGone = () => p.waitForFunction(() => ![...document.querySelectorAll('[role="dialog"]')].some((d) => d.getAttribute('data-state') === 'open'), null, { timeout: 4000 }).catch(() => {});
  const half = (name) => p.locator('.half', { has: p.locator('.half-name', { hasText: new RegExp(`^${name}$`) }) });
  const tap = async (name, n) => { for (let i = 0; i < n; i++) await half(name).click(); };
  const scoreOf = async (name) => Number(await half(name).locator('.half-score').textContent());
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('saenghwal-jeomsupan.v1') || '{}'));

  await p.goto(URL);
  await p.waitForSelector('.sport-grid');
  await check('첫 화면(빈 기록)');
  ok.first = (await p.locator('.resume').count()) === 0 && (await p.locator('.empty').count()) === 1;
  // 배드민턴 준비
  await btn(/배드민턴/).click();
  await p.waitForSelector('.pick2');
  const n0 = p.getByLabel('첫째 팀 이름');
  const n1 = p.getByLabel('둘째 팀 이름');
  await n0.fill('아주아주긴팀이름입니다요');
  ok.nameLimit = [...(await n0.inputValue())].length === 10;
  await n0.fill('민수');
  await n1.fill('지영');
  await p.getByRole('radio', { name: '지영' }).click();
  ok.setupRule = (await p.locator('.rule-line').textContent()).includes('21점') && (await p.locator('.rule-line').textContent()).includes('최대 30점');
  await check('배드민턴 준비');
  await p.goBack();
  await p.waitForSelector('.sport-grid');
  ok.backSetup = (await p.locator('.pick2').count()) === 0;
  await btn(/배드민턴/).click();
  await p.waitForSelector('.pick2');
  await n0.fill('민수');
  await n1.fill('지영');
  await p.getByRole('radio', { name: '지영' }).click();
  await btn('경기 시작').click();
  await p.waitForSelector('.halves');
  ok.firstServe = (await half('지영').getAttribute('aria-label')).includes('서브');
  await check('점수판 0:0');
  await tap('민수', 20);
  ok.setPoint = (await p.locator('.status').textContent()).includes('민수 세트 포인트');
  await tap('지영', 1);
  ok.serveFollows = (await half('지영').getAttribute('aria-label')).includes('서브');
  await tap('민수', 1);
  await p.waitForSelector('.over-card');
  ok.setOver = (await p.locator('.over-title').textContent()).includes('민수 1세트 승리') && (await p.locator('.over-score').textContent()).includes('21 : 1');
  await check('세트 끝');
  await btn('마지막 점수 되돌리기').click();
  ok.undoSet = (await p.locator('.over-card').count()) === 0 && (await scoreOf('민수')) === 20;
  await tap('민수', 1);
  await btn('2세트 시작').click();
  ok.set2 = (await p.locator('.half').first().locator('.half-name').textContent()) === '지영' && (await p.locator('.done-sets').textContent()).includes('21:1') && (await half('민수').getAttribute('aria-label')).includes('서브');
  await tap('민수', 20);
  ok.matchPoint = (await p.locator('.status').textContent()).includes('민수 매치 포인트');
  await check('2세트 매치 포인트');
  await btn('좌우 바꾸기').click();
  ok.flip = (await p.locator('.half').first().locator('.half-name').textContent()) === '민수';
  // 휴대폰 뒤로 → 첫 화면, 이어서 하기
  await p.goBack();
  await p.waitForSelector('.resume');
  ok.resume = (await p.locator('.resume-score').textContent()).replace(/\s/g, '') === '20:0';
  await check('첫 화면(이어서 하기)');
  await p.reload();
  await p.waitForSelector('.resume');
  await btn('이어서 하기').click();
  await p.waitForSelector('.halves');
  ok.restore = (await scoreOf('민수')) === 20 && (await p.locator('.done-sets').textContent()).includes('21:1');
  await tap('민수', 1);
  await p.waitForSelector('.over-card');
  ok.matchOver = (await p.locator('.over-title').textContent()).includes('민수 승리') && (await p.locator('.over-score').textContent()).includes('세트 2 : 0');
  await check('경기 끝');
  await btn('기록 남기고 끝내기').click();
  await p.waitForSelector('.rec-list');
  ok.record = (await p.locator('.rec').count()) === 1 && (await p.locator('.rec-sets').first().textContent()).includes('21:1') && (await p.locator('.resume').count()) === 0;
  await check('기록 1개');
  // 탁구: 이름은 지난 설정을 이어받음, 서브 2점마다
  await btn(/탁구/).click();
  await p.waitForSelector('.pick2');
  ok.keepNames = (await n0.inputValue()) === '민수';
  await p.getByRole('radio', { name: '민수' }).click();
  await btn('경기 시작').click();
  await p.waitForSelector('.halves');
  const srv = async () => ((await half('민수').getAttribute('aria-label')).includes('서브') ? 0 : 1);
  const seq = [await srv()];
  for (let i = 0; i < 4; i++) {
    await half(i % 2 ? '지영' : '민수').click();
    seq.push(await srv());
  }
  ok.ttServe = seq.join('') === '00110';
  // 다른 경기 시작 → 버리기 확인
  await p.goBack();
  await p.waitForSelector('.resume');
  await btn(/배구/).click();
  await btn('경기 시작').click();
  await btn('버리고 새로 시작').waitFor();
  await check('버리고 새로 시작 확인');
  await btn('버리고 새로 시작').click();
  await sheetGone();
  await p.waitForSelector('.halves');
  ok.replace = (await p.locator('.board-top .tag').textContent()) === '배구';
  await tap('지영', 3);
  // 그만하기 → 중단 기록
  await btn('그만하기').click();
  await btn('지금까지 점수 남기고 그만하기').waitFor();
  await check('그만하기 확인');
  await btn('지금까지 점수 남기고 그만하기').click();
  await sheetGone();
  await p.waitForSelector('.rec-list');
  ok.quit = (await p.locator('.rec').count()) === 2 && (await p.locator('.rec-vs').first().textContent()) === '중단';
  // 직접 정하기
  await btn(/직접 정하기/).click();
  await p.waitForSelector('.pick3');
  await btn('세트 점수 줄이기').click();
  await p.getByRole('radio', { name: '먼저 닿으면 끝' }).click();
  await p.getByRole('radio', { name: '5점마다' }).click();
  await check('직접 정하기 준비');
  await btn('경기 시작').click();
  await p.waitForSelector('.halves');
  ok.custom = (await p.locator('.board-page .foot').textContent()).includes('14점 · 1점 차 · 5점마다 서브 교대');
  await tap('민수', 14);
  await p.waitForSelector('.over-card');
  ok.customEnd = (await p.locator('.over-score').textContent()).includes('14 : 0');
  // 기록 없이 그만하기
  await btn('그만하기').click();
  await btn('기록 없이 그만하기').waitFor();
  await check('그만하기 확인(경기 끝 화면 위)');
  await btn('기록 없이 그만하기').click();
  await sheetGone();
  await p.waitForSelector('.rec-list');
  ok.quitNoRec = (await p.locator('.rec').count()) === 2 && (await stored()).match === null;
  // 기록 모두 지우기
  await btn('모두 지우기').click();
  await p.getByRole('dialog').getByRole('button', { name: '모두 지우기' }).waitFor();
  await check('기록 지우기 확인');
  await p.getByRole('dialog').getByRole('button', { name: '모두 지우기' }).click();
  await sheetGone();
  ok.clear = (await p.locator('.empty').count()) === 1;
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}
await b.close();
server.kill();

const LABEL = { first: '빈 첫 화면', nameLimit: '팀 이름 10자', setupRule: '배드민턴 규칙 글', backSetup: '준비에서 뒤로', firstServe: '첫 서브', setPoint: '세트 포인트', serveFollows: '득점한 쪽 서브', setOver: '21점 세트 끝', undoSet: '세트 끝 되돌리기', set2: '2세트·좌우 자동·이긴 쪽 서브', matchPoint: '매치 포인트', flip: '좌우 바꾸기', resume: '뒤로 → 이어서 하기', restore: '새로고침 복원', matchOver: '경기 끝', record: '기록 남김', keepNames: '지난 이름 기억', ttServe: '탁구 서브 2점마다', replace: '버리고 새로 시작', quit: '중단 기록', custom: '직접 정하기 규칙', customEnd: '1점 차 끝', quitNoRec: '기록 없이 그만', clear: '기록 모두 지우기' };
printReport(report, LABEL);
process.exit(0);
