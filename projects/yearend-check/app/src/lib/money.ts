// 돈 입력·표시. 입력칸에는 숫자만 받고 세 자리마다 쉼표를 찍는다.
/** 입력칸에 넣을 수 있는 가장 큰 금액(99억 9,999만 9,999원) */
export const WON_MAX = 9_999_999_999;
export const WON_DIGITS = 10;

/** 사용자가 친 글에서 숫자만 남긴다(앞 0 제거, 최대 10자리) */
export function digitsOnly(text: string): string {
  return text.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, WON_DIGITS);
}

/** 입력칸 표시: '1234567' → '1,234,567' */
export function withCommas(digits: string): string {
  const d = digitsOnly(digits);
  return d ? Number(d).toLocaleString('ko-KR') : '';
}

/** 입력 글 → 원(정수). 비었거나 숫자가 아니면 null */
export function parseWon(text: string): number | null {
  const d = digitsOnly(text);
  if (!d) return null;
  const n = Number(d);
  return Number.isSafeInteger(n) && n <= WON_MAX ? n : null;
}

/** 1234567 → '1,234,567원' */
export function won(n: number): string {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

/** 읽기 쉬운 금액: 987500 → '98만 7,500원', 30000000 → '3,000만 원', 120000000 → '1억 2,000만 원' */
export function wonKo(n: number): string {
  const v = Math.round(Math.abs(n));
  const sign = n < 0 && v > 0 ? '-' : '';
  if (v < 10_000) return `${sign}${v.toLocaleString('ko-KR')}원`;
  const eok = Math.floor(v / 100_000_000);
  const man = Math.floor((v % 100_000_000) / 10_000);
  const rest = v % 10_000;
  const out: string[] = [];
  if (eok) out.push(`${eok.toLocaleString('ko-KR')}억`);
  if (man) out.push(`${man.toLocaleString('ko-KR')}만`);
  if (rest) out.push(`${rest.toLocaleString('ko-KR')}원`);
  else out[out.length - 1] += ' 원';
  return sign + out.join(' ');
}
