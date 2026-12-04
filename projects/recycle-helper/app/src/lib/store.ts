// 기기 안에만 저장하는 값: 배출 설정, 내놓았어요 체크, 최근 검색. 연속 체크·주간 도장·배지(보상 없음).
import { HOT_ITEMS, type Item } from './items';
import { MAX_RECENT } from './search';
import { WEEK_ORDER, addDays, cleanSettings, dayOf, dueGroups, hasAnyDay, parseDay, type Settings } from './schedule';

export type Data = {
  v: 1;
  onboarded: boolean;
  settings: Settings | null; // null이면 아직 요일을 안 정함
  checks: string[]; // 내놓았어요 누른 날(배출일 기준)
  recent: string[];
};
export const emptyData = (): Data => ({ v: 1, onboarded: false, settings: null, checks: [], recent: [] });

/** '내놓았어요' 연타 막기: 직전 누름에서 이만큼(ms) 안의 두 번째 누름은 무시한다(두 번 눌러 도장이 바로 취소되지 않게) */
export const TAP_GAP = 700;
export const acceptTap = (last: number, now: number) => now - last >= TAP_GAP;

export function toggleCheck(data: Data, day: string): Data {
  const has = data.checks.includes(day);
  return { ...data, checks: has ? data.checks.filter((d) => d !== day) : [...data.checks, day].sort() };
}

/**
 * 연속 체크: 내놓는 날(설정 기준)만 세며, 내놓는 날에 체크를 놓치면 끊긴다. 내놓는 날이 아닌 날은 건너뛴다.
 * 오늘이 내놓는 날인데 아직 체크 전이면 끊긴 것으로 보지 않고 어제까지를 센다.
 */
export function streak(data: Data, today: string): number {
  const s = data.settings;
  if (!s || !hasAnyDay(s)) return 0;
  const set = new Set(data.checks);
  let n = 0;
  let cur = today;
  if (!set.has(today)) cur = addDays(today, -1);
  for (let i = 0; i < 400; i++) {
    if (dueGroups(s, cur).length) {
      if (!set.has(cur)) break;
      n++;
    }
    cur = addDays(cur, -1);
  }
  return n;
}

export type Stamp = { day: string; wd: number; due: boolean; done: boolean; isToday: boolean; future: boolean };
/** 이번 주(월요일 시작) 도장 7칸 */
export function weekStamps(data: Data, today: string): Stamp[] {
  const back = (parseDay(today).getDay() + 6) % 7;
  const mon = addDays(today, -back);
  return WEEK_ORDER.map((wd, i) => {
    const day = addDays(mon, i);
    return { day, wd, due: !!data.settings && dueGroups(data.settings, day).length > 0, done: data.checks.includes(day), isToday: day === today, future: day > today };
  });
}

/** 배지: 내놓은 날 수로 받는 기념 표시. 잃지 않고 보상도 없다 */
export const BADGES = [
  { n: 1, label: '첫 도장' },
  { n: 10, label: '10번 내놓기' },
  { n: 30, label: '30번 내놓기' },
  { n: 100, label: '100번 내놓기' },
];
export const earnedBadges = (count: number) => BADGES.filter((b) => count >= b.n);

/** 오늘의 헷갈리는 품목: 날짜로 고정(하루 동안 같은 품목, 날이 바뀌면 다음 품목) */
export function dailyItem(day: string): Item {
  const d = parseDay(day);
  const n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  return HOT_ITEMS[((n % HOT_ITEMS.length) + HOT_ITEMS.length) % HOT_ITEMS.length];
}

export const todayKey = (now: Date) => dayOf(now);

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return d;
    d.onboarded = o.onboarded === true;
    // 요일이 하나도 없는 설정은 '아직 안 정함'으로 본다(홈이 '오늘은 내놓는 날이 아니에요'에 멈추지 않게)
    const s = o.settings ? cleanSettings(o.settings) : null;
    d.settings = s && hasAnyDay(s) ? s : null;
    if (Array.isArray(o.checks)) d.checks = [...new Set((o.checks as unknown[]).filter((x): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)))].sort();
    if (Array.isArray(o.recent)) d.recent = (o.recent as unknown[]).filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.slice(0, 20)).slice(0, MAX_RECENT);
  } catch {
    return emptyData();
  }
  return d;
}
