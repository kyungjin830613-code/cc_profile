// 원천징수 비율 80·100·120% 비교. 세금을 연봉으로 계산하지 않는다(세율 계산기 아님).
// 사용자가 직접 넣은 두 숫자만 쓴다: ① 1년 진짜 세금(결정세액) ② 100%일 때 미리 내는 세금(매달 또는 1년).
import { WON_MAX } from './money';

export const RATES = [80, 100, 120] as const;
export type Rate = (typeof RATES)[number];
export type BaseMode = 'month' | 'year';
/** 추가 납부가 이 금액을 넘으면 2~4월 분납 가능 */
export const SPLIT_OVER = 100_000;

/** 가상 예시(유튜브 머니레일 1편의 B 동기): 진짜 세금 3,387,500원, 100%면 매달 25만 원 */
export const EXAMPLE = { decided: 3_387_500, base: 250_000, mode: 'month' as BaseMode };

export type Row = {
  rate: Rate;
  /** 1년 동안 미리 낸 세금 */
  prepaid: number;
  /** 매달 떼는 세금(1년 ÷ 12, 원 단위 반올림) */
  monthly: number;
  /** 100%와 비교한 매달 월급 차이(+면 월급이 더 많음) */
  monthlyVs100: number;
  /** 2월 정산: +면 환급(돌려받음), -면 추가 납부 */
  settle: number;
  kind: 'refund' | 'pay' | 'even';
  /** 추가 납부가 10만 원을 넘어 분납할 수 있음 */
  canSplit: boolean;
};

export type Check = { ok: true; decided: number; base: number } | { ok: false; field: 'decided' | 'base'; error: string };

export function checkInputs(decided: number | null, base: number | null, mode: BaseMode): Check {
  if (decided === null) return { ok: false, field: 'decided', error: '1년 진짜 세금(결정세액)을 적어 주세요' };
  if (base === null || base === 0) return { ok: false, field: 'base', error: mode === 'month' ? '100%일 때 매달 떼는 세금을 적어 주세요' : '100%일 때 1년 동안 미리 낸 세금을 적어 주세요' };
  const annual = mode === 'month' ? base * 12 : base;
  if (decided > WON_MAX || annual * 1.2 > WON_MAX) return { ok: false, field: decided > WON_MAX ? 'decided' : 'base', error: '금액이 너무 커요' };
  return { ok: true, decided, base: annual };
}

/** '매달'을 골랐는데 1년 진짜 세금보다 큰 값을 넣었으면 1년 금액을 잘못 넣었을 수 있다(막지 않고 안내만) */
export function looksLikeYear(decided: number, base: number, mode: BaseMode): boolean {
  return mode === 'month' && decided > 0 && base >= decided;
}

/**
 * 비율별 결과. annualBase = 100%일 때 1년 동안 미리 내는 세금.
 * 실제로는 매달 원 단위 끝수 처리·중간 입사·상여 등으로 조금씩 다를 수 있다(화면에 안내).
 */
export function compare(decided: number, annualBase: number): Row[] {
  const base100 = Math.round(annualBase / 12);
  return RATES.map((rate) => {
    const prepaid = Math.round((annualBase * rate) / 100);
    const monthly = Math.round(prepaid / 12);
    const settle = prepaid - decided;
    return {
      rate,
      prepaid,
      monthly,
      monthlyVs100: base100 - monthly,
      settle,
      kind: settle > 0 ? 'refund' : settle < 0 ? 'pay' : 'even',
      canSplit: -settle > SPLIT_OVER,
    };
  });
}

/** 결과 한 줄: '21만 2,500원 돌려받아요' 등 */
export function settleWord(r: Pick<Row, 'kind'>): string {
  return r.kind === 'refund' ? '돌려받아요(환급)' : r.kind === 'pay' ? '더 내요(추가 납부)' : '더 내지도, 돌려받지도 않아요';
}

/** 비율을 바꿔도 1년 세금은 같다는 핵심 문장 */
export function sameTaxLine(decided: number, fmt: (n: number) => string): string {
  return `1년 진짜 세금은 셋 다 ${fmt(decided)}으로 같아요. 달라지는 건 언제 내느냐뿐이에요.`;
}
