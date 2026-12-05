// 기기 안에만 저장하는 값(서버 없음): 목표 권 수, 책, 날짜별 기록.
// 저장 형식에는 버전(v)이 있다. 모르는 버전·깨진 값은 덮어쓰기 전에 따로 보관(backup)해 잃지 않게 한다.
import { isDay } from './dates';
import {
  AUTHOR_MAX,
  BOOKS_MAX,
  GOAL_MAX,
  GOAL_MIN,
  LOGS_MAX,
  LOG_MINUTES_MAX,
  LOG_PAGES_MAX,
  MEMO_MAX,
  PAGES_MAX,
  SPINE_COUNT,
  TITLE_MAX,
  cleanText,
  type Book,
  type Log,
  type Status,
  type Unit,
} from './reading';

export const STORE_KEY = 'dokseo-girokjang.v1';
export const BACKUP_KEY = 'dokseo-girokjang.backup';
export const VERSION = 1;

export type Data = {
  v: 1;
  /** '2027' → 24권 */
  goals: Record<string, number>;
  books: Book[];
  logs: Log[];
  /** 기록 시트에서 마지막으로 고른 단위 */
  unit: Unit;
  /** 첫 안내를 마쳤는지 */
  onboarded: boolean;
};

export const emptyData = (): Data => ({ v: 1, goals: {}, books: [], logs: [], unit: 'pages', onboarded: false });

const STATUSES: Status[] = ['reading', 'done', 'paused'];
const isInt = (n: unknown, min: number, max: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= min && n <= max;

function restoreBook(o: unknown): Book | null {
  if (!o || typeof o !== 'object') return null;
  const b = o as Record<string, unknown>;
  if (typeof b.id !== 'string' || !b.id.startsWith('b-') || b.id.length > 40) return null;
  const title = typeof b.title === 'string' ? cleanText(b.title, TITLE_MAX) : '';
  if (!title || !STATUSES.includes(b.status as Status) || !isDay(b.added)) return null;
  const pages = isInt(b.pages, 1, PAGES_MAX) ? b.pages : null;
  const startRaw = isInt(b.startPage, 0, PAGES_MAX) ? b.startPage : 0;
  const status = b.status as Status;
  const finished = status === 'done' ? (isDay(b.finished) ? b.finished : (b.added as string)) : null;
  return {
    id: b.id,
    title,
    author: typeof b.author === 'string' ? cleanText(b.author, AUTHOR_MAX) : '',
    pages,
    startPage: pages ? Math.min(startRaw, pages) : startRaw,
    status,
    added: b.added as string,
    finished,
    rating: isInt(b.rating, 1, 5) ? b.rating : null,
    memo: typeof b.memo === 'string' ? cleanText(b.memo, MEMO_MAX) : '',
    hue: isInt(b.hue, 0, SPINE_COUNT - 1) ? b.hue : 0,
  };
}

function restoreLog(o: unknown, bookIds: Set<string>): Log | null {
  if (!o || typeof o !== 'object') return null;
  const l = o as Record<string, unknown>;
  if (typeof l.id !== 'string' || !l.id.startsWith('l-') || !isDay(l.day) || typeof l.bookId !== 'string' || !bookIds.has(l.bookId)) return null;
  const pages = isInt(l.pages, 0, LOG_PAGES_MAX) ? l.pages : 0;
  const minutes = isInt(l.minutes, 0, LOG_MINUTES_MAX) ? l.minutes : 0;
  if (!pages && !minutes) return null;
  const at = typeof l.at === 'number' && Number.isFinite(l.at) ? l.at : 0;
  return { id: l.id, day: l.day, bookId: l.bookId, pages, minutes, at };
}

export type Restored = {
  data: Data;
  /** 읽지 못해 따로 보관해야 하는 원본(없으면 null) */
  keep: string | null;
};

/** 저장된 값 복원. 깨졌거나 모르는 버전이면 빈 값으로 시작하되 원본은 keep으로 돌려준다 */
export function restore(raw: string | null): Restored {
  const d = emptyData();
  if (!raw) return { data: d, keep: null };
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw);
  } catch {
    return { data: d, keep: raw };
  }
  if (!o || typeof o !== 'object' || o.v !== VERSION) return { data: d, keep: raw };
  if (o.goals && typeof o.goals === 'object') {
    for (const [k, v] of Object.entries(o.goals as Record<string, unknown>)) if (/^\d{4}$/.test(k) && isInt(v, GOAL_MIN, GOAL_MAX)) d.goals[k] = v;
  }
  const ids = new Set<string>();
  if (Array.isArray(o.books)) {
    for (const x of o.books) {
      const b = restoreBook(x);
      if (!b || ids.has(b.id)) continue;
      ids.add(b.id);
      d.books.push(b);
      if (d.books.length >= BOOKS_MAX) break;
    }
  }
  const logIds = new Set<string>();
  if (Array.isArray(o.logs)) {
    for (const x of o.logs) {
      const l = restoreLog(x, ids);
      if (!l || logIds.has(l.id)) continue;
      logIds.add(l.id);
      d.logs.push(l);
      if (d.logs.length >= LOGS_MAX) break;
    }
  }
  d.unit = o.unit === 'minutes' ? 'minutes' : 'pages';
  d.onboarded = o.onboarded === true || d.books.length > 0;
  return { data: d, keep: null };
}

export const serialize = (d: Data) => JSON.stringify(d);
