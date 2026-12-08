// 비교 계산: 상품마다 '실제로 내는 돈 ÷ 실제로 받는 양'을 정확한 값으로 구하고, 같은 단위 종류끼리 줄 세운다.
// 화면 글자는 반올림하지만, 누가 더 싼지·같은지는 반올림 전 값으로 정한다.
import { josa, parseNum, pctText, priceText, won } from './num';
import { UNIT_INFO, baseOf, qtyText, type Base, type Family, type Unit } from './units';

export const MIN_ITEMS = 2;
export const MAX_ITEMS = 6;
export const NAME_MAX = 8;
export const MAX_PRICE = 100_000_000; // 1억 원
export const MAX_AMOUNT = 1_000_000;
export const MAX_PACKS = 999;
export const MAX_NM = 99;
/** 기본 이름: 가·나·다·라·마·바 */
export const LABELS = ['가', '나', '다', '라', '마', '바'] as const;

export type PromoKind = 'none' | '1+1' | '2+1' | 'nm' | 'pct' | 'won';
export const PROMO_KINDS: PromoKind[] = ['none', '1+1', '2+1', 'nm', 'pct', 'won'];
export const PROMO_NAME: Record<PromoKind, string> = { none: '없음', '1+1': '1+1', '2+1': '2+1', nm: '직접 n+m', pct: '% 할인', won: '원 할인' };

/** 입력칸 그대로(글). 화면을 다시 열어도 쓰던 글이 그대로 남게 글로 둔다 */
export type ItemInput = {
  id: string;
  name: string;
  price: string;
  amount: string;
  unit: Unit;
  /** 한 묶음에 든 개수(3개 묶음 = 3) */
  packs: number;
  promo: PromoKind;
  /** n+m의 n, m */
  n: string;
  m: string;
  /** % 할인 또는 원 할인 값 */
  off: string;
};

export const blankItem = (id: string, unit: Unit = 'g'): ItemInput => ({ id, name: '', price: '', amount: '', unit, packs: 1, promo: 'none', n: '', m: '', off: '' });

export const labelOf = (it: Pick<ItemInput, 'name'>, index: number) => it.name.trim() || LABELS[index] || `${index + 1}`;

export type FieldError = Partial<Record<'price' | 'amount' | 'n' | 'm' | 'off', string>>;

export type Evaluated =
  | { ok: true; cost: number; qty: number; family: Family; /** 받는 개수(행사·묶음 포함) */ count: number; errors: FieldError }
  | { ok: false; /** 아무것도 안 넣음 */ empty: boolean; errors: FieldError; missing: ('price' | 'amount')[] };

/** 행사: 몇 번 사서(buy) 몇 번어치 받는지(get) + 한 번 값에서 빼는 것 */
function promoOf(it: ItemInput, price: number, errors: FieldError): { buy: number; get: number; cost: number } | null {
  switch (it.promo) {
    case 'none':
      return { buy: 1, get: 1, cost: price };
    case '1+1':
      return { buy: 1, get: 2, cost: price };
    case '2+1':
      return { buy: 2, get: 3, cost: price * 2 };
    case 'nm': {
      const n = parseNum(it.n);
      const m = parseNum(it.m);
      const okInt = (x: number | null) => x !== null && Number.isInteger(x) && x >= 1 && x <= MAX_NM;
      if (!okInt(n)) errors.n = it.n.trim() ? `1~${MAX_NM} 사이 정수로 넣어 주세요` : '몇 개 사는지 넣어 주세요';
      if (!okInt(m)) errors.m = it.m.trim() ? `1~${MAX_NM} 사이 정수로 넣어 주세요` : '몇 개 더 주는지 넣어 주세요';
      if (!okInt(n) || !okInt(m)) return null;
      return { buy: n!, get: n! + m!, cost: price * n! };
    }
    case 'pct': {
      const p = parseNum(it.off);
      if (p === null || p <= 0 || p >= 100) {
        errors.off = it.off.trim() ? '0보다 크고 100보다 작게 넣어 주세요' : '몇 % 할인인지 넣어 주세요';
        return null;
      }
      return { buy: 1, get: 1, cost: price * (1 - p / 100) };
    }
    case 'won': {
      const w = parseNum(it.off);
      if (w === null || w <= 0) {
        errors.off = it.off.trim() ? '0보다 큰 값으로 넣어 주세요' : '몇 원 할인인지 넣어 주세요';
        return null;
      }
      if (w >= price) {
        errors.off = '할인이 가격보다 크거나 같아요';
        return null;
      }
      return { buy: 1, get: 1, cost: price - w };
    }
  }
}

