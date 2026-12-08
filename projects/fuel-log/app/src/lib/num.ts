// 숫자 읽기·보여 주기. 쉼표·공백·'원'·'km'·'L'를 빼고 읽고, '1만2천'·'5.5만' 같은 한글 단위도 읽는다.

const DIGITS = /^\d+(\.\d+)?$|^\.\d+$|^\d+\.$/;
const KOREAN_UNIT: Record<string, number> = { 억: 1e8, 만: 1e4, 천: 1e3, 백: 1e2 };

/** 전각 숫자·점·쉼표를 반각으로 */
const halfWidth = (s: string) => s.replace(/[０-９．，]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/**
 * 사람이 넣은 숫자 글을 읽는다. 못 읽으면 null.
 * '12,345' → 12345, '45.2' → 45.2, '6만5천' → 65000, '7만' → 70000, '12,345km' → 12345
 */
export function parseNum(raw: string): number | null {
  const s = halfWidth(String(raw ?? ''))
    .replace(/km|kwh|원|리터|l/gi, '')
    .replace(/[\s,]/g, '');
  if (!s) return null;
  if (DIGITS.test(s)) {
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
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
      total += small + v;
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

/** 소수 자릿수까지 반올림(뒤의 0은 없어진다) */
export function roundTo(n: number, digits: number): number {
  const p = 10 ** digits;
  return Math.round((n + Math.sign(n) * Number.EPSILON) * p) / p;
}

/** 돈: '213,400원' */
export const won = (n: number) => (Number.isFinite(n) ? `${commas(Math.round(n))}원` : '-');

/** 단가: 10원 이상은 원 단위, 그 아래는 소수 한 자리 '1,689원' '347.2원'은 소수 한 자리까지 */
export const unitWon = (n: number) => (Number.isFinite(n) ? `${commas(roundTo(n, 1))}원` : '-');

/** km당 비용: 10원 이상은 원 단위, 아래는 소수 한 자리 */
export const perKmWon = (n: number) => (!Number.isFinite(n) ? '-' : n >= 10 ? `${commas(Math.round(n))}원` : `${commas(roundTo(n, 1))}원`);

/** 연비: 소수 한 자리 '13.2' */
export const eff1 = (n: number) => (Number.isFinite(n) ? roundTo(n, 1).toFixed(1) : '-');

/** 주유량: 소수 둘째 자리까지 '45.21' */
export const qty2 = (n: number) => commas(roundTo(n, 2));

/** km */
export const km = (n: number) => `${commas(Math.round(n))}km`;

/** 입력칸을 벗어날 때 숫자 글을 '12,345'처럼 다듬는다(못 읽으면 그대로) */
export function tidy(raw: string, digits = 2): string {
  const n = parseNum(raw);
  if (n === null || n < 0) return raw;
  return commas(roundTo(n, digits));
}

/** 이름 끝 받침에 맞춘 조사. 한글이 아니면 '이(가)'처럼 둘 다 */
export function josa(word: string, withBatchim: string, without: string): string {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 ? withBatchim : without;
  if (/[0-9]/.test(ch)) return '013678'.includes(ch) ? withBatchim : without;
  return `${withBatchim}(${without})`;
}
