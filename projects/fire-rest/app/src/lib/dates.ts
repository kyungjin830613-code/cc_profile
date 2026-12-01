// 날짜는 기기 시간대 기준 'YYYY-MM-DD' 문자열로 다룬다(저장·비교가 쉽다).
const pad = (n: number) => String(n).padStart(2, '0');

export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(parseDay(x).getTime());

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
}

/** 1970-01-01부터 센 날 수(시간대·서머타임과 무관) */
export function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

const WD = ['일', '월', '화', '수', '목', '금', '토'];
export const WEEK_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

/** 12월 1일 화요일 */
export function prettyDay(day: string): string {
  const d = parseDay(day);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일`;
}

/** 이번 주 월요일 */
export function mondayOf(day: string): string {
  const back = (parseDay(day).getDay() + 6) % 7;
  return addDays(day, -back);
}

/** 문자열로 만드는 작은 해시(같은 글이면 늘 같은 수) */
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
