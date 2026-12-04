import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, isDay, kstDay } from './dates';
import { MILESTONES, bestStreak, milestoneToday, nextMilestone, streak, streakLine, streakView } from './streak';
import { emptyData, grade, restore, todayKst } from './study';
import { PLANT_STAGES, plantStage, plantSvg, toNextStage } from './art';
import { cardMessage, cardModel } from './shareCard';
import { findBanned } from './banned';
import { WORDS } from './words';

const run = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));

describe('한국 시간(KST) 날짜', () => {
  it('UTC 15:00이 KST 자정 — 그 전은 전날, 그 뒤는 다음 날', () => {
    expect(kstDay(Date.UTC(2026, 11, 3, 14, 59, 59))).toBe('2026-12-03');
    expect(kstDay(Date.UTC(2026, 11, 3, 15, 0, 0))).toBe('2026-12-04');
    expect(todayKst(Date.UTC(2026, 11, 3, 15, 0, 0))).toBe('2026-12-04');
  });
  it('연말·윤년 경계', () => {
    expect(kstDay(Date.UTC(2026, 11, 31, 15, 0))).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
  });
  it('기기 시간대와 상관없이 같은 날', () => {
    // 뉴욕 저녁 9시(12-03) = 한국 12-04 오전 11시
    expect(kstDay(new Date('2026-12-03T21:00:00-05:00').getTime())).toBe('2026-12-04');
    // 한국 밤 11시 59분은 아직 그날
    expect(kstDay(new Date('2026-12-04T23:59:00+09:00').getTime())).toBe('2026-12-04');
  });
  it('없는 날짜는 거른다', () => {
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2026-13-01')).toBe(false);
    expect(isDay('2026-12-04')).toBe(true);
    expect(isDay(20261204)).toBe(false);
  });
});

describe('연속 공부', () => {
  it('오늘 했으면 오늘까지, 안 했으면 어제까지 센다', () => {
    expect(streak(run('2026-12-04', 3), '2026-12-04')).toBe(3);
    expect(streak(run('2026-12-03', 3), '2026-12-04')).toBe(3);
  });
  it('하루를 건너뛰면 0부터 다시', () => {
    expect(streak(run('2026-12-02', 5), '2026-12-04')).toBe(0);
    // 건너뛴 다음 날 다시 하면 1
    expect(streak([...run('2026-12-02', 5), '2026-12-04'], '2026-12-04')).toBe(1);
  });
  it('자정을 넘기면 어제 공부가 이어짐(오늘 하면 +1)', () => {
    const days = run('2026-12-04', 2);
    const before = kstDay(new Date('2026-12-04T23:59:59+09:00').getTime());
    const after = kstDay(new Date('2026-12-05T00:00:01+09:00').getTime());
    expect(streak(days, before)).toBe(2);
    expect(streakView(days, after).state).toBe('keep');
    expect(streak([...days, after], after)).toBe(3);
  });
  it('공부를 기록하면 같은 날은 한 번만 센다(grade)', () => {
    let d = emptyData();
    d = grade(d, 'basic:borrow', true, '2026-12-04');
    d = grade(d, 'basic:lend', false, '2026-12-04');
    expect(d.days).toEqual(['2026-12-04']);
    d = grade(d, 'basic:lend', true, '2026-12-05');
    expect(streak(d.days, '2026-12-05')).toBe(2);
  });
  it('가장 긴 기록', () => {
    expect(bestStreak([...run('2026-11-10', 6), ...run('2026-12-04', 2)])).toBe(6);
    expect(bestStreak([])).toBe(0);
    expect(bestStreak(['2026-12-01', '2026-12-01', '2026-12-02'])).toBe(2);
  });
  it('상태 문구: 처음·이어짐·끊김·완료', () => {
    expect(streakView([], '2026-12-04').state).toBe('new');
    expect(streakLine(streakView([], '2026-12-04'), 0)).toBe('오늘 5단어로 첫 기록을 시작해요');
    const keep = streakView(run('2026-12-03', 2), '2026-12-04');
    expect(keep.state).toBe('keep');
    expect(streakLine(keep, 10)).toBe('오늘 공부하면 3일 연속이에요');
    const restart = streakView(['2026-11-01'], '2026-12-04');
    expect(restart.state).toBe('restart');
    expect(streakLine(restart, 12)).toContain('배운 단어 12개는 그대로');
    const done = streakView(run('2026-12-04', 2), '2026-12-04');
    expect(done.state).toBe('done');
    expect(streakLine(done, 10)).toBe('3일 연속까지 1일 남았어요');
  });
  it('최근 7일 점: 오늘이 맨 끝, 요일 표시', () => {
    const v = streakView(['2026-12-04', '2026-12-02'], '2026-12-04');
    expect(v.week).toHaveLength(7);
    expect(v.week[6]).toMatchObject({ day: '2026-12-04', label: '금', done: true, today: true });
    expect(v.week.filter((d) => d.done).map((d) => d.day)).toEqual(['2026-12-02', '2026-12-04']);
    expect(v.week[0].day).toBe('2026-11-28');
  });
});

