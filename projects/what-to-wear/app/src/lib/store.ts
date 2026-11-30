// 기기 안에만 저장하는 값: 동네, 체질, 확인한 날, '오늘 옷 어땠어요' 기록
import type { Body, Feel } from './outfit';
import { placeById } from './places.ts';

export type Data = { v: 1; onboarded: boolean; place: string | null; body: Body; visits: string[]; feel: Record<string, Feel> };

export const emptyData = (): Data => ({ v: 1, onboarded: false, place: null, body: 'normal', visits: [], feel: {} });

export function dayOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d + n));
}

export function prettyDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${m}월 ${d}일 ${'일월화수목금토'[new Date(y, m - 1, d).getDay()]}요일`;
}

/** 오늘 확인 도장(같은 날 여러 번 열어도 한 번). 최근 60일만 남긴다 */
export function visit(d: Data, today: string): Data {
  if (d.visits.includes(today)) return d;
  const keep = addDays(today, -60);
  return { ...d, visits: [...d.visits, today].filter((x) => x >= keep).sort() };
}

export function recordFeel(d: Data, day: string, f: Feel): Data {
  return { ...d, feel: { ...d.feel, [day]: f } };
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

export function bestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function last7(days: string[], today: string): { day: string; done: boolean }[] {
  const set = new Set(days);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, done: set.has(day) };
  });
}

/** 7일 연속 확인 배지(보상 없음, 기념용) */
export const hasWeekBadge = (days: string[]) => bestStreak(days) >= 7;

const BODY_OK = new Set(['cold', 'normal', 'hot']);
const FEEL_OK = new Set(['cold', 'ok', 'hot']);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 저장값을 안전하게 되살린다. 깨진 값은 버린다 */
export function restore(raw: string | null): Data {
  const base = emptyData();
  if (!raw) return base;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return base;
    const feel: Record<string, Feel> = {};
    if (o.feel && typeof o.feel === 'object') for (const [k, v] of Object.entries(o.feel)) if (DAY_RE.test(k) && FEEL_OK.has(v as string)) feel[k] = v as Feel;
    return {
      v: 1,
      onboarded: o.onboarded === true,
      place: placeById(o.place) ? o.place : null,
      body: BODY_OK.has(o.body) ? o.body : 'normal',
      visits: Array.isArray(o.visits) ? [...new Set<string>(o.visits.filter((x: unknown) => typeof x === 'string' && DAY_RE.test(x)))].sort() : [],
      feel,
    };
  } catch {
    return base;
  }
}
