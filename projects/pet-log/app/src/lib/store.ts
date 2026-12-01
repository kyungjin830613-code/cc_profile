// 기록 저장(기기 안에만): 반려동물 여러 마리·오늘 체크·누가 했는지·일정·몸무게.
import { type Kind, type Size } from './age';
import { addDays, diffDays, isDay, weekOf, WEEK_LABELS } from './date';

export const MAX_PETS = 5;
export const MAX_MEDS = 5;
export const MAX_FAMILY = 6;
export const MAX_EVENTS = 60;
export const NAME_MAX = 10;
export const PET_COLORS = ['#f2b36b', '#9a7b62', '#c9c3bb', '#3f3a40', '#e8d3a6'];

export type Pet = {
  id: string;
  name: string;
  kind: Kind;
  size?: Size; // 강아지만
  birth: string; // 생일(모르면 대략 나이로 짐작한 날)
  birthKnown: boolean;
  since: string; // 우리 집에 온 날
  color: number; // PET_COLORS 번호
  meds: string[]; // 사용자가 직접 붙인 이름만
};

export type Entry = { id: string; item: string; at: string; by?: string; min?: number };
export type EventKind = 'vaccine' | 'groom' | 'bath' | 'vet' | 'etc';
export type PetEvent = { id: string; petId: string; kind: EventKind; title: string; day: string };

export type Data = {
  v: 1;
  onboarded: boolean;
  pets: Pet[];
  current: string;
  family: string[];
  by: string; // 지금 체크하는 사람('' = 선택 안 함)
  logs: Record<string, Record<string, Entry[]>>; // petId → day → 기록
  events: PetEvent[];
  weights: Record<string, Record<string, number>>; // petId → day → kg
  cardName: boolean; // 공유 카드에 이름 보이기(기본은 가림, 사용자가 켜야 보임)
};

export const emptyData = (): Data => ({ v: 1, onboarded: false, pets: [], current: '', family: [], by: '', logs: {}, events: [], weights: {}, cardName: false });

// ── 체크 항목 ──
export type ItemType = 'count' | 'toggle' | 'minutes';
export type ItemDef = { id: string; label: string; type: ItemType; icon: string };
export const BASE_ITEMS: ItemDef[] = [
  { id: 'meal', label: '밥', type: 'count', icon: 'bowl' },
  { id: 'water', label: '물', type: 'toggle', icon: 'drop' },
  { id: 'walk', label: '산책', type: 'minutes', icon: 'leash' },
  { id: 'snack', label: '간식', type: 'count', icon: 'bone' },
  { id: 'poop', label: '배변', type: 'count', icon: 'pad' },
  { id: 'teeth', label: '양치', type: 'toggle', icon: 'brush' },
];
export const WALK_CHOICES = [10, 20, 30, 45, 60];
export const walkLabel = (kind: Kind) => (kind === 'cat' ? '놀이' : '산책');

/** 이 아이의 체크 항목(약은 사용자가 만든 이름만) */
export function itemsFor(pet: Pet): ItemDef[] {
  return [
    ...BASE_ITEMS.map((it) => (it.id === 'walk' ? { ...it, label: walkLabel(pet.kind) } : it)),
    ...pet.meds.map((m) => ({ id: `med:${m}`, label: m, type: 'toggle' as const, icon: 'pill' })),
  ];
}

/** 도장 기준(하루 기본 챙김): 밥·물, 강아지는 산책까지 */
export const coreItems = (kind: Kind) => (kind === 'dog' ? ['meal', 'water', 'walk'] : ['meal', 'water']);

export type Summary = { count: Record<string, number>; walkMin: number; by: Record<string, number> };
export function summarize(entries: Entry[]): Summary {
  const count: Record<string, number> = {};
  const by: Record<string, number> = {};
  let walkMin = 0;
  for (const e of entries) {
    count[e.item] = (count[e.item] ?? 0) + 1;
    if (e.item === 'walk') walkMin += e.min ?? 0;
    if (e.by) by[e.by] = (by[e.by] ?? 0) + 1;
  }
  return { count, walkMin, by };
}

export const isDone = (entries: Entry[], kind: Kind) => {
  const c = summarize(entries).count;
  return coreItems(kind).every((i) => (c[i] ?? 0) > 0);
};

