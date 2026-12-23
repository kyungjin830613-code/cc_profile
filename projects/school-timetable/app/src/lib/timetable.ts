// 내일 시간표: 화면과 상관없는 규칙만 모았다(테스트: timetable.test.ts).
// 날짜는 모두 기기 시간대 기준 '그날'(YYYY-MM-DD)로 다룬다.

export const DAYS = ['월', '화', '수', '목', '금'] as const;
export const DAY_FULL = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'] as const;
export const PERIODS = { min: 4, max: 7 } as const;
export const SLOTS = 7; // 표는 늘 7교시 칸을 갖고, 보이는 교시 수만 바꾼다
export const KIDS_MAX = 3;
export const NAME_LEN = 8;
export const SUBJECT_LEN = 6;
export const ITEM_LEN = 12;
export const ITEMS_MAX = 12;
/** 이 시각(시)부터는 '다음 등교일'을 먼저 보여 준다 */
export const SWITCH_HOUR = 15;

export const SUBJECTS = ['국어', '수학', '바른생활', '슬기로운생활', '즐거운생활', '사회', '과학', '영어', '도덕', '체육', '음악', '미술', '실과', '창체', '안전'] as const;
const SHORT: Record<string, string> = { 바른생활: '바생', 슬기로운생활: '슬생', 즐거운생활: '즐생' };
/** 표 칸처럼 좁은 곳에 쓰는 짧은 이름 */
export const shortName = (s: string) => SHORT[s] ?? s;
/** 과목을 처음 넣을 때 미리 채워 두는 준비물(고칠 수 있음) */
export const DEFAULT_ITEMS: Record<string, string> = { 체육: '체육복, 물병', 음악: '리코더', 미술: '색연필, 풀, 가위' };

export type Kid = {
  id: string;
  name: string;
  periods: number;
  /** [요일 0~4][교시 0~6] 과목 이름, 빈칸은 '' */
  table: string[][];
  /** 과목 → '체육복, 물병' */
  items: Record<string, string>;
  /** 요일(월~금)마다 챙길 것 */
  weekly: string[];
  /** 그날만 챙길 것 (날짜 → 글) */
  extra: Record<string, string>;
  /** 그날 챙겼다고 누른 것 (날짜 → 이름 목록) */
  checked: Record<string, string[]>;
  /** 다 챙긴 날 */
  packed: string[];
};
export type Data = { v: 1; kids: Kid[]; cur: number };
export type PackItem = { name: string; from: string[] };

const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
/** 그날 정오(시간대가 바뀌어도 날짜가 흔들리지 않게) */
const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
export const addDays = (d: Date, n: number) => {
  const x = noon(d);
  x.setDate(x.getDate() + n);
  return x;
};
/** 월=0 … 금=4, 토=5, 일=6 */
export const weekdayIdx = (d: Date) => (d.getDay() + 6) % 7;

const cut = (s: string, n: number) => [...s.trim().replace(/\s+/g, ' ')].slice(0, n).join('');
export const cleanName = (s: string) => cut(s, NAME_LEN);
export const cleanSubject = (s: string) => cut(s, SUBJECT_LEN);

export function emptyTable(): string[][] {
  return DAYS.map(() => Array.from({ length: SLOTS }, () => ''));
}

let seq = 0;
export function newKid(name: string, id?: string): Kid {
  seq += 1;
  return { id: id ?? `k${Date.now().toString(36)}${seq}`, name: cleanName(name) || '우리 아이', periods: 6, table: emptyTable(), items: {}, weekly: DAYS.map(() => ''), extra: {}, checked: {}, packed: [] };
}
export const initialData = (): Data => ({ v: 1, kids: [newKid('첫째', 'k1')], cur: 0 });

/** 예시 시간표(3학년 느낌). 준비물 예시도 함께 */
export function sampleKid(k: Kid): Kid {
  const rows = [
    ['국어', '수학', '체육', '사회', '음악', ''],
    ['국어', '과학', '영어', '수학', '미술', '미술'],
    ['수학', '국어', '도덕', '체육', '창체', ''],
    ['과학', '국어', '영어', '음악', '사회', '창체'],
    ['국어', '수학', '체육', '과학', '', ''],
  ];
  const table = rows.map((r) => Array.from({ length: SLOTS }, (_, i) => r[i] ?? ''));
  return { ...k, periods: 6, table, items: { ...DEFAULT_ITEMS, 영어: '영어 공책' }, weekly: ['실내화', '', '', '', '실내화 가져오기'] };
}

