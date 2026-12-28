// 뜨개 단수 계산: 화면과 떼어 놓은 순수 함수만 둔다.
// row = 다 뜬 단수. 지금 뜰 단은 언제나 row + 1 이다.

export type Shape = 'flat' | 'round';
export type Memo = { id: string; text: string; start: number; every: number };
/** cells: 아래 줄(1단)부터 위로, 줄마다 왼쪽 → 오른쪽. '0' 바탕, '1' 배색 */
export type Chart = { w: number; h: number; cells: string };
export type Project = {
  id: string;
  name: string;
  shape: Shape;
  row: number;
  target: number; // 0이면 정하지 않음
  repeat: number; // 무늬가 몇 단마다 되풀이되나. 0이면 없음. 도안이 있으면 도안 높이가 앞선다
  memos: Memo[];
  chart: Chart | null;
  log: Record<string, number>; // 날짜(YYYY-MM-DD) → 그날 뜬 단수
};
export type Data = { v: 1; current: string | null; projects: Project[] };

export const PROJECT_MAX = 12;
export const MEMO_MAX = 5;
export const NAME_LEN = 14;
export const MEMO_LEN = 16;
export const ROW_MAX = 9999;
export const CHART_W = { min: 4, max: 12 };
export const CHART_H = { min: 2, max: 16 };
const LOG_KEEP = 60;

export const EMPTY: Data = { v: 1, current: null, projects: [] };

export const newId = (used: string[]): string => {
  let n = 1;
  while (used.includes(`k${n}`)) n++;
  return `k${n}`;
};
export const cut = (s: string, len: number) => [...s].slice(0, len).join('');
export const cleanText = (s: string, len: number, fallback: string) => cut(s.replace(/\s+/g, ' ').trim(), len) || fallback;
export const clampInt = (v: unknown, min: number, max: number, fallback = min): number => {
  const n = typeof v === 'number' ? v : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : fallback;
};
/** 입력칸 글자 → 숫자. 숫자가 아닌 글자는 버린다 */
export const parseNum = (s: string, max = ROW_MAX): number => Math.min(max, Number(s.replace(/\D/g, '').slice(0, 6) || 0));

// ───────── 날짜 ─────────
const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
export const addDays = (key: string, n: number) => new Date(toUtc(key) + n * 86400000).toISOString().slice(0, 10);
export const dayDiff = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / 86400000);
/** 그 날이 든 주의 월요일부터 일요일까지 */
export const weekOf = (key: string): string[] => {
  const wd = (new Date(toUtc(key)).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(key, i - wd));
};
export const WEEK = ['월', '화', '수', '목', '금', '토', '일'];

// ───────── 단 세기 ─────────
const trimLog = (log: Record<string, number>, today: string) => Object.fromEntries(Object.entries(log).filter(([k, n]) => n > 0 && dayDiff(k, today) < LOG_KEEP));

/** 한 단 떴다 */
export function knitOne(p: Project, today: string): Project {
  if (p.row >= ROW_MAX) return p;
  return { ...p, row: p.row + 1, log: trimLog({ ...p.log, [today]: (p.log[today] ?? 0) + 1 }, today) };
}
/** 한 단 풀었다. 오늘 뜬 단에서만 빼고, 지난날 기록은 그대로 둔다 */
export function ripOne(p: Project, today: string): Project {
  if (p.row <= 0) return p;
  return { ...p, row: p.row - 1, log: trimLog({ ...p.log, [today]: Math.max(0, (p.log[today] ?? 0) - 1) }, today) };
}

export const repeatOf = (p: Project) => (p.chart ? p.chart.h : p.repeat);
/** 이 단이 무늬의 몇째 단인가(1부터). 되풀이가 없으면 null */
export function patternPos(p: Project, row: number): { pos: number; len: number; round: number } | null {
  const len = repeatOf(p);
  if (len < 2 || row < 1) return null;
  return { pos: ((row - 1) % len) + 1, len, round: Math.floor((row - 1) / len) + 1 };
}

