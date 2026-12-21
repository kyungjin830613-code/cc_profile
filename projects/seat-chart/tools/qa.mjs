// 스스로 QA: app 폴더에서 `npm run build` 후, projects/seat-chart 에서 `node tools/qa.mjs`
// 흐름: 첫 화면(3줄×4칸·칠판·이름 없음) → 이름 넣기(예시·같은 이름 구분) → 휴대폰 뒤로(저장 안 됨) → 이름 저장
//   → 사람 고르고 자리 누르기 → 자리끼리 바꾸기 → 빈자리 먼저 누르고 사람 넣기 → 자리 비우기 → 빈자리 채우기
//   → 칸 줄이기(밖의 사람 자리 없음) → 글로 복사 → 배치 저장 → 모두 비우기(두 번) → 저장한 배치 불러오기
//   → 둥근 테이블(자리 수) → 이름 고치기(빠진 이름 자리에서 빠짐) → 배치 지우기 → 새로고침 복원 → 깨진 저장값
// 화면 설정 5가지(qa-common.mjs)마다 화면을 재고(넘침·잘림·44px·겹침·대비), 콘솔 오류를 모은다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('자리 배치표');
const b = await chromium.launch();
const report = [];
const KEY = 'jari-baechipyo.v1';
for (const cfg of CONFIGS) {
  const { c, p, errors } = await openPage(b, cfg);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  const rows = [];
  const check = async (screen) => {
    await wait(350);
    rows.push({ screen, ...(await p.evaluate(measure)) });
  };
  const ok = {};
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const seat = (label) => p.getByRole('button', { name: new RegExp(`^${label} `) });
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const chip = (n) => p.locator('.name', { hasText: new RegExp(`^${n.replace(/[()]/g, '\\$&')}$`) });

  await p.goto(URL);
  await p.waitForSelector('.grid-inner');
  await check('첫 화면');
  ok.first = (await p.locator('.seat').count()) === 12 && (await p.locator('.front').textContent()) === '칠판' && (await p.locator('.mode').textContent()).includes('이름');
  // 이름 넣기 → 뒤로(저장 안 함)
  await btn('이름 넣기', true).click();
  await p.waitForSelector('#names');
  await btn('예시 이름 넣기').click();
  ok.sample = (await p.locator('.count').textContent()).startsWith('8명');
  await check('이름 넣기');
  await p.goBack();
  await p.waitForSelector('.grid-inner');
  ok.backNoSave = ((await stored()).names || []).length === 0;
  // 이름 저장(같은 이름 구분)
  await btn('이름 넣기', true).click();
  await p.locator('#names').fill('민준\n서연, 도윤\n하은\n지호\n수아\n예준\n지유\n민준');
  await btn('저장하기').click();
  await p.waitForSelector('.grid-inner');
  const st0 = await stored();
  ok.names = st0.names.length === 9 && st0.names[8] === '민준(2)' && (await p.locator('.name').count()) === 9;
  // 사람 고르고 자리 누르기
  await chip('민준').click();
  ok.pickMode = (await p.locator('.mode').textContent()).includes('민준');
  await seat('1줄 1번').click();
  ok.place = (await stored()).seats[0] === '민준' && (await chip('민준').count()) === 0;
  await chip('서연').click();
  await seat('1줄 2번').click();
  // 자리끼리 바꾸기
  await seat('1줄 1번').click();
  await seat('1줄 2번').click();
  const st1 = await stored();
  ok.swap = st1.seats[0] === '서연' && st1.seats[1] === '민준';
  // 빈자리 먼저 → 사람
  await seat('3줄 4번').click();
  ok.emptyHint = (await p.locator('.mode').textContent()).includes('앉을 사람');
  await chip('하은').click();
  ok.seatFirst = (await stored()).seats[11] === '하은';
  await check('몇 명 앉음');
  // 자리 비우기
  await seat('3줄 4번').click();
  await btn('자리 비우기').click();
  ok.clearSeat = (await stored()).seats[11] === null && (await chip('하은').count()) === 1;
  // 빈자리 채우기
  await btn('빈자리 채우기').click();
  const st2 = await stored();
  ok.fill = st2.seats.filter(Boolean).length === 9 && st2.seats[2] === '도윤' && (await p.getByText('모두 자리에 앉았어요.').count()) === 1;
  await check('모두 앉음');
  // 칸 줄이기 → 밖으로 밀린 사람은 자리 없음
  await btn('칸 줄이기').click();
  const st3 = await stored();
  ok.shrink = st3.cols === 3 && st3.seats.length === 9 && (await p.locator('.name').count()) === 2;
  // 글로 복사
  await btn('글로 복사하기').click();
  await p.waitForSelector('.toast');
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok.copy = (await p.locator('.toast').textContent()).includes('복사했어요') && clip.startsWith('[자리 배치표] 3줄 × 3칸') && clip.includes('자리 없음:');
  // 배치 저장
  await btn(/^저장한 배치/).click();
  await p.waitForSelector('#plan-title');
  await p.locator('#plan-title').fill('1주 자리');
  await btn('저장하기').click();
  ok.savePlan = (await stored()).plans[0]?.title === '1주 자리' && (await p.locator('.plan').count()) === 1;
  await check('저장한 배치');
  await p.goBack();
  await p.waitForSelector('.grid-inner');
  // 모두 비우기(두 번)
  await btn('모두 비우기').click();
  ok.clearAsk = (await stored()).seats.some(Boolean);
  await btn('한 번 더 누르기').click();
  ok.clearAll = (await stored()).seats.every((s) => !s);
  // 불러오기
  await btn('저장한 배치 1').click();
  await btn('불러오기').click();
  await p.waitForSelector('.grid-inner');
  ok.load = (await stored()).seats.filter(Boolean).length === 7 && (await p.evaluate(() => history.state)) === null;
  // 둥근 테이블
  await p.getByText('둥근 테이블', { exact: true }).last().click();
  await p.waitForSelector('.round-wrap');
  for (let i = 0; i < 2; i++) await btn('자리 늘리기').click();
  const st4 = await stored();
  ok.round = st4.shape === 'round' && st4.round === 10 && (await p.locator('.round-wrap .seat').count()) === 10 && (await btn('자리 늘리기').isDisabled());
  await check('둥근 테이블 10자리');
  // 이름 고치기: '민준' 지우면 자리에서도 빠짐
  await btn('이름 고치기').click();
  await p.locator('#names').fill('서연\n도윤\n하은');
  await btn('저장하기').click();
  await p.waitForSelector('.round-wrap');
  const st5 = await stored();
  ok.editNames = st5.names.length === 3 && !st5.seats.includes('민준');
  // 배치 지우기
  await btn('저장한 배치 1').click();
  await btn('1주 자리 지우기').click();
  ok.removePlan = (await stored()).plans.length === 0 && (await p.getByText('아직 저장한 배치가 없어요').count()) === 1;
  await p.goBack();
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.round-wrap');
  ok.restore = (await p.locator('.round-wrap .seat').count()) === 10 && (await stored()).names.length === 3;
  // 깨진 저장값
  await p.evaluate((k) => localStorage.setItem(k, '{broken'), KEY);
  await p.reload();
  await p.waitForSelector('.toast');
  ok.broken = (await p.locator('.grid-inner .seat').count()) === 12;
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}
await b.close();
server.kill();

const LABEL = { first: '첫 화면', sample: '예시 이름', backNoSave: '휴대폰 뒤로(저장 안 함)', names: '이름 저장·같은 이름 구분', pickMode: '사람 고르기 안내', place: '자리에 놓기', swap: '자리끼리 바꾸기', emptyHint: '빈자리 안내', seatFirst: '빈자리 먼저→사람', clearSeat: '자리 비우기', fill: '빈자리 채우기', shrink: '칸 줄이기', copy: '글로 복사', savePlan: '배치 저장', clearAsk: '모두 비우기 한 번 더 묻기', clearAll: '모두 비우기', load: '불러오기', round: '둥근 테이블', editNames: '이름 고치기', removePlan: '배치 지우기', restore: '새로고침 복원', broken: '깨진 저장값' };
printReport(report, LABEL);
process.exit(0);
