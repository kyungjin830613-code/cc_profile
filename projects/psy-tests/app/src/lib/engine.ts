// 답 → 결과 계산, 궁합, 공유 링크. 모두 기기 안에서 계산한다(서버·집계 없음).
import { TESTS, resultById, testById, type Axis, type PsyTest, type Result } from './tests';

const AXES: Axis[] = ['a', 'b', 'c'];

/** 'a2 c-1' → { a: 2, b: 0, c: -1 } */
export function parseEffect(fx: string): Record<Axis, number> {
  const out: Record<Axis, number> = { a: 0, b: 0, c: 0 };
  for (const m of fx.matchAll(/([abc])(-?\d+)/g)) out[m[1] as Axis] += Number(m[2]);
  return out;
}

/** 답(보기 번호 배열)이 이 테스트에 맞는 모양인지 */
export function validAnswers(t: PsyTest, answers: readonly number[]): boolean {
  return answers.length === t.questions.length && answers.every((a, i) => Number.isInteger(a) && a >= 0 && a < t.questions[i].o.length);
}

/**
 * 세 축 합계의 부호로 결과 코드를 만든다.
 * 합계가 0이면 그 축을 마지막으로 움직인 답의 방향을 따른다(같은 답 = 늘 같은 결과).
 */
const FX = new WeakMap<PsyTest, Record<Axis, number>[][]>();
function effectsOf(t: PsyTest): Record<Axis, number>[][] {
  let e = FX.get(t);
  if (!e) {
    e = t.questions.map((q) => q.o.map((o) => parseEffect(o[1])));
    FX.set(t, e);
  }
  return e;
}

export function codeOf(t: PsyTest, answers: readonly number[]): string {
  const sum: Record<Axis, number> = { a: 0, b: 0, c: 0 };
  const last: Record<Axis, number> = { a: 1, b: 1, c: 1 };
  const all = effectsOf(t);
  answers.forEach((a, i) => {
    const fx = all[i][a];
    for (const k of AXES) {
      sum[k] += fx[k];
      if (fx[k] !== 0) last[k] = Math.sign(fx[k]);
    }
  });
  return AXES.map((k) => ((sum[k] === 0 ? last[k] : sum[k]) > 0 ? '1' : '0')).join('');
}

export function resultOf(t: PsyTest, answers: readonly number[]): Result | null {
  if (!validAnswers(t, answers)) return null;
  const code = codeOf(t, answers);
  return t.results.find((r) => r.code === code) ?? null;
}

const flipAt = (code: string, i: number) => code.slice(0, i) + (code[i] === '1' ? '0' : '1') + code.slice(i + 1);

/** 찰떡궁합: 테스트가 정한 축 하나만 반대인 유형 */
export function bestOf(t: PsyTest, r: Result): Result {
  const code = flipAt(r.code, AXES.indexOf(t.flip));
  return t.results.find((x) => x.code === code)!;
}

/** 티격태격 궁합: 세 축이 모두 반대인 유형 */
export function worstOf(t: PsyTest, r: Result): Result {
  const code = [...r.code].map((c) => (c === '1' ? '0' : '1')).join('');
  return t.results.find((x) => x.code === code)!;
}

export type Tier = 'same' | 'best' | 'worst' | 'good';

export function tierOf(t: PsyTest, a: Result, b: Result): Tier {
  if (a.id === b.id) return 'same';
  if (bestOf(t, a).id === b.id) return 'best';
  if (worstOf(t, a).id === b.id) return 'worst';
  return 'good';
}

export const TIER_TITLE: Record<Tier, string> = {
  same: '거울 궁합',
  best: '찰떡궁합',
  worst: '티격태격 궁합',
  good: '편안한 궁합',
};

const LINES: Record<Tier, ((a: string, b: string) => string)[]> = {
  same: [
    () => '완전 똑같은 우리! 말 안 해도 통하는 거울 같은 사이예요.',
    () => '같은 결과라니, 취향도 고민도 비슷할 확률이 높아요.',
  ],
  best: [
    (a, b) => `${josa(a, '와과')} ${b}, 서로의 빈칸을 채워 주는 찰떡 조합이에요.`,
    (a, b) => `${josa(a, '와과')} ${b}, 같이 있으면 둘 다 더 빛나는 사이예요.`,
  ],
  worst: [
    () => '정반대라서 티격태격! 그래도 서로에게 배울 게 제일 많은 사이예요.',
    () => '속도도 방향도 다르지만, 그래서 같이 하면 세상이 넓어지는 사이예요.',
  ],
  good: [
    () => '편안하게 잘 맞는 사이. 같이 있으면 은근히 재밌어요.',
    () => '닮은 듯 다른 둘, 적당한 거리에서 오래가는 사이예요.',
    () => '서로 다른 점이 오히려 대화거리가 되는 사이예요.',
  ],
};

/** 두 결과의 궁합 한 줄(순서를 바꿔도 같은 줄이 나온다) */
export function pairLine(t: PsyTest, a: Result, b: Result): string {
  const tier = tierOf(t, a, b);
  const ia = t.results.indexOf(a);
  const ib = t.results.indexOf(b);
  const list = LINES[tier];
  const [x, y] = ia <= ib ? [a, b] : [b, a];
  return list[(ia + ib) % list.length](x.name, y.name);
}

/** 받침에 맞춰 조사를 붙인다. pair는 (받침 없을 때, 있을 때) 순서: '와과' '는은' '가이' '를을' */
export function josa(word: string, pair: '와과' | '는은' | '가이' | '를을'): string {
  const ch = word.charCodeAt(word.length - 1);
  const hasBatchim = ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 !== 0;
  return word + (hasBatchim ? pair[1] : pair[0]);
}

// ── 공유 링크 ──

export type Shared = { t: PsyTest; r: Result };

export function linkQuery(testId: string, resultId: string): string {
  return `?t=${encodeURIComponent(testId)}&r=${encodeURIComponent(resultId)}`;
}

/** '?t=animal&r=otter' → 테스트·결과. 모르는 값·짝이 안 맞는 값은 null */
export function parseShared(search: string): Shared | null {
  try {
    const p = new URLSearchParams(search);
    const tid = p.get('t');
    const rid = p.get('r');
    if (!tid || !rid || tid.length > 20 || rid.length > 20) return null;
    const t = testById(tid);
    if (!t) return null;
    const r = resultById(t, rid);
    return r ? { t, r } : null;
  } catch {
    return null;
  }
}

export function allResults(): { t: PsyTest; r: Result }[] {
  return TESTS.flatMap((t) => t.results.map((r) => ({ t, r })));
}
