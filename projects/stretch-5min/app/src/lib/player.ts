// 루틴 플레이어 상태(순수 함수). 화면은 1초마다 tick을 부르고, 상태가 바뀌면 그린다.
// 흐름: 준비(3초) → 동작(n초) → 다음 동작 준비 … → 끝
import { moveById } from './moves';
import { PREP } from './routines';

export type Phase = 'prep' | 'move' | 'done';
export type PlayerState = {
  ids: string[];
  index: number;
  phase: Phase;
  left: number; // 지금 단계 남은 초
  paused: boolean;
  spent: number; // 실제로 동작한 초(준비 시간 제외)
  skipped: number;
};

const secOf = (id: string | undefined) => (id ? (moveById(id)?.sec ?? 0) : 0);

export function start(ids: string[]): PlayerState {
  if (!ids.length) return { ids, index: 0, phase: 'done', left: 0, paused: false, spent: 0, skipped: 0 };
  return { ids, index: 0, phase: 'prep', left: PREP, paused: false, spent: 0, skipped: 0 };
}

function next(s: PlayerState): PlayerState {
  if (s.index + 1 < s.ids.length) return { ...s, index: s.index + 1, phase: 'prep', left: PREP };
  return { ...s, phase: 'done', left: 0, paused: false };
}

export function tick(s: PlayerState): PlayerState {
  if (s.paused || s.phase === 'done') return s;
  const spent = s.phase === 'move' ? s.spent + 1 : s.spent;
  if (s.left > 1) return { ...s, left: s.left - 1, spent };
  if (s.phase === 'prep') return { ...s, phase: 'move', left: secOf(s.ids[s.index]), spent };
  return next({ ...s, spent });
}

export function pause(s: PlayerState): PlayerState {
  return s.phase === 'done' ? s : { ...s, paused: true };
}
export function resume(s: PlayerState): PlayerState {
  return { ...s, paused: false };
}
/** 건너뛰기: 준비 중이든 동작 중이든 다음 동작으로(마지막이면 끝) */
export function skip(s: PlayerState): PlayerState {
  if (s.phase === 'done') return s;
  return next({ ...s, skipped: s.skipped + 1, paused: false });
}

/** 지금 단계 진행률 0~1 (원형 타이머용) */
export function progress(s: PlayerState): number {
  if (s.phase === 'done') return 1;
  const total = s.phase === 'prep' ? PREP : secOf(s.ids[s.index]);
  return total ? 1 - s.left / total : 1;
}

export const currentId = (s: PlayerState) => s.ids[s.index];
export const nextId = (s: PlayerState): string | undefined => s.ids[s.index + 1];
