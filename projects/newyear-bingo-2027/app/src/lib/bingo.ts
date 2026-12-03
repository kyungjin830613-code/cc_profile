// 빙고판 계산(순수 함수). 화면·저장과 분리해 테스트한다.
import { CATEGORY_IDS, GOALS, type CategoryId, type Goal } from './goals';

export type Size = 3 | 4 | 5;
export const SIZES: Size[] = [3, 4, 5];
export const isSize = (n: unknown): n is Size => n === 3 || n === 4 || n === 5;

/** 목표 한 칸에 쓸 수 있는 글자 수(이모지도 한 글자) */
export const GOAL_MAX = 20;
/** 판에서 빠진 목표를 모아 두는 보관함 크기 */
export const SPARE_MAX = 30;

export type Cell = { text: string; done: boolean; /** 달성한 날(KST 'YYYY-MM-DD') */ doneAt?: string };

export type Board = {
  size: Size;
  /** 가로줄 순서(왼쪽 위 → 오른쪽 아래), 길이 size*size */
  cells: Cell[];
  /** 가운데 자유 칸(3x3·5x5만). 켜면 가운데는 늘 달성으로 친다 */
  free: boolean;
};

export type Line = { id: string; kind: 'row' | 'col' | 'diag'; cells: number[] };

export const emptyCell = (): Cell => ({ text: '', done: false });

export function emptyBoard(size: Size, free = false): Board {
  return { size, cells: Array.from({ length: size * size }, emptyCell), free: free && size % 2 === 1 };
}

/** 가운데 칸 번호(짝수 크기면 -1) */
export const centerOf = (size: Size) => (size % 2 === 1 ? (size * size - 1) / 2 : -1);

/** 자유 칸인지 */
export const isFreeCell = (b: Board, i: number) => b.free && i === centerOf(b.size);

const lineCache = new Map<Size, Line[]>();
/** 크기별 빙고 줄: 가로 size개 → 세로 size개 → 대각선 2개 */
export function linesOf(size: Size): Line[] {
  const hit = lineCache.get(size);
  if (hit) return hit;
  const r = Array.from({ length: size }, (_, i) => i);
  const lines: Line[] = [
    ...r.map((row) => ({ id: `r${row}`, kind: 'row' as const, cells: r.map((c) => row * size + c) })),
    ...r.map((col) => ({ id: `c${col}`, kind: 'col' as const, cells: r.map((row) => row * size + col) })),
    { id: 'd0', kind: 'diag', cells: r.map((i) => i * size + i) },
    { id: 'd1', kind: 'diag', cells: r.map((i) => i * size + (size - 1 - i)) },
  ];
  lineCache.set(size, lines);
  return lines;
}

/** 칸이 달성으로 쳐지는지(글이 있고 표시했거나, 자유 칸) */
export const isDoneAt = (b: Board, i: number) => isFreeCell(b, i) || (!!b.cells[i]?.text && !!b.cells[i]?.done);

/** 다 채운 줄 */
export function completedLines(b: Board): Line[] {
  return linesOf(b.size).filter((l) => l.cells.every((i) => isDoneAt(b, i)));
}

export const bingoCount = (b: Board) => completedLines(b).length;

/** 전과 비교해 새로 완성된 줄 */
export function newLines(prev: Board, next: Board): Line[] {
  if (prev.size !== next.size) return completedLines(next);
  const had = new Set(completedLines(prev).map((l) => l.id));
  return completedLines(next).filter((l) => !had.has(l.id));
}

/** 줄에 속한 칸 번호 모음(빛나게 그릴 칸) */
export function cellsInLines(lines: Line[]): Set<number> {
  return new Set(lines.flatMap((l) => l.cells));
}

/** 목표를 쓸 수 있는 칸(자유 칸 제외) 수 */
export const slotCount = (b: Board) => b.size * b.size - (b.free && b.size % 2 === 1 ? 1 : 0);
export const filledCount = (b: Board) => b.cells.filter((c, i) => !isFreeCell(b, i) && c.text).length;
export const doneCount = (b: Board) => b.cells.filter((c, i) => !isFreeCell(b, i) && c.text && c.done).length;
/** 모든 칸 달성(올빙고) */
export const isAllDone = (b: Board) => b.cells.every((_, i) => isDoneAt(b, i));
export const isBlank = (b: Board) => filledCount(b) === 0;

