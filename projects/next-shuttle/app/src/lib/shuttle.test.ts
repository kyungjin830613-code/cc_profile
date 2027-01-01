import { describe, expect, it } from 'vitest';
import * as S from './shuttle';

const T = (s: string) => S.parseTimes(s).times;
const line = (x: Partial<S.Line> = {}): S.Line => ({ id: 'a', name: '아파트 셔틀', walk: 5, when: 'any', tables: { wd: T('07:10 07:40 08:10'), sat: T('09:00'), sun: [] }, ...x });
const data = (l: S.Line, o: S.Data['override'] = null): S.Data => ({ v: 1, lines: [l], override: o });
const WED = '2027-01-13';
const FRI = '2027-01-15';

describe('글 → 시각표', () => {
  it('07:10 꼴을 읽고 정렬·중복 빼기', () => expect(T('07:40, 07:10 / 07:40')).toEqual([430, 460]));
  it('전각 쌍점과 한 자리 시', () => expect(T('7：10')).toEqual([430]));
  it('7시 10분 / 7시', () => expect(T('7시 10분 8시')).toEqual([430, 480]));
  it('7시 10 40 (시 뒤에 분만)', () => expect(T('7시 10 40\n8시: 05, 30')).toEqual([430, 460, 485, 510]));
  it('7시 10분, 40분', () => expect(T('7시 10분, 40분')).toEqual([430, 460]));
  it('07 | 10 40 (표 모양)', () => expect(T('07 | 10 40\n08 | 00')).toEqual([430, 460, 480]));
  it('0710 네 자리', () => expect(T('0710 1830')).toEqual([430, 1110]));
  it('오후·오전', () => expect(T('오전 7:10 오후 3시 20분 12:30')).toEqual([430, 750, 920]));
  it('오전 12시는 자정', () => expect(T('오전 12:10')).toEqual([1450]));
  it('자정 넘은 차는 그날 맨 뒤', () => expect(T('00:10 23:40')).toEqual([1420, 1450]));
  it('24:10도 읽는다', () => expect(T('24:10')).toEqual([1450]));
  it('새벽 4시는 첫차 쪽', () => expect(T('04:00 03:59')).toEqual([240, 1679]));
  it('없는 시각은 못 읽은 조각으로', () => expect(S.parseTimes('07:80 29:10 07:10')).toEqual({ times: [430], bad: ['07:80', '29:10'] }));
  it('30분 간격은 시각이 아니다', () => expect(S.parseTimes('7시 10분 (30분 간격)')).toEqual({ times: [430], bad: ['30분 간격'] }));
  it('노선 번호 같은 숫자는 빼고 알린다', () => expect(S.parseTimes('101 07:10')).toEqual({ times: [430], bad: ['101'] }));
  it('숫자 하나만 있는 줄은 시각이 아니다', () => expect(S.parseTimes('3')).toEqual({ times: [], bad: ['3'] }));
  it('제목 줄은 건너뛴다', () => expect(S.parseTimes('[3 10 셔틀]\n07:10')).toEqual({ times: [430], bad: [] }));
  it('빈 글', () => expect(S.parseTimes(' \n')).toEqual({ times: [], bad: [] }));
  it('많아도 150대까지', () => expect(T(S.toText(S.everyN(240, 1679, 5))).length).toBe(S.TIMES_MAX));
  it('새벽 1시 뒤 차는 오후일 수 있다', () => {
    expect(S.looksLikePm(T('1:10'))).toBe(true);
    expect(S.looksLikePm(T('00:30 13:10'))).toBe(false);
  });
});

describe('채우기와 나누기', () => {
  it('첫차·막차·간격', () => expect(S.everyN(420, 480, 25)).toEqual([420, 445, 470]));
  it('간격 0·거꾸로면 비운다', () => expect([S.everyN(420, 480, 0), S.everyN(480, 420, 10), S.everyN(420, 480, NaN)]).toEqual([[], [], []]));
  it('시각 칸', () => expect([S.parseClock('07:10'), S.parseClock('00:20'), S.parseClock('')]).toEqual([430, 1460, null]));
  it('합치기', () => expect(S.merge([430, 460], [460, 400])).toEqual([400, 430, 460]));
  it('시마다 묶기', () => expect(S.byHour([430, 460, 485]).map((r) => [r.hour, r.times.length])).toEqual([[7, 2], [8, 1]]));
  it('복사한 글을 그대로 다시 읽는다', () => {
    const l = line({ name: '3번 셔틀', tables: { wd: T('07:10 07:40 23:50 00:20'), sat: [], sun: [] } });
    expect(S.shareText(l, 'wd')).toBe('[3번 셔틀 평일 시각표]\n07:10 07:40\n23:50\n00:20');
    expect(S.parseTimes(S.shareText(l, 'wd'))).toEqual({ times: l.tables.wd, bad: [] });
  });
});

