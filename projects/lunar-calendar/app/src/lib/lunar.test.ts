import { describe, expect, it } from 'vitest';
import * as L from './lunar';

const D = (s: string): L.Ymd => { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; };
const S = (a: L.Ymd | undefined) => a && `${a.y}-${String(a.m).padStart(2, '0')}-${String(a.d).padStart(2, '0')}`;
const lun = (s: string) => { const l = L.toLunar(D(s))!; return `${l.y}-${l.leap ? '윤' : ''}${l.m}-${l.d}`; };
const names = (s: string) => L.marks(D(s)).map((x) => x.name);
const F = (m: number, d: number, name = '제사'): L.Family => ({ id: 'n1', name, kind: 'jesa', m, d });

describe('음력 변환', () => {
  it('알려진 설날·추석과 맞는다', () => {
    for (const s of ['2024-02-10', '2025-01-29', '2026-02-17', '2027-02-07', '2028-01-27']) expect(lun(s).endsWith('-1-1')).toBe(true);
    for (const s of ['2024-09-17', '2025-10-06', '2026-09-25', '2027-09-15']) expect(lun(s).endsWith('-8-15')).toBe(true);
  });
  it('오늘(2026-12-25)은 음력 11월 17일', () => expect(lun('2026-12-25')).toBe('2026-11-17'));
  it('윤달: 2025년 윤6월, 2023년 윤2월', () => {
    expect(L.leapMonth(2025)).toBe(6);
    expect(L.leapMonth(2023)).toBe(2);
    expect(lun('2025-07-25')).toBe('2025-윤6-1');
  });
  it('2017년 2월 초하루는 2월 26일(합삭 23:58)', () => expect(lun('2017-02-26')).toBe('2017-2-1'));
  it('1931~2049년 모든 날이 양력 → 음력 → 양력으로 되돌아온다', () => {
    let bad = 0;
    for (let n = L.num(D('1931-01-01')); n <= L.num(D('2049-12-31')); n++) {
      const l = L.toLunar(L.fromNum(n));
      const back = l && L.toSolar(l.y, l.m, l.d, l.leap);
      if (!back || L.num(back.date) !== n || back.short) bad++;
    }
    expect(bad).toBe(0);
  });
  it('해와 해 사이가 비거나 겹치지 않는다', () => {
    for (let y = L.LUNAR_LAST - 118; y < L.LUNAR_LAST; y++) {
      const last = L.lunarMonths(y).at(-1)!;
      expect(last.m).toBe(12);
      expect(last.start + last.len).toBe(L.lunarMonths(y + 1)[0].start);
    }
  });
  it('30일이 없는 달은 29일로 당긴다', () => {
    const x = L.lunarMonths(2026).find((k) => k.len === 29 && !k.leap)!;
    const r = L.toSolar(2026, x.m, 30)!;
    expect(r.short).toBe(true);
    expect(L.toLunar(r.date)!.d).toBe(29);
  });
  it('표 밖·없는 윤달은 null', () => {
    expect(L.toLunar(D('1929-05-05'))).toBeNull();
    expect(L.toLunar(D('2050-06-01'))).toBeNull();
    expect(L.toSolar(2026, 3, 1, true)).toBeNull();
  });
  it('요일·날짜 검사', () => {
    expect(L.WEEK[L.weekday(D('2026-12-25'))]).toBe('금');
    expect(L.WEEK[L.weekday(D('1950-06-25'))]).toBe('일');
    expect(L.isDate(D('2027-02-29'))).toBe(false);
    expect(L.isDate(D('2028-02-29'))).toBe(true);
  });
});

describe('명절·절기·복날', () => {
  it('절기', () => {
    expect(names('2025-12-22')).toContain('동지');
    expect(names('2026-03-20')).toContain('춘분');
    expect(names('2030-02-18')).toContain('우수');
    const t = L.nextTerm(D('2026-12-25'))!;
    expect([L.TERM_NAMES[t.index], S(t.date), t.left]).toEqual(['소한', '2027-01-05', 11]);
  });
  it('절기 당일에는 그다음 절기를 센다', () => expect(L.TERM_NAMES[L.nextTerm(D('2026-12-22'))!.index]).toBe('소한'));
  it('복날 2025·2026·2027', () => {
    const b = (y: number) => L.boknal(y).map((x) => S(L.fromNum(x.n)));
    expect(b(2025)).toEqual(['2025-07-20', '2025-07-30', '2025-08-09']);
    expect(b(2026)).toEqual(['2026-07-15', '2026-07-25', '2026-08-14']);
    expect(b(2027)).toEqual(['2027-07-20', '2027-07-30', '2027-08-09']);
  });
  it('한식 2026-04-06', () => expect(names('2026-04-06')).toContain('한식'));
  it('명절 이름', () => {
    expect(names('2027-02-07')).toContain('설날');
    expect(names('2027-02-06')).toContain('섣달그믐');
    expect(names('2026-05-24')).toContain('부처님오신날');
    expect(names('2026-12-25')).toEqual(['성탄절']);
  });
  it('절기 이름과 풀이는 24개씩', () => expect([L.TERM_NAMES.length, L.TERM_NOTES.length]).toEqual([24, 24]));
});