/** 한 상품 계산. 빈 칸·0·너무 큰 값·못 읽는 글은 errors에 이유를 담고 비교에서 뺀다 */
export function evaluate(it: ItemInput): Evaluated {
  const errors: FieldError = {};
  const missing: ('price' | 'amount')[] = [];
  const priceRaw = it.price.trim();
  const amountRaw = it.amount.trim();
  const price = parseNum(priceRaw);
  const amount = parseNum(amountRaw);
  if (!priceRaw) missing.push('price');
  else if (price === null) errors.price = '숫자로 넣어 주세요';
  else if (price <= 0) errors.price = '0보다 큰 값으로 넣어 주세요';
  else if (price > MAX_PRICE) errors.price = '너무 커요(1억 원까지)';
  if (!amountRaw) missing.push('amount');
  else if (amount === null) errors.amount = '숫자로 넣어 주세요';
  else if (amount <= 0) errors.amount = '0보다 큰 값으로 넣어 주세요';
  else if (amount > MAX_AMOUNT) errors.amount = '너무 커요(100만까지)';
  const packs = Number.isInteger(it.packs) && it.packs >= 1 && it.packs <= MAX_PACKS ? it.packs : 1;
  const priceOk = price !== null && !errors.price && !missing.includes('price');
  // 가격을 아직 못 읽어도 행사 칸 오류는 알려 준다('원 할인 ≥ 가격'은 가격이 있을 때만 본다)
  const promo = promoOf(it, priceOk ? price! : Number.POSITIVE_INFINITY, errors);
  const ok = priceOk && amount !== null && !errors.amount && !missing.includes('amount') && promo !== null;
  if (!ok) {
    const empty = !priceRaw && !amountRaw && !it.name.trim() && it.promo === 'none' && it.packs === 1;
    return { ok: false, empty, errors, missing };
  }
  const info = UNIT_INFO[it.unit];
  const count = promo.get * packs;
  return { ok: true, cost: promo.cost, qty: amount! * info.factor * count, family: info.family, count, errors };
}

export type Row = {
  index: number;
  id: string;
  label: string;
  cost: number;
  qty: number;
  /** 기준당 값(정확한 값) */
  per: number;
  /** 1부터, 같은 값이면 같은 번호 */
  place: number;
  cheapest: boolean;
  /** 가장 싼 것보다 기준당 얼마 더(정확한 값) */
  more: number;
  /** 가장 싼 것보다 몇 % 더 비싼지 */
  morePct: number;
  detail: string;
};

export type Result =
  | { kind: 'need'; valid: number }
  | { kind: 'mixed'; groups: { family: Family; labels: string[] }[] }
  | { kind: 'ok'; family: Family; base: Base; rows: Row[]; allSame: boolean; sentence: Sentence };

/** 결과 문장: 화면에서는 이름을 굵게 하려고 조각으로 둔다 */
export type Sentence = { win: string; lose: string; diff: string; pct: string; base: string; same: boolean; tiny: boolean; text: string };

/** 정확한 값이 '같다'고 볼 만큼 가까운지(부동소수 오차만 무시) */
export const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

function detailOf(it: ItemInput, ev: Extract<Evaluated, { ok: true }>): string {
  const parts: string[] = [];
  if (it.packs > 1) parts.push(`${it.packs}개 묶음`);
  if (it.promo !== 'none') {
    const name = it.promo === 'nm' ? `${it.n.trim()}+${it.m.trim()}` : it.promo === 'pct' ? `${it.off.trim()}% 할인` : it.promo === 'won' ? `${it.off.trim()}원 할인` : it.promo;
    parts.push(name);
  }
  parts.push(`${qtyText(ev.qty, ev.family)}에 ${priceText(ev.cost)}`);
  return parts.join(' · ');
}

const joinLabels = (ls: string[]) => ls.join('·');

