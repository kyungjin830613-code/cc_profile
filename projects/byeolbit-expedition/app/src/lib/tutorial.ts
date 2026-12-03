// 손으로 따라 하는 첫 안내(튜토리얼) 규칙 — 순수 함수. 화면(Tutorial.tsx)은 여기 값만 보고 그린다.
// 끝냈는지(건너뛰기 포함)는 저장 상태의 introSeen 으로 기억한다(lib/save.ts).
import { MAX_TIER } from './balance';
import { currentSummonCost, firstEmpty, type GameState } from './game';

/** 안내 차례: 부르기 → 합치기 → 전투 보기 → 모두 합치기 → 강화 → 보스 */
export type TutStep = 'summon' | 'merge' | 'battle' | 'mergeAll' | 'upgrade' | 'boss';
export const TUT_STEPS: readonly TutStep[] = ['summon', 'merge', 'battle', 'mergeAll', 'upgrade', 'boss'];

/** 첫 차례에서 불러 볼 요정 수 */
export const TUT_SUMMONS = 2;
/** 전투 보기 차례는 이 시간이 지나면 저절로 넘어간다(ms) */
export const BATTLE_AUTO_MS = 4500;
/** 이만큼 손을 안 대면 합칠 짝을 살짝 알려 준다(ms) */
export const IDLE_HINT_MS = 8000;
/** 이 스테이지까지만 짝 알림을 띄운다 */
export const IDLE_HINT_MAX_STAGE = 3;

export interface Tut {
  step: TutStep;
  /** 안내를 시작할 때의 누적 소환 수(부른 횟수를 세는 기준) */
  summons0: number;
  /** 합치기 차례에 들어갈 때의 누적 합치기 수 */
  merges0: number;
}

export function startTut(s: GameState): Tut {
  return { step: 'summon', summons0: s.totals.summons, merges0: s.totals.merges };
}

/** 안내 중에 부른 요정 수(최대 TUT_SUMMONS) */
export function tutSummoned(t: Tut, s: GameState): number {
  return Math.max(0, Math.min(TUT_SUMMONS, s.totals.summons - t.summons0));
}

/** 합칠 수 있는 짝 하나: 가장 낮은 단계에서 앞쪽 두 칸 */
export function findPair(grid: readonly number[]): [number, number] | null {
  for (let tier = 1; tier < MAX_TIER; tier++) {
    const idx: number[] = [];
    for (let i = 0; i < grid.length && idx.length < 2; i++) if (grid[i] === tier) idx.push(i);
    if (idx.length === 2) return [idx[0], idx[1]];
  }
  return null;
}

export function canSummonNow(s: GameState): boolean {
  return firstEmpty(s.grid) >= 0 && s.coins >= currentSummonCost(s);
}

/** 직접 해 보는 차례인데 지금은 할 수 없을 때(칸이 꽉 참·별사탕 모자람·짝 없음) → '다음' 버튼을 보여 준다 */
export function tutBlocked(t: Tut, s: GameState): boolean {
  if (t.step === 'summon') return !canSummonNow(s);
  if (t.step === 'merge') return findPair(s.grid) === null;
  return false;
}

/** 손으로 하는 차례인지(누르기·끌기로만 넘어감) */
export function tutIsAction(step: TutStep): boolean {
  return step === 'summon' || step === 'merge';
}

/** 게임 상태가 바뀔 때마다 부른다: 해야 할 일을 했으면 다음 차례로. 바뀐 게 없으면 같은 객체를 돌려준다 */
export function tutProgress(t: Tut, s: GameState): Tut {
  if (t.step === 'summon' && tutSummoned(t, s) >= TUT_SUMMONS) return { ...t, step: 'merge', merges0: s.totals.merges };
  if (t.step === 'merge' && s.totals.merges > t.merges0) return { ...t, step: 'battle' };
  return t;
}

/** 눌러서 넘기기('다음'·화면 누르기·시간 지남). 직접 해야 하는 차례는 막혔을 때만 넘어간다. 끝나면 null */
export function tutNext(t: Tut, s: GameState): Tut | null {
  if (tutIsAction(t.step) && !tutBlocked(t, s)) return t;
  const i = TUT_STEPS.indexOf(t.step);
  if (i < 0 || i + 1 >= TUT_STEPS.length) return null;
  const step = TUT_STEPS[i + 1];
  return { ...t, step, merges0: step === 'merge' ? s.totals.merges : t.merges0 };
}

/** 처음 3스테이지 동안 가만히 있으면 합칠 짝 하나를 알려 준다 */
export function idleHintPair(s: GameState, idleMs: number, busy: boolean): [number, number] | null {
  if (busy || !s.introSeen || s.stage > IDLE_HINT_MAX_STAGE || idleMs < IDLE_HINT_MS) return null;
  return findPair(s.grid);
}
