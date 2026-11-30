import { describe, expect, it } from 'vitest';
import { CATEGORIES, PRESETS, billedInMonth, categoryTotals, cycleText, daysBetween, dueSoon, monthlyOf, monthlyTotal, nextBill, prevMonthKey, splitShare, thinkingSavings, upcoming, won, yearlyOf, yearlyTotal, type Sub } from './subs';
import { emptyData, last7, monthReview, restore, snapshot, streak, visit } from './store';
import { ART_KINDS, artSvg } from './art';
import { diffLine } from './shareImage';

let n = 0;
const sub = (o: Partial<Sub>): Sub => ({ id: `t${n++}`, name: '테스트', amount: 10000, cycle: 'month', day: 1, month: 1, category: 'etc', thinking: false, people: 1, ...o });

describe('월/연 환산', () => {
  it('월 결제는 x12, 연 결제는 /12 반올림', () => {
    expect(yearlyOf(sub({ amount: 13500 }))).toBe(162000);
    expect(monthlyOf(sub({ amount: 13500 }))).toBe(13500);
    expect(monthlyOf(sub({ amount: 99000, cycle: 'year' }))).toBe(8250);
    expect(monthlyOf(sub({ amount: 50000, cycle: 'year' }))).toBe(4167);
    expect(yearlyOf(sub({ amount: 50000, cycle: 'year' }))).toBe(50000);
  });
  it('합계는 월·연 결제를 섞어도 맞다', () => {
    const list = [sub({ amount: 10000 }), sub({ amount: 120000, cycle: 'year' })];
    expect(monthlyTotal(list)).toBe(20000);
    expect(yearlyTotal(list)).toBe(240000);
    expect(monthlyTotal([])).toBe(0);
  });
});

describe('다음 결제일', () => {
  it('이번 달 결제일이 남았으면 이번 달, 지났으면 다음 달(오늘이면 오늘)', () => {
    expect(nextBill(sub({ day: 15 }), '2026-11-10')).toBe('2026-11-15');
    expect(nextBill(sub({ day: 15 }), '2026-11-15')).toBe('2026-11-15');
    expect(nextBill(sub({ day: 5 }), '2026-11-30')).toBe('2026-12-05');
    expect(nextBill(sub({ day: 5 }), '2026-12-20')).toBe('2027-01-05');
  });
  it('31일 결제는 30일까지인 달에 말일로', () => {
    expect(nextBill(sub({ day: 31 }), '2026-11-01')).toBe('2026-11-30');
    expect(nextBill(sub({ day: 31 }), '2026-12-01')).toBe('2026-12-31');
    expect(nextBill(sub({ day: 31 }), '2026-04-01')).toBe('2026-04-30');
  });
  it('2월 말일: 평년 28일, 윤년 29일', () => {
    expect(nextBill(sub({ day: 31 }), '2027-02-01')).toBe('2027-02-28');
    expect(nextBill(sub({ day: 30 }), '2028-02-10')).toBe('2028-02-29');
    expect(nextBill(sub({ day: 29 }), '2027-01-30')).toBe('2027-02-28');
    // 말일이 지난 뒤에는 다음 달 원래 날짜로 돌아온다
    expect(nextBill(sub({ day: 31 }), '2027-03-01')).toBe('2027-03-31');
  });
  it('연 결제: 올해 지났으면 내년, 2월 29일은 평년에 28일', () => {
    expect(nextBill(sub({ cycle: 'year', month: 3, day: 15 }), '2026-11-30')).toBe('2027-03-15');
    expect(nextBill(sub({ cycle: 'year', month: 12, day: 25 }), '2026-11-30')).toBe('2026-12-25');
    expect(nextBill(sub({ cycle: 'year', month: 2, day: 29 }), '2026-11-30')).toBe('2027-02-28');
    expect(nextBill(sub({ cycle: 'year', month: 2, day: 29 }), '2027-03-01')).toBe('2028-02-29');
  });
  it('날짜 차이는 달·해·윤년을 넘어도 정확하다', () => {
    expect(daysBetween('2026-11-30', '2026-12-01')).toBe(1);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2026-11-30', '2026-11-30')).toBe(0);
  });
});