describe('달 모양', () => {
  it('초하루는 어둡고 보름은 밝다', () => {
    expect(L.moon({ d: 1, len: 30 }).lit).toBe(0);
    expect(L.moon({ d: 16, len: 30 }).lit).toBe(1);
    expect(L.moon({ d: 15, len: 29 }).name).toBe('둥근 보름달');
  });
  it('차는 달은 오른쪽, 기우는 달은 왼쪽이 밝다', () => {
    expect(L.moon({ d: 8, len: 30 }).right).toBe(true);
    expect(L.moon({ d: 23, len: 30 }).right).toBe(false);
    expect(L.moonPath(0.2, true, 10)).toContain('0 0 1 0 10');
    expect(L.moonPath(0.2, false, 10)).toContain('0 0 0 0 10');
  });
});

describe('장날', () => {
  it('2·7장은 2, 7, 12, 17, 22, 27일', () => expect(L.marketDays(2)).toEqual([2, 7, 12, 17, 22, 27]));
  it('5·10장은 30일까지', () => expect(L.marketDays(0)).toEqual([5, 10, 15, 20, 25, 30]));
  it('이름표', () => expect(L.MARKET_ENDS.map(L.endLabel)).toEqual(['1·6', '2·7', '3·8', '4·9', '5·10']));
  it('오늘이 장날이면 0일', () => expect(L.nextMarket({ end: 0 }, D('2026-12-25')).left).toBe(0));
  it('달을 넘겨 찾는다', () => expect(S(L.nextMarket({ end: 2 }, D('2026-12-28')).date)).toBe('2027-01-02'));
  it('31일은 장날로 치지 않는다', () => {
    expect(L.isMarket({ end: 1 }, D('2026-12-31'))).toBe(false);
    expect(S(L.nextMarket({ end: 1 }, D('2026-12-31')).date)).toBe('2027-01-01');
  });
  it('2월 끝에서도 찾는다', () => expect(S(L.nextMarket({ end: 4 }, D('2027-02-25')).date)).toBe('2027-03-04'));
});

describe('집안 날', () => {
  const a = D('2026-12-25');
  it('올해 음력으로 남은 날', () => {
    const c = L.nextFamily(F(11, 20), a)!;
    expect([S(c.date), c.left]).toEqual(['2026-12-28', 3]);
  });
  it('지났으면 다음 음력 해', () => {
    const c = L.nextFamily(F(8, 15), a)!;
    expect(S(c.date)).toBe('2027-09-15');
  });
  it('오늘이면 0일', () => expect(L.nextFamily(F(11, 17), a)!.left).toBe(0));
  it('윤달은 건너뛰고 평달로 센다', () => {
    expect(S(L.nextFamily(F(6, 1), D('2025-06-01'))!.date)).toBe('2025-06-25');
    expect(L.familyOn([F(6, 1)], D('2025-07-25'))).toEqual([]);
    expect(L.familyOn([F(6, 1)], D('2025-06-25'))).toHaveLength(1);
  });
  it('30일은 짧은 달에서 29일 칸에 걸린다', () => {
    const c = L.nextFamily(F(12, 30), a)!;
    expect(L.familyOn([F(12, 30)], c.date)).toHaveLength(1);
  });
  it('가까운 순서로 늘어놓고 글로 만든다', () => {
    const t = L.familyText([F(8, 15, '추석 모임'), F(11, 20, '할아버지 제사')], a);
    expect(t).toBe('[우리 집 음력 날짜]\n할아버지 제사 · 음력 11월 20일 → 2026년 12월 28일 월요일\n추석 모임 · 음력 8월 15일 → 2027년 9월 15일 수요일');
  });
  it('남은 날 말', () => expect([0, 1, 2, 9].map(L.leftText)).toEqual(['오늘', '내일', '모레', '9일 남음']));
});

describe('달력·저장', () => {
  it('달력 칸은 7의 배수, 첫날 요일이 맞다', () => {
    const c = L.monthCells(2026, 12);
    expect(c.length % 7).toBe(0);
    expect(c.findIndex((x) => x?.d === 1)).toBe(2);
  });
  it('달력 범위를 넘지 않는다', () => {
    expect(L.clampMonth(2025, 12)).toEqual({ y: 2026, m: 1 });
    expect(L.clampMonth(2036, 1)).toEqual({ y: 2035, m: 12 });
    expect(L.clampMonth(2027, 0)).toEqual({ y: 2026, m: 12 });
  });
  it('저장 되살리기와 깨진 값', () => {
    const data: L.Data = { v: 1, family: [F(3, 3)], markets: [{ id: 'n1', name: '우리 장', end: 2 }] };
    expect(L.restore(JSON.stringify(data))).toEqual({ data, broken: false });
    expect(L.restore('{').broken).toBe(true);
    expect(L.restore(null)).toEqual({ data: L.EMPTY, broken: false });
    expect(L.restore(JSON.stringify({ v: 1, family: [{ name: 'a', kind: 'x', m: 1, d: 1 }, { name: 'b', kind: 'jesa', m: 13, d: 1 }], markets: [{ name: 'c', end: 9 }] })).data).toEqual(L.EMPTY);
  });
  it('이름은 12자까지, 비면 기본 이름', () => {
    expect(L.cleanName('  가나다라마바사아자차카타파하 ', 'x')).toBe('가나다라마바사아자차카타');
    expect(L.cleanName('  ', '제사')).toBe('제사');
  });
});