export const entriesOf = (data: Data, petId: string, day: string): Entry[] => data.logs[petId]?.[day] ?? [];

let seq = 0;
export const newId = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

/** 체크 하나 더하기. 같은 날 기록은 그날 키 아래에만 쌓이므로 날짜가 바뀌면 자연히 빈 체크로 시작한다 */
export function addEntry(data: Data, petId: string, day: string, e: Omit<Entry, 'id'> & { id?: string }): Data {
  if (!data.pets.some((p) => p.id === petId)) return data;
  const entry: Entry = { id: e.id ?? newId('e'), item: e.item, at: e.at };
  if (e.by) entry.by = e.by;
  if (e.item === 'walk') entry.min = Math.max(1, Math.min(600, Math.round(e.min ?? 0)));
  const petLogs = data.logs[petId] ?? {};
  return { ...data, logs: { ...data.logs, [petId]: { ...petLogs, [day]: [...(petLogs[day] ?? []), entry] } } };
}

export function removeEntry(data: Data, petId: string, day: string, id: string): Data {
  const list = entriesOf(data, petId, day);
  if (!list.some((e) => e.id === id)) return data;
  const next = list.filter((e) => e.id !== id);
  const petLogs = { ...(data.logs[petId] ?? {}) };
  if (next.length) petLogs[day] = next;
  else delete petLogs[day];
  return { ...data, logs: { ...data.logs, [petId]: petLogs } };
}

/** 켜고 끄는 항목(물·양치·약): 있으면 지우고, 없으면 더한다 */
export function toggleItem(data: Data, petId: string, day: string, item: string, at: string, by?: string): Data {
  const found = entriesOf(data, petId, day).find((e) => e.item === item);
  return found ? removeEntry(data, petId, day, found.id) : addEntry(data, petId, day, { item, at, by });
}

// ── 반려동물 ──
export type PetInput = Omit<Pet, 'id' | 'meds'> & { id?: string; meds?: string[] };

export const cleanName = (s: string, max = NAME_MAX) => s.replace(/\s+/g, ' ').trim().slice(0, max);
export function cleanMeds(list: string[]): string[] {
  const out: string[] = [];
  for (const m of list) {
    const n = cleanName(m, 12);
    if (n && !out.includes(n) && out.length < MAX_MEDS) out.push(n);
  }
  return out;
}

function makePet(p: PetInput, id: string): Pet | null {
  const name = cleanName(p.name);
  if (!name || !isDay(p.birth) || !isDay(p.since)) return null;
  const pet: Pet = { id, name, kind: p.kind, birth: p.birth, birthKnown: p.birthKnown, since: p.since, color: Math.abs(Math.round(p.color)) % PET_COLORS.length, meds: cleanMeds(p.meds ?? []) };
  if (p.kind === 'dog') pet.size = p.size ?? 'small';
  return pet;
}

/** 새로 등록(최대 5마리). 등록한 아이로 바로 바뀐다 */
export function addPet(data: Data, p: PetInput): Data {
  if (data.pets.length >= MAX_PETS) return data;
  const pet = makePet(p, p.id ?? newId('p'));
  if (!pet) return data;
  return { ...data, pets: [...data.pets, pet], current: pet.id };
}

export function updatePet(data: Data, id: string, p: PetInput): Data {
  const old = data.pets.find((x) => x.id === id);
  if (!old) return data;
  const pet = makePet({ ...p, meds: p.meds ?? old.meds }, id);
  if (!pet) return data;
  return { ...data, pets: data.pets.map((x) => (x.id === id ? pet : x)) };
}

/** 지우기: 그 아이의 체크·일정·몸무게도 함께 지운다 */
export function removePet(data: Data, id: string): Data {
  if (!data.pets.some((p) => p.id === id)) return data;
  const pets = data.pets.filter((p) => p.id !== id);
  const logs = { ...data.logs };
  delete logs[id];
  const weights = { ...data.weights };
  delete weights[id];
  return { ...data, pets, logs, weights, events: data.events.filter((e) => e.petId !== id), current: data.current === id ? (pets[0]?.id ?? '') : data.current };
}

export const switchPet = (data: Data, id: string): Data => (data.pets.some((p) => p.id === id) ? { ...data, current: id } : data);
export const currentPet = (data: Data): Pet | undefined => data.pets.find((p) => p.id === data.current) ?? data.pets[0];

