// 날짜는 한국 표준시(KST) 'YYYY-MM-DD'로 다룬다. 기기 시간대가 달라도(해외 여행 중이어도) 한국 날짜로 센다.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

const fmt = (t: Date) => `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  return fmt(new Date(ms + KST_OFFSET_MS));
}

/** n일 뒤(앞) 날짜 */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return fmt(new Date(Date.UTC(y, m - 1, d + n)));
}

/** 두 날짜 사이 날 수(b - a) */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

/** 실제로 있는 날짜인지(2026-02-30 같은 값은 거른다) */
export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && y <= 2100 && t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** '목' */
export function weekdayKo(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** '12월 4일' */
export function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${m}월 ${d}일`;
}
