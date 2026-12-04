import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RATES, defaultYear } from './rates';
import { TAX_AT_10000, TAX_TABLE } from './taxTable';
import { DEFAULT, restore } from './store';
import {
  TABLE_SALARIES,
  calculate,
  childCredit,
  formatAmount,
  manwon,
  monthlyGross,
  nearestRow,
  normalize,
  parseAmount,
  salaryTable,
  segments,
  shareMessage,
  taxTableAmount,
  type Input,
} from './salary';

const base: Input = { mode: 'month', amount: 3_000_000, nonTaxable: 0, family: 1, children: 0, year: 2026 };
const calc = (o: Partial<Input>) => calculate({ ...base, ...o });

describe('간이세액표 원문 대조(소득세법 시행령 별표 2, 2026.2.27 개정)', () => {
  // 법제처 별표 2 PDF에서 확인한 값(PRD sources 참고)
  it('3,000~3,020천원: 1명 74,350원 · 2명 56,850원', () => {
    expect(taxTableAmount(3_000_000, 1)).toBe(74_350);
    expect(taxTableAmount(3_019_999, 1)).toBe(74_350);
    expect(taxTableAmount(3_000_000, 2)).toBe(56_850);
  });
  it('5,000~5,020천원: 1명 335,470원 · 2명 306,710원', () => {
    expect(taxTableAmount(5_000_000, 1)).toBe(335_470);
    expect(taxTableAmount(5_010_000, 2)).toBe(306_710);
  });
  it('10,000천원: 가족 1~11명 모두 원문과 같음', () => {
    const want = [1_507_400, 1_431_570, 1_200_840, 1_170_840, 1_140_840, 1_110_840, 1_080_840, 1_050_840, 1_020_840, 990_840, 960_840];
    want.forEach((v, k) => expect(taxTableAmount(10_000_000, k + 1)).toBe(v));
    expect([...TAX_AT_10000]).toEqual(want);
  });
  it('표 구조: 646구간, 770천원~10,000천원 빈틈 없이 이어짐, 가족이 많을수록·월급이 적을수록 세금이 적거나 같음', () => {
    expect(TAX_TABLE.length).toBe(646);
    expect(TAX_TABLE[0][0]).toBe(770);
    expect(TAX_TABLE[TAX_TABLE.length - 1][1]).toBe(10_000);
    for (let k = 1; k < TAX_TABLE.length; k++) expect(TAX_TABLE[k][0]).toBe(TAX_TABLE[k - 1][1]);
    for (const row of TAX_TABLE) {
      expect(row.length).toBe(13);
      for (let f = 2; f < 12; f++) expect(row[f]).toBeGreaterThanOrEqual(row[f + 1]);
    }
    for (let f = 2; f < 13; f++) for (let k = 1; k < TAX_TABLE.length; k++) expect(TAX_TABLE[k][f]).toBeGreaterThanOrEqual(TAX_TABLE[k - 1][f]);
  });
  it('구간 폭: 1,500천원 미만 5천원, 3,000천원 미만 10천원, 그 위 20천원', () => {
    for (const [lo, hi] of TAX_TABLE) {
      const w = hi - lo;
      expect(w).toBe(lo < 1500 ? 5 : lo < 3000 ? 10 : 20);
    }
  });
  it('770천원 미만은 0원, 구간 경계는 "이상~미만"', () => {
    expect(taxTableAmount(769_999, 1)).toBe(0);
    expect(taxTableAmount(0, 1)).toBe(0);
    expect(taxTableAmount(2_999_999, 1)).toBe(TAX_TABLE.find((r) => r[0] === 2990)![2]);
    expect(taxTableAmount(3_020_000, 1)).toBe(TAX_TABLE.find((r) => r[0] === 3020)![2]);
  });
  it('1,000만원 초과 계산식(별표 2): 1,400만·2,800만·3,000만·4,500만·8,700만 경계', () => {
    // 1,000만원인 경우 세액 + 초과분 × 98% × 35% + 25,000원
    expect(taxTableAmount(12_000_000, 1)).toBe(1_507_400 + 25_000 + 686_000);
    expect(taxTableAmount(14_000_000, 1)).toBe(1_507_400 + 25_000 + 1_372_000);
    // 1,400만 초과: + 1,397,000원 + 초과분 × 98% × 38%
    expect(taxTableAmount(15_000_000, 2)).toBe(1_431_570 + 1_397_000 + 372_400);
    expect(taxTableAmount(29_000_000, 1)).toBe(1_507_400 + 6_610_600 + 392_000);
    expect(taxTableAmount(31_000_000, 1)).toBe(1_507_400 + 7_394_600 + 400_000);
    expect(taxTableAmount(50_000_000, 1)).toBe(1_507_400 + 13_394_600 + 2_100_000);
    expect(taxTableAmount(90_000_000, 1)).toBe(1_507_400 + 31_034_600 + 1_350_000);
  });
  it('1,000만원 근처에서 세금이 거꾸로 줄지 않음', () => {
    expect(taxTableAmount(9_999_999, 1)).toBeLessThanOrEqual(taxTableAmount(10_000_000, 1));
    expect(taxTableAmount(10_000_000, 1)).toBeLessThanOrEqual(taxTableAmount(10_000_010, 1));
  });
});

