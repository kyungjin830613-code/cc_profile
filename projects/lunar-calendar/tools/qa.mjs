// 스스로 QA: app 폴더에서 `npm run build` 후, projects/lunar-calendar 에서 `node tools/qa.mjs`
// 시계를 '2026-12-25(금) 오전 9시'(음력 11월 17일, 그 화면 설정의 시간대 기준)로 멈추고 돌린다. 화면 설정 5가지를 동시에 돌린다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('큰글씨 음력달력');
const b = await chromium.launch();
const KEY = 'keun-eumnyeok-dallyeok.v1';
const OFFSET = { 'Asia/Seoul': '+09:00', 'America/Los_Angeles': '-08:00' };
const at = (cfg, local) => new Date(`${local}:00${OFFSET[cfg.tz ?? 'Asia/Seoul']}`);
let clipLock = Promise.resolve(); // 클립보드는 컴퓨터에 하나라 차례로 쓴다

async function run(cfg) {
  const { c, p, errors } = await openPage(b, cfg);
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.clock.setFixedTime(at(cfg, '2026-12-25T09:00'));
  const rows = [];
  const ok = {};
  const check = async (screen, pg = p) => { await wait(350); rows.push({ screen, ...(await pg.evaluate(measure)) }); };
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const text = (sel) => p.locator(sel).first().innerText();
  const flat = async (sel) => (await text(sel)).replace(/\s+/g, ' ');
  const done = () => btn('다 했어요').click();
  try {
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.today');
    ok.today = (await flat('.lunar')) === '11월 17일' && (await text('.solar')) === '12월 25일 금요일' && (await p.locator('.moon').getAttribute('aria-label')) === '조금씩 기우는 달';
    ok.term = (await flat('.card:has-text("다음 절기")')).includes('다음 절기 소한 1월 5일 화요일 11일 남음');
    await check('첫 화면(빈 상태)');

    await btn('우리 동네 장날 넣기').click();
    ok.marketGuard = await btn('넣기', true).isDisabled();
    await btn('5·10').click();
    ok.marketDays = (await text('.answer')).startsWith('5일, 10일, 15일, 20일, 25일, 30일');
    await check('장날 고르기');
    await p.locator('#mk-name').fill('역전 큰장');
    await btn('넣기', true).click();
    await btn('2·7').click();
    await btn('넣기', true).click();
    await btn('1·6').click();
    await btn('넣기', true).click();
    ok.marketMax = (await stored()).markets.length === 3 && (await p.locator('.ends').count()) === 0;
    await check('장날 3곳');
    await btn('우리 동네 장 지우기').first().click();
    ok.askOnce = (await stored()).markets.length === 3;
    await btn('한 번 더 누르면').click();
    ok.marketRemove = (await stored()).markets.map((x) => x.end).join() === '0,1';
    await done();
    await p.waitForSelector('.today');
    ok.marketToday = (await flat('.line.hot')).includes('역전 큰장') && (await flat('.line.hot')).includes('오늘 장날');

    await btn('음력 제사·생일 넣기').click();
    await p.locator('#fam-name').fill('할아버지 제사');
    await p.locator('#fam-m').selectOption('11');
    await p.locator('#fam-d').selectOption('20');
    ok.preview = (await flat('.answer')).includes('2026년 12월 28일 월요일');
    await check('집안 날 넣기');
    await btn('넣기', true).click();
    await p.locator('.seg label', { hasText: '생일' }).click();
    await p.locator('#fam-m').selectOption('8');
    await p.locator('#fam-d').selectOption('15');
    await btn('넣기', true).click();
    let st = await stored();
    ok.family = st.family.length === 2 && st.family[1].name === '생일' && st.family[1].kind === 'birth';
    ok.toast = (await text('.toast')).includes('2027년 9월 15일');
    await check('집안 날 목록');
    await p.goBack();
    await p.waitForSelector('.today');
    ok.backNav = (await flat('.card:has-text("집안 날")')).includes('할아버지 제사 음력 11월 20일 · 12월 28일 월요일 3일 남음');
    await check('첫 화면(채운 상태)');

    let release;
    const prev = clipLock;
    clipLock = new Promise((r) => (release = r));
    await prev;
    try {
      await p.bringToFront();
      await btn('가족에게 보낼 글 복사').click();
      await wait(150);
      const clip = (await p.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
      ok.copy = clip === '[우리 집 음력 날짜]\n할아버지 제사 · 음력 11월 20일 → 2026년 12월 28일 월요일\n생일 · 음력 8월 15일 → 2027년 9월 15일 수요일';
    } finally { release(); }

    await btn('12월 28일, 음력 11월 20일').click();
    ok.calPick = (await flat('.detail')).includes('할아버지 제사');
    ok.calLabel = (await p.locator('.cell.now').getAttribute('aria-label')) === '12월 25일, 음력 11월 17일, 장날';
    await btn('다음 달').click();
    await btn('다음 달').click();
    await btn('2월 7일, 음력 1월 1일, 설날').click();
    ok.seollal = (await flat('.cal h2')) === '2027년 2월' && (await flat('.detail')).includes('설날');
    await check('달력(2027년 2월)');

    await btn('음력·양력 바꿔 보기').click();
    await p.locator('#fd-y').selectOption('1965');
    await p.locator('#fd-m').selectOption('2');
    await p.locator('#fd-d').selectOption('2');
    ok.toLunar = (await flat('.answer.big')).includes('1965년 1월 1일');
    await check('양력 → 음력');
    await p.locator('.seg label', { hasText: '음력 → 양력' }).click();
    await p.locator('#fd-y').selectOption('2025');
    await p.locator('#fd-m').selectOption('6');
    await p.locator('#fd-d').selectOption('1');
    ok.toSolar = (await flat('.answer.big')).includes('2025년 6월 25일');
    await p.getByRole('checkbox', { name: '윤6월' }).click();
    ok.leap = (await flat('.answer.big')).includes('2025년 7월 25일');
    await check('음력 → 양력(윤달)');
    await btn('이 음력 날을 생일로 넣기').click();
    st = await stored();
    ok.findAdd = st.family.length === 3 && st.family[2].m === 6 && st.family[2].d === 1;
    await done();

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.line.hot');
    ok.restore = (await stored()).family.length === 3 && (await p.locator('.dot-f').count()) >= 2;
    // 다음 날 자정이 지나면 오늘이 바뀐다(1분마다 새로 읽는 대신 다시 여는 것으로 확인)
    await c.clock.setFixedTime(at(cfg, '2027-02-07T00:05'));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.today');
    ok.nextDay = (await flat('.lunar')) === '1월 1일' && (await flat('.today .chips')).includes('설날');
    await check('설날 아침');
    await p.evaluate((k) => localStorage.setItem(k, '{'), KEY);
    await p.reload({ waitUntil: 'domcontentloaded' });
    ok.broken = (await text('.toast')).includes('읽지 못해');
  } catch (e) {
    errors.push(`흐름 멈춤: ${e.message.split('\n')[0]}`);
    ok.finished = false;
  }
  await c.close();
  return { cfg: cfg.id, rows, ok, errors };
}
const report = await Promise.all(CONFIGS.map(run));
await b.close();
server.kill();
printReport(report, {
  today: '오늘 음력·달', term: '다음 절기', marketGuard: '장날 안 고르면 막기', marketDays: '장날 풀이', marketMax: '장 3곳까지', askOnce: '지우기 한 번은 안 지움', marketRemove: '장 지우기', marketToday: '오늘 장날',
  preview: '다가오는 날', family: '집안 날 넣기', toast: '넣은 뒤 알림', backNav: '휴대폰 뒤로', copy: '글 복사', calPick: '달력 칸 누르기', calLabel: '달력 칸 이름', seollal: '설날', toLunar: '양력→음력', toSolar: '음력→양력', leap: '윤달',
  findAdd: '찾은 날 넣기', restore: '새로고침 복원', nextDay: '날짜 바뀜', broken: '깨진 저장값', finished: '끝까지 진행',
});
