// 기기 안 저장 형식(키 'nbbang.v1' 그대로). 0.1.0 기록도 읽는다.
// 계좌·전화 정보 같은 칸은 없다. 이름·항목·금액만 이 기기에 둔다.
import { MAX_AMOUNT, MAX_ITEMS, MAX_PEOPLE, MAX_ROUND, type Absorb, type Item } from './settle';

export const STORE_KEY = 'nbbang.v1';
export const UNITS = [1, 10, 100, 1000] as const;
export const HISTORY_MAX = 5;

export interface Meeting {
  title: string;
  names: string[];
  items: Item[];
  /** 보낼 돈 끝자리 */
  unit: number;
  absorb: Absorb;
}
export interface Past extends Meeting {
  id: string;
  /** 저장한 날(YYYY-MM-DD, 한국 시간) */
  day: string;
}
export interface SimpleInput {
  total: number;
  people: number;
  unit: number;
  /** up: 올림(총무가 조금 더 걷음), down: 내림(총무가 조금 더 냄) */
  round: 'up' | 'down';
}
export type Mode = 'simple' | 'detail';
export interface Saved extends Meeting {
  /** 첫 사용 안내를 닫았는지 */
  guide: boolean;
  history: Past[];
  mode: Mode;
  simple: SimpleInput;
}

export const freshMeeting = (): Meeting => ({ title: '', names: ['나', '친구1', '친구2'], items: [], unit: 1, absorb: 'receiver' });
export const freshSimple = (): SimpleInput => ({ total: 0, people: 4, unit: 100, round: 'up' });
export const emptySaved = (): Saved => ({ ...freshMeeting(), guide: false, history: [], mode: 'simple', simple: freshSimple() });

function cleanSimple(v: unknown): SimpleInput {
  const d = freshSimple();
  if (!v || typeof v !== 'object') return d;
  const o = v as Record<string, unknown>;
  const total = typeof o.total === 'number' && o.total >= 0 && o.total <= MAX_AMOUNT ? Math.round(o.total) : 0;
  const people = Number.isInteger(o.people) && (o.people as number) >= 2 && (o.people as number) <= 50 ? (o.people as number) : d.people;
  const unit = [1, 100, 1000].includes(o.unit as number) ? (o.unit as number) : d.unit;
  return { total, people, unit, round: o.round === 'down' ? 'down' : 'up' };
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

function cleanItems(raw: unknown, n: number): Item[] {
  if (!Array.isArray(raw)) return [];
  const out: Item[] = [];
  const ids = new Set<string>();
  for (const i of raw) {
    if (!i || typeof i !== 'object') continue;
    const it = i as Record<string, unknown>;
    const amount = typeof it.amount === 'number' ? Math.round(it.amount) : NaN;
    if (typeof it.id !== 'string' || ids.has(it.id) || typeof it.name !== 'string') continue;
    if (!(amount > 0 && amount <= MAX_AMOUNT)) continue;
    if (!Number.isInteger(it.payer) || (it.payer as number) < 0 || (it.payer as number) >= n) continue;
    if (!Array.isArray(it.sharers)) continue;
    const sharers = [...new Set(it.sharers.filter((s): s is number => Number.isInteger(s) && s >= 0 && s < n))].sort((a, b) => a - b);
    // 원래 몇 명을 골랐는데 모두 범위 밖이면 버린다(전원으로 바뀌지 않게)
    if (it.sharers.length > 0 && sharers.length === 0) continue;
    const round = Number.isInteger(it.round) && (it.round as number) >= 1 && (it.round as number) <= MAX_ROUND ? (it.round as number) : 1;
    ids.add(it.id);
    out.push({ id: it.id, name: it.name.slice(0, 20), amount, payer: it.payer as number, sharers: sharers.length === n ? [] : sharers, round });
    if (out.length >= MAX_ITEMS) break;
  }
  return out;
}

function cleanMeeting(v: Record<string, unknown>): Meeting | null {
  if (!Array.isArray(v.names)) return null;
  const names = v.names.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 10)).slice(0, MAX_PEOPLE);
  if (names.length < 2) return null;
  return {
    title: str(v.title, 20),
    names,
    items: cleanItems(v.items, names.length),
    unit: (UNITS as readonly number[]).includes(v.unit as number) ? (v.unit as number) : 1,
    absorb: v.absorb === 'sender' ? 'sender' : 'receiver',
  };
}

