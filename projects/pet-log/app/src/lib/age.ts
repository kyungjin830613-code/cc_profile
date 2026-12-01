// 사람 나이로 환산(참고용). 널리 알려진 대략 기준만 쓴다. 출처와 확인 결과는 PRD.md에 적었다.
// 크기 구분은 미국 기준(소형 20lb 이하·중형 21~50lb·대형 50lb 초과)을 kg으로 바꾼 값.
// - 강아지: 첫 1년 = 사람 15세, 2년 = 24세, 그 뒤 1년마다 소형 +4세, 중형 +5세, 대형 +6세
// - 고양이: 첫 1년 = 사람 15세, 2년 = 24세, 그 뒤 1년마다 +4세
// - 그 밖의 동물: 널리 쓰는 기준이 없어 환산하지 않는다.
import { addDays, diffDays, isLeap, parse, dayOf } from './date';

export type Kind = 'dog' | 'cat' | 'other';
export type Size = 'small' | 'medium' | 'large';

export const KIND_LABEL: Record<Kind, string> = { dog: '강아지', cat: '고양이', other: '기타' };
export const SIZE_LABEL: Record<Size, string> = { small: '소형', medium: '중형', large: '대형' };
export const SIZE_HINT: Record<Size, string> = { small: '다 자라서 9kg 이하', medium: '9~23kg 정도', large: '23kg 넘게' };
export const AGE_NOTE = '공식 기준이 아니라 널리 알려진 대략 계산법(첫해 15세, 둘째 해 24세, 그 뒤 해마다 4~6세)으로 낸 참고용 숫자예요. 견종·아이마다 달라요.';

/** 연도별 더하는 사람 나이(3년째부터) */
export function perYear(kind: Kind, size: Size = 'medium'): number | null {
  if (kind === 'cat') return 4;
  if (kind === 'dog') return size === 'small' ? 4 : size === 'large' ? 6 : 5;
  return null;
}

/** 개월 수 → 사람 나이(정수, 내림). 환산 기준이 없으면 null */
export function humanAge(kind: Kind, size: Size | undefined, months: number): number | null {
  const per = perYear(kind, size);
  if (per === null) return null;
  const m = Math.max(0, months);
  let v: number;
  if (m <= 12) v = (15 * m) / 12;
  else if (m <= 24) v = 15 + (9 * (m - 12)) / 12;
  else v = 24 + (per * (m - 24)) / 12;
  return Math.floor(v + 1e-9);
}

/** 표: 1~maxYear살의 사람 나이 */
export function ageTable(kind: Kind, size?: Size, maxYear = 15): { year: number; human: number }[] {
  if (perYear(kind, size) === null) return [];
  return Array.from({ length: maxYear }, (_, i) => ({ year: i + 1, human: humanAge(kind, size, (i + 1) * 12)! }));
}

/** 생일부터 오늘까지 꽉 찬 개월 수 */
export function monthsBetween(birth: string, today: string): number {
  const b = parse(birth);
  const t = parse(today);
  let m = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
  if (t.getDate() < b.getDate()) {
    // 말일생(예: 1월 31일)은 그 달의 마지막 날이 지나면 한 달 찬 것으로 본다
    const lastOfMonth = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    if (!(t.getDate() === lastOfMonth && b.getDate() > lastOfMonth)) m -= 1;
  }
  return Math.max(0, m);
}

export function ageText(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (!y) return `${m}개월`;
  return m ? `${y}살 ${m}개월` : `${y}살`;
}

/** 올해(또는 내년) 생일 날짜. 2월 29일생은 평년에 2월 28일로 친다 */
export function birthdayIn(birth: string, year: number): string {
  const b = parse(birth);
  const m = b.getMonth();
  let d = b.getDate();
  if (m === 1 && d === 29 && !isLeap(year)) d = 28;
  return dayOf(new Date(year, m, d));
}

/** 다음 생일까지 남은 날(오늘이 생일이면 0)과 그날 몇 살이 되는지 */
export function nextBirthday(birth: string, today: string): { day: string; dday: number; turns: number } {
  const ty = parse(today).getFullYear();
  let day = birthdayIn(birth, ty);
  if (day < today) day = birthdayIn(birth, ty + 1);
  return { day, dday: diffDays(today, day), turns: parse(day).getFullYear() - parse(birth).getFullYear() };
}

/** 함께한 날: 온 날을 1일째로 센다 */
export function togetherDays(since: string, today: string): number {
  return Math.max(0, diffDays(since, today) + 1);
}

/** 대략 나이(살·개월)만 알 때, 오늘 기준으로 짐작한 생일 */
export function birthFromAge(years: number, months: number, today: string): string {
  const t = parse(today);
  const d = new Date(t.getFullYear() - Math.max(0, Math.floor(years)), t.getMonth() - Math.max(0, Math.floor(months)), 1);
  // 그 달의 같은 날(없으면 말일)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(t.getDate(), last));
  return dayOf(d);
}

export const ddayText = (n: number) => (n === 0 ? 'D-day' : n > 0 ? `D-${n}` : `D+${-n}`);

/** n일째 기념일(100일 단위)까지 남은 날 */
export function nextMilestone(since: string, today: string): { n: number; day: string; dday: number } {
  const cur = togetherDays(since, today);
  const n = Math.max(100, Math.ceil(cur / 100) * 100);
  const day = addDays(since, n - 1);
  return { n, day, dday: diffDays(today, day) };
}