describe('자녀 세액공제(8세~20세, 2026년 3월~)', () => {
  it('1명 20,830원 · 2명 45,830원 · 3명 이상 45,830원 + 1명당 33,330원', () => {
    expect(childCredit(0)).toBe(0);
    expect(childCredit(1)).toBe(20_830);
    expect(childCredit(2)).toBe(45_830);
    expect(childCredit(3)).toBe(79_160);
    expect(childCredit(4)).toBe(112_490);
  });
  it('월급 500만원·가족 4명·자녀 2명 = 표 219,100 − 45,830 = 173,270원, 지방세 17,320원', () => {
    const r = calc({ amount: 5_000_000, family: 4, children: 2 });
    expect(r.tableTax).toBe(219_100);
    expect(r.incomeTax).toBe(173_270);
    expect(r.localTax).toBe(17_320);
  });
  it('공제가 세금보다 크면 0원(마이너스 없음)', () => {
    const r = calc({ amount: 2_000_000, family: 4, children: 3 });
    expect(r.tableTax).toBe(3_220);
    expect(r.incomeTax).toBe(0);
    expect(r.localTax).toBe(0);
  });
});

describe('4대보험(2026년)', () => {
  it('월급 300만원: 국민연금 142,500 · 건강 107,850 · 장기요양 14,170 · 고용 27,000', () => {
    const r = calc({});
    expect(r.pension).toBe(142_500);
    expect(r.health).toBe(107_850);
    expect(r.ltc).toBe(14_170);
    expect(r.employment).toBe(27_000);
    expect(r.insuranceTotal).toBe(291_520);
    expect(r.incomeTax).toBe(74_350);
    expect(r.localTax).toBe(7_430);
    expect(r.net).toBe(3_000_000 - 291_520 - 74_350 - 7_430);
  });
  it('연봉 4,000만원 · 식대 20만원: 공개 계산 예시와 같음(실수령 2,935,813원)', () => {
    const r = calc({ mode: 'year', amount: 40_000_000, nonTaxable: 200_000 });
    expect(r.gross).toBe(3_333_333);
    expect(r.taxable).toBe(3_133_333);
    expect(r.pensionBase).toBe(3_133_000);
    expect(r.pension).toBe(148_810);
    expect(r.health).toBe(112_640);
    expect(r.ltc).toBe(14_800);
    expect(r.employment).toBe(28_190);
    expect(r.incomeTax).toBe(84_620);
    expect(r.localTax).toBe(8_460);
    expect(r.net).toBe(2_935_813);
  });
  it('국민연금 상한 659만원·하한 41만원', () => {
    expect(calc({ amount: 9_000_000 }).pension).toBe(313_020); // 6,590,000 × 4.75%
    expect(calc({ amount: 300_000 }).pension).toBe(19_470); // 410,000 × 4.75%
    expect(calc({ amount: 6_590_999 }).pensionBase).toBe(6_590_000);
  });
  it('건강보험 근로자 부담 상한 4,591,740원·하한 10,080원', () => {
    expect(calc({ amount: 200_000_000 }).health).toBe(4_591_740);
    expect(calc({ amount: 100_000 }).health).toBe(10_080);
  });
  it('비과세는 보험료·세금 기준에서 빠지고, 월급보다 크면 월급까지만', () => {
    const a = calc({ amount: 3_200_000, nonTaxable: 200_000 });
    const b = calc({ amount: 3_000_000 });
    expect(a.deductions).toBe(b.deductions);
    expect(a.net).toBe(b.net + 200_000);
    const c = calc({ amount: 150_000, nonTaxable: 200_000 });
    expect(c.nonTaxable).toBe(150_000);
    expect(c.deductions).toBe(0);
    expect(c.net).toBe(150_000);
  });
  it('0원이면 공제 0원', () => {
    const r = calc({ amount: 0 });
    expect(r.deductions).toBe(0);
    expect(r.net).toBe(0);
  });
  it('2027년: 국민연금 10%, 장기요양 0.9994%', () => {
    const r = calc({ year: 2027 });
    expect(r.pension).toBe(150_000);
    expect(r.health).toBe(107_850);
    expect(r.ltc).toBe(14_990); // 107,850 × 0.9994 ÷ 7.19 = 14,991
    expect(RATES[2027].notes.length).toBeGreaterThan(0);
  });
  it('요율 값(근거: PRD sources)', () => {
    expect(RATES[2026].pensionRate).toBe(0.095);
    expect(RATES[2026].healthRate).toBe(0.0719);
    expect(RATES[2026].ltcRate).toBe(0.009448);
    expect(RATES[2026].employmentRate).toBe(0.009);
    expect(RATES[2026].healthPremiumCeiling).toBe(9_183_480);
    expect(RATES[2026].healthPremiumFloor).toBe(20_160);
  });
  it('10원 미만은 모두 버림', () => {
    for (let pay = 1_000_000; pay < 12_000_000; pay += 777_777) {
      const r = calc({ amount: pay, family: 3, children: 1 });
      for (const v of [r.pension, r.health, r.ltc, r.employment, r.incomeTax, r.localTax]) expect(v % 10).toBe(0);
    }
  });
});

