// 저장 형식.
// 0.1.x: 'entries.v1' 에 기록 배열만 저장했다.
// 0.2.0: 'book.v2' 에 { v: 2, entries, guide } 로 저장. 처음 열 때 0.1.x 기록을 그대로 옮겨 온다(옛 값은 지우지 않는다).
import { restore as restoreEntries, validEntry, type Entry } from './ledger';

export const KEY_V1 = 'entries.v1';
export const KEY_V2 = 'book.v2';

export interface Book {
  v: 2;
  entries: Entry[];
  /** 첫 사용 안내를 닫았는지 */
  guide: boolean;
}

export const emptyBook = (): Book => ({ v: 2, entries: [], guide: false });

function fromV2(raw: string | null): Book | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown> | null;
    if (!v || typeof v !== 'object' || v.v !== 2 || !Array.isArray(v.entries)) return null;
    return { v: 2, entries: v.entries.filter(validEntry), guide: v.guide === true };
  } catch {
    return null;
  }
}

/**
 * 저장값 복원. v2가 멀쩡하면 v2, 없거나 깨졌으면 v1(0.1.x 기록)을 옮겨 온다.
 * 0.1.x에서 기록을 남긴 사람은 이미 써 본 사람이라 첫 안내를 건너뛴다.
 */
export function loadBook(rawV2: string | null, rawV1: string | null): { book: Book; migrated: boolean } {
  const b2 = fromV2(rawV2);
  if (b2) return { book: b2, migrated: false };
  const old = restoreEntries(rawV1);
  if (old.length) return { book: { v: 2, entries: old, guide: true }, migrated: true };
  return { book: emptyBook(), migrated: false };
}

export function saveBookText(b: Book): string {
  return JSON.stringify({ v: 2, entries: b.entries, guide: b.guide });
}
