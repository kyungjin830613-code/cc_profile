// 음력 계산·명절·절기·복날·장날·집안 날. 화면과 떨어진 순수 함수만 둔다.
import { LUNAR, LUNAR_FIRST, TERMS } from './tables';

export type Ymd = { y: number; m: number; d: number };
export type Lunar = { y: number; m: number; d: number; leap: boolean; len: number };

const DAY = 86400000;
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
/** 날짜를 시간대와 상관없는 '날 번호'로(1970-01-01 = 0) */
export const num = ({ y, m, d }: Ymd): number => Math.round(Date.UTC(y, m - 1, d) / DAY);
export const fromNum = (n: number): Ymd => {
  const t = new Date(n * DAY);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
/** 기기 시계의 '오늘' */
export const today = (now: Date): Ymd => ({ y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() });
export const weekday = (a: Ymd): number => (((num(a) + 4) % 7) + 7) % 7;
export const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const isDate = (a: Ymd): boolean => a.m >= 1 && a.m <= 12 && a.d >= 1 && a.d <= daysInMonth(a.y, a.m);
const md = (y: number, s: string): number => num({ y, m: Number(s.slice(0, 2)), d: Number(s.slice(2)) });

export const LUNAR_LAST = LUNAR_FIRST + LUNAR.length - 1;
type Month = { m: number; leap: boolean; start: number; len: number };
const cache = new Map<number, Month[]>();
/** 음력 한 해의 달 목록(윤달 포함) */
export function lunarMonths(y: number): Month[] {
  const hit = cache.get(y);
  if (hit) return hit;
  const row = LUNAR[y - LUNAR_FIRST];
  if (!row) return [];
  const [start, leapS, bits] = row.split('|');
  const leap = Number(leapS);
  const out: Month[] = [];
  let at = md(y, start);
  let m = 0;
  for (const b of bits) {
    const isLeap = leap > 0 && m === leap && !out.some((x) => x.leap);
    if (!isLeap) m++;
    const len = b === '1' ? 30 : 29;
    out.push({ m, leap: isLeap, start: at, len });
    at += len;
  }
  cache.set(y, out);
  return out;
}
export const leapMonth = (y: number): number => lunarMonths(y).find((x) => x.leap)?.m ?? 0;

/** 양력 → 음력. 표 밖이면 null */
export function toLunar(a: Ymd): Lunar | null {
  const n = num(a);
  for (const y of [a.y, a.y - 1]) {
    const ms = lunarMonths(y);
    for (let i = ms.length - 1; i >= 0; i--) {
      const x = ms[i];
      if (n >= x.start && n < x.start + x.len) return { y, m: x.m, d: n - x.start + 1, leap: x.leap, len: x.len };
    }
  }
  return null;
}

/** 음력 → 양력. 그달에 30일이 없으면 29일로 당긴다(short = true) */
export function toSolar(y: number, m: number, d: number, leap = false): { date: Ymd; short: boolean } | null {
  const x = lunarMonths(y).find((k) => k.m === m && k.leap === leap);
  if (!x || d < 1 || d > 30) return null;
  const day = Math.min(d, x.len);
  return { date: fromNum(x.start + day - 1), short: day !== d };
}

// ───────── 명절·절기·복날 ─────────
export const TERM_NAMES = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'];
export const TERM_NOTES = [
  '작은 추위라는 뜻이에요. 우리나라는 이 무렵이 가장 추울 때가 많아요.',
  '큰 추위라는 뜻이에요. 겨울의 마지막 절기예요.',
  '봄이 들어선다는 날이에요. 대문에 입춘첩을 붙이곤 했어요.',
  '눈이 녹아 비가 된다는 때예요.',
  '겨울잠 자던 개구리가 깨어난다는 때예요.',
  '낮과 밤의 길이가 비슷해지는 봄날이에요.',
  '하늘이 맑아진다는 때예요. 농사 준비를 시작했어요.',
  '봄비가 내려 곡식을 기름지게 한다는 때예요.',
  '여름이 들어선다는 때예요.',
  '햇볕이 풍부해 만물이 자란다는 때예요.',
  '보리를 베고 모를 심던 바쁜 때예요.',
  '한 해 가운데 낮이 가장 긴 날이에요.',
  '작은 더위라는 뜻이에요. 본격적으로 더워져요.',
  '큰 더위라는 뜻이에요. 무더위가 심할 때예요.',
  '가을이 들어선다는 때예요. 아직 낮은 더워요.',
  '더위가 그친다는 때예요. 아침저녁이 선선해져요.',
  '풀잎에 흰 이슬이 맺힌다는 때예요.',
  '낮과 밤의 길이가 비슷해지는 가을날이에요.',
  '찬 이슬이 맺힌다는 때예요.',
  '서리가 내린다는 때예요. 단풍이 짙어져요.',
  '겨울이 들어선다는 때예요. 김장을 준비하곤 했어요.',
  '첫눈이 내린다는 때예요.',
  '눈이 많이 온다는 때예요.',
  '한 해 가운데 밤이 가장 긴 날이에요. 팥죽을 먹곤 해요.',
];
const termNum = (y: number, i: number): number | null => (TERMS[y] ? md(y, TERMS[y].split(' ')[i]) : null);
export function termOn(a: Ymd): number {
  const t = TERMS[a.y];
  return t ? t.split(' ').indexOf(String(a.m).padStart(2, '0') + String(a.d).padStart(2, '0')) : -1;
}
/** 오늘을 뺀 다음 절기 */
export function nextTerm(a: Ymd): { index: number; date: Ymd; left: number } | null {
  const n = num(a);
  for (const y of [a.y, a.y + 1])
    for (let i = 0; i < 24; i++) {
      const t = termNum(y, i);
      if (t !== null && t > n) return { index: i, date: fromNum(t), left: t - n };
    }
  return null;
}

/** 경일(庚日): 복날을 정하는 열흘 주기. 2026-07-15 초복이 경일이라는 것으로 기준을 잡았다 */
const GYEONG = num({ y: 2026, m: 7, d: 15 }) % 10;
const gyeongFrom = (n: number): number => n + ((((GYEONG - (n % 10)) % 10) + 10) % 10);
/** 초복 = 하지부터 셋째 경일, 중복 = 넷째, 말복 = 입추부터 첫 경일 */
export function boknal(y: number): { name: string; n: number }[] {
  const haji = termNum(y, 11);
  const ipchu = termNum(y, 14);
  if (haji === null || ipchu === null) return [];
  const g = gyeongFrom(haji);
  return [
    { name: '초복', n: g + 20 },
    { name: '중복', n: g + 30 },
    { name: '말복', n: gyeongFrom(ipchu) },
  ];
}
/** 한식 = 앞 해 동지부터 105일째 */
export const hansik = (y: number): number | null => {
  const d = termNum(y - 1, 23);
  return d === null ? null : d + 105;
};

const LUNAR_DAYS: Record<string, [string, string]> = {
  '1-1': ['설날', '설날'],
  '1-15': ['정월대보름', '보름'],
  '3-3': ['삼짇날', '삼짇'],
  '4-8': ['부처님오신날', '초파일'],
  '5-5': ['단오', '단오'],
  '7-7': ['칠석', '칠석'],
  '7-15': ['백중', '백중'],
  '8-15': ['추석', '추석'],
  '9-9': ['중양절', '중양'],
};
const SOLAR_DAYS: Record<string, string> = { '1-1': '새해 첫날', '3-1': '삼일절', '5-5': '어린이날', '5-8': '어버이날', '6-6': '현충일', '7-17': '제헌절', '8-15': '광복절', '10-3': '개천절', '10-9': '한글날', '12-25': '성탄절' };

export type Mark = { name: string; short: string; note?: string };
/** 그날의 이름들: 명절 → 절기 → 복날·한식 → 기념일 순 */
export function marks(a: Ymd): Mark[] {
  const out: Mark[] = [];
  const l = toLunar(a);
  if (l && !l.leap) {
    const h = LUNAR_DAYS[`${l.m}-${l.d}`];
    if (h) out.push({ name: h[0], short: h[1] });
  }
  const next = toLunar(fromNum(num(a) + 1));
  if (next && next.m === 1 && next.d === 1 && !next.leap) out.push({ name: '섣달그믐', short: '그믐' });
  const t = termOn(a);
  if (t >= 0) out.push({ name: TERM_NAMES[t], short: TERM_NAMES[t], note: TERM_NOTES[t] });
  for (const b of boknal(a.y)) if (b.n === num(a)) out.push({ name: b.name, short: b.name });
  if (hansik(a.y) === num(a)) out.push({ name: '한식', short: '한식' });
  const s = SOLAR_DAYS[`${a.m}-${a.d}`];
  if (s) out.push({ name: s, short: '' });
  return out;
}

// ───────── 달 모양 ─────────
/** 음력 날짜로 어림한 달. lit = 밝은 넓이 0~1, right = 오른쪽이 밝은지(차는 중) */
export function moon(l: Pick<Lunar, 'd' | 'len'>): { lit: number; right: boolean; name: string } {
  const p = (l.d - 1) / l.len;
  const lit = (1 - Math.cos(2 * Math.PI * p)) / 2;
  const d = l.d;
  const name = d === 1 ? '달이 거의 안 보이는 초하루' : d <= 4 ? '가느다란 초승달' : d <= 6 ? '차오르는 달' : d <= 9 ? '오른쪽이 밝은 반달(상현달)' : d <= 13 ? '보름으로 차오르는 달' : d === 15 ? '둥근 보름달' : d <= 16 ? '거의 둥근 달' : d <= 20 ? '조금씩 기우는 달' : d <= 23 ? '왼쪽이 밝은 반달(하현달)' : d <= 25 ? '기우는 달' : '가느다란 그믐달';
  return { lit, right: p < 0.5, name };
}
/** 밝은 부분의 SVG 길(반지름 r, 가운데 0,0) */
export function moonPath(lit: number, right: boolean, r: number): string {
  const rx = Math.abs(1 - 2 * lit) * r;
  const outer = right ? 1 : 0;
  const inner = lit > 0.5 ? outer : 1 - outer;
  return `M0 ${-r} A${r} ${r} 0 0 ${outer} 0 ${r} A${rx.toFixed(2)} ${r} 0 0 ${inner} 0 ${-r}Z`;
}

// ───────── 장날 ─────────
/** end = 0~4 → 5·10, 1·6, 2·7, 3·8, 4·9 */
export type Market = { id: string; name: string; end: number };
export const MARKET_ENDS = [1, 2, 3, 4, 0];
export const endLabel = (end: number): string => (end === 0 ? '5·10' : `${end}·${end + 5}`);
export const MARKETS_MAX = 3;
export const marketDays = (end: number): number[] => Array.from({ length: 30 }, (_, i) => i + 1).filter((d) => d % 5 === end);
/** 31일은 장마다 달라 장날로 치지 않는다 */
export const isMarket = (k: Pick<Market, 'end'>, a: Ymd): boolean => a.d <= 30 && a.d % 5 === k.end;
export function nextMarket(k: Pick<Market, 'end'>, a: Ymd): { date: Ymd; left: number } {
  const n = num(a);
  for (let i = 0; i < 12; i++) {
    const date = fromNum(n + i);
    if (isMarket(k, date)) return { date, left: i };
  }
  throw new Error('장날을 찾지 못함');
}

// ───────── 집안 날 ─────────
export type Kind = 'jesa' | 'birth' | 'etc';
export const KIND_NAME: Record<Kind, string> = { jesa: '제사', birth: '생일', etc: '그 밖' };
export type Family = { id: string; name: string; kind: Kind; m: number; d: number };
export const FAMILY_MAX = 20;
export const NAME_LEN = 12;
export type Coming = { ev: Family; date: Ymd; left: number; short: boolean };
/** 오늘이거나 그 뒤 가장 가까운 날. 윤달은 건너뛰고 평달로 센다 */
export function nextFamily(ev: Family, a: Ymd): Coming | null {
  const l = toLunar(a);
  if (!l) return null;
  for (const y of [l.y, l.y + 1]) {
    const s = toSolar(y, ev.m, ev.d);
    if (s && num(s.date) >= num(a)) return { ev, date: s.date, left: num(s.date) - num(a), short: s.short };
  }
  return null;
}
export const comingAll = (list: Family[], a: Ymd): Coming[] =>
  list
    .map((e) => nextFamily(e, a))
    .filter((x): x is Coming => !!x)
    .sort((x, y) => x.left - y.left);
/** 달력 한 칸에 걸리는 집안 날 */
export function familyOn(list: Family[], a: Ymd): Family[] {
  const l = toLunar(a);
  if (!l || l.leap) return [];
  return list.filter((e) => e.m === l.m && Math.min(e.d, l.len) === l.d);
}

// ───────── 글 ─────────
export const leftText = (n: number): string => (n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : `${n}일 남음`);
export const dateText = (a: Ymd): string => `${a.m}월 ${a.d}일 ${WEEK[weekday(a)]}요일`;
export const lunarText = (l: Pick<Lunar, 'm' | 'd' | 'leap'>): string => `${l.leap ? '윤' : ''}${l.m}월 ${l.d}일`;
export function familyText(list: Family[], a: Ymd): string {
  return ['[우리 집 음력 날짜]', ...comingAll(list, a).map((c) => `${c.ev.name} · 음력 ${c.ev.m}월 ${c.ev.d}일 → ${c.date.y}년 ${dateText(c.date)}`)].join('\n');
}

// ───────── 달력 ─────────
export const CAL_FIRST = { y: 2026, m: 1 };
export const CAL_LAST = { y: 2035, m: 12 };
export const clampMonth = (y: number, m: number): { y: number; m: number } => {
  const i = Math.min(Math.max(y * 12 + m - 1, CAL_FIRST.y * 12 + CAL_FIRST.m - 1), CAL_LAST.y * 12 + CAL_LAST.m - 1);
  return { y: Math.floor(i / 12), m: (i % 12) + 1 };
};
export function monthCells(y: number, m: number): (Ymd | null)[] {
  const lead = weekday({ y, m, d: 1 });
  const cells: (Ymd | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: daysInMonth(y, m) }, (_, i) => ({ y, m, d: i + 1 }))];
  while (cells.length % 7) cells.push(null);
  return cells;
}

