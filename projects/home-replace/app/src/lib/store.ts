// 기기 안에만 저장(서버 없음). 저장 형식에는 버전(v)이 있고, 예전 형식은 옮겨(migrate) 읽는다.
// 모르는 버전·깨진 값은 덮어쓰기 전에 따로(backup 키) 보관해 잃지 않게 한다.
import { CATALOG, isIcon, isZone, type CatalogItem, type Unit } from './catalog';
import { addDays, addMonths, isDay } from './dates';
import { HISTORY_MAX, clampEvery, normalizeHistory, type Item } from './schedule';

export const STORE_KEY = 'gyoche-dallyeok.data';
export const BACKUP_KEY = 'gyoche-dallyeok.backup';
export const VERSION = 2;
export const NAME_MAX = 20;
export const MEMO_MAX = 100;
export const ITEMS_MAX = 60;

export type Data = {
  v: 2;
  items: Item[];
  /** 첫 사용 안내를 마쳤는지 */
  onboarded: boolean;
};

export const emptyData = (): Data => ({ v: 2, items: [], onboarded: false });

/** 이름: 앞뒤 공백·줄바꿈 정리, 최대 20자 */
export function cleanName(s: unknown): string {
  if (typeof s !== 'string') return '';
  return Array.from(s.replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('');
}
/** 메모: 한 줄 글만(링크로 바꾸지 않음), 줄바꿈은 ' · '로, 최대 100자 */
export function cleanMemo(s: unknown): string {
  if (typeof s !== 'string') return '';
  const lines = s.replace(/\r/g, '').split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  return Array.from(lines.join(' · ')).slice(0, MEMO_MAX).join('');
}

const isUnit = (u: unknown): u is Unit => u === 'day' || u === 'week' || u === 'month';

/** 저장된 항목 하나를 안전하게 읽기. 못 쓰는 값이면 null */
export function cleanItem(o: unknown, today: string): Item | null {
  if (!o || typeof o !== 'object') return null;
  const r = o as Record<string, unknown>;
  const name = cleanName(r.name);
  if (!name || typeof r.id !== 'string' || !r.id) return null;
  const unit: Unit = isUnit(r.unit) ? r.unit : 'month';
  const every = clampEvery(Number(r.every), unit);
  const hist = (Array.isArray(r.history) ? r.history : []).filter(isDay).filter((d) => d <= today);
  if (isDay(r.last) && r.last <= today) hist.push(r.last);
  const history = normalizeHistory(hist.length ? hist : [today]);
  const cat = typeof r.catalogId === 'string' ? CATALOG.find((c) => c.id === r.catalogId) : undefined;
  return {
    id: r.id.slice(0, 40),
    name,
    icon: isIcon(r.icon) ? r.icon : (cat?.icon ?? 'box'),
    zone: isZone(r.zone) ? r.zone : (cat?.zone ?? 'etc'),
    every,
    unit,
    last: history[0],
    history,
    memo: cleanMemo(r.memo),
    ...(cat ? { catalogId: cat.id } : {}),
  };
}

/**
 * v1(첫 시험판): 항목마다 주기를 날 수(cycleDays)로만, 마지막 교체일은 lastDone.
 * v2: 주기를 숫자+단위(every·unit)로 — 30의 배수는 달, 7의 배수는 주로 옮긴다.
 */
export function migrateV1(o: Record<string, unknown>): Record<string, unknown> {
  const items = Array.isArray(o.items) ? o.items : [];
  return {
    v: 2,
    onboarded: true,
    items: items.map((x) => {
      if (!x || typeof x !== 'object') return x;
      const r = x as Record<string, unknown>;
      const days = Math.max(1, Math.round(Number(r.cycleDays) || 30));
      const cyc = days % 30 === 0 ? { every: days / 30, unit: 'month' } : days % 7 === 0 ? { every: days / 7, unit: 'week' } : { every: days, unit: 'day' };
      const { cycleDays: _c, lastDone, ...rest } = r;
      return { ...rest, ...cyc, last: lastDone, history: Array.isArray(r.history) ? r.history : [lastDone] };
    }),
  };
}

export type Restored = { data: Data; keep: string | null; migrated: boolean };

export function restore(raw: string | null, today: string): Restored {
  const d = emptyData();
  if (!raw) return { data: d, keep: null, migrated: false };
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw);
  } catch {
    return { data: d, keep: raw, migrated: false };
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { data: d, keep: raw, migrated: false };
  let migrated = false;
  if (o.v === 1) {
    o = migrateV1(o);
    migrated = true;
  }
  if (o.v !== VERSION) return { data: d, keep: raw, migrated: false };
  const seen = new Set<string>();
  for (const x of Array.isArray(o.items) ? o.items : []) {
    const it = cleanItem(x, today);
    if (!it || seen.has(it.id) || d.items.length >= ITEMS_MAX) continue;
    seen.add(it.id);
    d.items.push(it);
  }
  d.onboarded = o.onboarded === true || d.items.length > 0;
  // 읽다가 버린 값이 있으면 원본도 보관
  const dropped = (Array.isArray(o.items) ? o.items.length : 0) !== d.items.length;
  return { data: d, keep: migrated || dropped ? raw : null, migrated };
}

export const serialize = (d: Data) => JSON.stringify(d);

let seq = 0;
/** 새 항목 id(기기 안에서만 겹치지 않으면 된다) */
export function newId(now: number = Date.now()): string {
  seq = (seq + 1) % 1296;
  return `i${now.toString(36)}${seq.toString(36).padStart(2, '0')}`;
}

export { HISTORY_MAX };

/** 목록에서 고른 항목으로 새 항목 만들기 */
export function itemFromCatalog(c: CatalogItem, last: string, id: string): Item {
  return { id, name: c.name, icon: c.icon, zone: c.zone, every: c.every, unit: c.unit, last, history: [last], memo: '', catalogId: c.id };
}

/** 첫 안내의 '마지막으로 바꾼 때' 고르기 */
export const AGO = [
  { id: 'today', label: '오늘' },
  { id: 'w1', label: '1주 전' },
  { id: 'm1', label: '1달 전' },
  { id: 'm3', label: '3달 전' },
  { id: 'm6', label: '6달 전' },
] as const;
export type Ago = (typeof AGO)[number]['id'];
export function agoDay(today: string, a: Ago): string {
  if (a === 'w1') return addDays(today, -7);
  if (a === 'm1') return addMonths(today, -1);
  if (a === 'm3') return addMonths(today, -3);
  if (a === 'm6') return addMonths(today, -6);
  return today;
}
