// 오늘의 운세 고르기: 같은 띠(+태어난 해)·같은 별자리·같은 날이면 언제 열어도 같은 운세(날짜 고정).
// 반복 줄이기: 문구 풀을 띠 탭(짝수 줄)·별자리 탭(홀수 줄)으로 나누고, 사람마다 정해진 순서(섞은 순열)를 날짜 번호로 한 칸씩 넘긴다.
// → 총운은 결(밝음·차분·쉼)마다 42줄이라, 같은 사람이 42일 안에 같은 총운을 다시 볼 일이 없다(테스트로 30일 보장).
import { ADVICE, DIRECTIONS, LUCKY_COLORS, LUCKY_THINGS, TIME_SLOTS, TIME_TIPS } from './content/extras';
import { FIELDS, FIELD_IDS, type FieldId } from './content/fields';
import { TOTAL, type Tone } from './content/total';
import { addDays, dayNum, hashStr, kstClock, weekDays } from './dates';
import { SIGNS, signOf, ttiOf, ttiName } from './zodiac';

export type Tab = 'tti' | 'star';
export const TAB_NAME: Record<Tab, string> = { tti: '띠 운세', star: '별자리 운세' };

export type Subject = { tab: Tab; key: string; index: number; label: string };

/** 생년월일 → 띠 탭·별자리 탭의 '운세 주인' */
export function subjectOf(birth: string, tab: Tab): Subject {
  if (tab === 'tti') {
    const t = ttiOf(birth);
    return { tab, key: `tti-${t.tti}-${t.year}`, index: t.tti, label: `${String(t.year).slice(2)}년생 ${ttiName(t.tti)}` };
  }
  const s = signOf(birth);
  return { tab, key: `star-${SIGNS[s].id}`, index: s, label: SIGNS[s].name };
}

export type Fortune = {
  day: string;
  tab: Tab;
  tone: Tone;
  /** 별 2~5개(기분 표시) */
  stars: number;
  total: string;
  fields: Record<FieldId, string>;
  advice: string;
  color: { name: string; hex: string };
  number: number;
  direction: string;
  thing: string;
  slot: string;
  slotTip: string;
};

// 작은 난수(같은 씨앗이면 같은 값)
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const permCache = new Map<string, number[]>();
function perm(n: number, seedKey: string): number[] {
  const k = `${n}|${seedKey}`;
  const hit = permCache.get(k);
  if (hit) return hit;
  const r = rng(hashStr(seedKey));
  const p = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  if (permCache.size > 400) permCache.clear();
  permCache.set(k, p);
  return p;
}

/** 탭이 쓰는 절반(띠: 짝수 줄, 별자리: 홀수 줄) */
export function half<T>(pool: T[], tab: Tab): T[] {
  return pool.filter((_, i) => i % 2 === (tab === 'tti' ? 0 : 1));
}

/** 순서대로 돌기: 같은 풀 안에서는 풀 길이만큼의 날 동안 겹치지 않는다 */
function cycle<T>(pool: T[], key: string, salt: string, n: number): T {
  const p = perm(pool.length, `${key}|${salt}`);
  const off = hashStr(`${key}|${salt}|o`) % pool.length;
  return pool[p[(n + off) % pool.length]];
}

export function toneOf(key: string, day: string): Tone {
  const r = hashStr(`${key}|${day}|tone`) % 100;
  return r < 42 ? 'bright' : r < 84 ? 'steady' : 'gentle';
}

export function starsOf(key: string, day: string): number {
  const tone = toneOf(key, day);
  const h = hashStr(`${key}|${day}|star`);
  if (tone === 'bright') return h % 2 ? 5 : 4;
  if (tone === 'steady') return h % 3 === 0 ? 4 : 3;
  return h % 2 ? 3 : 2;
}

export function fortuneOf(subject: Subject, day: string): Fortune {
  const { key, tab } = subject;
  const n = dayNum(day);
  const tone = toneOf(key, day);
  const fields = {} as Record<FieldId, string>;
  for (const f of FIELD_IDS) fields[f] = cycle(half(FIELDS[f], tab), key, f, n);
  const slot = hashStr(`${key}|${day}|slot`) % TIME_SLOTS.length;
  const tips = TIME_TIPS[slot];
  return {
    day,
    tab,
    tone,
    stars: starsOf(key, day),
    total: cycle(half(TOTAL[tone], tab), key, `total-${tone}`, n),
    fields,
    advice: cycle(half(ADVICE, tab), key, 'advice', n),
    color: LUCKY_COLORS[hashStr(`${key}|${day}|color`) % LUCKY_COLORS.length],
    number: (hashStr(`${key}|${day}|num`) % 30) + 1,
    direction: DIRECTIONS[hashStr(`${key}|${day}|dir`) % DIRECTIONS.length],
    thing: cycle(LUCKY_THINGS, key, `thing-${tab}`, n),
    slot: TIME_SLOTS[slot],
    slotTip: tips[hashStr(`${key}|${day}|tip`) % tips.length],
  };
}

/** 내일 운세는 밤 9시(KST)부터 미리 볼 수 있다 */
export const PREVIEW_HOUR = 21;
export function tomorrowOpen(nowMs: number): boolean {
  return kstClock(nowMs).h >= PREVIEW_HOUR;
}

/** 내일 미리보기가 열리기까지 남은 분 */
export function minutesToPreview(nowMs: number): number {
  const { h, m } = kstClock(nowMs);
  return Math.max(0, (PREVIEW_HOUR - h) * 60 - m);
}

export type WeekDay = { day: string; stars: number | null; isToday: boolean; isFuture: boolean };

/** 이번 주(월~일) 별 흐름. 내일은 밤 9시 이후에만, 모레부터는 아직 비밀 */
export function weekFlow(subject: Subject, today: string, nowMs: number): WeekDay[] {
  const tomorrow = addDays(today, 1);
  return weekDays(today).map((day) => {
    const future = day > today;
    const visible = !future || (day === tomorrow && tomorrowOpen(nowMs));
    return { day, stars: visible ? starsOf(subject.key, day) : null, isToday: day === today, isFuture: future };
  });
}

/** 별 개수를 말로(매기는 값이 아니라 기분으로) */
export const STAR_MOOD: Record<number, string> = { 2: '살살 쉬어 가는 날', 3: '잔잔한 날', 4: '기분 좋은 날', 5: '반짝이는 날' };
