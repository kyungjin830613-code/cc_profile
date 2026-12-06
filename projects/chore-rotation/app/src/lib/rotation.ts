// 공평한 당번 나누기(순수 함수).
// 규칙: 무게가 큰 집안일부터, 그 날 할 수 있는 사람 가운데
//  ① 이번 주 무게 합이 가장 적은 사람 → ② 그날 맡은 일이 적은 사람 → ③ 이번 주에 같은 일을 덜 한 사람
//  → ④ 지난주에 같은 일을 덜 한 사람 → ⑤ 씨앗(seed)으로 섞은 순번(집안일마다 한 칸씩 밀림) 순으로 고른다.
// ①이 먼저라서 모두 매일 가능하면 무게 합 차이는 가장 무거운 집안일 무게(3)를 넘지 않는다.
// 같은 씨앗이면 언제나 같은 결과(다시 나누기는 씨앗만 바꾼다).
import { weekdayOf } from './dates';
import type { Chore, Member } from './model';
import { weekOccurrences, type Occurrence } from './schedule';

export type Assign = {
  key: string;
  choreId: string;
  date: string;
  memberId: string;
  done: boolean;
  /** 손으로 바꾼 칸 */
  manual: boolean;
  /** 그날 할 수 있는 사람이 없어서 억지로 맡긴 칸 */
  forced: boolean;
};

export type Plan = { weekStart: string; seed: number; items: Assign[] };

/** 글 → 32비트 정수(FNV-1a) */
export function hashStr(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 씨앗으로 만드는 0~1 난수(mulberry32) */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const weekSeed = (weekStart: string) => hashStr(`week:${weekStart}`);

/** 씨앗으로 섞은 순번 */
export function rotationOrder(ids: string[], seed: number): string[] {
  const out = [...ids];
  const r = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const canDo = (m: Member, date: string) => !m.off.includes(weekdayOf(date));

type Ctx = { members: Member[]; chores: Chore[]; seed: number; lastWeek?: Assign[] };

/**
 * occs를 나눠 맡긴다. kept는 이미 정해진 칸(무게 합·같은 날 일 수 계산에 들어간다).
 */
export function assignOccurrences(occs: Occurrence[], kept: Assign[], ctx: Ctx): Assign[] {
  const { members, chores, seed } = ctx;
  if (!members.length) return [];
  const weight = new Map(chores.map((c) => [c.id, c.weight as number]));
  const choreIdx = new Map(chores.map((c, i) => [c.id, i]));
  const load = new Map(members.map((m) => [m.id, 0]));
  const dayCount = new Map<string, number>();
  const sameChore = new Map<string, number>();
  const lastCount = new Map<string, number>();
  const bump = (map: Map<string, number>, k: string, by = 1) => map.set(k, (map.get(k) ?? 0) + by);
  const take = (a: Assign) => {
    if (!load.has(a.memberId)) return;
    bump(load, a.memberId, weight.get(a.choreId) ?? 0);
    bump(dayCount, `${a.memberId}|${a.date}`);
    bump(sameChore, `${a.memberId}|${a.choreId}`);
  };
  kept.forEach(take);
  for (const a of ctx.lastWeek ?? []) bump(lastCount, `${a.memberId}|${a.choreId}`);

  const order = rotationOrder(
    members.map((m) => m.id),
    seed,
  );
  const n = order.length;
  const rank = (memberId: string, choreId: string) => (order.indexOf(memberId) + (choreIdx.get(choreId) ?? 0)) % n;

  const candidates = (o: Occurrence) => members.filter((m) => canDo(m, o.date));
  const sorted = [...occs].sort(
    (a, b) =>
      (weight.get(b.choreId) ?? 0) - (weight.get(a.choreId) ?? 0) ||
      candidates(a).length - candidates(b).length ||
      (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) ||
      (choreIdx.get(a.choreId) ?? 0) - (choreIdx.get(b.choreId) ?? 0),
  );

  const out: Assign[] = [];
  for (const o of sorted) {
    let cands = candidates(o);
    const forced = cands.length === 0;
    if (forced) cands = members;
    const score = (m: Member) => [load.get(m.id) ?? 0, dayCount.get(`${m.id}|${o.date}`) ?? 0, sameChore.get(`${m.id}|${o.choreId}`) ?? 0, lastCount.get(`${m.id}|${o.choreId}`) ?? 0, rank(m.id, o.choreId)];
    let best = cands[0];
    let bestS = score(best);
    for (const m of cands.slice(1)) {
      const s = score(m);
      for (let i = 0; i < s.length; i++) {
        if (s[i] !== bestS[i]) {
          if (s[i] < bestS[i]) {
            best = m;
            bestS = s;
          }
          break;
        }
      }
    }
    const a: Assign = { key: o.key, choreId: o.choreId, date: o.date, memberId: best.id, done: false, manual: false, forced };
    take(a);
    out.push(a);
  }
  return out;
}

/** 표에 보이는 순서: 날짜 → 집안일 순서 */
export function sortItems(items: Assign[], chores: Chore[]): Assign[] {
  const idx = new Map(chores.map((c, i) => [c.id, i]));
  return [...items].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (idx.get(a.choreId) ?? 0) - (idx.get(b.choreId) ?? 0)));
}

