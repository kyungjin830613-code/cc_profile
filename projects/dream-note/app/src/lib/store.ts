// 기기 안에만 저장하는 꿈 기록장: 날짜별 꿈 한 줄, 키워드 태그, 기분. 서버로 보내지 않는다.
import { dreamByWord } from './dict';

export const MAX_LEN = 60;
export const MAX_TAGS = 3;

export type MoodId = 'flutter' | 'calm' | 'wonder' | 'uneasy' | 'scary';
export const MOODS: { id: MoodId; emoji: string; label: string; color: string }[] = [
  { id: 'flutter', emoji: '🥰', label: '설레요', color: '#ff8fb1' },
  { id: 'calm', emoji: '😌', label: '편안해요', color: '#5ccfb0' },
  { id: 'wonder', emoji: '😮', label: '신기해요', color: '#ffc94d' },
  { id: 'uneasy', emoji: '😕', label: '찜찜해요', color: '#a99cf0' },
  { id: 'scary', emoji: '😱', label: '무서웠어요', color: '#6aa8ff' },
];
export const moodById = (id: MoodId | null | undefined) => MOODS.find((m) => m.id === id) ?? null;

export type Entry = { text: string; tags: string[]; mood: MoodId | null; at: number };
export type Data = {
  v: 1;
  onboarded: boolean;
  entries: Record<string, Entry>;
  /** 꿈이 기억나지 않아도 아침에 출석만 한 날 */
  blanks: string[];
  /** 최근 본 꿈(새것이 앞) */
  recent: string[];
};
export const emptyData = (): Data => ({ v: 1, onboarded: false, entries: {}, blanks: [], recent: [] });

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

// ---------- 한 줄 ----------
export function clampLine(s: string): string {
  const one = s.replace(/[\r\n]+/g, ' ');
  const chars = Array.from(one);
  return chars.length > MAX_LEN ? chars.slice(0, MAX_LEN).join('') : one;
}
export const lineLength = (s: string) => Array.from(s).length;
/** 사전에 있는 키워드만, 겹침 없이 3개까지 */
export function cleanTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const out: string[] = [];
  for (const t of tags) if (typeof t === 'string' && dreamByWord(t) && !out.includes(t) && out.length < MAX_TAGS) out.push(t);
  return out;
}
export const canSave = (text: string, tags: string[]) => (text.trim().length > 0 || tags.length > 0) && lineLength(text) <= MAX_LEN;

export function saveEntry(d: Data, day: string, text: string, tags: string[], mood: MoodId | null, at: number): Data {
  const t = clampLine(text.trim()).trim();
  const tg = cleanTags(tags);
  if (!t && !tg.length) return d;
  return { ...d, entries: { ...d.entries, [day]: { text: t, tags: tg, mood, at } }, blanks: d.blanks.filter((b) => b !== day) };
}
export function deleteEntry(d: Data, day: string): Data {
  if (!d.entries[day]) return d;
  const entries = { ...d.entries };
  delete entries[day];
  return { ...d, entries };
}
/** 꿈이 기억나지 않는 날: 출석 도장만 */
export function markBlank(d: Data, day: string): Data {
  if (d.entries[day] || d.blanks.includes(day)) return d;
  return { ...d, blanks: [...d.blanks, day].sort() };
}
export function addRecent(d: Data, word: string): Data {
  if (!dreamByWord(word)) return d;
  return { ...d, recent: [word, ...d.recent.filter((w) => w !== word)].slice(0, 8) };
}
export const entryDays = (d: Data) => Object.keys(d.entries).sort();
/** 출석한 날 = 꿈을 기록한 날 + 기억 안 나서 도장만 찍은 날 */
export const stampDays = (d: Data) => [...new Set([...Object.keys(d.entries), ...d.blanks])].sort();

// ---------- 아침 출석 ----------
/** 오늘(아직 안 했으면 어제)부터 거꾸로 이어진 날 수 */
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
export type Stamp = { day: string; kind: 'dream' | 'blank' | 'none' };
/** 최근 7일 도장(오래된 날 → 오늘) */
export function last7(d: Data, today: string): Stamp[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, kind: d.entries[day] ? 'dream' : d.blanks.includes(day) ? 'blank' : 'none' };
  });
}

// ---------- 자주 꾸는 꿈 ----------
/** 태그 횟수가 많은 순(같으면 최근에 꾼 꿈이 앞) */
export function frequentDreams(d: Data, n = 5): { word: string; count: number; last: string }[] {
  const map = new Map<string, { count: number; last: string }>();
  for (const [day, e] of Object.entries(d.entries)) {
    for (const t of e.tags) {
      const cur = map.get(t) ?? { count: 0, last: '' };
      map.set(t, { count: cur.count + 1, last: day > cur.last ? day : cur.last });
    }
  }
  return [...map.entries()]
    .map(([word, v]) => ({ word, ...v }))
    .sort((a, b) => b.count - a.count || (a.last < b.last ? 1 : a.last > b.last ? -1 : 0))
    .slice(0, n);
}
export function monthCount(d: Data, month: string): number {
  return Object.keys(d.entries).filter((k) => monthOf(k) === month).length;
}

// ---------- 저장값 복원 ----------
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MOOD_OK = new Set<string>(MOODS.map((m) => m.id));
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
        const text = typeof e.text === 'string' ? clampLine(e.text.trim()).trim() : '';
        const tags = cleanTags(e.tags);
        if (!text && !tags.length) continue;
        entries[k] = {
          text,
          tags,
          mood: typeof e.mood === 'string' && MOOD_OK.has(e.mood) ? (e.mood as MoodId) : null,
          at: typeof e.at === 'number' && Number.isFinite(e.at) ? e.at : 0,
        };
      }
    }
    const blanks = Array.isArray(o.blanks) ? [...new Set((o.blanks as unknown[]).filter((b): b is string => typeof b === 'string' && DAY_RE.test(b) && !entries[b]))].sort() : [];
    const recent = Array.isArray(o.recent) ? (o.recent as unknown[]).filter((w): w is string => typeof w === 'string' && !!dreamByWord(w)).slice(0, 8) : [];
    return { v: 1, onboarded: o.onboarded === true, entries, blanks, recent };
  } catch {
    return base;
  }
}
export const stamp = () => Date.now();
