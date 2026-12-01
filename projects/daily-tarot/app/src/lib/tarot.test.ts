import { describe, expect, it } from 'vitest';
import { CARDS, TOPICS } from './cards';
import { cardSvg, backSvg } from './art';
import { addDays, badges, bestStreak, cardFor, collection, dayOf, draw, emptyData, isEvening, last7, prettyDay, restore, setCheck, streak, todayDraw } from './tarot';

describe('카드 문구', () => {
  it('메이저 아르카나 22장, 번호 0~21, 이름 중복 없음', () => {
    expect(CARDS).toHaveLength(22);
    expect(CARDS.map((c) => c.id)).toEqual(Array.from({ length: 22 }, (_, i) => i));
    expect(new Set(CARDS.map((c) => c.name)).size).toBe(22);
  });
  it('22장 × 고민 5종 조언이 모두 있고 2~3줄, 빈 문자열 없음', () => {
    expect(TOPICS).toHaveLength(5);
    let n = 0;
    for (const c of CARDS) {
      for (const t of TOPICS) {
        const a = c.advice[t.id];
        expect(typeof a, `${c.name}/${t.label}`).toBe('string');
        const lines = a.split('\n').map((s) => s.trim());
        expect(lines.every((s) => s.length > 0), `${c.name}/${t.label}`).toBe(true);
        expect(lines.length).toBeGreaterThanOrEqual(2);
        expect(lines.length).toBeLessThanOrEqual(3);
        n++;
      }
      for (const v of [c.name, c.keyword, c.line, c.luckyWord, c.luckyColor]) expect(v.trim().length).toBeGreaterThan(0);
      expect(c.luckyHex).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(n).toBe(110);
  });
  it('검수 주의 단어가 없음 (죽음·질병·재난·투자 권유)', () => {
    const banned = ['죽음', '죽', '병', '사고가', '재난', '불행', '저주', '투자', '주식', '코인', '대출', '로또', '외모', '못생'];
    const all = CARDS.flatMap((c) => [c.name, c.keyword, c.line, ...Object.values(c.advice)]).join(' ');
    for (const w of banned) expect(all.includes(w), w).toBe(false);
  });
  it('카드 그림 22장이 모두 서로 다르고 글자가 없음', () => {
    const svgs = CARDS.map((c) => cardSvg(c.id));
    expect(new Set(svgs).size).toBe(22);
    for (const s of [...svgs, backSvg()]) {
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).not.toMatch(/<text/);
    }
  });
});

describe('하루 한 장', () => {
  it('같은 날·같은 고민이면 항상 같은 카드', () => {
    for (const t of TOPICS) {
      const a = cardFor('2026-11-30', t.id, 'abc');
      for (let i = 0; i < 5; i++) expect(cardFor('2026-11-30', t.id, 'abc')).toBe(a);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(22);
    }
  });
  it('날짜가 바뀌면 다른 카드가 나올 수 있음', () => {
    const cards = new Set<number>();
    let day = '2026-11-01';
    for (let i = 0; i < 60; i++) {
      cards.add(cardFor(day, 'love', 'abc'));
      day = addDays(day, 1);
    }
    expect(cards.size).toBeGreaterThan(10);
  });
  it('하루에 한 번만 뽑힘: 다시 뽑아도 기록이 그대로', () => {
    let d = emptyData('abc');
    d = draw(d, '2026-11-30', 'money', 0);
    const first = todayDraw(d, '2026-11-30');
    expect(first?.card).toBe(cardFor('2026-11-30', 'money', 'abc'));
    const again = draw(d, '2026-11-30', 'love', 2);
    expect(again).toBe(d);
    expect(todayDraw(again, '2026-11-30')).toEqual(first);
    expect(todayDraw(again, '2026-12-01')).toBeNull();
  });
  it('누른 자리(1·2·3번째)와 상관없이 결과가 같음', () => {
    const a = draw(emptyData('x'), '2026-11-30', 'work', 0).draws['2026-11-30'].card;
    const b = draw(emptyData('x'), '2026-11-30', 'work', 2).draws['2026-11-30'].card;
    expect(a).toBe(b);
  });
});

