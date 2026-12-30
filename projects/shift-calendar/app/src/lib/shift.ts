// 교대근무 계산: 화면과 떼어 놓은 순수 함수만 둔다.
// 근무 종류는 네 칸(D 낮, E 저녁, N 밤, O 쉼)으로 고정하고 이름과 시각만 바꾼다.
// 순서(cycle)는 'DNOO' 같은 글자열, anchor는 순서의 첫째 날에 해당하는 날짜다.

export type Kind = 'D' | 'E' | 'N' | 'O';
export type WorkKind = Exclude<Kind, 'O'>;
/** start·end는 자정부터 센 분. end가 start보다 작거나 같으면 다음 날 끝난다 */
export type Slot = { name: string; start: number; end: number };
export type Slots = Record<WorkKind, Slot>;
export type Mate = { name: string; mode: 'week' | 'shift'; off: number[]; cycle: string; anchor: string };
export type Data = {
  v: 1;
  ready: boolean;
  cycle: string; // 비어 있으면 '순서 없음'(달력에 직접 칠하기)
  anchor: string;
  slots: Slots;
  offName: string;
  changes: Record<string, Kind>; // 날짜 → 그날만 바뀐 근무
  mate: Mate | null;
};

export const KINDS: Kind[] = ['D', 'E', 'N', 'O'];
export const WORK: WorkKind[] = ['D', 'E', 'N'];
export const CYCLE_MAX = 42;
export const NAME_LEN = 4;
export const MATE_LEN = 8;
const h = (n: number) => n * 60;

const EIGHT: Slots = { D: { name: '주간', start: h(7), end: h(15) }, E: { name: '저녁', start: h(15), end: h(23) }, N: { name: '야간', start: h(23), end: h(7) } };
const TWELVE: Slots = { D: { name: '주간', start: h(7), end: h(19) }, E: { name: '저녁', start: h(15), end: h(23) }, N: { name: '야간', start: h(19), end: h(7) } };
const FULL: Slots = { ...TWELVE, D: { name: '당번', start: h(9), end: h(9) } };

export type Preset = { id: string; title: string; sub: string; cycle: string; slots: Slots; offName: string };
/** 순서 이름만 적고 'ㅇㅇ 직종용'이라고 단정하지 않는다(회사마다 다르다) */
export const PRESETS: Preset[] = [
  { id: 'dnoo', title: '주·야·휴·휴', sub: '4일마다 되풀이 (주야비휴)', cycle: 'DNOO', slots: TWELVE, offName: '휴무' },
  { id: 'ddoo', title: '주주 휴휴 야야 휴휴', sub: '8일마다 되풀이', cycle: 'DDOONNOO', slots: TWELVE, offName: '휴무' },
  { id: 'ddnn', title: '주주 야야 휴휴', sub: '6일마다 되풀이', cycle: 'DDNNOO', slots: TWELVE, offName: '휴무' },
  { id: 'five', title: '주5 휴2 저녁5 휴2 야5 휴2', sub: '21일마다 되풀이, 8시간씩', cycle: 'DDDDDOOEEEEEOONNNNNOO', slots: EIGHT, offName: '휴무' },
  { id: 'full', title: '당번 · 비번 · 비번', sub: '24시간 일하고 이틀 쉬기', cycle: 'DOO', slots: FULL, offName: '비번' },
  { id: 'free', title: '순서 없음', sub: '근무표를 보고 달력에 직접 칠하기', cycle: '', slots: EIGHT, offName: '휴무' },
];

export const empty = (today: string): Data => ({ v: 1, ready: false, cycle: PRESETS[0].cycle, anchor: today, slots: TWELVE, offName: '휴무', changes: {}, mate: null });

// ───────── 글자 ─────────
export const cut = (s: string, len: number) => [...s].slice(0, len).join('');
export const cleanText = (s: string, len: number, fallback: string) => cut(s.replace(/\s+/g, ' ').trim(), len) || fallback;

// ───────── 날짜 ─────────
const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
export const addDays = (key: string, n: number) => new Date(toUtc(key) + n * 86400000).toISOString().slice(0, 10);
export const dayDiff = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / 86400000);
export const weekday = (key: string) => new Date(toUtc(key)).getUTCDay();
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const dateText = (key: string) => `${Number(key.slice(5, 7))}월 ${Number(key.slice(8))}일 ${WEEK[weekday(key)]}요일`;
export const monthOf = (key: string) => key.slice(0, 7);
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
export const monthDays = (month: string): string[] => {
  const first = `${month}-01`;
  return Array.from({ length: dayDiff(first, `${addMonths(month, 1)}-01`) }, (_, i) => addDays(first, i));
};
export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(toUtc(s)) && addDays(s, 0) === s;

