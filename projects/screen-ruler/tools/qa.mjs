// 스스로 QA: app 폴더에서 `npm run build` 후, projects/screen-ruler 에서 `node tools/qa.mjs`
// 흐름: 첫 실행(맞추기 안내·0cm) → 끌어서 재기 → − + 0.5mm → 키보드 화살표 → inch 바꾸기 → 이어 재기(합계) → 비우기
//   → 화면 맞추기(안내 단추) → 동전 고르기 → + 조절 → 휴대폰 뒤로 = 자(값 안 바뀜) → 다시 맞추기 → 카드·다 맞췄어요(저장·안내 사라짐)
//   → 그만두기 → 새로고침 복원 → 깨진 저장값
// 화면 설정 5가지(qa-common.mjs)마다 화면을 재고(넘침·잘림·44px·겹침·대비), 콘솔 오류를 모은다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('화면 자');
const b = await chromium.launch();
const report = [];
const KEY = 'hwamyeon-ja.v1';
for (const cfg of CONFIGS) {
  const { c, p, errors } = await openPage(b, cfg);
  const rows = [];
  const check = async (screen) => {
    await wait(350);
    rows.push({ screen, ...(await p.evaluate(measure)) });
  };
  const ok = {};
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const len = () => p.locator('.len').textContent();
  const now = async () => Number(await p.locator('.ruler').getAttribute('aria-valuenow'));
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const rulerTop = async () => (await p.locator('.ruler').boundingBox()).y;

  await p.goto(URL);
  await p.waitForSelector('.ruler .ticks text');
  await check('첫 화면');
  ok.first = (await len()) === '0.0 cm' && (await p.locator('.calib-nudge').count()) === 1 && (await btn('이어 재기').isDisabled());
  // 끌어서 재기: 자 맨 위에서 63px(= 기본 6.3px/mm에서 10mm)
  const top = await rulerTop();
  await p.mouse.move(150, top + 20);
  await p.mouse.down();
  await p.mouse.move(150, top + 40, { steps: 3 });
  await p.mouse.move(150, top + 63, { steps: 3 });
  await p.mouse.up();
  ok.drag = (await now()) === 10 && (await len()) === '1.0 cm';
  await check('끌어서 잼');
  await btn('0.5mm 늘리기').click();
  await btn('0.5mm 늘리기').click();
  await btn('0.5mm 줄이기').click();
  ok.step = (await now()) === 10.5;
  await p.locator('.ruler').focus();
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Shift+ArrowDown');
  ok.keys = (await now()) === 21.5;
  await p.getByText('inch', { exact: true }).last().click();
  ok.unit = (await len()) === '0.85 in' && (await stored()).unit === 'in' && (await p.locator('.unit-tag').textContent()) === 'inch';
  await p.getByText('cm', { exact: true }).last().click();
  // 이어 재기: 21.5 + 10 = 31.5mm
  await btn('이어 재기').click();
  ok.segAdd = (await now()) === 0 && (await len()) === '2.2 cm' && (await p.locator('.readout small').textContent()).includes('1조각');
  await p.mouse.click(150, (await rulerTop()) + 63);
  ok.segTotal = (await len()) === '3.2 cm';
  await check('이어 재기');
  await btn('비우기', true).click();
  ok.segClear = (await p.locator('.seg-row').count()) === 0 && (await len()) === '0.0 cm';
  // 화면 맞추기
  await p.locator('.calib-nudge').click();
  await p.waitForSelector('.stage-calib');
  ok.calibOpen = (await p.locator('.card-ref').count()) === 1;
  await check('맞추기(카드)');
  await p.getByText('500원 동전', { exact: true }).last().click();
  const w0 = (await p.locator('.coin-ref').boundingBox()).width;
  await btn('크게', true).click();
  await btn('크게', true).click();
  const w1 = (await p.locator('.coin-ref').boundingBox()).width;
  ok.coin = w1 > w0 && Math.abs(w0 - 26.5 * 6.3) < 1.5;
  await check('맞추기(동전)');
  // 휴대폰 뒤로 = 저장 안 하고 자로
  await p.goBack();
  await p.waitForSelector('.ruler');
  ok.back = (await stored()).calibrated === false && (await p.locator('.calib-nudge').count()) === 1;
  // 다시 맞추기 → 카드 → 작게 3번 → 다 맞췄어요
  await btn('화면 맞추기', true).click();
  await p.waitForSelector('.stage-calib');
  await btn('작게', true).click();
  await btn('작게', true).click();
  await btn('작게', true).click();
  const cw = (await p.locator('.card-ref').boundingBox()).width;
  await btn('다 맞췄어요').click();
  await p.waitForSelector('.ruler');
  const st = await stored();
  ok.calibSave = st.calibrated === true && st.ref === 'card' && Math.abs(st.ppm - cw / 53.98) < 0.02 && (await p.locator('.calib-nudge').count()) === 0 && (await p.evaluate(() => history.state)) === null;
  await p.waitForSelector('.toast');
  ok.toast = (await p.locator('.toast').textContent()).includes('맞췄어요');
  await check('맞춘 뒤 자');
  // 맞춘 값으로 재기: 10mm = ppm*10 px
  await p.mouse.click(150, (await rulerTop()) + st.ppm * 10 + 0.4);
  ok.useCalib = (await now()) === 10;
  // 그만두기
  await btn('화면 다시 맞추기', true).click();
  await p.waitForSelector('.stage-calib');
  await btn('크게', true).click();
  await btn('그만두기', true).click();
  await p.waitForSelector('.ruler');
  ok.cancel = Math.abs((await stored()).ppm - st.ppm) < 1e-9;
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.ruler .ticks text');
  ok.restore = (await p.locator('.calib-nudge').count()) === 0 && (await btn('화면 다시 맞추기', true).count()) === 1;
  // 깨진 저장값
  await p.evaluate((k) => localStorage.setItem(k, '{broken'), KEY);
  await p.reload();
  await p.waitForSelector('.toast');
  ok.broken = (await p.locator('.calib-nudge').count()) === 1;
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}
await b.close();
server.kill();

const LABEL = { first: '첫 화면(맞추기 안내·0cm)', drag: '끌어서 재기', step: '− + 0.5mm', keys: '키보드 화살표', unit: 'inch 바꾸기', segAdd: '이어 재기', segTotal: '이어 재기 합계', segClear: '이어 재기 비우기', calibOpen: '맞추기 열기', coin: '동전 크기 조절', back: '휴대폰 뒤로(저장 안 함)', calibSave: '다 맞췄어요(저장)', toast: '맞춤 안내', useCalib: '맞춘 값으로 재기', cancel: '그만두기', restore: '새로고침 복원', broken: '깨진 저장값' };
printReport(report, LABEL);
process.exit(0);
