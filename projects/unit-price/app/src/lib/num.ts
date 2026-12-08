// 숫자 읽기·보여 주기. 쉼표·공백·'원'을 빼고 읽고, '1만2천'·'1.5만' 같은 한글 단위도 읽는다.
// 계산은 정확한 값으로, 화면에는 원 단위로 반올림해서 보여 준다(10원 미만은 소수 한 자리까지).

const DIGITS = /^\d+(\.\d+)?$|^\.\d+$|^\d+\.$/;
const KOREAN_UNIT: Record<string, number> = { 억: 1e8, 만: 1e4, 천: 1e3, 백: 1e2 };

/** 전각 숫자·점을 반각으로 */
const halfWidth = (s: string) => s.replace(/[０-９．，]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/**
 * 사람이 넣은 숫자 글을 읽는다. 못 읽으면 null.
 * '12,900' → 12900, '1.5' → 1.5, '1만2천' → 12000, '1.5만' → 15000, '3,000원' → 3000
 */
export function parseNum(raw: string): number | null {
  const s = halfWidth(String(raw ?? '')).replace(/[\s,원]/g, '');
  if (!s) return null;
  if (DIGITS.test(s)) {
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  // 한글 단위: (숫자)(억|만|천|백) 묶음 + 끝에 숫자
  const re = /(\d+(?:\.\d+)?)(억|만|천|백)/y;
  let total = 0;
  let small = 0;
  let pos = 0;
  let seen = false;
  while (pos < s.length) {
    re.lastIndex = pos;
    const m = re.exec(s);
    if (!m) break;
    const v = Number(m[1]) * KOREAN_UNIT[m[2]];
    if (m[2] === '억' || m[2] === '만') {
      total += (small + v);
      small = 0;
    } else small += v;
    pos = re.lastIndex;
    seen = true;
  }
  if (!seen) return null;
  const rest = s.slice(pos);
  if (rest && !/^\d+$/.test(rest)) return null;
  const n = total + small + (rest ? Number(rest) : 0);
  return Number.isFinite(n) ? n : null;
}

/** 정수 부분에 쉼표 */
export function commas(n: number): string {
  const neg = n < 0;
  const [i, f] = Math.abs(n).toString().split('.');
  const body = i.replace(/\B(?=(\d{3})+$)/g, ',');
  return (neg ? '-' : '') + body + (f ? `.${f}` : '');
}

/** 소수 자릿수까지 반올림하고 뒤의 0은 지운다 */
export function roundTo(n: number, digits: number): number {
  const p = 10 ** digits;
  return Math.round((n + Number.EPSILON) * p) / p;
}

/**
 * 단가(원)를 보여 줄 글. 10원 이상은 원 단위 반올림, 1~10원은 소수 한 자리, 1원 미만은 두 자리.
 * 예: 312.4 → '312원', 7.34 → '7.3원', 0.456 → '0.46원'
 */
export function won(n: number): string {
  if (!Number.isFinite(n)) return '-';
  const a = Math.abs(n);
  if (a >= 10) return `${commas(Math.round(n))}원`;
  if (a >= 1) return `${commas(roundTo(n, 1))}원`;
  const r = roundTo(n, 2);
  return r === 0 && n !== 0 ? '0.01원 미만' : `${commas(r)}원`;
}

/** 가격(원) 그대로: 반올림해 쉼표 */
export const priceText = (n: number) => `${commas(Math.round(n))}원`;

/** 양(소수 둘째 자리까지) */
export const amountText = (n: number) => commas(roundTo(n, 2));

/** 입력칸을 벗어날 때 가격 글을 '12,900'처럼 다듬는다(못 읽으면 그대로) */
export function tidyPrice(raw: string): string {
  const n = parseNum(raw);
  if (n === null || n < 0) return raw;
  return commas(roundTo(n, 2));
}

/** 퍼센트 글: 1% 미만은 '1% 미만', 그 밖은 반올림 */
export function pctText(p: number): string {
  if (!Number.isFinite(p) || p <= 0) return '0%';
  if (p < 1) return '1% 미만';
  return `${Math.round(p)}%`;
}

/** 이름 끝 받침에 맞춘 조사(이/가, 은/는). 한글이 아니면 '이(가)'처럼 둘 다 */
export function josa(word: string, withBatchim: string, without: string): string {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 ? withBatchim : without;
  if (/[0-9]/.test(ch)) return '013678'.includes(ch) ? withBatchim : without;
  // 단위로 끝나면 읽는 소리로: 그램·킬로그램(받침 있음), 밀리리터·리터·미터(받침 없음)
  if (/\d\s*(k?g)$/i.test(word.trim())) return withBatchim;
  if (/\d\s*(ml|l|m)$/i.test(word.trim())) return without;
  return `${withBatchim}(${without})`;
}