export function restore(raw: string | null): Saved {
  let v: unknown;
  try {
    v = raw ? JSON.parse(raw) : null;
  } catch {
    return emptySaved();
  }
  if (!v || typeof v !== 'object') return emptySaved();
  const o = v as Record<string, unknown>;
  const m = cleanMeeting(o);
  const history: Past[] = [];
  if (Array.isArray(o.history)) {
    for (const h of o.history) {
      if (!h || typeof h !== 'object') continue;
      const hm = cleanMeeting(h as Record<string, unknown>);
      const id = (h as Record<string, unknown>).id;
      const day = (h as Record<string, unknown>).day;
      if (!hm || !hm.items.length || typeof id !== 'string' || history.some((x) => x.id === id)) continue;
      history.push({ ...hm, id, day: typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : '' });
      if (history.length >= HISTORY_MAX) break;
    }
  }
  // 0.1.0 기록(guide 칸 없음)이 있으면 이미 써 본 사람이라 안내를 띄우지 않는다
  const guide = typeof o.guide === 'boolean' ? o.guide : !!m;
  const mode: Mode = o.mode === 'detail' || (o.mode === undefined && m && m.items.length > 0) ? 'detail' : 'simple';
  return { ...(m ?? freshMeeting()), guide, history, mode, simple: cleanSimple(o.simple) };
}

/** 지금 모임을 기록에 넣고(항목이 있을 때만), 새 모임을 시작한다. 이름은 그대로 둔다 */
export function startNew(d: Saved, day: string, id: string): Saved {
  const history = d.items.length ? [{ id, day, title: d.title, names: d.names, items: d.items, unit: d.unit, absorb: d.absorb }, ...d.history].slice(0, HISTORY_MAX) : d.history;
  return { ...d, title: '', items: [], history };
}

/** 지난 모임 불러오기: 지금 모임은 (항목이 있으면) 기록으로 보내고 바꾼다 */
export function loadPast(d: Saved, pastId: string, day: string, id: string): Saved {
  const p = d.history.find((h) => h.id === pastId);
  if (!p) return d;
  const rest = d.history.filter((h) => h.id !== pastId);
  const cur = d.items.length ? [{ id, day, title: d.title, names: d.names, items: d.items, unit: d.unit, absorb: d.absorb }] : [];
  return { ...d, title: p.title, names: p.names, items: p.items, unit: p.unit, absorb: p.absorb, history: [...cur, ...rest].slice(0, HISTORY_MAX) };
}

/** 사람 빼기: 그 사람이 낸 항목은 빼고, 나눠 낼 사람 번호를 당긴다. 남은 사람이 없어진 항목도 뺀다 */
export function removePerson(m: Meeting, i: number): Meeting {
  if (m.names.length <= 2 || i < 0 || i >= m.names.length) return m;
  const items = m.items
    .filter((it) => it.payer !== i && !(it.sharers.length > 0 && it.sharers.every((s) => s === i)))
    .map((it) => ({
      ...it,
      payer: it.payer > i ? it.payer - 1 : it.payer,
      sharers: it.sharers.filter((s) => s !== i).map((s) => (s > i ? s - 1 : s)),
    }));
  return { ...m, names: m.names.filter((_, j) => j !== i), items };
}

/** 사람 추가: '전원' 항목에는 새 사람도 들어간다(빠져야 하면 항목을 고친다) */
export function addPerson(m: Meeting): Meeting {
  if (m.names.length >= MAX_PEOPLE) return m;
  let k = m.names.length;
  const taken = new Set(m.names);
  while (taken.has(`친구${k}`)) k++;
  return { ...m, names: [...m.names, `친구${k}`] };
}

/** 한국 날짜 YYYY-MM-DD */
export function todayKst(now = Date.now()): string {
  return new Date(now + 9 * 3600_000).toISOString().slice(0, 10);
}