describe('운행일', () => {
  it('새벽 3시 59분까지는 전날', () => expect(S.serviceNow(new Date(2027, 0, 14, 0, 30))).toEqual({ day: WED, min: 1470 }));
  it('새벽 4시부터 오늘', () => expect(S.serviceNow(new Date(2027, 0, 14, 4, 0))).toEqual({ day: '2027-01-14', min: 240 }));
  it('초가 있으면 올린다', () => expect(S.serviceNow(new Date(2027, 0, 13, 7, 0, 1)).min).toBe(421));
  it('요일마다 시각표', () => expect([WED, '2027-01-16', '2027-01-17'].map((d) => S.typeOf(S.empty(), d))).toEqual(['wd', 'sat', 'sun']));
  it('오늘만 바꾸기는 그날만', () => {
    const d = S.withType(data(line()), WED, 'sun');
    expect([S.typeOf(d, WED), S.typeOf(d, '2027-01-14')]).toEqual(['sun', 'wd']);
    expect(S.withType(d, WED, 'wd').override).toBe(null);
  });
  it('해를 넘긴 날짜', () => expect([S.addDays('2026-12-31', 1), S.dateText('2027-01-01')]).toEqual(['2027-01-01', '1월 1일 금요일']));
});

describe('다음 차', () => {
  const at = (min: number, l = line(), day = WED) => S.nextFor(data(l), l, day, min);
  it('걷는 시간을 뺀 나갈 시각', () => expect(at(420)).toEqual({ state: 'go', t: 430, depart: 10, leave: 5, then: [460, 490], last: 490, isLast: false, missed: null }));
  it('딱 맞으면 지금 나가기', () => expect(at(425)).toMatchObject({ t: 430, leave: 0 }));
  it('늦은 차는 건너뛰고 알린다', () => expect(at(426)).toMatchObject({ state: 'go', t: 460, leave: 29, missed: 430 }));
  it('막차', () => expect(at(470)).toMatchObject({ t: 490, isLast: true, then: [] }));
  it('끝나면 다음 첫차', () => expect(at(491)).toEqual({ state: 'over', first: { day: '2027-01-14', t: 430, inDays: 1 }, ran: true, missed: null }));
  it('막차에 늦었을 때', () => expect(at(488)).toMatchObject({ state: 'over', missed: 490 }));
  it('토·일이 비면 월요일로', () => {
    const l = line({ tables: { wd: [430], sat: [], sun: [] } });
    expect(at(600, l, FRI)).toMatchObject({ first: { day: '2027-01-18', inDays: 3 } });
    expect(at(600, l, '2027-01-16')).toMatchObject({ ran: false });
  });
  it('시각표가 다 비었으면 없음', () => expect(at(600, line({ tables: { wd: [], sat: [], sun: [] } }))).toMatchObject({ state: 'over', first: null }));
  it('자정 넘은 막차를 새벽에도 센다', () => {
    const l = line({ walk: 0, tables: { wd: T('23:40 00:20'), sat: [], sun: [] } });
    const n = S.serviceNow(new Date(2027, 0, 14, 0, 5));
    expect(S.nextFor(data(l), l, n.day, n.min)).toMatchObject({ t: 1460, depart: 15, isLast: true });
  });
  it('남은 시간 글', () => expect([0, 59, 60, 95].map(S.leftText)).toEqual(['0분', '59분', '1시간', '1시간 35분']));
});

describe('순서와 저장', () => {
  const ls = [line({ id: 'x', when: 'pm' }), line({ id: 'y' }), line({ id: 'z', when: 'am' })];
  it('오전엔 가는 편 먼저', () => expect(S.ordered(ls, 719).map((l) => l.id)).toEqual(['z', 'y', 'x']));
  it('오후엔 오는 편 먼저, 자정 넘어도', () => expect([S.ordered(ls, 720), S.ordered(ls, 1450)].map((o) => o[0].id)).toEqual(['x', 'x']));
  it('저장값 왕복', () => {
    const d = data(line(), { day: WED, type: 'sun' });
    expect(S.restore(JSON.stringify(d))).toEqual({ data: d, broken: false });
  });
  it('처음이면 빈 값, 깨졌으면 알림', () => {
    expect(S.restore(null)).toEqual({ data: S.empty(), broken: false });
    for (const bad of ['{', 'null', '{"v":2}', '{"v":1}']) expect(S.restore(bad)).toEqual({ data: S.empty(), broken: true });
  });
  it('깨진 차만 빼고 살린다', () => {
    const r = S.restore(JSON.stringify({ v: 1, lines: [line(), { name: 'x' }, line({ id: 'b', walk: 999 })], override: null }));
    expect([r.broken, r.data.lines.length, r.data.lines[1].walk]).toEqual([true, 2, 60]);
  });
  it('이름 자르기', () => expect(S.cut('🚌🚌🚌', 2)).toBe('🚌🚌'));
});
