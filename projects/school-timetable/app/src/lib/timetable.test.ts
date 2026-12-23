import { describe, expect, it } from 'vitest';
import {
  addDays,
  addExtra,
  addKid,
  allPacked,
  clampPeriods,
  dateKey,
  dayLabel,
  initialData,
  lessons,
  newKid,
  nextCell,
  nextSchoolDay,
  packList,
  removeExtra,
  removeKid,
  restore,
  sampleKid,
  serialize,
  setCell,
  shortName,
  splitItems,
  streak,
  subjectColor,
  targetDay,
  toText,
  toggleCheck,
  usedSubjects,
  weekDots,
  type Kid,
} from './timetable';

// 2026-12-21 월 ~ 12-25 금, 12-26 토, 12-27 일
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);
const kid = () => sampleKid(newKid('민준', 't1'));
const checkAll = (k: Kid, d: Date) => packList(k, d).reduce((acc, it) => toggleCheck(acc, d, it.name), k);

describe('날짜', () => {
  it('dateKey는 기기 날짜 그대로', () => {
    expect(dateKey(at(2026, 12, 23, 0, 5))).toBe('2026-12-23');
    expect(dateKey(at(2026, 12, 23, 23, 59))).toBe('2026-12-23');
  });
  it('addDays는 달·해를 넘는다', () => {
    expect(dateKey(addDays(at(2026, 12, 31), 1))).toBe('2027-01-01');
    expect(dateKey(addDays(at(2027, 3, 1), -1))).toBe('2027-02-28');
  });
});

describe('보여 줄 날', () => {
  it('등교일 오후 3시 전에는 오늘', () => {
    expect(dateKey(targetDay(kid(), at(2026, 12, 23, 7, 30))!)).toBe('2026-12-23');
    expect(dateKey(targetDay(kid(), at(2026, 12, 23, 14, 59))!)).toBe('2026-12-23');
  });
  it('오후 3시부터는 다음 등교일', () => {
    expect(dateKey(targetDay(kid(), at(2026, 12, 23, 15, 0))!)).toBe('2026-12-24');
  });
  it('금요일 저녁·토·일은 월요일', () => {
    expect(dateKey(targetDay(kid(), at(2026, 12, 25, 19))!)).toBe('2026-12-28');
    expect(dateKey(targetDay(kid(), at(2026, 12, 26, 9))!)).toBe('2026-12-28');
    expect(dateKey(targetDay(kid(), at(2026, 12, 27, 21))!)).toBe('2026-12-28');
  });
  it('수업이 없는 요일은 건너뛴다', () => {
    const k = kid();
    k.table[3] = k.table[3].map(() => ''); // 목요일 비움
    expect(dateKey(nextSchoolDay(k, at(2026, 12, 23))!)).toBe('2026-12-25');
  });
  it('시간표가 비면 null', () => {
    expect(targetDay(newKid('a'), at(2026, 12, 23))).toBeNull();
    expect(nextSchoolDay(newKid('a'), at(2026, 12, 23))).toBeNull();
  });
  it('이름: 오늘·내일·요일·날짜', () => {
    const now = at(2026, 12, 23, 20);
    expect(dayLabel(at(2026, 12, 23), now).short).toBe('오늘');
    expect(dayLabel(at(2026, 12, 24), now)).toEqual({ short: '내일', long: '12월 24일 목요일' });
    expect(dayLabel(at(2026, 12, 28), now).short).toBe('월요일');
    expect(dayLabel(at(2027, 1, 4), now).short).toBe('1월 4일');
  });
});

