// 공부 기록: 오늘의 3개, 간격 복습, 퀴즈 문제 만들기, 연속 일수·주간 도장, 내 성어장. 기기 안에만 저장한다.
import { BY_ID, IDIOMS, charsOf, type Idiom } from './idioms';

export const DAILY = 3;
/** 맞힌 횟수별 다음 복습까지 날짜. 다섯 번 맞히면 '내 것이 된 성어' */
export const INTERVALS = [1, 3, 7, 14, 30];
export const MASTER = INTERVALS.length;
/** 오늘의 3개를 고를 때 살펴보는 '자주 쓰는 순' 앞쪽 개수 */
const POOL = 12;

export interface Card {
  stage: number; // 맞힌 횟수(0~5). 5면 내 것
  due: string; // 다음 복습 날짜
  wrong: number; // 틀린 횟수
  last: string; // 마지막으로 푼 날
}
export interface Data {
  v: 1;
  onboarded: boolean;
  cards: Record<string, Card>;
  days: string[]; // 공부한 날(퀴즈를 푼 날)
  today: { day: string; ids: string[]; viewed: string[] } | null;
}
export const emptyData = (): Data => ({ v: 1, onboarded: false, cards: {}, days: [], today: null });

// ---------- 날짜 ----------
const p2 = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d + n));
}
export function prettyDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${m}월 ${d}일 ${'일월화수목금토'[new Date(y, m - 1, d).getDay()]}요일`;
}
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 날짜로 정해지는 난수(같은 날 같은 결과) */
export function seeded(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
export function shuffle<T>(list: T[], rnd: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- 오늘의 3개 ----------
/** 아직 안 배운 성어 중 자주 쓰는 순 앞쪽 12개에서 날짜로 섞어 3개. 같은 날은 저장된 3개 그대로 */
export function pickToday(data: Data, day: string): string[] {
  if (data.today && data.today.day === day) return data.today.ids;
  const fresh = IDIOMS.filter((x) => !data.cards[x.id]).slice(0, POOL);
  const pool = fresh.length ? fresh : IDIOMS.slice(0, POOL);
  return shuffle(pool, seeded(`idiom:${day}`))
    .slice(0, DAILY)
    .map((x) => x.id);
}
/** 오늘 3개를 저장해 둔다(날이 바뀌면 새로 고른다) */
export function fixToday(data: Data, day: string): Data {
  if (data.today && data.today.day === day) return data;
  return { ...data, today: { day, ids: pickToday(data, day), viewed: [] } };
}
export function markViewed(data: Data, day: string, id: string): Data {
  const d = fixToday(data, day);
  if (!d.today || !d.today.ids.includes(id) || d.today.viewed.includes(id)) return d;
  return { ...d, today: { ...d.today, viewed: [...d.today.viewed, id] } };
}

// ---------- 간격 복습 ----------
/** 오늘 복습할 성어(내 것이 된 것 제외, 기한이 된 것, 오래 기다린 것부터) */
export function dueReviews(data: Data, day: string, exclude: string[] = []): string[] {
  return Object.entries(data.cards)
    .filter(([id, c]) => c.stage < MASTER && c.due <= day && !exclude.includes(id) && BY_ID[id])
    .sort((a, b) => (a[1].due < b[1].due ? -1 : a[1].due > b[1].due ? 1 : BY_ID[a[0]].rank - BY_ID[b[0]].rank))
    .map(([id]) => id);
}
/** 오늘 풀 문제: 아직 안 푼 오늘의 성어 + 복습(최대 12개) */
export function quizIds(data: Data, day: string): { fresh: string[]; review: string[] } {
  const ids = pickToday(data, day);
  const fresh = ids.filter((id) => !data.cards[id]);
  const review = dueReviews(data, day, fresh).slice(0, 12);
  return { fresh, review };
}

/** 퀴즈 결과 반영: 맞히면 다음 단계(1·3·7·14·30일 뒤), 틀리면 단계 그대로 다음 날 다시 */
export function grade(data: Data, id: string, correct: boolean, day: string): Data {
  const prev = data.cards[id] ?? { stage: 0, due: day, wrong: 0, last: day };
  const stage = correct ? Math.min(prev.stage + 1, MASTER) : prev.stage;
  const due = correct ? addDays(day, INTERVALS[stage - 1]) : addDays(day, 1);
  const days = data.days.includes(day) ? data.days : [...data.days, day].sort();
  return { ...data, days, cards: { ...data.cards, [id]: { stage, due, wrong: prev.wrong + (correct ? 0 : 1), last: day } } };
}
export const isMastered = (c: Card | undefined) => !!c && c.stage >= MASTER;

// ---------- 연속 일수·주간 도장 ----------
/** 오늘(아직 안 했으면 어제)부터 거꾸로 이어진 공부한 날 수 */
export function streak(days: string[], today: string): number {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
/** 이번 주(월~일) 도장 */
export function weekStamps(days: string[], today: string): { day: string; done: boolean; future: boolean }[] {
  const [y, m, d] = today.split('-').map(Number);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // 월=0
  const monday = addDays(today, -dow);
  const set = new Set(days);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    return { day, done: set.has(day), future: day > today };
  });
}

// ---------- 퀴즈 문제 ----------
export interface Choice {
  key: string;
  main: string; // 크게 보이는 글자
  sub: string; // 작게 보이는 글자
}
export interface Question {
  id: string;
  type: 'meaning' | 'blank';
  idiom: Idiom;
  blank: number; // 빈칸 자리(뜻 문제는 -1)
  choices: Choice[];
  answer: number;
}

/** 뜻을 보고 성어 고르기: 정답 + 다른 성어 3개(겹치지 않게) */
export function meaningQuestion(id: string, rnd: () => number): Question {
  const idiom = BY_ID[id];
  const wrongs = shuffle(
    IDIOMS.filter((x) => x.id !== id),
    rnd,
  ).slice(0, 3);
  const all = shuffle([idiom, ...wrongs], rnd);
  return {
    id,
    type: 'meaning',
    idiom,
    blank: -1,
    choices: all.map((x) => ({ key: x.id, main: x.id, sub: x.hanja })),
    answer: all.indexOf(idiom),
  };
}

/** 빈칸 한 글자 채우기: 한 자리를 비우고, 소리가 서로 다른 글자 4개 중 고르기. 다른 성어가 되는 보기는 뺀다 */
export function blankQuestion(id: string, rnd: () => number, at?: number): Question {
  const idiom = BY_ID[id];
  const pos = at ?? Math.floor(rnd() * 4);
  const cs = charsOf(idiom);
  const right = cs[pos];
  const ids = new Set(IDIOMS.map((x) => x.id));
  const seen = new Set([right.sound]);
  const wrongs: { ch: string; sound: string }[] = [];
  for (const x of shuffle(IDIOMS, rnd)) {
    if (wrongs.length >= 3) break;
    if (x.id === id) continue;
    const c = charsOf(x)[Math.floor(rnd() * 4)];
    if (seen.has(c.sound) || c.ch === right.ch) continue;
    const swapped = Array.from(idiom.id);
    swapped[pos] = c.sound;
    if (ids.has(swapped.join(''))) continue;
    seen.add(c.sound);
    wrongs.push({ ch: c.ch, sound: c.sound });
  }
  const all = shuffle([{ ch: right.ch, sound: right.sound }, ...wrongs], rnd);
  return {
    id,
    type: 'blank',
    idiom,
    blank: pos,
    choices: all.map((c) => ({ key: `${c.ch}${c.sound}`, main: c.sound, sub: c.ch })),
    answer: all.findIndex((c) => c.sound === right.sound),
  };
}
/** 빈칸 자리를 ○로 바꾼 음과 한자 */
export function blanked(q: Question): { sound: string; hanja: string } {
  const s = Array.from(q.idiom.id);
  const h = Array.from(q.idiom.hanja);
  s[q.blank] = '○';
  h[q.blank] = '○';
  return { sound: s.join(''), hanja: h.join('') };
}

/** 문제 묶음: 처음 보는 성어는 뜻 문제, 복습은 뜻·빈칸을 번갈아 */
export function makeQuiz(fresh: string[], review: string[], rnd: () => number): Question[] {
  const qs = [...fresh.map((id) => meaningQuestion(id, rnd)), ...review.map((id, i) => ((i + Math.floor(rnd() * 2)) % 2 ? blankQuestion(id, rnd) : meaningQuestion(id, rnd)))];
  // 오늘의 성어는 빈칸 문제도 하나 더(글자까지 익히기)
  for (const id of fresh) qs.push(blankQuestion(id, rnd));
  return qs;
}

// ---------- 내 성어장 ----------
export function learned(data: Data): Idiom[] {
  return Object.entries(data.cards)
    .filter(([id]) => BY_ID[id])
    .sort((a, b) => (a[1].last < b[1].last ? 1 : a[1].last > b[1].last ? -1 : BY_ID[a[0]].rank - BY_ID[b[0]].rank))
    .map(([id]) => BY_ID[id]);
}
export const mastered = (data: Data) => learned(data).filter((x) => isMastered(data.cards[x.id]));
/** 자주 틀린 것: 틀린 횟수 많은 순 */
export function oftenWrong(data: Data): Idiom[] {
  return Object.entries(data.cards)
    .filter(([id, c]) => c.wrong > 0 && BY_ID[id])
    .sort((a, b) => b[1].wrong - a[1].wrong || BY_ID[a[0]].rank - BY_ID[b[0]].rank)
    .map(([id]) => BY_ID[id]);
}

// ---------- 저장값 복원 ----------
export function restore(raw: string | null): Data {
  const base = emptyData();
  if (!raw) return base;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return base;
    const cards: Record<string, Card> = {};
    if (o.cards && typeof o.cards === 'object') {
      for (const [id, v] of Object.entries(o.cards as Record<string, unknown>)) {
        const c = v as Partial<Card> | null;
        if (!BY_ID[id] || !c || typeof c !== 'object') continue;
        if (!Number.isInteger(c.stage) || typeof c.due !== 'string' || !DAY_RE.test(c.due)) continue;
        cards[id] = {
          stage: Math.max(0, Math.min(c.stage as number, MASTER)),
          due: c.due,
          wrong: Number.isInteger(c.wrong) && (c.wrong as number) >= 0 ? (c.wrong as number) : 0,
          last: typeof c.last === 'string' && DAY_RE.test(c.last) ? c.last : c.due,
        };
      }
    }
    const days = Array.isArray(o.days) ? [...new Set((o.days as unknown[]).filter((d): d is string => typeof d === 'string' && DAY_RE.test(d)))].sort().slice(-500) : [];
    let today: Data['today'] = null;
    const t = o.today;
    if (t && typeof t === 'object' && typeof t.day === 'string' && DAY_RE.test(t.day) && Array.isArray(t.ids)) {
      const ids = (t.ids as unknown[]).filter((id): id is string => typeof id === 'string' && !!BY_ID[id]).slice(0, DAILY);
      const viewed = Array.isArray(t.viewed) ? (t.viewed as unknown[]).filter((id): id is string => typeof id === 'string' && ids.includes(id)) : [];
      if (ids.length === DAILY) today = { day: t.day, ids, viewed };
    }
    return { v: 1, onboarded: o.onboarded === true, cards, days, today };
  } catch {
    return base;
  }
}