/** '체육복, 물병' → ['체육복', '물병'] (쉼표·가운뎃점·줄바꿈으로 나눔, 같은 것 하나만) */
export function splitItems(text: string | undefined): string[] {
  if (!text) return [];
  const out: string[] = [];
  for (const raw of text.split(/[,，·\n]/)) {
    const v = cut(raw, ITEM_LEN);
    if (v && !out.includes(v)) out.push(v);
    if (out.length >= ITEMS_MAX) break;
  }
  return out;
}

/** 그날 수업(1교시부터, 뒤쪽 빈칸은 뺌) */
export function lessons(k: Kid, d: Date): { period: number; subject: string }[] {
  const w = weekdayIdx(d);
  if (w > 4) return [];
  const row = k.table[w].slice(0, k.periods);
  let last = row.length - 1;
  while (last >= 0 && !row[last]) last--;
  return row.slice(0, last + 1).map((subject, i) => ({ period: i + 1, subject }));
}
export const isSchoolDay = (k: Kid, d: Date) => lessons(k, d).length > 0;
export const hasTable = (k: Kid) => DAYS.some((_, w) => k.table[w].slice(0, k.periods).some(Boolean));

/** from 다음 날부터(includeFrom이면 그날부터) 첫 등교일. 시간표가 비었으면 null */
export function nextSchoolDay(k: Kid, from: Date, includeFrom = false): Date | null {
  if (!hasTable(k)) return null;
  for (let i = includeFrom ? 0 : 1; i <= 14; i++) {
    const d = addDays(from, i);
    if (isSchoolDay(k, d)) return d;
  }
  return null;
}

/** 지금 먼저 보여 줄 날: 등교일 오후 3시 전이면 오늘, 아니면 다음 등교일 */
export function targetDay(k: Kid, now: Date): Date | null {
  if (now.getHours() < SWITCH_HOUR && isSchoolDay(k, now)) return noon(now);
  return nextSchoolDay(k, now);
}

/** '오늘' · '내일' · '월요일' 같은 짧은 이름과 '12월 24일 목요일' */
export function dayLabel(d: Date, now: Date): { short: string; long: string } {
  const diff = Math.round((noon(d).getTime() - noon(now).getTime()) / 86400000);
  const long = `${d.getMonth() + 1}월 ${d.getDate()}일 ${DAY_FULL[weekdayIdx(d)]}`;
  if (diff === 0) return { short: '오늘', long };
  if (diff === 1) return { short: '내일', long };
  if (diff < 7) return { short: DAY_FULL[weekdayIdx(d)], long };
  return { short: `${d.getMonth() + 1}월 ${d.getDate()}일`, long };
}

/** 그날 챙길 것: 요일마다 → 과목마다(교시 순) → 그날만. 같은 이름은 하나로 합치고 어디서 왔는지 모은다 */
export function packList(k: Kid, d: Date): PackItem[] {
  const out: PackItem[] = [];
  const add = (name: string, from: string) => {
    const hit = out.find((x) => x.name === name);
    if (hit) {
      if (!hit.from.includes(from)) hit.from.push(from);
    } else out.push({ name, from: [from] });
  };
  const w = weekdayIdx(d);
  if (w <= 4) for (const it of splitItems(k.weekly[w])) add(it, DAY_FULL[w]);
  for (const { subject } of lessons(k, d)) if (subject) for (const it of splitItems(k.items[subject])) add(it, subject);
  for (const it of splitItems(k.extra[dateKey(d)])) add(it, '그날만');
  return out;
}

export const checkedOn = (k: Kid, d: Date) => k.checked[dateKey(d)] ?? [];
export function allPacked(k: Kid, d: Date): boolean {
  const list = packList(k, d);
  const done = checkedOn(k, d);
  return list.length > 0 && list.every((x) => done.includes(x.name));
}

/** 챙김 표시를 켜고 끈다. 목록을 다 챙기면 그날을 '다 챙긴 날'에 넣고, 하나라도 풀면 뺀다 */
export function toggleCheck(k: Kid, d: Date, name: string): Kid {
  const key = dateKey(d);
  const cur = k.checked[key] ?? [];
  const next = cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name];
  const checked = pruneDays({ ...k.checked, [key]: next }, 10);
  return syncPacked({ ...k, checked }, d);
}

