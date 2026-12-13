// 날짜는 모두 한국 표준시(KST) 'YYYY-MM-DD' 문자열로 다룬다. 기기 시간대가 달라도 한국 날짜로 센다.
export const KST_OFFSET_MS = 9 * 3600_000;
const DAY_MS = 86_400_000;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

/** 그 순간(UTC ms)의 KST 날짜 */
export function kstDay(ms: number): string {
  const d = new Date(ms + KST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** 'YYYY-MM-DD'를 날짜 번호(1970-01-01 = 0)로. 시간대와 무관 */
export function dayNum(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function fromNum(n: number): string {
  const d = new Date(n * DAY_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export const addDays = (day: string, n: number) => fromNum(dayNum(day) + n);

/** b - a (일) */
export const diffDays = (a: string, b: string) => dayNum(b) - dayNum(a);

export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fromNum(dayNum(s)) === s;

export function parts(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return { y, m, d, w: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** '12월 3일 목요일' / '12월 3일' */
export function prettyDay(day: string, withWeek = true): string {
  const { m, d, w } = parts(day);
  return withWeek ? `${m}월 ${d}일 ${WEEK[w]}요일` : `${m}월 ${d}일`;
}

/** '12/3(목)' */
export function shortDay(day: string): string {
  const { m, d, w } = parts(day);
  return `${m}/${d}(${WEEK[w]})`;
}

/** 그 달 1일 'YYYY-MM-01' */
export function monthStart(day: string): string {
  const { y, m } = parts(day);
  return `${y}-${String(m).padStart(2, '0')}-01`;
}

/** 한 달 이동(1일 기준) */
export function addMonths(day: string, n: number): string {
  const { y, m } = parts(day);
  const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}-01`;
}

/** 달력 칸: 그 달을 일요일 시작 주 단위로. 앞뒤 빈칸은 null */
export function monthGrid(day: string): (string | null)[][] {
  const first = monthStart(day);
  const { m } = parts(first);
  const lead = parts(first).w;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let cur = first; parts(cur).m === m; cur = addDays(cur, 1)) cells.push(cur);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