/** 같은 목표인지 비교하는 열쇠(띄어쓰기·대소문자 무시) */
export const goalKey = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 목표 글 다듬기: 줄바꿈·연속 공백 정리, 앞뒤 공백 제거, 20자 */
export function cleanGoal(s: string): string {
  // 제어 문자·글 방향 바꿈 문자는 지운다
  // oxlint-disable-next-line no-control-regex
  const one = s.replace(/[\r\n\t]+/g, ' ').replace(/[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩]/g, '').replace(/\s{2,}/g, ' ').trim();
  return [...one].slice(0, GOAL_MAX).join('').trim();
}

/** 이미 판에 같은 목표가 있으면 그 칸 번호(없으면 -1). except 칸은 빼고 본다 */
export function duplicateOf(b: Board, text: string, except = -1): number {
  const k = goalKey(text);
  if (!k) return -1;
  return b.cells.findIndex((c, i) => i !== except && !isFreeCell(b, i) && goalKey(c.text) === k);
}

/** 칸 글 바꾸기. 글이 바뀌면 달성 표시는 지운다(다른 목표가 되었으니) */
export function setCellText(b: Board, i: number, text: string): Board {
  if (i < 0 || i >= b.cells.length || isFreeCell(b, i)) return b;
  const t = cleanGoal(text);
  const old = b.cells[i];
  if (t === old.text) return b;
  const cells = b.cells.slice();
  cells[i] = goalKey(t) === goalKey(old.text) && t ? { ...old, text: t } : { text: t, done: false };
  return { ...b, cells };
}

/** 달성 표시 켜기/끄기(빈 칸·자유 칸은 그대로) */
export function toggleDone(b: Board, i: number, day: string): Board {
  const c = b.cells[i];
  if (!c || !c.text || isFreeCell(b, i)) return b;
  const cells = b.cells.slice();
  cells[i] = c.done ? { text: c.text, done: false } : { text: c.text, done: true, doneAt: day };
  return { ...b, cells };
}

/** 두 칸 자리 바꾸기(달성 표시도 함께 옮긴다). 자유 칸은 움직이지 않는다 */
export function swapCells(b: Board, i: number, j: number): Board {
  const n = b.cells.length;
  if (i === j || i < 0 || j < 0 || i >= n || j >= n || isFreeCell(b, i) || isFreeCell(b, j)) return b;
  const cells = b.cells.slice();
  [cells[i], cells[j]] = [cells[j], cells[i]];
  return { ...b, cells };
}

/** 자유 칸 켜기/끄기. 켤 때 가운데에 목표가 있으면 빈 칸으로 옮기고, 빈 칸이 없으면 밀려난 목표로 돌려준다 */
export function setFree(b: Board, on: boolean): { board: Board; bumped: string[] } {
  const c = centerOf(b.size);
  if (c < 0 || b.free === on) return { board: b, bumped: [] };
  if (!on) return { board: { ...b, free: false, cells: b.cells.map((x, i) => (i === c ? emptyCell() : x)) }, bumped: [] };
  const cells = b.cells.slice();
  const bumped: string[] = [];
  if (cells[c].text) {
    const empty = cells.findIndex((x, i) => i !== c && !x.text);
    if (empty >= 0) cells[empty] = cells[c];
    else bumped.push(cells[c].text);
  }
  cells[c] = emptyCell();
  return { board: { ...b, free: true, cells }, bumped };
}

/**
 * 크기 바꾸기. 목표를 최대한 지킨다.
 * - 키울 때: 원래 (줄, 칸) 자리 그대로(왼쪽 위 기준). 자유 칸은 새 가운데로 옮겨진다
 * - 줄일 때: 새 판 안에 들어가는 자리는 그대로, 밖으로 나간 목표는 빈 칸에 읽는 순서대로 채운다
 * - 그래도 남는 목표는 dropped로 돌려준다(보관함에 넣는다)
 */
