// 스스로 QA: app 폴더에서 `npm run build` 후, projects/metronome 에서 `node tools/qa.mjs`
// 흐름: 첫 실행 → 빠르기 ±/밀기 막대 → 탭으로 재기 → 박자표·박 수·쪼개기 → 점점 빠르게 → 소리 설정 시트(휴대폰 뒤로 닫힘)
//   → 시작(소리 엔진) → 연습 시간 쌓임 → 다른 앱으로 가면 멈춤 → 곡 저장 → 홈에 곡 표시 → 설정 바꿔 곡에 저장
//   → 이름 바꾸기 → 휴대폰 뒤로(내 곡 → 홈) → 새로고침 복원 → 자정 넘김(오늘 0분) → 곡 지우기
// 화면 설정 5가지(qa-common.mjs)마다 화면을 재고(넘침·잘림·44px·겹침·대비), 콘솔 오류를 모은다.
import { CONFIGS, chromium, measure, openPage, printReport, startServer, wait } from './qa-common.mjs';

const { URL, server } = await startServer('연습 메트로놈');
const b = await chromium.launch();
const report = [];
for (const cfg of CONFIGS) {
  const { c, p, errors } = await openPage(b, cfg);
  // KST 12월 15일 23:57(LA 시간대에서는 12월 15일 06:57)
  await p.clock.install({ time: new Date('2026-12-15T23:57:00+09:00') });
  const rows = [];
  const check = async (screen) => {
    await p.clock.runFor(700);
    await wait(150);
    rows.push({ screen, ...(await p.evaluate(measure)) });
  };
  const ok = {};
  const bpm = async () => Number(await p.locator('.bpm-num').textContent());
  const btn = (name, exact = false) => p.getByRole('button', { name, exact });

  await p.goto(URL);
  await p.waitForSelector('.bpm-num');
  await check('첫 화면');
  ok.first = (await bpm()) === 100 && (await p.locator('.dot').count()) === 4;
  await btn('빠르기 5 늘리기').click();
  await btn('빠르기 1 줄이기').click();
  ok.plusMinus = (await bpm()) === 104;
  await p.locator('.slider').first().fill('250');
  ok.slider = (await bpm()) === 250 && (await btn('빠르기 5 늘리기').isDisabled());
  // 탭: 0.5초 간격 4번 → 120
  for (let i = 0; i < 4; i++) {
    await btn('박자에 맞춰 두드려 빠르기 재기').click();
    await p.clock.runFor(500);
  }
  // 클릭 사이에도 시계가 조금 흐르므로 약 120(±12)이면 통과, 뒤 흐름을 위해 120으로 맞춘다
  ok.tap = Math.abs((await bpm()) - 120) <= 12;
  await p.locator('.slider').first().fill('120');
  ok.tempoName = (await p.locator('.tempo-name').textContent()).includes('알레그로');
  await p.getByRole('radio', { name: '3/4' }).click();
  ok.meter = (await p.locator('.dot').count()) === 3;
  await btn('박 수 늘리기').click();
  ok.beats = (await p.locator('.dot').count()) === 4 && (await p.getByRole('radio', { name: '4/4' }).getAttribute('aria-checked')) === 'true';
  await p.getByRole('tab', { name: '셋잇단' }).or(p.getByText('셋잇단', { exact: true })).first().click();
  await p.getByRole('switch', { name: '점점 빠르게' }).click();
  ok.trainer = (await p.locator('.trainer-line').textContent()).includes('140 BPM에서 멈춰요');
  await check('점점 빠르게 켬');
  // 소리 설정 시트 → 휴대폰 뒤로 = 시트만 닫힘
  await btn(/소리 설정/).click();
  await p.waitForSelector('.sound-grid');
  await p.getByRole('radio', { name: '삑' }).click();
  await check('소리 설정 시트');
  await p.goBack();
  await p.clock.runFor(800);
  ok.sheetBack = (await p.locator('.sound-grid').count()) === 0 && (await p.locator('.bpm-num').count()) === 1;
  ok.soundSaved = (await btn(/소리 설정/).textContent()).includes('삑');
  // 시작 → 30초 연습
  await btn('시작', true).click();
  ok.play = (await btn('멈춤', true).count()) === 1;
  await p.clock.runFor(31_000);
  await check('재생 중');
  // 다른 앱으로 감 → 멈춤
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  ok.hiddenStops = (await btn('시작', true).count()) === 1;
  await p.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  ok.practice = (await p.locator('.today-time').textContent()) === '31초';
  // 곡 저장
  await btn(/내 곡/).click();
  await p.waitForSelector('.empty-songs');
  await check('내 곡(빈 목록)');
  await btn(/지금 설정 저장/).click();
  await p.getByPlaceholder('예: 캐논 변주곡').fill('아주아주긴곡이름입니다정말로길어요스물넘게');
  ok.nameLimit = [...(await p.getByPlaceholder('예: 캐논 변주곡').inputValue())].length === 20;
  await p.getByPlaceholder('예: 캐논 변주곡').fill('캐논 변주곡');
  await check('곡 저장 시트');
  await btn('저장', true).click();
  await p.waitForSelector('.song-list');
  ok.saved = (await p.locator('.song').count()) === 1 && (await p.locator('.song-meta').textContent()).includes('120 BPM · 4/4 · 셋잇단');
  await check('내 곡(1곡)');
  // 휴대폰 뒤로 → 홈, 곡 이름 표시
  await p.goBack();
  await p.waitForSelector('.bpm-num');
  ok.songsBack = (await p.locator('.cur-song').textContent()).includes('캐논 변주곡');
  await btn('빠르기 1 늘리기').click();
  ok.changed = (await p.locator('.cur-song').textContent()).includes('설정 바꿈');
  await check('곡 설정 바꿈');
  await btn('곡에 저장').click();
  ok.updated = !(await p.locator('.cur-song').textContent()).includes('설정 바꿈');
  // 이름 바꾸기
  await btn(/내 곡/).click();
  await p.waitForSelector('.song-list');
  ok.best = (await p.locator('.song-meta').textContent()).startsWith('121 BPM');
  await btn('캐논 변주곡 이름 바꾸기').click();
  await p.getByPlaceholder('예: 캐논 변주곡').fill('캐논 (레슨)');
  await btn('바꾸기', true).click();
  await p.clock.runFor(600);
  ok.renamed = (await p.locator('.song-name').textContent()) === '캐논 (레슨)';
  // 새로고침 복원(내 곡 화면에서 새로고침하면 홈부터)
  await p.reload();
  await p.waitForSelector('.bpm-num');
  ok.restore = (await bpm()) === 121 && (await p.locator('.cur-song').textContent()).includes('캐논 (레슨)') && (await p.locator('.today-time').textContent()) === '31초';
  // 자정 넘김 → 오늘 0분
  await p.clock.runFor(3 * 60_000);
  ok.midnight = (await p.locator('.today-time').textContent()) === '0분';
  await check('자정 넘긴 홈');
  // 곡 지우기
  await btn(/내 곡/).click();
  await btn('캐논 (레슨) 지우기').click();
  await check('곡 지우기 확인');
  await btn('지우기', true).click();
  await p.clock.runFor(600);
  ok.deleted = (await p.locator('.empty-songs').count()) === 1;
  await p.goBack();
  await p.waitForSelector('.bpm-num');
  ok.deletedCur = (await p.locator('.cur-song').count()) === 0;
  report.push({ cfg: cfg.id, errors, rows, ok });
  await c.close();
}
await b.close();
server.kill();

const LABEL = { first: '첫 화면 100 BPM·4박', plusMinus: '±버튼', slider: '밀기 막대·끝값 막힘', tap: '탭으로 재기 약 120', tempoName: '빠르기 이름', meter: '박자표 3/4', beats: '박 수 +1 → 4/4', trainer: '점점 빠르게 목표', sheetBack: '시트에서 뒤로 = 시트만 닫힘', soundSaved: '소리 바꿈', play: '시작', hiddenStops: '다른 앱 가면 멈춤', practice: '연습 31초', nameLimit: '곡 이름 20자', saved: '곡 저장', songsBack: '뒤로 → 홈·곡 표시', changed: '설정 바꿈 표시', updated: '곡에 저장', best: '저장 뒤 빠르기', renamed: '이름 바꾸기', restore: '새로고침 복원', midnight: '자정 넘김', deleted: '곡 지우기', deletedCur: '지운 곡 해제' };
printReport(report, LABEL);
process.exit(0);