/** 새 주 당번표 */
export function buildPlan(members: Member[], chores: Chore[], weekStart: string, seed = weekSeed(weekStart), lastWeek?: Plan): Plan {
  const items = assignOccurrences(weekOccurrences(chores, weekStart), [], { members, chores, seed, lastWeek: lastWeek?.items });
  return { weekStart, seed, items: sortItems(items, chores) };
}

/**
 * 식구·집안일을 고친 뒤 표 맞추기.
 * - 이미 한 칸(done)은 집안일이 남아 있으면 그대로 둔다.
 * - 아직 안 한 칸: 날짜가 지났으면 그대로, 오늘 이후인데 맡은 사람이 없어졌거나 그 요일에 쉬게 됐으면 다시 맡긴다.
 * - 새로 생긴 칸은 나눠 맡기고, 없어진 칸은 지운다.
 */
export function reconcile(plan: Plan, members: Member[], chores: Chore[], today: string, lastWeek?: Plan): Plan {
  const byId = new Map(members.map((m) => [m.id, m]));
  const choreIds = new Set(chores.map((c) => c.id));
  const occs = weekOccurrences(chores, plan.weekStart);
  const occKeys = new Set(occs.map((o) => o.key));
  const kept: Assign[] = [];
  for (const a of plan.items) {
    if (!choreIds.has(a.choreId)) continue;
    const m = byId.get(a.memberId);
    if (a.done) {
      if (m) kept.push(a);
      continue;
    }
    if (!occKeys.has(a.key) || !m) continue;
    if (a.date >= today && !canDo(m, a.date) && members.some((x) => canDo(x, a.date))) continue;
    kept.push(a);
  }
  const have = new Set(kept.map((a) => a.key));
  const fresh = assignOccurrences(
    occs.filter((o) => !have.has(o.key)),
    kept,
    { members, chores, seed: plan.seed, lastWeek: lastWeek?.items },
  );
  return { ...plan, items: sortItems([...kept, ...fresh], chores) };
}

/** 다시 나누기: 이미 한 칸과 지난 날은 두고, 남은 칸만 새 씨앗으로 */
export function regenerate(plan: Plan, members: Member[], chores: Chore[], today: string, lastWeek?: Plan): Plan {
  const seed = (plan.seed + 0x9e3779b9) >>> 0;
  return reconcile({ ...plan, seed, items: plan.items.filter((a) => a.done || a.date < today) }, members, chores, today, lastWeek);
}

/**
 * 고르게 다시 맞추기(같은 씨앗): 이미 한 칸·지난 날·손으로 바꾼 칸은 두고, 오늘부터 남은 칸만 다시 나눈다.
 * 식구를 더하거나 쉬는 요일·무게·주기를 바꿨을 때 쓴다(새 식구도 남은 날 몫을 받는다).
 */
export function rebalance(plan: Plan, members: Member[], chores: Chore[], today: string, lastWeek?: Plan): Plan {
  return reconcile({ ...plan, items: plan.items.filter((a) => a.done || a.date < today || a.manual) }, members, chores, today, lastWeek);
}

/** 한 칸을 다른 사람에게 */
export function reassign(plan: Plan, key: string, memberId: string): Plan {
  return { ...plan, items: plan.items.map((a) => (a.key === key ? { ...a, memberId, manual: true, forced: false } : a)) };
}

/** 했어요 ↔ 아직 */
export function toggleDone(plan: Plan, key: string): Plan {
  return { ...plan, items: plan.items.map((a) => (a.key === key ? { ...a, done: !a.done } : a)) };
}

/** 사람별 이번 주 무게 합 */
export function loads(plan: Plan, members: Member[], chores: Chore[]): Record<string, number> {
  const w = new Map(chores.map((c) => [c.id, c.weight as number]));
  const out: Record<string, number> = Object.fromEntries(members.map((m) => [m.id, 0]));
  for (const a of plan.items) if (a.memberId in out) out[a.memberId] += w.get(a.choreId) ?? 0;
  return out;
}

export type FairLevel = 'even' | 'slight' | 'uneven';
export type Fairness = { level: FairLevel; gap: number; max: number; min: number; avg: number; heavy: string[]; light: string[] };

/**
 * 고르게 나눴는지.
 * even: 차이 2 이하 / slight: 3 이하이거나 평균의 30% 이하 / uneven: 그보다 큼
 */
export function fairness(totals: Record<string, number>): Fairness {
  const ids = Object.keys(totals);
  if (!ids.length) return { level: 'even', gap: 0, max: 0, min: 0, avg: 0, heavy: [], light: [] };
  const vals = ids.map((id) => totals[id]);
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
  const gap = max - min;
  const level: FairLevel = gap <= 2 ? 'even' : gap <= Math.max(3, Math.round(avg * 0.3)) ? 'slight' : 'uneven';
  return { level, gap, max, min, avg, heavy: gap ? ids.filter((id) => totals[id] === max) : [], light: gap ? ids.filter((id) => totals[id] === min) : [] };
}

/** 오늘 할 일(사람별) */
export function itemsOn(plan: Plan, date: string): Assign[] {
  return plan.items.filter((a) => a.date === date);
}
