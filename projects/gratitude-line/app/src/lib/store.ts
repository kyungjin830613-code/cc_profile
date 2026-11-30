// 기기 안에만 저장하는 기록: 날짜별 한 줄, 기분, 그날의 질문. 서버로 보내지 않는다.
export const MAX_LEN = 60;

export type MoodId = 'glad' | 'calm' | 'soso' | 'tired' | 'blue';
export const MOODS: { id: MoodId; emoji: string; label: string; color: string }[] = [
  { id: 'glad', emoji: '😊', label: '기뻐요', color: '#ffb020' },
  { id: 'calm', emoji: '😌', label: '편안해요', color: '#3cc39a' },
  { id: 'soso', emoji: '🙂', label: '그냥 그래요', color: '#9aa8bb' },
  { id: 'tired', emoji: '😮‍💨', label: '지쳤어요', color: '#a98bf0' },
  { id: 'blue', emoji: '🥲', label: '속상해요', color: '#5b9dff' },
];
export const moodById = (id: MoodId | null | undefined) => MOODS.find((m) => m.id === id) ?? null;

export type Entry = { text: string; mood: MoodId | null; q: string; at: number };
export type Data = { v: 1; onboarded: boolean; entries: Record<string, Entry> };

export const emptyData = (): Data => ({ v: 1, onboarded: false, entries: {} });

// ---------- 날짜 ----------
const p2 = (n: number) => String(n).padStart(2, '0');
export function dayOf(d: Date): string {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d + n));
}
export function prettyDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${m}월 ${d}일 ${'일월화수목금토'[new Date(y, m - 1, d).getDay()]}요일`;
}
export const monthOf = (day: string) => day.slice(0, 7);
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
}
export function prettyMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${y}년 ${m}월`;
}

// ---------- 한 줄 ----------
/** 한 줄로 만들고(줄바꿈 → 공백) 60자(이모지·한글 모두 한 글자)까지만 남긴다 */
export function clampLine(s: string): string {
  const one = s.replace(/[\r\n]+/g, ' ');
  const chars = Array.from(one);
  return chars.length > MAX_LEN ? chars.slice(0, MAX_LEN).join('') : one;
}
export const lineLength = (s: string) => Array.from(s).length;
export const canSave = (s: string) => s.trim().length > 0 && lineLength(s) <= MAX_LEN;

export function saveEntry(d: Data, day: string, text: string, mood: MoodId | null, q: string, at: number): Data {
  const t = clampLine(text.trim()).trim();
  if (!t) return d;
  return { ...d, entries: { ...d.entries, [day]: { text: t, mood, q, at } } };
}
export function deleteEntry(d: Data, day: string): Data {
  if (!d.entries[day]) return d;
  const entries = { ...d.entries };
  delete entries[day];
  return { ...d, entries };
}
export const daysOf = (d: Data) => Object.keys(d.entries).sort();

// ---------- 화분(기록 수로만 자란다. 빠진 날이 있어도 줄어들지 않는다) ----------
export const STAGES: { min: number; name: string }[] = [
  { min: 0, name: '새싹' },
  { min: 3, name: '떡잎' },
  { min: 7, name: '어린 줄기' },
  { min: 14, name: '무성한 잎' },
  { min: 30, name: '꽃봉오리' },
  { min: 60, name: '첫 꽃' },
  { min: 100, name: '활짝 핀 꽃' },
];
/** 1~7단계 */
export function plantStage(count: number): number {
  let s = 1;
  STAGES.forEach((st, i) => {
    if (count >= st.min) s = i + 1;
  });
  return s;
}
/** 다음 단계까지 남은 기록 수(마지막 단계면 null) */
export function toNextStage(count: number): number | null {
  const s = plantStage(count);
  return s >= STAGES.length ? null : STAGES[s].min - count;
}