export function resizeBoard(b: Board, size: Size): { board: Board; dropped: Cell[] } {
  if (size === b.size) return { board: b, dropped: [] };
  const next = emptyBoard(size, b.free);
  const nc = centerOf(size);
  const keep = (i: number) => !isFreeCell(b, i) && !!b.cells[i].text;
  const pending: Cell[] = [];
  for (let i = 0; i < b.cells.length; i++) {
    if (!keep(i)) continue;
    const row = Math.floor(i / b.size);
    const col = i % b.size;
    const j = row * size + col;
    if (row < size && col < size && !(next.free && j === nc) && !next.cells[j].text) next.cells[j] = { ...b.cells[i] };
    else pending.push({ ...b.cells[i] });
  }
  const dropped: Cell[] = [];
  for (const cell of pending) {
    const j = next.cells.findIndex((x, k) => !x.text && !(next.free && k === nc));
    if (j >= 0) next.cells[j] = cell;
    else dropped.push(cell);
  }
  return { board: next, dropped };
}

/** 0~1 난수 함수(테스트에서 고정 씨앗을 쓰려고 바꿔 끼운다) */
export type Rng = () => number;
export function seeded(seed: number): Rng {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 추천으로 빈칸 채우기. 판에 이미 있는 목표·보관함 목표와 겹치지 않게, 고른 분야를 번갈아 가며 고르게 채운다.
 * 추천이 모자라면 남은 칸은 비워 둔다. 채운 칸 번호를 함께 돌려준다(되돌리기용).
 */
export function fillRecommended(
  b: Board,
  rng: Rng,
  cats: CategoryId[] = CATEGORY_IDS,
  pool: Goal[] = GOALS,
  avoid: string[] = [],
): { board: Board; filled: number[] } {
  const use = cats.length ? cats : CATEGORY_IDS;
  const taken = new Set([...b.cells.map((c) => goalKey(c.text)), ...avoid.map(goalKey)].filter(Boolean));
  // 분야마다 섞은 줄을 만들고, 분야 순서도 섞어서 하나씩 번갈아 꺼낸다
  const queues = shuffle(use, rng).map((cat) => shuffle(pool.filter((g) => g.cat === cat), rng));
  const empties = b.cells.map((c, i) => (!c.text && !isFreeCell(b, i) ? i : -1)).filter((i) => i >= 0);
  const cells = b.cells.slice();
  const filled: number[] = [];
  let q = 0;
  for (const idx of empties) {
    let pick: Goal | undefined;
    for (let tries = 0; tries < queues.length && !pick; tries++) {
      const queue = queues[(q + tries) % queues.length];
      while (queue.length) {
        const g = queue.shift()!;
        if (!taken.has(goalKey(g.text))) {
          pick = g;
          q = (q + tries + 1) % queues.length;
          break;
        }
      }
    }
    if (!pick) break;
    taken.add(goalKey(pick.text));
    cells[idx] = { text: cleanGoal(pick.text), done: false };
    filled.push(idx);
  }
  return { board: { ...b, cells }, filled };
}

/** 칸 자리를 무작위로 섞기(달성 표시는 함께 다닌다, 자유 칸은 그대로) */
export function shuffleBoard(b: Board, rng: Rng): Board {
  const idx = b.cells.map((_, i) => i).filter((i) => !isFreeCell(b, i));
  const moved = shuffle(idx.map((i) => b.cells[i]), rng);
  const cells = b.cells.slice();
  idx.forEach((i, k) => (cells[i] = moved[k]));
  return { ...b, cells };
}

/** 빙고까지 한 칸 남은 줄 수(응원 문구용) */
export function almostLines(b: Board): number {
  return linesOf(b.size).filter((l) => l.cells.filter((i) => !isDoneAt(b, i)).length === 1).length;
}

/** 보관함에 목표 넣기(중복·빈 글 제외, 최신이 앞, 30개) */
export function addSpare(spare: string[], texts: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of [...texts.map(cleanGoal), ...spare]) {
    const k = goalKey(t);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out.slice(0, SPARE_MAX);
}
