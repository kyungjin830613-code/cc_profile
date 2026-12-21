import { describe, expect, it } from 'vitest';
import {
  COLORS,
  POINT_MAX,
  SETS,
  addPoint,
  clampIdx,
  compare,
  countOn,
  dilate,
  doneCount,
  emptyData,
  itemKey,
  judge,
  markDone,
  nextTodo,
  restore,
  serialize,
  setOf,
  stepIdx,
  toGrid,
  type Stroke,
} from './trace';

/** n×n 칸판에 [x0,x1)×[y0,y1) 사각형을 칠한다 */
function rect(n: number, x0: number, x1: number, y0: number, y1: number, base?: Uint8Array) {
  const m = base ?? new Uint8Array(n * n);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * n + x] = 1;
  return m;
}

describe('글자 묶음', () => {
  it('자음 14, 모음 10, 글자 14', () => {
    expect(setOf('consonant').items).toHaveLength(14);
    expect(setOf('vowel').items).toHaveLength(10);
    expect(setOf('syllable').items).toHaveLength(14);
    expect(setOf('consonant').items[0].ch).toBe('ㄱ');
    expect(setOf('consonant').items[13].ch).toBe('ㅎ');
  });
  it('낱말은 한 글자씩, 낱말과 자리를 함께 안다', () => {
    const w = setOf('word').items;
    expect(w[0]).toEqual({ ch: '엄', word: '엄마', pos: 0 });
    expect(w[1]).toEqual({ ch: '마', word: '엄마', pos: 1 });
    expect(w.every((it) => it.word && [...it.word][it.pos!] === it.ch)).toBe(true);
  });
  it('네 묶음 이름이 서로 다르다', () => {
    expect(new Set(SETS.map((s) => s.name)).size).toBe(4);
  });
  it('다음·이전은 끝에서 처음으로 돈다', () => {
    expect(stepIdx('vowel', 9, 1)).toBe(0);
    expect(stepIdx('vowel', 0, -1)).toBe(9);
  });
  it('자리 번호는 범위 안으로', () => {
    expect(clampIdx('vowel', 99)).toBe(9);
    expect(clampIdx('vowel', -3)).toBe(0);
    expect(clampIdx('vowel', Number.NaN)).toBe(0);
  });
});

describe('칸판 만들기', () => {
  it('진한 점이 있는 칸만 1', () => {
    const w = 4;
    const h = 4;
    const rgba = new Uint8ClampedArray(w * h * 4);
    rgba[3] = 255; // 왼쪽 위 점(0,0)의 불투명도
    const g = toGrid(rgba, w, h, 2);
    expect(Array.from(g)).toEqual([1, 0, 0, 0]);
  });
  it('비율 기준을 넘지 못하면 0', () => {
    const rgba = new Uint8ClampedArray(4 * 4 * 4);
    rgba[3] = 255;
    expect(countOn(toGrid(rgba, 4, 4, 2, 0.5))).toBe(0);
  });
  it('넓히기는 이웃 칸까지', () => {
    const m = rect(5, 2, 3, 2, 3);
    expect(countOn(dilate(m, 5, 1))).toBe(9);
    expect(countOn(dilate(m, 5, 0))).toBe(1);
    expect(countOn(dilate(rect(5, 0, 1, 0, 1), 5, 1))).toBe(4);
  });
});

describe('따라 쓴 모양 살펴보기', () => {
  const n = 20;
  const glyph = rect(n, 4, 16, 9, 11); // 가로 막대(ㅡ)
  it('그대로 덮으면 잘 썼어요', () => {
    const r = compare(glyph, rect(n, 4, 16, 9, 11), n);
    expect(r.cover).toBe(1);
    expect(r.outside).toBe(0);
    expect(judge(r)).toBe('good');
  });
  it('한 칸 어긋나도 봐준다', () => {
    expect(judge(compare(glyph, rect(n, 4, 16, 10, 12), n))).toBe('good');
  });
  it('반만 쓰면 조금 더', () => {
    expect(judge(compare(glyph, rect(n, 4, 9, 9, 11), n))).toBe('more');
  });
  it('엉뚱한 곳에 쓰면 선 밖', () => {
    const scribble = rect(n, 0, 20, 0, 3, rect(n, 4, 16, 9, 11));
    expect(judge(compare(glyph, scribble, n))).toBe('outside');
  });
  it('화면을 다 칠해도 선 밖(덮기만으로는 통과 못 함)', () => {
    expect(judge(compare(glyph, rect(n, 0, 20, 0, 20), n))).toBe('outside');
  });
  it('아무것도 안 쓰면 empty', () => {
    expect(judge(compare(glyph, new Uint8Array(n * n), n))).toBe('empty');
  });
});

describe('획', () => {
  it('0~1 밖은 잘라 낸다', () => {
    expect(addPoint([], [-0.2, 1.4])).toEqual([[0, 1]]);
  });
  it('너무 가까운 점은 건너뛴다', () => {
    let s: Stroke = addPoint([], [0.5, 0.5]);
    s = addPoint(s, [0.501, 0.5]);
    s = addPoint(s, [0.6, 0.5]);
    expect(s).toHaveLength(2);
  });
  it(`한 획은 점 ${POINT_MAX}개까지`, () => {
    let s: Stroke = [];
    for (let i = 0; i < POINT_MAX + 50; i++) s = addPoint(s, [(i % 100) / 100, Math.floor(i / 100) / 10], 0);
    expect(s).toHaveLength(POINT_MAX);
  });
});

describe('써 본 기록', () => {
  it('써 볼 때마다 하나씩', () => {
    let d: Record<string, number> = {};
    d = markDone(d, itemKey('vowel', 2));
    d = markDone(d, itemKey('vowel', 2));
    expect(d['vowel:2']).toBe(2);
    expect(doneCount(d, 'vowel')).toBe(1);
    expect(doneCount(d, 'consonant')).toBe(0);
  });
  it('다음 글자는 아직 안 쓴 글자', () => {
    const d = { 'vowel:1': 1, 'vowel:2': 1 };
    expect(nextTodo(d, 'vowel', 0)).toBe(3);
    expect(nextTodo(d, 'vowel', 9)).toBe(0);
  });
  it('다 썼으면 그냥 다음', () => {
    const all = Object.fromEntries(setOf('vowel').items.map((_, i) => [itemKey('vowel', i), 1]));
    expect(nextTodo(all, 'vowel', 9)).toBe(0);
  });
});

describe('저장·복원', () => {
  it('저장한 그대로', () => {
    const d = { ...emptyData(), set: 'word' as const, idx: 5, color: 'red' as const, guide: false, done: { 'word:5': 3 } };
    expect(restore(serialize(d))).toEqual({ data: d, broken: false });
  });
  it('처음이면 기본값', () => {
    expect(restore(null).data).toEqual(emptyData());
    expect(COLORS.map((c) => c.id)).toContain(emptyData().color);
  });
  it('깨진 글은 버린다', () => {
    expect(restore('nope').broken).toBe(true);
  });
  it('이상한 기록·범위 밖 자리는 걸러 낸다', () => {
    const r = restore(JSON.stringify({ v: 1, set: 'vowel', idx: 50, color: 'gold', done: { 'vowel:1': 2, 'vowel:99': 1, 'abc:1': 1, 'vowel:3': -1, 'consonant:0': 'x' } }));
    expect(r.data.idx).toBe(9);
    expect(r.data.color).toBe('blue');
    expect(r.data.done).toEqual({ 'vowel:1': 2 });
  });
});
