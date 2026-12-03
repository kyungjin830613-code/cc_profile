import { describe, expect, it } from 'vitest';
import { CELLS, MAX_TIER } from './balance';
import { applyDrop, applyMergeAll, newGame, summon, type GameState } from './game';
import { parseSave, serialize } from './save';
import {
  BATTLE_AUTO_MS,
  IDLE_HINT_MS,
  TUT_STEPS,
  TUT_SUMMONS,
  canSummonNow,
  findPair,
  idleHintPair,
  startTut,
  tutBlocked,
  tutNext,
  tutProgress,
  tutSummoned,
  type Tut,
} from './tutorial';

const T0 = Date.parse('2026-12-03T03:00:00Z');
const DAY = '2026-12-03';
const fresh = (): GameState => newGame(T0, DAY);
const grid = (cells: Record<number, number>) => {
  const g = Array<number>(CELLS).fill(0);
  for (const [i, t] of Object.entries(cells)) g[Number(i)] = t;
  return g;
};
const doSummon = (s: GameState) => {
  const r = summon(s);
  if (!r.ok) throw new Error('summon failed');
  return r.state;
};

describe('첫 안내 차례', () => {
  it('차례는 부르기 → 합치기 → 전투 → 모두 합치기 → 강화 → 보스', () => {
    expect(TUT_STEPS).toEqual(['summon', 'merge', 'battle', 'mergeAll', 'upgrade', 'boss']);
    expect(TUT_SUMMONS).toBe(2);
    expect(BATTLE_AUTO_MS).toBeGreaterThanOrEqual(3000);
  });

  it('새 게임으로 끝까지 따라 하기', () => {
    let s = fresh();
    let t: Tut | null = startTut(s);
    expect(t.step).toBe('summon');
    // 부르기 차례는 눌러서 넘길 수 없다
    expect(tutNext(t, s)).toBe(t);
    s = doSummon(s);
    t = tutProgress(t, s);
    expect(t.step).toBe('summon');
    expect(tutSummoned(t, s)).toBe(1);
    s = doSummon(s);
    t = tutProgress(t, s);
    expect(t.step).toBe('merge');
    expect(s.grid.filter((v) => v === 1).length).toBe(4);
    // 합치기 차례도 직접 해야 넘어간다
    expect(tutNext(t, s)).toBe(t);
    const pair = findPair(s.grid)!;
    s = applyDrop(s, pair[1], pair[0]).state;
    t = tutProgress(t, s);
    expect(t.step).toBe('battle');
    // 보는 차례는 누르면 넘어간다
    t = tutNext(t, s)!;
    expect(t.step).toBe('mergeAll');
    t = tutNext(t, s)!;
    expect(t.step).toBe('upgrade');
    t = tutNext(t, s)!;
    expect(t.step).toBe('boss');
    expect(tutNext(t, s)).toBeNull();
  });

  it('바뀐 게 없으면 같은 객체(화면이 다시 그리지 않게)', () => {
    const s = fresh();
    const t = startTut(s);
    expect(tutProgress(t, s)).toBe(t);
    const b: Tut = { ...t, step: 'battle' };
    expect(tutProgress(b, s)).toBe(b);
  });

  it('다시 보기: 이미 많이 부른 게임에서도 그 뒤로 2번을 센다', () => {
    let s = { ...fresh(), coins: 1000 };
    for (let i = 0; i < 3; i++) s = doSummon(s);
    s = applyMergeAll(s).state;
    const t = startTut(s);
    expect(tutSummoned(t, s)).toBe(0);
    s = doSummon(s);
    expect(tutProgress(t, s).step).toBe('summon');
    s = doSummon(s);
    const m = tutProgress(t, s);
    expect(m.step).toBe('merge');
    expect(m.merges0).toBe(s.totals.merges);
  });

  it('합치기 차례: 모두 합치기로 합쳐도 넘어간다', () => {
    const s = { ...fresh(), grid: grid({ 0: 1, 1: 1 }) };
    const t: Tut = { step: 'merge', summons0: 0, merges0: s.totals.merges };
    expect(tutProgress(t, applyMergeAll(s).state).step).toBe('battle');
  });

  it('합치기 차례: 옮기기·바꾸기만 하면 그대로', () => {
    const s = { ...fresh(), grid: grid({ 0: 1, 1: 1, 2: 2 }) };
    const t: Tut = { step: 'merge', summons0: 0, merges0: 0 };
    expect(tutProgress(t, applyDrop(s, 0, 5).state)).toBe(t);
    expect(tutProgress(t, applyDrop(s, 2, 0).state)).toBe(t);
  });

  it('부를 수 없으면(별사탕 모자람·칸 꽉 참) 막힘 → 다음으로 넘길 수 있다', () => {
    const poor = { ...fresh(), coins: 0 };
    const t = startTut(poor);
    expect(canSummonNow(poor)).toBe(false);
    expect(tutBlocked(t, poor)).toBe(true);
    const n = tutNext(t, poor)!;
    expect(n.step).toBe('merge');
    expect(n.merges0).toBe(poor.totals.merges);

    const full = { ...fresh(), coins: 1000, grid: Array<number>(CELLS).fill(3) };
    expect(tutBlocked(startTut(full), full)).toBe(true);
    expect(tutBlocked(startTut(fresh()), fresh())).toBe(false);
  });

  it('합칠 짝이 없으면 막힘 → 다음으로 넘길 수 있다', () => {
    const s = { ...fresh(), grid: grid({ 0: 1, 1: 2, 2: 3 }) };
    const t: Tut = { step: 'merge', summons0: 0, merges0: 0 };
    expect(tutBlocked(t, s)).toBe(true);
    expect(tutNext(t, s)!.step).toBe('battle');
  });

  it('보는 차례는 막힘이 없다', () => {
    const s = { ...fresh(), coins: 0, grid: grid({}) };
    for (const step of ['battle', 'mergeAll', 'upgrade', 'boss'] as const) expect(tutBlocked({ step, summons0: 0, merges0: 0 }, s)).toBe(false);
  });
});

