// 스스로 QA: app 폴더에서 `npm run build` 후, projects/next-shuttle 에서 `node tools/qa.mjs`
// 시계를 2027-01-13(수) 저녁부터(그 화면 설정의 시간대 기준) 멈추고 돌린다. 화면 설정 5가지를 동시에 돌린다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('다음 셔틀');
const b = await chromium.launch();
const KEY = 'daeum-shuttle.v1';
const OFFSET = { 'Asia/Seoul': '+09:00', 'America/Los_Angeles': '-08:00' };
const at = (cfg, local) => new Date(`${local}${OFFSET[cfg.tz ?? 'Asia/Seoul']}`);
let clipLock = Promise.resolve(); // 클립보드는 컴퓨터에 하나라 차례로 쓴다

async function run(cfg) {
  const { c, p, errors } = await openPage(b, cfg);
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.clock.setFixedTime(at(cfg, '2027-01-13T18:18:00'));
  const rows = [];
  const ok = {};
  const check = async (screen) => { await wait(350); rows.push({ screen, ...(await p.evaluate(measure)) }); };
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const seg = (sel, text) => p.locator(`${sel} .seg label`, { hasText: text }).click();
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const flat = async (sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
  const home = () => btn('하루 시각표 보기').waitFor();
  const reload = async (time) => { await c.clock.setFixedTime(at(cfg, time)); await p.reload({ waitUntil: 'domcontentloaded' }); await home(); };
  const area = p.locator('textarea');
  try {
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await btn('시각표 넣기').waitFor();
    await check('처음 화면');
    await btn('시각표 넣기').click();
    ok.emptyGuard = await btn('저장하기').isDisabled();
    await check('시각표 넣기(빈 칸)');
    await p.locator('#name').fill('우리 회사 통근 셔틀버스');
    ok.nameCut = (await p.locator('#name').inputValue()) === '우리 회사 통근 셔틀버';
    await p.locator('#name').fill('퇴근 셔틀');
    await btn('1분 늘리기').click();
    await btn('1분 늘리기').click();
    await p.locator('.seg label', { hasText: '오후' }).click();
    await area.fill('[3번 셔틀 평일 시각표]\n18시 00 30\n19:10 101 19:40\n23:50 00:20');
    ok.parse = (await flat('.answer')) === '6대 · 첫차 18:00 · 막차 00:20';
    ok.badWarn = (await flat('.warn')) === '시각으로 읽지 못했어요: 101';
    await check('시각표 넣기(못 읽은 숫자)');
    await area.fill('1:10 18:30');
    ok.pmWarn = (await flat('.warn')).includes('새벽 1~3시');
    await area.fill('18시 00 30\n19:10 19:40\n23:50 00:20');
    ok.warnGone = (await p.locator('.warn').count()) === 0;
    await seg('.times', '토요일');
    await btn('평일과 똑같이 넣기').click();
    ok.same = (await flat('.answer')).startsWith('6대');
    await btn('저장하기').click();
    await home();
    let s = await stored();
    ok.save = s.lines.length === 1 && s.lines[0].walk === 7 && s.lines[0].when === 'pm' && s.lines[0].tables.sat.length === 6 && s.lines[0].tables.sun.length === 0 && s.lines[0].tables.wd[5] === 1460;
    ok.leave = (await flat('.now h1')) === '5분 뒤에 나가세요' && (await flat('.now-sub')) === '18:30 차 · 걸어서 7분 · 출발까지 12분';
    ok.then = (await flat('.then')) === '그다음 19:10 · 19:40 막차 00:20';
    await check('첫 화면');

    await reload('2027-01-13T18:23:00');
    ok.goNow = (await flat('.now h1')) === '지금 나가세요';
    await reload('2027-01-13T18:23:20');
    ok.late = (await flat('.now h1')) === '39분 뒤에 나가세요' && (await flat('.late')).startsWith('18:30 차는');
    await check('늦은 차 안내');
    await reload('2027-01-14T00:05:00');
    ok.midnight = (await flat('.now h1')) === '8분 뒤에 나가세요' && (await flat('.now-sub')).startsWith('00:20 막차') && (await p.getByText('1월 13일 수요일 시각표').count()) === 1;
    await check('자정 넘긴 막차');
    await reload('2027-01-14T00:30:00');
    ok.over = (await flat('.now h1')) === '오늘 차는 끝났어요' && (await flat('.now-sub')) === '다음 첫차는 내일 18:00';

    await reload('2027-01-15T18:18:00');
    await seg('.page', '일·공휴일');
    ok.holiday = (await flat('.now h1')) === '오늘은 다니지 않아요' && (await flat('.now-sub')) === '다음 첫차는 내일 18:00' && (await stored()).override.type === 'sun';
    await check('공휴일로 바꾼 날');
    await reload('2027-01-18T10:00:00');
    ok.holidayOneDay = (await flat('.now h1')) === '7시간 53분 뒤에 나가세요';

    await btn('다른 차 넣기').click();
    await p.locator('#name').fill('출근 셔틀');
    for (let i = 0; i < 5; i++) await btn('1분 줄이기').click();
    ok.walkZero = (await flat('.walk b')) === '안 걸어요' && (await btn('1분 줄이기').isDisabled());
    await p.locator('.seg label', { hasText: '오전' }).click();
    await btn('몇 분마다 오는 차예요').click();
    await p.locator('#from').fill('07:00');
    await p.locator('#to').fill('06:00');
    ok.fillGuard = await btn('막차가 첫차보다 일러요').isDisabled();
    await p.locator('#to').fill('11:00');
    await p.locator('#gap').selectOption('30');
    await check('간격으로 채우기');
    await btn('9대 더하기').click();
    ok.fill = (await flat('.answer')) === '9대 · 첫차 07:00 · 막차 11:00';
    await btn('저장하기').click();
    await home();
    ok.morning = (await flat('.now-line')) === '출근 셔틀' && (await flat('.now h1')) === '지금 출발해요' && (await flat('.others .row')) === '퇴근 셔틀 18:00 차 7시간 53분 뒤 나가기';
    await check('첫 화면(차 2대, 오전)');
    await reload('2027-01-18T18:18:00');
    ok.evening = (await flat('.now-line')) === '퇴근 셔틀' && (await flat('.others .row')) === '출근 셔틀 내일 첫차 07:00 끝';

    await btn('하루 시각표 보기').click();
    await p.waitForSelector('.hours');
    ok.table = (await flat('.top .hint')) === '하루 6대 · 첫차 18:00 · 막차 00:20' && (await flat('.mins .next')) === '30' && (await p.locator('.mins .past').count()) === 1;
    await check('하루 시각표');
    let release;
    const prev = clipLock;
    clipLock = new Promise((r) => (release = r));
    await prev;
    let clip = '';
    try {
      await p.bringToFront();
      await btn('평일 시각표 복사').click();
      await p.waitForSelector('.toast');
      clip = (await p.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    } finally { release(); }
    ok.copy = clip === '[퇴근 셔틀 평일 시각표]\n18:00 18:30\n19:10 19:40\n23:50\n00:20';
    await seg('.table', '일·공휴일');
    ok.emptyTable = (await btn('일·공휴일 시각표 복사').isDisabled()) && (await p.locator('.hours').count()) === 0;
    await check('빈 시각표');

    await btn('시각표·걷는 시간 고치기').click();
    await seg('.times', '일·공휴일');
    await area.fill(clip);
    ok.paste = (await flat('.answer')) === '6대 · 첫차 18:00 · 막차 00:20' && (await p.locator('.warn').count()) === 0;
    await check('시각표 고치기');
    await p.goBack();
    await p.waitForSelector('.table');
    ok.backToTable = (await flat('.top h1')) === '퇴근 셔틀' && (await stored()).lines[0].tables.sun.length === 0;
    await p.goBack();
    await home();
    ok.backHome = true;

    await btn('하루 시각표 보기').click();
    await btn('시각표·걷는 시간 고치기').click();
    await btn('이 차 지우기').click();
    ok.askDelete = (await stored()).lines.length === 2;
    await btn('한 번 더 누르면 지워져요').click();
    await home();
    ok.delete = (await stored()).lines.length === 1 && (await flat('.now h1')) === '오늘 차는 끝났어요';

    await p.evaluate((k) => localStorage.setItem(k, '{'), KEY);
    await p.reload({ waitUntil: 'domcontentloaded' });
    ok.broken = (await flat('.toast')).includes('읽지 못했어요') && (await p.evaluate((k) => localStorage.getItem(k), KEY)) === '{';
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
  emptyGuard: '빈 저장 막기', nameCut: '이름 열두 글자', parse: '글 읽기', badWarn: '못 읽은 숫자 안내', pmWarn: '오후 확인 안내', warnGone: '안내 사라짐', same: '평일과 똑같이', save: '저장', leave: '나갈 시각', then: '그다음·막차', goNow: '지금 나가기', late: '늦은 차', midnight: '자정 넘긴 막차', over: '운행 끝',
  holiday: '공휴일로 바꾸기', holidayOneDay: '하루만 바뀜', walkZero: '걷기 0분', fillGuard: '거꾸로 막기', fill: '간격 채우기', morning: '오전엔 가는 편', evening: '오후엔 오는 편', table: '하루 시각표', copy: '글 복사', emptyTable: '빈 시각표', paste: '복사한 글 붙여 넣기',
  backToTable: '뒤로(고치기→시각표)', backHome: '뒤로(시각표→첫 화면)', askDelete: '지우기 확인', delete: '지우기', broken: '깨진 저장값', finished: '끝까지 진행',
});
