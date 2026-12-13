// 스스로 QA: app 폴더에서 `npm run build`(또는 build:preview) 후, projects/char-counter 에서 `node tools/qa.mjs [dist|dist-preview]`
// 화면 설정 5가지: 390x844 밝게·어둡게, 360x640 + 글자 120%, 320x568 밝게, 430x932 어둡게. 기기 시간대는 LA(저장 시각 글은 KST).
// 흐름: 첫 실행(문항 1·제한 500) → 글 쓰기(CRLF·전각 공백·이모지 값 확인) → 넘침 → 넘친 부분 지우기/되돌리기 → 제한 시트(1000·공백 제외·직접 0 막힘·줄바꿈 2자)
//   → 이름 바꾸기 → 복사(클립보드 글 확인) → 보이지 않는 문자 알림·지우기 → 목록 → 새 문항(제한 이어받음) → 휴대폰 뒤로(시트 닫기·쓰기→목록)
//   → 지우기/되돌리기 → 새로고침 복원 → 깨진 저장값 백업.
// 화면마다: 콘솔 오류, 가로 넘침, 화면 밖, 글자 잘림, 44px 미만 탭, 16px 미만 입력 글자.
import { loadPlaywright, measure, serve } from './serve.mjs';
import { GROWTH, MOTIVE } from './samples.mjs';