// ── 가족(누가 했는지) ──
export function addFamily(data: Data, name: string): Data {
  const n = cleanName(name, 6);
  if (!n || data.family.includes(n) || data.family.length >= MAX_FAMILY) return data;
  return { ...data, family: [...data.family, n] };
}
export const removeFamily = (data: Data, name: string): Data => ({ ...data, family: data.family.filter((f) => f !== name), by: data.by === name ? '' : data.by });

// ── 일정 ──
export const EVENT_KINDS: { id: EventKind; label: string }[] = [
  { id: 'vaccine', label: '예방접종' },
  { id: 'groom', label: '미용' },
  { id: 'bath', label: '목욕' },
  { id: 'vet', label: '병원 예약' },
  { id: 'etc', label: '기타' },
];
export const eventLabel = (k: EventKind) => EVENT_KINDS.find((e) => e.id === k)?.label ?? '기타';

export function addEvent(data: Data, e: Omit<PetEvent, 'id'> & { id?: string }): Data {
  if (!data.pets.some((p) => p.id === e.petId) || !isDay(e.day) || data.events.length >= MAX_EVENTS) return data;
  const title = cleanName(e.title, 16) || eventLabel(e.kind);
  return { ...data, events: [...data.events, { id: e.id ?? newId('v'), petId: e.petId, kind: e.kind, title, day: e.day }] };
}
export const removeEvent = (data: Data, id: string): Data => ({ ...data, events: data.events.filter((e) => e.id !== id) });

export type EventRow = PetEvent & { dday: number };
/** 다가오는 일정은 가까운 순, 지난 일정은 최근 순 */
export function eventRows(data: Data, petId: string | null, today: string): { upcoming: EventRow[]; past: EventRow[] } {
  const rows = data.events.filter((e) => !petId || e.petId === petId).map((e) => ({ ...e, dday: diffDays(today, e.day) }));
  const byTitle = (a: EventRow, b: EventRow) => a.title.localeCompare(b.title, 'ko');
  return {
    upcoming: rows.filter((r) => r.dday >= 0).sort((a, b) => a.dday - b.dday || byTitle(a, b)),
    past: rows.filter((r) => r.dday < 0).sort((a, b) => b.dday - a.dday || byTitle(a, b)),
  };
}

// ── 몸무게(판정 없이 숫자만) ──
export function setWeight(data: Data, petId: string, day: string, kg: number): Data {
  if (!data.pets.some((p) => p.id === petId) || !isDay(day) || !Number.isFinite(kg) || kg <= 0 || kg > 150) return data;
  const v = Math.round(kg * 100) / 100;
  return { ...data, weights: { ...data.weights, [petId]: { ...(data.weights[petId] ?? {}), [day]: v } } };
}
export function removeWeight(data: Data, petId: string, day: string): Data {
  const w = { ...(data.weights[petId] ?? {}) };
  delete w[day];
  return { ...data, weights: { ...data.weights, [petId]: w } };
}
export const weightSeries = (data: Data, petId: string) =>
  Object.entries(data.weights[petId] ?? {})
    .map(([day, kg]) => ({ day, kg }))
    .sort((a, b) => (a.day < b.day ? -1 : 1));

// ── 주간 돌아보기 ──
export type DayStamp = { day: string; label: string; done: boolean; isToday: boolean; future: boolean; walkMin: number; n: number };
export type Week = { days: DayStamp[]; doneDays: number; walkMin: number; walkCount: number; count: Record<string, number>; by: Record<string, number>; total: number };

export function weekSummary(data: Data, pet: Pet, today: string): Week {
  const count: Record<string, number> = {};
  const by: Record<string, number> = {};
  let walkMin = 0;
  let total = 0;
  const days = weekOf(today).map((day, i) => {
    const list = entriesOf(data, pet.id, day);
    const s = summarize(list);
    for (const [k, v] of Object.entries(s.count)) count[k] = (count[k] ?? 0) + v;
    for (const [k, v] of Object.entries(s.by)) by[k] = (by[k] ?? 0) + v;
    walkMin += s.walkMin;
    total += list.length;
    return { day, label: WEEK_LABELS[i], done: isDone(list, pet.kind), isToday: day === today, future: day > today, walkMin: s.walkMin, n: list.length };
  });
  return { days, doneDays: days.filter((d) => d.done).length, walkMin, walkCount: count.walk ?? 0, count, by, total };
}

