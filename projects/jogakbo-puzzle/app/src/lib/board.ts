// 8×8 보자기 판. 칸 값 0 = 빈칸, 1~6 = 천 색 번호(무늬 모음의 색 순서).
import type { PieceShape } from './pieces';

export const SIZE = 8;
export const CELLS = SIZE * SIZE;
export type Board = readonly number[];

export function emptyBoard(): number[] {
  return new Array(CELLS).fill(0);
}

export const idx = (r: number, c: number) => r * SIZE + c;

/** (r,c)에 조각 왼쪽 위를 맞춰 놓을 수 있나. 판 밖·겹침이면 false. */
export function canPlace(board: Board, piece: PieceShape, r: number, c: number): boolean {
  if (!Number.isInteger(r) || !Number.isInteger(c)) return false;
  for (const [dr, dc] of piece.cells) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE) return false;
    if (board[idx(rr, cc)] !== 0) return false;
  }
  return true;
}

/** 놓을 수 있는 모든 자리(왼쪽 위 기준) */
export function placements(board: Board, piece: PieceShape): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let r = 0; r <= SIZE - piece.rows; r++)
    for (let c = 0; c <= SIZE - piece.cols; c++) if (canPlace(board, piece, r, c)) out.push([r, c]);
  return out;
}

export function fitsAnywhere(board: Board, piece: PieceShape): boolean {
  for (let r = 0; r <= SIZE - piece.rows; r++)
    for (let c = 0; c <= SIZE - piece.cols; c++) if (canPlace(board, piece, r, c)) return true;
  return false;
}

/** 조각을 놓은 새 판(줄 지우기 전). 놓을 수 없으면 null. */
export function place(board: Board, piece: PieceShape, r: number, c: number, color: number): number[] | null {
  if (!canPlace(board, piece, r, c)) return null;
  const next = [...board];
  for (const [dr, dc] of piece.cells) next[idx(r + dr, c + dc)] = color;
  return next;
}

/** 꽉 찬 가로줄·세로줄 번호 */
export function fullLines(board: Board): { rows: number[]; cols: number[] } {
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < SIZE; r++) {
    let full = true;
    for (let c = 0; c < SIZE; c++) if (board[idx(r, c)] === 0) full = false;
    if (full) rows.push(r);
  }
  for (let c = 0; c < SIZE; c++) {
    let full = true;
    for (let r = 0; r < SIZE; r++) if (board[idx(r, c)] === 0) full = false;
    if (full) cols.push(c);
  }
  return { rows, cols };
}

/** 줄을 동시에 지운다(가로·세로가 겹친 칸도 한 번만). 지운 칸 번호도 돌려준다. */
export function clearLines(board: Board, rows: readonly number[], cols: readonly number[]): { board: number[]; cleared: number[] } {
  const next = [...board];
  const cleared = new Set<number>();
  for (const r of rows) for (let c = 0; c < SIZE; c++) cleared.add(idx(r, c));
  for (const c of cols) for (let r = 0; r < SIZE; r++) cleared.add(idx(r, c));
  for (const i of cleared) next[i] = 0;
  return { board: next, cleared: [...cleared].sort((a, b) => a - b) };
}

export function isEmpty(board: Board): boolean {
  return board.every((v) => v === 0);
}

export function filledCount(board: Board): number {
  return board.reduce((n, v) => n + (v ? 1 : 0), 0);
}

/** 놓았을 때 완성될 줄 미리보기(놓을 수 없으면 빈 결과) */
export function previewLines(board: Board, piece: PieceShape, r: number, c: number): { rows: number[]; cols: number[] } {
  const placed = place(board, piece, r, c, 1);
  if (!placed) return { rows: [], cols: [] };
  return fullLines(placed);
}
