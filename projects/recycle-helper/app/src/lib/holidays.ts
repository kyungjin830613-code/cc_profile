// 설·추석 연휴(관공서 공휴일 기준, 대체공휴일 포함). 2027년까지. 연휴엔 수거 일정이 바뀌는 곳이 많아 안내 배너를 띄운다.
// 2025: 설 1/28~1/30, 추석 10/5~10/7 + 대체 10/8
// 2026: 설 2/16~2/18, 추석 9/24~9/26
// 2027: 설 2/6~2/8 + 대체 2/9, 추석 9/14~9/16
import { addDays } from './schedule';

export type Holiday = { name: string; start: string; end: string };
export const HOLIDAYS: Holiday[] = [
  { name: '설 연휴', start: '2025-01-28', end: '2025-01-30' },
  { name: '추석 연휴', start: '2025-10-05', end: '2025-10-08' },
  { name: '설 연휴', start: '2026-02-16', end: '2026-02-18' },
  { name: '추석 연휴', start: '2026-09-24', end: '2026-09-26' },
  { name: '설 연휴', start: '2027-02-06', end: '2027-02-09' },
  { name: '추석 연휴', start: '2027-09-14', end: '2027-09-16' },
];
/** 연휴 며칠 전부터 / 며칠 뒤까지 안내할지 */
export const BEFORE = 5;
export const AFTER = 2;

/** 오늘 안내할 연휴(없으면 null). 날짜 문자열은 YYYY-MM-DD라 글자 비교로 충분하다 */
export function holidayNotice(day: string): Holiday | null {
  return HOLIDAYS.find((h) => day >= addDays(h.start, -BEFORE) && day <= addDays(h.end, AFTER)) ?? null;
}
