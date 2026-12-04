// 기기 안에만 저장하는 값(서버 없음): 이사 정보, 체크한 일, 직접 추가한 일, 숨긴 일.
// 주소는 묻지도 저장하지도 않는다.
import { OFFSET_MAX, OFFSET_MIN, TEMPLATES, cleanTitle, type CustomItem, type House, type Pack, type Profile, type Tenure } from './checklist';
import { isDay } from './dates';

export const STORE_KEY = 'isa-checklist-dday.v1';
export const CUSTOM_MAX = 50;

export type Data = {
  v: 1;
  profile: Profile | null;
  /** 할 일 id → 체크한 날(KST) */
  done: Record<string, string>;
  custom: CustomItem[];
  /** 숨긴 기본 할 일 id */
  hidden: string[];
};

export const emptyData = (): Data => ({ v: 1, profile: null, done: {}, custom: [], hidden: [] });

const HOUSES: House[] = ['oneroom', 'apt'];
const PACKS: Pack[] = ['full', 'half', 'basic'];
const TENURES: Tenure[] = ['lease', 'own'];
const TEMPLATE_IDS = new Set(TEMPLATES.map((t) => t.id));

function restoreProfile(o: unknown): Profile | null {
  if (!o || typeof o !== 'object') return null;
  const p = o as Record<string, unknown>;
  if (!isDay(p.moveDate) || !HOUSES.includes(p.house as House) || !PACKS.includes(p.pack as Pack) || !TENURES.includes(p.tenure as Tenure)) return null;
  return { moveDate: p.moveDate, house: p.house as House, pack: p.pack as Pack, tenure: p.tenure as Tenure };
}

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) return d;
    d.profile = restoreProfile(o.profile);
    const ids = new Set<string>();
    if (Array.isArray(o.custom)) {
      for (const c of o.custom) {
        if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !c.id.startsWith('c-') || ids.has(c.id)) continue;
        const title = typeof c.title === 'string' ? cleanTitle(c.title) : '';
        const off = Number(c.offset);
        if (!title || !Number.isInteger(off) || off < OFFSET_MIN || off > OFFSET_MAX) continue;
        ids.add(c.id);
        d.custom.push({ id: c.id, title, offset: off });
        if (d.custom.length >= CUSTOM_MAX) break;
      }
    }
    if (o.done && typeof o.done === 'object') {
      for (const [k, v] of Object.entries(o.done as Record<string, unknown>)) {
        if ((TEMPLATE_IDS.has(k) || ids.has(k)) && isDay(v)) d.done[k] = v;
      }
    }
    if (Array.isArray(o.hidden)) d.hidden = [...new Set((o.hidden as unknown[]).filter((x): x is string => typeof x === 'string' && TEMPLATE_IDS.has(x)))];
  } catch {
    return emptyData();
  }
  return d;
}

export const serialize = (d: Data) => JSON.stringify(d);

export const newCustomId = (now: number, rnd: number) => `c-${now.toString(36)}-${Math.floor(rnd * 1e6).toString(36)}`;
