// 날짜는 모두 한국 표준시(KST) 'YYYY-MM-DD' 문자열로 다룬다. 기기 시간대가 달라도 한국 날짜로 계산한다.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  const d = new Date(ms + KST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** 그 순간의 KST 시(0~23)와 분 */
export function kstClock(ms: number): { h: number; m: number } {
  const d = new Date(ms + KST_OFFSET_MS);
  return { h: d.getUTCHours(), m: d.getUTCMinutes() };
}

/** 그 날 0시(KST)의 UTC ms */
export function kstMidnight(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - KST_OFFSET_MS;
}

export function parts(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return { y, m, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** 2000-01-01부터 며칠째인지(날짜 고정 선택에 씀) */
export function dayNum(day: string): number {
  const { y, m, d } = parts(day);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2000, 0, 1)) / DAY_MS);
}

export function addDays(day: string, n: number): string {
  const { y, m, d } = parts(day);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

/** 실제로 있는 날짜인지 */
export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const { y, m, d } = parts(s);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 이번 주 월요일 ~ 일요일 */
export function weekDays(day: string): string[] {
  const w = parts(day).w;
  const mon = addDays(day, w === 0 ? -6 : 1 - w);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

/** 이 달 1일 ~ 말일 */
export function monthDays(day: string): string[] {
  const { y, m } = parts(day);
  const first = `${y}-${String(m).padStart(2, '0')}-01`;
  const out: string[] = [];
  for (let cur = first; parts(cur).m === m; cur = addDays(cur, 1)) out.push(cur);
  return out;
}

/** '12월 3일 목요일' */
export function prettyDay(day: string, withWeek = true): string {
  const { m, d, w } = parts(day);
  return withWeek ? `${m}월 ${d}일 ${WEEK[w]}요일` : `${m}월 ${d}일`;
}

export const weekdayLabel = (day: string) => WEEK[parts(day).w];

/** '1990년 5월 3일' */
export function prettyBirth(day: string): string {
  const { y, m, d } = parts(day);
  return `${y}년 ${m}월 ${d}일`;
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}
