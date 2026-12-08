// 날짜 글. 주유 날짜는 'YYYY-MM-DD' 글자로 저장해 기기 시간대와 상관없이 같게 보인다.
// '오늘'은 한국 시간(KST, UTC+9) 기준으로 정한다.
const KST = 9 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

const pad = (n: number) => String(n).padStart(2, '0');

/** 한국 날짜 'YYYY-MM-DD' */
export function todayKst(now: number): string {
  const d = new Date(now + KST);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** 진짜 있는 날짜인지(2026-02-30 같은 것은 아님) */
export function isDate(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = DATE_RE.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1) return false;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

/** 날짜 더하기(일) */
export function addDays(s: string, n: number): string {
  const [y, mo, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d) + n * DAY);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 'YYYY-MM' */
export const monthKey = (s: string) => s.slice(0, 7);

/** 달 옮기기: ('2026-01', -1) → '2025-12' */
export function shiftMonth(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number);
  const k = y * 12 + (m - 1) + n;
  return `${Math.floor(k / 12)}-${pad((k % 12) + 1)}`;
}

/** '12월', 올해가 아니면 '2025년 12월' */
export function monthName(key: string, thisYear?: number): string {
  const [y, m] = key.split('-').map(Number);
  return thisYear === undefined || y === thisYear ? `${m}월` : `${y}년 ${m}월`;
}

/** '12월 8일 (화)', 올해가 아니면 '2025년 12월 8일 (월)' */
export function dateText(s: string, thisYear?: number): string {
  const [y, mo, d] = s.split('-').map(Number);
  const wd = WEEK[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${thisYear === undefined || y === thisYear ? '' : `${y}년 `}${mo}월 ${d}일 (${wd})`;
}

/** 두 날짜 사이 일 수 */
export function daysBetween(a: string, b: string): number {
  const f = (s: string) => {
    const [y, mo, d] = s.split('-').map(Number);
    return Date.UTC(y, mo - 1, d);
  };
  return Math.round((f(b) - f(a)) / DAY);
}