describe('연속 출석', () => {
  it('이어지면 늘고, 오늘 안 했어도 어제까지면 유지', () => {
    const days = ['2026-11-27', '2026-11-28', '2026-11-29'];
    expect(streak(days, '2026-11-29')).toBe(3);
    expect(streak(days, '2026-11-30')).toBe(3);
    expect(streak([...days, '2026-11-30'], '2026-11-30')).toBe(4);
  });
  it('하루라도 빠지면 끊김', () => {
    expect(streak(['2026-11-25', '2026-11-26', '2026-11-28'], '2026-11-28')).toBe(1);
    expect(streak(['2026-11-25', '2026-11-26'], '2026-11-30')).toBe(0);
    expect(streak([], '2026-11-30')).toBe(0);
  });
  it('달·해가 바뀌어도 이어짐, 최고 기록과 배지', () => {
    const days: string[] = [];
    let d = '2026-12-20';
    for (let i = 0; i < 22; i++) {
      days.push(d);
      d = addDays(d, 1);
    }
    expect(days.at(-1)).toBe('2027-01-10');
    expect(streak(days, '2027-01-10')).toBe(22);
    expect(bestStreak([...days, '2027-02-01'])).toBe(22);
    expect(badges(days.slice(0, 6)).map((b) => b.got)).toEqual([false, false]);
    expect(badges(days.slice(0, 7)).map((b) => b.got)).toEqual([true, false]);
    expect(badges(days).map((b) => b.got)).toEqual([true, true]);
  });
  it('최근 7일 도장: 오래된 날부터 오늘까지', () => {
    const w = last7(['2026-11-30', '2026-11-28', '2026-11-20'], '2026-11-30');
    expect(w.map((x) => x.day)).toEqual(['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30']);
    expect(w.map((x) => x.done)).toEqual([false, false, false, false, true, false, true]);
  });
});

describe('도감', () => {
  it('뽑은 카드만 모이고 중복은 한 번만 셈', () => {
    let d = emptyData('s');
    expect(collection(d)).toEqual([]);
    d = { ...d, draws: { '2026-11-28': { topic: 'love', card: 5, slot: 0 }, '2026-11-29': { topic: 'work', card: 0, slot: 1 }, '2026-11-30': { topic: 'self', card: 5, slot: 2 } } };
    expect(collection(d)).toEqual([0, 5]);
    d = draw(d, '2026-12-01', 'money', 1);
    expect(collection(d)).toContain(cardFor('2026-12-01', 'money', 's'));
  });
});

describe('저녁 체크와 저장', () => {
  it('저녁 6시부터 체크, 저장 후 되살려도 그대로', () => {
    expect(isEvening(new Date(2026, 10, 30, 17, 59))).toBe(false);
    expect(isEvening(new Date(2026, 10, 30, 18, 0))).toBe(true);
    let d = draw({ ...emptyData('salt1'), onboarded: true }, '2026-11-30', 'relation', 1);
    d = setCheck(d, '2026-11-30', 'yes');
    expect(setCheck(d, '2026-12-25', 'no')).toBe(d);
    const back = restore(JSON.stringify(d));
    expect(back).toEqual(d);
    expect(back.draws['2026-11-30'].check).toBe('yes');
    d = setCheck(back, '2026-11-30', 'meh');
    expect(restore(JSON.stringify(d)).draws['2026-11-30'].check).toBe('meh');
  });
  it('깨진 저장값은 버리고 기본값으로', () => {
    expect(restore(null, 'n')).toEqual(emptyData('n'));
    expect(restore('{깨짐', 'n')).toEqual(emptyData('n'));
    const r = restore(JSON.stringify({ salt: 'k', draws: { '2026-11-30': { topic: 'love', card: 99 }, nope: { topic: 'love', card: 1 }, '2026-11-29': { topic: 'work', card: 3, check: 'wow' } } }));
    expect(r.salt).toBe('k');
    expect(Object.keys(r.draws)).toEqual(['2026-11-29']);
    expect(r.draws['2026-11-29'].check).toBeUndefined();
  });
  it('날짜 표시', () => {
    expect(dayOf(new Date(2026, 10, 30, 23, 59))).toBe('2026-11-30');
    expect(prettyDay('2026-11-30')).toBe('11월 30일 월요일');
  });
});

describe('연말·연초 날짜 경계', () => {
  it('12월 31일 → 1월 1일 연속 출석이 이어지고, 하루 빠지면 끊김', () => {
    const days = ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'];
    expect(streak(days, '2027-01-01')).toBe(4);
    expect(streak(days, '2027-01-02')).toBe(4); // 오늘 아직 안 뽑음 → 어제까지
    expect(streak(days, '2027-01-03')).toBe(0);
    expect(bestStreak([...days, '2027-01-03'])).toBe(4);
  });
  it('최근 7일 도장이 해를 넘어가도 순서대로', () => {
    expect(last7(['2026-12-31'], '2027-01-02').map((w) => w.day)).toEqual(['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(last7(['2026-12-31'], '2027-01-02')[4].done).toBe(true);
  });
  it('날짜 더하기: 연말·윤년', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(prettyDay('2027-01-01')).toBe('1월 1일 금요일');
  });
  it('자정 직전·직후는 다른 날로 기록(하루 한 장이 날짜별)', () => {
    let d = emptyData('s');
    d = draw(d, dayOf(new Date(2026, 11, 31, 23, 59, 59)), 'love', 0);
    d = draw(d, dayOf(new Date(2027, 0, 1, 0, 0, 1)), 'work', 2);
    expect(Object.keys(d.draws).sort()).toEqual(['2026-12-31', '2027-01-01']);
    expect(isEvening(new Date(2026, 11, 31, 17, 59))).toBe(false);
    expect(isEvening(new Date(2026, 11, 31, 18, 0))).toBe(true);
  });
});
