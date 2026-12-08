// 기기 안에만 저장하는 값(서버 없음): 차(3대까지), 주유 기록, 정비 메모, 예상 비용 계산 거리.
// 저장 형식에는 버전(v)이 있다. 모르는 버전·깨진 값은 덮어쓰기 전에 따로 보관(backup)해 잃지 않게 한다.
// v0(버전 표시 없이 entries 배열만 있던 시험판 형식)은 v1로 옮긴다(차 '우리 차' 하나에 담음).
import { isDate } from './dates';
import { LIMITS, cleanMemo, isFuel, type Entry, type Fuel } from './fuel';
import { EVERY_MAX, KIND_MAX, MAINT_MAX, type Maint } from './maint';

export const STORE_KEY = 'juyu-yeonbi.v1';
export const BACKUP_KEY = 'juyu-yeonbi.backup';
export const VERSION = 1;
export const MAX_CARS = 3;
export const MAX_ENTRIES = 3000;
export const CAR_NAME_MAX = 8;

export type Car = { id: string; name: string; fuel: Fuel };
export type Data = { v: 1; cars: Car[]; cur: string | null; entries: Entry[]; maint: Maint[]; seq: number; plan: string };

export const emptyData = (): Data => ({ v: 1, cars: [], cur: null, entries: [], maint: [], seq: 0, plan: '' });

type O = Record<string, unknown>;
const obj = (x: unknown): O | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : null);
const ID = /^[a-z][a-z0-9]{0,19}$/i;
const num = (x: unknown, min: number, max: number, minOk = true): number | null => (typeof x === 'number' && Number.isFinite(x) && (minOk ? x >= min : x > min) && x <= max ? x : null);

/** 차 이름 다듬기: 줄바꿈·앞뒤 공백 없애고 8자까지 */
export const cleanCarName = (s: string) => Array.from(s.replace(/[\r\n\t]+/g, ' ')).slice(0, CAR_NAME_MAX).join('');

function cleanCars(x: unknown): Car[] {
  if (!Array.isArray(x)) return [];
  const out: Car[] = [];
  const seen = new Set<string>();
  for (const raw of x) {
    const o = obj(raw);
    if (!o || out.length >= MAX_CARS || typeof o.id !== 'string' || !ID.test(o.id) || seen.has(o.id)) continue;
    seen.add(o.id);
    const name = cleanCarName(typeof o.name === 'string' ? o.name : '').trim() || `차 ${out.length + 1}`;
    out.push({ id: o.id, name, fuel: isFuel(o.fuel) ? o.fuel : 'gas' });
  }
  return out;
}

/** 기록 한 줄 고치기. 쓸 수 없으면 null */
export function cleanEntry(x: unknown, cars: Set<string>): Entry | null {
  const o = obj(x);
  if (!o || typeof o.id !== 'string' || !ID.test(o.id) || typeof o.car !== 'string' || !cars.has(o.car) || !isDate(o.date)) return null;
  const odo = num(o.odo, 0, LIMITS.odo, false);
  const trip = odo === null ? num(o.trip, 0, LIMITS.trip, false) : null;
  if (odo === null && trip === null) return null;
  let qty = num(o.qty, 0, LIMITS.qty, false);
  let cost = num(o.cost, 0, LIMITS.cost);
  let unit = num(o.unit, 0, LIMITS.unit);
  // 셋 중 하나가 깨졌으면 나머지 둘로 다시 계산
  if (qty === null && cost !== null && unit) qty = Math.round((cost / unit) * 100) / 100;
  if (cost === null && qty !== null && unit !== null) cost = Math.round(qty * unit);
  if (unit === null && qty && cost !== null) unit = Math.round((cost / qty) * 10) / 10;
  if (qty === null || !(qty > 0) || qty > LIMITS.qty || cost === null || unit === null) return null;
  return {
    id: o.id,
    car: o.car,
    date: o.date,
    odo,
    trip,
    qty,
    cost,
    unit,
    full: o.full !== false,
    missed: o.missed === true,
    fuel: isFuel(o.fuel) ? o.fuel : 'gas',
    memo: cleanMemo(typeof o.memo === 'string' ? o.memo : ''),
    n: typeof o.n === 'number' && Number.isFinite(o.n) ? o.n : 0,
  };
}

function cleanEntries(x: unknown, cars: Set<string>): Entry[] {
  if (!Array.isArray(x)) return [];
  const out: Entry[] = [];
  const seen = new Set<string>();
  for (const raw of x) {
    const e = cleanEntry(raw, cars);
    if (!e || seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e);
    if (out.length >= MAX_ENTRIES) break;
  }
  return out;
}