// ---------- 연속·쉼표 ----------
/** 오늘(또는 오늘 아직 안 썼으면 어제)부터 거꾸로 이어진 날 수. 오늘 안 썼다고 바로 끊기지 않는다 */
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
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of [...new Set(days)].sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export type DayState = 'written' | 'rest' | 'today' | 'future' | 'before';
/**
 * 날짜 상태. 첫 기록 이후 오늘 전까지 비어 있는 날은 '쉼표'(벌주지 않고 쉬어 간 날로 표시).
 * 오늘은 아직 쓸 수 있으니 쉼표가 아니다.
 */
export function dayState(days: string[], day: string, today: string): DayState {
  if (days.includes(day)) return 'written';
  if (day > today) return 'future';
  if (day === today) return 'today';
  const first = days.length ? [...days].sort()[0] : null;
  if (!first || day < first) return 'before';
  return 'rest';
}
/** 첫 기록부터 어제까지 쉬어 간 날 수 */
export function restCount(days: string[], today: string): number {
  if (!days.length) return 0;
  const first = [...days].sort()[0];
  let n = 0;
  for (let cur = first; cur < today; cur = addDays(cur, 1)) if (!days.includes(cur)) n++;
  return n;
}

// ---------- 배지(누적 기록 일수 기준, 보상 없음. 빠진 날이 있어도 잃지 않는다) ----------
export const BADGES = [7, 30, 100];
export const earnedBadges = (count: number) => BADGES.filter((b) => count >= b);

// ---------- 달력 ----------
/** 일요일 시작 달력. 앞뒤 빈 칸은 null */
export function monthGrid(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay();
  const last = new Date(y, m, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: first }, () => null);
  for (let d = 1; d <= last; d++) cells.push(`${month}-${p2(d)}`);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// ---------- 월말 돌아보기 ----------
export type MonthSummary = {
  month: string;
  count: number;
  items: { day: string; entry: Entry }[];
  moodCounts: Record<MoodId, number>;
  topMood: MoodId | null;
};
export function monthSummary(d: Data, month: string): MonthSummary {
  const items = Object.entries(d.entries)
    .filter(([day]) => monthOf(day) === month)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, entry]) => ({ day, entry }));
  const moodCounts = Object.fromEntries(MOODS.map((m) => [m.id, 0])) as Record<MoodId, number>;
  for (const { entry } of items) if (entry.mood) moodCounts[entry.mood]++;
  // 가장 많은 기분. 같으면 MOODS 순서가 앞인 것
  let topMood: MoodId | null = null;
  for (const m of MOODS) if (moodCounts[m.id] > 0 && (!topMood || moodCounts[m.id] > moodCounts[topMood])) topMood = m.id;
  return { month, count: items.length, items, moodCounts, topMood };
}
/** 월말 돌아보기를 홈에서 먼저 권할 때: 말일 3일 전부터는 이번 달, 1~3일에는 지난달 */
export function reviewMonthHint(today: string): string | null {
  const [y, m, dd] = today.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  if (dd >= last - 2) return monthOf(today);
  if (dd <= 3) return addMonths(monthOf(today), -1);
  return null;
}

// ---------- 저장값 복원 ----------
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MOOD_OK = new Set<string>(MOODS.map((m) => m.id));
/** 저장값을 안전하게 되살린다. 깨진 값은 버린다 */
export function restore(raw: string | null): Data {
  const base = emptyData();
  if (!raw) return base;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return base;
    const entries: Record<string, Entry> = {};
    if (o.entries && typeof o.entries === 'object') {
      for (const [k, v] of Object.entries(o.entries as Record<string, unknown>)) {
        if (!DAY_RE.test(k) || !v || typeof v !== 'object') continue;
        const e = v as Record<string, unknown>;
        if (typeof e.text !== 'string') continue;
        const text = clampLine(e.text.trim()).trim();
        if (!text) continue;
        entries[k] = {
          text,
          mood: typeof e.mood === 'string' && MOOD_OK.has(e.mood) ? (e.mood as MoodId) : null,
          q: typeof e.q === 'string' ? e.q : '',
          at: typeof e.at === 'number' && Number.isFinite(e.at) ? e.at : 0,
        };
      }
    }
    return { v: 1, onboarded: o.onboarded === true, entries };
  } catch {
    return base;
  }
}

/** 저장 시각(밀리초) */
export const stamp = () => Date.now();
