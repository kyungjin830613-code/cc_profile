// 기기 안 저장(토스 Storage 또는 localStorage). 서버로 보내지 않는다.
import { INGREDIENT, UNIT, type UnitId } from './ingredients';
import { MAX_LINES, MAX_SERVINGS } from './scale';

export const STORE_KEY = 'cook-measure.v1';
export const BACKUP_KEY = 'cook-measure.backup';
export const MAX_FAVS = 30;
export const TEXT_MAX = 2000;

export type Conv = { ing: string; amount: string; unit: UnitId };
export type Fav = Conv & { id: string; at: number };
export type Recipe = { title: string; from: number; to: number; text: string };
export type Data = { v: 1; last: Conv; favs: Fav[]; recipe: Recipe; introDone: boolean };

export const emptyData = (): Data => ({
  v: 1,
  last: { ing: 'sugar', amount: '1', unit: 'cup' },
  favs: [],
  recipe: { title: '', from: 2, to: 4, text: '' },
  introDone: false,
});

const isUnit = (u: unknown): u is UnitId => typeof u === 'string' && u in UNIT;
const cut = (s: unknown, n: number) => (typeof s === 'string' ? Array.from(s).slice(0, n).join('') : '');
const servings = (n: unknown, d: number) => (typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= MAX_SERVINGS ? Math.round(n) : d);

function cleanConv(c: unknown): Conv | null {
  if (!c || typeof c !== 'object') return null;
  const o = c as Record<string, unknown>;
  if (typeof o.ing !== 'string' || !INGREDIENT[o.ing] || !isUnit(o.unit)) return null;
  return { ing: o.ing, amount: cut(o.amount, 12), unit: o.unit };
}

/** 저장 글 → 데이터. 읽지 못하면 빈 데이터 + keep(원본 보관용) */
export function restore(raw: string | null): { data: Data; keep?: string } {
  const d = emptyData();
  if (!raw) return { data: d };
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) throw new Error('bad');
  } catch {
    return { data: d, keep: raw };
  }
  const last = cleanConv(o.last) ?? d.last;
  const favs: Fav[] = [];
  if (Array.isArray(o.favs)) {
    for (const f of o.favs) {
      const c = cleanConv(f);
      const ff = f as Record<string, unknown>;
      if (!c || typeof ff.id !== 'string') continue;
      if (favs.some((x) => x.id === ff.id)) continue;
      favs.push({ ...c, id: ff.id, at: typeof ff.at === 'number' ? ff.at : 0 });
      if (favs.length >= MAX_FAVS) break;
    }
  }
  const r = (o.recipe ?? {}) as Record<string, unknown>;
  const text = cut(r.text, TEXT_MAX).split('\n').slice(0, MAX_LINES).join('\n');
  const recipe: Recipe = { title: cut(r.title, 20), from: servings(r.from, 2), to: servings(r.to, 4), text };
  return { data: { v: 1, last, favs, recipe, introDone: o.introDone === true } };
}

export const serialize = (d: Data): string => JSON.stringify(d);

export const sameConv = (a: Conv, b: Conv) => a.ing === b.ing && a.unit === b.unit && a.amount.trim() === b.amount.trim();

/** 즐겨찾기 추가(같은 것은 맨 위로), 최대 30개 */
export function addFav(d: Data, c: Conv, id: string, at: number): Data {
  const rest = d.favs.filter((f) => !sameConv(f, c));
  return { ...d, favs: [{ ...c, amount: c.amount.trim(), id, at }, ...rest].slice(0, MAX_FAVS) };
}

export const removeFav = (d: Data, id: string): Data => ({ ...d, favs: d.favs.filter((f) => f.id !== id) });

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
