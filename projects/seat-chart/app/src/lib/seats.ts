// 자리 배치표 규칙: 자리판 모양(줄·칸 / 둥근 테이블), 이름 목록, 자리에 놓기·바꾸기·비우기, 순서대로 채우기, 글로 옮기기, 저장.
// 무작위 섞기는 넣지 않는다(뽑기 앱과 다른 '직접 배치' 도구).

export type Shape = 'grid' | 'round';
export const ROWS = { min: 1, max: 10 };
export const COLS = { min: 1, max: 8 };
export const ROUND = { min: 4, max: 10 };
export const NAMES_MAX = 60;
export const NAME_LEN = 10;
export const PLANS_MAX = 5;
export const PLAN_NAME_LEN = 16;

export type Seats = (string | null)[];
export type Layout = { shape: Shape; rows: number; cols: number; round: number; names: string[]; seats: Seats; front: string };
export type Plan = Layout & { title: string };
export type Data = Layout & { v: 1; plans: Plan[] };

export const clampInt = (v: number, r: { min: number; max: number }) => Math.min(r.max, Math.max(r.min, Math.round(Number.isFinite(v) ? v : r.min)));
export const seatCount = (l: Pick<Layout, 'shape' | 'rows' | 'cols' | 'round'>) => (l.shape === 'grid' ? l.rows * l.cols : l.round);
const len = (s: string) => [...s].length;
const cut = (s: string, n: number) => [...s].slice(0, n).join('');

/** 이름 목록 글 → 이름들. 줄바꿈·쉼표로 나누고, 10자로 자르고, 같은 이름은 '이름(2)'처럼 구분, 60명까지 */
export function parseNames(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[\n,，、;]+/)) {
    const base = cut(raw.replace(/\s+/g, ' ').trim(), NAME_LEN);
    if (!base) continue;
    let name = base;
    for (let k = 2; out.includes(name); k++) name = `${cut(base, NAME_LEN - len(`(${k})`))}(${k})`;
    out.push(name);
    if (out.length >= NAMES_MAX) break;
  }
  return out;
}
export const namesToText = (names: string[]) => names.join('\n');

/** 이름 목록이 바뀌면 자리판에서 없어진 이름은 비운다 */
export const keepKnown = (seats: Seats, names: string[]): Seats => seats.map((s) => (s && names.includes(s) ? s : null));

/** 자리 없는 사람(이름 목록 순서) */
export const unseated = (names: string[], seats: Seats) => names.filter((n) => !seats.includes(n));

/** 줄·칸 크기를 바꿀 때 같은 (줄, 칸) 자리는 그대로 둔다. 밖으로 밀린 사람은 자리 없음으로 */
export function resizeGrid(seats: Seats, r0: number, c0: number, r1: number, c1: number): Seats {
  const out: Seats = Array(r1 * c1).fill(null);
  for (let r = 0; r < Math.min(r0, r1); r++) for (let c = 0; c < Math.min(c0, c1); c++) out[r * c1 + c] = seats[r * c0 + c] ?? null;
  return out;
}
/** 둥근 테이블 자리 수를 바꿀 때 앞에서부터 그대로 둔다 */
export const resizeList = (seats: Seats, n: number): Seats => Array.from({ length: n }, (_, i) => seats[i] ?? null);

