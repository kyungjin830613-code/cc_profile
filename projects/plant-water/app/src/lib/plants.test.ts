import { describe, expect, it } from 'vitest';
import { addDays, addMonths, diffDays, isDay, kstDay, monthGrid, prettyDay } from './dates';
import { josa, avgGap, cleanName, clampEvery, daysLeft, dueLabel, healthOf, makePlant, monthCount, nextDue, plannedDays, restore, serialize, sortByDue, statusOf, streak, todayList, toggleWater, unwater, water, type Plant } from './plants';

const P = (over: Partial<Plant> = {}): Plant => ({ id: 'a', name: '몬스테라', icon: 'monstera', every: 7, log: [], since: '2026-12-01', ...over });
const T = '2026-12-13';

describe('dates (KST)', () => {
  it('KST 자정 경계: UTC 14:59 = 같은 날, 15:00 = 다음 날', () => {
    expect(kstDay(Date.UTC(2026, 11, 13, 14, 59))).toBe('2026-12-13');
    expect(kstDay(Date.UTC(2026, 11, 13, 15, 0))).toBe('2026-12-14');
  });
  it('날짜 더하기: 월말·연말·윤년', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(diffDays('2026-12-25', '2027-01-04')).toBe(10);
  });
  it('없는 날짜는 거른다', () => {
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('20261213')).toBe(false);
    expect(isDay(5)).toBe(false);
  });
  it('달 이동·달력 칸', () => {
    expect(addMonths('2026-12-13', 1)).toBe('2027-01-01');
    expect(addMonths('2027-01-31', -1)).toBe('2026-12-01');
    const g = monthGrid('2026-12-13');
    expect(g[0].slice(0, 3)).toEqual([null, null, '2026-12-01']); // 12월 1일은 화요일
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(prettyDay('2026-12-13')).toBe('12월 13일 일요일');
  });
});

describe('물 줄 날 계산', () => {
  it('기록 없으면 등록한 날이 물 줄 날', () => {
    const p = P({ since: T });
    expect(nextDue(p)).toBe(T);
    expect(statusOf(p, T)).toBe('today');
  });
  it('마지막 물 + 주기', () => {
    const p = P({ log: ['2026-12-10'] });
    expect(nextDue(p)).toBe('2026-12-17');
    expect(daysLeft(p, T)).toBe(4);
    expect(dueLabel(p, T)).toBe('4일 뒤');
    expect(statusOf(p, T)).toBe('ok');
    expect(dueLabel(p, '2026-12-16')).toBe('내일');
    expect(statusOf(p, '2026-12-16')).toBe('soon');
    expect(dueLabel(p, '2026-12-17')).toBe('오늘');
    expect(dueLabel(p, '2026-12-20')).toBe('3일 지남');
    expect(statusOf(p, '2026-12-20')).toBe('late');
  });
  it('연말을 넘는 주기', () => {
    expect(nextDue(P({ every: 14, log: ['2026-12-25'] }))).toBe('2027-01-08');
  });
  it('주기는 1~60일', () => {
    expect(clampEvery(0)).toBe(1);
    expect(clampEvery(99)).toBe(60);
    expect(clampEvery(NaN)).toBe(7);
    expect(clampEvery(3.4)).toBe(3);
  });
});

