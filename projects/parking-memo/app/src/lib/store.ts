// 기기 안에만 저장(서버 없음): 지금 주차 중인 곳, 최근 기록 20개, 자주 가는 곳 10곳.
// 저장 형식에는 버전(v)이 있다. 모르는 버전·깨진 값은 덮어쓰기 전에 따로 보관(backup)해 잃지 않게 한다.
import { MIN_DIGITS, WON_DIGITS, digitsOnly, emptyFee, type FeeInput } from './fee';
import { LEN, MAX_PRESETS, MAX_RECORDS, clip, type Preset, type Rec, type Spot } from './spot';
import { parseHHMM } from './time';

export const STORE_KEY = 'jucha-memo.v1';
export const BACKUP_KEY = 'jucha-memo.backup';
export const VERSION = 1;

export type Data = { v: 1; current: Spot | null; records: Rec[]; presets: Preset[] };

export const emptyData = (): Data => ({ v: 1, current: null, records: [], presets: [] });

type O = Record<string, unknown>;
const obj = (x: unknown): O | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : null);
const str = (x: unknown, max: number) => (typeof x === 'string' ? clip(x, max) : '');
const time = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 946_684_800_000 && x < 4_102_444_800_000 ? x : null);

export function readFee(x: unknown): FeeInput {
  const o = obj(x);
  const f = emptyFee();
  if (!o) return f;
  const d = (k: keyof FeeInput, max: number) => (typeof o[k] === 'string' ? digitsOnly(o[k] as string, max) : '');
  f.freeMin = d('freeMin', MIN_DIGITS);
  f.baseMin = d('baseMin', MIN_DIGITS);
  f.unitMin = d('unitMin', MIN_DIGITS);
  f.baseFee = d('baseFee', WON_DIGITS);
  f.unitFee = d('unitFee', WON_DIGITS);
  f.dayMax = d('dayMax', WON_DIGITS);
  f.freeMode = o.freeMode === 'deduct' ? 'deduct' : 'grace';
  return f;
}

export function readSpot(x: unknown): Spot | null {
  const o = obj(x);
  if (!o) return null;
  const parkedAt = time(o.parkedAt);
  if (parkedAt === null || typeof o.id !== 'string' || !o.id) return null;
  const exit = typeof o.exit === 'string' && parseHHMM(o.exit) ? o.exit.trim() : '';
  return {
    id: o.id.slice(0, 24),
    parkedAt,
    place: str(o.place, LEN.place),
    floor: str(o.floor, LEN.floor),
    zone: str(o.zone, LEN.zone),
    memo: str(o.memo, LEN.memo),
    exit,
    fee: readFee(o.fee),
  };
}

function readRec(x: unknown): Rec | null {
  const s = readSpot(x);
  const o = obj(x);
  if (!s || !o) return null;
  const endedAt = time(o.endedAt);
  if (endedAt === null || endedAt < s.parkedAt) return null;
  const minutes = typeof o.minutes === 'number' && Number.isFinite(o.minutes) && o.minutes >= 0 ? Math.floor(o.minutes) : Math.floor((endedAt - s.parkedAt) / 60_000);
  const feeWon = typeof o.feeWon === 'number' && Number.isFinite(o.feeWon) && o.feeWon >= 0 ? Math.round(o.feeWon) : null;
  return { ...s, endedAt, minutes, feeWon };
}

function readPreset(x: unknown): Preset | null {
  const o = obj(x);
  if (!o || typeof o.id !== 'string') return null;
  const place = str(o.place, LEN.place).trim();
  if (!place) return null;
  return { id: o.id.slice(0, 24), place, floor: str(o.floor, LEN.floor), fee: readFee(o.fee) };
}

export type Restored = { data: Data; keep: string | null };

export function restore(raw: string | null): Restored {
  const d = emptyData();
  if (!raw) return { data: d, keep: null };
  let o: O | null;
  try {
    o = obj(JSON.parse(raw));
  } catch {
    return { data: d, keep: raw };
  }
  if (!o || o.v !== VERSION) return { data: d, keep: raw };
  d.current = readSpot(o.current);
  const seen = new Set<string>();
  const uniq = <T extends { id: string }>(x: T | null): x is T => !!x && !seen.has(x.id) && !!seen.add(x.id);
  d.records = (Array.isArray(o.records) ? o.records.map(readRec) : []).filter(uniq).slice(0, MAX_RECORDS);
  seen.clear();
  d.presets = (Array.isArray(o.presets) ? o.presets.map(readPreset) : []).filter(uniq).slice(0, MAX_PRESETS);
  return { data: d, keep: null };
}

export const serialize = (d: Data) => JSON.stringify(d);
