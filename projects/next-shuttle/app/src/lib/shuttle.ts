// 시각표 계산. 시각은 '운행일 0시부터 몇 분'으로 센다.
// 운행일은 새벽 4시에 바뀐다: 00:00~03:59 차는 전날 막차 쪽이라 24:00~27:59(1440~1679분)로 저장한다.

export type DayType = 'wd' | 'sat' | 'sun';
export type When = 'any' | 'am' | 'pm';
export type Tables = Record<DayType, number[]>;
export type Line = { id: string; name: string; walk: number; when: When; tables: Tables };
/** override: 그 운행일 하루만 다른 시각표로 보기(공휴일·방학) */
export type Data = { v: 1; lines: Line[]; override: { day: string; type: DayType } | null };

export const DAY_TYPES: DayType[] = ['wd', 'sat', 'sun'];
export const TYPE_NAME: Record<DayType, string> = { wd: '평일', sat: '토요일', sun: '일·공휴일' };
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export const LINES_MAX = 6;
export const NAME_LEN = 12;
export const WALK_MAX = 60;
export const TIMES_MAX = 150;
const DAY = 1440;
const CUT = 240; // 새벽 4시
const END = DAY + CUT; // 이 값부터는 다음 운행일

export const empty = (): Data => ({ v: 1, lines: [], override: null });
export const cut = (s: string, n: number) => [...s].slice(0, n).join('');
const pad = (n: number) => String(n).padStart(2, '0');
export const clock = (t: number) => `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`;

