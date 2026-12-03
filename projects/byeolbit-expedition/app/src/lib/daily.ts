// 서울 날짜, 7일 출석, 오늘의 임무 3개. 날짜는 늘 서울(KST, UTC+9) 기준이다.
import { coinPerKill } from './balance';
import { cloneState, emptyQuests, type GameState } from './game';

const KST = 9 * 3600 * 1000;

/** 서울 날짜 YYYY-MM-DD */
export function dayKey(ms: number): string {
  return new Date(ms + KST).toISOString().slice(0, 10);
}

export function addDays(key: string, d: number): string {
  const t = Date.parse(`${key}T00:00:00Z`);
  return new Date(t + d * 86400000).toISOString().slice(0, 10);
}

/** 다음 서울 자정까지 남은 ms */
export function msToKstMidnight(ms: number): number {
  const local = ms + KST;
  return 86400000 - (((local % 86400000) + 86400000) % 86400000);
}

// ───────── 출석 ─────────

export const ATTEND_DAYS = 7;

export interface AttendReward {
  coins: number;
  dust: number;
}

/** 보상 크기 기준: 최고 스테이지의 먹구름 처치 보상 */
function rewardBase(s: GameState): number {
  return Math.max(20, Math.round(coinPerKill(Math.max(1, s.bestStage)) * 30));
}

export function attendReward(s: GameState, day: number): AttendReward {
  const mult = [1, 1.5, 2, 3, 4, 5, 6][Math.min(Math.max(day, 1), ATTEND_DAYS) - 1];
  return { coins: Math.round(rewardBase(s) * mult), dust: day === ATTEND_DAYS ? 1 : 0 };
}

/** 오늘 출석 도장을 찍을 수 있나. 시계를 뒤로 돌려 마지막 출석일보다 이른 날이면 안 된다 */
export function canAttend(s: GameState, now: number): boolean {
  const today = dayKey(now);
  return s.attendance.lastDay === null || today > s.attendance.lastDay;
}

/** 오늘 찍으면 며칠째가 되나(1~7). 하루라도 빠지거나 7일을 채우면 1일째부터 */
export function nextAttendDay(s: GameState, now: number): number {
  const { lastDay, streak } = s.attendance;
  if (lastDay === null) return 1;
  const today = dayKey(now);
  if (today <= lastDay) return Math.max(1, streak);
  if (addDays(lastDay, 1) === today && streak < ATTEND_DAYS) return streak + 1;
  return 1;
}

export function attend(s: GameState, now: number): { state: GameState; day: number; reward: AttendReward } | null {
  if (!canAttend(s, now)) return null;
  const day = nextAttendDay(s, now);
  const reward = attendReward(s, day);
  const n = cloneState(s);
  n.attendance = { lastDay: dayKey(now), streak: day };
  n.coins += reward.coins;
  n.dust += reward.dust;
  return { state: n, day, reward };
}

// ───────── 오늘의 임무 ─────────

export interface QuestDef {
  key: 'summon' | 'merge' | 'kill';
  label: string;
  target: number;
  /** 최고 스테이지 보상 기준의 배수 */
  mult: number;
}

export const QUESTS: QuestDef[] = [
  { key: 'summon', label: '요정 20번 부르기', target: 20, mult: 15 },
  { key: 'merge', label: '요정 10번 합치기', target: 10, mult: 20 },
  { key: 'kill', label: '먹구름 150개 걷기', target: 150, mult: 30 },
];
/** 세 임무를 다 받으면 별가루 1개 */
export const QUEST_BONUS_DUST = 1;

/** 서울 날짜가 바뀌었으면 임무를 새로. 시계를 뒤로 돌린 경우(오늘 < 저장된 날)는 그대로 둔다 */
export function ensureQuestDay(s: GameState, now: number): GameState {
  const today = dayKey(now);
  if (today <= s.quests.day) return s;
  const n = cloneState(s);
  n.quests = emptyQuests(today);
  return n;
}

export function questProgress(s: GameState, i: number): number {
  const q = QUESTS[i];
  return Math.min(q.target, s.quests[q.key]);
}

export function questReward(s: GameState, i: number): number {
  return Math.round(coinPerKill(Math.max(1, s.bestStage)) * QUESTS[i].mult);
}

export function canClaimQuest(s: GameState, i: number): boolean {
  return i >= 0 && i < QUESTS.length && !s.quests.claimed[i] && s.quests[QUESTS[i].key] >= QUESTS[i].target;
}

export function claimQuest(s: GameState, i: number): { state: GameState; coins: number } | null {
  if (!canClaimQuest(s, i)) return null;
  const n = cloneState(s);
  const coins = questReward(s, i);
  n.quests.claimed[i] = true;
  n.coins += coins;
  return { state: n, coins };
}

export function canClaimBonus(s: GameState): boolean {
  return !s.quests.bonus && s.quests.claimed.every(Boolean);
}

export function claimBonus(s: GameState): GameState | null {
  if (!canClaimBonus(s)) return null;
  const n = cloneState(s);
  n.quests.bonus = true;
  n.dust += QUEST_BONUS_DUST;
  return n;
}

/** 빨간 점(받을 것 있음) */
export function questBadge(s: GameState): boolean {
  return QUESTS.some((_, i) => canClaimQuest(s, i)) || canClaimBonus(s);
}
