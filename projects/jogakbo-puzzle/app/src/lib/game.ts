// 한 판의 규칙: 조각 3개 받기 → 놓기 → 줄 바느질(지우기) → 점수·연속 → 놓을 곳 없으면 끝.
// 모든 함수는 순수 함수: 같은 상태 + 같은 동작 = 같은 결과(오늘의 보자기가 모두에게 같은 이유).
import { canPlace, clearLines, emptyBoard, fitsAnywhere, fullLines, isEmpty, place, type Board } from './board';
import { PIECES, pieceById, type PieceShape } from './pieces';
import { Rng } from './rng';

export const TRAY_SIZE = 3;
export const COLOR_COUNT = 6;

export type Mode = 'daily' | 'free';

export interface TrayPiece {
  id: string;
  /** 1~6 천 색 번호 */
  color: number;
}

export interface GameState {
  v: 1;
  mode: Mode;
  /** 오늘의 보자기 연습판(점수 기록 안 함) */
  practice: boolean;
  /** 오늘의 보자기 날짜(KST). 자유 모드는 시작한 날 */
  dateKey: string;
  seed: number;
  /** 난수기 현재 상태(저장 후 이어서 같은 순서) */
  rng: number;
  board: number[];
  tray: Array<TrayPiece | null>;
  score: number;
  /** 연속 바느질 단계(0 = 없음) */
  combo: number;
  /** 마지막 바느질 뒤 놓은 조각 수 */
  sinceClear: number;
  lines: number;
  placed: number;
  /** 받은 조각 묶음 수 */
  sets: number;
  over: boolean;
  /** 광고 보고 이어하기를 이미 썼나(한 판 1번) */
  continued: boolean;
}

// ---------- 점수 ----------
/** 바느질 연속이 끊기기 전까지 허용하는 '안 지운 조각' 수 */
export const COMBO_GRACE = 3;
export const EMPTY_BONUS = 100;

/** 한 번에 바느질한 줄 수에 따른 기본 점수: 10 × L × (L+1) → 1줄 20, 2줄 60, 3줄 120, 4줄 200 */
export function lineBonus(lines: number): number {
  return lines <= 0 ? 0 : 10 * lines * (lines + 1);
}

/** 연속 배율: 1단계 ×1, 이후 단계마다 +0.5, 최대 ×4 */
export function comboMultiplier(combo: number): number {
  if (combo <= 1) return 1;
  return Math.min(4, 1 + 0.5 * (combo - 1));
}

export interface ScoreParts {
  cells: number;
  lines: number;
  bonus: number;
  emptyBonus: number;
  total: number;
}

export function scoreFor(cells: number, lines: number, combo: number, emptied: boolean): ScoreParts {
  const bonus = Math.round(lineBonus(lines) * comboMultiplier(combo));
  const emptyBonus = emptied && lines > 0 ? EMPTY_BONUS : 0;
  return { cells, lines, bonus, emptyBonus, total: cells + bonus + emptyBonus };
}

// ---------- 조각 나눠 주기 ----------
const WEIGHTS = PIECES.map((p) => p.weight);

function drawPiece(rng: Rng, pool: readonly PieceShape[] = PIECES): TrayPiece {
  const weights = pool === PIECES ? WEIGHTS : pool.map((p) => p.weight);
  const piece = pool[rng.weighted(weights)];
  return { id: piece.id, color: 1 + rng.int(COLOR_COUNT) };
}

/** 지금 판에 어디든 들어가는 조각 모양들 */
export function fittingShapes(board: Board): PieceShape[] {
  return PIECES.filter((p) => fitsAnywhere(board, p));
}

/**
 * 새 조각 3개를 나눠 준다. 공정성 규칙:
 * 1) 가중치대로 3개를 뽑는다.
 * 2) 3개가 모두 판에 안 들어가는데, 판에 들어가는 모양이 하나라도 있으면
 *    → 들어가는 모양들 중에서 가중치로 하나를 뽑아 무작위 한 자리를 바꾼다.
 * 3) 어떤 모양도 안 들어가면 그대로 둔다(→ 끝).
 * 보정도 같은 난수기를 쓰므로, 같은 판·같은 씨앗이면 결과가 같다.
 */
export function dealSet(board: Board, rng: Rng): TrayPiece[] {
  const set: TrayPiece[] = [];
  for (let i = 0; i < TRAY_SIZE; i++) set.push(drawPiece(rng));
  const anyFits = set.some((t) => fitsAnywhere(board, pieceById(t.id)!));
  if (!anyFits) {
    const pool = fittingShapes(board);
    if (pool.length > 0) {
      const slot = rng.int(TRAY_SIZE);
      set[slot] = drawPiece(rng, pool);
    }
  }
  return set;
}

/** 남은 조각 중 하나라도 들어가나 */
export function hasMove(board: Board, tray: ReadonlyArray<TrayPiece | null>): boolean {
  return tray.some((t) => t !== null && fitsAnywhere(board, pieceById(t.id)!));
}

export function newGame(mode: Mode, seed: number, dateKey: string, practice = false): GameState {
  const rng = new Rng(seed);
  const board = emptyBoard();
  const tray = dealSet(board, rng);
  return {
    v: 1,
    mode,
    practice: mode === 'daily' ? practice : false,
    dateKey,
    seed: seed >>> 0,
    rng: rng.state,
    board,
    tray,
    score: 0,
    combo: 0,
    sinceClear: 0,
    lines: 0,
    placed: 0,
    sets: 1,
    over: false,
    continued: false,
  };
}

