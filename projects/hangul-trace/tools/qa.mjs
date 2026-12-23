// 스스로 QA: app 폴더에서 `npm run build` 후, projects/hangul-trace 에서 `node tools/qa.mjs`
// 흐름: 첫 화면(ㄱ·다 썼어요 막힘) → 아무 데나 칠하기(선 밖) → 한 획 지우기·모두 지우기 → 아래쪽만 쓰기(조금 더)
//   → 글자대로 따라 쓰기(잘 썼어요·기록 1) → 다음 글자(안 쓴 글자로·칸 비움) → 크레용 색 → 연한 글자 끄기
//   → 이전·다음 화살표 → 모음 묶음 → 낱말 묶음(낱말 표시) → 써 본 글자(개수) → 칸 눌러 이동 → 휴대폰 뒤로
//   → 기록 지우기(두 번 누름) → 새로고침 복원 → 깨진 저장값
// 화면 설정 5가지(qa-common.mjs)마다 화면을 재고(넘침·잘림·44px·겹침·대비), 콘솔 오류를 모은다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('한글 따라쓰기');
const b = await chromium.launch();
const report = [];
const KEY = 'hangeul-ttarasseugi.v1';

/** 앱과 같은 방법으로 글자를 그려, 글자가 지나가는 가로 줄 조각(0~1 좌표)을 돌려준다(브라우저 안에서 실행) */
function glyphRuns([ch, rowsWanted]) {
  const S = 240;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.font = `700 ${Math.round(S * 0.74)}px "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(ch);
  const up = m.actualBoundingBoxAscent || S * 0.55;
  const down = m.actualBoundingBoxDescent || 0;
  ctx.fillText(ch, S / 2 + ((m.actualBoundingBoxLeft || 0) - (m.actualBoundingBoxRight || 0)) / 2, S / 2 + (up - down) / 2);
  const d = ctx.getImageData(0, 0, S, S).data;
  const runs = [];
  const rows = 30;
  for (let r = 0; r < rows; r++) {
    const y = Math.floor(((r + 0.5) * S) / rows);
    let start = -1;
    for (let x = 0; x <= S; x++) {
      const on = x < S && d[(y * S + x) * 4 + 3] > 128;
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        if (x - start > 2) runs.push([start / S, x / S, y / S]);
        start = -1;
      }
    }
  }
  return rowsWanted === 'part' ? runs.filter((r) => r[2] > 0.5) : runs;
}

for (const cfg of CONFIGS) {
  const { c, p, errors } = await openPage(b, cfg);
  const rows = [];
  const check = async (screen) => {
    await wait(350);
    rows.push({ screen, ...(await p.evaluate(measure)) });
  };
  const ok = {};
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });
  const stored = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const verdict = async () => ((await p.locator('.verdict').count()) ? p.locator('.verdict').getAttribute('class') : '');
  const padBox = async () => {
    await p.locator('.pad').scrollIntoViewIfNeeded();
    return p.locator('.pad-c.ink').boundingBox();
  };
  const drag = async (box, pts) => {
    await p.mouse.move(box.x + pts[0][0] * box.width, box.y + pts[0][1] * box.height);
    await p.mouse.down();
    for (const [x, y] of pts.slice(1)) await p.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps: 4 });
    await p.mouse.up();
  };
  const trace = async (ch, part = 'all') => {
    const runs = await p.evaluate(glyphRuns, [ch, part]);
    const box = await padBox();
    for (const [x0, x1, y] of runs) await drag(box, [[x0 + 0.01, y], [x1 - 0.01, y]]);
  };
  const strokes = async () => Number(((await p.locator('.pad-c.ink').getAttribute('aria-label')).match(/(\d+)획/) || [0, 0])[1]);

  await p.goto(URL);
  await p.waitForSelector('.pad-c.ink');
  await check('첫 화면');
  ok.first = (await p.locator('.chip.on').textContent()) === 'ㄱ' && (await btn('다 썼어요').isDisabled());
  // 아무 데나 칠하기 → 선 밖
  let box = await padBox();
  await drag(box, [[0.03, 0.03], [0.97, 0.03], [0.97, 0.97], [0.03, 0.97], [0.03, 0.1]]);
  await drag(box, [[0.1, 0.9], [0.9, 0.9]]);
  ok.drawn = (await strokes()) === 2 && !(await btn('다 썼어요').isDisabled());
  await btn('다 썼어요').click();
  ok.outside = (await verdict()).includes('outside');
  await check('선 밖');
  await btn('한 획 지우기', true).click();
  ok.undo = (await strokes()) === 1 && (await p.locator('.verdict').count()) === 0;
  await btn('모두 지우기', true).click();
  ok.clear = (await strokes()) === 0 && (await btn('다 썼어요').isDisabled());
  // 반만 쓰기 → 조금 더
  await trace('ㄱ', 'part');
  await btn('다 썼어요').click();
  ok.more = (await verdict()).includes('more');
  await btn('모두 지우기', true).click();
  // 글자대로 따라 쓰기 → 잘 썼어요
  await trace('ㄱ');
  await btn('다 썼어요').click();
  ok.good = (await verdict()).includes('good') && (await stored()).done['consonant:0'] === 1 && (await p.locator('.chip.done').count()) === 1 && (await p.locator('.progress b').textContent()) === '1개';
  await check('잘 썼어요');
  await btn('다음 글자').click();
  ok.next = (await p.locator('.chip.on').textContent()) === 'ㄴ' && (await strokes()) === 0 && (await p.locator('.verdict').count()) === 0;
  // 크레용 색·연한 글자
  await p.getByRole('radio', { name: '빨강' }).click();
  await p.getByRole('switch', { name: '연한 글자 보이기' }).click();
  const st1 = await stored();
  ok.options = st1.color === 'red' && st1.guide === false;
  await p.getByRole('switch', { name: '연한 글자 보이기' }).click();
  // 이전·다음
  await btn('앞 글자로').click();
  await btn('앞 글자로').click();
  ok.arrows = (await p.locator('.chip.on').textContent()) === 'ㅎ';
  await btn('뒤 글자로', true).click();
  ok.arrows = ok.arrows && (await p.locator('.chip.on').textContent()) === 'ㄱ';
  // 모음 묶음
  await p.getByText('모음', { exact: true }).last().click();
  ok.vowel = (await p.locator('.chip.on').textContent()) === 'ㅏ' && (await stored()).set === 'vowel';
  // 낱말 묶음
  await p.getByText('낱말', { exact: true }).last().click();
  ok.word = (await p.locator('.word').textContent()) === '엄마' && (await p.locator('.word .now').textContent()) === '엄';
  await btn('뒤 글자로', true).click();
  ok.word = ok.word && (await p.locator('.word .now').textContent()) === '마';
  await check('낱말');
  // 써 본 글자
  await btn('써 본 글자', true).click();
  await p.waitForSelector('.all-grid');
  ok.all = (await p.locator('.card', { hasText: '자음' }).locator('.count').textContent()) === '1/14' && (await p.locator('.all-cell.done').count()) === 1;
  await check('써 본 글자');
  await p.locator('.card', { hasText: '모음' }).getByRole('button', { name: /^ㅓ / }).click();
  await p.waitForSelector('.pad-c.ink');
  ok.jump = (await p.locator('.chip.on').textContent()) === 'ㅓ' && (await p.evaluate(() => history.state)) === null;
  // 휴대폰 뒤로
  await btn('써 본 글자', true).click();
  await p.waitForSelector('.all-grid');
  await p.goBack();
  await p.waitForSelector('.pad-c.ink');
  ok.back = (await p.locator('.all-grid').count()) === 0;
  // 새로고침 복원
  await p.reload();
  await p.waitForSelector('.pad-c.ink');
  ok.restore = (await p.locator('.chip.on').textContent()) === 'ㅓ' && (await stored()).done['consonant:0'] === 1 && (await p.getByRole('radio', { name: '빨강' }).getAttribute('aria-checked')) === 'true';
  // 기록 지우기(두 번)
  await btn('써 본 글자', true).click();
  await btn('써 본 기록 지우기').click();
  ok.wipeAsk = (await p.locator('.all-cell.done').count()) === 1;
  await btn('한 번 더 누르면 기록이 지워져요').click();
  ok.wipe = (await p.locator('.all-cell.done').count()) === 0 && Object.keys((await stored()).done).length === 0;
  // 깨진 저장값
  await p.evaluate((k) => localStorage.setItem(k, '{broken'), KEY);
  await p.reload();
  await p.waitForSelector('.toast');
  ok.broken = (await p.locator('.chip.on').textContent()) === 'ㄱ';
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}
await b.close();
server.kill();

const LABEL = { first: '첫 화면', drawn: '손가락으로 쓰기', outside: '선 밖 알림', undo: '한 획 지우기', clear: '모두 지우기', more: '조금 더 알림', good: '잘 썼어요·기록', next: '다음 글자(안 쓴 글자)', options: '크레용 색·연한 글자', arrows: '이전·다음', vowel: '모음 묶음', word: '낱말 묶음', all: '써 본 글자 개수', jump: '칸 눌러 이동', back: '휴대폰 뒤로', restore: '새로고침 복원', wipeAsk: '기록 지우기 한 번 더 묻기', wipe: '기록 지우기', broken: '깨진 저장값' };
printReport(report, LABEL);
process.exit(0);