describe('입력 다듬기·연봉', () => {
  it('연봉 ÷ 12, 퇴직금 포함이면 ÷ 13', () => {
    expect(monthlyGross({ mode: 'year', amount: 36_000_000 })).toBe(3_000_000);
    expect(monthlyGross({ mode: 'year', amount: 39_000_000, severanceIncluded: true })).toBe(3_000_000);
    expect(monthlyGross({ mode: 'month', amount: 2_500_000, severanceIncluded: true })).toBe(2_500_000);
  });
  it('가족 1~11명, 자녀는 가족 수 − 1 이하', () => {
    expect(normalize({ ...base, family: 0, children: 3 })).toMatchObject({ family: 1, children: 0 });
    expect(normalize({ ...base, family: 20, children: 30 })).toMatchObject({ family: 11, children: 10 });
    expect(normalize({ ...base, family: 3, children: -1 })).toMatchObject({ children: 0 });
    expect(normalize({ ...base, amount: Number.NaN })).toMatchObject({ amount: 0 });
  });
  it('가족이 늘면 실수령액이 줄지 않음', () => {
    let prev = 0;
    for (let f = 1; f <= 11; f++) {
      const n = calc({ amount: 4_500_000, family: f }).net;
      expect(n).toBeGreaterThanOrEqual(prev);
      prev = n;
    }
  });
  it('금액 칸: 쉼표·글자 무시, 10자리까지', () => {
    expect(parseAmount('3,000,000원')).toBe(3_000_000);
    expect(parseAmount('')).toBe(0);
    expect(parseAmount('12345678901234')).toBe(1_234_567_890);
    expect(formatAmount(3_000_000)).toBe('3,000,000');
    expect(formatAmount(0)).toBe('');
  });
  it('만 단위 읽기', () => {
    expect(manwon(2_935_813)).toBe('293만 5,813원');
    expect(manwon(40_000_000)).toBe('4,000만원');
    expect(manwon(150_000_000)).toBe('1억 5,000만원');
    expect(manwon(0)).toBe('0원');
    expect(manwon(8_000)).toBe('8,000원');
  });
  it('기본 기준 연도: 한국 시간 2027-01-01 0시부터 2027', () => {
    expect(defaultYear(new Date('2026-12-31T14:59:59Z'))).toBe(2026);
    expect(defaultYear(new Date('2026-12-31T15:00:00Z'))).toBe(2027);
  });
});

