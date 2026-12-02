// 기기 안 저장 값: 안내를 봤는지, 테스트별 최근 결과·만난 결과(도감), 방문한 날(연속 방문 도장), 친구가 보낸 결과.
// 기념 기록일 뿐 그 밖의 대가는 없다. 서버로 보내지 않는다.
import { resultById, testById } from './tests';
import { addDays, daysBetween } from './schedule';

export type Record1 = { r: string; day: string; seen: string[] };
export type Friend = { t: string; r: string };
export type Data = {
  v: 1;
  onboarded: boolean;
  results: Record<string, Record1>;
  visits: string[];
  friend: Friend | null;
};

export const STORE_KEY = 'simsim-psytest.v1';
const MAX_VISITS = 60;
const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

export function emptyData(): Data {
  return { v: 1, onboarded: false, results: {}, visits: [], friend: null };
}

/** 저장된 글을 읽어 온다. 깨진 값·모르는 테스트·모르는 결과는 버린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return d;
  }
  if (!o || typeof o !== 'object') return d;
  const x = o as Record<string, unknown>;
  d.onboarded = x.onboarded === true;
  if (x.results && typeof x.results === 'object') {
    for (const [tid, rec] of Object.entries(x.results as Record<string, unknown>)) {
      const t = testById(tid);
      if (!t || !rec || typeof rec !== 'object') continue;
      const r = rec as Record<string, unknown>;
      if (typeof r.r !== 'string' || !resultById(t, r.r) || !isDay(r.day)) continue;
      const seen = Array.isArray(r.seen) ? [...new Set(r.seen.filter((s): s is string => typeof s === 'string' && !!resultById(t, s)))] : [];
      if (!seen.includes(r.r)) seen.push(r.r);
      d.results[tid] = { r: r.r, day: r.day, seen };
    }
  }
  if (Array.isArray(x.visits)) d.visits = [...new Set(x.visits.filter(isDay))].sort().slice(-MAX_VISITS);
  if (x.friend && typeof x.friend === 'object') {
    const f = x.friend as Record<string, unknown>;
    const t = typeof f.t === 'string' ? testById(f.t) : undefined;
    if (t && typeof f.r === 'string' && resultById(t, f.r)) d.friend = { t: f.t as string, r: f.r };
  }
  return d;
}

export function serialize(d: Data): string {
  return JSON.stringify(d);
}

/** 테스트 결과 기록(도감에 추가) */
export function recordResult(d: Data, testId: string, resultId: string, day: string): Data {
  const prev = d.results[testId];
  const seen = prev ? (prev.seen.includes(resultId) ? prev.seen : [...prev.seen, resultId]) : [resultId];
  return { ...d, results: { ...d.results, [testId]: { r: resultId, day, seen } } };
}

/** 오늘 방문 도장 */
export function recordVisit(d: Data, day: string): Data {
  if (d.visits.includes(day)) return d;
  return { ...d, visits: [...d.visits, day].sort().slice(-MAX_VISITS) };
}

/** 오늘까지 이어진 연속 방문 일수(오늘 안 왔으면 어제까지) */
export function streak(visits: readonly string[], today: string): number {
  const set = new Set(visits);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** 최근 7일(오래된 날 → 오늘) 도장 여부 */
export function lastWeek(visits: readonly string[], today: string): { day: string; on: boolean }[] {
  const set = new Set(visits);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, on: set.has(day) };
  });
}

/** 만난 결과 수(도감) */
export function seenCount(d: Data): number {
  return Object.values(d.results).reduce((n, r) => n + r.seen.length, 0);
}

export function daysAgoText(day: string, today: string): string {
  const n = daysBetween(day, today);
  return n <= 0 ? '오늘' : n === 1 ? '어제' : `${n}일 전`;
}