export const isDue = (m: Memo, row: number) => (m.every > 0 ? row >= m.start && (row - m.start) % m.every === 0 : row === m.start);
export const dueMemos = (p: Project, row: number) => p.memos.filter((m) => isDue(m, row));
/** row보다 뒤에서 이 메모가 처음 오는 단. 목표 단을 넘으면 없다 */
export function nextDue(m: Memo, row: number, target = 0): number | null {
  let n: number | null;
  if (row < m.start) n = m.start;
  else n = m.every > 0 ? m.start + (Math.floor((row - m.start) / m.every) + 1) * m.every : null;
  return n !== null && target > 0 && n > target ? null : n;
}
/** 다음에 올 할 일(가장 가까운 단 하나, 같은 단이면 함께) */
export function upcoming(p: Project, row: number): { row: number; memos: Memo[] } | null {
  const all = p.memos.map((m) => ({ m, n: nextDue(m, row, p.target) })).filter((x): x is { m: Memo; n: number } => x.n !== null);
  if (!all.length) return null;
  const near = Math.min(...all.map((x) => x.n));
  return { row: near, memos: all.filter((x) => x.n === near).map((x) => x.m) };
}
export const memoText = (m: Memo) => (m.every > 0 ? `${m.start}단부터 ${m.every}단마다` : `${m.start}단에서 한 번`);

// ───────── 배색 도안 ─────────
export const isFront = (p: Pick<Project, 'shape'>, row: number) => p.shape === 'round' || row % 2 === 1;
/** 도안 한 줄(왼쪽 → 오른쪽 그대로) */
export const chartRow = (c: Chart, pos: number) => c.cells.slice((pos - 1) * c.w, pos * c.w);
export type Run = { color: '0' | '1'; n: number };
/** 뜨는 차례대로 같은 색을 묶는다. 겉면은 오른쪽부터, 안면은 왼쪽부터 읽는다 */
export function runs(c: Chart, pos: number, front: boolean): Run[] {
  const line = [...chartRow(c, pos)];
  if (front) line.reverse();
  const out: Run[] = [];
  for (const ch of line) {
    const last = out[out.length - 1];
    if (last && last.color === ch) last.n++;
    else out.push({ color: ch as '0' | '1', n: 1 });
  }
  return out;
}
export const runsText = (r: Run[]) => r.map((x) => `${x.color === '1' ? '배색' : '바탕'} ${x.n}`).join(' · ');

