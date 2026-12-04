// 날짜는 한국 표준시(KST) 'YYYY-MM-DD'로 다룬다. 기기 시간대가 달라도 한국 날짜로 계산한다.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  const d = new Date(ms + KST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** 그 날 0시(KST)의 UTC ms */
export function kstMidnight(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - KST_OFFSET_MS;
}

/** 다음 KST 자정까지 남은 ms */
export function msToMidnight(ms: number): number {
  return kstMidnight(kstDay(ms)) + DAY_MS - ms;
}

/** 실제로 있는 날짜인지 */
export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && y <= 2100 && t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 두 날짜 사이 날 수(b - a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((kstMidnight(b) - kstMidnight(a)) / DAY_MS);
}

/** n일 뒤(앞) 날짜 */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

/** '목' */
export function weekdayKo(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** '3월 14일(토)' */
export function prettyDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${m}월 ${d}일(${weekdayKo(day)})`;
}

/** 이사일 기준 'D-7', 'D-Day', 'D+3' */
export function dLabel(offset: number): string {
  if (offset === 0) return 'D-Day';
  return offset < 0 ? `D${offset}` : `D+${offset}`;
}