describe('합칠 짝 찾기', () => {
  it('가장 낮은 단계의 앞쪽 두 칸', () => {
    expect(findPair(grid({ 0: 3, 2: 2, 4: 3, 7: 2, 9: 2 }))).toEqual([2, 7]);
    expect(findPair(grid({ 0: 1, 1: 1 }))).toEqual([0, 1]);
  });
  it('짝이 없거나 최고 단계뿐이면 없음', () => {
    expect(findPair(grid({}))).toBeNull();
    expect(findPair(grid({ 0: 1, 1: 2, 2: 3 }))).toBeNull();
    expect(findPair(grid({ 0: MAX_TIER, 1: MAX_TIER }))).toBeNull();
  });
});

describe('가만히 있을 때 짝 알림', () => {
  const ready = (o: Partial<GameState> = {}): GameState => ({ ...fresh(), introSeen: true, ...o });
  it('8초 넘게 가만히 + 짝 있음 + 스테이지 3까지', () => {
    expect(IDLE_HINT_MS).toBe(8000);
    expect(idleHintPair(ready(), 8000, false)).toEqual([0, 1]);
    expect(idleHintPair(ready({ stage: 3 }), 9000, false)).toEqual([0, 1]);
  });
  it('조건이 하나라도 아니면 없음', () => {
    expect(idleHintPair(ready(), 7999, false)).toBeNull();
    expect(idleHintPair(ready({ stage: 4 }), 20000, false)).toBeNull();
    expect(idleHintPair(ready({ grid: grid({ 0: 1, 1: 2 }) }), 20000, false)).toBeNull();
    expect(idleHintPair(ready(), 20000, true)).toBeNull();
    expect(idleHintPair({ ...fresh(), introSeen: false }, 20000, false)).toBeNull();
  });
});

describe('안내를 마쳤는지 저장', () => {
  it('introSeen이 저장·불러오기에 남는다', () => {
    const done = { ...fresh(), introSeen: true };
    expect(parseSave(serialize(done), T0, DAY).state.introSeen).toBe(true);
    expect(parseSave(serialize(fresh()), T0, DAY).state.introSeen).toBe(false);
    expect(parseSave(null, T0, DAY).state.introSeen).toBe(false);
  });
});
