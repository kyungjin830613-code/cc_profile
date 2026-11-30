// 장보기 목록·예산·지난 가격·장보기 기록·단골·템플릿. 저장은 기기 안에만.
import { CORNER_IDS, cornerOf, isCorner, type CornerId } from './dict';
import type { Parsed } from './parse';

export type Item = { id: string; name: string; corner: CornerId; qty: number; unit: string; memo: string; price: number; checked: boolean };
/** 템플릿·지난 목록·공유에 쓰는 가벼운 품목(가격·메모 없음) */
export type Lite = { name: string; corner: CornerId; qty: number; unit: string };
export type Template = { id: string; name: string; items: Lite[] };
export type Trip = { day: string; amount: number; count: number; corners: Partial<Record<CornerId, number>>; names: string[] };

export type Data = {
  v: 1;
  onboarded: boolean;
  items: Item[];
  order: CornerId[];
  budget: number;
  /** 품목별 지난번 1개(단위)당 가격 */
  prices: Record<string, number>;
  /** 품목별 산 횟수(단골 Top 10) */
  freq: Record<string, number>;
  /** 사전에 없는 품목의 코너·단위 기억 */
  known: Record<string, { corner: CornerId; unit: string }>;
  last: Lite[];
  templates: Template[];
  trips: Trip[];
  hideNames: boolean;
};

export const MAX_ITEMS = 100;
export const MAX_TEMPLATES = 10;
export const MAX_TRIPS = 200;

