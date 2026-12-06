// 날짜는 한국 표준시(KST) 'YYYY-MM-DD' 글로 다룬다. 기기 시간대가 달라도 한국 날짜로 계산한다.
// 한 주는 월요일~일요일. 요일 번호는 0=월 … 6=일.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;

export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const;

const pad = (n: number) => String(n).padStart(2, '0');
export const parts = (day: string) => day.split('-').map(Number) as [number, number, number];
const utc = (day: string) => {
  const [y, m, d] = parts(day);
  return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms: number) => {
  const t = new Date(ms);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};

/** 'YYYY-MM-DD' 모양이고 실제로 있는 날짜인지 */
export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return fromUtc(utc(s)) === s;
}

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  return fromUtc(ms + KST_OFFSET_MS);
}

/** 다음 KST 자정까지 남은 ms */
export function msToMidnight(ms: number): number {
  return utc(kstDay(ms)) + DAY_MS - KST_OFFSET_MS - ms;
}

export function addDays(day: string, n: number): string {
  return fromUtc(utc(day) + n * DAY_MS);
}

/** 두 날짜 사이 날 수(b - a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((utc(b) - utc(a)) / DAY_MS);
}

/** 요일 번호(0=월 … 6=일) */
export function weekdayOf(day: string): number {
  return (new Date(utc(day)).getUTCDay() + 6) % 7;
}

/** 그 날이 들어 있는 주의 월요일 */
export function weekStartOf(day: string): string {
  return addDays(day, -weekdayOf(day));
}

/** 월요일부터 7일 */
export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

/** 두 주(월요일) 사이 몇 주인지(b - a) */
export function weeksBetween(a: string, b: string): number {
  return Math.round(daysBetween(weekStartOf(a), weekStartOf(b)) / 7);
}

/** 그 달의 날 수(윤년 포함) */
export function monthLength(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** '12월 7일' */
export function md(day: string): string {
  const [, m, d] = parts(day);
  return `${m}월 ${d}일`;
}

/** '12/7' */
export function short(day: string): string {
  const [, m, d] = parts(day);
  return `${m}/${d}`;
}

/** '12월 7일 ~ 13일', 달이 바뀌면 '12월 28일 ~ 1월 3일' */
export function weekRange(weekStart: string): string {
  const end = addDays(weekStart, 6);
  const [, m1] = parts(weekStart);
  const [, m2, d2] = parts(end);
  return m1 === m2 ? `${md(weekStart)} ~ ${d2}일` : `${md(weekStart)} ~ ${m2}월 ${d2}일`;
}
