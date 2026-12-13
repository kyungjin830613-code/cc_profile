// 인분 조절: 재료 줄("간장 2큰술", "물 500ml", "소금 약간")을 읽어 N인분 → M인분으로 바꾼다.
import { formatAmount, halfWidth, numText, parseAmount, unitFromText } from './convert';
import { UNIT } from './ingredients';

// 양 한 덩어리: "1과 1/2", "1 1/2", "1/2", "1½", "½", "1.5", "2"
const AMT = String.raw`(?:\d+\s*(?:과|와)?\s*\d+\/\d+|\d+\/\d+|\d*[½⅓⅔¼¾⅛]|\d+(?:[.,]\d+)?)`;
const LINE_RE = new RegExp(String.raw`^(.*?)\s*(${AMT})(?:\s*[~∼\-]\s*(${AMT}))?\s*(.*)$`);

export type Line = {
  raw: string;
  name: string;
  amount: number | null;
  /** "1~2큰술"의 2 */
  amount2: number | null;
  unit: string;
};

export function parseLine(raw: string): Line {
  const s = halfWidth(raw).replace(/\s+/g, ' ').trim().replace(/^[-•·*]\s*/, '');
  const m = s.match(LINE_RE);
  if (!m) return { raw: s, name: s, amount: null, amount2: null, unit: '' };
  const amount = parseAmount(m[2].replace(/(\d)\s*(과|와)\s*(?=\d)/, '$1과 '));
  if (amount === null) return { raw: s, name: s, amount: null, amount2: null, unit: '' };
  const amount2 = m[3] ? parseAmount(m[3].replace(/(\d)\s*(과|와)\s*(?=\d)/, '$1과 ')) : null;
  return { raw: s, name: m[1].trim().replace(/[:：]$/, '').trim(), amount, amount2, unit: m[4].trim() };
}

export function parseLines(text: string): Line[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, MAX_LINES)
    .map(parseLine);
}

export const MAX_LINES = 40;
export const MAX_SERVINGS = 50;

/** 셀 수 있는 단위(개·알 등)는 1/2 단위로, 계량 단위는 분수, g·ml은 정수 */
const COUNT_UNITS = /^(개|알|쪽|장|마리|모|대|줄기|뿌리|봉|봉지|캔|통|조각|송이|톨|포기|단|줌|꼬집)/;

export function scaledAmountText(n: number, unit: string): { text: string; approx: boolean } {
  const head = unit.split(/\s/)[0] ?? '';
  const id = unitFromText(head.replace(/[(（].*$/, ''));
  if (id) return formatAmount(n, UNIT[id]);
  if (COUNT_UNITS.test(head)) {
    const half = Math.round(n * 2) / 2;
    if (half === 0) return { text: numText(n, 1), approx: true };
    const text = Number.isInteger(half) ? String(half) : `${Math.floor(half) ? `${Math.floor(half)}과 ` : ''}1/2`;
    return { text, approx: Math.abs(half - n) / n > 0.02 };
  }
  // 단위가 없거나 모르는 단위: 분수 모양
  return formatAmount(n, { fraction: n < 20 });
}

export type ScaledLine = Line & { text: string; approx: boolean; changed: boolean };

export function scaleLine(line: Line, factor: number): ScaledLine {
  if (line.amount === null || !(factor > 0)) return { ...line, text: line.raw, approx: false, changed: false };
  const a = scaledAmountText(line.amount * factor, line.unit);
  let amountText = a.text;
  let approx = a.approx;
  if (line.amount2 !== null) {
    const b = scaledAmountText(line.amount2 * factor, line.unit);
    amountText = `${a.text}~${b.text}`;
    approx = approx || b.approx;
  }
  const unitPart = line.unit ? (/^[가-힣a-zA-Z㎖ℓ]/.test(line.unit) ? line.unit : ` ${line.unit}`) : '';
  const text = `${line.name ? `${line.name} ` : ''}${approx ? '약 ' : ''}${amountText}${unitPart}`.trim();
  return { ...line, text, approx, changed: factor !== 1 };
}

export function scaleText(text: string, from: number, to: number): ScaledLine[] {
  const f = from > 0 ? to / from : 1;
  return parseLines(text).map((l) => scaleLine(l, f));
}

export function factorText(from: number, to: number): string {
  if (!(from > 0) || !(to > 0)) return '';
  const f = to / from;
  return `${numText(f, 2)}배`;
}

/** 공유·복사용 글 */
export function scaledShare(title: string, from: number, to: number, lines: ScaledLine[], appTitle: string): string {
  const out = [`${title ? `${title} ` : ''}${from}인분 → ${to}인분 (${factorText(from, to)})`, ''];
  for (const l of lines) out.push(`· ${l.text}`);
  out.push('', '양은 대략이에요. 간은 맛보며 맞춰 주세요.', `— ${appTitle}`);
  return out.join('\n');
}

export const EXAMPLE_RECIPE = {
  title: '김치찌개',
  servings: 2,
  text: ['김치 2컵', '돼지고기 150g', '두부 1/2모', '물 2와 1/2컵', '고춧가루 1큰술', '다진 마늘 1/2큰술', '간장 1작은술', '대파 1/2대', '소금 약간'].join('\n'),
};
