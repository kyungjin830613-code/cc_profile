// 기기 안에만 저장하는 값(서버 없음): 안내 봤는지, 빙고판, 보관함(판에서 빠진 목표), 이미 축하한 줄.
import { SPARE_MAX, cleanGoal, completedLines, emptyBoard, goalKey, isFreeCell, isSize, type Board, type Cell } from './bingo';
import { isDay } from './dates';

export const STORE_KEY = 'saehae-bingo-2027.v1';

export type Data = {
  v: 1;
  onboarded: boolean;
  /** 빙고판을 한 번이라도 만들었는지(크기를 골랐는지) */
  started: boolean;
  board: Board;
  /** 크기를 줄여서 빠진 목표 등. 칸을 고칠 때 다시 골라 쓸 수 있다 */
  spare: string[];
  /** 이미 축하한 줄 id(다시 열어도 또 축하하지 않게) */
  celebrated: string[];
};

export const emptyData = (): Data => ({ v: 1, onboarded: false, started: false, board: emptyBoard(5), spare: [], celebrated: [] });

/** 지금 완성된 줄만 남긴다(달성 취소로 깨진 줄은 다시 완성하면 또 축하) */
export const syncCelebrated = (d: Data, extra: string[] = []): string[] => {
  const now = new Set(completedLines(d.board).map((l) => l.id));
  return [...new Set([...d.celebrated, ...extra])].filter((id) => now.has(id));
};

function restoreBoard(o: unknown): Board | null {
  if (!o || typeof o !== 'object') return null;
  const b = o as { size?: unknown; cells?: unknown; free?: unknown };
  if (!isSize(b.size) || !Array.isArray(b.cells) || b.cells.length !== b.size * b.size) return null;
  const board = emptyBoard(b.size, b.free === true);
  const seen = new Set<string>();
  b.cells.forEach((raw: unknown, i: number) => {
    if (isFreeCell(board, i) || !raw || typeof raw !== 'object') return;
    const c = raw as { text?: unknown; done?: unknown; doneAt?: unknown };
    const text = typeof c.text === 'string' ? cleanGoal(c.text) : '';
    const k = goalKey(text);
    if (!text || seen.has(k)) return;
    seen.add(k);
    const cell: Cell = { text, done: c.done === true };
    if (cell.done && isDay(c.doneAt)) cell.doneAt = c.doneAt;
    board.cells[i] = cell;
  });
  return board;
}

/** 저장된 값 복원. 깨졌거나 모르는 값은 버린다 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) return d;
    d.onboarded = o.onboarded === true;
    const board = restoreBoard(o.board);
    if (board) d.board = board;
    d.started = o.started === true && !!board;
    if (Array.isArray(o.spare)) {
      const seen = new Set<string>();
      for (const s of o.spare) {
        if (typeof s !== 'string') continue;
        const t = cleanGoal(s);
        if (!t || seen.has(goalKey(t))) continue;
        seen.add(goalKey(t));
        d.spare.push(t);
        if (d.spare.length >= SPARE_MAX) break;
      }
    }
    if (Array.isArray(o.celebrated)) d.celebrated = syncCelebrated({ ...d, celebrated: o.celebrated.filter((x: unknown) => typeof x === 'string') });
  } catch {
    return emptyData();
  }
  return d;
}

export const serialize = (d: Data) => JSON.stringify(d);
