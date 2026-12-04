// 입력값 저장·복원(기기 안에만). 복원할 때 범위를 다시 검사한다.
import { MEAL_LIMIT } from './rates';
import { MAX_FAMILY } from './salary';

export const STORE_KEY = 'wolgeup-silsuryeong.v1';

export interface Saved {
  mode: 'month' | 'year';
  amount: number;
  severanceIncluded: boolean;
  nonTaxable: number;
  family: number;
  children: number;
}
export const DEFAULT: Saved = { mode: 'year', amount: 0, severanceIncluded: false, nonTaxable: MEAL_LIMIT, family: 1, children: 0 };

/** 저장된 값을 다시 검사해서 읽는다(깨진 값은 기본값) */
export function restore(raw: string | null): Saved {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== 'object') return DEFAULT;
    const n = (x: unknown, lo: number, hi: number, d: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.floor(x))) : d);
    const family = n(v.family, 1, MAX_FAMILY, 1);
    return {
      mode: v.mode === 'month' ? 'month' : 'year',
      amount: n(v.amount, 0, 9_999_999_999, 0),
      severanceIncluded: v.severanceIncluded === true,
      nonTaxable: n(v.nonTaxable, 0, 9_999_999_999, MEAL_LIMIT),
      family,
      children: n(v.children, 0, family - 1, 0),
    };
  } catch {
    return DEFAULT;
  }
}