describe('수업', () => {
  it('뒤쪽 빈칸은 빼고, 중간 빈칸은 둔다', () => {
    const k = kid();
    expect(lessons(k, at(2026, 12, 21)).map((x) => x.subject)).toEqual(['국어', '수학', '체육', '사회', '음악']);
    k.table[0][2] = '';
    expect(lessons(k, at(2026, 12, 21)).map((x) => x.subject)).toEqual(['국어', '수학', '', '사회', '음악']);
  });
  it('보이는 교시 수를 줄이면 뒤 교시는 안 나온다', () => {
    const k = { ...kid(), periods: 4 };
    expect(lessons(k, at(2026, 12, 22)).length).toBe(4);
    expect(clampPeriods(9)).toBe(7);
    expect(clampPeriods(1)).toBe(4);
  });
  it('주말은 수업 없음', () => {
    expect(lessons(kid(), at(2026, 12, 26))).toEqual([]);
  });
});

describe('준비물', () => {
  it('쉼표·가운뎃점·줄바꿈으로 나누고 같은 것은 하나', () => {
    expect(splitItems('체육복, 물병·물병\n 리코더 ,,')).toEqual(['체육복', '물병', '리코더']);
    expect(splitItems('아주아주아주긴준비물이름입니다')).toEqual(['아주아주아주긴준비물이름']);
    expect(splitItems(undefined)).toEqual([]);
  });
  it('요일 → 과목(교시 순) → 그날만, 같은 이름은 합친다', () => {
    let k = kid();
    k.items['사회'] = '사회 교과서, 물병';
    k = addExtra(k, at(2026, 12, 21), '우유갑, 실내화');
    const list = packList(k, at(2026, 12, 21));
    expect(list.map((x) => x.name)).toEqual(['실내화', '체육복', '물병', '사회 교과서', '리코더', '우유갑']);
    expect(list.find((x) => x.name === '물병')!.from).toEqual(['체육', '사회']);
    expect(list.find((x) => x.name === '실내화')!.from).toEqual(['월요일', '그날만']);
  });
  it('처음 넣는 과목은 기본 준비물을 채우고, 지운 준비물은 다시 채우지 않는다', () => {
    let k = newKid('a');
    k = setCell(k, 0, 0, '체육');
    expect(k.items['체육']).toBe('체육복, 물병');
    k = { ...k, items: { ...k.items, 체육: '' } };
    k = setCell(k, 1, 0, '체육');
    expect(k.items['체육']).toBe('');
  });
  it('다 챙기면 그날이 기록되고, 하나 풀면 빠진다', () => {
    const d = at(2026, 12, 21);
    let k = checkAll(kid(), d);
    expect(allPacked(k, d)).toBe(true);
    expect(k.packed).toEqual(['2026-12-21']);
    k = toggleCheck(k, d, '체육복');
    expect(k.packed).toEqual([]);
  });
  it('다 챙긴 뒤 그날만 준비물을 더하면 다시 덜 챙긴 날, 지우면 다시 다 챙긴 날', () => {
    const d = at(2026, 12, 21);
    let k = checkAll(kid(), d);
    k = addExtra(k, d, '줄넘기');
    expect(k.packed).toEqual([]);
    k = removeExtra(k, d, '줄넘기');
    expect(k.packed).toEqual(['2026-12-21']);
  });
  it('준비물이 하나도 없는 날은 다 챙긴 날로 치지 않는다', () => {
    const k = setCell(newKid('a'), 0, 0, '국어');
    expect(allPacked(k, at(2026, 12, 21))).toBe(false);
  });
});

describe('가방 싸기 며칠째', () => {
  it('등교일만 이어서 센다(주말 건너뜀)', () => {
    let k = kid();
    for (const d of [at(2026, 12, 24), at(2026, 12, 25), at(2026, 12, 28)]) k = checkAll(k, d);
    expect(streak(k, at(2026, 12, 28))).toBe(3);
  });
  it('보여 주는 날을 아직 안 챙겼으면 앞 등교일까지 센다', () => {
    let k = kid();
    k = checkAll(k, at(2026, 12, 24));
    k = checkAll(k, at(2026, 12, 25));
    expect(streak(k, at(2026, 12, 28))).toBe(2);
  });
  it('중간에 빠진 등교일이 있으면 거기서 끊긴다', () => {
    let k = kid();
    k = checkAll(k, at(2026, 12, 22));
    k = checkAll(k, at(2026, 12, 24));
    expect(streak(k, at(2026, 12, 24))).toBe(1);
  });
  it('이번 주 다섯 칸', () => {
    let k = kid();
    k.table[2] = k.table[2].map(() => '');
    k = checkAll(k, at(2026, 12, 21));
    const dots = weekDots(k, at(2026, 12, 22));
    expect(dots.map((x) => x.state)).toEqual(['packed', 'school', 'off', 'school', 'school']);
    expect(dots.findIndex((x) => x.isTarget)).toBe(1);
  });
});

