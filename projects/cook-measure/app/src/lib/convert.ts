// 양 읽기(1/2, 1과 1/2, ½, 1.5), 단위 바꾸기, 보기 좋은 숫자 글.
import { INGREDIENT, UNIT, UNITS, type Ingredient, type Unit, type UnitId } from './ingredients';

const FRAC_CHARS: Record<string, number> = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅛': 1 / 8 };

/** 전각 숫자·기호를 반각으로 */
export function halfWidth(s: string): string {
  return s.replace(/[０-９．／，]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/⁄/g, '/');
}

/** 한 덩어리 양 글 → 숫자. 못 읽으면 null. 예: "2", "1.5", "1,5", "1/2", "1 1/2", "1과 1/2", "1½", "½" */
export function parseAmount(raw: string): number | null {
  const s = halfWidth(raw).trim().replace(/\s+/g, ' ');
  if (!s) return null;
  let m = s.match(/^(\d+)?\s*([½⅓⅔¼¾⅛])$/);
  if (m) return (m[1] ? Number(m[1]) : 0) + FRAC_CHARS[m[2]];
  m = s.match(/^(?:(\d+)\s*(?:과|와)?\s+|(\d+)\s*(?:과|와)\s*)?(\d+)\/(\d+)$/);
  if (m) {
    const whole = Number(m[1] ?? m[2] ?? 0);
    const den = Number(m[4]);
    if (!den) return null;
    return whole + Number(m[3]) / den;
  }
  m = s.match(/^\d+(?:[.,]\d+)?$|^[.,]\d+$/);
  if (m) {
    const n = Number(s.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export const MAX_AMOUNT = 100000;

/** 입력칸 확인: 숫자면 null, 아니면 이유 */
export function amountError(raw: string): string | null {
  if (!raw.trim()) return '양을 넣어 주세요.';
  const n = parseAmount(raw);
  if (n === null) return '숫자로 넣어 주세요. 예: 1, 1.5, 1/2, 1과 1/2';
  if (n <= 0) return '0보다 큰 양을 넣어 주세요.';
  if (n > MAX_AMOUNT) return '너무 큰 양이에요.';
  return null;
}

/** 양을 다른 단위로. 부피↔무게는 재료 밀도를 쓴다 */
export function convert(amount: number, from: UnitId, to: UnitId, ing: Ingredient): number {
  const f = UNIT[from];
  const t = UNIT[to];
  const base = amount * f.size; // ml 또는 g
  if (f.kind === t.kind) return base / t.size;
  if (f.kind === 'volume') return (base * ing.density) / t.size; // ml → g
  return base / ing.density / t.size; // g → ml
}

export type Row = { unit: Unit; value: number; text: string; approx: boolean };

/** 결과 표에 보일 단위 순서(고른 단위는 뺀다). 너무 작거나 큰 값은 숨긴다 */
export function convertAll(amount: number, from: UnitId, ingId: string): Row[] {
  const ing = INGREDIENT[ingId] ?? INGREDIENT.water;
  const order: UnitId[] = ['g', 'ml', 'cup', 'paper', 'tbsp', 'tsp', 'spoon', 'kg', 'l'];
  const rows: Row[] = [];
  for (const id of order) {
    if (id === from) continue;
    const value = convert(amount, from, id, ing);
    const u = UNIT[id];
    // kg·L은 1 이상일 때만, 작은술은 100 넘으면 숨김(읽기 어려움)
    if ((id === 'kg' || id === 'l') && value < 1) continue;
    if ((id === 'tsp' || id === 'spoon' || id === 'tbsp') && value > 200) continue;
    if (u.fraction && value < 0.2) continue;
    const f = formatAmount(value, u);
    rows.push({ unit: u, value, text: f.text, approx: f.approx || !!u.rough || UNIT[from].kind !== u.kind || !!UNIT[from].rough });
  }
  return rows;
}

const FRACS: Array<[number, string]> = [
  [0, ''],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [1 / 2, '1/2'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [1, ''],
];

/** 천 단위 쉼표 + 소수 한 자리까지(.0은 지움) */
export function numText(n: number, digits = 1): string {
  const p = 10 ** digits;
  const r = Math.round(n * p) / p;
  return r.toLocaleString('ko-KR', { maximumFractionDigits: digits });
}

/** 컵·숟가락은 가까운 분수(1/4·1/3·1/2·2/3·3/4)로, g·ml은 정수(10 미만은 소수 한 자리). approx = 반올림 차이가 2% 넘음 */
export function formatAmount(n: number, unit: Pick<Unit, 'fraction'>): { text: string; approx: boolean } {
  if (!Number.isFinite(n) || n <= 0) return { text: '0', approx: false };
  if (!unit.fraction || n >= 20) {
    const digits = n >= 10 ? 0 : n >= 1 ? 1 : 2;
    const text = numText(n, digits);
    const back = Number(text.replace(/,/g, ''));
    return { text, approx: Math.abs(back - n) / n > 0.02 };
  }
  const whole = Math.floor(n);
  const rest = n - whole;
  let best = FRACS[0];
  let diff = Infinity;
  for (const f of FRACS) {
    const d = Math.abs(rest - f[0]);
    if (d < diff - 1e-9) {
      diff = d;
      best = f;
    }
  }
  const w = best[0] === 1 ? whole + 1 : whole;
  const shown = w + (best[0] === 1 ? 0 : best[0]);
  if (shown === 0) {
    // 1/4보다 작으면 소수로
    return { text: numText(n, 2), approx: false };
  }
  const text = best[1] ? (w ? `${w}과 ${best[1]}` : best[1]) : String(w);
  return { text, approx: Math.abs(shown - n) / n > 0.02 };
}

/** "설탕 1컵" 같은 글 */
export function qtyText(amountText: string, unit: Unit): string {
  return `${amountText}${unit.label}`;
}

/** 큰 숟가락 양은 컵으로, 작은술 3 이상은 큰술로 바꿔 보는 도움말 */
export function biggerHint(amount: number, unitId: UnitId): string | null {
  const ml = amount * UNIT[unitId].size;
  if (unitId === 'tsp' && amount >= 3 && ml < 200) {
    const t = formatAmount(ml / 15, UNIT.tbsp);
    return `= ${t.approx ? '약 ' : ''}${t.text}큰술`;
  }
  if ((unitId === 'tbsp' || unitId === 'tsp') && ml >= 60) {
    const c = formatAmount(ml / 200, UNIT.cup);
    return `= ${c.approx ? '약 ' : ''}${c.text}컵`;
  }
  return null;
}

export function unitById(id: string): Unit | undefined {
  return UNITS.find((u) => u.id === id);
}

/** 단위 글자("큰술", "T", "스푼" 등)를 단위 id로. 모르면 null */
export function unitFromText(raw: string): UnitId | null {
  const s = raw.trim().replace(/\s+/g, '').replace(/[()]/g, '');
  if (!s) return null;
  const map: Array<[RegExp, UnitId]> = [
    [/^(큰술|큰스푼|테이블스푼|Ts|T|tbsp|Tbsp|TBSP)$/, 'tbsp'],
    [/^(작은술|작은스푼|티스푼|ts|t|tsp|Tsp|TSP)$/, 'tsp'],
    [/^(종이컵)$/, 'paper'],
    [/^(컵|C|cup)$/, 'cup'],
    [/^(밥숟가락|숟가락|숟갈|술|스푼)$/, 'spoon'],
    [/^(ml|mL|ML|㎖|밀리리터|cc)$/, 'ml'],
    [/^(L|l|ℓ|리터)$/, 'l'],
    [/^(g|그램|ｇ)$/, 'g'],
    [/^(kg|KG|킬로|킬로그램)$/, 'kg'],
  ];
  for (const [re, id] of map) if (re.test(s)) return id;
  return null;
}