describe('오늘 물 줄 식물', () => {
  const a = P({ id: 'a', name: '가', log: ['2026-12-06'] }); // 오늘
  const b = P({ id: 'b', name: '나', log: ['2026-12-01'] }); // 5일 지남
  const c = P({ id: 'c', name: '다', log: ['2026-12-12'] }); // 6일 뒤
  const d = P({ id: 'd', name: '라', log: ['2026-12-06', T] }); // 오늘 이미 줌(줄 차례였음)
  const e = P({ id: 'e', name: '마', log: ['2026-12-12', T] }); // 오늘 줬지만 차례 아니었음
  it('지난 것부터, 오늘 준 것은 맨 뒤, 차례 아니던 것은 빠짐', () => {
    expect(todayList([a, b, c, d, e], T).map((p) => p.id)).toEqual(['b', 'a', 'd']);
  });
  it('가까운 순 정렬', () => {
    expect(sortByDue([c, a, b], T).map((p) => p.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('물 준 기록', () => {
  it('넣기·중복·미래 막기·정렬', () => {
    let p = P({ log: ['2026-12-10'] });
    p = water(p, '2026-12-05', T);
    expect(p.log).toEqual(['2026-12-05', '2026-12-10']);
    expect(water(p, '2026-12-10', T)).toBe(p);
    expect(water(p, '2026-12-14', T)).toBe(p);
    expect(water(p, '2026-02-30', T)).toBe(p);
  });
  it('토글·지우기', () => {
    let p = P();
    p = toggleWater(p, T, T);
    expect(p.log).toEqual([T]);
    p = toggleWater(p, T, T);
    expect(p.log).toEqual([]);
    expect(unwater(p, T)).toBe(p);
  });
  it('물 주면 다음 날짜가 바로 바뀐다', () => {
    const p = water(P({ log: ['2026-12-01'] }), T, T);
    expect(nextDue(p)).toBe('2026-12-20');
  });
});

describe('연속·건강 한마디', () => {
  it('제때 연속: 주기+1일 여유', () => {
    const p = P({ every: 7, log: ['2026-11-07', '2026-11-20', '2026-11-27', '2026-12-05', '2026-12-12'] });
    // 11-07→11-20 13일(끊김), 이후 7·8·7일
    expect(streak(p, T)).toBe(4);
  });
  it('지금 이틀 넘게 늦으면 0', () => {
    const p = P({ every: 3, log: ['2026-12-01', '2026-12-04', '2026-12-07'] });
    expect(streak(p, '2026-12-11')).toBe(3); // 하루 늦음은 아직 이어짐
    expect(streak(p, '2026-12-12')).toBe(0);
  });
  it('기록 없으면 0, 하나면 1', () => {
    expect(streak(P(), T)).toBe(0);
    expect(streak(P({ log: ['2026-12-12'] }), T)).toBe(1);
  });
  it('평균 간격', () => {
    expect(avgGap(P({ log: ['2026-12-01'] }))).toBeNull();
    expect(avgGap(P({ log: ['2026-12-01', '2026-12-05', '2026-12-11'] }))).toBe(5);
  });
  it('상태별 한마디', () => {
    expect(healthOf(P(), T).level).toBe('new');
    expect(healthOf(P({ log: ['2026-12-10'] }), T).level).toBe('good');
    expect(healthOf(P({ log: ['2026-12-05'] }), T).level).toBe('thirsty');
    expect(healthOf(P({ log: ['2026-12-01'] }), T).level).toBe('dry');
    expect(healthOf(P({ every: 10, log: ['2026-12-09', '2026-12-11', '2026-12-13'] }), T).level).toBe('often');
    expect(healthOf(P({ log: ['2026-12-06'] }), T).tip).toBe('오늘이 물 줄 날이에요.');
    expect(healthOf(P({ log: ['2026-12-05'] }), T).tip).toBe('오늘 주면 제때 기록이 이어져요.');
    expect(healthOf(P({ log: ['2026-12-04'] }), T).tip).toBe('오늘 물을 주고 새로 시작해 봐요.');
    // 하루 늦게 줘도 연속은 이어진다
    const late1 = water(P({ every: 7, log: ['2026-11-28', '2026-12-05'] }), T, T);
    expect(streak(late1, T)).toBe(3);
  });
});

describe('달력·합계', () => {
  it('이번 달 물 준 횟수', () => {
    expect(monthCount([P({ log: ['2026-11-30', '2026-12-01', '2026-12-08'] }), P({ log: ['2026-12-13'] })], T)).toBe(3);
  });
  it('예정일: 오늘부터, 주기마다, 그 달 안', () => {
    expect(plannedDays(P({ log: ['2026-12-10'] }), T, '2026-12-')).toEqual(['2026-12-17', '2026-12-24', '2026-12-31']);
    // 늦은 식물은 오늘부터
    expect(plannedDays(P({ every: 10, log: ['2026-12-01'] }), T, '2026-12-')).toEqual(['2026-12-13', '2026-12-23']);
    expect(plannedDays(P({ every: 10, log: ['2026-12-01'] }), T, '2027-01-')).toEqual(['2027-01-02', '2027-01-12', '2027-01-22']);
    expect(plannedDays(P({ log: ['2026-12-10'] }), T, '2026-11-')).toEqual([]);
  });
});

describe('식물 만들기·저장', () => {
  it('마지막 물 며칠 전 → 기록', () => {
    const p = makePlant({ name: '  스투키  ', icon: 'snake', every: 21, lastAgo: 3 }, T, 1);
    expect(p.name).toBe('스투키');
    expect(p.log).toEqual(['2026-12-10']);
    expect(nextDue(p)).toBe('2026-12-31');
    const q = makePlant({ name: '', icon: 'herb', every: 2, lastAgo: null }, T, 2);
    expect(q.name).toBe('내 식물');
    expect(q.log).toEqual([]);
    expect(statusOf(q, T)).toBe('today');
    expect(q.id).not.toBe(p.id);
  });
  it('이름 12자', () => {
    expect([...cleanName('아주아주아주긴식물이름입니다요')].length).toBe(12);
    expect(cleanName('a\n\nb   c')).toBe('a b c');
  });
  it('복원: 깨진 값·모르는 값·중복 거르기', () => {
    expect(restore(null).plants).toEqual([]);
    expect(restore('{깨짐').plants).toEqual([]);
    const raw = JSON.stringify({ onboarded: true, plants: [P({ log: ['2026-12-10', '2026-12-10', 'x', '2026-12-01'] }), P(), { id: 'z', name: 1 }, P({ id: 'b', icon: 'tree' as never, every: 500, since: 'bad' }), P({ id: 'c', icon: 'tree' as never, every: 500 })] });
    const d = restore(raw);
    expect(d.onboarded).toBe(true);
    expect(d.plants.map((p) => p.id)).toEqual(['a', 'c']);
    expect(d.plants[0].log).toEqual(['2026-12-01', '2026-12-10']);
    expect(d.plants[1].icon).toBe('monstera');
    expect(d.plants[1].every).toBe(60);
    expect(restore(serialize(d))).toEqual(d);
  });
});

describe('조사', () => {
  it('받침에 맞게', () => {
    expect(josa('몬스테라', '을', '를')).toBe('몬스테라를');
    expect(josa('스투키', '을', '를')).toBe('스투키를');
    expect(josa('바질', '을', '를')).toBe('바질을');
    expect(josa('Ivy', '을', '를')).toBe('Ivy을(를)');
  });
});
