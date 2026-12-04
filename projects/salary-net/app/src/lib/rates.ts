// 기준 연도별 요율과 상·하한. 확정된 값만 넣는다(확정 안 된 개편안은 note로만 알린다).
// 출처는 PRD.md 'sources'에 2곳 이상씩 적었다.

export type RateYear = 2026 | 2027;

export interface Rates {
  year: RateYear;
  /** 화면에 보여 줄 기준 시점 */
  label: string;
  /** 국민연금 전체 보험료율(근로자는 절반) */
  pensionRate: number;
  /** 국민연금 기준소득월액 하한·상한(원) */
  pensionFloor: number;
  pensionCeiling: number;
  /** 건강보험료율(근로자는 절반) */
  healthRate: number;
  /** 건강보험 월 보험료 하한·상한(근로자+회사 합계, 원) */
  healthPremiumFloor: number;
  healthPremiumCeiling: number;
  /** 소득 대비 장기요양보험료율(근로자는 절반). 장기요양보험료 = 건강보험료 × 이 값 ÷ 건강보험료율 */
  ltcRate: number;
  /** 고용보험 근로자 부담률(실업급여) */
  employmentRate: number;
  /** 근로소득 간이세액표 자녀 세액공제(8세~20세 자녀) */
  childOne: number;
  childTwo: number;
  childPerExtra: number;
  /** 화면·문서에 함께 보여 줄 '확인 못 한 값' 안내 */
  notes: string[];
}

const COMMON_TAX = { childOne: 20_830, childTwo: 45_830, childPerExtra: 33_330 } as const;

export const RATES: Record<RateYear, Rates> = {
  2026: {
    year: 2026,
    label: '2026년 12월 기준',
    pensionRate: 0.095,
    pensionFloor: 410_000,
    pensionCeiling: 6_590_000,
    healthRate: 0.0719,
    healthPremiumFloor: 20_160,
    healthPremiumCeiling: 9_183_480,
    ltcRate: 0.009448,
    employmentRate: 0.009,
    ...COMMON_TAX,
    notes: [],
  },
  2027: {
    year: 2027,
    label: '2027년 1월~6월 예상',
    pensionRate: 0.1,
    pensionFloor: 410_000,
    pensionCeiling: 6_590_000,
    healthRate: 0.0719,
    healthPremiumFloor: 20_160,
    healthPremiumCeiling: 9_183_480,
    ltcRate: 0.009994,
    employmentRate: 0.009,
    ...COMMON_TAX,
    notes: [
      '고용보험 근로자 부담을 0.9%에서 1.0%로 올리는 정부안이 있지만 2026년 12월 4일까지 확정을 확인하지 못해 0.9%로 계산해요.',
      '2027년 간이세액표 개정과 건강보험료 상·하한액은 아직 발표 전이라 2026년 값으로 계산해요.',
    ],
  },
};

/** 오늘 날짜로 기본 기준 연도를 고른다(2027년 1월 1일부터 2027) */
export function defaultYear(now: Date = new Date()): RateYear {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  return kst.getUTCFullYear() >= 2027 ? 2027 : 2026;
}

/** 비과세 식대 한도(월) */
export const MEAL_LIMIT = 200_000;