export function makeSentence(winLabels: string[], loseLabels: string[], winPer: number, losePer: number, base: Base): Sentence {
  const win = joinLabels(winLabels);
  const lose = joinLabels(loseLabels);
  if (!loseLabels.length || same(winPer, losePer)) {
    const text = `모두 ${base.label}당 ${won(winPer)}으로 같아요`;
    return { win, lose, diff: '', pct: '', base: base.label, same: true, tiny: false, text };
  }
  const d = losePer - winPer;
  const pct = (d / losePer) * 100;
  const tiny = d < 0.005;
  const diff = tiny ? '1원도 안 되게' : won(d);
  const p = pctText(pct);
  const text = tiny
    ? `${win}${josa(win, '이', '가')} ${lose}보다 아주 조금(${base.label}당 0.01원 미만) 싸요. 거의 같아요`
    : `${win}${josa(win, '이', '가')} ${lose}보다 ${base.label}당 ${diff}(${p}) 싸요`;
  return { win, lose, diff, pct: p, base: base.label, same: false, tiny, text };
}

/**
 * 여러 상품 비교. 빈 상품은 빼고, 2개 이상 채워져야 비교한다.
 * bases: 종류마다 사용자가 고른 기준 id
 */
export function compare(items: ItemInput[], bases: Partial<Record<Family, string>> = {}): Result {
  const evs = items.map((it) => evaluate(it));
  const valid = items.map((it, i) => ({ it, i, ev: evs[i] })).filter((x): x is { it: ItemInput; i: number; ev: Extract<Evaluated, { ok: true }> } => x.ev.ok);
  if (valid.length < MIN_ITEMS) return { kind: 'need', valid: valid.length };
  const fams = [...new Set(valid.map((x) => x.ev.family))];
  if (fams.length > 1) {
    return { kind: 'mixed', groups: fams.map((family) => ({ family, labels: valid.filter((x) => x.ev.family === family).map((x) => labelOf(x.it, x.i)) })) };
  }
  const family = fams[0];
  const base = baseOf(family, bases[family]);
  const rows0 = valid.map(({ it, i, ev }) => ({ index: i, id: it.id, label: labelOf(it, i), cost: ev.cost, qty: ev.qty, per: (ev.cost / ev.qty) * base.size, detail: detailOf(it, ev) }));
  // 정확한 값으로 정렬(같으면 입력 순서)
  rows0.sort((a, b) => (same(a.per, b.per) ? a.index - b.index : a.per - b.per));
  const min = rows0[0].per;
  let place = 0;
  let prev = NaN;
  const rows: Row[] = rows0.map((r, k) => {
    if (k === 0 || !same(r.per, prev)) place = k + 1;
    prev = r.per;
    const cheapest = same(r.per, min);
    const more = cheapest ? 0 : r.per - min;
    return { ...r, place, cheapest, more, morePct: cheapest ? 0 : (more / min) * 100 };
  });
  const winners = rows.filter((r) => r.cheapest);
  const rest = rows.filter((r) => !r.cheapest);
  const nextPer = rest.length ? rest[0].per : min;
  const nextGroup = rest.filter((r) => same(r.per, nextPer));
  const sentence = makeSentence(
    winners.map((r) => r.label),
    nextGroup.map((r) => r.label),
    min,
    nextPer,
    base,
  );
  return { kind: 'ok', family, base, rows, allSame: rest.length === 0, sentence };
}

/** 비교 안내(결과가 없을 때) 한 줄 */
export function needText(r: Result): string {
  if (r.kind === 'need') return r.valid === 0 ? '가격과 양을 넣으면 바로 비교해 드려요' : '하나만 더 채우면 비교해요';
  if (r.kind === 'mixed') return '단위 종류가 달라 비교할 수 없어요';
  return r.sentence.text;
}

/** 단위 종류가 다를 때 설명 */
export function mixedText(groups: { family: Family; labels: string[] }[], famName: (f: Family) => string): string {
  const each = groups.map((g) => `${joinLabels(g.labels)}${josa(joinLabels(g.labels), '은', '는')} ${famName(g.family)}`).join(', ');
  return `${each} 단위예요. 단위 종류가 달라 비교할 수 없어요. 같은 종류끼리 넣어 주세요(g↔kg, ml↔L는 바꿔서 비교해요).`;
}
