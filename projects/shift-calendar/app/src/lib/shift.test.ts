import { describe, expect, it } from 'vitest';
import * as S from './shift';

const T = '2026-12-30'; // 수요일
const preset = (id: string) => S.PRESETS.find((p) => p.id === id)!;
const make = (id: string, idx = 0, more: Partial<S.Data> = {}): S.Data => {
  const p = preset(id);
  return { ...S.empty(T), ready: true, cycle: p.cycle, slots: p.slots, offName: p.offName, anchor: S.anchorFor(T, idx), ...more };
};
const line = (d: S.Data, from: string, n: number) => Array.from({ length: n }, (_, i) => S.kindAt(d, S.addDays(from, i)) ?? '-').join('');
const at = (s: string) => S.parseClock(s)!;

describe('순서', () => {
  it('오늘이 첫째 날이면 오늘부터 순서대로', () => expect(line(make('dnoo'), T, 9)).toBe('DNOODNOOD'));
  it('오늘이 셋째 날', () => expect(line(make('ddoo', 2), T, 8)).toBe('OONNOODD'));
  it('기준일보다 앞선 날도 이어진다', () => expect(line(make('dnoo'), '2026-12-22', 8)).toBe('DNOODNOO'));
  it('1년 뒤 같은 자리', () => expect(S.kindAt(make('ddoo'), S.addDays(T, 8 * 46))).toBe('D'));
  it('윤년 2월을 지나도 하루씩', () => expect(line(make('ddoo', 0, { anchor: '2028-02-27' }), '2028-02-27', 8)).toBe('DDOONNOO'));
  it('자리 번호를 되돌려 읽는다', () => {
    for (let i = 0; i < 21; i++) expect(S.indexOf(preset('five').cycle, S.anchorFor(T, i), T)).toBe(i);
  });
  it('견본의 되풀이 날수가 설명과 같다', () => {
    for (const p of S.PRESETS) {
      const m = /^(\d+)일마다/.exec(p.sub);
      if (m) expect(p.cycle.length).toBe(Number(m[1]));
    }
    expect(preset('five').cycle).toBe('D'.repeat(5) + 'OO' + 'E'.repeat(5) + 'OO' + 'N'.repeat(5) + 'OO');
  });
  it('순서가 없으면 미정', () => {
    const d = make('free');
    expect([S.kindAt(d, T), S.nameOf(d, null), S.indexOf('', T, T)]).toEqual([null, '미정', 0]);
  });
});

describe('바뀐 날', () => {
  it('바꾼 날만 바뀐다', () => expect(line(S.paint(make('dnoo'), '2026-12-31', 'O'), T, 4)).toBe('DOOO'));
  it('원래 근무로 칠하면 표시가 사라진다', () => expect(S.paint(S.paint(make('dnoo'), T, 'O'), T, 'D').changes).toEqual({}));
  it('원래대로', () => expect(S.paint(make('dnoo', 0, { changes: { [T]: 'N' } }), T, null).changes).toEqual({}));
  it('순서 없는 달력에도 칠하고 비운다', () => {
    const d = S.paint(make('free'), T, 'E');
    expect(S.kindAt(d, T)).toBe('E');
    expect(S.kindAt(S.paint(d, T, null), T)).toBeNull();
  });
  it('쓰는 근무 종류', () => {
    expect(S.usedWork(make('dnoo'))).toEqual(['D', 'N']);
    expect(S.usedWork(make('dnoo', 0, { changes: { [T]: 'E' } }))).toEqual(['D', 'E', 'N']);
    expect(S.usedWork(make('free'))).toEqual(['D', 'E', 'N']);
  });
});

