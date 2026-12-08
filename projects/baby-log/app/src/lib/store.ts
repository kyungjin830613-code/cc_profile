// 기기 안에만 저장하는 값(서버 없음): 아기(최대 3명), 기록, 켜져 있는 타이머(시작 시각만 저장 → 앱을 닫아도 이어짐), 설정.
// 저장 형식에는 버전(v)이 있다. 모르는 버전·깨진 값은 덮어쓰기 전에 따로 보관(backup)해 잃지 않게 한다.
// v0(버전 표시 없이 entries 배열만 있던 시험판 형식)은 v1로 옮긴다. 기록은 최근 90일·최대 6000개만 둔다.
import { DAYS_KEEP_MS, MAX_ENTRIES } from './limits';
import { DIAPERS, ML_MAX, NOTE_MAX, SLEEP_MAX, isKind, type BreastRun, type Diaper, type Entry, type Runs, type Side } from './model';
import { DAY, addDays } from './time';

export const STORE_KEY = 'agi-haru-girok.v1';
export const BACKUP_KEY = 'agi-haru-girok.backup';
export const VERSION = 1;
export const MAX_BABIES = 3;
export const NAME_MAX = 8;
export const DEFAULT_NAME = '아기';

export type Baby = { id: string; name: string };
export type Theme = 'auto' | 'dark' | 'light';
export type Prefs = { theme: Theme; formulaMl: number; pumpedMl: number };
export type Data = { v: 1; babies: Baby[]; cur: string; entries: Entry[]; runs: Record<string, Runs>; prefs: Prefs };

export const defaultPrefs = (): Prefs => ({ theme: 'auto', formulaMl: 100, pumpedMl: 80 });
export const emptyData = (): Data => ({ v: 1, babies: [{ id: 'b1', name: DEFAULT_NAME }], cur: 'b1', entries: [], runs: {}, prefs: defaultPrefs() });

type O = Record<string, unknown>;
const obj = (x: unknown): O | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : null);
const ID = /^[a-z][a-z0-9]{0,23}$/;
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const time = (x: unknown): x is number => num(x) && x > 0 && x < 8.64e15;
const isSide = (x: unknown): x is Side => x === 'L' || x === 'R';

/** 이름 다듬기: 줄바꿈·앞뒤 공백 없애고 8자까지 */
export const cleanName = (s: string) => Array.from(s.replace(/[\r\n\t]+/g, ' ').trim()).slice(0, NAME_MAX).join('');
/** 메모 다듬기: 줄바꿈은 띄어쓰기로, 60자까지 */
export const cleanNote = (s: string) => Array.from(s.replace(/[\r\n\t]+/g, ' ')).slice(0, NOTE_MAX).join('').trim();

function cleanBabies(x: unknown): Baby[] {
  if (!Array.isArray(x)) return [];
  const out: Baby[] = [];
  for (const raw of x) {
    const o = obj(raw);
    if (!o || typeof o.id !== 'string' || !ID.test(o.id) || out.some((b) => b.id === o.id)) continue;
    out.push({ id: o.id, name: (typeof o.name === 'string' && cleanName(o.name)) || DEFAULT_NAME });
    if (out.length >= MAX_BABIES) break;
  }
  return out;
}

