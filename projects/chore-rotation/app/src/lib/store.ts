// 기기 안에만 저장하는 값(서버 없음): 식구, 집안일, 주마다 당번표.
// 저장 형식에는 버전(v)이 있다. 모르는 버전·깨진 값은 덮어쓰기 전에 따로 보관(backup)해 잃지 않게 한다.
// v0(버전 표시가 없던 첫 시험판 형식: 동물·색·무게·주기 객체 없이 이름과 'daily'/'weekly' 글만)은 v1로 옮긴다.
import { addDays, isDay, weekStartOf, weekdayOf } from './dates';
import { ANIMALS, COLORS, CHORE_MAX, MAX_CHORES, MAX_MEMBERS, MIN_MEMBERS, NAME_MAX, cleanName, type Animal, type Chore, type Color, type Freq, type Member, type Weight } from './model';
import { buildPlan, rebalance, reconcile, type Assign, type Plan } from './rotation';
import { occKey } from './schedule';

export const STORE_KEY = 'jibanil-dangbeon.v1';
export const BACKUP_KEY = 'jibanil-dangbeon.backup';
export const VERSION = 1;
/** 지난 표는 4주까지만 둔다 */
export const KEEP_WEEKS = 4;

export type Data = { v: 1; members: Member[]; chores: Chore[]; plans: Plan[] };

export const emptyData = (): Data => ({ v: 1, members: [], chores: [], plans: [] });
export const isStarted = (d: Data) => d.members.length >= MIN_MEMBERS;

type O = Record<string, unknown>;
const obj = (x: unknown): O | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : null);
const ID = /^[a-z][a-z0-9]{0,19}$/i;
const intIn = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const dayList = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((d) => intIn(d, 0, 6)) as number[])].sort((a, b) => a - b) : []);
/** 아무 날짜나 그 주 월요일로(격주 기준) */
const FALLBACK_ANCHOR = '2026-01-05';

function cleanFreq(x: unknown): Freq {
  const f = obj(x);
  if (!f) return { kind: 'daily' };
  switch (f.kind) {
    case 'weekly':
      return intIn(f.times, 1, 6) ? { kind: 'weekly', times: f.times as number } : f.times === 7 ? { kind: 'daily' } : { kind: 'weekly', times: 1 };
    case 'days': {
      const days = dayList(f.days);
      return days.length === 0 || days.length === 7 ? { kind: 'daily' } : { kind: 'days', days };
    }
    case 'biweekly':
      return { kind: 'biweekly', day: intIn(f.day, 0, 6) ? (f.day as number) : 6, anchor: isDay(f.anchor) ? weekStartOf(f.anchor) : FALLBACK_ANCHOR };
    case 'monthly':
      return { kind: 'monthly', date: intIn(f.date, 1, 31) ? (f.date as number) : 1 };
    default:
      return { kind: 'daily' };
  }
}

function cleanMembers(x: unknown): Member[] {
  if (!Array.isArray(x)) return [];
  const seen = new Set<string>();
  const out: Member[] = [];
  x.forEach((raw, i) => {
    const m = obj(raw);
    if (!m || typeof m.id !== 'string' || !ID.test(m.id) || seen.has(m.id) || out.length >= MAX_MEMBERS) return;
    seen.add(m.id);
    const name = typeof m.name === 'string' ? cleanName(m.name, NAME_MAX) : '';
    out.push({
      id: m.id,
      name: name || `식구${out.length + 1}`,
      animal: ANIMALS.includes(m.animal as Animal) ? (m.animal as Animal) : ANIMALS[i % ANIMALS.length],
      color: COLORS.includes(m.color as Color) ? (m.color as Color) : COLORS[i % COLORS.length],
      off: dayList(m.off),
    });
  });
  return out;
}

function cleanChores(x: unknown): Chore[] {
  if (!Array.isArray(x)) return [];
  const seen = new Set<string>();
  const out: Chore[] = [];
  for (const raw of x) {
    const c = obj(raw);
    if (!c || typeof c.id !== 'string' || !ID.test(c.id) || seen.has(c.id) || out.length >= MAX_CHORES) continue;
    const name = typeof c.name === 'string' ? cleanName(c.name, CHORE_MAX) : '';
    if (!name) continue;
    seen.add(c.id);
    out.push({ id: c.id, name, weight: ([1, 2, 3].includes(c.weight as number) ? c.weight : 2) as Weight, freq: cleanFreq(c.freq) });
  }
  return out;
}

