// 월급 실수령액 계산(순수 함수). 화면과 테스트가 같이 쓴다.
// 4대보험 계산 순서(4대사회보험 정보연계센터 모의계산과 같은 방식):
//  - 국민연금: 기준소득월액 = 과세 월급의 천원 미만 버림 → 하한·상한 적용 → × 요율의 절반 → 10원 미만 버림
//  - 건강보험: 과세 월급 × 요율의 절반(월 보험료 하한·상한의 절반 안으로) → 10원 미만 버림
//  - 장기요양: 건강보험료 × 장기요양보험료율 ÷ 건강보험료율 → 10원 미만 버림
//  - 고용보험: 과세 월급 × 0.9% → 10원 미만 버림
// 소득세: 소득세법 시행령 [별표 2] 근로소득 간이세액표(2026.2.27 개정) − 자녀 세액공제, 지방소득세 = 소득세의 10%.
import { RATES, type RateYear, type Rates } from './rates';
import { TAX_AT_10000, TAX_TABLE } from './taxTable';

export const floor10 = (n: number) => Math.floor(n / 10) * 10;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** 소수 오차 없이 곱하기: 요율을 백만분율 정수로 바꿔 계산 */
const ppm = (rate: number) => Math.round(rate * 1_000_000);
const mulRate = (won: number, rate: number) => (won * ppm(rate)) / 1_000_000;

export const MAX_FAMILY = 11;

/** 공제대상가족 수별 금액. 11명을 넘으면 별표 2 비고의 방식(11명 금액에서 10명과 11명의 차이만큼씩 뺀다) */
function byFamily(amounts: readonly number[], family: number, offset: number): number {
  if (family <= 11) return amounts[offset + family - 1];
  const t10 = amounts[offset + 9];
  const t11 = amounts[offset + 10];
  return Math.max(0, t11 - (t10 - t11) * (family - 11));
}

/** 월급여 1,000만원 초과분에 더하는 세액(별표 2 계산식) */
function above10Million(pay: number): number {
  const over = (limit: number) => pay - limit;
  if (pay <= 14_000_000) return 25_000 + Math.floor((over(10_000_000) * 343) / 1000); // 초과분 × 98% × 35%
  if (pay <= 28_000_000) return 1_397_000 + Math.floor((over(14_000_000) * 3724) / 10_000); // × 98% × 38%
  if (pay <= 30_000_000) return 6_610_600 + Math.floor((over(28_000_000) * 392) / 1000); // × 98% × 40%
  if (pay <= 45_000_000) return 7_394_600 + Math.floor((over(30_000_000) * 40) / 100);
  if (pay <= 87_000_000) return 13_394_600 + Math.floor((over(45_000_000) * 42) / 100);
  return 31_034_600 + Math.floor((over(87_000_000) * 45) / 100);
}

/** 간이세액표 금액(자녀 세액공제 전). pay = 비과세를 뺀 월급여(원) */
export function taxTableAmount(pay: number, family: number): number {
  const fam = Math.max(1, Math.floor(family));
  if (pay < 770_000) return 0;
  if (pay < 10_000_000) {
    const k = Math.floor(pay / 1000);
    let lo = 0;
    let hi = TAX_TABLE.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (TAX_TABLE[mid][0] <= k) lo = mid;
      else hi = mid - 1;
    }
    return byFamily(TAX_TABLE[lo], fam, 2);
  }
  const base = byFamily(TAX_AT_10000, fam, 0);
  return pay === 10_000_000 ? base : floor10(base + above10Million(pay));
}

/** 8세~20세 자녀 세액공제(간이세액표 비고) */
export function childCredit(children: number, r: Rates = RATES[2026]): number {
  if (children <= 0) return 0;
  if (children === 1) return r.childOne;
  return r.childTwo + r.childPerExtra * (children - 2);
}

export interface Input {
  /** 'month': amount = 세전 월급, 'year': amount = 세전 연봉 */
  mode: 'month' | 'year';
  amount: number;
  /** 연봉에 퇴직금이 들어 있으면 13으로 나눈다 */
  severanceIncluded?: boolean;
  /** 비과세 금액(식대 등, 월) */
  nonTaxable: number;
  /** 공제대상가족 수(본인 포함, 1~11) */
  family: number;
  /** 8세~20세 자녀 수(가족 수 안에 포함) */
  children: number;
  year: RateYear;
}

export interface Result {
  gross: number;
  nonTaxable: number;
  taxable: number;
  pension: number;
  pensionBase: number;
  health: number;
  ltc: number;
  employment: number;
  incomeTax: number;
  localTax: number;
  tableTax: number;
  childCredit: number;
  insuranceTotal: number;
  taxTotal: number;
  deductions: number;
  net: number;
  annualNet: number;
  rates: Rates;
}

/** 입력값을 앱이 계산할 수 있는 범위로 다듬는다 */
export function normalize(i: Input): Input {
  const family = clamp(Math.floor(i.family) || 1, 1, MAX_FAMILY);
  const children = clamp(Math.floor(i.children) || 0, 0, family - 1);
  const amount = clamp(Math.floor(i.amount) || 0, 0, 9_999_999_999);
  return { ...i, family, children, amount, nonTaxable: clamp(Math.floor(i.nonTaxable) || 0, 0, 9_999_999_999) };
}

export function monthlyGross(i: Pick<Input, 'mode' | 'amount' | 'severanceIncluded'>): number {
  if (i.mode === 'month') return Math.floor(i.amount);
  return Math.floor(i.amount / (i.severanceIncluded ? 13 : 12));
}