function cleanMaint(x: unknown, cars: Set<string>): Maint[] {
  if (!Array.isArray(x)) return [];
  const out: Maint[] = [];
  const seen = new Set<string>();
  for (const raw of x) {
    const o = obj(raw);
    if (!o || typeof o.id !== 'string' || !ID.test(o.id) || seen.has(o.id) || typeof o.car !== 'string' || !cars.has(o.car)) continue;
    const kind = typeof o.kind === 'string' ? Array.from(o.kind.replace(/[\r\n\t]+/g, ' ')).slice(0, KIND_MAX).join('').trim() : '';
    const kmv = num(o.km, 0, LIMITS.odo);
    if (!kind || kmv === null || !isDate(o.date)) continue;
    seen.add(o.id);
    out.push({ id: o.id, car: o.car, kind, km: kmv, date: o.date, every: num(o.every, 0, EVERY_MAX, false), memo: cleanMemo(typeof o.memo === 'string' ? o.memo : '') });
    if (out.length >= MAINT_MAX) break;
  }
  return out;
}

/** 저장된 기록이 쓰는 가장 큰 번호(새 id·순서가 겹치지 않게) */
function maxSeq(d: Pick<Data, 'entries' | 'maint' | 'cars'>): number {
  let m = 0;
  for (const id of [...d.entries.map((e) => e.id), ...d.maint.map((x) => x.id), ...d.cars.map((c) => c.id)]) {
    const k = Number(id.replace(/^[a-z]+/i, ''));
    if (Number.isFinite(k)) m = Math.max(m, k);
  }
  for (const e of d.entries) m = Math.max(m, e.n);
  return m;
}

export type Restored = { data: Data; keep: string | null; migrated: boolean };

export function restore(raw: string | null): Restored {
  if (!raw) return { data: emptyData(), keep: null, migrated: false };
  let o: O | null;
  try {
    o = obj(JSON.parse(raw));
  } catch {
    return { data: emptyData(), keep: raw, migrated: false };
  }
  if (!o) return { data: emptyData(), keep: raw, migrated: false };
  if (o.v === undefined && Array.isArray(o.entries)) {
    // v0: { entries: [{ date, odo, liters, price, full }] } 차 구분 없던 시험판
    const cars: Car[] = [{ id: 'c1', name: '우리 차', fuel: 'gas' }];
    const set = new Set(['c1']);
    const list = (o.entries as unknown[]).map((r, i) => {
      const x = obj(r) ?? {};
      return { id: `e${i + 1}`, car: 'c1', date: x.date, odo: x.odo, trip: null, qty: x.liters, cost: x.price, unit: typeof x.liters === 'number' && typeof x.price === 'number' && x.liters > 0 ? Math.round((x.price / x.liters) * 10) / 10 : null, full: x.full, fuel: 'gas', memo: x.memo, n: i + 1 };
    });
    const entries = cleanEntries(list, set);
    const d: Data = { v: 1, cars, cur: 'c1', entries, maint: [], seq: 0, plan: '' };
    d.seq = maxSeq(d);
    return { data: d, keep: raw, migrated: true };
  }
  if (o.v !== VERSION) return { data: emptyData(), keep: raw, migrated: false };
  const cars = cleanCars(o.cars);
  const set = new Set(cars.map((c) => c.id));
  const entries = cleanEntries(o.entries, set);
  const maint = cleanMaint(o.maint, set);
  const cur = typeof o.cur === 'string' && set.has(o.cur) ? o.cur : (cars[0]?.id ?? null);
  const plan = typeof o.plan === 'string' ? o.plan.slice(0, 8) : '';
  const d: Data = { v: 1, cars, cur, entries, maint, seq: 0, plan };
  const seq = typeof o.seq === 'number' && Number.isFinite(o.seq) ? o.seq : 0;
  d.seq = Math.max(seq, maxSeq(d));
  // 고쳐서 읽은 부분이 있으면(줄이 빠짐) 원본을 남겨 둔다
  const lost = (Array.isArray(o.entries) && o.entries.length !== entries.length) || (Array.isArray(o.cars) && o.cars.length !== cars.length);
  return { data: d, keep: lost ? raw : null, migrated: false };
}

export const serialize = (d: Data) => JSON.stringify(d);

/** 차 더하기(3대까지). 새 차가 지금 차가 된다 */
export function addCar(d: Data, name: string, fuel: Fuel): Data {
  if (d.cars.length >= MAX_CARS) return d;
  const seq = d.seq + 1;
  const id = `c${seq}`;
  const nm = cleanCarName(name).trim() || `차 ${d.cars.length + 1}`;
  return { ...d, seq, cars: [...d.cars, { id, name: nm, fuel }], cur: id };
}

/** 차 지우기: 그 차의 기록·정비 메모도 함께 */
export function removeCar(d: Data, id: string): Data {
  const cars = d.cars.filter((c) => c.id !== id);
  return { ...d, cars, cur: d.cur === id ? (cars[0]?.id ?? null) : d.cur, entries: d.entries.filter((e) => e.car !== id), maint: d.maint.filter((m) => m.car !== id) };
}

/** 기록 넣기/고치기. 새 기록이면 id·순서를 새로 매긴다 */
export function upsertEntry(d: Data, e: Entry): Data {
  if (d.entries.some((x) => x.id === e.id)) return { ...d, entries: d.entries.map((x) => (x.id === e.id ? e : x)) };
  if (d.entries.length >= MAX_ENTRIES) return d;
  return { ...d, seq: Math.max(d.seq, e.n), entries: [...d.entries, e] };
}
