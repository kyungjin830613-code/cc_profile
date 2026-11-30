// 기록 저장(기기 안에만)·연속 일수·이번 주 도장·배지·내 루틴.
import { moveById } from './moves';
import { MAX_CUSTOM_MOVES, MAX_CUSTOM_ROUTINES, type Routine } from './routines';

export type DayLog = { sec: number; n: number }; // 그날 푼 시간(초)·횟수
export type Data = {
  v: 1;
  onboarded: boolean;
  voice: boolean;
  days: Record<string, DayLog>;
  custom: Routine[];
};

export const BADGES = [7, 30] as const;
export const WEEK_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

export const emptyData = (): Data => ({ v: 1, onboarded: false, voice: true, days: {}, custom: [] });

const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export function addDays(day: string, n: number): string {
  const d = parse(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
}
export function prettyDay(day: string): string {
  const d = parse(day);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`;
}

/** 스트레칭을 마친 기록을 더한다(같은 날 여러 번이면 시간이 쌓인다) */
export function addSession(data: Data, day: string, sec: number): Data {
  const s = Math.max(0, Math.round(sec));
  if (!s) return data;
  const prev = data.days[day] ?? { sec: 0, n: 0 };
  return { ...data, days: { ...data.days, [day]: { sec: prev.sec + s, n: prev.n + 1 } } };
}

export const doneDays = (data: Data) => Object.keys(data.days).filter((d) => data.days[d].sec > 0).sort();

/** 오늘(또는 오늘 아직 안 했으면 어제)까지 이어진 날 수 */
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

/** 이번 주(월요일 시작) 7일 */
export function weekOf(today: string): string[] {
  const d = parse(today);
  const back = (d.getDay() + 6) % 7; // 월=0 … 일=6
  const mon = addDays(today, -back);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

export type Stamp = { day: string; label: string; done: boolean; isToday: boolean; future: boolean; sec: number };
export function weekStamps(data: Data, today: string): Stamp[] {
  return weekOf(today).map((day, i) => ({
    day,
    label: WEEK_LABELS[i],
    done: (data.days[day]?.sec ?? 0) > 0,
    isToday: day === today,
    future: day > today,
    sec: data.days[day]?.sec ?? 0,
  }));
}

/** 오늘 푼 시간(분). 1초라도 했으면 1분부터 */
export function minutesOf(sec: number): number {
  return sec > 0 ? Math.max(1, Math.round(sec / 60)) : 0;
}

/** 배지: 모은 날 수 기준(7일·30일). 잃지 않는 기념 표시일 뿐 보상은 없다 */
export const earnedBadges = (totalDays: number) => BADGES.filter((b) => totalDays >= b);

// ── 내 루틴 ──
export function cleanMoves(ids: string[]): string[] {
  return ids.filter((id) => !!moveById(id)).slice(0, MAX_CUSTOM_MOVES);
}
export function saveCustom(data: Data, r: Routine): Data {
  const moves = cleanMoves(r.moves);
  if (!moves.length) return data;
  const name = r.name.trim().slice(0, 16) || '내 루틴';
  const item: Routine = { ...r, name, moves, emoji: '⭐', desc: '내가 만든 루틴' };
  const exists = data.custom.some((c) => c.id === r.id);
  if (!exists && data.custom.length >= MAX_CUSTOM_ROUTINES) return data;
  return { ...data, custom: exists ? data.custom.map((c) => (c.id === r.id ? item : c)) : [...data.custom, item] };
}
export const deleteCustom = (data: Data, id: string): Data => ({ ...data, custom: data.custom.filter((c) => c.id !== id) });

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return d;
    d.onboarded = o.onboarded === true;
    d.voice = o.voice !== false;
    if (o.days && typeof o.days === 'object') {
      for (const [k, v] of Object.entries(o.days as Record<string, unknown>)) {
        const log = v as Partial<DayLog> | null;
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && log && typeof log.sec === 'number' && log.sec > 0) d.days[k] = { sec: Math.round(log.sec), n: typeof log.n === 'number' && log.n > 0 ? log.n : 1 };
      }
    }
    if (Array.isArray(o.custom)) {
      for (const c of o.custom as Partial<Routine>[]) {
        if (!c || typeof c.id !== 'string' || !Array.isArray(c.moves)) continue;
        const moves = cleanMoves(c.moves.filter((x): x is string => typeof x === 'string'));
        if (moves.length && d.custom.length < MAX_CUSTOM_ROUTINES) d.custom.push({ id: c.id, name: typeof c.name === 'string' && c.name.trim() ? c.name.slice(0, 16) : '내 루틴', emoji: '⭐', desc: '내가 만든 루틴', moves });
      }
    }
  } catch {
    return emptyData();
  }
  return d;
}
