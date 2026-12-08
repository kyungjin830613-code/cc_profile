// 기기 안에만 저장하는 값(서버 없음): 지금 쓰는 비교 칸, 종류별 비교 기준, 최근 비교 기록(20개).
// 저장 형식에는 버전(v)이 있다. 모르는 버전·깨진 값은 덮어쓰기 전에 따로 보관(backup)해 잃지 않게 한다.
// v0(버전 표시 없이 items 배열만 있던 형식)은 v1로 옮긴다.
import { MAX_ITEMS, MAX_NM, MAX_PACKS, NAME_MAX, PROMO_KINDS, blankItem, compare, type ItemInput, type PromoKind } from './compare';
import { isFamily, isUnit, type Family } from './units';

export const STORE_KEY = 'danga-bigyo.v1';
export const BACKUP_KEY = 'danga-bigyo.backup';
export const VERSION = 1;
export const MAX_HISTORY = 20;
/** 입력칸 글 길이 한도 */
export const FIELD_MAX = 14;

export type Rec = { id: string; at: number; items: ItemInput[]; bases: Partial<Record<Family, string>> };
export type Data = { v: 1; items: ItemInput[]; bases: Partial<Record<Family, string>>; history: Rec[] };

export const freshItems = (): ItemInput[] => [blankItem('i1'), blankItem('i2')];
export const emptyData = (): Data => ({ v: 1, items: freshItems(), bases: {}, history: [] });

type O = Record<string, unknown>;
const obj = (x: unknown): O | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : null);
const ID = /^[a-z][a-z0-9]{0,19}$/i;
const str = (x: unknown, max = FIELD_MAX) => (typeof x === 'string' ? Array.from(x).slice(0, max).join('') : '');

/** 이름 다듬기: 줄바꿈·앞뒤 공백 없애고 8자까지 */
export const cleanName = (s: string) => Array.from(s.replace(/[\r\n\t]+/g, ' ')).slice(0, NAME_MAX).join('');

function cleanItems(x: unknown): ItemInput[] {
  if (!Array.isArray(x)) return [];
  const seen = new Set<string>();
  const out: ItemInput[] = [];
  for (const raw of x) {
    const o = obj(raw);
    if (!o || out.length >= MAX_ITEMS) continue;
    let id = typeof o.id === 'string' && ID.test(o.id) && !seen.has(o.id) ? o.id : '';
    for (let k = out.length + 1; !id; k++) if (!seen.has(`i${k}`)) id = `i${k}`;
    seen.add(id);
    const packs = typeof o.packs === 'number' && Number.isInteger(o.packs) && o.packs >= 1 && o.packs <= MAX_PACKS ? o.packs : 1;
    out.push({
      id,
      name: cleanName(str(o.name, NAME_MAX * 2)),
      price: str(o.price),
      amount: str(o.amount),
      unit: isUnit(o.unit) ? o.unit : 'g',
      packs,
      promo: PROMO_KINDS.includes(o.promo as PromoKind) ? (o.promo as PromoKind) : 'none',
      n: str(o.n, String(MAX_NM).length + 2),
      m: str(o.m, String(MAX_NM).length + 2),
      off: str(o.off),
    });
  }
  return out;
}

function cleanBases(x: unknown): Partial<Record<Family, string>> {
  const o = obj(x);
  const out: Partial<Record<Family, string>> = {};
  if (!o) return out;
  for (const [k, v] of Object.entries(o)) if (isFamily(k) && typeof v === 'string' && v.length <= 8) out[k] = v;
  return out;
}

function cleanHistory(x: unknown): Rec[] {
  if (!Array.isArray(x)) return [];
  const out: Rec[] = [];
  const seen = new Set<string>();
  for (const raw of x) {
    const o = obj(raw);
    if (!o || typeof o.id !== 'string' || !ID.test(o.id) || seen.has(o.id)) continue;
    if (typeof o.at !== 'number' || !Number.isFinite(o.at) || o.at <= 0) continue;
    const items = cleanItems(o.items);
    if (items.length < 2) continue;
    seen.add(o.id);
    out.push({ id: o.id, at: o.at, items, bases: cleanBases(o.bases) });
    if (out.length >= MAX_HISTORY) break;
  }
  return out;
}

/** 비교 칸이 2개보다 적으면 빈 칸을 채운다 */
function atLeastTwo(items: ItemInput[]): ItemInput[] {
  const out = [...items];
  for (let k = 1; out.length < 2; k++) if (!out.some((it) => it.id === `i${k}`)) out.push(blankItem(`i${k}`, out[0]?.unit ?? 'g'));
  return out;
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
  if (o.v === undefined && Array.isArray(o.items)) {
    // v0: { items: [...] } 만 있던 시험판 형식
    return { data: { v: 1, items: atLeastTwo(cleanItems(o.items)), bases: {}, history: [] }, keep: raw, migrated: true };
  }
  if (o.v !== VERSION) return { data: emptyData(), keep: raw, migrated: false };
  return { data: { v: 1, items: atLeastTwo(cleanItems(o.items)), bases: cleanBases(o.bases), history: cleanHistory(o.history) }, keep: null, migrated: false };
}

export const serialize = (d: Data) => JSON.stringify(d);

/** 같은 비교인지 보는 열쇠(id·이름 공백 차이는 무시) */
export const signature = (items: ItemInput[]) =>
  JSON.stringify(items.map((it) => [it.name.trim(), it.price.replace(/[\s,]/g, ''), it.amount.trim(), it.unit, it.packs, it.promo, it.n.trim(), it.m.trim(), it.off.trim()]));

/**
 * 지금 비교를 기록에 남긴다. 비교가 되는 것(2개 이상, 같은 단위 종류)만 남기고,
 * 맨 위 기록과 같으면 시간만 새로 바꾼다. 20개를 넘으면 오래된 것부터 지운다.
 */
export function addHistory(d: Data, at: number, id: string): { data: Data; added: boolean } {
  const r = compare(d.items, d.bases);
  if (r.kind !== 'ok') return { data: d, added: false };
  // 빈 칸은 빼고 남긴다
  const items = d.items.filter((it) => it.price.trim() || it.amount.trim() || it.name.trim());
  const sig = signature(items);
  const top = d.history[0];
  if (top && signature(top.items) === sig) {
    return { data: { ...d, history: [{ ...top, at, bases: { ...d.bases } }, ...d.history.slice(1)] }, added: false };
  }
  const rec: Rec = { id, at, items: items.map((it) => ({ ...it })), bases: { ...d.bases } };
  return { data: { ...d, history: [rec, ...d.history].slice(0, MAX_HISTORY) }, added: true };
}

/** 새 id: 쓰지 않은 가장 작은 번호 */
export function newId(prefix: string, used: Iterable<string>): string {
  const set = new Set(used);
  for (let k = 1; ; k++) if (!set.has(`${prefix}${k}`)) return `${prefix}${k}`;
}

/** 기록을 다시 열 때: 칸 id를 새로 매긴다(2개보다 적으면 빈 칸 더함) */
export function fromRecord(rec: Rec): Pick<Data, 'items' | 'bases'> {
  return { items: atLeastTwo(rec.items.map((it, i) => ({ ...it, id: `i${i + 1}` }))), bases: { ...rec.bases } };
}