/** 목록이 바뀐 뒤(그날만 더하기 등) '다 챙긴 날'을 다시 맞춘다 */
export function syncPacked(k: Kid, d: Date): Kid {
  const key = dateKey(d);
  const done = allPacked(k, d);
  const has = k.packed.includes(key);
  if (done === has) return k;
  const packed = done ? [...k.packed, key].sort().slice(-120) : k.packed.filter((x) => x !== key);
  return { ...k, packed };
}

function pruneDays<T>(rec: Record<string, T>, keep: number): Record<string, T> {
  const keys = Object.keys(rec).sort();
  if (keys.length <= keep) return rec;
  const out: Record<string, T> = {};
  for (const key of keys.slice(-keep)) out[key] = rec[key];
  return out;
}

/** 그날만 챙길 것을 더한다 */
export function addExtra(k: Kid, d: Date, text: string): Kid {
  const key = dateKey(d);
  const merged = [...splitItems(k.extra[key]), ...splitItems(text)];
  const extra = pruneDays({ ...k.extra, [key]: [...new Set(merged)].slice(0, ITEMS_MAX).join(', ') }, 10);
  return syncPacked({ ...k, extra }, d);
}
export function removeExtra(k: Kid, d: Date, name: string): Kid {
  const key = dateKey(d);
  const left = splitItems(k.extra[key]).filter((x) => x !== name);
  const extra = { ...k.extra };
  if (left.length) extra[key] = left.join(', ');
  else delete extra[key];
  const checked = { ...k.checked, [key]: (k.checked[key] ?? []).filter((x) => x !== name || packList({ ...k, extra }, d).some((p) => p.name === name)) };
  return syncPacked({ ...k, extra, checked }, d);
}

/** 가방 싸기 며칠째: 보여 주는 날(target)부터 거꾸로 등교일만 세며, 다 챙긴 날이 이어진 만큼. 그날을 아직 안 챙겼으면 바로 앞 등교일부터 센다 */
export function streak(k: Kid, target: Date): number {
  if (!hasTable(k)) return 0;
  const set = new Set(k.packed);
  let d: Date | null = noon(target);
  if (!set.has(dateKey(d))) d = prevSchoolDay(k, d);
  let n = 0;
  while (d && set.has(dateKey(d)) && n < 400) {
    n++;
    d = prevSchoolDay(k, d);
  }
  return n;
}
function prevSchoolDay(k: Kid, from: Date): Date | null {
  for (let i = 1; i <= 14; i++) {
    const d = addDays(from, -i);
    if (isSchoolDay(k, d)) return d;
  }
  return null;
}

/** 보여 주는 날이 든 주의 월~금: 다 챙김 / 등교일 / 수업 없음 */
export function weekDots(k: Kid, target: Date): { label: string; key: string; state: 'packed' | 'school' | 'off'; isTarget: boolean }[] {
  const mon = addDays(target, -weekdayIdx(target));
  const set = new Set(k.packed);
  return DAYS.map((label, i) => {
    const d = addDays(mon, i);
    const key = dateKey(d);
    return { label, key, state: set.has(key) ? 'packed' : isSchoolDay(k, d) ? 'school' : 'off', isTarget: key === dateKey(target) };
  });
}

/** 칸에 과목을 넣는다. 처음 넣는 과목이고 기본 준비물이 있으면 함께 채운다 */
export function setCell(k: Kid, w: number, p: number, subject: string): Kid {
  const s = cleanSubject(subject);
  const table = k.table.map((row, i) => (i === w ? row.map((c, j) => (j === p ? s : c)) : row));
  const items = { ...k.items };
  if (s && items[s] === undefined && DEFAULT_ITEMS[s]) items[s] = DEFAULT_ITEMS[s];
  return { ...k, table, items };
}
/** 다음에 채울 칸: 같은 요일 다음 교시 → 다음 요일 1교시. 끝이면 null */
export function nextCell(k: Kid, w: number, p: number): [number, number] | null {
  if (p + 1 < k.periods) return [w, p + 1];
  if (w + 1 < DAYS.length) return [w + 1, 0];
  return null;
}
export const clampPeriods = (n: number) => Math.max(PERIODS.min, Math.min(PERIODS.max, Math.round(n)));

