// 메트로놈 계산(소리·화면과 떨어진 순수 함수). 테스트: metro.test.ts
export const BPM_MIN = 30;
export const BPM_MAX = 250;
export const SONG_MAX = 50;
export const NAME_MAX = 20;
export const PRACTICE_DAYS = 60;

export type Sub = 1 | 2 | 3 | 4;
export const SUBS: [Sub, string][] = [
  [1, '없음'],
  [2, '8분'],
  [3, '셋잇단'],
  [4, '16분'],
];
export type Unit = 4 | 8;
export type Meter = { beats: number; unit: Unit };
export const METERS: Meter[] = [
  { beats: 2, unit: 4 },
  { beats: 3, unit: 4 },
  { beats: 4, unit: 4 },
  { beats: 5, unit: 4 },
  { beats: 6, unit: 8 },
  { beats: 7, unit: 8 },
];
export const BEATS_MIN = 1;
export const BEATS_MAX = 12;
export type SoundId = 'wood' | 'beep' | 'soft';
export const SOUNDS: [SoundId, string][] = [
  ['wood', '나무 딸깍'],
  ['beep', '삑'],
  ['soft', '부드러운 톡'],
];

export type Trainer = { on: boolean; bars: number; step: number; target: number };
export type Song = { id: string; name: string; bpm: number; beats: number; unit: Unit; sub: Sub; best: number; updated: number };
export type Data = {
  v: 1;
  bpm: number;
  beats: number;
  unit: Unit;
  sub: Sub;
  sound: SoundId;
  volume: number;
  accent: boolean;
  flash: boolean;
  trainer: Trainer;
  songs: Song[];
  /** 연습한 초. 키는 한국 날짜 'YYYY-MM-DD' */
  practice: Record<string, number>;
  /** 지금 불러온 곡 */
  cur: string | null;
};

export const emptyData = (): Data => ({
  v: 1,
  bpm: 100,
  beats: 4,
  unit: 4,
  sub: 1,
  sound: 'wood',
  volume: 0.8,
  accent: true,
  flash: true,
  trainer: { on: false, bars: 4, step: 2, target: 120 },
  songs: [],
  practice: {},
  cur: null,
});

const int = (n: number) => Math.round(Number.isFinite(n) ? n : 0);
export const clampBpm = (n: number): number => Math.min(BPM_MAX, Math.max(BPM_MIN, int(n) || BPM_MIN));
export const clampBeats = (n: number): number => Math.min(BEATS_MAX, Math.max(BEATS_MIN, int(n) || BEATS_MIN));

/** 빠르기 이름(대략적인 범위) */
export function tempoName(bpm: number): { ko: string; it: string } {
  const b = clampBpm(bpm);
  if (b < 60) return { ko: '아주 느리게', it: '라르고' };
  if (b < 76) return { ko: '느리게', it: '아다지오' };
  if (b < 108) return { ko: '걷는 빠르기로', it: '안단테' };
  if (b < 120) return { ko: '보통 빠르게', it: '모데라토' };
  if (b < 168) return { ko: '빠르게', it: '알레그로' };
  return { ko: '아주 빠르게', it: '프레스토' };
}

/** 소리 한 칸 사이 간격(초). 쪼개기 n이면 한 박을 n칸으로 */
export const stepSec = (bpm: number, sub: Sub): number => 60 / clampBpm(bpm) / sub;

/** 칸 번호(0부터)로 소리 종류: 마디 첫 박 / 박 / 쪼갠 칸 */
export type TickKind = 'accent' | 'beat' | 'sub';
export function tickKind(tick: number, beats: number, sub: Sub, accent: boolean): TickKind {
  const perBar = beats * sub;
  const inBar = ((tick % perBar) + perBar) % perBar;
  if (inBar % sub !== 0) return 'sub';
  return inBar === 0 && accent && beats > 1 ? 'accent' : 'beat';
}
/** 칸 번호 → 지금 몇 번째 박(0부터) */
export const beatOf = (tick: number, beats: number, sub: Sub): number => Math.floor((((tick % (beats * sub)) + beats * sub) % (beats * sub)) / sub);
/** 칸 번호 → 마디가 막 끝났는지(다음 칸이 새 마디 첫 칸) */
export const barDone = (tick: number, beats: number, sub: Sub): boolean => (tick + 1) % (beats * sub) === 0;

/** 탭 시각(ms) 목록 → BPM. 2초 넘게 쉰 앞쪽 탭은 버리고, 최근 8번까지 평균. 2번 미만이면 null */
export function tapBpm(times: number[]): number | null {
  const t = times.slice(-9);
  let start = 0;
  for (let i = 1; i < t.length; i++) if (t[i] - t[i - 1] > 2000 || t[i] <= t[i - 1]) start = i;
  const use = t.slice(start);
  if (use.length < 2) return null;
  const avg = (use[use.length - 1] - use[0]) / (use.length - 1);
  return clampBpm(60000 / avg);
}

/** 점점 빠르게: 지금까지 끝난 마디 수가 bars의 배수가 되면 step만큼 올림(목표에서 멈춤) */
export function trainerBpm(bpm: number, barsDone: number, tr: Trainer): number {
  if (!tr.on || barsDone <= 0 || barsDone % tr.bars !== 0) return bpm;
  const target = clampBpm(tr.target);
  if (bpm >= target) return bpm;
  return Math.min(target, clampBpm(bpm + tr.step));
}
export const cleanTrainer = (o: unknown, base: Trainer): Trainer => {
  if (!o || typeof o !== 'object') return base;
  const x = o as Record<string, unknown>;
  const n = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
  return { on: x.on === true, bars: n(x.bars, 1, 16, base.bars), step: n(x.step, 1, 10, base.step), target: n(x.target, BPM_MIN, BPM_MAX, base.target) };
};

