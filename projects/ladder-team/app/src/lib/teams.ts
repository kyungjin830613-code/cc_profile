// 팀 나누기: 팀 수(n팀) 또는 한 팀 인원(n명씩). '같은 팀 금지'·'꼭 같은 팀' 짝을 지킨다.
// 조건이 없으면 고르게 섞은 뒤 차례로 나눠 주는 것과 같다(팀 크기는 많아야 1명 차이).
import { rng } from './rng';

export const TEAM_MIN = 2;
export const TEAM_MAX = 8;
export const NAMES_MIN_TEAM = 2;
export const PAIR_MAX = 10;

export type PairKind = 'apart' | 'together';
export type Pair = { a: string; b: string; kind: PairKind };
export type TeamSet = { by: 'count' | 'size'; count: number; size: number; pairs: Pair[] };

export const TEAM_LOOK = [
  { emoji: '🐯', name: '호랑이', color: 'orange' },
  { emoji: '🐳', name: '고래', color: 'blue' },
  { emoji: '🐸', name: '개구리', color: 'green' },
  { emoji: '🐰', name: '토끼', color: 'pink' },
  { emoji: '🐻', name: '곰', color: 'brown' },
  { emoji: '🐧', name: '펭귄', color: 'navy' },
  { emoji: '🦊', name: '여우', color: 'red' },
  { emoji: '🐥', name: '병아리', color: 'yellow' },
] as const;

export const teamName = (i: number) => `${i + 1}팀 ${TEAM_LOOK[i % TEAM_LOOK.length].name}`;

export type TeamsOk = { kind: 'ok'; teams: string[][] };
export type TeamsErr = { kind: 'err'; msg: string };

/** 몇 팀으로 나눌지 */
export function teamCount(n: number, set: TeamSet): number {
  if (set.by === 'count') return Math.max(1, Math.floor(set.count));
  return Math.ceil(n / Math.max(1, Math.floor(set.size)));
}

/** 명단에 있는 사람끼리의 짝만, 같은 짝은 한 번만 */
export function livePairs(names: string[], pairs: Pair[]): Pair[] {
  const seen = new Set<string>();
  const out: Pair[] = [];
  for (const p of pairs) {
    if (p.a === p.b || !names.includes(p.a) || !names.includes(p.b)) continue;
    const k = [p.a, p.b].sort().join('\u0000') + p.kind;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
  }
  return out;
}

export function checkTeams(names: string[], set: TeamSet): TeamsErr | null {
  const n = names.length;
  if (n < NAMES_MIN_TEAM * 2) return { kind: 'err', msg: `팀을 나누려면 ${NAMES_MIN_TEAM * 2}명 이상 필요해요` };
  const T = teamCount(n, set);
  if (set.by === 'size' && set.size < 1) return { kind: 'err', msg: '한 팀 인원을 1명 이상으로 정해 주세요' };
  if (T < TEAM_MIN) return { kind: 'err', msg: set.by === 'size' ? `${n}명을 ${set.size}명씩 나누면 한 팀뿐이에요. 인원을 줄여 주세요` : '2팀 이상으로 정해 주세요' };
  if (T > TEAM_MAX) return { kind: 'err', msg: `팀은 ${TEAM_MAX}개까지예요. 한 팀 인원을 늘려 주세요` };
  if (T > n) return { kind: 'err', msg: `${n}명으로는 ${T}팀을 만들 수 없어요` };
  return null;
}

/** 꼭 같은 팀 묶음(서로 이어진 사람끼리) */
function groupsOf(names: string[], pairs: Pair[]): string[][] {
  const parent = new Map(names.map((x) => [x, x]));
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    return r;
  };
  for (const p of pairs) if (p.kind === 'together') parent.set(find(p.a), find(p.b));
  const by = new Map<string, string[]>();
  for (const x of names) {
    const r = find(x);
    by.set(r, [...(by.get(r) ?? []), x]);
  }
  return [...by.values()];
}

export function makeTeams(names: string[], set: TeamSet, seed: number): TeamsOk | TeamsErr {
  const bad = checkTeams(names, set);
  if (bad) return bad;
  const n = names.length;
  const T = teamCount(n, set);
  const cap = Math.ceil(n / T);
  const pairs = livePairs(names, set.pairs);
  const groups = groupsOf(names, pairs);
  const apart = pairs.filter((p) => p.kind === 'apart');
  for (const p of apart) {
    if (groups.some((g) => g.includes(p.a) && g.includes(p.b))) return { kind: 'err', msg: `${p.a}·${p.b}는 '꼭 같은 팀'과 '같은 팀 금지'가 함께 걸려 있어요` };
  }
  const big = groups.find((g) => g.length > cap);
  if (big) return { kind: 'err', msg: `꼭 같은 팀 묶음(${big.join('·')}, ${big.length}명)이 한 팀 인원(${cap}명)보다 많아요` };
  const enemies = new Map<string, Set<string>>();
  for (const p of apart) {
    enemies.set(p.a, (enemies.get(p.a) ?? new Set()).add(p.b));
    enemies.set(p.b, (enemies.get(p.b) ?? new Set()).add(p.a));
  }
  // 팀 크기 목표: 앞 팀부터 1명씩 더(예: 10명 3팀 → 4·3·3)
  const target = Array.from({ length: T }, (_, i) => Math.floor(n / T) + (i < n % T ? 1 : 0));
  const r = rng(seed, 3);
  for (let attempt = 0; attempt < 400; attempt++) {
    // 섞은 뒤 큰 묶음부터(같은 크기는 섞인 순서대로)
    const units = r
      .shuffle(groups.map((g) => r.shuffle(g)))
      .map((g, i) => ({ g, i }))
      .sort((x, y) => y.g.length - x.g.length || x.i - y.i)
      .map((x) => x.g);
    const teams: string[][] = Array.from({ length: T }, () => []);
    let ok = true;
    for (const g of units) {
      const fits = (t: number) => teams[t].length + g.length <= target[t] && !teams[t].some((m) => g.some((x) => enemies.get(x)?.has(m)));
      // 가장 비어 있는 팀부터(목표까지 남은 자리가 많은 팀), 같으면 앞 팀
      let best = -1;
      for (let t = 0; t < T; t++) {
        if (!fits(t)) continue;
        if (best < 0 || target[t] - teams[t].length > target[best] - teams[best].length) best = t;
      }
      if (best < 0) {
        ok = false;
        break;
      }
      teams[best].push(...g);
    }
    if (ok) return { kind: 'ok', teams };
  }
  return { kind: 'err', msg: '조건을 모두 지키며 나눌 수 없어요. 같은 팀 금지 짝을 줄이거나 팀 수를 바꿔 주세요' };
}

/** 순서 정하기: 고르게 섞은 순서 */
export const makeOrder = (names: string[], seed: number) => rng(seed, 4).shuffle(names);
