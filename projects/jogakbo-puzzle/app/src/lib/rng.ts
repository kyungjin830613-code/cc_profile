// 씨앗(seed)이 같으면 언제나 같은 수열을 내는 난수. 상태는 32비트 정수 하나라 저장·복원이 쉽다.
// mulberry32: 공개된 짧은 난수 함수(Tommy Ettinger). 게임 공정성 검증용이 아니라 '같은 순서 재현'용.

/** 다음 상태와 [0,1) 값을 함께 돌려준다(순수 함수). */
export function nextRandom(state: number): { state: number; value: number } {
  const s = (state + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { state: s, value };
}

/** 상태를 안에 품고 쓰는 편한 난수기. state로 현재 상태를 꺼내 저장할 수 있다. */
export class Rng {
  state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    const r = nextRandom(this.state);
    this.state = r.state;
    return r.value;
  }
  /** 0 이상 n 미만 정수 */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }
  /** 가중치 배열에서 하나를 고른 번호 */
  weighted(weights: readonly number[]): number {
    const total = weights.reduce((a, b) => a + b, 0);
    let x = this.next() * total;
    for (let i = 0; i < weights.length; i++) {
      x -= weights[i];
      if (x < 0) return i;
    }
    return weights.length - 1;
  }
}

/** 글자를 32비트 씨앗으로(FNV-1a). 같은 글자 = 같은 씨앗. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 오늘의 보자기 씨앗: 날짜(KST 'YYYY-MM-DD')만으로 정해져 모두에게 같다. */
export function dailySeed(dateKey: string): number {
  return hashString(`jogakbo-daily:${dateKey}`);
}

/** 자유 모드 씨앗: 시각 + 기기 난수. */
export function freeSeed(now = Date.now()): number {
  let extra = 0;
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    extra = a[0];
  } catch {
    extra = Math.floor(Math.random() * 4294967296);
  }
  return (hashString(String(now)) ^ extra) >>> 0;
}
