import { describe, expect, it } from 'vitest';
import * as K from './knit';

const T = '2026-12-28'; // 월요일
const base: K.Project = { id: 'k1', name: '목도리', shape: 'flat', row: 0, target: 0, repeat: 0, memos: [], chart: null, log: {} };
const memo = (start: number, every: number, text = '코 늘리기'): K.Memo => ({ id: 'k1', text, start, every });

describe('단 세기', () => {
  it('한 단 뜨면 단수와 오늘 기록이 하나씩 는다', () => {
    const p = K.knitOne(K.knitOne(base, T), T);
    expect([p.row, p.log[T]]).toEqual([2, 2]);
  });
  it('풀면 하나 줄고 0 아래로는 가지 않는다', () => {
    const p = K.ripOne(K.knitOne(base, T), T);
    expect([p.row, p.log[T]]).toEqual([0, undefined]);
    expect(K.ripOne(p, T)).toBe(p);
  });
  it('어제 뜬 단을 오늘 풀어도 어제 기록은 남는다', () => {
    const p = K.ripOne({ ...base, row: 10, log: { '2026-12-27': 10 } }, T);
    expect([p.row, p.log]).toEqual([9, { '2026-12-27': 10 }]);
  });
  it('가장 큰 단에서 멈춘다', () => expect(K.knitOne({ ...base, row: K.ROW_MAX }, T).row).toBe(K.ROW_MAX));
  it('60일 지난 기록은 정리한다', () => expect(Object.keys(K.knitOne({ ...base, log: { '2026-10-01': 5, '2026-12-01': 3 } }, T).log)).toEqual(['2026-12-01', T]));
});

describe('무늬 되풀이', () => {
  it('8단 무늬: 8단은 8째, 9단은 다시 1째', () => {
    const p = { ...base, repeat: 8 };
    expect(K.patternPos(p, 8)).toEqual({ pos: 8, len: 8, round: 1 });
    expect(K.patternPos(p, 9)).toEqual({ pos: 1, len: 8, round: 2 });
  });
  it('되풀이가 없으면 null', () => {
    expect(K.patternPos(base, 3)).toBeNull();
    expect(K.patternPos({ ...base, repeat: 1 }, 3)).toBeNull();
  });
  it('도안이 있으면 도안 높이가 앞선다', () => expect(K.patternPos({ ...base, repeat: 8, chart: K.blankChart(4, 6) }, 7)?.pos).toBe(1));
});

describe('이 단에 할 일', () => {
  it('10단부터 8단마다: 10·18·26', () => expect([...Array(30)].map((_, i) => i + 1).filter((r) => K.isDue(memo(10, 8), r))).toEqual([10, 18, 26]));
  it('한 번만 하는 일', () => {
    expect(K.isDue(memo(5, 0), 5)).toBe(true);
    expect(K.isDue(memo(5, 0), 10)).toBe(false);
  });
  it('다음에 올 단', () => {
    expect(K.nextDue(memo(10, 8), 3)).toBe(10);
    expect(K.nextDue(memo(10, 8), 10)).toBe(18);
    expect(K.nextDue(memo(10, 8), 17)).toBe(18);
    expect(K.nextDue(memo(5, 0), 5)).toBeNull();
  });
  it('목표를 넘는 할 일은 알리지 않는다', () => {
    expect(K.nextDue(memo(10, 8), 18, 20)).toBeNull();
    expect(K.nextDue(memo(10, 8), 10, 18)).toBe(18);
  });
  it('nextDue는 하나씩 세어 본 것과 같다', () => {
    for (const s of [1, 4, 9]) for (const e of [1, 3, 8]) for (let r = 0; r < 40; r++) {
      let n = r + 1;
      while (!K.isDue(memo(s, e), n)) n++;
      expect(K.nextDue(memo(s, e), r)).toBe(n);
    }
  });
  it('같은 단에 오는 일은 함께 묶는다', () => {
    const p = { ...base, memos: [memo(4, 4), { ...memo(8, 0, '색 바꾸기'), id: 'k2' }, { ...memo(20, 0), id: 'k3' }] };
    expect(K.upcoming(p, 4)).toMatchObject({ row: 8, memos: [{ text: '코 늘리기' }, { text: '색 바꾸기' }] });
    expect(K.upcoming(base, 4)).toBeNull();
  });
  it('풀이 글', () => expect([K.memoText(memo(10, 8)), K.memoText(memo(5, 0))]).toEqual(['10단부터 8단마다', '5단에서 한 번']));
});

describe('배색 도안', () => {
  const c = K.fromPicture(['#...', '##.#']); // 위 줄이 2단, 아래 줄이 1단
  it('아래 줄이 1단', () => expect([K.chartRow(c, 1), K.chartRow(c, 2)]).toEqual(['1101', '1000']));
  it('겉면은 오른쪽부터, 안면은 왼쪽부터', () => {
    expect(K.runsText(K.runs(c, 1, true))).toBe('배색 1 · 바탕 1 · 배색 2');
    expect(K.runsText(K.runs(c, 1, false))).toBe('배색 2 · 바탕 1 · 배색 1');
  });
  it('평평하게 뜨면 짝수 단은 안면, 둥글게 뜨면 늘 겉면', () => {
    expect([1, 2, 3].map((r) => K.isFront({ shape: 'flat' }, r))).toEqual([true, false, true]);
    expect([1, 2, 3].map((r) => K.isFront({ shape: 'round' }, r))).toEqual([true, true, true]);
  });
  it('칠하기와 바깥 칸', () => {
    const d = K.paint(K.blankChart(4, 2), 3, 2, '1');
    expect(K.cellAt(d, 3, 2)).toBe('1');
    expect(K.paint(d, 4, 1, '1')).toBe(d);
    expect(K.paint(d, 3, 2, '1')).toBe(d);
  });
  it('크기를 바꿔도 칠한 칸이 남는다', () => {
    const big = K.resize(c, 6, 4);
    expect(big.cells.length).toBe(24);
    expect(K.resize(big, 4, 2)).toEqual(c);
  });
  it('견본 도안은 모두 크기에 맞는다', () => {
    for (const s of K.SAMPLES) {
      expect(s.chart.cells).toMatch(new RegExp(`^[01]{${s.chart.w * s.chart.h}}$`));
      expect(s.chart.w).toBeGreaterThanOrEqual(K.CHART_W.min);
      expect(s.chart.w).toBeLessThanOrEqual(K.CHART_W.max);
      expect(s.chart.h).toBeLessThanOrEqual(K.CHART_H.max);
      for (let r = 1; r <= s.chart.h; r++) expect(K.runs(s.chart, r, true).reduce((n, x) => n + x.n, 0)).toBe(s.chart.w);
    }
  });
});

