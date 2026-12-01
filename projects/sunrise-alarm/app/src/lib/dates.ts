// 날짜는 모두 한국 표준시(KST) 'YYYY-MM-DD' 문자열로 다룬다. 기기 시간대가 달라도 한국 날짜로 계산한다.
import { KST_OFFSET_MS, kstMidnight } from './sun';

const DAY_MS = 86_400_000;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  const d = new Date(ms + KST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(day: string, n: number): string {
  return kstDay(kstMidnight(day) + n * DAY_MS + 3600_000);
}

export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && kstDay(kstMidnight(s)) === s;

export function parts(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return { y, m, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** '12월 3일 목요일' */
export function prettyDay(day: string, withWeek = true): string {
  const { m, d, w } = parts(day);
  return withWeek ? `${m}월 ${d}일 ${WEEK[w]}요일` : `${m}월 ${d}일`;
}

/** '3(목)' */
export function shortDay(day: string): string {
  const { m, d, w } = parts(day);
  return `${m}/${d}(${WEEK[w]})`;
}

export const weekdayLabel = (day: string) => WEEK[parts(day).w];

/** 이 달 1일 ~ 말일 */
export function monthDays(day: string): string[] {
  const { y, m } = parts(day);
  const first = `${y}-${String(m).padStart(2, '0')}-01`;
  const out: string[] = [];
  for (let cur = first; parts(cur).m === m; cur = addDays(cur, 1)) out.push(cur);
  return out;
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
