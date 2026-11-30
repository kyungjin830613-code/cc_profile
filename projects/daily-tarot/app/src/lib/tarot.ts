// 하루 한 장 뽑기, 연속 출석, 도감, 저녁 체크. 화면과 떨어진 순수 함수만 둔다(테스트하기 쉽게).
import { CARD_COUNT, type Topic } from './cards';

export type Check = 'yes' | 'meh' | 'no';

export interface Draw {
  topic: Topic;
  card: number;
  /** 엎어진 3장 중 몇 번째를 눌렀는지(그림 위치만, 결과와 무관) */
  slot: number;
  check?: Check;
}

export interface Data {
  v: 1;
  /** 기기마다 다른 카드가 나오도록 처음 한 번 만든 값 */
  salt: string;
  onboarded: boolean;
  /** 날짜(YYYY-MM-DD) → 그날 뽑은 카드 */
  draws: Record<string, Draw>;
}

export const EVENING_HOUR = 18;
export const BADGES = [
  { days: 7, name: '일주일 개근', emoji: '🌙' },
  { days: 22, name: '22일 완주', emoji: '🌟' },
] as const;

const TOPIC_IDS: Topic[] = ['love', 'work', 'money', 'relation', 'self'];

export function emptyData(salt = ''): Data {
  return { v: 1, salt, onboarded: false, draws: {} };
}

export function newSalt(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** 기기 시간 기준 날짜 문자열 */
export function dayOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d + n));
}

/** 문자열 → 32비트 숫자 (FNV-1a) */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** 날짜+고민(+기기 값)으로 정해지는 오늘의 카드. 다시 뽑아도 같은 카드 */
export function cardFor(day: string, topic: Topic, salt = ''): number {
  return hash(`${salt}|${day}|${topic}|tarot`) % CARD_COUNT;
}

/** 오늘 이미 뽑았으면 그 기록 */
export function todayDraw(data: Data, day: string): Draw | null {
  return data.draws[day] ?? null;
}

/** 카드 뽑기. 같은 날 이미 뽑았다면 기록을 바꾸지 않는다(하루 한 장) */
export function draw(data: Data, day: string, topic: Topic, slot: number): Data {
  if (data.draws[day]) return data;
  return { ...data, draws: { ...data.draws, [day]: { topic, card: cardFor(day, topic, data.salt), slot } } };
}

/** 저녁 체크 '맞았나요?' 저장(기록만, 점수·보상 없음) */
export function setCheck(data: Data, day: string, check: Check): Data {
  const d = data.draws[day];
  if (!d) return data;
  return { ...data, draws: { ...data.draws, [day]: { ...d, check } } };
}

export function isEvening(now: Date): boolean {
  return now.getHours() >= EVENING_HOUR;
}

/** 오늘 또는 어제까지 이어진 연속 출석 일수 */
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

/** 지금까지 가장 길었던 연속 출석 */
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

/** 최근 7일(오래된 날 → 오늘) 도장 */
export function last7(days: string[], today: string): { day: string; done: boolean }[] {
  const set = new Set(days);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, done: set.has(day) };
  });
}

export function badges(days: string[]): { days: number; name: string; emoji: string; got: boolean }[] {
  const best = bestStreak(days);
  return BADGES.map((b) => ({ ...b, got: best >= b.days }));
}

/** 도감: 지금까지 뽑은 카드 번호(중복 없음, 작은 번호부터) */
export function collection(data: Data): number[] {
  return [...new Set(Object.values(data.draws).map((d) => d.card))].sort((a, b) => a - b);
}

/** 저장된 값을 안전하게 되살린다. 깨진 값은 버린다 */
export function restore(raw: string | null, salt = ''): Data {
  const base = emptyData(salt);
  if (!raw) return base;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return base;
    const draws: Record<string, Draw> = {};
    if (o.draws && typeof o.draws === 'object') {
      for (const [day, d] of Object.entries(o.draws as Record<string, Partial<Draw>>)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !d) continue;
        if (!TOPIC_IDS.includes(d.topic as Topic)) continue;
        if (typeof d.card !== 'number' || d.card < 0 || d.card >= CARD_COUNT) continue;
        const item: Draw = { topic: d.topic as Topic, card: d.card, slot: typeof d.slot === 'number' ? d.slot : 1 };
        if (d.check === 'yes' || d.check === 'meh' || d.check === 'no') item.check = d.check;
        draws[day] = item;
      }
    }
    return { v: 1, salt: typeof o.salt === 'string' && o.salt ? o.salt : salt, onboarded: !!o.onboarded, draws };
  } catch {
    return base;
  }
}

/** 날짜를 '11월 30일 월요일'처럼 */
export function prettyDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const w = '일월화수목금토'[new Date(y, m - 1, d).getDay()];
  return `${m}월 ${d}일 ${w}요일`;
}
