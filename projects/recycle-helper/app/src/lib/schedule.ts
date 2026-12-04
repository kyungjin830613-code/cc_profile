// 우리 집 배출 요일. 지자체 데이터를 지어내지 않고, 사용자가 직접 고른다(프리셋은 시작점일 뿐).
import type { CatId } from './categories';

/** 요일을 정해 내놓는 묶음(의류·대형폐기물·전용수거는 요일 없이 수거함·신고) */
export type GroupId = 'general' | 'food' | 'paper' | 'plastic' | 'vinyl' | 'can' | 'glass' | 'styro';
export const GROUPS: { id: GroupId; label: string; cats: CatId[] }[] = [
  { id: 'general', label: '일반쓰레기', cats: ['general'] },
  { id: 'food', label: '음식물', cats: ['food'] },
  { id: 'paper', label: '종이·종이팩', cats: ['paper', 'pack'] },
  { id: 'plastic', label: '플라스틱', cats: ['plastic'] },
  { id: 'vinyl', label: '비닐', cats: ['vinyl'] },
  { id: 'can', label: '캔·고철', cats: ['can'] },
  { id: 'glass', label: '유리병', cats: ['glass'] },
  { id: 'styro', label: '스티로폼', cats: ['styro'] },
];
export const GROUP_IDS = GROUPS.map((g) => g.id);
export const RECYCLE: GroupId[] = ['paper', 'plastic', 'vinyl', 'can', 'glass', 'styro'];
export const groupLabel = (id: GroupId) => GROUPS.find((g) => g.id === id)!.label;
/** 품목 분류 → 요일 묶음(없으면 null) */
export const groupOfCat = (cat: CatId): GroupId | null => GROUPS.find((g) => g.cats.includes(cat))?.id ?? null;

export const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']; // Date.getDay() 순서
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 화면은 월요일부터

export type Rule = { days: number[]; biweekly: boolean; parity: 0 | 1 }; // parity: 격주일 때 내놓는 주(기준 주와 같은 짝/홀)
export type Settings = { rules: Record<GroupId, Rule>; start: number; end: number }; // 배출 시간(시). end가 24를 넘으면 다음 날 새벽

export type PresetId = 'daily' | 'apartment' | 'house';
export const PRESETS: { id: PresetId; title: string; desc: string }[] = [
  { id: 'daily', title: '매일 내놓을 수 있어요', desc: '아파트 분리수거장이 늘 열려 있는 곳' },
  { id: 'apartment', title: '아파트 주 1회 분리수거', desc: '재활용은 정한 요일, 일반·음식물은 매일' },
  { id: 'house', title: '단독주택·빌라 요일제', desc: '요일마다 내놓는 것이 정해진 곳' },
];

const rule = (days: number[], biweekly = false, parity: 0 | 1 = 0): Rule => ({ days: [...days].sort((a, b) => a - b), biweekly, parity });
const ALL = [0, 1, 2, 3, 4, 5, 6];

/** 프리셋. apartment는 재활용 요일(기본 목요일)을 받는다. house는 흔한 예시일 뿐이라 화면에서 "우리 동네 요일로 바꿔 주세요"를 함께 보여 준다 */
export function presetSettings(id: PresetId, recycleDay = 4): Settings {
  const rules = {} as Record<GroupId, Rule>;
  for (const g of GROUP_IDS) {
    if (id === 'daily') rules[g] = rule(ALL);
    else if (id === 'apartment') rules[g] = RECYCLE.includes(g) ? rule([recycleDay]) : rule(ALL);
    else rules[g] = g === 'general' || g === 'food' ? rule([0, 2, 4]) : rule([recycleDay]);
  }
  return id === 'house' ? { rules, start: 18, end: 24 } : { rules, start: 0, end: 24 };
}

export function emptySettings(): Settings {
  const rules = {} as Record<GroupId, Rule>;
  for (const g of GROUP_IDS) rules[g] = rule([]);
  return { rules, start: 0, end: 24 };
}