// ───────── 시각 ─────────
export const clock = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
export const parseClock = (s: string): number | null => {
  const m = /^(\d{2}):(\d{2})/.exec(s);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return Number(m[1]) * 60 + Number(m[2]);
};
export const overnight = (s: Slot) => s.end <= s.start;
export const slotText = (s: Slot) => `${clock(s.start)} ~ ${overnight(s) ? '다음 날 ' : ''}${clock(s.end)}`;
export const leftText = (min: number) => {
  const H = Math.floor(min / 60);
  const M = min % 60;
  return [H && `${H}시간`, M && `${M}분`].filter(Boolean).join(' ') || '곧';
};

// ───────── 근무 ─────────
export const cycleAt = (cycle: string, anchor: string, day: string): Kind | null => {
  if (!cycle) return null;
  const n = cycle.length;
  return cycle[((dayDiff(anchor, day) % n) + n) % n] as Kind;
};
/** 그날 근무. 직접 바꾼 날이 순서보다 앞선다. 모르면 null */
export const kindAt = (d: Data, day: string): Kind | null => d.changes[day] ?? cycleAt(d.cycle, d.anchor, day);
export const nameOf = (d: Data, k: Kind | null) => (k === null ? '미정' : k === 'O' ? d.offName : d.slots[k].name);
/** 오늘이 순서의 idx째(0부터)일 때 첫째 날의 날짜 */
export const anchorFor = (today: string, idx: number) => addDays(today, -idx);
export const indexOf = (cycle: string, anchor: string, day: string) => (cycle ? ((dayDiff(anchor, day) % cycle.length) + cycle.length) % cycle.length : 0);
/** 실제로 쓰는 근무 종류만(순서에 없는 저녁 칸은 숨긴다). 순서가 없으면 모두 */
export const usedWork = (d: Data): WorkKind[] => WORK.filter((k) => !d.cycle || d.cycle.includes(k) || Object.values(d.changes).includes(k));

/** 전날 시작한 근무가 이 날 아침까지 이어지면 끝나는 시각 */
export const morningEnd = (d: Data, day: string): number | null => {
  const k = kindAt(d, addDays(day, -1));
  if (!k || k === 'O') return null;
  const s = d.slots[k];
  return overnight(s) && s.end > 0 ? s.end : null;
};

export type Now =
  | { state: 'working'; kind: WorkKind; end: number; left: number; tomorrow: boolean }
  | { state: 'before'; kind: WorkKind; start: number; left: number }
  | { state: 'done'; kind: WorkKind }
  | { state: 'off' }
  | { state: 'unknown' };
/** 지금 상태. 어젯밤 시작한 근무가 아직 안 끝났으면 그것이 먼저다 */
export const nowState = (d: Data, day: string, min: number): Now => {
  const k = kindAt(d, day);
  const s = k && k !== 'O' ? d.slots[k] : null;
  const prev = morningEnd(d, day);
  const started = !!s && min >= s.start;
  if (prev !== null && min < prev && !started) return { state: 'working', kind: kindAt(d, addDays(day, -1)) as WorkKind, end: prev, left: prev - min, tomorrow: false };
  if (k === null) return { state: 'unknown' };
  if (k === 'O' || !s) return { state: 'off' };
  if (!started) return { state: 'before', kind: k, start: s.start, left: s.start - min };
  const end = overnight(s) ? s.end + 1440 : s.end;
  if (min < end) return { state: 'working', kind: k, end: s.end, left: end - min, tomorrow: overnight(s) };
  return { state: 'done', kind: k };
};

const LOOK = 90;
/** 내일부터 찾은 다음 쉬는 날과 이어 쉬는 날수. 90일 안에 없으면 null */
export const nextOff = (d: Data, today: string): { day: string; inDays: number; run: number } | null => {
  for (let i = 1; i <= LOOK; i++) {
    const day = addDays(today, i);
    if (kindAt(d, day) !== 'O') continue;
    let run = 1;
    while (run < LOOK && kindAt(d, addDays(day, run)) === 'O') run++;
    return { day, inDays: i, run };
  }
  return null;
};