function cleanPlans(x: unknown, members: Member[], chores: Chore[]): Plan[] {
  if (!Array.isArray(x)) return [];
  const mIds = new Set(members.map((m) => m.id));
  const cIds = new Set(chores.map((c) => c.id));
  const byWeek = new Map<string, Plan>();
  for (const raw of x) {
    const p = obj(raw);
    if (!p || !isDay(p.weekStart) || weekdayOf(p.weekStart) !== 0 || byWeek.has(p.weekStart) || !Array.isArray(p.items)) continue;
    const ws = p.weekStart;
    const end = addDays(ws, 6);
    const keys = new Set<string>();
    const items: Assign[] = [];
    for (const r of p.items) {
      const a = obj(r);
      if (!a || typeof a.choreId !== 'string' || typeof a.memberId !== 'string' || !isDay(a.date)) continue;
      if (!cIds.has(a.choreId) || !mIds.has(a.memberId) || a.date < ws || a.date > end) continue;
      const key = occKey(a.choreId, a.date);
      if (keys.has(key)) continue;
      keys.add(key);
      items.push({ key, choreId: a.choreId, date: a.date, memberId: a.memberId, done: a.done === true, manual: a.manual === true, forced: a.forced === true });
    }
    byWeek.set(ws, { weekStart: ws, seed: typeof p.seed === 'number' && Number.isFinite(p.seed) ? p.seed >>> 0 : 0, items });
  }
  return [...byWeek.values()].sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1));
}

/** v0(첫 시험판): { members: [{id,name}], chores: [{id,name,freq:'daily'|'weekly',heavy?:boolean}] } */
function migrateV0(o: O): Data {
  const members = cleanMembers((Array.isArray(o.members) ? o.members : []).map((m) => ({ ...(obj(m) ?? {}) })));
  const chores = cleanChores(
    (Array.isArray(o.chores) ? o.chores : []).map((raw) => {
      const c = obj(raw) ?? {};
      return { id: c.id, name: c.name, weight: c.heavy === true ? 3 : 2, freq: c.freq === 'weekly' ? { kind: 'weekly', times: 1 } : { kind: 'daily' } };
    }),
  );
  return { v: 1, members, chores, plans: [] };
}

export type Restored = { data: Data; keep: string | null; migrated: boolean };

export function restore(raw: string | null): Restored {
  if (!raw) return { data: emptyData(), keep: null, migrated: false };
  let o: O | null;
  try {
    o = obj(JSON.parse(raw));
  } catch {
    return { data: emptyData(), keep: raw, migrated: false };
  }
  if (!o) return { data: emptyData(), keep: raw, migrated: false };
  if (o.v === undefined && Array.isArray(o.members)) return { data: migrateV0(o), keep: raw, migrated: true };
  if (o.v !== VERSION) return { data: emptyData(), keep: raw, migrated: false };
  const members = cleanMembers(o.members);
  const chores = cleanChores(o.chores);
  return { data: { v: 1, members, chores, plans: cleanPlans(o.plans, members, chores) }, keep: null, migrated: false };
}

export const serialize = (d: Data) => JSON.stringify(d);

export const planOf = (d: Data, weekStart: string) => d.plans.find((p) => p.weekStart === weekStart);

/** 그 주 표가 없으면 만든다(지난주 표를 보고 같은 일이 같은 사람에게 몰리지 않게). 오래된 표는 정리 */
export function ensureWeek(d: Data, weekStart: string, today: string): Data {
  if (!isStarted(d)) return d;
  const cur = weekStartOf(today);
  const oldest = addDays(cur, -7 * KEEP_WEEKS);
  let plans = d.plans.filter((p) => p.weekStart >= oldest && p.weekStart <= addDays(cur, 7));
  if (!plans.some((p) => p.weekStart === weekStart)) {
    plans = [...plans, buildPlan(d.members, d.chores, weekStart, undefined, planOf(d, addDays(weekStart, -7)))].sort((a, b) => (a.weekStart < b.weekStart ? -1 : 1));
  }
  if (plans.length === d.plans.length && plans.every((p, i) => p === d.plans[i])) return d;
  return { ...d, plans };
}

/** 나누는 데 영향을 주는 값(식구·쉬는 요일·집안일 무게·주기). 이름·얼굴·색만 바꾸면 같다 */
export const shapeKey = (members: Member[], chores: Chore[]) => JSON.stringify([members.map((m) => [m.id, m.off]), chores.map((c) => [c.id, c.weight, c.freq])]);

/**
 * 식구·집안일을 고친 뒤: 이번 주와 그 뒤 표를 맞춘다(지난 주 표는 기록이라 그대로).
 * 나누는 데 영향을 주는 값이 바뀌면 오늘부터 남은 칸(한 칸·손으로 바꾼 칸 빼고)을 고르게 다시 나눈다.
 */
export function applyEdit(d: Data, members: Member[], chores: Chore[], today: string): Data {
  const cur = weekStartOf(today);
  const fit = shapeKey(d.members, d.chores) === shapeKey(members, chores) ? reconcile : rebalance;
  const plans = d.plans.map((p) => (p.weekStart >= cur ? fit(p, members, chores, today, planOf(d, addDays(p.weekStart, -7))) : p));
  return { ...d, members, chores, plans };
}

/** 한 주 표 바꾸기 */
export function withPlan(d: Data, plan: Plan): Data {
  return { ...d, plans: d.plans.map((p) => (p.weekStart === plan.weekStart ? plan : p)) };
}
