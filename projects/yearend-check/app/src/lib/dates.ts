// 날짜는 한국 표준시(KST) 'YYYY-MM-DD'로 다룬다. 기기 시간대가 달라도 한국 날짜로 계산한다.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');
const parts = (day: string) => day.split('-').map(Number) as [number, number, number];

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  const t = new Date(ms + KST_OFFSET_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 다음 KST 자정까지 남은 ms */
export function msToMidnight(ms: number): number {
  const [y, m, d] = parts(kstDay(ms));
  return Date.UTC(y, m - 1, d + 1) - KST_OFFSET_MS - ms;
}

/** 두 날짜 사이 날 수(b - a) */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

export const yearOf = (day: string) => parts(day)[0];
export const monthOf = (day: string) => parts(day)[1];
