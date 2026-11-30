// 기기 안에만 저장하는 궁합 기록. 이름은 서버로 보내지 않는다.
import { NAME_MAX, NAME_MIN, relById, type RelId } from './match';
import { isSyllable } from './strokes';

export const MAX_HISTORY = 20;

export type Rec = { id: string; a: string; b: string; rel: RelId; pct: number; rev: number; at: number; fav: boolean };
export type Data = { v: 1; onboarded: boolean; history: Rec[]; lastRel: RelId; myName: string };
export const emptyData = (): Data => ({ v: 1, onboarded: false, history: [], lastRel: 'friend', myName: '' });

export const recId = (a: string, b: string, rel: RelId) => `${a}|${b}|${rel}`;

/** 20개를 넘으면 즐겨찾기가 아닌 오래된 기록부터 뺀다 */
function trim(list: Rec[]): Rec[] {
  const out = [...list];
  while (out.length > MAX_HISTORY) {
    let i = out.length - 1;
    while (i >= 0 && out[i].fav) i--;
    out.splice(i >= 0 ? i : out.length - 1, 1);
  }
  return out;
}

/** 새 궁합을 맨 위에. 같은 두 이름·관계면 겹치지 않고 위로 올린다(즐겨찾기는 그대로) */
export function addRecord(d: Data, r: Omit<Rec, 'id' | 'fav'>): Data {
  const id = recId(r.a, r.b, r.rel);
  const old = d.history.find((h) => h.id === id);
  const rec: Rec = { ...r, id, fav: old?.fav ?? false };
  return { ...d, history: trim([rec, ...d.history.filter((h) => h.id !== id)]), lastRel: r.rel, myName: r.a };
}
export const toggleFav = (d: Data, id: string): Data => ({ ...d, history: d.history.map((h) => (h.id === id ? { ...h, fav: !h.fav } : h)) });
export const removeRecord = (d: Data, id: string): Data => ({ ...d, history: d.history.filter((h) => h.id !== id) });
export const clearHistory = (d: Data): Data => ({ ...d, history: [] });

/** 즐겨찾기 먼저, 그다음 최근 순 */
export const sortedHistory = (d: Data) => [...d.history].sort((x, y) => Number(y.fav) - Number(x.fav) || y.at - x.at);

const okName = (s: unknown): s is string => {
  if (typeof s !== 'string') return false;
  const c = Array.from(s);
  return c.length >= NAME_MIN && c.length <= NAME_MAX && c.every(isSyllable);
};
const okPct = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 100;

export function restore(raw: string | null): Data {
  const base = emptyData();
  if (!raw) return base;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return base;
    const history: Rec[] = [];
    if (Array.isArray(o.history)) {
      for (const h of o.history as Record<string, unknown>[]) {
        if (!h || typeof h !== 'object' || !okName(h.a) || !okName(h.b) || !relById(h.rel as string) || !okPct(h.pct) || !okPct(h.rev)) continue;
        const rel = h.rel as RelId;
        const id = recId(h.a, h.b, rel);
        if (history.some((x) => x.id === id)) continue;
        history.push({ id, a: h.a, b: h.b, rel, pct: h.pct, rev: h.rev, at: typeof h.at === 'number' && Number.isFinite(h.at) ? h.at : 0, fav: h.fav === true });
      }
    }
    return {
      v: 1,
      onboarded: o.onboarded === true,
      history: trim(history),
      lastRel: relById(o.lastRel)?.id ?? 'friend',
      myName: okName(o.myName) ? o.myName : '',
    };
  } catch {
    return base;
  }
}