export const meterLabel = (beats: number, unit: Unit): string => `${beats}/${unit}`;

/** 곡 이름 다듬기 */
export function cleanName(s: string): string {
  return Array.from(s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trimStart()).slice(0, NAME_MAX).join('');
}
let seq = 0;
export const newId = (now: number = Date.now()): string => `s${now.toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

export function makeSong(d: Data, name: string, now: number): Song {
  return { id: newId(now), name: cleanName(name).trim() || '이름 없는 곡', bpm: d.bpm, beats: d.beats, unit: d.unit, sub: d.sub, best: d.bpm, updated: now };
}
/** 곡을 연습하며 올린 최고 빠르기 기록 */
export const bumpBest = (songs: Song[], id: string | null, bpm: number): Song[] => (id ? songs.map((s) => (s.id === id && bpm > s.best ? { ...s, best: bpm } : s)) : songs);

// ───── 날짜(한국 시간) ─────
const KST = 9 * 3600 * 1000;
export function kstKey(ms: number): string {
  const d = new Date(ms + KST);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
const keyNo = (k: string) => Math.floor(Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))) / 86400000);

/** 연습 시간 더하기 + 오래된 날 정리 */
export function addPractice(p: Record<string, number>, key: string, sec: number): Record<string, number> {
  const out: Record<string, number> = {};
  const today = keyNo(key);
  for (const [k, v] of Object.entries(p)) if (today - keyNo(k) < PRACTICE_DAYS) out[k] = v;
  if (sec > 0) out[key] = Math.min(86400, (out[key] ?? 0) + sec);
  return out;
}
/** '1시간 5분' · '12분' · '40초' · '0분' */
export function fmtDur(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return s === 0 ? '0분' : `${s}초`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}시간${m ? ` ${m}분` : ''}` : `${m}분`;
}
/** 최근 7일(오늘 포함) 연습 초 */
export function last7(p: Record<string, number>, now: number): { key: string; sec: number }[] {
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const key = kstKey(now - i * 86400000);
    out.push({ key, sec: p[key] ?? 0 });
  }
  return out;
}

// ───── 저장 복원 ─────
const isKey = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);
function cleanSong(o: unknown, now: number): Song | null {
  if (!o || typeof o !== 'object') return null;
  const x = o as Record<string, unknown>;
  if (typeof x.id !== 'string' || !x.id || x.id.length > 40) return null;
  if (typeof x.bpm !== 'number' || !Number.isFinite(x.bpm)) return null;
  const bpm = clampBpm(x.bpm);
  const unit: Unit = x.unit === 8 ? 8 : 4;
  const sub = ([1, 2, 3, 4] as const).find((n) => n === x.sub) ?? 1;
  const beats = typeof x.beats === 'number' ? clampBeats(x.beats) : 4;
  const best = typeof x.best === 'number' && Number.isFinite(x.best) ? Math.max(bpm, clampBpm(x.best)) : bpm;
  const name = typeof x.name === 'string' ? cleanName(x.name).trim() : '';
  const updated = typeof x.updated === 'number' && x.updated > 0 ? Math.min(x.updated, now + 60000) : now;
  return { id: x.id, name: name || '이름 없는 곡', bpm, beats, unit, sub, best, updated };
}

export type Restored = { data: Data; broken: boolean };
export function restore(raw: string | null, now: number = Date.now()): Restored {
  const d = emptyData();
  if (!raw) return { data: d, broken: false };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) return { data: d, broken: true };
    if (typeof o.bpm === 'number') d.bpm = clampBpm(o.bpm);
    if (typeof o.beats === 'number') d.beats = clampBeats(o.beats);
    d.unit = o.unit === 8 ? 8 : 4;
    d.sub = ([1, 2, 3, 4] as const).find((n) => n === o.sub) ?? 1;
    d.sound = SOUNDS.some(([id]) => id === o.sound) ? o.sound : 'wood';
    if (typeof o.volume === 'number' && Number.isFinite(o.volume)) d.volume = Math.min(1, Math.max(0.1, o.volume));
    d.accent = o.accent !== false;
    d.flash = o.flash !== false;
    d.trainer = cleanTrainer(o.trainer, d.trainer);
    const seen = new Set<string>();
    if (Array.isArray(o.songs))
      for (const s of o.songs) {
        const c = cleanSong(s, now);
        if (!c || seen.has(c.id)) continue;
        seen.add(c.id);
        d.songs.push(c);
        if (d.songs.length >= SONG_MAX) break;
      }
    d.cur = typeof o.cur === 'string' && seen.has(o.cur) ? o.cur : null;
    if (o.practice && typeof o.practice === 'object')
      for (const [k, v] of Object.entries(o.practice as Record<string, unknown>)) if (isKey(k) && typeof v === 'number' && v > 0 && Number.isFinite(v)) d.practice[k] = Math.min(86400, Math.floor(v));
    d.practice = addPractice(d.practice, kstKey(now), 0);
    return { data: d, broken: false };
  } catch {
    return { data: d, broken: true };
  }
}
export const serialize = (d: Data): string => JSON.stringify(d);
