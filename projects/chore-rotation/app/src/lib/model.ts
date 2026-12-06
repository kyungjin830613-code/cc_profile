// 식구·집안일의 모양과 기본값. 무게(1·2·3)는 공평하게 나누기 위한 값일 뿐, 상이나 선물과 상관없다.
import { WEEKDAYS } from './dates';

export const ANIMALS = ['cat', 'dog', 'rabbit', 'bear', 'fox', 'penguin', 'chick', 'panda'] as const;
export type Animal = (typeof ANIMALS)[number];
export const ANIMAL_NAME: Record<Animal, string> = { cat: '고양이', dog: '강아지', rabbit: '토끼', bear: '곰', fox: '여우', penguin: '펭귄', chick: '병아리', panda: '판다' };

/** 색약이 있어도 구별되는 색(Okabe–Ito 계열). 색만으로 구별하지 않게 동물·이름도 늘 같이 보인다 */
export const COLORS = ['orange', 'sky', 'green', 'yellow', 'blue', 'pink'] as const;
export type Color = (typeof COLORS)[number];
export const COLOR_HEX: Record<Color, string> = { orange: '#e69f00', sky: '#56b4e9', green: '#009e73', yellow: '#f0e442', blue: '#0072b2', pink: '#cc79a7' };
export const COLOR_NAME: Record<Color, string> = { orange: '주황', sky: '하늘', green: '초록', yellow: '노랑', blue: '파랑', pink: '분홍' };

export type Member = {
  id: string;
  name: string;
  animal: Animal;
  color: Color;
  /** 이 요일엔 집안일을 못 해요(0=월 … 6=일) */
  off: number[];
};

export type Freq =
  | { kind: 'daily' }
  | { kind: 'weekly'; times: number }
  | { kind: 'days'; days: number[] }
  | { kind: 'biweekly'; day: number; anchor: string }
  | { kind: 'monthly'; date: number };
export type FreqKind = Freq['kind'];

export type Weight = 1 | 2 | 3;
export const WEIGHT_NAME: Record<Weight, string> = { 1: '가벼움', 2: '보통', 3: '힘듦' };

export type Chore = { id: string; name: string; freq: Freq; weight: Weight };

export const MIN_MEMBERS = 2;
export const MAX_MEMBERS = 6;
export const MAX_CHORES = 20;
export const NAME_MAX = 8;
export const CHORE_MAX = 12;

/** 이름 다듬기: 앞뒤 공백·줄바꿈 정리, 글자 수 제한(한글·이모지 한 글자씩) */
export function cleanName(s: string, max: number): string {
  return Array.from(s.replace(/\s+/g, ' ').trim()).slice(0, max).join('');
}

export function freqLabel(f: Freq): string {
  switch (f.kind) {
    case 'daily':
      return '매일';
    case 'weekly':
      return `주 ${f.times}회`;
    case 'days':
      return f.days.length === 7 ? '매일' : `매주 ${f.days.map((d) => WEEKDAYS[d]).join('·')}`;
    case 'biweekly':
      return `2주마다 ${WEEKDAYS[f.day]}요일`;
    case 'monthly':
      return f.date >= 29 ? `매월 ${f.date}일(없으면 말일)` : `매월 ${f.date}일`;
  }
}

/** 쉬는 요일 설명 */
export function offLabel(off: number[]): string {
  if (!off.length) return '매일 가능';
  return `${off.map((d) => WEEKDAYS[d]).join('·')} 쉬어요`;
}

/** 주 n회를 한 주에 고르게 펼친 요일: 1회=목, 2회=화·토, 3회=화·목·토 … */
export function spreadDays(times: number): number[] {
  const n = Math.max(1, Math.min(7, Math.round(times)));
  if (n === 7) return [0, 1, 2, 3, 4, 5, 6];
  return Array.from({ length: n }, (_, i) => Math.floor((i * 7) / n + 7 / (2 * n)));
}
