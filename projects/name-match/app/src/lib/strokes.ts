// 한글 획수: 이름 궁합 놀이에서 널리 쓰는 자모 획수 기준.
// 음절 획수 = 초성 + 중성 + 종성 획수의 합. (겹자음·겹모음은 들어 있는 자모의 합)

/** 기본 자음 14개 */
export const CONSONANT: Record<string, number> = {
  ㄱ: 1, ㄴ: 1, ㄷ: 2, ㄹ: 3, ㅁ: 3, ㅂ: 4, ㅅ: 2, ㅇ: 1, ㅈ: 2, ㅊ: 3, ㅋ: 2, ㅌ: 3, ㅍ: 4, ㅎ: 3,
};
/** 기본 모음 10개 */
export const VOWEL: Record<string, number> = {
  ㅏ: 2, ㅑ: 3, ㅓ: 2, ㅕ: 3, ㅗ: 2, ㅛ: 3, ㅜ: 2, ㅠ: 3, ㅡ: 1, ㅣ: 1,
};

// 유니코드 한글 음절 순서(초성 19 · 중성 21 · 종성 28)
export const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
export const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
export const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

/** 겹자음·겹모음을 기본 자모로 나눈 것 */
const PARTS: Record<string, string> = {
  ㄲ: 'ㄱㄱ', ㄸ: 'ㄷㄷ', ㅃ: 'ㅂㅂ', ㅆ: 'ㅅㅅ', ㅉ: 'ㅈㅈ',
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
  ㅐ: 'ㅏㅣ', ㅒ: 'ㅑㅣ', ㅔ: 'ㅓㅣ', ㅖ: 'ㅕㅣ', ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅏㅣ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅓㅣ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ',
};

/** 자모 하나의 획수(없는 자모면 0) */
export function jamoStrokes(j: string): number {
  if (!j) return 0;
  if (j in CONSONANT) return CONSONANT[j];
  if (j in VOWEL) return VOWEL[j];
  const p = PARTS[j];
  return p ? Array.from(p).reduce((s, c) => s + jamoStrokes(c), 0) : 0;
}

export const isSyllable = (ch: string) => {
  const c = ch.codePointAt(0) ?? 0;
  return ch.length === 1 && c >= 0xac00 && c <= 0xd7a3;
};

/** 완성형 음절 → [초성, 중성, 종성] */
export function decompose(ch: string): [string, string, string] | null {
  if (!isSyllable(ch)) return null;
  const n = ch.codePointAt(0)! - 0xac00;
  return [CHO[Math.floor(n / 588)], JUNG[Math.floor((n % 588) / 28)], JONG[n % 28]];
}

/** 음절 하나의 획수 */
export function syllableStrokes(ch: string): number {
  const d = decompose(ch);
  return d ? d.reduce((s, j) => s + jamoStrokes(j), 0) : 0;
}

/** 이름 글자마다 획수 */
export const nameStrokes = (name: string) => Array.from(name).map(syllableStrokes);
