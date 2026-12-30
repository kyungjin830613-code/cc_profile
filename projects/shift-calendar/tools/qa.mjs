// 스스로 QA: app 폴더에서 `npm run build` 후, projects/shift-calendar 에서 `node tools/qa.mjs`
// 시계를 '2026-12-30(수) 오후 8시'(그 화면 설정의 시간대 기준)로 멈추고 돌린다. 화면 설정 5가지를 동시에 돌린다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('교대근무 달력');
const b = await chromium.launch();
const KEY = 'gyodae-dallyeok.v1';
const OFFSET = { 'Asia/Seoul': '+09:00', 'America/Los_Angeles': '-08:00' };
const at = (cfg, local) => new Date(`${local}:00${OFFSET[cfg.tz ?? 'Asia/Seoul']}`);
let clipLock = Promise.resolve(); // 클립보드는 컴퓨터에 하나라 차례로 쓴다

async function run(cfg) {
  const { c, p, errors } = await openPage(b, cfg);
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.clock.setFixedTime(at(cfg, '2026-12-30T20:00'));
  const rows = [];
  const ok = {};
  const check = async (screen) => { await wait(350); rows.push({ screen, ...(await p.evaluate(measure)) }); };
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const flat = async (sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
  const home = () => p.waitForSelector('.week');
  const reload = async (time) => { await c.clock.setFixedTime(at(cfg, time)); await p.reload({ waitUntil: 'domcontentloaded' }); };
  try {
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await btn('근무 순서 고르기').waitFor();
    await check('처음 화면');
    await btn('근무 순서 고르기').click();
    await btn('주주 휴휴 야야 휴휴').click();
    ok.preset = (await p.locator('.chip').count()) === 8 && (await p.locator('.slot').count()) === 2;
    await btn('5째 날 야간').click();
    ok.pickToday = (await btn('5째 날 야간').getAttribute('aria-pressed')) === 'true';
    await check('근무 순서(8일)');
    await p.locator('#s-N').fill('18:30');
    await p.locator('#n-N').fill('밤근무조장');
    ok.nameCut = (await p.locator('#n-N').inputValue()) === '밤근무조';
    await p.locator('#n-N').fill('밤근무');
    await btn('이 순서로 달력 채우기').click();
    await home();
    let s = await stored();
    ok.save = s.cycle === 'DDOONNOO' && s.anchor === '2026-12-26' && s.slots.N.start === 1110 && s.slots.N.name === '밤근무';
    ok.working = (await flat('.now h1')) === '지금 밤근무 근무 중' && (await flat('.now-sub')) === '내일 07:00에 끝나요 · 11시간 남음';
    ok.tomorrow = (await flat('.tomorrow')) === '내일은 밤근무 18:30 ~ 다음 날 07:00';
    ok.nextOff = (await flat('.answer')) === '다음 쉬는 날은 2일 뒤 금요일 2일 이어 쉬어요 · 첫날은 아침 07:00에 퇴근';
    await check('첫 화면');

    await reload('2027-01-01T03:00');
    await home();
    ok.midnight = (await flat('.now h1')) === '지금 밤근무 근무 중' && (await flat('.now-sub')) === '07:00에 끝나요 · 4시간 남음' && (await flat('.tomorrow')) === '내일은 휴무';
    await reload('2027-01-01T07:00');
    await home();
    ok.offDay = (await flat('.now h1')) === '오늘은 휴무' && (await flat('.week li.today')).includes('오늘');

    await btn('상대 쉬는 날 넣기').click();
    await p.locator('#m-name').fill('배우자');
    await check('상대 쉬는 날(요일)');
    await btn('일요일 쉼').click();
    await btn('토요일 쉼').click();
    ok.mateGuard = await btn('같이 쉬는 날 찾기').isDisabled();
    await btn('토요일 쉼').click();
    await btn('일요일 쉼').click();
    await btn('같이 쉬는 날 찾기').click();
    await home();
    ok.shared = (await flat('.shared h2')).startsWith('배우자') && (await flat('.shared .line')) === '1월 2일 토요일 내일' && (await p.locator('.shared .line').count()) === 5;
    await check('같이 쉬는 날');

    await btn('달력 보기').click();
    await p.waitForSelector('.cal');
    ok.month = (await p.locator('.day').count()) === 31 && (await btn('1월 2일 휴무 같이 쉬는 날', true).count()) === 1;
    await check('달력');
    await btn('1월 4일').click();
    ok.see = (await flat('.detail')) === '주간 07:00 ~ 19:00' && Object.keys((await stored()).changes).length === 0;
    await btn('휴무', true).click();
    await btn('1월 3일').click();
    await btn('1월 4일').click();
    ok.paint = JSON.stringify((await stored()).changes) === '{"2027-01-03":"O","2027-01-04":"O"}' && (await btn('1월 3일 휴무 바꾼 날 같이 쉬는 날', true).count()) === 1;
    await check('달력 칠하기');
    await btn('원래대로').click();
    await btn('1월 4일').click();
    ok.undo = JSON.stringify((await stored()).changes) === '{"2027-01-03":"O"}';
    await btn('다음 달').click();
    ok.february = (await flat('.cal h1')) === '2027년 2월' && (await p.locator('.day').count()) === 28;
    await btn('이전 달').click();

    let release;
    const prev = clipLock;
    clipLock = new Promise((r) => (release = r));
    await prev;
    try {
      await p.bringToFront();
      await btn('1월 근무표 복사').click();
      await wait(150);
      ok.copy = (await p.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n').startsWith('[2027년 1월 근무표]\n1~3일 휴무\n4일 주간');
    } finally { release(); }

    await p.goBack();
    await home();
    ok.backNav = (await flat('.answer')).startsWith('다음 쉬는 날은 내일 토요일 2일 이어');

    await btn('근무 순서·시각 고치기').click();
    ok.keepIdx = (await btn('7째 날 휴무').getAttribute('aria-pressed')) === 'true';
    for (let i = 0; i < 3; i++) await btn('마지막 하나 빼기').click();
    ok.clampIdx = (await btn('5째 날 밤근무').getAttribute('aria-pressed')) === 'true';
    await btn('저녁 더하기').click();
    ok.addKind = (await p.locator('.chip').count()) === 6 && (await p.locator('.slot').count()) === 3;
    await check('순서 직접 고치기');
    await btn('주5 휴2').click();
    await check('근무 순서(21일)');
    await btn('순서 없음').click();
    await btn('이 순서로 달력 채우기').click();
    await home();
    ok.free = (await flat('.now h1')) === '오늘 근무가 비어 있어요' && (await stored()).changes['2027-01-03'] === 'O';
    await check('빈 첫 화면');
    await btn('달력 보기').click();
    await btn('1월 1일').click();
    ok.freePaint = (await stored()).changes['2027-01-01'] === 'D' && (await btn('1월 2일 미정', true).count()) === 1;
    await p.goBack();
    await home();
    ok.freeHome = (await flat('.now h1')).includes('주간');

    await btn('상대 쉬는 날 고치기').click();
    await p.locator('.seg label', { hasText: '교대근무' }).click();
    ok.shiftGuard = await btn('같이 쉬는 날 찾기').isDisabled();
    for (const k of ['주간', '야간', '쉼']) await btn(`${k} 더하기`).click();
    await btn('1째 날 주간').click();
    await check('상대 쉬는 날(교대)');
    await btn('같이 쉬는 날 찾기').click();
    await home();
    ok.shiftMate = (await flat('.shared .line')) === '1월 3일 일요일 2일 뒤' && (await p.locator('.shared .line').count()) === 1;
    await btn('상대 쉬는 날 고치기').click();
    await btn('같이 쉬는 날 그만 보기').click();
    await home();
    ok.mateOff = (await stored()).mate === null;

    await p.evaluate((k) => localStorage.setItem(k, '{'), KEY);
    await p.reload({ waitUntil: 'domcontentloaded' });
    ok.broken = (await flat('.toast')).includes('읽지 못해');
  } catch (e) {
    errors.push(`흐름 멈춤: ${e.message.split('\n').slice(0, 12).join(' ')}`);
    ok.finished = false;
  }
  await c.close();
  return { cfg: cfg.id, rows, ok, errors };
}
const report = await Promise.all(CONFIGS.map(run));
await b.close();
server.kill();
printReport(report, {
  preset: '순서 고르기', pickToday: '오늘 자리', nameCut: '이름 네 글자', save: '저장', working: '야간 근무 중', tomorrow: '내일 근무', nextOff: '다음 쉬는 날', midnight: '자정 넘긴 야간', offDay: '아침 퇴근 뒤 휴무',
  mateGuard: '빈 요일 막기', shared: '같이 쉬는 날', month: '달력', see: '보기만', paint: '바꾼 날 칠하기', undo: '원래대로', february: '달 넘기기', copy: '글 복사', backNav: '휴대폰 뒤로', keepIdx: '오늘 자리 유지', clampIdx: '순서 줄이기', addKind: '근무 더하기',
  free: '순서 없음', freePaint: '직접 칠하기', freeHome: '칠한 오늘', shiftGuard: '빈 순서 막기', shiftMate: '교대 상대', mateOff: '상대 빼기', broken: '깨진 저장값', finished: '끝까지 진행',
});
