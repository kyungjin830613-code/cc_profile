// 씨앗(seed)을 넣으면 늘 같은 순서로 나오는 난수(mulberry32). 테스트·오늘의 밤에 쓴다.
// 상태를 숫자 하나로 들고 다녀서, 게임 상태 안에 그대로 넣을 수 있다.

export function nextRand(state: { seed: number }): number {
  let t = (state.seed = (state.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 문자열(예: 날짜)을 씨앗 숫자로 */
export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}
