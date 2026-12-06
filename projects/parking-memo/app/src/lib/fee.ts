// 주차 요금 미리 계산: 사용자가 직접 넣은 요금표로 덧셈·곱셈만 한다(실제 요금표를 가져오지 않는다).
// 입력칸 값은 숫자만 담은 글로 저장하고, 계산할 때 숫자로 바꾼다.
import { DAY_MIN } from './time';

export const MIN_DIGITS = 4; // 분: 최대 9,999분
export const WON_DIGITS = 7; // 원: 최대 999만 9,999원

/** 무료 시간 방식: grace = 무료 시간 안에 나가면 0원, 넘으면 처음부터 / deduct = 무료 시간을 빼고 계산 */
export type FreeMode = 'grace' | 'deduct';

/** 입력칸 그대로(숫자만 담은 글). 빈 글 = 안 넣음 */
export type FeeInput = {
  freeMin: string;
  freeMode: FreeMode;
  baseMin: string;
  baseFee: string;
  unitMin: string;
  unitFee: string;
  dayMax: string;
};

/** 계산에 쓰는 요금표(모두 0 이상 정수) */
export type FeeRule = {
  freeMin: number;
  freeMode: FreeMode;
  baseMin: number;
  baseFee: number;
  unitMin: number;
  unitFee: number;
  /** 24시간마다 최대 요금. 0 = 없음 */
  dayMax: number;
};

export const emptyFee = (): FeeInput => ({ freeMin: '', freeMode: 'grace', baseMin: '', baseFee: '', unitMin: '', unitFee: '', dayMax: '' });

/** 숫자만 남기고 앞 0 제거, 자릿수 제한 */
export function digitsOnly(text: string, max: number): string {
  return text.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, max);
}

/** 입력칸 표시용 쉼표 */
export function withCommas(digits: string): string {
  return digits ? Number(digits).toLocaleString('ko-KR') : '';
}

export function won(n: number): string {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

const num = (s: string) => (s ? Number(s) : 0);

export type FeeCheck = { ok: true; empty: false; rule: FeeRule } | { ok: false; empty: boolean; field?: keyof FeeInput; error?: string };

/** 입력 검사: 하나도 안 넣었으면 empty, 모자라거나 맞지 않으면 field·error */
export function checkFee(f: FeeInput): FeeCheck {
  const keys: (keyof FeeInput)[] = ['freeMin', 'baseMin', 'baseFee', 'unitMin', 'unitFee', 'dayMax'];
  for (const k of keys) {
    const v = f[k];
    if (typeof v !== 'string' || !/^\d*$/.test(v)) return { ok: false, empty: false, field: k, error: '숫자만 넣어 주세요' };
  }
  if (keys.every((k) => !f[k])) return { ok: false, empty: true };
  const r: FeeRule = {
    freeMin: num(f.freeMin),
    freeMode: f.freeMode === 'deduct' ? 'deduct' : 'grace',
    baseMin: num(f.baseMin),
    baseFee: num(f.baseFee),
    unitMin: num(f.unitMin),
    unitFee: num(f.unitFee),
    dayMax: num(f.dayMax),
  };
  if (!r.baseFee && !r.unitFee) return { ok: false, empty: false, field: 'baseFee', error: '기본 요금이나 추가 요금을 넣어 주세요' };
  if (r.baseFee && !r.baseMin) return { ok: false, empty: false, field: 'baseMin', error: '기본 시간(분)을 넣어 주세요' };
  if (r.unitFee && !r.unitMin) return { ok: false, empty: false, field: 'unitMin', error: '추가 단위 시간(분)을 넣어 주세요' };
  if (r.unitMin && !r.unitFee && r.baseFee) {
    // 추가 단위만 있고 추가 요금이 없으면 기본 요금만 받는 곳으로 본다(오류 아님)
    r.unitMin = 0;
  }
  if (r.dayMax && r.dayMax < r.baseFee) return { ok: false, empty: false, field: 'dayMax', error: '하루 최대 요금이 기본 요금보다 작아요' };
  return { ok: true, empty: false, rule: r };
}

/** 무료·최대 없이 '기본 + 추가 단위(올림)'만 */
export function rawFee(min: number, r: FeeRule): number {
  const m = Math.max(0, Math.floor(min));
  if (m <= 0) return 0;
  let fee = r.baseFee;
  const over = m - r.baseMin;
  if (over > 0 && r.unitMin > 0 && r.unitFee > 0) fee += Math.ceil(over / r.unitMin) * r.unitFee;
  return fee;
}

/** 돈을 내는 분: 무료 시간 반영 */
export function chargedMin(min: number, r: FeeRule): number {
  const m = Math.max(0, Math.floor(min));
  if (m <= r.freeMin) return 0;
  return r.freeMode === 'deduct' ? m - r.freeMin : m;
}

/**
 * 예상 요금. 하루 최대가 있으면 24시간마다 최대 요금을 넘지 않는다
 * (24시간 단위로 나눠 꽉 찬 날은 최대 요금, 남은 시간은 처음부터 다시 계산해 최대 요금과 비교).
 */
export function estimateFee(min: number, r: FeeRule): number {
  const m = chargedMin(min, r);
  if (m <= 0) return 0;
  const raw = rawFee(m, r);
  if (!r.dayMax) return raw;
  const days = Math.floor(m / DAY_MIN);
  const rest = m % DAY_MIN;
  const capped = days * r.dayMax + (rest > 0 ? Math.min(r.dayMax, rawFee(rest, r)) : 0);
  return Math.min(raw, capped);
}

/** 요금표 한 줄 설명: '30분 무료 · 기본 30분 1,000원 · 10분마다 500원 · 하루 최대 20,000원' */
export function ruleLine(r: FeeRule): string {
  const out: string[] = [];
  if (r.freeMin) out.push(r.freeMode === 'deduct' ? `${r.freeMin}분 무료(빼고 계산)` : `${r.freeMin}분 안에 나가면 무료`);
  if (r.baseFee) out.push(`기본 ${r.baseMin}분 ${won(r.baseFee)}`);
  if (r.unitFee) out.push(`${r.unitMin}분마다 ${won(r.unitFee)}`);
  if (r.dayMax) out.push(`하루 최대 ${won(r.dayMax)}`);
  return out.join(' · ');
}

/** 다음 요금이 오르기까지 남은 분(무료 시간 끝·기본 시간 끝·다음 단위). 더 오르지 않으면 null */
export function nextStepIn(min: number, r: FeeRule): number | null {
  const m = Math.max(0, Math.floor(min));
  const now = estimateFee(m, r);
  // 앞으로 하루 안에서 처음 요금이 오르는 분을 찾는다(분 단위로 훑어도 1,440번이라 가볍다)
  for (let k = 1; k <= DAY_MIN; k++) if (estimateFee(m + k, r) > now) return k;
  return null;
}

export const FEE_LABEL = '직접 입력한 요금 기준 예상';

/** 저장된 요금표 → 입력칸 글 */
export function ruleToInput(r: FeeRule): FeeInput {
  const s = (n: number) => (n ? String(n) : '');
  return { freeMin: s(r.freeMin), freeMode: r.freeMode, baseMin: s(r.baseMin), baseFee: s(r.baseFee), unitMin: s(r.unitMin), unitFee: s(r.unitFee), dayMax: s(r.dayMax) };
}
