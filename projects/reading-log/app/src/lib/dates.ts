// 날짜는 한국 표준시(KST) 'YYYY-MM-DD'로 다룬다. 기기 시간대가 달라도 한국 날짜로 계산한다.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

const pad = (n: number) => String(n).padStart(2, '0');
const fmt = (t: Date) => `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
const parts = (day: string) => day.split('-').map(Number) as [number, number, number];

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  return fmt(new Date(ms + KST_OFFSET_MS));
}

/** 그 날 0시(KST)의 UTC ms */
export function kstMidnight(day: string): number {
  const [y, m, d] = parts(day);
  return Date.UTC(y, m - 1, d) - KST_OFFSET_MS;
}

/** 다음 KST 자정까지 남은 ms */
export function msToMidnight(ms: number): number {
  return kstMidnight(kstDay(ms)) + DAY_MS - ms;
}

/** 실제로 있는 날짜인지 */
export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = parts(s);
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && y <= 2100 && t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 두 날짜 사이 날 수(b - a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((kstMidnight(b) - kstMidnight(a)) / DAY_MS);
}

/** n일 뒤(앞) 날짜 */
export function addDays(day: string, n: number): string {
  const [y, m, d] = parts(day);
  return fmt(new Date(Date.UTC(y, m - 1, d + n)));
}

export const yearOf = (day: string) => parts(day)[0];
export const monthOf = (day: string) => parts(day)[1];
/** 'YYYY-MM' */
export const monthKey = (day: string) => day.slice(0, 7);

export function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
export const daysInYear = (y: number) => (isLeap(y) ? 366 : 365);

/** 그 해의 몇 번째 날(1월 1일 = 1) */
export function dayOfYear(day: string): number {
  return daysBetween(`${yearOf(day)}-01-01`, day) + 1;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** 요일 번호(일 0 ~ 토 6) */
export function weekdayOf(day: string): number {
  const [y, m, d] = parts(day);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** '3월 14일(토)' */
export function prettyDay(day: string): string {
  const [, m, d] = parts(day);
  return `${m}월 ${d}일(${WEEK[weekdayOf(day)]})`;
}

/** 'YYYY-MM' 달을 n달 옮기기 */
export function shiftMonth(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}`;
}

/** 달력 칸: 일요일 시작, 앞 빈칸은 null */
export function monthGrid(key: string): (string | null)[] {
  const [y, m] = key.split('-').map(Number);
  const first = `${key}-01`;
  const cells: (string | null)[] = Array.from({ length: weekdayOf(first) }, () => null);
  for (let d = 1; d <= daysInMonth(y, m); d++) cells.push(`${key}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** 오늘까지 최근 n일(오래된 날 → 오늘) */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
}