describe('D-day 정렬과 3일 안 결제', () => {
  const today = '2026-11-30';
  const list = [sub({ name: '다', day: 10 }), sub({ name: '가', day: 30 }), sub({ name: '나', day: 2, amount: 5000 }), sub({ name: '라', day: 2, amount: 9000 }), sub({ name: '마', cycle: 'year', month: 1, day: 1 })];
  it('가까운 순, 같은 날이면 금액 큰 순', () => {
    const u = upcoming(list, today);
    expect(u.map((x) => x.sub.name)).toEqual(['가', '라', '나', '다', '마']);
    expect(u.map((x) => x.dday)).toEqual([0, 2, 2, 10, 32]);
  });
  it('3일 안(오늘 포함)만 배너에', () => {
    expect(dueSoon(list, today).map((x) => x.sub.name)).toEqual(['가', '라', '나']);
    expect(dueSoon(list, today, 0).map((x) => x.sub.name)).toEqual(['가']);
  });
});

describe('나눠 내기', () => {
  it('1인당 몫은 10원 단위로 올리고 남는 돈을 알려 준다', () => {
    expect(splitShare(17000, 4)).toEqual({ each: 4250, extra: 0 });
    expect(splitShare(13500, 4)).toEqual({ each: 3380, extra: 20 });
    expect(splitShare(10000, 3)).toEqual({ each: 3340, extra: 20 });
    expect(splitShare(14900, 1)).toEqual({ each: 14900, extra: 0 });
    expect(splitShare(14900, 0)).toEqual({ each: 14900, extra: 0 });
  });
  it('나눠 내는 구독은 내 몫으로 합계를 낸다', () => {
    const s = sub({ amount: 17000, people: 4 });
    expect(monthlyOf(s)).toBe(4250);
    expect(yearlyOf(s)).toBe(51000);
  });
});

describe('고민 중 절약액', () => {
  it('고민 중인 구독만 1년 환산해서 더한다(나눠 내면 내 몫)', () => {
    const list = [sub({ amount: 13500, thinking: true }), sub({ amount: 99000, cycle: 'year', thinking: true }), sub({ amount: 20000, people: 2, thinking: true }), sub({ amount: 30000 })];
    expect(thinkingSavings(list)).toEqual({ count: 3, yearly: 162000 + 99000 + 120000, monthly: 13500 + 8250 + 10000 });
    expect(thinkingSavings([sub({})])).toEqual({ count: 0, yearly: 0, monthly: 0 });
  });
});

describe('카테고리 합계', () => {
  it('큰 순으로, 비율 합은 1, 0원 카테고리는 빠진다', () => {
    const list = [sub({ category: 'video', amount: 13500 }), sub({ category: 'video', amount: 14900 }), sub({ category: 'music', amount: 10900 }), sub({ category: 'cloud', amount: 26400, cycle: 'year' })];
    const t = categoryTotals(list);
    expect(t.map((c) => c.id)).toEqual(['video', 'music', 'cloud']);
    expect(t[0].monthly).toBe(28400);
    expect(t[2].monthly).toBe(2200);
    expect(t.reduce((a, c) => a + c.ratio, 0)).toBeCloseTo(1, 10);
    expect(categoryTotals([])).toEqual([]);
  });
  it('이번 달 실제 결제액은 연 결제를 결제 달에만 넣는다', () => {
    const list = [sub({ amount: 10000 }), sub({ amount: 120000, cycle: 'year', month: 11 }), sub({ amount: 50000, cycle: 'year', month: 3 })];
    expect(billedInMonth(list, '2026-11')).toBe(130000);
    expect(billedInMonth(list, '2026-12')).toBe(10000);
  });
});