/** name을 idx 자리에 놓는다. 이미 다른 자리에 있던 사람이면 옮기고, 그 자리에 있던 사람과 서로 바꾼다 */
export function place(seats: Seats, idx: number, name: string): Seats {
  if (idx < 0 || idx >= seats.length) return seats;
  const out = seats.slice();
  const from = out.indexOf(name);
  const there = out[idx];
  if (from === idx) return out;
  if (from >= 0) out[from] = there ?? null;
  out[idx] = name;
  return out;
}
export function swap(seats: Seats, i: number, j: number): Seats {
  if (i === j || i < 0 || j < 0 || i >= seats.length || j >= seats.length) return seats;
  const out = seats.slice();
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
export function clearSeat(seats: Seats, i: number): Seats {
  const out = seats.slice();
  if (i >= 0 && i < out.length) out[i] = null;
  return out;
}
/** 빈자리를 앞(1번 자리)부터, 자리 없는 사람을 이름 순서대로 채운다 */
export function fillInOrder(names: string[], seats: Seats): Seats {
  const queue = unseated(names, seats);
  return seats.map((s) => (s ? s : (queue.shift() ?? null)));
}

/** 자리 이름표: 줄·칸이면 '2줄 3번', 둥근 테이블이면 '5번' */
export function seatLabel(l: Pick<Layout, 'shape' | 'cols'>, i: number): string {
  if (l.shape === 'round') return `${i + 1}번`;
  return `${Math.floor(i / l.cols) + 1}줄 ${(i % l.cols) + 1}번`;
}

/** 둥근 테이블 자리 위치(0~1): 맨 위에서 시작해 시계 방향 */
export function roundPos(i: number, n: number, r = 0.4): [number, number] {
  const a = (2 * Math.PI * i) / n;
  return [0.5 + r * Math.sin(a), 0.5 - r * Math.cos(a)];
}

/** 둥근 테이블 자리 크기(px): 이웃 자리 상자가 겹치지 않게(대각선 방향 기준 현의 길이 ÷ √2), 44~56px */
export function roundSeatPx(wrapPx: number, n: number, r = 0.4): number {
  const chord = 2 * r * wrapPx * Math.sin(Math.PI / n);
  return Math.max(44, Math.min(56, Math.floor(chord / Math.SQRT2) - 2));
}

/** 단톡방에 붙여 넣을 글 */
export function toText(l: Layout): string {
  const lines: string[] = [];
  const show = (s: string | null) => s ?? '(빈자리)';
  if (l.shape === 'grid') {
    lines.push(`[자리 배치표] ${l.rows}줄 × ${l.cols}칸`);
    if (l.front.trim()) lines.push(`앞: ${l.front.trim()}`);
    for (let r = 0; r < l.rows; r++) lines.push(`${r + 1}줄: ${l.seats.slice(r * l.cols, (r + 1) * l.cols).map(show).join(' · ')}`);
  } else {
    lines.push(`[자리 배치표] 둥근 테이블 ${l.round}자리 (1번부터 시계 방향)`);
    if (l.front.trim()) lines.push(`1번 자리 쪽: ${l.front.trim()}`);
    lines.push(l.seats.map((s, i) => `${i + 1}. ${show(s)}`).join('\n'));
  }
  const rest = unseated(l.names, l.seats);
  if (rest.length) lines.push(`자리 없음: ${rest.join(', ')}`);
  return lines.join('\n');
}

// ───────── 저장한 배치 ─────────
export const layoutOf = (d: Layout): Layout => ({ shape: d.shape, rows: d.rows, cols: d.cols, round: d.round, names: d.names.slice(), seats: d.seats.slice(), front: d.front });
/** 같은 제목이 있으면 덮어쓰고, 없으면 맨 앞에 넣는다(최대 5개) */
export function savePlan(plans: Plan[], title: string, l: Layout): Plan[] {
  const t = cut(title.trim(), PLAN_NAME_LEN) || '이름 없는 배치';
  const p: Plan = { ...layoutOf(l), title: t };
  const rest = plans.filter((x) => x.title !== t);
  return [p, ...rest].slice(0, PLANS_MAX);
}
export const removePlan = (plans: Plan[], title: string) => plans.filter((p) => p.title !== title);

export const SAMPLE_NAMES = ['민준', '서연', '도윤', '하은', '지호', '수아', '예준', '지유'];
export function emptyData(): Data {
  return { v: 1, shape: 'grid', rows: 3, cols: 4, round: 8, names: [], seats: Array(12).fill(null), front: '칠판', plans: [] };
}
export const serialize = (d: Data) => JSON.stringify(d);

function cleanLayout(o: Record<string, unknown>): Layout {
  const shape: Shape = o.shape === 'round' ? 'round' : 'grid';
  const rows = clampInt(Number(o.rows), ROWS);
  const cols = clampInt(Number(o.cols), COLS);
  const round = clampInt(Number(o.round), ROUND);
  const names = Array.isArray(o.names) ? parseNames(o.names.filter((x) => typeof x === 'string').join('\n')) : [];
  const n = seatCount({ shape, rows, cols, round });
  const rawSeats = Array.isArray(o.seats) ? o.seats : [];
  const seen = new Set<string>();
  const seats: Seats = Array.from({ length: n }, (_, i) => {
    const s = rawSeats[i];
    if (typeof s !== 'string' || !names.includes(s) || seen.has(s)) return null;
    seen.add(s);
    return s;
  });
  const front = typeof o.front === 'string' ? cut(o.front, 12) : '';
  return { shape, rows, cols, round, names, seats, front };
}

export function restore(raw: string | null): { data: Data; broken: boolean } {
  if (raw == null || raw === '') return { data: emptyData(), broken: false };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) throw new Error('bad');
    const plans: Plan[] = Array.isArray(o.plans)
      ? o.plans
          .filter((p: unknown) => p && typeof p === 'object' && typeof (p as Plan).title === 'string')
          .slice(0, PLANS_MAX)
          .map((p: Record<string, unknown>) => ({ ...cleanLayout(p), title: cut(String(p.title), PLAN_NAME_LEN) || '이름 없는 배치' }))
      : [];
    return { data: { v: 1, ...cleanLayout(o), plans }, broken: false };
  } catch {
    return { data: emptyData(), broken: true };
  }
}