export const emptyData = (): Data => ({ v: 1, onboarded: false, items: [], order: [...CORNER_IDS], budget: 0, prices: {}, freq: {}, known: {}, last: [], templates: [], trips: [], hideNames: true });

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const pad = (n: number) => String(n).padStart(2, '0');
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function prettyDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${m}월 ${d}일 ${'일월화수목금토'[new Date(y, m - 1, d).getDay()]}요일`;
}
export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

// ── 코너 순서 ──
/** 저장된 순서를 바로잡는다: 모르는 코너·중복은 빼고, 빠진 코너는 기본 순서대로 뒤에 */
export function normalizeOrder(order: unknown): CornerId[] {
  const out: CornerId[] = [];
  if (Array.isArray(order)) for (const c of order) if (isCorner(c) && !out.includes(c)) out.push(c);
  for (const c of CORNER_IDS) if (!out.includes(c)) out.push(c);
  return out;
}
export function moveCorner(order: CornerId[], id: CornerId, dir: -1 | 1): CornerId[] {
  const o = normalizeOrder(order);
  const i = o.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= o.length) return o;
  [o[i], o[j]] = [o[j], o[i]];
  return o;
}

export type Section = { corner: CornerId; label: string; items: Item[]; done: number };
/** 코너별로 묶어 동선 순서대로. 코너 안에서는 안 담은 것 먼저(넣은 순서), 담은 것은 아래로 */
export function sections(items: Item[], order: CornerId[]): Section[] {
  return normalizeOrder(order)
    .map((corner) => {
      const list = items.filter((i) => i.corner === corner);
      const sorted = [...list.filter((i) => !i.checked), ...list.filter((i) => i.checked)];
      return { corner, label: cornerOf(corner).label, items: sorted, done: list.filter((i) => i.checked).length };
    })
    .filter((s) => s.items.length > 0);
}

// ── 목록 ──
const same = (a: { name: string; unit: string }, b: { name: string; unit: string }) => a.name === b.name && a.unit === b.unit;

/** 담기: 같은 이름·단위의 안 담은 품목이 있으면 수량을 더하고, 없으면 새로(지난 가격 자동 채움). 최대 100개 */
export function addItems(data: Data, entries: (Parsed | Lite)[]): Data {
  const items = data.items.map((i) => ({ ...i }));
  const known = { ...data.known };
  for (const e of entries) {
    const name = e.name.trim().slice(0, 20);
    if (!name) continue;
    const qty = e.qty > 0 ? Math.min(e.qty, 999) : 1;
    const memo = 'memo' in e ? e.memo : '';
    const hit = items.find((i) => !i.checked && same(i, { name, unit: e.unit }));
    if (hit) {
      hit.qty = Math.min(999, Math.round((hit.qty + qty) * 10) / 10);
      if (memo && !hit.memo) hit.memo = memo;
      continue;
    }
    if (items.length >= MAX_ITEMS) break;
    items.push({ id: newId(), name, corner: e.corner, qty, unit: e.unit || '개', memo, price: data.prices[name] ?? 0, checked: false });
    if (e.corner !== 'etc') known[name] = { corner: e.corner, unit: e.unit || '개' };
  }
  return { ...data, items, known };
}

export const toggleItem = (data: Data, id: string): Data => ({ ...data, items: data.items.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)) });
export const removeItem = (data: Data, id: string): Data => ({ ...data, items: data.items.filter((i) => i.id !== id) });
export const allChecked = (items: Item[]) => items.length > 0 && items.every((i) => i.checked);
export const progress = (items: Item[]) => ({ done: items.filter((i) => i.checked).length, total: items.length });

/** 품목 고치기. 가격을 넣으면 '지난 가격'으로 기억 */
export function updateItem(data: Data, id: string, patch: Partial<Omit<Item, 'id'>>): Data {
  let prices = data.prices;
  let known = data.known;
  const items = data.items.map((i) => {
    if (i.id !== id) return i;
    const next = { ...i, ...patch, qty: patch.qty !== undefined ? Math.max(0.5, Math.min(999, patch.qty)) : i.qty, price: patch.price !== undefined ? Math.max(0, Math.min(10_000_000, Math.round(patch.price))) : i.price };
    if (patch.price !== undefined && next.price > 0) prices = { ...prices, [next.name]: next.price };
    if (patch.corner && patch.corner !== 'etc') known = { ...known, [next.name]: { corner: patch.corner, unit: next.unit } };
    return next;
  });
  return { ...data, items, prices, known };
}

// ── 예산 ──
export type Budget = { expected: number; inCart: number; priced: number; unpriced: number; budget: number; ratio: number; over: number };
/** 예상 합계 = 가격 넣은 품목의 (1개당 가격 × 수량). 담은 것 합계도 따로 */
export function budgetOf(items: Item[], budget: number): Budget {
  const line = (i: Item) => Math.round(i.price * i.qty);
  const priced = items.filter((i) => i.price > 0);
  const expected = priced.reduce((a, i) => a + line(i), 0);
  const inCart = priced.filter((i) => i.checked).reduce((a, i) => a + line(i), 0);
  return { expected, inCart, priced: priced.length, unpriced: items.length - priced.length, budget, ratio: budget > 0 ? expected / budget : 0, over: budget > 0 ? Math.max(0, expected - budget) : 0 };
}

// ── 장보기 끝 ──
/**
 * 장보기를 마친다: 담은 품목(하나도 안 담았으면 전체)으로 기록을 남기고
 * 산 횟수·지난 목록·지난 가격을 갱신, 담은 것은 목록에서 지운다(안 담은 것은 다음에).
 */
export function finishTrip(data: Data, day: string, amount: number): Data {
  const bought = data.items.some((i) => i.checked) ? data.items.filter((i) => i.checked) : data.items;
  if (!bought.length) return data;
  const freq = { ...data.freq };
  const prices = { ...data.prices };
  const corners: Partial<Record<CornerId, number>> = {};
  for (const i of bought) {
    freq[i.name] = (freq[i.name] ?? 0) + 1;
    if (i.price > 0) prices[i.name] = i.price;
    corners[i.corner] = (corners[i.corner] ?? 0) + 1;
  }
  const trip: Trip = { day, amount: Math.max(0, Math.round(amount)), count: bought.length, corners, names: bought.map((i) => i.name).slice(0, 30) };
  const ids = new Set(bought.map((i) => i.id));
  return {
    ...data,
    freq,
    prices,
    last: bought.map(toLite).slice(0, 50),
    trips: [...data.trips, trip].slice(-MAX_TRIPS),
    items: data.items.filter((i) => !ids.has(i.id)),
  };
}
export const toLite = (i: Item | Lite): Lite => ({ name: i.name, corner: i.corner, qty: i.qty, unit: i.unit });

// ── 단골 ──
/** 많이 산 순 Top n(같으면 가나다) */
export function topFavorites(freq: Record<string, number>, n = 10): { name: string; count: number }[] {
  return Object.entries(freq)
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
    .slice(0, n)
    .map(([name, count]) => ({ name, count }));
}

// ── 템플릿 ──
export function saveTemplate(data: Data, name: string, items: (Item | Lite)[]): Data {
  const nm = name.trim().slice(0, 12);
  if (!nm || !items.length) return data;
  const lite = items.map(toLite).slice(0, 50);
  const exist = data.templates.find((t) => t.name === nm);
  if (exist) return { ...data, templates: data.templates.map((t) => (t.id === exist.id ? { ...t, items: lite } : t)) };
  if (data.templates.length >= MAX_TEMPLATES) return data;
  return { ...data, templates: [...data.templates, { id: newId(), name: nm, items: lite }] };
}
export const deleteTemplate = (data: Data, id: string): Data => ({ ...data, templates: data.templates.filter((t) => t.id !== id) });

// ── 월 집계 ──
export const monthKey = (day: string) => day.slice(0, 7);
export function prevMonthKey(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
}
export type MonthStats = { month: number; key: string; count: number; total: number; items: number; prevTotal: number | null; diff: number | null; corners: { corner: CornerId; label: string; color: string; n: number; ratio: number }[]; top: string[] };
/** 이번 달 장보기 n회·n원·지난달보다 n원 + 많이 산 코너·품목 */
export function monthStats(trips: Trip[], today: string): MonthStats {
  const key = monthKey(today);
  const mine = trips.filter((t) => monthKey(t.day) === key);
  const prev = trips.filter((t) => monthKey(t.day) === prevMonthKey(key));
  const total = mine.reduce((a, t) => a + t.amount, 0);
  const prevTotal = prev.length ? prev.reduce((a, t) => a + t.amount, 0) : null;
  const cn: Partial<Record<CornerId, number>> = {};
  const nn: Record<string, number> = {};
  for (const t of mine) {
    for (const [c, n] of Object.entries(t.corners)) cn[c as CornerId] = (cn[c as CornerId] ?? 0) + (n ?? 0);
    for (const nm of t.names) nn[nm] = (nn[nm] ?? 0) + 1;
  }
  const items = Object.values(cn).reduce((a, n) => a + (n ?? 0), 0);
  const corners = (Object.entries(cn) as [CornerId, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1] || CORNER_IDS.indexOf(a[0]) - CORNER_IDS.indexOf(b[0]))
    .map(([corner, n]) => ({ corner, label: cornerOf(corner).label, color: cornerOf(corner).color, n, ratio: items ? n / items : 0 }));
  const top = Object.entries(nn)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
    .slice(0, 6)
    .map(([n]) => n);
  return { month: Number(key.slice(5)), key, count: mine.length, total, items, prevTotal, diff: prevTotal === null ? null : total - prevTotal, corners, top };
}
export function diffLine(diff: number | null): string {
  if (diff === null) return '지난달 기록이 없어요';
  if (diff === 0) return '지난달과 같아요';
  return `지난달보다 ${won(Math.abs(diff))} ${diff < 0 ? '덜 썼어요' : '더 썼어요'}`;
}

// ── 저장 복원 ──
const num = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
function lite(o: unknown): Lite | null {
  const x = o as Partial<Lite> | null;
  const name = str(x?.name, 20);
  if (!name) return null;
  return { name, corner: isCorner(x?.corner) ? x.corner : 'etc', qty: num(x?.qty, 0.5, 999, 1), unit: str(x?.unit, 4) || '개' };
}
function numMap(o: unknown, max: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o as Record<string, unknown>)) if (k && typeof v === 'number' && v > 0 && Number.isFinite(v)) out[k.slice(0, 20)] = Math.min(max, Math.round(v));
  return out;
}

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return d;
    d.onboarded = o.onboarded === true;
    d.hideNames = o.hideNames !== false;
    d.budget = Math.round(num(o.budget, 0, 100_000_000, 0));
    d.order = normalizeOrder(o.order);
    d.prices = numMap(o.prices, 10_000_000);
    d.freq = numMap(o.freq, 100_000);
    if (o.known && typeof o.known === 'object')
      for (const [k, v] of Object.entries(o.known as Record<string, { corner?: unknown; unit?: unknown }>)) if (k && v && isCorner(v.corner)) d.known[k.slice(0, 20)] = { corner: v.corner, unit: str(v.unit, 4) || '개' };
    if (Array.isArray(o.items))
      for (const it of o.items as Partial<Item>[]) {
        const l = lite(it);
        if (!l || d.items.length >= MAX_ITEMS) continue;
        d.items.push({ ...l, id: str(it.id, 40) || newId(), memo: str(it.memo, 30), price: Math.round(num(it.price, 0, 10_000_000, 0)), checked: it.checked === true });
      }
    if (Array.isArray(o.last)) d.last = (o.last as unknown[]).map(lite).filter((x): x is Lite => !!x).slice(0, 50);
    if (Array.isArray(o.templates))
      for (const t of o.templates as Partial<Template>[]) {
        const name = str(t?.name, 12);
        const items = Array.isArray(t?.items) ? (t.items as unknown[]).map(lite).filter((x): x is Lite => !!x).slice(0, 50) : [];
        if (name && items.length && d.templates.length < MAX_TEMPLATES) d.templates.push({ id: str(t.id, 40) || newId(), name, items });
      }
    if (Array.isArray(o.trips))
      for (const t of o.trips as Partial<Trip>[]) {
        if (!t || typeof t.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.day)) continue;
        const corners: Partial<Record<CornerId, number>> = {};
        if (t.corners && typeof t.corners === 'object') for (const [c, n] of Object.entries(t.corners)) if (isCorner(c) && typeof n === 'number' && n > 0) corners[c] = Math.round(n);
        d.trips.push({ day: t.day, amount: Math.round(num(t.amount, 0, 100_000_000, 0)), count: Math.round(num(t.count, 0, 999, 0)), corners, names: Array.isArray(t.names) ? t.names.map((n) => str(n, 20)).filter(Boolean).slice(0, 30) : [] });
      }
    d.trips = d.trips.slice(-MAX_TRIPS);
  } catch {
    return emptyData();
  }
  return d;
}