/** 오늘(아직이면 어제)까지 도장이 이어진 날 수 */
export function streak(data: Data, pet: Pet, today: string): number {
  let cur = isDone(entriesOf(data, pet.id, today), pet.kind) ? today : addDays(today, -1);
  let n = 0;
  while (isDone(entriesOf(data, pet.id, cur), pet.kind) && n < 3650) {
    n++;
    cur = addDays(cur, -1);
  }
  return n;
}

export const fmtMin = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}시간${min % 60 ? ` ${min % 60}분` : ''}` : `${min}분`);

// ── 저장 복원: 깨졌거나 모르는 값은 버린다 ──
const KINDS: Kind[] = ['dog', 'cat', 'other'];
const SIZES: Size[] = ['small', 'medium', 'large'];
const EKINDS = EVENT_KINDS.map((e) => e.id);

export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || Array.isArray(o)) return d;
    d.onboarded = o.onboarded === true;
    d.cardName = o.cardName === true;
    if (Array.isArray(o.family)) for (const f of o.family) if (typeof f === 'string') Object.assign(d, addFamily(d, f));
    d.by = typeof o.by === 'string' && d.family.includes(o.by) ? o.by : '';
    if (Array.isArray(o.pets)) {
      for (const p of o.pets as Partial<Pet>[]) {
        if (!p || typeof p.id !== 'string' || typeof p.name !== 'string' || !KINDS.includes(p.kind as Kind) || d.pets.some((x) => x.id === p.id)) continue;
        const next = addPet(d, {
          id: p.id,
          name: p.name,
          kind: p.kind as Kind,
          size: SIZES.includes(p.size as Size) ? (p.size as Size) : undefined,
          birth: p.birth as string,
          birthKnown: p.birthKnown !== false,
          since: p.since as string,
          color: typeof p.color === 'number' ? p.color : 0,
          meds: Array.isArray(p.meds) ? p.meds.filter((m): m is string => typeof m === 'string') : [],
        });
        Object.assign(d, next);
      }
    }
    d.current = typeof o.current === 'string' && d.pets.some((p) => p.id === o.current) ? o.current : (d.pets[0]?.id ?? '');
    const ids = new Set(d.pets.map((p) => p.id));
    if (o.logs && typeof o.logs === 'object') {
      for (const [pid, days] of Object.entries(o.logs as Record<string, unknown>)) {
        if (!ids.has(pid) || !days || typeof days !== 'object') continue;
        for (const [day, list] of Object.entries(days as Record<string, unknown>)) {
          if (!isDay(day) || !Array.isArray(list)) continue;
          for (const e of list as Partial<Entry>[]) {
            if (!e || typeof e.item !== 'string' || typeof e.at !== 'string' || !/^\d{2}:\d{2}$/.test(e.at)) continue;
            if (e.item === 'walk' && !(typeof e.min === 'number' && e.min > 0)) continue;
            Object.assign(d, addEntry(d, pid, day, { id: typeof e.id === 'string' ? e.id : undefined, item: e.item, at: e.at, by: typeof e.by === 'string' ? e.by : undefined, min: e.min }));
          }
        }
      }
    }
    if (Array.isArray(o.events)) {
      for (const e of o.events as Partial<PetEvent>[]) {
        if (!e || typeof e.petId !== 'string' || !EKINDS.includes(e.kind as EventKind)) continue;
        Object.assign(d, addEvent(d, { id: typeof e.id === 'string' ? e.id : undefined, petId: e.petId, kind: e.kind as EventKind, title: typeof e.title === 'string' ? e.title : '', day: e.day as string }));
      }
    }
    if (o.weights && typeof o.weights === 'object') {
      for (const [pid, w] of Object.entries(o.weights as Record<string, unknown>)) {
        if (!ids.has(pid) || !w || typeof w !== 'object') continue;
        for (const [day, kg] of Object.entries(w as Record<string, unknown>)) if (typeof kg === 'number') Object.assign(d, setWeight(d, pid, day, kg));
      }
    }
  } catch {
    return emptyData();
  }
  return d;
}