describe('지금', () => {
  it('시작 전', () => expect(S.nowState(make('dnoo'), T, at('06:30'))).toEqual({ state: 'before', kind: 'D', start: 420, left: 30 }));
  it('근무 중과 끝', () => {
    expect(S.nowState(make('dnoo'), T, at('07:00'))).toEqual({ state: 'working', kind: 'D', end: 1140, left: 720, tomorrow: false });
    expect(S.nowState(make('dnoo'), T, at('19:00'))).toEqual({ state: 'done', kind: 'D' });
  });
  it('야간 저녁에는 내일 끝난다', () => expect(S.nowState(make('dnoo', 1), T, at('22:00'))).toEqual({ state: 'working', kind: 'N', end: 420, left: 540, tomorrow: true }));
  it('자정을 넘긴 야간은 다음 날 아침까지 근무 중', () => {
    const d = make('dnoo', 2);
    expect(S.nowState(d, T, at('03:00'))).toEqual({ state: 'working', kind: 'N', end: 420, left: 240, tomorrow: false });
    expect(S.nowState(d, T, at('07:00'))).toEqual({ state: 'off' });
  });
  it('이틀 이어 야간이면 아침 퇴근 뒤 다시 시작 전', () => {
    const d = make('ddnn', 3);
    expect(S.nowState(d, T, at('06:59')).state).toBe('working');
    expect(S.nowState(d, T, at('12:00'))).toEqual({ state: 'before', kind: 'N', start: 1140, left: 420 });
  });
  it('24시간 당번은 다음 날 같은 시각에 끝난다', () => {
    expect(S.nowState(make('full'), T, at('10:00'))).toEqual({ state: 'working', kind: 'D', end: 540, left: 1380, tomorrow: true });
    expect(S.nowState(make('full', 1), T, at('08:00')).state).toBe('working');
    expect(S.nowState(make('full', 1), T, at('09:00'))).toEqual({ state: 'off' });
  });
  it('앞 근무가 끝나기 전에 오늘 근무가 시작되면 오늘 것을 보여 준다', () => {
    const d = make('full', 0, { changes: { '2026-12-29': 'N', [T]: 'D' }, slots: { ...preset('full').slots, N: { name: '야간', start: 1140, end: 600 } } });
    expect(S.nowState(d, T, at('09:30'))).toMatchObject({ state: 'working', kind: 'D' });
  });
  it('자정에 끝나는 근무는 다음 날로 번지지 않는다', () => {
    const d = make('dnoo', 1, { slots: { ...preset('dnoo').slots, D: { name: '저녁', start: 960, end: 0 } } });
    expect(S.morningEnd(d, T)).toBeNull();
    expect(S.nowState(d, S.addDays(T, -1), at('23:00'))).toMatchObject({ state: 'working', left: 60 });
  });
  it('비어 있는 날', () => expect(S.nowState(make('free'), T, 600)).toEqual({ state: 'unknown' }));
});

describe('쉬는 날', () => {
  it('다음 쉬는 날과 이어 쉬는 날수', () => expect(S.nextOff(make('dnoo'), T)).toEqual({ day: '2027-01-01', inDays: 2, run: 2 }));
  it('오늘 쉬는 중이어도 내일부터 찾는다', () => expect(S.nextOff(make('dnoo', 3), T)).toEqual({ day: '2027-01-02', inDays: 3, run: 2 }));
  it('연차를 붙이면 길어진다', () => expect(S.nextOff(S.paint(make('dnoo'), '2027-01-03', 'O'), T)?.run).toBe(3));
  it('쉬는 날이 없으면 null', () => expect(S.nextOff(make('dnoo', 0, { cycle: 'DN' }), T)).toBeNull());
  it('야간 다음 날은 아침 퇴근', () => {
    expect(S.morningEnd(make('dnoo'), '2027-01-01')).toBe(420);
    expect(S.morningEnd(make('dnoo'), '2027-01-02')).toBeNull();
  });
});