describe('연봉별 표·막대·공유', () => {
  it('표: 2,400만~1억(200만 간격) + 1.1억·1.2억·1.5억, 연봉이 오를수록 실수령도 오름', () => {
    expect(TABLE_SALARIES.length).toBe(42);
    expect(TABLE_SALARIES[0]).toBe(24_000_000);
    expect(TABLE_SALARIES[38]).toBe(100_000_000);
    const rows = salaryTable({ nonTaxable: 200_000, family: 1, children: 0, year: 2026 });
    for (let k = 1; k < rows.length; k++) expect(rows[k].net).toBeGreaterThan(rows[k - 1].net);
    const r40 = rows.find((r) => r.annual === 40_000_000)!;
    expect(r40.net).toBe(2_935_813);
  });
  it('가장 가까운 줄', () => {
    expect(nearestRow(TABLE_SALARIES, 40_900_000)).toBe(8);
    expect(nearestRow(TABLE_SALARIES, 1)).toBe(0);
    expect(nearestRow(TABLE_SALARIES, 999_000_000)).toBe(TABLE_SALARIES.length - 1);
  });
  it('막대: 다섯 칸 합이 세전 월급, 비율 합 100', () => {
    const r = calc({ amount: 4_000_000, nonTaxable: 200_000 });
    const s = segments(r);
    expect(s.map((x) => x.key)).toEqual(['net', 'pension', 'health', 'employment', 'tax']);
    expect(s.reduce((a, x) => a + x.amount, 0)).toBe(r.gross);
    expect(s.reduce((a, x) => a + x.percent, 0)).toBeCloseTo(100, 6);
    expect(segments(calc({ amount: 0 }))[0].percent).toBe(100);
  });
  it('공유 글: 금액·가족 수·기준과 참고용 안내만', () => {
    const i: Input = { ...base, mode: 'year', amount: 40_000_000, nonTaxable: 200_000 };
    const m = shareMessage(i, calculate(i));
    expect(m).toContain('연봉 4,000만원');
    expect(m).toContain('293만 5,810원');
    expect(m).toContain('참고용 계산');
    expect(m).toContain('2026년 12월 기준');
  });
});

describe('저장·복원', () => {
  it('깨진 값·빈 값은 기본값(비과세 20만 원, 가족 1명)', () => {
    expect(restore(null)).toEqual(DEFAULT);
    expect(restore('{')).toEqual(DEFAULT);
    expect(restore('"x"')).toEqual(DEFAULT);
    expect(DEFAULT.nonTaxable).toBe(200_000);
  });
  it('범위 밖 값은 범위 안으로', () => {
    const v = restore(JSON.stringify({ mode: 'month', amount: -5, nonTaxable: 'a', family: 99, children: 50, severanceIncluded: 'yes' }));
    expect(v).toEqual({ mode: 'month', amount: 0, nonTaxable: 200_000, family: 11, children: 10, severanceIncluded: false });
  });
  it('정상 값은 그대로', () => {
    const s = { mode: 'year', amount: 52_000_000, severanceIncluded: true, nonTaxable: 100_000, family: 3, children: 1 };
    expect(restore(JSON.stringify(s))).toEqual(s);
  });
});

describe('소스 검사', () => {
  const dir = join(__dirname, '..');
  const files: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.name === '_preview') continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(e.name) && !e.name.endsWith('.test.ts')) files.push(p);
    }
  };
  walk(dir);
  const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  it('서버 전송 없음(fetch는 공유 이미지 data URL 변환 외 금지)', () => {
    expect(all).not.toMatch(/XMLHttpRequest|sendBeacon|WebSocket|axios/);
    const fetches = all.match(/fetch\(/g) ?? [];
    expect(fetches.length).toBeLessThanOrEqual(1); // toss.ts 의 data URL → blob
  });
  it('연말정산·환급 예측 기능 없음(13월의 월급과 겹치지 않게)', () => {
    const ui = readFileSync(join(dir, 'App.tsx'), 'utf8');
    expect(ui).not.toMatch(/연말정산|환급|13월/);
  });
  it('참고용 안내 문구가 화면에 있음', () => {
    const ui = readFileSync(join(dir, 'App.tsx'), 'utf8');
    expect(ui).toContain('참고용 계산');
    expect(ui).toContain('급여명세서와 다를 수 있어요');
  });
});
