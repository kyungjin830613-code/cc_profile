// 스스로 QA: app 폴더에서 `npm run build` 후, projects/led-board 에서 `node tools/qa.mjs`
// 흐름: 첫 실행(기본 문구·가로로 보기 켜짐) → 문구 60자 제한 → 지우기(켜기 버튼 막힘) → 바로 쓰는 문구 → 즐겨찾기
//   → 글자색 → 흰 바탕(안 보이는 색 막힘·자동 바꿈) → 멈춤(속도 숨김) → 크기 → 깜빡임 → 전광판 켜기(최근에 남음)
//   → 전광판 버튼(돌리기·멈춤/흐르기·3초 뒤 숨김) → 휴대폰 뒤로 = 만들기 → 다시 켜서 [닫기] → 새로고침 복원 → 최근 비우기
// 화면 설정 5가지(qa-common.mjs)마다 화면을 재고(넘침·잘림·44px·겹침·대비), 콘솔 오류를 모은다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('손 전광판');
const b = await chromium.launch();
const report = [];
for (const cfg of CONFIGS) {
  const { c, p, errors } = await openPage(b, cfg);
  const rows = [];
  const check = async (screen) => {
    await wait(350);
    rows.push({ screen, ...(await p.evaluate(measure)) });
  };
  const ok = {};
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const input = p.locator('#led-text');
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('son-jeonkwangpan.v1') || '{}'));

  await p.goto(URL);
  await p.waitForSelector('.preview .led-text');
  await check('첫 화면');
  ok.first = (await input.inputValue()) === '여기예요!' && (await p.getByRole('switch', { name: '가로로 보기' }).getAttribute('aria-checked')) === 'true';
  await input.fill('가'.repeat(70));
  ok.limit = [...(await input.inputValue())].length === 60 && (await p.locator('.count').textContent()) === '60/60';
  await btn('지우기', true).click();
  ok.emptyBlocked = (await btn('전광판 켜기').isDisabled()) && (await p.locator('.preview .led-text').textContent()) === '문구를 써 주세요';
  await check('빈 문구');
  await btn('앵콜!', true).click();
  ok.phrase = (await input.inputValue()) === '앵콜!';
  await btn('즐겨찾기', true).click();
  await p.waitForSelector('.toast');
  ok.star = (await p.locator('.card', { hasText: '즐겨찾기' }).locator('.phrase', { hasText: '앵콜!' }).count()) >= 1 && (await btn('즐겨찾기 됨').count()) === 1;
  await check('즐겨찾기 넣음');
  await p.getByRole('radio', { name: '분홍', exact: true }).click();
  ok.color = (await p.getByRole('radio', { name: '분홍', exact: true }).getAttribute('aria-checked')) === 'true';
  // 흰 바탕: 분홍은 흰 바탕에서 3:1이 안 되므로 읽히는 색으로 바뀌고, 흰 글자는 막힌다
  await p.getByRole('radio', { name: '흰색', exact: true }).filter({ has: p.locator('.bg-chip') }).click();
  const st1 = await stored();
  ok.whiteBg = st1.bg === 'white' && st1.color !== 'white' && (await p.getByRole('radio', { name: /흰색\(이 바탕에서는 안 보여요\)/ }).isDisabled());
  await check('흰 바탕');
  await p.getByRole('radio', { name: '검정', exact: true }).click();
  await p.getByText('멈춤', { exact: true }).first().click();
  ok.still = (await p.getByText('빠르게', { exact: true }).count()) === 0 && (await p.locator('.preview .led-text.still').count()) === 1;
  await p.getByText('흐르기', { exact: true }).first().click();
  await p.getByText('아주 크게', { exact: true }).first().click();
  ok.size = (await stored()).size === 'xl';
  await p.getByRole('switch', { name: '깜빡임' }).click();
  ok.blink = (await p.locator('.preview .stage.blink').count()) === 1;
  await p.getByRole('switch', { name: '깜빡임' }).click();
  await check('모양 고름');
  // 전광판 켜기
  await btn('전광판 켜기').click();
  await p.waitForSelector('.show .led-text');
  ok.show = (await p.locator('.show-bar.on').count()) === 1 && (await stored()).recent[0] === '앵콜!';
  await check('전광판(버튼 보임)');
  await btn('세로로', true).click();
  ok.turnToggle = (await stored()).turn === false && (await btn('가로로', true).count()) === 1;
  await btn('멈춤', true).click();
  ok.modeToggle = (await p.locator('.show .led-text.still').count()) === 1;
  await wait(3300);
  ok.barHides = (await p.locator('.show-bar.on').count()) === 0;
  await check('전광판(세로·멈춤)');
  await btn('전광판 버튼 보이기').click();
  ok.barShows = (await p.locator('.show-bar.on').count()) === 1;
  // 휴대폰 뒤로 → 만들기
  await p.goBack();
  await p.waitForSelector('.preview');
  ok.back = (await p.locator('.show').count()) === 0;
  // 다시 켜서 [닫기]
  await btn('전광판 켜기').click();
  await p.waitForSelector('.show');
  await btn('닫기', true).click();
  await p.waitForSelector('.preview');
  ok.close = (await p.locator('.show').count()) === 0 && (await p.evaluate(() => history.state)) === null;
  // 새 문구 → 켜기 → 최근에 두 개
  await input.fill('3번 출구로 와');
  await btn('전광판 켜기').click();
  await p.waitForSelector('.show');
  await p.goBack();
  await p.waitForSelector('.preview');
  ok.recent = (await p.locator('.card', { hasText: '최근' }).locator('.phrase', { hasText: '3번 출구로 와' }).count()) === 1;
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.preview .led-text');
  const st2 = await stored();
  ok.restore = (await input.inputValue()) === '3번 출구로 와' && st2.size === 'xl' && st2.mode === 'still' && st2.turn === false && st2.stars[0] === '앵콜!';
  await check('새로고침 뒤');
  await btn('비우기', true).click();
  ok.clearRecent = (await stored()).recent.length === 0 && (await p.locator('.card', { hasText: '즐겨찾기' }).count()) >= 1;
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}
await b.close();
server.kill();

const LABEL = { first: '첫 화면 기본값', limit: '문구 60자', emptyBlocked: '빈 문구면 켜기 막힘', phrase: '바로 쓰는 문구', star: '즐겨찾기', color: '글자색', whiteBg: '흰 바탕 색 막힘·자동 바꿈', still: '멈춤(속도 숨김)', size: '크기', blink: '깜빡임', show: '전광판 켜기·최근', turnToggle: '돌리기', modeToggle: '멈춤/흐르기', barHides: '버튼 3초 뒤 숨김', barShows: '누르면 버튼', back: '휴대폰 뒤로', close: '닫기', recent: '최근 문구', restore: '새로고침 복원', clearRecent: '최근 비우기' };
printReport(report, LABEL);
process.exit(0);