describe('3일 연속 이정표', () => {
  it('3일째 공부한 날 하루 동안만 보인다', () => {
    expect(MILESTONES[0]).toBe(3);
    expect(milestoneToday(run('2026-12-04', 3), '2026-12-04')).toBe(3);
    // 오늘 아직 안 했으면 안 보임
    expect(milestoneToday(run('2026-12-03', 3), '2026-12-04')).toBe(null);
    // 4일째는 이정표 아님
    expect(milestoneToday(run('2026-12-04', 4), '2026-12-04')).toBe(null);
    expect(milestoneToday(run('2026-12-04', 7), '2026-12-04')).toBe(7);
  });
  it('끊겼다가 다시 3일이 되면 또 축하', () => {
    const days = [...run('2026-11-20', 3), ...run('2026-12-04', 3)];
    expect(milestoneToday(days, '2026-12-04')).toBe(3);
  });
  it('다음 이정표', () => {
    expect(nextMilestone(0)).toBe(3);
    expect(nextMilestone(3)).toBe(7);
    expect(nextMilestone(365)).toBe(null);
  });
});

describe('저장 복원', () => {
  it('공부한 날: 중복·없는 날짜·문자 아닌 값을 거르고 날짜순으로', () => {
    const d = restore(JSON.stringify({ level: 'middle', cards: {}, days: ['2026-12-03', '2026-12-01', '2026-12-03', '2026-02-30', 5, null, '2026-12-02'], today: null }));
    expect(d.days).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(d.level).toBe('middle');
    expect(streak(d.days, '2026-12-04')).toBe(3);
  });
  it('저장 → 복원하면 연속 기록이 그대로', () => {
    let d = emptyData();
    for (const day of run('2026-12-04', 3)) d = grade(d, 'basic:borrow', true, day);
    const back = restore(JSON.stringify(d));
    expect(back.days).toEqual(d.days);
    expect(streak(back.days, '2026-12-04')).toBe(3);
    expect(milestoneToday(back.days, '2026-12-04')).toBe(3);
    expect(back.cards).toEqual(d.cards);
  });
  it('첫 사용 안내: 새로 오면 보이고, 0.1.0 기록이 있으면 안 보임', () => {
    expect(restore(null).guide).toBe(false);
    expect(restore(JSON.stringify({ level: 'basic', cards: {}, days: [] })).guide).toBe(false);
    expect(restore(JSON.stringify({ level: 'basic', cards: { 'basic:borrow': { stage: 1, due: '2026-12-05', wrong: 0 } }, days: ['2026-12-04'] })).guide).toBe(true);
    expect(restore(JSON.stringify({ ...emptyData(), guide: true })).guide).toBe(true);
  });
  it('400일보다 오래된 기록은 잘라 낸다', () => {
    const d = restore(JSON.stringify({ days: run('2026-12-04', 450) }));
    expect(d.days).toHaveLength(400);
    expect(d.days[399]).toBe('2026-12-04');
  });
});

describe('단어 화분', () => {
  it('배운 단어 수로만 자라고 줄지 않는다', () => {
    expect(plantStage(0).name).toBe('씨앗');
    expect(plantStage(1).name).toBe('새싹');
    expect(plantStage(180).name).toBe('활짝 핀 꽃');
    expect(toNextStage(10)).toEqual({ name: '잎새', left: 5 });
    expect(toNextStage(200)).toBe(null);
    for (const p of PLANT_STAGES) expect(plantSvg(p.id)).toMatch(/^<svg[\s\S]*<\/svg>$/);
  });
});

describe('단어 카드 공유', () => {
  it('오늘 단어 5개와 내 기록만 담는다', () => {
    const ids = WORDS.slice(0, 7).map((w) => w.id);
    const m = cardModel(ids, '2026-12-04', 3, 15);
    expect(m.words).toHaveLength(5);
    expect(m.date).toBe('12월 4일(금)');
    expect(m.streakLine).toBe('3일째 이어서 공부 중 · 배운 단어 15개');
    expect(cardModel(ids, '2026-12-04', 1, 5).streakLine).toBe('배운 단어 5개');
    const msg = cardMessage(m, 'https://example.com');
    expect(msg).toContain(`${WORDS[0].en} — ${WORDS[0].ko}`);
    expect(msg.split('\n')).toHaveLength(8);
  });
});

describe('검수 금지어', () => {
  it('단어장·카드 글·소스 전체에 금지어 없음', () => {
    for (const w of WORDS) expect(findBanned(`${w.en} ${w.ko}`), w.en).toEqual([]);
    expect(findBanned(cardMessage(cardModel(WORDS.slice(0, 5).map((w) => w.id), '2026-12-04', 3, 15), 'x'))).toEqual([]);
    const dir = join(__dirname, '..');
    const files = ['App.tsx', 'main.tsx', 'index.css', ...readdirSync(__dirname).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'banned.ts').map((f) => `lib/${f}`)];
    for (const f of files) expect(findBanned(readFileSync(join(dir, f), 'utf8')), f).toEqual([]);
    expect(findBanned(readFileSync(join(dir, '..', 'index.html'), 'utf8'))).toEqual([]);
  });
  it('결과 화면에 맞힌 개수 대 전체(점수처럼 보이는 n / m) 표시가 없음', () => {
    const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
    expect(app).not.toContain('score');
    expect(app).not.toContain('🏆');
  });
});
