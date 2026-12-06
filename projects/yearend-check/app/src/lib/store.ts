// 기기 안에만 저장하는 값(서버 없음): 해마다 체크한 항목, 두 계산기에 넣은 숫자.
// 저장 형식에는 버전(v)이 있다. 모르는 버전·깨진 값은 덮어쓰기 전에 따로 보관(backup)해 잃지 않게 한다.
import { ITEM_IDS } from './checklist';
import { digitsOnly } from './money';
import type { BaseMode } from './withholding';

export const STORE_KEY = 'yeonmal-check.v1';
export const BACKUP_KEY = 'yeonmal-check.backup';
export const VERSION = 1;

export type Data = {
  v: 1;
  /** '2026' → 체크한 항목 id */
  checks: Record<string, string[]>;
  /** 원천징수 비교 입력(숫자만 담은 글) */
  wh: { decided: string; base: string; mode: BaseMode };
  /** 카드 25% 입력 */
  card: { salary: string; spent: string };
};

export const emptyData = (): Data => ({ v: 1, checks: {}, wh: { decided: '', base: '', mode: 'month' }, card: { salary: '', spent: '' } });

const IDS = new Set<string>(ITEM_IDS);
const str = (o: unknown) => (typeof o === 'string' ? digitsOnly(o) : '');

export type Restored = { data: Data; keep: string | null };

export function restore(raw: string | null): Restored {
  const d = emptyData();
  if (!raw) return { data: d, keep: null };
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw);
  } catch {
    return { data: d, keep: raw };
  }
  if (!o || typeof o !== 'object' || o.v !== VERSION) return { data: d, keep: raw };
  if (o.checks && typeof o.checks === 'object') {
    for (const [y, list] of Object.entries(o.checks as Record<string, unknown>)) {
      if (!/^20\d\d$/.test(y) || !Array.isArray(list)) continue;
      const ids = ITEM_IDS.filter((id) => list.includes(id));
      if (ids.length) d.checks[y] = ids;
    }
  }
  const wh = (o.wh && typeof o.wh === 'object' ? o.wh : {}) as Record<string, unknown>;
  d.wh = { decided: str(wh.decided), base: str(wh.base), mode: wh.mode === 'year' ? 'year' : 'month' };
  const card = (o.card && typeof o.card === 'object' ? o.card : {}) as Record<string, unknown>;
  d.card = { salary: str(card.salary), spent: str(card.spent) };
  return { data: d, keep: null };
}

export const serialize = (d: Data) => JSON.stringify(d);
/** 저장된 체크가 목록에 있는 id인지 */
export const isItemId = (id: string) => IDS.has(id);