export function calculate(input: Input): Result {
  const i = normalize(input);
  const r = RATES[i.year];
  const gross = monthlyGross(i);
  const nonTaxable = Math.min(i.nonTaxable, gross);
  const taxable = gross - nonTaxable;

  const pensionBase = clamp(Math.floor(taxable / 1000) * 1000, r.pensionFloor, r.pensionCeiling);
  const pension = taxable > 0 ? floor10(mulRate(pensionBase, r.pensionRate / 2)) : 0;
  const health = taxable > 0 ? floor10(clamp(mulRate(taxable, r.healthRate / 2), r.healthPremiumFloor / 2, r.healthPremiumCeiling / 2)) : 0;
  const ltc = floor10(Math.floor((health * ppm(r.ltcRate)) / ppm(r.healthRate)));
  const employment = floor10(mulRate(taxable, r.employmentRate));

  const tableTax = taxTableAmount(taxable, i.family);
  const credit = Math.min(tableTax, childCredit(i.children, r));
  const incomeTax = floor10(tableTax - credit);
  const localTax = floor10(incomeTax / 10);

  const insuranceTotal = pension + health + ltc + employment;
  const taxTotal = incomeTax + localTax;
  const deductions = insuranceTotal + taxTotal;
  const net = gross - deductions;
  return {
    gross,
    nonTaxable,
    taxable,
    pension,
    pensionBase,
    health,
    ltc,
    employment,
    incomeTax,
    localTax,
    tableTax,
    childCredit: credit,
    insuranceTotal,
    taxTotal,
    deductions,
    net,
    annualNet: net * 12,
    rates: r,
  };
}

/** 연봉별 실수령액 표에 쓰는 연봉 목록(원) */
export const TABLE_SALARIES: readonly number[] = [
  ...Array.from({ length: 39 }, (_, k) => 24_000_000 + k * 2_000_000), // 2,400만 ~ 1억
  110_000_000,
  120_000_000,
  150_000_000,
];

export interface TableRow {
  annual: number;
  monthly: number;
  deductions: number;
  net: number;
}

export function salaryTable(base: Omit<Input, 'mode' | 'amount'>, list: readonly number[] = TABLE_SALARIES): TableRow[] {
  return list.map((annual) => {
    const r = calculate({ ...base, mode: 'year', amount: annual });
    return { annual, monthly: r.gross, deductions: r.deductions, net: r.net };
  });
}

/** 표에서 지금 입력한 연봉과 가장 가까운 줄 */
export function nearestRow(list: readonly number[], annual: number): number {
  let best = 0;
  for (let k = 1; k < list.length; k++) if (Math.abs(list[k] - annual) < Math.abs(list[best] - annual)) best = k;
  return best;
}

/** 공제 막대 한 칸 */
export interface Segment {
  key: 'net' | 'pension' | 'health' | 'employment' | 'tax';
  label: string;
  amount: number;
  /** 0~100, 합은 100 */
  percent: number;
}

/** 세전 월급을 실수령·국민연금·건강(장기요양 포함)·고용·세금으로 나눈 막대 */
export function segments(r: Result): Segment[] {
  const parts: Omit<Segment, 'percent'>[] = [
    { key: 'net', label: '실수령액', amount: Math.max(0, r.net) },
    { key: 'pension', label: '국민연금', amount: r.pension },
    { key: 'health', label: '건강·장기요양', amount: r.health + r.ltc },
    { key: 'employment', label: '고용보험', amount: r.employment },
    { key: 'tax', label: '소득세·지방세', amount: r.taxTotal },
  ];
  const sum = parts.reduce((s, p) => s + p.amount, 0);
  if (sum <= 0) return parts.map((p) => ({ ...p, percent: p.key === 'net' ? 100 : 0 }));
  return parts.map((p) => ({ ...p, percent: (p.amount / sum) * 100 }));
}

/** 12,345,678 → '1,234만 5,678원'. 만 단위로 읽기 쉽게 */
export function manwon(n: number): string {
  const v = Math.round(n);
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  const eok = Math.floor(a / 100_000_000);
  const man = Math.floor((a % 100_000_000) / 10_000);
  const won = a % 10_000;
  const parts: string[] = [];
  if (eok) parts.push(`${eok.toLocaleString('ko-KR')}억`);
  if (man) parts.push(`${man.toLocaleString('ko-KR')}만`);
  if (won || parts.length === 0) parts.push(`${won.toLocaleString('ko-KR')}`);
  return `${sign}${parts.join(' ')}원`;
}

/** 1234567 → '1,234,567원' */
export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

/** 금액 입력 칸 글자 → 숫자(쉼표·글자 무시) */
export function parseAmount(s: string): number {
  const d = String(s).replace(/[^\d]/g, '').slice(0, 10);
  return d ? Number(d) : 0;
}

/** 숫자 → 쉼표 붙인 입력 칸 글자 */
export const formatAmount = (n: number) => (n > 0 ? n.toLocaleString('ko-KR') : '');

/** 공유 글(이름 등 개인정보 없음, 금액·가족 수만) */
export function shareMessage(i: Input, r: Result): string {
  const base = i.mode === 'year' ? `연봉 ${manwon(i.amount)}${i.severanceIncluded ? '(퇴직금 포함)' : ''}` : `월급 ${manwon(r.gross)}`;
  return [
    `[월급 실수령액 계산기] ${base}`,
    `→ 한 달 실수령 약 ${manwon(Math.round(r.net / 10) * 10)}`,
    `(공제 ${manwon(r.deductions)} · 비과세 ${manwon(r.nonTaxable)} · 가족 ${i.family}명${i.children ? `·자녀 ${i.children}명` : ''} · ${r.rates.label})`,
    '참고용 계산이에요. 회사 급여명세서와 다를 수 있어요.',
  ].join('\n');
}

export type { RateYear };
