// 날짜는 모두 한국 시간(KST, UTC+9) 기준 'YYYY-MM-DD'. 기기 시간대와 상관없이 자정이 같다.
// 오늘의 보자기: 날짜마다 점수 기록 1번 + 연습은 무제한. 연속 일수는 '점수 기록을 남긴 날'이 이어질 때 늘어난다.

const KST_OFFSET = 9 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export function kstDateKey(at: Date | number = Date.now()): string {
  const t = typeof at === 'number' ? at : at.getTime();
  return new Date(t + KST_OFFSET).toISOString().slice(0, 10);
}

function keyToUtc(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(key: string, n: number): string {
  return new Date(keyToUtc(key) + n * DAY).toISOString().slice(0, 10);
}

/** b - a (일) */
export function daysBetween(a: string, b: string): number {
  return Math.round((keyToUtc(b) - keyToUtc(a)) / DAY);
}

/** 다음 KST 자정까지 남은 ms */
export function msUntilKstMidnight(now = Date.now()): number {
  const key = kstDateKey(now);
  const next = keyToUtc(addDays(key, 1)) - KST_OFFSET;
  return next - now;
}

/** '12월 3일 (목)' */
export function prettyDate(key: string): string {
  const d = new Date(keyToUtc(key));
  const wd = ['일', '월', '화', '수', '목', '금', '토'][d.getUTCDay()];
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${wd})`;
}

export function dotDate(key: string): string {
  return key.replace(/-/g, '.');
}

export interface DailyRecord {
  dateKey: string;
  score: number;
  lines: number;
}

export interface Streak {
  count: number;
  /** 마지막으로 기록을 남긴 날 */
  last: string | null;
  best: number;
}

export const EMPTY_STREAK: Streak = { count: 0, last: null, best: 0 };
export const HISTORY_LIMIT = 60;

/** 오늘 점수 도전이 남았나 */
export function canPlayScored(history: readonly DailyRecord[], today: string): boolean {
  return !history.some((h) => h.dateKey === today);
}

/** 기록 추가(같은 날 기록이 이미 있으면 그대로 = 1일 1회). 최근 60일만 남긴다. */
export function addRecord(history: readonly DailyRecord[], rec: DailyRecord): DailyRecord[] {
  if (history.some((h) => h.dateKey === rec.dateKey)) return [...history];
  return [...history, rec].sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1)).slice(0, HISTORY_LIMIT);
}

/** dateKey에 기록을 남겼을 때의 연속 일수 */
export function bumpStreak(s: Streak, dateKey: string): Streak {
  if (s.last === dateKey) return s;
  if (s.last && daysBetween(s.last, dateKey) < 0) return s; // 지난 날짜 기록은 연속에 영향 없음
  const count = s.last && daysBetween(s.last, dateKey) === 1 ? s.count + 1 : 1;
  return { count, last: dateKey, best: Math.max(s.best, count) };
}

/** 오늘 보여 줄 연속 일수: 어제나 오늘 기록이 있으면 이어지는 중, 아니면 끊김(0) */
export function currentStreak(s: Streak, today: string): number {
  if (!s.last) return 0;
  const gap = daysBetween(s.last, today);
  return gap === 0 || gap === 1 ? s.count : 0;
}

export function bestDaily(history: readonly DailyRecord[]): number {
  return history.reduce((m, h) => Math.max(m, h.score), 0);
}
