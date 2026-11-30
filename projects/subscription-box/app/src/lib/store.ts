// 기기 안에만 저장하는 값: 구독 목록, 확인한 날, 달마다 합계 기록, 공유 카드 이름 숨김. 서버 전송 없음
import { CATEGORIES, addDays, monthKey, monthlyTotal, prevMonthKey, type CategoryId, type Sub } from './subs';

export type MonthSnap = { count: number; total: number };
export type Data = { v: 1; onboarded: boolean; subs: Sub[]; visits: string[]; history: Record<string, MonthSnap>; hideNames: boolean };

export const emptyData = (): Data => ({ v: 1, onboarded: false, subs: [], visits: [], history: {}, hideNames: true });

/** 오늘 확인 도장(같은 날 여러 번 열어도 한 번). 최근 60일만 남긴다 */
export function visit(d: Data, today: string): Data {
  if (d.visits.includes(today)) return d;
  const keep = addDays(today, -60);
  return { ...d, visits: [...d.visits, today].filter((x) => x >= keep).sort() };
}

export function last7(days: string[], today: string): { day: string; done: boolean }[] {
  const set = new Set(days);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, done: set.has(day) };
  });
}

/** 오늘(또는 오늘 아직 안 열었으면 어제)부터 거꾸로 이어진 날 수 */
export function streak(days: string[], today: string): number {
  const set = new Set(days);
  let cur = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(cur)) {
    n++;
    cur = addDays(cur, -1);
  }
  return n;
}

/** 이번 달 합계를 기록한다(같은 달이면 덮어쓴다). 최근 24개월만 */
export function snapshot(d: Data, today: string): Data {
  const key = monthKey(today);
  const snap = { count: d.subs.length, total: monthlyTotal(d.subs) };
  const old = d.history[key];
  if (old && old.count === snap.count && old.total === snap.total) return d;
  const keys = Object.keys({ ...d.history, [key]: snap }).sort().slice(-24);
  const history: Record<string, MonthSnap> = {};
  for (const k of keys) history[k] = k === key ? snap : d.history[k];
  return { ...d, history };
}

/** 월말 돌아보기: 이번 달 개수·합계와 지난달 대비(지난달 기록이 없으면 null) */
export function monthReview(d: Data, today: string): { month: number; count: number; total: number; diff: number | null } {
  const key = monthKey(today);
  const prev = d.history[prevMonthKey(key)];
  const total = monthlyTotal(d.subs);
  return { month: Number(key.slice(5)), count: d.subs.length, total, diff: prev ? total - prev.total : null };
}

const CAT_OK = new Set<string>(CATEGORIES.map((c) => c.id));
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;
const int = (v: unknown, lo: number, hi: number, dflt: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : dflt);

function restoreSub(o: unknown, i: number): Sub | null {
  if (!o || typeof o !== 'object') return null;
  const s = o as Record<string, unknown>;
  const name = typeof s.name === 'string' ? s.name.trim().slice(0, 30) : '';
  const amount = int(s.amount, 0, 10_000_000, -1);
  if (!name || amount <= 0) return null;
  return {
    id: typeof s.id === 'string' && s.id ? s.id : `r${i}`,
    name,
    amount,
    cycle: s.cycle === 'year' ? 'year' : 'month',
    day: int(s.day, 1, 31, 1),
    month: int(s.month, 1, 12, 1),
    category: CAT_OK.has(s.category as string) ? (s.category as CategoryId) : 'etc',
    thinking: s.thinking === true,
    people: int(s.people, 1, 10, 1),
  };
}

/** 저장값을 안전하게 되살린다. 깨진 값은 버린다 */
export function restore(raw: string | null): Data {
  const base = emptyData();
  if (!raw) return base;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return base;
    const subs = Array.isArray(o.subs) ? o.subs.map(restoreSub).filter((s: Sub | null): s is Sub => !!s).slice(0, 100) : [];
    const seen = new Set<string>();
    for (const s of subs) {
      if (seen.has(s.id)) s.id = `${s.id}-${seen.size}`;
      seen.add(s.id);
    }
    const history: Record<string, MonthSnap> = {};
    if (o.history && typeof o.history === 'object')
      for (const [k, v] of Object.entries(o.history as Record<string, { count?: unknown; total?: unknown }>))
        if (MONTH_RE.test(k) && v && typeof v.count === 'number' && typeof v.total === 'number') history[k] = { count: v.count, total: v.total };
    return {
      v: 1,
      onboarded: o.onboarded === true,
      subs,
      visits: Array.isArray(o.visits) ? [...new Set<string>(o.visits.filter((x: unknown) => typeof x === 'string' && DAY_RE.test(x)))].sort() : [],
      history,
      hideNames: o.hideNames !== false,
    };
  } catch {
    return base;
  }
}

let seq = 0;
export const newId = () => `s${Date.now().toString(36)}${(seq++).toString(36)}`;