// ───────── 같이 쉬는 날 ─────────
export const mateOff = (m: Mate, day: string): boolean => (m.mode === 'week' ? m.off.includes(weekday(day)) : cycleAt(m.cycle, m.anchor, day) === 'O');
export const bothOff = (d: Data, day: string): boolean => !!d.mate && kindAt(d, day) === 'O' && mateOff(d.mate, day);
/** 오늘부터 90일 안에서 둘 다 쉬는 날을 앞에서부터 */
export const sharedDays = (d: Data, today: string, max = 5): string[] => {
  const out: string[] = [];
  for (let i = 0; i <= LOOK && out.length < max; i++) if (bothOff(d, addDays(today, i))) out.push(addDays(today, i));
  return out;
};

// ───────── 달력 ─────────
export const paint = (d: Data, day: string, k: Kind | null): Data => {
  const changes = { ...d.changes };
  // 원래 순서와 같은 근무로 되돌리면 바뀐 날 표시도 지운다
  if (k === null || cycleAt(d.cycle, d.anchor, day) === k) delete changes[day];
  else changes[day] = k;
  return { ...d, changes };
};
export const countMonth = (d: Data, month: string): { kind: Kind; n: number }[] => {
  const all = monthDays(month).map((x) => kindAt(d, x));
  return KINDS.map((kind) => ({ kind, n: all.filter((x) => x === kind).length })).filter((x) => x.n > 0);
};
/** 이어지는 같은 근무를 묶어 '1~2일 주간'처럼 적는다 */
export const monthText = (d: Data, month: string): string => {
  const [y, m] = month.split('-').map(Number);
  const rows: { from: number; to: number; k: Kind | null }[] = [];
  monthDays(month).forEach((day, i) => {
    const k = kindAt(d, day);
    const last = rows[rows.length - 1];
    if (last && last.k === k) last.to = i + 1;
    else rows.push({ from: i + 1, to: i + 1, k });
  });
  const known = rows.filter((r) => r.k !== null);
  const total = countMonth(d, month).map((c) => `${nameOf(d, c.kind)} ${c.n}일`).join(' · ');
  return [`[${y}년 ${m}월 근무표]`, ...known.map((r) => `${r.from === r.to ? r.from : `${r.from}~${r.to}`}일 ${nameOf(d, r.k)}`), total].filter(Boolean).join('\n');
};

// ───────── 저장값 읽기 ─────────
const isKind = (x: unknown): x is Kind => typeof x === 'string' && KINDS.includes(x as Kind);
const okCycle = (s: unknown): string => (typeof s === 'string' ? [...s].filter(isKind).slice(0, CYCLE_MAX).join('') : '');
const okMin = (n: unknown, fb: number) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 1440 ? n : fb);
export const restore = (raw: string | null, today: string): { data: Data; broken: boolean } => {
  const base = empty(today);
  if (!raw) return { data: base, broken: false };
  try {
    const x = JSON.parse(raw) as Partial<Data>;
    if (!x || typeof x !== 'object' || x.v !== 1) return { data: base, broken: true };
    const slots = Object.fromEntries(
      WORK.map((k) => {
        const s = (x.slots?.[k] ?? {}) as Partial<Slot>;
        const fb = base.slots[k];
        return [k, { name: cleanText(typeof s.name === 'string' ? s.name : '', NAME_LEN, fb.name), start: okMin(s.start, fb.start), end: okMin(s.end, fb.end) }];
      }),
    ) as Slots;
    const m = x.mate;
    const mate: Mate | null =
      m && typeof m === 'object'
        ? {
            name: cleanText(typeof m.name === 'string' ? m.name : '', MATE_LEN, '가족'),
            mode: m.mode === 'shift' ? 'shift' : 'week',
            off: Array.isArray(m.off) ? [...new Set(m.off)].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6) : [0, 6],
            cycle: okCycle(m.cycle),
            anchor: isDay(m.anchor) ? m.anchor : today,
          }
        : null;
    return {
      data: {
        v: 1,
        ready: x.ready === true,
        cycle: okCycle(x.cycle),
        anchor: isDay(x.anchor) ? x.anchor : today,
        slots,
        offName: cleanText(typeof x.offName === 'string' ? x.offName : '', NAME_LEN, '휴무'),
        changes: Object.fromEntries(Object.entries(x.changes ?? {}).filter(([d, k]) => isDay(d) && isKind(k))),
        mate,
      },
      broken: false,
    };
  } catch {
    return { data: base, broken: true };
  }
};
