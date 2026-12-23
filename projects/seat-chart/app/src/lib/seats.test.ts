import { describe, expect, it } from 'vitest';
import {
  NAMES_MAX,
  PLANS_MAX,
  clampInt,
  clearSeat,
  emptyData,
  fillInOrder,
  keepKnown,
  parseNames,
  place,
  removePlan,
  resizeGrid,
  resizeList,
  restore,
  roundPos,
  roundSeatPx,
  savePlan,
  seatCount,
  seatLabel,
  serialize,
  swap,
  toText,
  unseated,
  type Layout,
} from './seats';

describe('이름 목록', () => {
  it('줄바꿈·쉼표로 나누고 빈 줄은 버린다', () => {
    expect(parseNames('민준\n서연, 도윤\n\n  하은  ')).toEqual(['민준', '서연', '도윤', '하은']);
  });
  it('같은 이름은 (2)(3)으로 구분', () => {
    expect(parseNames('민준\n민준\n민준')).toEqual(['민준', '민준(2)', '민준(3)']);
  });
  it('10자로 자르고, 구분 표시를 붙여도 10자', () => {
    const long = '가나다라마바사아자차카';
    const r = parseNames(`${long}\n${long}`);
    expect([...r[0]].length).toBe(10);
    expect(r[1].endsWith('(2)')).toBe(true);
    expect([...r[1]].length).toBe(10);
  });
  it(`최대 ${NAMES_MAX}명`, () => {
    expect(parseNames(Array.from({ length: 80 }, (_, i) => `사람${i}`).join('\n'))).toHaveLength(NAMES_MAX);
  });
  it('목록에서 빠진 이름은 자리에서도 빠진다', () => {
    expect(keepKnown(['a', 'b', null], ['b'])).toEqual([null, 'b', null]);
  });
});

describe('자리판 크기', () => {
  it('자리 수', () => {
    expect(seatCount({ shape: 'grid', rows: 3, cols: 4, round: 8 })).toBe(12);
    expect(seatCount({ shape: 'round', rows: 3, cols: 4, round: 8 })).toBe(8);
  });
  it('범위 안의 정수로', () => {
    expect(clampInt(99, { min: 1, max: 10 })).toBe(10);
    expect(clampInt(Number.NaN, { min: 4, max: 10 })).toBe(4);
    expect(clampInt(2.6, { min: 1, max: 10 })).toBe(3);
  });
  it('칸을 늘려도 같은 (줄, 칸) 자리는 그대로', () => {
    // 2줄×2칸: a b / c d → 2줄×3칸
    expect(resizeGrid(['a', 'b', 'c', 'd'], 2, 2, 2, 3)).toEqual(['a', 'b', null, 'c', 'd', null]);
  });
  it('줄을 줄이면 밖의 사람은 자리 없음', () => {
    const s = resizeGrid(['a', 'b', 'c', 'd'], 2, 2, 1, 2);
    expect(s).toEqual(['a', 'b']);
    expect(unseated(['a', 'b', 'c', 'd'], s)).toEqual(['c', 'd']);
  });
  it('둥근 테이블은 앞에서부터', () => {
    expect(resizeList(['a', null, 'c'], 5)).toEqual(['a', null, 'c', null, null]);
    expect(resizeList(['a', null, 'c'], 2)).toEqual(['a', null]);
  });
});

describe('자리에 놓기', () => {
  it('자리 없는 사람을 빈자리에', () => {
    expect(place([null, null], 1, 'a')).toEqual([null, 'a']);
  });
  it('이미 앉은 사람을 옮기면 원래 자리는 빈다', () => {
    expect(place(['a', null, null], 2, 'a')).toEqual([null, null, 'a']);
  });
  it('앉은 사람끼리는 서로 바뀐다', () => {
    expect(place(['a', 'b'], 1, 'a')).toEqual(['b', 'a']);
  });
  it('자리 없는 사람을 남의 자리에 놓으면 그 사람이 자리 없음이 된다', () => {
    const s = place(['a', null], 0, 'c');
    expect(s).toEqual(['c', null]);
    expect(unseated(['a', 'c'], s)).toEqual(['a']);
  });
  it('범위 밖 자리는 무시', () => {
    const s = ['a'];
    expect(place(s, 5, 'b')).toBe(s);
  });
  it('자리끼리 바꾸기·비우기', () => {
    expect(swap(['a', null, 'c'], 0, 1)).toEqual([null, 'a', 'c']);
    expect(clearSeat(['a', 'b'], 1)).toEqual(['a', null]);
  });
  it('빈자리를 이름 순서대로 채운다', () => {
    expect(fillInOrder(['a', 'b', 'c', 'd'], [null, 'b', null])).toEqual(['a', 'b', 'c']);
  });
  it('사람이 모자라면 남는 자리는 비운다', () => {
    expect(fillInOrder(['a'], [null, null])).toEqual(['a', null]);
  });
});