export interface PlaceResult {
  state: GameState;
  piece: PieceShape;
  color: number;
  /** 놓은 칸 번호 */
  cells: number[];
  rows: number[];
  cols: number[];
  /** 지운 칸 번호와 지우기 전 색 */
  cleared: Array<{ i: number; color: number }>;
  score: ScoreParts;
  combo: number;
  emptied: boolean;
  /** 이번에 새 조각 3개를 받았나 */
  dealt: boolean;
}

/** 트레이의 slot번 조각을 (r,c)에 놓는다. 놓을 수 없으면 null. */
export function placeFromTray(state: GameState, slot: number, r: number, c: number): PlaceResult | null {
  if (state.over) return null;
  const t = state.tray[slot];
  if (!t) return null;
  const piece = pieceById(t.id);
  if (!piece || !canPlace(state.board, piece, r, c)) return null;
  const placedBoard = place(state.board, piece, r, c, t.color)!;
  const cells = piece.cells.map(([dr, dc]) => (r + dr) * 8 + (c + dc));
  const { rows, cols } = fullLines(placedBoard);
  const lineCount = rows.length + cols.length;
  const { board, cleared } = clearLines(placedBoard, rows, cols);
  const emptied = lineCount > 0 && isEmpty(board);

  let combo = state.combo;
  let sinceClear = state.sinceClear;
  if (lineCount > 0) {
    combo += 1;
    sinceClear = 0;
  } else {
    sinceClear += 1;
    if (sinceClear >= COMBO_GRACE) combo = 0;
  }
  const score = scoreFor(piece.cells.length, lineCount, combo, emptied);

  const tray = state.tray.map((x, i) => (i === slot ? null : x));
  let rngState = state.rng;
  let sets = state.sets;
  let dealt = false;
  let nextTray = tray;
  if (tray.every((x) => x === null)) {
    const rng = new Rng(rngState);
    nextTray = dealSet(board, rng);
    rngState = rng.state;
    sets += 1;
    dealt = true;
  }
  const over = !hasMove(board, nextTray);
  return {
    state: {
      ...state,
      rng: rngState,
      board,
      tray: nextTray,
      score: state.score + score.total,
      combo,
      sinceClear,
      lines: state.lines + lineCount,
      placed: state.placed + 1,
      sets,
      over,
    },
    piece,
    color: t.color,
    cells,
    rows,
    cols,
    cleared: cleared.map((i) => ({ i, color: placedBoard[i] })),
    score,
    combo,
    emptied,
    dealt,
  };
}

/** 광고 보고 이어하기가 가능한가: 끝난 판 + 아직 안 씀 + 판에 들어가는 모양이 있음 */
export function canContinue(state: GameState): boolean {
  return state.over && !state.continued && fittingShapes(state.board).length > 0;
}

/**
 * 이어하기: 트레이를 '판에 들어가는 모양'으로만 새로 3개 채운다(한 판 1번).
 * 같은 난수기를 이어 쓰므로 재현 가능.
 */
export function continueGame(state: GameState): GameState | null {
  if (!canContinue(state)) return null;
  const pool = fittingShapes(state.board);
  const rng = new Rng(state.rng);
  const tray: TrayPiece[] = [];
  for (let i = 0; i < TRAY_SIZE; i++) tray.push(drawPiece(rng, pool));
  return { ...state, rng: rng.state, tray, over: false, continued: true, sets: state.sets + 1 };
}

/** 저장된 판이 망가지지 않았는지 검사 */
export function isValidGame(x: unknown): x is GameState {
  if (!x || typeof x !== 'object') return false;
  const g = x as Partial<GameState>;
  if (g.v !== 1 || (g.mode !== 'daily' && g.mode !== 'free')) return false;
  if (!Array.isArray(g.board) || g.board.length !== 64) return false;
  if (!g.board.every((v) => Number.isInteger(v) && v >= 0 && v <= COLOR_COUNT)) return false;
  if (!Array.isArray(g.tray) || g.tray.length !== TRAY_SIZE) return false;
  if (!g.tray.every((t) => t === null || (typeof t === 'object' && pieceById(t.id) && Number.isInteger(t.color) && t.color >= 1 && t.color <= COLOR_COUNT))) return false;
  for (const k of ['seed', 'rng', 'score', 'combo', 'sinceClear', 'lines', 'placed', 'sets'] as const) {
    if (typeof g[k] !== 'number' || !Number.isFinite(g[k]) || (g[k] as number) < 0) return false;
  }
  if (typeof g.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(g.dateKey)) return false;
  return typeof g.over === 'boolean' && typeof g.continued === 'boolean' && typeof g.practice === 'boolean';
}

/** 테스트·자동 플레이용: 놓을 수 있는 첫 수(작은 번호 조각 → 위쪽 자리 순) */
export function firstMove(state: GameState): { slot: number; r: number; c: number } | null {
  for (let slot = 0; slot < state.tray.length; slot++) {
    const t = state.tray[slot];
    if (!t) continue;
    const p = pieceById(t.id)!;
    for (let r = 0; r <= 8 - p.rows; r++) for (let c = 0; c <= 8 - p.cols; c++) if (canPlace(state.board, p, r, c)) return { slot, r, c };
  }
  return null;
}
