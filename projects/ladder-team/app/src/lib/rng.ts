// 공정한 섞기: 시작값(seed)은 crypto.getRandomValues로 뽑고, 그 값에서 같은 순서의 난수를 만든다(mulberry32).
// 같은 결과 코드 + 같은 명단·설정이면 언제 어디서나 같은 결과가 나온다(친구가 확인할 수 있게).
// 결과 코드는 6글자(헷갈리는 0·O·1·I 없는 32글자) = 30비트.

export const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LEN = 6;
export const SEED_MAX = 2 ** (5 * CODE_LEN); // 2^30

/** 새 시작값: 기기의 암호용 난수(crypto.getRandomValues). 없으면 Math.random(아주 오래된 기기) */
export function makeSeed(): number {
  try {
    const a = new Uint32Array(1);
    globalThis.crypto.getRandomValues(a);
    return a[0] % SEED_MAX;
  } catch {
    return Math.floor(Math.random() * SEED_MAX);
  }
}

export function codeOf(seed: number): string {
  let s = Math.floor(seed) % SEED_MAX;
  if (s < 0) s += SEED_MAX;
  let out = '';
  for (let k = 0; k < CODE_LEN; k++) {
    out = CODE_ALPHABET[s % 32] + out;
    s = Math.floor(s / 32);
  }
  return out;
}

/** 결과 코드 읽기: 공백·하이픈은 무시, 소문자 허용, 헷갈리는 글자(0→O 아님)는 null */
export function seedOf(code: string): number | null {
  const c = code.toUpperCase().replace(/[\s-]/g, '');
  if (c.length !== CODE_LEN) return null;
  let s = 0;
  for (const ch of c) {
    const i = CODE_ALPHABET.indexOf(ch);
    if (i < 0) return null;
    s = s * 32 + i;
  }
  return s;
}

/** 보기 좋게: K7M2QX → K7M-2QX */
export const prettyCode = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`;

export type Rng = { u32: () => number; int: (n: number) => number; shuffle: <T>(xs: readonly T[]) => T[]; chance: (p: number) => boolean };

/** 같은 시작값 → 같은 수열. salt로 쓰임새마다 다른 수열을 만든다 */
export function rng(seed: number, salt = 0): Rng {
  let a = (Math.floor(seed) ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0;
  const u32 = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  /** 0..n-1 고르게(치우침 없도록 남는 구간은 다시 뽑기) */
  const int = (n: number) => {
    if (n <= 1) return 0;
    const lim = Math.floor(2 ** 32 / n) * n;
    let x = u32();
    while (x >= lim) x = u32();
    return x % n;
  };
  const shuffle = <T>(xs: readonly T[]): T[] => {
    const out = [...xs];
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const chance = (p: number) => u32() / 2 ** 32 < p;
  return { u32, int, shuffle, chance };
}