// ── 날짜 ──
const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
}
export const weekdayOf = (day: string) => parseDay(day).getDay();
/** 1970-01-05(월)부터 센 주 번호. 격주 짝/홀 판단용 */
export function weekIndex(day: string): number {
  const d = parseDay(day);
  const utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.floor((utc / 86400000 - 4) / 7);
}
export const parityOf = (day: string): 0 | 1 => (((weekIndex(day) % 2) + 2) % 2) as 0 | 1;
export function prettyDay(day: string): string {
  const d = parseDay(day);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAY_LABELS[d.getDay()]}요일`;
}

/** 그날 내놓는 묶음 */
export function dueGroups(s: Settings, day: string): GroupId[] {
  const wd = weekdayOf(day);
  const par = parityOf(day);
  return GROUP_IDS.filter((g) => {
    const r = s.rules[g];
    return r.days.includes(wd) && (!r.biweekly || r.parity === par);
  });
}
export const hasAnyDay = (s: Settings) => GROUP_IDS.some((g) => s.rules[g].days.length > 0);

/**
 * '오늘'로 칠 배출일. 배출 시간이 자정을 넘기면(예: 저녁 8시~새벽 2시) 새벽 1시는 아직 어젯밤 배출 시간이다.
 */
export function putOutDay(now: Date, s: Settings): string {
  const today = dayOf(now);
  if (s.end > 24 && now.getHours() < s.end - 24) return addDays(today, -1);
  return today;
}

export type DayPlan = { day: string; groups: GroupId[] };
export function todayTomorrow(now: Date, s: Settings): { today: DayPlan; tomorrow: DayPlan } {
  const t = putOutDay(now, s);
  const n = addDays(t, 1);
  return { today: { day: t, groups: dueGroups(s, t) }, tomorrow: { day: n, groups: dueGroups(s, n) } };
}

/** 다음에 내놓는 날(오늘 포함, 최대 14일 앞까지) */
export function nextDueDay(s: Settings, from: string, g: GroupId): string | null {
  for (let i = 0; i < 14; i++) {
    const d = addDays(from, i);
    if (dueGroups(s, d).includes(g)) return d;
  }
  return null;
}

const hourText = (h: number) => {
  const x = ((h % 24) + 24) % 24;
  if (x === 0) return '밤 12시';
  if (x < 6) return `새벽 ${x}시`;
  if (x < 12) return `오전 ${x}시`;
  if (x === 12) return '낮 12시';
  if (x < 18) return `오후 ${x - 12}시`;
  return `저녁 ${x - 12}시`;
};
export function timeText(s: Settings): string {
  if (s.start === 0 && s.end === 24) return '하루 종일';
  return `${hourText(s.start)} ~ ${s.end > 24 ? '다음 날 ' : ''}${hourText(s.end)}`;
}
/** 지금이 배출 시간 안인가 */
export function inWindow(now: Date, s: Settings): boolean {
  const h = now.getHours() + now.getMinutes() / 60;
  if (s.end > 24) return h >= s.start || h < s.end - 24;
  return h >= s.start && h < s.end;
}

/**
 * 홈 '오늘 내놓을 것' 카드의 지금 상태.
 * 오늘이 내놓는 날이 아니면 배출 시간 안이어도 '지금 내놓을 수 있어요'라고 하지 않는다(rest).
 */
export type NowStatus = 'open' | 'closed' | 'rest';
export function nowStatus(now: Date, s: Settings): NowStatus {
  if (!todayTomorrow(now, s).today.groups.length) return 'rest';
  return inWindow(now, s) ? 'open' : 'closed';
}

/** 배출일(day) 다음으로 무엇이든 내놓는 날(최대 14일 앞까지, 없으면 null) */
export function nextAnyDay(s: Settings, day: string): string | null {
  for (let i = 1; i <= 14; i++) {
    const d = addDays(day, i);
    if (dueGroups(s, d).length) return d;
  }
  return null;
}

/** 요일 한 줄: "월·목" / "매일" / "격주 수" */
export function ruleText(r: Rule): string {
  if (!r.days.length) return '정하지 않음';
  const d = r.days.length === 7 ? '매일' : WEEK_ORDER.filter((w) => r.days.includes(w)).map((w) => DAY_LABELS[w]).join('·');
  return r.biweekly ? `격주 ${d}` : d;
}

/** 요일별 배출표(월~일) */
export function weekTable(s: Settings): { wd: number; groups: GroupId[] }[] {
  return WEEK_ORDER.map((wd) => ({ wd, groups: GROUP_IDS.filter((g) => s.rules[g].days.includes(wd)) }));
}

export function cleanSettings(o: unknown): Settings | null {
  if (!o || typeof o !== 'object') return null;
  const src = o as Partial<Settings>;
  const s = emptySettings();
  if (!src.rules || typeof src.rules !== 'object') return null;
  for (const g of GROUP_IDS) {
    const r = (src.rules as Record<string, Partial<Rule>>)[g];
    if (!r || !Array.isArray(r.days)) continue;
    const days = [...new Set(r.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))];
    s.rules[g] = rule(days, r.biweekly === true, r.parity === 1 ? 1 : 0);
  }
  const st = Number(src.start);
  const en = Number(src.end);
  if (Number.isInteger(st) && Number.isInteger(en) && st >= 0 && st <= 23 && en > st && en <= st + 24 && en <= 30) {
    s.start = st;
    s.end = en;
  }
  return s;
}