export const blankChart = (w: number, h: number): Chart => ({ w, h, cells: '0'.repeat(w * h) });
/** 줄은 1단이 아래. x는 왼쪽부터 0 */
export function paint(c: Chart, x: number, pos: number, v: '0' | '1'): Chart {
  if (x < 0 || x >= c.w || pos < 1 || pos > c.h) return c;
  const i = (pos - 1) * c.w + x;
  return c.cells[i] === v ? c : { ...c, cells: c.cells.slice(0, i) + v + c.cells.slice(i + 1) };
}
export const cellAt = (c: Chart, x: number, pos: number) => c.cells[(pos - 1) * c.w + x] as '0' | '1';
/** 크기를 바꿔도 이미 칠한 칸은 왼쪽 아래를 기준으로 남긴다 */
export function resize(c: Chart, w: number, h: number): Chart {
  let cells = '';
  for (let pos = 1; pos <= h; pos++) for (let x = 0; x < w; x++) cells += x < c.w && pos <= c.h ? cellAt(c, x, pos) : '0';
  return { w, h, cells };
}
/** 보기 편하게 위 줄부터 적은 그림을 도안으로(#이 배색) */
export function fromPicture(lines: string[]): Chart {
  return { w: lines[0].length, h: lines.length, cells: [...lines].reverse().join('').replace(/[^#]/g, '0').replace(/#/g, '1') };
}
export const SAMPLES: { name: string; chart: Chart }[] = [
  { name: '하트', chart: fromPicture(['........', '.##.##..', '#######.', '#######.', '.#####..', '..###...', '...#....', '........']) },
  { name: '눈꽃', chart: fromPicture(['...#....', '.#.#.#..', '..###...', '#######.', '..###...', '.#.#.#..', '...#....', '........']) },
  { name: '바둑판', chart: fromPicture(['##..', '##..', '..##', '..##']) },
  { name: '물결', chart: fromPicture(['#...#.', '.#.#..', '..#...', '......']) },
];

// ───────── 진행 ─────────
export const progress = (p: Project) => (p.target > 0 ? Math.min(1, p.row / p.target) : null);
export const isDone = (p: Project) => p.target > 0 && p.row >= p.target;
export const todayRows = (p: Project, today: string) => p.log[today] ?? 0;

/** 지난 14일 가운데 뜬 날만 평균 내어, 며칠 더 뜨면 목표인지. 오늘은 아직 뜨는 중이라 다른 날이 있으면 뺀다 */
export function estimate(p: Project, today: string): { avg: number; days: number } | null {
  if (p.target <= 0 || isDone(p)) return null;
  const recent = Object.entries(p.log).filter(([k, n]) => n > 0 && dayDiff(k, today) >= 0 && dayDiff(k, today) < 14);
  const past = recent.filter(([k]) => k !== today);
  const use = past.length ? past : recent;
  if (!use.length) return null;
  const mean = use.reduce((s, [, n]) => s + n, 0) / use.length;
  return { avg: Math.max(1, Math.round(mean)), days: Math.max(1, Math.ceil((p.target - p.row) / mean)) };
}
/** 이번 주 날마다 모든 작품을 더한 단수 */
export const weekRows = (projects: Project[], today: string) => weekOf(today).map((day) => ({ day, rows: projects.reduce((s, p) => s + (p.log[day] ?? 0), 0) }));

/** 마지막으로 뜬 날 */
export function lastText(p: Project, today: string): string {
  const days = Object.keys(p.log).filter((k) => p.log[k] > 0 && dayDiff(k, today) >= 0).sort();
  const last = days[days.length - 1];
  if (!last) return '';
  const n = dayDiff(last, today);
  return n === 0 ? '오늘 떴어요' : n === 1 ? '어제 떴어요' : `${n}일 전에 떴어요`;
}

export function shareText(p: Project, today: string): string {
  const out = [`[${p.name}]`, `${p.row}단까지 떴어요${p.target > 0 ? ` (목표 ${p.target}단)` : ''}`];
  const t = todayRows(p, today);
  if (t > 0) out.push(`오늘은 ${t}단 떴어요`);
  return out.join('\n');
}

// ───────── 저장값 되살리기 ─────────
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function fixChart(v: unknown): Chart | null {
  const c = obj(v);
  if (!c) return null;
  const w = clampInt(c.w, 0, 99, 0);
  const h = clampInt(c.h, 0, 99, 0);
  const ok = w >= CHART_W.min && w <= CHART_W.max && h >= CHART_H.min && h <= CHART_H.max;
  const cells = str(c.cells);
  return ok && cells.length === w * h && /^[01]+$/.test(cells) ? { w, h, cells } : null;
}
function fixMemo(v: unknown, i: number): Memo | null {
  const m = obj(v);
  if (!m) return null;
  return { id: `k${i + 1}`, text: cleanText(str(m.text), MEMO_LEN, '할 일'), start: clampInt(m.start, 1, ROW_MAX), every: clampInt(m.every, 0, ROW_MAX) };
}
function fixProject(v: unknown): Project | null {
  const p = obj(v);
  if (!p || !str(p.id)) return null;
  const log = Object.fromEntries(
    Object.entries(obj(p.log) ?? {})
      .filter(([k, n]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof n === 'number' && n > 0)
      .map(([k, n]) => [k, clampInt(n, 1, ROW_MAX)]),
  );
  return {
    id: str(p.id),
    name: cleanText(str(p.name), NAME_LEN, '이름 없는 작품'),
    shape: p.shape === 'round' ? 'round' : 'flat',
    row: clampInt(p.row, 0, ROW_MAX),
    target: clampInt(p.target, 0, ROW_MAX),
    repeat: clampInt(p.repeat, 0, 999),
    memos: (Array.isArray(p.memos) ? p.memos : []).slice(0, MEMO_MAX).map(fixMemo).filter((m): m is Memo => m !== null),
    chart: fixChart(p.chart),
    log,
  };
}
export function restore(raw: string | null): { data: Data; broken: boolean } {
  if (!raw) return { data: EMPTY, broken: false };
  try {
    const d = obj(JSON.parse(raw));
    if (!d || !Array.isArray(d.projects)) return { data: EMPTY, broken: true };
    const seen = new Set<string>();
    const projects = d.projects
      .map(fixProject)
      .filter((p): p is Project => p !== null && !seen.has(p.id) && !!seen.add(p.id))
      .slice(0, PROJECT_MAX);
    const current = projects.some((p) => p.id === d.current) ? str(d.current) : (projects[0]?.id ?? null);
    return { data: { v: 1, current, projects }, broken: false };
  } catch {
    return { data: EMPTY, broken: true };
  }
}