/** 기록 하나 고치기. 못 쓰는 값이면 null */
export function cleanEntry(raw: unknown, babies: Set<string>): Entry | null {
  const o = obj(raw);
  if (!o || typeof o.id !== 'string' || !ID.test(o.id) || !isKind(o.kind) || !time(o.at)) return null;
  if (typeof o.baby !== 'string' || !babies.has(o.baby)) return null;
  const e: Entry = { id: o.id, baby: o.baby, kind: o.kind, at: Math.round(o.at) };
  const note = typeof o.note === 'string' ? cleanNote(o.note) : '';
  if (note) e.note = note;
  switch (o.kind) {
    case 'breast': {
      const l = num(o.l) && o.l > 0 ? Math.min(o.l, DAY) : 0;
      const r = num(o.r) && o.r > 0 ? Math.min(o.r, DAY) : 0;
      e.l = l;
      e.r = r;
      e.side = isSide(o.side) ? o.side : r > l ? 'R' : 'L';
      e.end = time(o.end) && o.end >= e.at ? Math.min(o.end, e.at + DAY) : e.at + l + r;
      break;
    }
    case 'formula':
    case 'pumped':
      if (!num(o.ml) || o.ml <= 0) return null;
      e.ml = Math.min(ML_MAX, Math.round(o.ml));
      break;
    case 'diaper':
      e.diaper = DIAPERS.includes(o.diaper as Diaper) ? (o.diaper as Diaper) : 'pee';
      break;
    case 'sleep':
      e.end = time(o.end) && o.end >= e.at ? Math.min(o.end, e.at + SLEEP_MAX) : e.at;
      break;
    case 'memo':
      if (!note) return null;
      break;
    default:
      break;
  }
  return e;
}

function cleanRuns(x: unknown, babies: Set<string>): Record<string, Runs> {
  const o = obj(x);
  const out: Record<string, Runs> = {};
  if (!o) return out;
  for (const [id, raw] of Object.entries(o)) {
    const r = obj(raw);
    if (!babies.has(id) || !r) continue;
    const runs: Runs = {};
    const s = obj(r.sleep);
    if (s && time(s.start)) runs.sleep = { start: s.start };
    const b = obj(r.breast);
    if (b && time(b.start)) {
      const cur = isSide(b.cur) ? b.cur : null;
      const br: BreastRun = {
        start: b.start,
        cur,
        curStart: cur && time(b.curStart) ? b.curStart : null,
        l: num(b.l) && b.l > 0 ? b.l : 0,
        r: num(b.r) && b.r > 0 ? b.r : 0,
        last: isSide(b.last) ? b.last : (cur ?? 'L'),
      };
      if (br.cur && br.curStart === null) br.cur = null;
      runs.breast = br;
    }
    if (runs.sleep || runs.breast) out[id] = runs;
  }
  return out;
}

function cleanPrefs(x: unknown): Prefs {
  const o = obj(x);
  const p = defaultPrefs();
  if (!o) return p;
  if (o.theme === 'dark' || o.theme === 'light' || o.theme === 'auto') p.theme = o.theme;
  if (num(o.formulaMl) && o.formulaMl >= 1 && o.formulaMl <= ML_MAX) p.formulaMl = Math.round(o.formulaMl);
  if (num(o.pumpedMl) && o.pumpedMl >= 1 && o.pumpedMl <= ML_MAX) p.pumpedMl = Math.round(o.pumpedMl);
  return p;
}

function cleanEntries(x: unknown, babies: Set<string>): Entry[] {
  if (!Array.isArray(x)) return [];
  const out: Entry[] = [];
  const seen = new Set<string>();
  for (const raw of x) {
    const e = cleanEntry(raw, babies);
    if (!e || seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e);
  }
  return out;
}

/** 오래된 기록 정리: 오늘 0시 기준 90일보다 오래된 것, 6000개를 넘는 오래된 것 */
export function prune(entries: Entry[], now: number): Entry[] {
  const from = addDays(now, -Math.round(DAYS_KEEP_MS / DAY));
  const kept = entries.filter((e) => (e.end ?? e.at) >= from);
  if (kept.length <= MAX_ENTRIES) return kept.length === entries.length ? entries : kept;
  return [...kept].sort((a, b) => b.at - a.at).slice(0, MAX_ENTRIES);
}

export type Restored = { data: Data; keep: string | null; migrated: boolean };

