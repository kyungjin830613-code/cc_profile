// 날짜(한국 시간)와 주간 공개 일정.
// 처음엔 테스트 4개가 열려 있고, 기준일(월요일)부터 매주 월요일 0시에 1개씩 더 열린다(8개가 되면 끝).

const DAY = 86_400_000;
const KST = 9 * 3_600_000;

/** 그 순간의 한국 날짜 'YYYY-MM-DD' */
export function kstDay(ms: number): string {
  return new Date(ms + KST).toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' 두 날짜 사이 일수(b - a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

/** 공개 기준일(월요일). 이날부터 첫 4개가 열려 있다 */
export const BASE_DAY = '2026-11-30';
export const FIRST_OPEN = 4;
export const TOTAL = 8;

/** 그날 열려 있는 테스트 수(4~8) */
export function openCount(day: string): number {
  const d = daysBetween(BASE_DAY, day);
  if (d < 0) return FIRST_OPEN;
  return Math.min(TOTAL, FIRST_OPEN + Math.floor(d / 7));
}

/** 순서 i(0부터)번째 테스트가 열리는 날 */
export function openDay(i: number): string {
  return i < FIRST_OPEN ? BASE_DAY : addDays(BASE_DAY, (i - FIRST_OPEN + 1) * 7);
}

/** 다음 테스트까지 남은 날(D-n). 다 열렸으면 null */
export function nextOpenIn(day: string): { index: number; days: number; day: string } | null {
  const n = openCount(day);
  if (n >= TOTAL) return null;
  const at = openDay(n);
  return { index: n, days: Math.max(1, daysBetween(day, at)), day: at };
}

/** '이번 주 새 테스트' 배지를 달 테스트 번호(가장 최근에 열린 것, 열린 지 7일 안). 없으면 -1 */
export function newIndex(day: string): number {
  const n = openCount(day);
  const opened = openDay(n - 1);
  return daysBetween(opened, day) < 7 ? n - 1 : -1;
}

/** '12월 7일 (월)' */
export function prettyDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  const w = '일월화수목금토'[new Date(`${day}T00:00:00Z`).getUTCDay()];
  return `${m}월 ${d}일 (${w})`;
}