/** 표에 쓰인 과목(기본 과목 순서 → 직접 넣은 과목) */
export function usedSubjects(k: Kid): string[] {
  const used = new Set<string>();
  for (const row of k.table) for (const s of row.slice(0, k.periods)) if (s) used.add(s);
  const base = SUBJECTS.filter((s) => used.has(s));
  const custom = [...used].filter((s) => !(SUBJECTS as readonly string[]).includes(s)).sort();
  return [...base, ...custom];
}

/** 과목마다 늘 같은 색(8가지) */
const COLOR: Record<string, number> = { 국어: 0, 수학: 4, 사회: 7, 과학: 2, 영어: 5, 도덕: 3, 체육: 1, 음악: 6, 미술: 3, 실과: 2, 창체: 7, 안전: 1, 바른생활: 0, 슬기로운생활: 2, 즐거운생활: 6 };
export function subjectColor(s: string): number {
  if (COLOR[s] !== undefined) return COLOR[s];
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 8;
}

export function addKid(data: Data, name: string): Data {
  if (data.kids.length >= KIDS_MAX) return data;
  const kids = [...data.kids, newKid(name || `${['첫째', '둘째', '셋째'][data.kids.length]}`)];
  return { ...data, kids, cur: kids.length - 1 };
}
export function removeKid(data: Data, idx: number): Data {
  if (data.kids.length <= 1) return data;
  const kids = data.kids.filter((_, i) => i !== idx);
  return { ...data, kids, cur: Math.min(data.cur >= idx && data.cur > 0 ? data.cur - 1 : data.cur, kids.length - 1) };
}
export function patchKid(data: Data, fn: (k: Kid) => Kid): Data {
  return { ...data, kids: data.kids.map((k, i) => (i === data.cur ? fn(k) : k)) };
}

/** 단톡방·메모에 붙여 넣을 글 */
export function toText(k: Kid, d: Date, now: Date): string {
  const { short, long } = dayLabel(d, now);
  const lines = [`[${short} 시간표] ${k.name} · ${long}`];
  for (const { period, subject } of lessons(k, d)) lines.push(`${period}교시 ${subject || '(빈 시간)'}`);
  const list = packList(k, d).map((x) => x.name);
  lines.push(`준비물: ${list.length ? list.join(', ') : '없음'}`);
  return lines.join('\n');
}

// ───── 저장 ─────
export const serialize = (d: Data) => JSON.stringify(d);
const isStr = (x: unknown): x is string => typeof x === 'string';
const strRec = (x: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (x && typeof x === 'object') for (const [key, v] of Object.entries(x as Record<string, unknown>)) if (isStr(v)) out[key] = v;
  return out;
};
function readKid(x: unknown, i: number): Kid | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const k = newKid(isStr(o.name) ? o.name : '', isStr(o.id) && o.id ? o.id : `k${i + 1}`);
  const rows = Array.isArray(o.table) ? o.table : [];
  k.table = DAYS.map((_, w) => Array.from({ length: SLOTS }, (_, p) => (Array.isArray(rows[w]) && isStr(rows[w][p]) ? cleanSubject(rows[w][p]) : '')));
  k.periods = typeof o.periods === 'number' && Number.isFinite(o.periods) ? clampPeriods(o.periods) : 6;
  k.items = strRec(o.items);
  const wk = Array.isArray(o.weekly) ? o.weekly : [];
  k.weekly = DAYS.map((_, w) => (isStr(wk[w]) ? wk[w] : ''));
  k.extra = strRec(o.extra);
  k.checked = {};
  if (o.checked && typeof o.checked === 'object') for (const [key, v] of Object.entries(o.checked as Record<string, unknown>)) if (Array.isArray(v)) k.checked[key] = v.filter(isStr);
  k.packed = Array.isArray(o.packed) ? [...new Set(o.packed.filter((v): v is string => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v)))].sort() : [];
  return k;
}
export function restore(raw: string | null): { data: Data; broken: boolean } {
  if (!raw) return { data: initialData(), broken: false };
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    const kids = (Array.isArray(o.kids) ? o.kids : []).slice(0, KIDS_MAX).map(readKid).filter((k): k is Kid => !!k);
    if (!kids.length) return { data: initialData(), broken: true };
    const cur = typeof o.cur === 'number' && o.cur >= 0 && o.cur < kids.length ? Math.floor(o.cur) : 0;
    return { data: { v: 1, kids, cur }, broken: false };
  } catch {
    return { data: initialData(), broken: true };
  }
}
