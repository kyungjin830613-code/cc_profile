// 띠(입춘 기준)와 별자리(널리 쓰는 고정 날짜표).
// 띠 기준을 입춘으로 정한 이유(PRD '띠 기준'): 간지 달력(만세력)은 해의 시작을 입춘으로 본다. 양력 생일만으로 바로 계산할 수 있고
// (설은 음력이라 해마다 1월 21일~2월 20일로 크게 움직인다), 찰떡 지갑궁합·신년운세와 같은 기준이라 앱끼리 띠가 어긋나지 않는다.
import { isDay, parts } from './dates';

export const TTI = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];

// 입춘이 2월 며칠인지(한국 시간 기준): 1920~2040년. 찰떡 지갑궁합 사주 엔진(projects/chaltteok-newyear-2027/app/src/lib/saju.ts)과 같은 표.
const LICHUN = '5445544554455445544554455445544554445444544454445444544454445444544444444444444444444444444444444444434443444344434443444';
export const MIN_BIRTH = '1920-01-01';
export const MAX_YEAR = 2040;

export function lichunDay(year: number): number {
  return Number(LICHUN[year - 1920] ?? '4');
}

export type TtiInfo = {
  /** 0 쥐 ~ 11 돼지 */
  tti: number;
  /** 띠를 정하는 해(입춘 전이면 전년도) */
  year: number;
  /** 1~2월 초 생일이라 설 기준으로 보면 다를 수도 있음 */
  nearNewYear: boolean;
  /** 입춘 당일생(태어난 시각에 따라 달라질 수 있음) */
  onLichun: boolean;
};

export function ttiOf(birth: string): TtiInfo {
  const { y, m, d } = parts(birth);
  const lc = lichunDay(y);
  const year = m < 2 || (m === 2 && d < lc) ? y - 1 : y;
  return { tti: (((year - 4) % 12) + 12) % 12, year, nearNewYear: m === 1 || (m === 2 && d <= 20), onLichun: m === 2 && d === lc };
}

export const ttiName = (i: number) => `${TTI[i]}띠`;

export type Sign = { id: string; name: string; from: [number, number]; to: [number, number] };

/** 별자리 날짜표(한국에서 가장 널리 쓰는 고정 구간) */
export const SIGNS: Sign[] = [
  { id: 'aries', name: '양자리', from: [3, 21], to: [4, 19] },
  { id: 'taurus', name: '황소자리', from: [4, 20], to: [5, 20] },
  { id: 'gemini', name: '쌍둥이자리', from: [5, 21], to: [6, 21] },
  { id: 'cancer', name: '게자리', from: [6, 22], to: [7, 22] },
  { id: 'leo', name: '사자자리', from: [7, 23], to: [8, 22] },
  { id: 'virgo', name: '처녀자리', from: [8, 23], to: [9, 22] },
  { id: 'libra', name: '천칭자리', from: [9, 23], to: [10, 22] },
  { id: 'scorpio', name: '전갈자리', from: [10, 23], to: [11, 22] },
  { id: 'sagittarius', name: '사수자리', from: [11, 23], to: [12, 21] },
  { id: 'capricorn', name: '염소자리', from: [12, 22], to: [1, 19] },
  { id: 'aquarius', name: '물병자리', from: [1, 20], to: [2, 18] },
  { id: 'pisces', name: '물고기자리', from: [2, 19], to: [3, 20] },
];

export function signOf(birth: string): number {
  const { m, d } = parts(birth);
  const md = m * 100 + d;
  for (let i = 0; i < SIGNS.length; i++) {
    const s = SIGNS[i];
    const a = s.from[0] * 100 + s.from[1];
    const b = s.to[0] * 100 + s.to[1];
    if (a <= b ? md >= a && md <= b : md >= a || md <= b) return i;
  }
  return 0;
}

export const signRange = (i: number) => `${SIGNS[i].from[0]}/${SIGNS[i].from[1]}~${SIGNS[i].to[0]}/${SIGNS[i].to[1]}`;

/** 생년월일이 쓸 수 있는 값인지(1920년 ~ 오늘) */
export function isValidBirth(birth: unknown, today: string): birth is string {
  return isDay(birth) && birth >= MIN_BIRTH && birth <= today && parts(birth).y <= MAX_YEAR;
}

/** 생년월일 고르기 안내: 아직 덜 골랐는지, 오늘 이후 날짜인지 */
export function birthProblem(birth: string, today: string): 'incomplete' | 'future' | 'too-old' | null {
  if (!isDay(birth)) return 'incomplete';
  if (birth > today) return 'future';
  if (birth < MIN_BIRTH) return 'too-old';
  return null;
}

// 서로 잘 맞는 띠: 육합(짝) + 삼합(셋이 한 무리). 전통 띠 궁합에서 '잘 맞는 띠'로 꼽는 관계.
const LIUHE = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
const SANHE = [
  [0, 4, 8],
  [1, 5, 9],
  [2, 6, 10],
  [3, 7, 11],
];
export function goodTti(tti: number): number[] {
  const group = SANHE.find((g) => g.includes(tti))!;
  return [LIUHE[tti], ...group.filter((t) => t !== tti)];
}

/** 오늘 잘 맞는 띠 2개: 잘 맞는 띠 3개 가운데 날마다 하나씩 쉬어 간다 */
export function todaysMatch(tti: number, dayIndex: number): number[] {
  const g = goodTti(tti);
  const skip = ((dayIndex % 3) + 3) % 3;
  return g.filter((_, i) => i !== skip);
}