// ───────── 저장 ─────────
export type Data = { v: 1; family: Family[]; markets: Market[] };
export const EMPTY: Data = { v: 1, family: [], markets: [] };
export const cleanName = (s: string, fallback: string): string => [...s.replace(/\s+/g, ' ').trim()].slice(0, NAME_LEN).join('') || fallback;
export const newId = (ids: string[]): string => {
  let i = 1;
  while (ids.includes(`n${i}`)) i++;
  return `n${i}`;
};
const int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
export function restore(raw: string | null): { data: Data; broken: boolean } {
  if (!raw) return { data: EMPTY, broken: false };
  try {
    const o = JSON.parse(raw) as Partial<Data>;
    if (o?.v !== 1 || !Array.isArray(o.family) || !Array.isArray(o.markets)) return { data: EMPTY, broken: true };
    const family: Family[] = [];
    for (const e of o.family)
      if (e && typeof e.name === 'string' && e.kind in KIND_NAME && int(e.m, 1, 12) && int(e.d, 1, 30) && family.length < FAMILY_MAX) family.push({ id: newId(family.map((x) => x.id)), name: cleanName(e.name, KIND_NAME[e.kind]), kind: e.kind, m: e.m, d: e.d });
    const markets: Market[] = [];
    for (const k of o.markets) if (k && typeof k.name === 'string' && int(k.end, 0, 4) && markets.length < MARKETS_MAX) markets.push({ id: newId(markets.map((x) => x.id)), name: cleanName(k.name, '우리 동네 장'), end: k.end });
    return { data: { v: 1, family, markets }, broken: false };
  } catch {
    return { data: EMPTY, broken: true };
  }
}