const { chromium } = loadPlaywright();
const DIST = process.argv[2] || 'dist';
const srv = await serve(`app/${DIST}`);
const KEY = 'char-counter.v1';
const CONFIGS = [
  { id: '390 밝게', vp: { width: 390, height: 844 }, scheme: 'light' },
  { id: '390 어둡게', vp: { width: 390, height: 844 }, scheme: 'dark' },
  { id: '360x640 글자120%', vp: { width: 360, height: 640 }, scheme: 'light', big: true },
  { id: '320x568', vp: { width: 320, height: 568 }, scheme: 'light' },
  { id: '430x932 어둡게', vp: { width: 430, height: 932 }, scheme: 'dark' },
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch();
const report = [];
for (const cfg of CONFIGS) {
  const errors = [];
  const problems = [];
  const ok = {};
  const c = await b.newContext({ viewport: cfg.vp, deviceScaleFactor: 2, colorScheme: cfg.scheme, locale: 'ko-KR', timezoneId: 'America/Los_Angeles' });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  if (cfg.big) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:120%}'; document.head.appendChild(s); }));
  const p = await c.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  const check = async (name) => {
    await wait(250);
    for (const m of await p.evaluate(measure)) problems.push(`${name}: ${m}`);
  };
  const num = async () => Number((await p.locator('.meter-num strong').textContent()).replace(/,/g, ''));
  const sheetGone = async () => { await p.waitForFunction(() => ![...document.querySelectorAll('[role="dialog"]')].some((d) => d.getAttribute('data-state') !== 'closed'), null, { timeout: 4000 }).catch(() => {}); await wait(300); };

  await p.goto(srv.url);
  await p.waitForSelector('.editor');
  ok.first = (await p.locator('.title-text').textContent()) === '문항 1' && (await p.locator('.meter-limit').textContent()).includes('500');
  await check('첫 화면');
  // 글자 규칙: CRLF는 브라우저가 \n으로 바꾼다. 전각 공백·이모지
  await p.locator('.editor').fill('가 나　다\n👨‍👩‍👧');
  ok.count = (await num()) === 7;
  await p.getByRole('button', { name: /^기준 바꾸기/ }).click();
  await p.getByRole('radio', { name: '공백 제외' }).click();
  await p.getByRole('button', { name: /로 정하기/ }).click();
  await sheetGone();
  ok.countNoSpace = (await num()) === 4;
  await p.getByRole('button', { name: /^기준 바꾸기/ }).click();
  await p.getByRole('radio', { name: '공백 포함' }).click();
  await p.getByRole('button', { name: /로 정하기/ }).click();
  await sheetGone();
  // 넘침
  await p.locator('.editor').fill(GROWTH + '\n\n' + MOTIVE);
  await wait(200);
  ok.over = (await p.locator('.meter.over').count()) === 1 && (await p.locator('.meter-msg b').textContent()).includes('넘었어요');
  ok.grow = await p.evaluate(() => { const t = document.querySelector('.editor'); return t.scrollHeight <= t.clientHeight + 4; });
  await check('넘침');
  await p.getByRole('button', { name: '넘친 부분 보기' }).click();
  await p.waitForSelector('.over-box');
  await check('넘친 부분 시트');
  // 시트에서 휴대폰 뒤로 → 시트만 닫힘
  await p.goBack();
  await sheetGone();
  ok.backSheet = (await p.locator('.over-box').count()) === 0 && (await p.locator('.editor').count()) === 1;
  await p.getByRole('button', { name: '넘친 부분 보기' }).click();
  await p.getByRole('button', { name: '넘친 부분 지우기' }).click();
  await sheetGone();
  ok.cut = (await num()) <= 500 && (await num()) >= 490 && (await p.locator('.meter.over').count()) === 0;
  await p.getByRole('button', { name: '되돌리기' }).click();
  await wait(200);
  ok.undoCut = (await p.locator('.meter.over').count()) === 1;
  // 제한 시트
  await p.getByRole('button', { name: /^기준 바꾸기/ }).click();
  await p.waitForSelector('.basis-grid');
  await check('제한 시트');
  await p.getByRole('radio', { name: '직접' }).click();
  await p.locator('.custom input').fill('0');
  ok.customBad = (await p.locator('.error').count()) === 1 && (await p.getByRole('button', { name: /로 정하기|제한 없이/ }).isDisabled());
  await p.locator('.custom input').fill('1,200');
  ok.customOk = (await p.getByRole('button', { name: '1,200자로 정하기' }).count()) === 1;
  await p.getByRole('radio', { name: '1,000' }).click();
  await p.getByRole('radio', { name: '공백 제외' }).click();
  await p.getByText('2자로', { exact: true }).click();
  await p.getByRole('button', { name: '1,000자로 정하기' }).click();
  await sheetGone();
  ok.limit = (await p.locator('.meter-limit').textContent()).includes('1,000') && (await p.locator('.basis-btn').textContent()).includes('공백 제외') && (await p.locator('.foot').textContent()).includes('줄바꿈은 2자');
  // 이름
  await p.getByRole('button', { name: /^문항 이름 바꾸기/ }).click();
  await p.locator('.sheet input').fill('지원 동기');
  await check('이름 시트');
  await p.getByRole('button', { name: '저장', exact: true }).click();
  await sheetGone();
  ok.rename = (await p.locator('.title-text').textContent()) === '지원 동기';
  // 복사
  await p.locator('.editor').fill(MOTIVE);
  await p.getByRole('button', { name: '복사', exact: true }).click();
  await p.waitForSelector('.toast');
  ok.copy = (await p.locator('.toast').textContent()).includes('복사했어요') && (await p.evaluate(() => navigator.clipboard.readText())) === MOTIVE;
  await check('복사 알림');
  // 보이지 않는 문자
  await p.locator('.editor').fill(MOTIVE + '​﻿');
  await p.waitForSelector('.notice');
  await check('보이지 않는 문자');
  await p.locator('.notice').getByRole('button', { name: '지우기' }).click();
  await wait(200);
  ok.invisible = (await p.locator('.notice').count()) === 0 && (await p.locator('.editor').inputValue()) === MOTIVE;
  await check('쓰기 화면(긴 글)');
  // 목록 → 새 문항
  await p.getByRole('button', { name: /^문항 목록/ }).click();
  await p.waitForSelector('.drafts');
  await check('목록');
  await p.getByRole('button', { name: /새 문항/ }).click();
  await p.waitForSelector('.editor');
  ok.newDraft = (await p.locator('.title-text').textContent()) === '문항 2' && (await p.locator('.meter-limit').textContent()).includes('1,000');
  await p.locator('.editor').fill('짧은 글');
  // 휴대폰 뒤로: 쓰기 → 목록
  await p.goBack();
  await p.waitForSelector('.drafts');
  ok.backEdit = (await p.locator('.drafts li').count()) === 2;
  // 목록에서 지우기 시트 → 뒤로(시트만 닫힘)
  await p.getByRole('button', { name: '문항 2 지우기' }).click();
  await p.waitForSelector('[role="dialog"]', { state: 'attached' });
  await check('지우기 시트');
  await p.goBack();
  await sheetGone();
  ok.backDelSheet = (await p.locator('.drafts').count()) === 1 && (await p.evaluate(() => ![...document.querySelectorAll('[role="dialog"]')].some((d) => d.getAttribute('data-state') !== 'closed')));
  await p.getByRole('button', { name: '문항 2 지우기' }).click();
  await p.getByRole('button', { name: '지우기', exact: true }).click();
  await sheetGone();
  ok.del = (await p.locator('.drafts li').count()) === 1;
  await check('지운 뒤 알림');
  await p.getByRole('button', { name: '되돌리기' }).click();
  await wait(200);
  ok.undoDel = (await p.locator('.drafts li').count()) === 2;
  // 새로고침 복원(자동 저장 0.4초)
  await wait(700);
  await p.reload();
  await p.waitForSelector('.editor');
  await p.getByRole('button', { name: /^문항 목록/ }).click();
  await p.waitForSelector('.drafts');
  ok.restore = (await p.locator('.drafts li').count()) === 2 && (await p.locator('.draft-title').allTextContents()).includes('지원 동기');
  // 깨진 저장값
  await p.evaluate((k) => localStorage.setItem(k, '{broken'), KEY);
  await p.reload();
  await p.waitForSelector('.editor');
  await p.waitForSelector('.toast');
  ok.broken = (await p.evaluate(() => localStorage.getItem('char-counter.backup'))) === '{broken' && (await p.locator('.title-text').textContent()) === '문항 1';
  report.push({ cfg: cfg.id, errors, problems, ok });
  await c.close();
}
await b.close();
srv.close();
let fail = 0;
for (const r of report) {
  const bad = Object.entries(r.ok).filter(([, v]) => !v).map(([k]) => k);
  fail += bad.length + r.errors.length + r.problems.length;
  console.log(`[${r.cfg}] 흐름 ${Object.keys(r.ok).length - bad.length}/${Object.keys(r.ok).length}${bad.length ? ` 실패: ${bad.join(', ')}` : ''} · 콘솔 오류 ${r.errors.length} · 문제 ${r.problems.length}`);
  for (const e of r.errors) console.log('  오류:', e);
  for (const m of [...new Set(r.problems)]) console.log('  -', m);
}
console.log(fail ? `문제 ${fail}건` : 'QA 통과: 문제 0건');
process.exit(fail ? 1 : 0);