describe('같이 쉬는 날', () => {
  const week: S.Mate = { name: '가족', mode: 'week', off: [0, 6], cycle: '', anchor: T };
  it('상대가 없으면 비어 있다', () => expect(S.sharedDays(make('dnoo'), T)).toEqual([]));
  it('주말에 쉬는 가족과 겹치는 날', () => {
    const d = make('dnoo', 0, { mate: week });
    const days = S.sharedDays(d, T);
    expect(days[0]).toBe('2027-01-02');
    expect(days).toHaveLength(5);
    for (const x of days) expect([S.kindAt(d, x), [0, 6].includes(S.weekday(x))]).toEqual(['O', true]);
  });
  it('둘 다 교대근무', () => {
    const d = make('dnoo', 0, { mate: { ...week, mode: 'shift', cycle: 'ONDO', anchor: T } });
    // 나 DNOO, 상대 ONDO → 넷째 날마다
    expect(S.sharedDays(d, T, 2)).toEqual(['2027-01-02', '2027-01-06']);
  });
  it('순서를 안 넣은 교대 상대는 겹치는 날이 없다', () => expect(S.sharedDays(make('dnoo', 0, { mate: { ...week, mode: 'shift' } }), T)).toEqual([]));
});

describe('달력과 글', () => {
  it('달 날수와 넘기기', () => {
    expect([S.monthDays('2027-02').length, S.monthDays('2028-02').length, S.addMonths('2026-12', 1), S.addMonths('2027-01', -1)]).toEqual([28, 29, '2027-01', '2026-12']);
  });
  it('요일', () => expect(S.dateText(T)).toBe('12월 30일 수요일'));
  it('달마다 세기', () => {
    const c = S.countMonth(make('dnoo'), '2027-01');
    expect(c.reduce((a, x) => a + x.n, 0)).toBe(31);
    expect(c.map((x) => x.kind)).toEqual(['D', 'N', 'O']);
  });
  it('근무표 글', () => {
    const d = make('free', 0, { changes: { '2027-01-01': 'D', '2027-01-02': 'D', '2027-01-03': 'O', '2027-01-05': 'N' } });
    expect(S.monthText(d, '2027-01')).toBe('[2027년 1월 근무표]\n1~2일 주간\n3일 휴무\n5일 야간\n주간 2일 · 야간 1일 · 휴무 1일');
  });
  it('시각 글', () => {
    expect([S.slotText({ name: '', start: 420, end: 1140 }), S.slotText({ name: '', start: 1140, end: 420 })]).toEqual(['07:00 ~ 19:00', '19:00 ~ 다음 날 07:00']);
    expect([S.leftText(90), S.leftText(60), S.leftText(5), S.leftText(0)]).toEqual(['1시간 30분', '1시간', '5분', '곧']);
    expect([S.parseClock('23:59'), S.parseClock('24:00'), S.parseClock('')]).toEqual([1439, null, null]);
  });
});

describe('저장값', () => {
  it('그대로 되살린다', () => {
    const d = make('five', 4, { changes: { [T]: 'O' }, mate: { name: '엄마', mode: 'week', off: [1], cycle: '', anchor: T } });
    expect(S.restore(JSON.stringify(d), T)).toEqual({ data: d, broken: false });
  });
  it('처음이거나 깨졌으면 새로', () => {
    expect(S.restore(null, T)).toEqual({ data: S.empty(T), broken: false });
    expect(S.restore('{', T).broken).toBe(true);
    expect(S.restore('{"v":2}', T).broken).toBe(true);
  });
  it('이상한 값은 버린다', () => {
    const r = S.restore(JSON.stringify({ v: 1, ready: true, cycle: 'DXNO', anchor: '2026-02-31', slots: { D: { name: '  ', start: -5, end: 99999 } }, changes: { [T]: 'Z', bad: 'D', '2027-01-01': 'O' }, mate: { off: [6, 6, 9, 'a'] } }), T).data;
    expect([r.cycle, r.anchor, r.slots.D, r.changes]).toEqual(['DNO', T, S.empty(T).slots.D, { '2027-01-01': 'O' }]);
    expect(r.mate).toEqual({ name: '가족', mode: 'week', off: [6], cycle: '', anchor: T });
  });
  it('이름은 글자 수만큼 자른다', () => expect([S.cleanText('  긴 이름이에요 ', 4, ''), S.cleanText(' ', 4, '휴무')]).toEqual(['긴 이름', '휴무']));
});
