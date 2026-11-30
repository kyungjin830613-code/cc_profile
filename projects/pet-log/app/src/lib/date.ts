// 날짜는 모두 'YYYY-MM-DD' 문자열(기기 시간 기준)로 다룬다.
const pad = (n: number) => String(n).padStart(2, '0');

export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const timeOf = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(parse(s).getTime()) && dayOf(parse(s)) === s;

export function parse(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(day: string, n: number): string {
  const d = parse(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
}

/** b - a (일). 서머타임이 없어도 반올림으로 안전하게 */
export function diffDays(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
}

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export const WEEK_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

/** 이번 주(월요일 시작) 7일 */
export function weekOf(today: string): string[] {
  const back = (parse(today).getDay() + 6) % 7;
  const mon = addDays(today, -back);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

export function prettyDay(day: string, withWeekday = true): string {
  const d = parse(day);
  return `${d.getMonth() + 1}월 ${d.getDate()}일${withWeekday ? ` ${'일월화수목금토'[d.getDay()]}요일` : ''}`;
}

export const shortDay = (day: string) => {
  const d = parse(day);
  return `${d.getMonth() + 1}.${d.getDate()}`;
};
