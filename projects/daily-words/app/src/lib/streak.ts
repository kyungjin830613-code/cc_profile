// 연속 공부(KST 날짜 기준). 남과 비교하지 않고 '내 기록'만 보여 준다.
import { addDays, daysBetween, isDay, weekdayKo } from './dates';

/** 축하해 주는 연속 일수. 3일이 첫 이정표 */
export const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];

/** 오늘(또는 어제)까지 이어진 연속 공부 일수. 이틀 이상 비면 0 */
export function streak(days: string[], today: string): number {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** 지금까지 가장 길었던 연속 일수 */
export function bestStreak(days: string[]): number {
  const list = [...new Set(days.filter(isDay))].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < list.length; i++) {
    run = i > 0 && daysBetween(list[i - 1], list[i]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** n일 다음 이정표(없으면 null) */
export function nextMilestone(n: number): number | null {
  return MILESTONES.find((m) => m > n) ?? null;
}

/** 오늘 공부로 막 이정표에 닿았으면 그 수(같은 날 하루 동안 보여 준다) */
export function milestoneToday(days: string[], today: string): number | null {
  if (!days.includes(today)) return null;
  const n = streak(days, today);
  return MILESTONES.includes(n) ? n : null;
}

export type StreakState = 'new' | 'done' | 'keep' | 'restart';

export interface StreakView {
  current: number;
  best: number;
  studiedToday: boolean;
  /** new: 처음, done: 오늘 함, keep: 어제까지 이어짐(오늘 하면 +1), restart: 끊겨서 다시 시작 */
  state: StreakState;
  next: number | null;
  /** 다음 이정표까지 남은 날(오늘 포함) */
  toNext: number | null;
  /** 오늘을 끝으로 한 7일 */
  week: { day: string; label: string; done: boolean; today: boolean }[];
}

export function streakView(days: string[], today: string): StreakView {
  const current = streak(days, today);
  const studiedToday = days.includes(today);
  const state: StreakState = studiedToday ? 'done' : current > 0 ? 'keep' : days.length ? 'restart' : 'new';
  const next = nextMilestone(current);
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, label: weekdayKo(day), done: days.includes(day), today: day === today };
  });
  return { current, best: Math.max(bestStreak(days), current), studiedToday, state, next, toNext: next === null ? null : next - current, week };
}

/** 처음 화면 한 줄 안내 */
export function streakLine(v: StreakView, learned: number): string {
  if (v.state === 'new') return '오늘 5단어로 첫 기록을 시작해요';
  if (v.state === 'restart') return `다시 시작해도 괜찮아요. 배운 단어 ${learned}개는 그대로예요`;
  if (v.state === 'keep') return `오늘 공부하면 ${v.current + 1}일 연속이에요`;
  if (v.toNext !== null && v.next !== null) return `${v.next}일 연속까지 ${v.toNext}일 남았어요`;
  return `${v.current}일째 이어서 공부 중이에요`;
}