describe('이름표·위치', () => {
  it('줄·칸은 "2줄 3번", 둥근 테이블은 "5번"', () => {
    expect(seatLabel({ shape: 'grid', cols: 4 }, 6)).toBe('2줄 3번');
    expect(seatLabel({ shape: 'round', cols: 4 }, 4)).toBe('5번');
  });
  it('둥근 테이블 1번은 맨 위, 시계 방향', () => {
    const [x0, y0] = roundPos(0, 8);
    expect(x0).toBeCloseTo(0.5, 9);
    expect(y0).toBeCloseTo(0.1, 9);
    const [x2, y2] = roundPos(2, 8);
    expect(x2).toBeCloseTo(0.9, 9);
    expect(y2).toBeCloseTo(0.5, 9);
  });
});

describe('둥근 테이블 자리 크기', () => {
  it('44~56px, 이웃 상자가 안 겹친다', () => {
    for (const w of [276, 296, 340])
      for (let n = 4; n <= 10; n++) {
        const s = roundSeatPx(w, n);
        expect(s).toBeGreaterThanOrEqual(44);
        expect(s).toBeLessThanOrEqual(56);
        const [x0, y0] = roundPos(0, n);
        const [x1, y1] = roundPos(1, n);
        const overlap = Math.abs(x0 - x1) * w < s && Math.abs(y0 - y1) * w < s;
        expect(overlap).toBe(false);
      }
  });
});

describe('글로 옮기기', () => {
  const base: Layout = { shape: 'grid', rows: 2, cols: 2, round: 8, names: ['a', 'b', 'c', 'd'], seats: ['a', null, 'c', 'b'], front: '칠판' };
  it('줄마다 한 줄, 빈자리·자리 없음 표시', () => {
    expect(toText(base)).toBe('[자리 배치표] 2줄 × 2칸\n앞: 칠판\n1줄: a · (빈자리)\n2줄: c · b\n자리 없음: d');
  });
  it('둥근 테이블은 번호 목록', () => {
    const t = toText({ ...base, shape: 'round', round: 4, seats: ['a', 'b', null, 'c'], names: ['a', 'b', 'c'], front: '' });
    expect(t).toBe('[자리 배치표] 둥근 테이블 4자리 (1번부터 시계 방향)\n1. a\n2. b\n3. (빈자리)\n4. c');
  });
});

describe('저장한 배치', () => {
  const l: Layout = { shape: 'grid', rows: 1, cols: 2, round: 8, names: ['a'], seats: ['a', null], front: '' };
  it('맨 앞에 넣고, 같은 제목은 덮어쓴다', () => {
    let p = savePlan([], '1주', l);
    p = savePlan(p, '2주', l);
    p = savePlan(p, '1주', { ...l, seats: [null, 'a'] });
    expect(p.map((x) => x.title)).toEqual(['1주', '2주']);
    expect(p[0].seats).toEqual([null, 'a']);
  });
  it(`최대 ${PLANS_MAX}개, 빈 제목은 '이름 없는 배치'`, () => {
    let p = savePlan([], '  ', l);
    expect(p[0].title).toBe('이름 없는 배치');
    for (let i = 0; i < 8; i++) p = savePlan(p, `배치${i}`, l);
    expect(p).toHaveLength(PLANS_MAX);
    expect(removePlan(p, '배치7').map((x) => x.title)).not.toContain('배치7');
  });
  it('저장한 배치는 지금 배치와 따로 논다(복사본)', () => {
    const seats = ['a', null];
    const p = savePlan([], 'x', { ...l, seats });
    seats[1] = 'zzz';
    expect(p[0].seats).toEqual(['a', null]);
  });
});

describe('저장·복원', () => {
  it('저장한 그대로', () => {
    const d = { ...emptyData(), names: ['a', 'b'], seats: ['a', null, null, null, null, null, null, null, null, null, null, 'b'], plans: savePlan([], 'p', { ...emptyData(), names: ['a'], seats: Array(12).fill(null) }) };
    expect(restore(serialize(d))).toEqual({ data: d, broken: false });
  });
  it('처음이면 3줄×4칸, 앞은 칠판', () => {
    const d = restore(null).data;
    expect(d.seats).toHaveLength(12);
    expect(d.front).toBe('칠판');
  });
  it('깨진 글은 버린다', () => {
    expect(restore('[').broken).toBe(true);
    expect(restore('{"v":3}').broken).toBe(true);
  });
  it('모르는 이름·같은 사람 두 자리·길이 안 맞는 자리판은 고친다', () => {
    const r = restore(JSON.stringify({ v: 1, shape: 'round', round: 4, names: ['a', 'b'], seats: ['a', 'x', 'a', 'b', 'b', 'b'], front: 5, plans: [{ title: 'ok', shape: 'grid', rows: 99, cols: 2, names: [], seats: [] }, 'bad'] }));
    expect(r.data.seats).toEqual(['a', null, null, 'b']);
    expect(r.data.front).toBe('');
    expect(r.data.plans).toHaveLength(1);
    expect(r.data.plans[0].rows).toBe(10);
    expect(r.data.plans[0].seats).toHaveLength(20);
  });
});
