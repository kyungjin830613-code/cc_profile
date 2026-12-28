// 스스로 QA: app 폴더에서 `npm run build` 후, projects/knit-row 에서 `node tools/qa.mjs`
// 시계를 '2026-12-28(월) 오후 8시'(그 화면 설정의 시간대 기준)로 멈추고 돌린다. 화면 설정 5가지를 동시에 돌린다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('뜨개 단수 카운터');
const b = await chromium.launch();
const KEY = 'tteugae-dansu.v1';
const OFFSET = { 'Asia/Seoul': '+09:00', 'America/Los_Angeles': '-08:00' };
const at = (cfg, local) => new Date(`${local}:00${OFFSET[cfg.tz ?? 'Asia/Seoul']}`);
let clipLock = Promise.resolve(); // 클립보드는 컴퓨터에 하나라 차례로 쓴다

async function run(cfg) {
  const { c, p, errors } = await openPage(b, cfg);
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.clock.setFixedTime(at(cfg, '2026-12-28T20:00'));
  const rows = [];
  const ok = {};
  const check = async (screen) => { await wait(350); rows.push({ screen, ...(await p.evaluate(measure)) }); };
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const proj = async (i = 0) => (await stored()).projects[i];
  const flat = async (sel) => (await p.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
  const knit = async (n) => { for (let i = 0; i < n; i++) await btn('한 단 떴어요').click(); };
  const cell = async (x, y, w, h) => { const r = await p.locator('.chart.paint').boundingBox(); return [r.x + (r.width * (x + 0.5)) / w, r.y + (r.height * (y + 0.5)) / h]; };
  try {
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await btn('첫 작품 만들기').waitFor();
    await check('처음 화면');
    await btn('첫 작품 만들기').click();
    ok.memoGuard = await btn('할 일 더하기').isDisabled();
    await p.locator('#p-name').fill('겨울 목도리');
    await p.locator('#p-row').fill('6단');
    await p.locator('#p-target').fill('24');
    await p.locator('#p-repeat').fill('8');
    await p.locator('#m-text').fill('양쪽 코 늘리기');
    await p.locator('#m-start').fill('8');
    await p.locator('#m-every').fill('8');
    await btn('할 일 더하기').click();
    ok.memo = (await flat('.line')).includes('양쪽 코 늘리기 8단부터 8단마다');
    await check('작품 만들기');
    await btn('이 작품 시작하기').click();
    await p.waitForSelector('.count');
    let s = await proj();
    ok.create = s.row === 6 && s.target === 24 && s.repeat === 8 && s.memos.length === 1 && Object.keys(s.log).length === 0;
    ok.next = (await flat('.next')).includes('이제 7단 무늬 8단 중 7째 겉면 1단 뒤 8단에서 양쪽 코 늘리기');
    await check('이어 뜨기');

    await knit(1);
    ok.due = (await flat('.next.due .todo')) === '양쪽 코 늘리기' && (await flat('.facts')).includes('안면');
    await check('할 일이 있는 단');
    await knit(1);
    ok.wrap = (await flat('.facts')).includes('8단 중 1째') && (await flat('.count')) === '8 단 떴어요';
    await btn('한 단 풀기').click();
    s = await proj();
    ok.rip = s.row === 7 && s.log['2026-12-28'] === 1;
    await knit(4);
    ok.week = (await p.locator('.week li.today').getAttribute('aria-label')) === '월요일 5단' && (await flat('.side')) === '1일 떴어요';
    ok.estimate = (await flat('.answer')).startsWith('3일 더 뜨면 끝나요'); // 남은 13단 ÷ 5단

    let release;
    const prev = clipLock;
    clipLock = new Promise((r) => (release = r));
    await prev;
    try {
      await p.bringToFront();
      await btn('진행 글 복사').click();
      await wait(150);
      ok.copy = (await p.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n') === '[겨울 목도리]\n11단까지 떴어요 (목표 24단)\n오늘은 5단 떴어요';
    } finally { release(); }

    await btn('배색 도안 칠하기').click();
    ok.chartGuard = await btn('이 도안으로 뜨기').isDisabled();
    await btn('너비 줄이기').click();
    await btn('너비 줄이기').click();
    for (let i = 0; i < 4; i++) await btn('높이 줄이기').click();
    await p.locator('.chart.paint').scrollIntoViewIfNeeded();
    // 6코 4단: 맨 아래 줄(1단) 왼쪽 세 칸을 끌어 칠하고, 맨 위 왼쪽 칸은 칠했다 지운다
    const [x0, y0] = await cell(0, 3, 6, 4);
    const [x2] = await cell(2, 3, 6, 4);
    await p.mouse.move(x0, y0);
    await p.mouse.down();
    await p.mouse.move(x2, y0, { steps: 12 });
    await p.mouse.up();
    const [tx, ty] = await cell(0, 0, 6, 4);
    await p.mouse.click(tx, ty);
    ok.paint = (await p.locator('.chart.paint .c1').count()) === 4;
    await p.mouse.click(tx, ty);
    ok.erase = (await p.locator('.chart.paint .c1').count()) === 3;
    await check('배색 도안 칠하기');
    await btn('이 도안으로 뜨기').click();
    await p.waitForSelector('.count');
    ok.chartSave = (await proj()).chart.cells === '111000'.padEnd(24, '0');
    await knit(1); // 다음은 13단: 도안 1째 줄, 겉면
    ok.readFront = (await flat('.read')) === '도안 오른쪽부터 바탕 3 · 배색 3';
    await check('도안 보며 뜨기');
    await btn('배색 도안 고치기').click();
    await btn('하트').click();
    ok.sample = (await p.locator('.chart.paint').getAttribute('aria-label')) === '배색 도안 8코 8단';
    await p.goBack();
    await p.waitForSelector('.count');
    ok.backNav = (await proj()).chart.w === 6;

    await btn('작품 목록').click();
    await btn('새 작품 만들기').click();
    await p.locator('.seg label', { hasText: '둥글게' }).click();
    await btn('이 작품 시작하기').click();
    await p.waitForSelector('.count');
    s = await proj(1);
    ok.second = s.name === '작품 2' && s.shape === 'round' && (await btn('한 단 풀기').isDisabled()) && (await p.locator('.facts').count()) === 0;
    await btn('작품 목록').click();
    await check('작품 목록');
    await btn('작품 2 지우기').click();
    ok.askOnce = (await stored()).projects.length === 2;
    await btn('작품 2 한 번 더 누르면').click();
    ok.remove = (await stored()).projects.length === 1 && (await stored()).current === 'k1';
    await btn('겨울 목도리 이어 뜨기').click();
    await knit(12);
    ok.finish = (await flat('.toast')).includes('24단을 다 떴어요') && (await p.locator('.next').count()) === 0 && (await p.locator('.answer').count()) === 0;
    await check('다 뜬 작품');

    await btn('작품 고치기').click();
    await p.locator('#p-target').fill('60');
    await btn('고친 내용 저장').click();
    await c.clock.setFixedTime(at(cfg, '2026-12-30T00:05'));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.count');
    ok.resume = (await flat('.count')) === '24 단 떴어요' && (await flat('.now')).includes('2일 전에 떴어요') && (await p.locator('.week li.today').getAttribute('aria-label')) === '수요일 0단';
    await btn('배색 도안 고치기').click();
    await btn('배색 도안 지우기').click();
    await btn('배색 도안 한 번 더 누르면').click();
    ok.chartOff = (await proj()).chart === null;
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
  memoGuard: '빈 할 일 막기', memo: '할 일 더하기', create: '작품 만들기', next: '이제 뜰 단', due: '할 일 알림', wrap: '무늬 되풀이', rip: '한 단 풀기', week: '이번 주', estimate: '남은 날 어림', copy: '글 복사',
  chartGuard: '빈 도안 막기', paint: '끌어 칠하기', erase: '칸 지우기', chartSave: '도안 저장', readFront: '도안 읽기', sample: '견본', backNav: '휴대폰 뒤로', second: '둘째 작품(둥글게)', askOnce: '지우기 한 번은 안 지움', remove: '작품 지우기',
  finish: '목표 완성', resume: '이틀 뒤 이어 뜨기', chartOff: '도안 빼기', broken: '깨진 저장값', finished: '끝까지 진행',
});