describe('진행', () => {
  it('뜬 날 평균으로 남은 날 어림, 오늘은 뺀다', () => expect(K.estimate({ ...base, row: 40, target: 100, log: { '2026-12-25': 10, '2026-12-27': 14, [T]: 1 } }, T)).toEqual({ avg: 12, days: 5 }));
  it('오늘 처음 떴으면 오늘로 어림', () => expect(K.estimate({ ...base, row: 10, target: 25, log: { [T]: 10 } }, T)).toEqual({ avg: 10, days: 2 }));
  it('목표가 없거나 다 떴거나 기록이 없으면 null', () => {
    expect(K.estimate({ ...base, log: { [T]: 3 } }, T)).toBeNull();
    expect(K.estimate({ ...base, row: 5, target: 5, log: { [T]: 5 } }, T)).toBeNull();
    expect(K.estimate({ ...base, target: 5 }, T)).toBeNull();
    expect(K.estimate({ ...base, target: 5, log: { '2026-12-01': 9 } }, T)).toBeNull();
  });
  it('이번 주는 월요일부터, 작품을 모두 더한다', () => {
    const w = K.weekRows([{ ...base, log: { [T]: 3 } }, { ...base, id: 'k2', log: { [T]: 2, '2026-12-27': 9 } }], T);
    expect(w.map((x) => x.rows)).toEqual([5, 0, 0, 0, 0, 0, 0]);
    expect(K.weekOf('2027-01-03')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  });
  it('마지막으로 뜬 날', () => {
    expect(K.lastText(base, T)).toBe('');
    expect(K.lastText({ ...base, log: { [T]: 1 } }, T)).toBe('오늘 떴어요');
    expect(K.lastText({ ...base, log: { '2026-12-27': 1 } }, T)).toBe('어제 떴어요');
    expect(K.lastText({ ...base, log: { '2026-12-20': 1 } }, T)).toBe('8일 전에 떴어요');
  });
  it('진행률과 완성', () => {
    expect(K.progress(base)).toBeNull();
    expect(K.progress({ ...base, row: 30, target: 20 })).toBe(1);
    expect(K.isDone({ ...base, row: 20, target: 20 })).toBe(true);
  });
  it('보낼 글', () => {
    expect(K.shareText({ ...base, row: 48, target: 120, log: { [T]: 6 } }, T)).toBe('[목도리]\n48단까지 떴어요 (목표 120단)\n오늘은 6단 떴어요');
    expect(K.shareText({ ...base, row: 3 }, T)).toBe('[목도리]\n3단까지 떴어요');
  });
  it('날짜 열쇠는 그 자리 시간대의 날짜', () => expect(K.dayKey(new Date(2026, 11, 28, 0, 5))).toBe(T));
});

describe('입력과 저장', () => {
  it('숫자만 읽기', () => expect([K.parseNum('12단'), K.parseNum(''), K.parseNum('99999')]).toEqual([12, 0, K.ROW_MAX]));
  it('이름 다듬기', () => expect([K.cleanText('  겨울   목도리 ', K.NAME_LEN, '작품'), K.cleanText('  ', 5, '작품')]).toEqual(['겨울 목도리', '작품']));
  it('빈 저장값과 깨진 저장값', () => {
    expect(K.restore(null)).toEqual({ data: K.EMPTY, broken: false });
    for (const raw of ['{', '[]', '{"projects":3}', 'null']) expect(K.restore(raw).broken).toBe(true);
  });
  it('저장했다 되살리면 같다', () => {
    const p = { ...base, row: 7, target: 50, memos: [memo(4, 4)], chart: K.SAMPLES[0].chart, log: { [T]: 7 } };
    const d: K.Data = { v: 1, current: 'k1', projects: [p] };
    expect(K.restore(JSON.stringify(d))).toEqual({ data: d, broken: false });
  });
  it('이상한 값은 고치고 겹친 작품은 뺀다', () => {
    const { data } = K.restore(JSON.stringify({ current: 'zz', projects: [{ id: 'a', row: -5, target: 'x', chart: { w: 4, h: 2, cells: '01' }, log: { bad: 1, [T]: 2.7 } }, { id: 'a' }, null, { name: '번호 없음' }] }));
    expect(data.projects).toEqual([{ ...base, id: 'a', name: '이름 없는 작품', log: { [T]: 2 } }]);
    expect(data.current).toBe('a');
  });
  it('새 번호는 겹치지 않는다', () => expect(K.newId(['k1', 'k3'])).toBe('k2'));
});
