// 카드 25% 문턱. 공제 금액은 계산하지 않는다(한도·결제 수단·제외 항목이 많아 정확히 맞추기 어려움).
export const CARD_RATE = 0.25;
/** 가상 예시(머니레일 1편의 A 동기): 총급여 5,000만 원, 카드 2,000만 원 */
export const CARD_EXAMPLE = { salary: 50_000_000, spent: 20_000_000 };

/** 총급여의 25%(원 미만 버림) */
export function threshold(salary: number): number {
  return Math.floor(salary * CARD_RATE);
}

export type CardResult =
  | { k: 'none'; threshold: number }
  | { k: 'below'; threshold: number; left: number; ratio: number }
  | { k: 'over'; threshold: number; over: number; ratio: number };

/** spent가 null이면 문턱만. 문턱과 딱 같으면 넘은 부분 0원 → below(left 0)로 본다 */
export function cardResult(salary: number, spent: number | null): CardResult {
  const t = threshold(salary);
  if (spent === null) return { k: 'none', threshold: t };
  const ratio = salary > 0 ? spent / salary : 0;
  if (spent > t) return { k: 'over', threshold: t, over: spent - t, ratio };
  return { k: 'below', threshold: t, left: t - spent, ratio };
}

/** 막대 그림용: 문턱 위치와 사용액 위치(0~1) */
export function cardBar(t: number, spent: number): { mark: number; fill: number } {
  const max = Math.max(t * 1.6, spent * 1.05, 1);
  return { mark: t / max, fill: Math.min(1, spent / max) };
}