describe('저장과 복원', () => {
  it('저장한 값을 그대로 되살린다', () => {
    const d = { ...emptyData(), onboarded: true, hideNames: false, subs: [sub({ name: '넷플릭스', amount: 13500, day: 31, category: 'video', thinking: true, people: 4 })], visits: ['2026-11-29'], history: { '2026-10': { count: 1, total: 13500 } } };
    expect(restore(JSON.stringify(d))).toEqual(d);
  });
  it('깨진 값은 버리고 범위를 맞춘다', () => {
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{oops')).toEqual(emptyData());
    const r = restore(JSON.stringify({ onboarded: true, subs: [{ name: '', amount: 100 }, { name: 'A', amount: -5 }, { name: 'B', amount: 5000, day: 45, month: 0, category: 'zzz', people: 99, cycle: 'week' }, null], visits: ['2026-11-30', 'bad', '2026-11-30'], history: { bad: { count: 1, total: 1 }, '2026-11': { count: 2, total: 3 } } }));
    expect(r.subs).toHaveLength(1);
    expect(r.subs[0]).toMatchObject({ name: 'B', amount: 5000, day: 31, month: 1, category: 'etc', people: 10, cycle: 'month', thinking: false });
    expect(r.visits).toEqual(['2026-11-30']);
    expect(Object.keys(r.history)).toEqual(['2026-11']);
    expect(r.hideNames).toBe(true);
  });
});

describe('월말 돌아보기·출석', () => {
  it('지난달 기록과 비교해 늘었는지 줄었는지', () => {
    let d = { ...emptyData(), subs: [sub({ amount: 10000 }), sub({ amount: 5000 })] };
    expect(monthReview(d, '2026-11-30')).toEqual({ month: 11, count: 2, total: 15000, diff: null });
    d = { ...d, history: { '2026-10': { count: 3, total: 20000 } } };
    expect(monthReview(d, '2026-11-30').diff).toBe(-5000);
    d = snapshot(d, '2026-11-30');
    expect(d.history['2026-11']).toEqual({ count: 2, total: 15000 });
    expect(snapshot(d, '2026-11-30')).toBe(d);
    expect(prevMonthKey('2027-01')).toBe('2026-12');
    expect(diffLine(-5000)).toBe('지난달보다 5,000원 줄었어요');
    expect(diffLine(3000)).toBe('지난달보다 3,000원 늘었어요');
    expect(diffLine(null)).toBe('지난달 기록이 없어요');
  });
  it('최근 7일 확인 도장과 연속 일수(하루 한 번)', () => {
    let d = emptyData();
    for (const day of ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-29', '2026-11-30']) d = visit(d, day);
    expect(d.visits).toEqual(['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30']);
    expect(streak(d.visits, '2026-11-30')).toBe(4);
    expect(streak(d.visits, '2026-12-01')).toBe(4);
    expect(last7(d.visits, '2026-12-02').map((x) => x.done)).toEqual([false, true, true, true, true, false, false]);
  });
});

describe('예시·그림·문구', () => {
  it('프리셋은 카테고리마다 있고 이름이 겹치지 않으며 금액이 양수', () => {
    for (const c of CATEGORIES.filter((c) => c.id !== 'etc')) expect(PRESETS.some((p) => p.category === c.id), c.id).toBe(true);
    expect(new Set(PRESETS.map((p) => p.name)).size).toBe(PRESETS.length);
    expect(PRESETS.every((p) => p.amount > 0 && p.amount % 10 === 0)).toBe(true);
  });
  it('그림에는 글자가 없다', () => {
    for (const k of ART_KINDS) expect(artSvg(k)).not.toMatch(/<text/);
  });
  it('금액·주기 문구', () => {
    expect(won(1234567)).toBe('1,234,567원');
    expect(cycleText({ cycle: 'month', day: 31, month: 1 })).toBe('매월 31일(없는 달은 말일)');
    expect(cycleText({ cycle: 'year', day: 15, month: 3 })).toBe('매년 3월 15일');
  });
});