export function restore(raw: string | null, now: number): Restored {
  if (!raw) return { data: emptyData(), keep: null, migrated: false };
  let o: O | null;
  try {
    o = obj(JSON.parse(raw));
  } catch {
    return { data: emptyData(), keep: raw, migrated: false };
  }
  if (!o) return { data: emptyData(), keep: raw, migrated: false };
  if (o.v === undefined && Array.isArray(o.entries)) {
    // v0: { name?, entries: [{ id, kind, at, ... }] } — 아기 한 명, baby 칸 없음
    const name = (typeof o.name === 'string' && cleanName(o.name)) || DEFAULT_NAME;
    const ids = new Set(['b1']);
    const entries = cleanEntries(
      (o.entries as unknown[]).map((e) => (obj(e) ? { ...(e as O), baby: 'b1' } : e)),
      ids,
    );
    return { data: { ...emptyData(), babies: [{ id: 'b1', name }], entries: prune(entries, now) }, keep: raw, migrated: true };
  }
  if (o.v !== VERSION) return { data: emptyData(), keep: raw, migrated: false };
  let babies = cleanBabies(o.babies);
  if (!babies.length) babies = emptyData().babies;
  const ids = new Set(babies.map((b) => b.id));
  const cur = typeof o.cur === 'string' && ids.has(o.cur) ? o.cur : babies[0].id;
  return {
    data: { v: 1, babies, cur, entries: prune(cleanEntries(o.entries, ids), now), runs: cleanRuns(o.runs, ids), prefs: cleanPrefs(o.prefs) },
    keep: null,
    migrated: false,
  };
}

export const serialize = (d: Data) => JSON.stringify(d);

/** 새 id: 쓰지 않은 가장 작은 번호 */
export function newId(prefix: string, used: Iterable<string>): string {
  const set = new Set(used);
  for (let k = 1; ; k++) if (!set.has(`${prefix}${k}`)) return `${prefix}${k}`;
}

let seq = 0;
/** 기록 id: 시각 + 순번(같은 순간에 여러 개여도 겹치지 않게) */
export function entryId(now: number, used: { id: string }[]): string {
  const ids = new Set(used.map((e) => e.id));
  for (;;) {
    seq = (seq + 1) % 1296;
    const id = `e${Math.max(0, Math.floor(now)).toString(36)}${seq.toString(36)}`;
    if (!ids.has(id)) return id;
  }
}

/** 기록 더하기(정리 포함) */
export const addEntry = (d: Data, e: Entry, now: number): Data => ({ ...d, entries: prune([...d.entries, e], now) });
/** 기록 바꾸기 */
export const putEntry = (d: Data, e: Entry): Data => ({ ...d, entries: d.entries.map((x) => (x.id === e.id ? e : x)) });
/** 기록 지우기 */
export const dropEntry = (d: Data, id: string): Data => ({ ...d, entries: d.entries.filter((x) => x.id !== id) });

/** 아기 타이머 바꾸기(빈 것은 지움) */
export function setRuns(d: Data, baby: string, runs: Runs): Data {
  const next = { ...d.runs };
  if (runs.breast || runs.sleep) next[baby] = runs;
  else delete next[baby];
  return { ...d, runs: next };
}

/** 아기 더하기(최대 3명) */
export function addBaby(d: Data, name: string): Data {
  if (d.babies.length >= MAX_BABIES) return d;
  const id = newId('b', d.babies.map((b) => b.id));
  return { ...d, babies: [...d.babies, { id, name: cleanName(name) || `아기${d.babies.length + 1}` }], cur: id };
}

/** 아기 빼기(그 아기 기록·타이머도 함께). 한 명은 남긴다 */
export function removeBaby(d: Data, id: string): Data {
  if (d.babies.length <= 1 || !d.babies.some((b) => b.id === id)) return d;
  const babies = d.babies.filter((b) => b.id !== id);
  const runs = { ...d.runs };
  delete runs[id];
  return { ...d, babies, cur: d.cur === id ? babies[0].id : d.cur, entries: d.entries.filter((e) => e.baby !== id), runs };
}
