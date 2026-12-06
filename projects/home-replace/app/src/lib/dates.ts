// 날짜는 한국 표준시(KST) 'YYYY-MM-DD' 글자로 다룬다. 기기 시간대가 달라도(해외·서머타임) 한국 날짜로 계산한다.
// 계산은 모두 Date.UTC로 해서 기기 시간대·서머타임의 영향을 받지 않는다.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');
export const parts = (day: string) => day.split('-').map(Number) as [number, number, number];
const fromUtc = (t: Date) => `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  return fromUtc(new Date(ms + KST_OFFSET_MS));
}

/** 다음 KST 자정까지 남은 ms */
export function msToMidnight(ms: number): number {
  const [y, m, d] = parts(kstDay(ms));
  return Date.UTC(y, m - 1, d + 1) - KST_OFFSET_MS - ms;
}

/** 올바른 'YYYY-MM-DD'인지(2월 30일 같은 없는 날은 거짓) */
export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = parts(s);
  if (y < 2000 || y > 2199) return false;
  return fromUtc(new Date(Date.UTC(y, m - 1, d))) === s;
}

/** 두 날짜 사이 날 수(b - a) */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = parts(day);
  return fromUtc(new Date(Date.UTC(y, m - 1, d + n)));
}

/** 그달의 날 수(윤년 2월 29일) */
export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/**
 * n달 뒤 같은 날. 그런 날이 없으면 그달 마지막 날(1월 31일 + 1달 = 2월 28일, 윤년이면 29일).
 * 반복은 늘 처음 날짜에서 k달을 더해 계산해야 날짜가 밀리지 않는다(1/31 → 2/28 → 3/31).
 */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = parts(day);
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = idx - ny * 12 + 1;
  return `${ny}-${pad(nm)}-${pad(Math.min(d, daysInMonth(ny, nm)))}`;
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export function weekday(day: string): number {
  const [y, m, d] = parts(day);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** '12월 9일(수)' */
export function dayKo(day: string, withWeek = true): string {
  const [, m, d] = parts(day);
  return `${m}월 ${d}일${withWeek ? `(${WEEK[weekday(day)]})` : ''}`;
}

/** 다른 해면 '2027년 1월 5일' */
export function dayKoFull(day: string, today: string): string {
  const [y] = parts(day);
  return y === parts(today)[0] ? dayKo(day, false) : `${y}년 ${dayKo(day, false)}`;
}

export const monthKey = (day: string) => day.slice(0, 7);

/** 'YYYY-MM'에 n달 더하기 */
export function shiftMonth(ym: string, n: number): string {
  return addMonths(`${ym}-01`, n).slice(0, 7);
}

/** 달력 한 장: 앞쪽 빈칸 수와 날짜들(일요일 시작) */
export function monthGrid(ym: string): { lead: number; days: string[] } {
  const [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`;
  const n = daysInMonth(y, m);
  return { lead: weekday(first), days: Array.from({ length: n }, (_, i) => addDays(first, i)) };
}