// ───────── 날짜 ─────────
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utc = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const addDays = (day: string, n: number) => {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const weekday = (day: string) => utc(day).getUTCDay();
export const dateText = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일 ${WEEK[weekday(day)]}요일`;

/** 지금이 어느 운행일의 몇 분인지. 초가 있으면 올려서 남은 시간을 넉넉하게 말하지 않는다 */
export function serviceNow(d: Date): { day: string; min: number } {
  const sec = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
  const min = Math.ceil(sec / 60);
  const today = dayKey(d);
  return sec < CUT * 60 ? { day: addDays(today, -1), min: min + DAY } : { day: today, min };
}

const typeOfWeekday = (day: string): DayType => {
  const w = weekday(day);
  return w === 0 ? 'sun' : w === 6 ? 'sat' : 'wd';
};
export const typeOf = (data: Data, day: string): DayType => (data.override?.day === day ? data.override.type : typeOfWeekday(day));
export function withType(data: Data, day: string, type: DayType): Data {
  return { ...data, override: type === typeOfWeekday(day) ? null : { day, type } };
}

// ───────── 다음 차 ─────────
export type Next =
  | { state: 'go'; t: number; depart: number; leave: number; then: number[]; last: number; isLast: boolean; missed: number | null }
  | { state: 'over'; first: { day: string; t: number; inDays: number } | null; ran: boolean; missed: number | null };

/** 걸어가서 탈 수 있는 첫 차. 이미 늦은 차(missed)는 따로 알려 준다 */
export function nextFor(data: Data, line: Line, day: string, min: number): Next {
  const today = line.tables[typeOf(data, day)];
  const coming = today.filter((t) => t >= min);
  const can = coming.filter((t) => t - line.walk >= min);
  const late = coming.filter((t) => t - line.walk < min);
  const missed = late.length ? late[0] : null;
  if (can.length) {
    const t = can[0];
    return { state: 'go', t, depart: t - min, leave: t - min - line.walk, then: can.slice(1, 3), last: today[today.length - 1], isLast: can.length === 1, missed };
  }
  for (let n = 1; n <= 7; n++) {
    const d = addDays(day, n);
    const times = line.tables[typeOf(data, d)];
    if (times.length) return { state: 'over', first: { day: d, t: times[0], inDays: n }, ran: today.length > 0, missed };
  }
  return { state: 'over', first: null, ran: today.length > 0, missed };
}

export function leftText(n: number): string {
  if (n < 60) return `${n}분`;
  return n % 60 ? `${Math.floor(n / 60)}시간 ${n % 60}분` : `${n / 60}시간`;
}

/** 오전(낮 12시 전)엔 가는 편, 그 뒤엔 오는 편이 먼저. 나머지는 넣은 순서 */
export function ordered(lines: Line[], min: number): Line[] {
  const want: When = min < 720 ? 'am' : 'pm';
  const rank = (l: Line) => (l.when === want ? 0 : l.when === 'any' ? 1 : 2);
  return lines.map((l, i) => ({ l, i })).sort((a, b) => rank(a.l) - rank(b.l) || a.i - b.i).map((x) => x.l);
}

// ───────── 글 → 시각표 ─────────
const norm = (list: number[]) => [...new Set(list)].sort((a, b) => a - b).slice(0, TIMES_MAX);

function toTime(h: number, m: number, half: 'am' | 'pm' | null): number | null {
  if (half === 'pm' && h < 12) h += 12;
  if (half === 'am' && h === 12) h = 0;
  if (h > 27 || m > 59) return null;
  const t = h * 60 + m;
  return t < CUT ? t + DAY : t;
}

/** '07:10 07:40', '7시 10 40', '07 | 10 40', '오후 3시 20분'을 읽는다. 못 읽은 조각은 bad에 모은다 */
export function parseTimes(text: string): { times: number[]; bad: string[] } {
  const out: number[] = [];
  const bad: string[] = [];
  for (const raw of text.replace(/：/g, ':').split('\n')) {
    // 복사한 글의 제목 줄
    if (raw.trim().startsWith('[')) continue;
    // '30분 간격' 같은 말은 시각이 아니다
    const row = raw.replace(/\d+\s*분\s*(간격|마다|소요)/g, (m) => {
      bad.push(m);
      return ' ';
    });
    let half: 'am' | 'pm' | null = null;
    let hour: number | null = null; // 이 줄에서 '시' 또는 줄 맨 앞 숫자로 정해진 시
    let waiting: string | null = null; // 시만 있고 분이 아직 없는 조각
    const plainRow = !/\d\s*(:|시)/.test(row);
    const add = (h: number, m: number, src: string) => {
      const t = toTime(h, m, half);
      if (t === null) bad.push(src);
      else out.push(t);
    };
    const flush = () => {
      if (waiting !== null && hour !== null) {
        if (plainRow) bad.push(waiting);
        else add(hour, 0, waiting);
      }
      waiting = null;
    };
    for (const m of row.matchAll(/(오전|오후)|(\d+)\s*:\s*(\d{2})(?!\d)|(\d+)\s*시(?:\s*(\d{1,2})\s*분)?|(\d+)/g)) {
      const src = m[0].trim();
      if (m[1]) {
        flush();
        half = m[1] === '오전' ? 'am' : 'pm';
      } else if (m[2]) {
        flush();
        hour = null;
        add(Number(m[2]), Number(m[3]), src);
      } else if (m[4]) {
        flush();
        hour = Number(m[4]);
        if (m[5]) add(hour, Number(m[5]), src);
        else waiting = src;
      } else if (/^\d{4}$/.test(src) && hour === null) {
        add(Number(src.slice(0, 2)), Number(src.slice(2)), src);
      } else if (hour !== null && src.length <= 2) {
        waiting = null;
        add(hour, Number(src), src);
      } else if (plainRow && hour === null && src.length <= 2) {
        hour = Number(src);
        waiting = src;
      } else bad.push(src);
    }
    flush();
  }
  return { times: norm(out), bad };
}

/** 새벽 1시~3시대 차가 있으면 오후를 1:10처럼 적었을 수 있다 */
export const looksLikePm = (times: number[]) => times.some((t) => t >= DAY + 60);

/** 첫차·막차·간격으로 채우기 */
export function everyN(first: number, last: number, gap: number): number[] {
  if (!(gap >= 1) || last < first) return [];
  const out: number[] = [];
  for (let t = first; t <= last && out.length < TIMES_MAX; t += gap) out.push(t);
  return out;
}
/** 시각 고르기 칸('HH:MM') → 분 */
export function parseClock(v: string): number | null {
  const m = /^(\d{2}):(\d{2})/.exec(v);
  return m ? toTime(Number(m[1]), Number(m[2]), null) : null;
}
export const merge = (a: number[], b: number[]) => norm([...a, ...b]);

/** 시마다 묶기: [[7, [10, 40]], …] */
export function byHour(times: number[]): { hour: number; times: number[] }[] {
  const rows: { hour: number; times: number[] }[] = [];
  for (const t of times) {
    const hour = Math.floor(t / 60);
    const row = rows[rows.length - 1];
    if (row?.hour === hour) row.times.push(t);
    else rows.push({ hour, times: [t] });
  }
  return rows;
}
/** 한 줄에 한 시간씩. parseTimes가 그대로 다시 읽는다 */
export const toText = (times: number[]) => byHour(times).map((r) => r.times.map(clock).join(' ')).join('\n');
export const shareText = (line: Line, type: DayType) => `[${line.name} ${TYPE_NAME[type]} 시각표]\n${toText(line.tables[type])}`;

// ───────── 저장값 읽기 ─────────
const isTimes = (x: unknown): x is number[] => Array.isArray(x) && x.every((t) => Number.isInteger(t) && t >= CUT && t < END);
function readLine(x: unknown, i: number): Line | null {
  const l = x as Partial<Line> | null;
  if (!l || typeof l !== 'object' || typeof l.name !== 'string' || !l.tables || !DAY_TYPES.every((k) => isTimes(l.tables![k]))) return null;
  const walk = Number.isInteger(l.walk) ? Math.min(WALK_MAX, Math.max(0, l.walk!)) : 0;
  const when: When = l.when === 'am' || l.when === 'pm' ? l.when : 'any';
  return { id: typeof l.id === 'string' && l.id ? l.id : `l${i}`, name: cut(l.name.trim(), NAME_LEN) || '내 셔틀', walk, when, tables: { wd: norm(l.tables.wd), sat: norm(l.tables.sat), sun: norm(l.tables.sun) } };
}
export function restore(raw: string | null): { data: Data; broken: boolean } {
  if (!raw) return { data: empty(), broken: false };
  try {
    const d = JSON.parse(raw) as Partial<Data> | null;
    if (!d || d.v !== 1 || !Array.isArray(d.lines)) return { data: empty(), broken: true };
    const all = d.lines.map(readLine);
    const lines = all.filter((l): l is Line => !!l).slice(0, LINES_MAX);
    const o = d.override;
    const override = o && /^\d{4}-\d{2}-\d{2}$/.test(o.day) && DAY_TYPES.includes(o.type) ? { day: o.day, type: o.type } : null;
    return { data: { v: 1, lines, override }, broken: all.some((l) => !l) };
  } catch {
    return { data: empty(), broken: true };
  }
}
