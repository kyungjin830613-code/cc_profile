// 날짜: 모두 한국 시간(KST, UTC+9) 기준. 크리스마스·새해 D-day와 당일 특별 연출을 정한다.
const KST = 9 * 3600_000;
const DAY = 86_400_000;

/** 한국 시간 기준 날짜 번호(1970-01-01부터 며칠째) */
export function kstDay(ms: number): number {
  return Math.floor((ms + KST) / DAY);
}

/** 한국 시간 기준 연·월·일 */
export function kstDate(ms: number): { y: number; m: number; d: number } {
  const t = new Date(ms + KST);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

const dayOf = (y: number, m: number, d: number) => Math.floor(Date.UTC(y, m - 1, d) / DAY);

export type Special = 'christmas' | 'newyear' | null;

/** 12/25 당일이면 'christmas', 1/1 당일이면 'newyear' */
export function specialOf(ms: number): Special {
  const { m, d } = kstDate(ms);
  if (m === 12 && d === 25) return 'christmas';
  if (m === 1 && d === 1) return 'newyear';
  return null;
}

/** 다음 크리스마스·새해 첫날까지 남은 날(당일이면 0) */
export function ddays(ms: number): { christmas: number; newyear: number } {
  const today = kstDay(ms);
  const { y } = kstDate(ms);
  let xmas = dayOf(y, 12, 25);
  if (xmas < today) xmas = dayOf(y + 1, 12, 25);
  let ny = dayOf(y, 1, 1);
  if (ny < today) ny = dayOf(y + 1, 1, 1);
  return { christmas: xmas - today, newyear: ny - today };
}

/** 배지를 보여 줄 기간(이보다 멀면 'D-344' 같은 철 지난 배지는 숨긴다) */
export const BADGE_DAYS = 60;

/** 처음 화면 배지 문구. 당일에는 인사, 아니면 D-n(가까운 날 먼저). 60일보다 먼 날은 뺀다 */
export function badges(ms: number): { id: 'christmas' | 'newyear'; text: string; today: boolean }[] {
  const { christmas, newyear } = ddays(ms);
  const a = { id: 'christmas' as const, text: christmas === 0 ? '오늘은 크리스마스' : `크리스마스 D-${christmas}`, today: christmas === 0, n: christmas };
  const b = { id: 'newyear' as const, text: newyear === 0 ? '오늘은 새해 첫날' : `새해 D-${newyear}`, today: newyear === 0, n: newyear };
  return [a, b].filter((x) => x.n <= BADGE_DAYS).sort((p, q) => p.n - q.n).map(({ id, text, today }) => ({ id, text, today }));
}

/** 다음 자정(한국 시간)까지 남은 밀리초 */
export function msToMidnight(ms: number): number {
  return (kstDay(ms) + 1) * DAY - KST - ms;
}

/** 저장된 시각을 '12월 2일' 꼴로 */
export function prettyDate(ms: number): string {
  const { m, d } = kstDate(ms);
  return `${m}월 ${d}일`;
}