describe('표 고치기', () => {
  it('다음 칸: 같은 요일 다음 교시 → 다음 요일 1교시 → 끝', () => {
    const k = { ...newKid('a'), periods: 5 };
    expect(nextCell(k, 0, 0)).toEqual([0, 1]);
    expect(nextCell(k, 0, 4)).toEqual([1, 0]);
    expect(nextCell(k, 4, 4)).toBeNull();
  });
  it('과목 이름은 6자까지, 쓰인 과목은 기본 순서 → 직접 넣은 것', () => {
    let k = newKid('a');
    k = setCell(k, 0, 0, '  코딩 동아리 활동  ');
    k = setCell(k, 0, 1, '체육');
    k = setCell(k, 1, 0, '국어');
    expect(k.table[0][0]).toBe('코딩 동아리');
    expect(usedSubjects(k)).toEqual(['국어', '체육', '코딩 동아리']);
  });
  it('짧은 이름과 색', () => {
    expect(shortName('슬기로운생활')).toBe('슬생');
    expect(shortName('국어')).toBe('국어');
    expect(subjectColor('국어')).toBe(0);
    expect(subjectColor('코딩')).toBe(subjectColor('코딩'));
    expect(subjectColor('코딩')).toBeLessThan(8);
  });
});

describe('아이 여러 명', () => {
  it('3명까지, 1명은 남긴다', () => {
    let d = initialData();
    d = addKid(d, '둘째');
    d = addKid(d, '');
    expect(d.kids.map((k) => k.name)).toEqual(['첫째', '둘째', '셋째']);
    expect(d.cur).toBe(2);
    expect(addKid(d, '넷째').kids.length).toBe(3);
    d = removeKid(d, 2);
    expect(d.cur).toBe(1);
    d = removeKid(removeKid(d, 0), 0);
    expect(d.kids.length).toBe(1);
  });
});

describe('글로 복사', () => {
  it('날짜·교시·준비물', () => {
    const t = toText(kid(), at(2026, 12, 24), at(2026, 12, 23, 20));
    expect(t).toBe('[내일 시간표] 민준 · 12월 24일 목요일\n1교시 과학\n2교시 국어\n3교시 영어\n4교시 음악\n5교시 사회\n6교시 창체\n준비물: 영어 공책, 리코더');
  });
});

describe('저장', () => {
  it('저장하고 그대로 읽는다', () => {
    const d = { ...initialData(), kids: [checkAll(kid(), at(2026, 12, 21))] };
    expect(restore(serialize(d))).toEqual({ data: d, broken: false });
  });
  it('없으면 새로, 깨졌으면 새로 + 알림', () => {
    expect(restore(null).broken).toBe(false);
    expect(restore('{').broken).toBe(true);
    expect(restore('{"kids":[]}').broken).toBe(true);
  });
  it('이상한 값은 고쳐 읽는다', () => {
    const r = restore(JSON.stringify({ kids: [{ name: '아주아주긴아이이름입니다', periods: 99, table: [['국어', 3]], packed: ['2026-12-21', 'x', '2026-12-21'] }], cur: 5 }));
    const k = r.data.kids[0];
    expect(k.name).toBe('아주아주긴아이이');
    expect(k.periods).toBe(7);
    expect(k.table[0].slice(0, 2)).toEqual(['국어', '']);
    expect(k.table.length).toBe(5);
    expect(k.packed).toEqual(['2026-12-21']);
    expect(r.data.cur).toBe(0);
  });
});
