// 날짜는 한국 표준시(KST) 'YYYY-MM-DD'로 다룬다. 기기 시간대가 달라도 한국 날짜로 계산한다.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;
export const YEAR = 2027;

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
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** 두 날짜 사이 날 수(b - a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((kstMidnight(b) - kstMidnight(a)) / DAY_MS);
}

/** '3월 14일' */
export function prettyDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${m}월 ${d}일`;
}

export type Phase =
  /** 2027년이 오기 전: 미리 만들기, 새해까지 D-n */
  | { kind: 'before'; dday: number }
  /** 2027년 안: n일째, 남은 날 */
  | { kind: 'during'; dayOfYear: number; left: number }
  /** 2027년이 지난 뒤: 돌아보기 */
  | { kind: 'after' };

export function phaseOf(day: string): Phase {
  const start = `${YEAR}-01-01`;
  const end = `${YEAR}-12-31`;
  if (day < start) return { kind: 'before', dday: daysBetween(day, start) };
  if (day > end) return { kind: 'after' };
  return { kind: 'during', dayOfYear: daysBetween(start, day) + 1, left: daysBetween(day, end) };
}

/** 처음 화면 맨 위 한 줄 */
export function phaseLine(p: Phase): string {
  if (p.kind === 'before') return p.dday === 1 ? '내일이면 2027년이에요' : `2027년까지 D-${p.dday}`;
  if (p.kind === 'during' && p.left === 0) return '2027년 마지막 날이에요';
  if (p.kind === 'during') return p.dayOfYear === 1 ? '2027년 첫날이에요' : `2027년 ${p.dayOfYear}일째 · 남은 날 ${p.left}일`;
  return '2027년 빙고를 돌아봐요';
}
