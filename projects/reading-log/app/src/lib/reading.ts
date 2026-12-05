// 독서 기록장의 핵심 계산: 책·기록 다루기, 연속 독서(KST), 올해 목표와 속도, 달력 요약, 공유 글.
// 화면과 상관없는 순수 함수만 둔다(vitest로 검사).
import { addDays, dayOfYear, daysInYear, isDay, monthKey, yearOf } from './dates';

export type Status = 'reading' | 'done' | 'paused';
export type Unit = 'pages' | 'minutes';

export type Book = {
  id: string;
  title: string;
  /** 지은이(없으면 '') */
  author: string;
  /** 전체 쪽수(모르면 null) */
  pages: number | null;
  /** 앱을 쓰기 전에 이미 읽은 쪽 */
  startPage: number;
  status: Status;
  /** 추가한 날(KST) */
  added: string;
  /** 다 읽은 날(KST) */
  finished: string | null;
  /** 1~5 */
  rating: number | null;
  /** 한 줄 메모 */
  memo: string;
  /** 책등 색 번호 */
  hue: number;
};

export type Log = {
  id: string;
  day: string;
  bookId: string;
  /** 이번에 읽은 쪽 수(0이면 시간만 기록) */
  pages: number;
  /** 이번에 읽은 분(0이면 쪽만 기록) */
  minutes: number;
  /** 적은 순간(정렬용) */
  at: number;
};

export const TITLE_MAX = 40;
export const AUTHOR_MAX = 24;
export const MEMO_MAX = 60;
export const PAGES_MAX = 5000;
export const LOG_PAGES_MAX = 2000;
export const LOG_MINUTES_MAX = 600;
export const GOAL_MIN = 1;
export const GOAL_MAX = 365;
export const BOOKS_MAX = 500;
export const LOGS_MAX = 8000;
export const SPINE_COUNT = 8;
/** 처음 2주는 속도 예측이 크게 흔들리므로 '한 달에 몇 권' 안내만 */
export const EARLY_DAYS = 14;

export const PAGE_CHIPS = [10, 20, 30, 50];
export const MINUTE_CHIPS = [10, 20, 30, 60];
export const GOAL_CHIPS = [6, 12, 24, 36, 52];

/** 줄바꿈·겹친 띄어쓰기를 정리하고 길이를 자른다 */
export function cleanText(s: string, max: number): string {
  // eslint-disable-next-line no-control-regex -- 붙여 넣은 제어 문자를 띄어쓰기로
  return [...s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
}

/** 입력칸 숫자 → 정수(범위 밖·숫자 아님은 null) */
export function toInt(s: string | number, min: number, max: number): number | null {
  const t = typeof s === 'number' ? String(s) : s.replace(/[,\s]/g, '');
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= min && n <= max ? n : null;
}

export const newId = (prefix: 'b' | 'l', now: number, rnd: number) => `${prefix}-${now.toString(36)}-${Math.floor(rnd * 1e6).toString(36)}`;

/** id 글자로 책등 색을 고른다(같은 책은 늘 같은 색) */
export function hueOf(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % SPINE_COUNT;
}

// ── 책 ──
export type BookInput = { title: string; author: string; pages: string; startPage: string };
export type BookCheck = { ok: true; title: string; author: string; pages: number | null; startPage: number } | { ok: false; error: string };

export function checkBook(inp: BookInput, others: Book[], selfId = ''): BookCheck {
  const title = cleanText(inp.title, TITLE_MAX);
  if (!title) return { ok: false, error: '책 제목을 적어 주세요' };
  const author = cleanText(inp.author, AUTHOR_MAX);
  let pages: number | null = null;
  if (inp.pages.trim()) {
    pages = toInt(inp.pages, 1, PAGES_MAX);
    if (pages === null) return { ok: false, error: `쪽수는 1~${PAGES_MAX} 사이 숫자로 적어 주세요` };
  }
  let startPage = 0;
  if (inp.startPage.trim()) {
    const s = toInt(inp.startPage, 0, PAGES_MAX);
    if (s === null) return { ok: false, error: '이미 읽은 쪽은 숫자로 적어 주세요' };
    if (pages !== null && s > pages) return { ok: false, error: '이미 읽은 쪽이 전체 쪽수보다 많아요' };
    startPage = s;
  }
  const key = (b: { title: string; author: string }) => `${b.title.replace(/\s/g, '')}|${b.author.replace(/\s/g, '')}`;
  if (others.some((b) => b.id !== selfId && b.status !== 'done' && key(b) === key({ title, author }))) return { ok: false, error: '이미 읽는 중인 책이에요' };
  return { ok: true, title, author, pages, startPage };
}

export function makeBook(c: Extract<BookCheck, { ok: true }>, id: string, today: string): Book {
  return { id, title: c.title, author: c.author, pages: c.pages, startPage: c.startPage, status: 'reading', added: today, finished: null, rating: null, memo: '', hue: hueOf(id) };
}

/** 지금까지 읽은 쪽(이미 읽은 쪽 + 기록한 쪽). 전체 쪽수를 넘지 않는다 */
export function pagesDone(book: Book, logs: Log[]): number {
  let n = book.startPage;
  for (const l of logs) if (l.bookId === book.id) n += l.pages;
  return book.pages ? Math.min(book.pages, n) : n;
}

/** 0~1, 쪽수를 모르면 null */
export function progressOf(book: Book, logs: Log[]): number | null {
  if (book.status === 'done') return 1;
  if (!book.pages) return null;
  return Math.min(1, pagesDone(book, logs) / book.pages);
}

export function minutesOf(book: Book, logs: Log[]): number {
  let n = 0;
  for (const l of logs) if (l.bookId === book.id) n += l.minutes;
  return n;
}

export type LogInput = { kind: 'pages'; n: number } | { kind: 'minutes'; n: number } | { kind: 'toPage'; n: number };
export type LogResult = { ok: true; log: Log; reachedEnd: boolean } | { ok: false; error: string };

/** 오늘 읽은 양을 기록으로 바꾼다. 전체 쪽수가 있으면 남은 쪽까지만 센다 */
export function makeLog(book: Book, logs: Log[], inp: LogInput, today: string, now: number, id: string): LogResult {
  if (book.status === 'done') return { ok: false, error: '다 읽은 책이에요' };
  if (logs.length >= LOGS_MAX) return { ok: false, error: '기록이 너무 많아요' };
  const done = pagesDone(book, logs);
  if (inp.kind === 'minutes') {
    if (!Number.isInteger(inp.n) || inp.n < 1 || inp.n > LOG_MINUTES_MAX) return { ok: false, error: `시간은 1~${LOG_MINUTES_MAX}분으로 적어 주세요` };
    return { ok: true, log: { id, day: today, bookId: book.id, pages: 0, minutes: inp.n, at: now }, reachedEnd: false };
  }
  let n: number;
  if (inp.kind === 'toPage') {
    if (!Number.isInteger(inp.n) || inp.n < 1 || inp.n > PAGES_MAX) return { ok: false, error: '쪽 번호를 숫자로 적어 주세요' };
    if (book.pages && inp.n > book.pages) return { ok: false, error: `이 책은 ${book.pages}쪽까지예요` };
    n = inp.n - done;
    if (n <= 0) return { ok: false, error: `이미 ${done}쪽까지 읽었어요` };
  } else {
    if (!Number.isInteger(inp.n) || inp.n < 1 || inp.n > LOG_PAGES_MAX) return { ok: false, error: `쪽수는 1~${LOG_PAGES_MAX}로 적어 주세요` };
    n = inp.n;
  }
  if (book.pages) {
    const left = book.pages - done;
    if (left <= 0) return { ok: false, error: '마지막 쪽까지 읽었어요' };
    n = Math.min(n, left);
  }
  const reachedEnd = !!book.pages && done + n >= book.pages;
  return { ok: true, log: { id, day: today, bookId: book.id, pages: n, minutes: 0, at: now }, reachedEnd };
}

export function finishBook(book: Book, rating: number | null, memo: string, today: string): Book {
  return { ...book, status: 'done', finished: book.finished ?? today, rating: rating && rating >= 1 && rating <= 5 ? Math.round(rating) : null, memo: cleanText(memo, MEMO_MAX) };
}

/** 다 읽은 책을 다시 읽는 중으로(별점·메모는 남긴다) */
export const reopenBook = (book: Book): Book => ({ ...book, status: 'reading', finished: null });

// ── 연속 독서 ──
export function readDays(logs: Log[]): Set<string> {
  return new Set(logs.map((l) => l.day));
}

export type Streak = { current: number; best: number; today: boolean };

/** 오늘 기록이 없어도 어제까지 이어졌으면 끊긴 게 아니다(오늘 안에 읽으면 이어짐) */
export function streakOf(logs: Log[], today: string): Streak {
  const days = readDays(logs);
  const has = days.has(today);
  let cur = 0;
  let d = has ? today : addDays(today, -1);
  while (days.has(d)) {
    cur++;
    d = addDays(d, -1);
  }
  let best = 0;
  let run = 0;
  let prev = '';
  for (const day of [...days].filter((x) => x <= today).sort()) {
    run = prev && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return { current: cur, best: Math.max(best, cur), today: has };
}

export function streakLine(s: Streak): string {
  if (s.current === 0) return s.best > 0 ? `오늘 다시 시작해요 · 최고 ${s.best}일` : '오늘 첫 기록을 남겨 봐요';
  if (!s.today) return `${s.current}일 이어 읽는 중 · 오늘 읽으면 ${s.current + 1}일`;
  return s.current === 1 ? '오늘 읽었어요' : `${s.current}일째 이어 읽고 있어요`;
}

export type DayTotal = { pages: number; minutes: number; books: number };

export function dayTotals(logs: Log[]): Map<string, DayTotal> {
  const m = new Map<string, { pages: number; minutes: number; ids: Set<string> }>();
  for (const l of logs) {
    const t = m.get(l.day) ?? { pages: 0, minutes: 0, ids: new Set<string>() };
    t.pages += l.pages;
    t.minutes += l.minutes;
    t.ids.add(l.bookId);
    m.set(l.day, t);
  }
  return new Map([...m].map(([k, v]) => [k, { pages: v.pages, minutes: v.minutes, books: v.ids.size }]));
}

/** 달력 칸 진하기 0~3 (쪽 또는 분 중 큰 쪽 기준) */
export function heatLevel(t: DayTotal | undefined): 0 | 1 | 2 | 3 {
  if (!t) return 0;
  const v = Math.max(t.pages, t.minutes);
  if (v >= 50) return 3;
  if (v >= 20) return 2;
  return 1;
}

export type MonthSummary = { days: number; pages: number; minutes: number; finished: number };

export function monthSummary(logs: Log[], books: Book[], key: string): MonthSummary {
  const days = new Set<string>();
  let pages = 0;
  let minutes = 0;
  for (const l of logs)
    if (monthKey(l.day) === key) {
      days.add(l.day);
      pages += l.pages;
      minutes += l.minutes;
    }
  const finished = books.filter((b) => b.status === 'done' && b.finished && monthKey(b.finished) === key).length;
  return { days: days.size, pages, minutes, finished };
}

// ── 올해 목표 ──
/** 그 해에 다 읽은 책(다 읽은 날 순서) */
export function finishedIn(books: Book[], year: number): Book[] {
  return books.filter((b) => b.status === 'done' && b.finished && yearOf(b.finished) === year).sort((a, b) => (a.finished! < b.finished! ? -1 : a.finished! > b.finished! ? 1 : 0));
}

/** 홈에서 보여 줄 해. 12월에 내년 목표를 세웠으면 내년(미리 보기), 아니면 올해 */
export function focusYear(today: string, goals: Record<string, number>): number {
  const y = yearOf(today);
  return today.slice(5, 7) === '12' && goals[String(y + 1)] ? y + 1 : y;
}

/** 목표를 새로 정할 해: 12월이면 내년, 아니면 올해 */
export function planYear(today: string): number {
  const y = yearOf(today);
  return today.slice(5, 7) === '12' ? y + 1 : y;
}

export type Pace =
  | { kind: 'nogoal'; year: number; finished: number }
  | { kind: 'before'; year: number; goal: number; daysLeft: number; perMonth: number }
  | { kind: 'reached'; year: number; goal: number; finished: number }
  | { kind: 'early'; year: number; goal: number; finished: number; perMonth: number }
  | { kind: 'track'; year: number; goal: number; finished: number; projected: number; expected: number; status: 'ahead' | 'on' | 'behind'; gap: number; perMonth: number };

const round1 = (n: number) => Math.round(n * 10) / 10;

/** 읽는 중인 책의 진행률 합(쪽수를 아는 책만). 속도 예측에 반쯤 읽은 책도 조금 반영 */
export function partialBooks(books: Book[], logs: Log[]): number {
  let s = 0;
  for (const b of books) if (b.status === 'reading') s += progressOf(b, logs) ?? 0;
  return s;
}

export function paceOf(books: Book[], logs: Log[], goals: Record<string, number>, today: string, year = focusYear(today, goals)): Pace {
  const goal = goals[String(year)] ?? 0;
  const finished = finishedIn(books, year).length;
  const nowYear = yearOf(today);
  if (!goal) return { kind: 'nogoal', year, finished };
  if (year > nowYear) return { kind: 'before', year, goal, daysLeft: daysInYearLeft(today) + 1, perMonth: round1(goal / 12) };
  if (finished >= goal) return { kind: 'reached', year, goal, finished };
  const total = daysInYear(year);
  // 지난 해를 보는 경우는 한 해가 다 지난 것으로
  const doy = year < nowYear ? total : dayOfYear(today);
  const left = goal - finished;
  const monthsLeft = Math.max(1, ((total - doy + 1) / total) * 12);
  const perMonth = round1(left / monthsLeft);
  if (doy < EARLY_DAYS && year === nowYear) return { kind: 'early', year, goal, finished, perMonth: round1(goal / 12) };
  const partial = year === nowYear ? partialBooks(books, logs) : 0;
  const projected = Math.floor(((finished + partial) * total) / doy + 1e-9);
  const expected = (goal * doy) / total;
  const gap = round1(finished - expected);
  // 예측 권 수로 판단: 목표보다 많으면 앞섬, 1권 모자란 정도까지는 '딱 맞게'
  const status = projected > goal ? 'ahead' : projected >= goal - 1 ? 'on' : 'behind';
  return { kind: 'track', year, goal, finished, projected, expected: round1(expected), status, gap: Math.abs(gap), perMonth };
}

/** 올해 남은 날(오늘 뺌) */
export function daysInYearLeft(today: string): number {
  const y = yearOf(today);
  return daysInYear(y) - dayOfYear(today);
}

const fmtNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** 목표 카드 한 줄 */
export function paceLine(p: Pace): string {
  switch (p.kind) {
    case 'nogoal':
      return p.finished > 0 ? `${p.year}년에 ${p.finished}권 읽었어요` : '목표를 정하면 속도를 알려 드려요';
    case 'before':
      return `1월 1일부터 세어요 · 한 달에 ${fmtNum(p.perMonth)}권이면 돼요`;
    case 'reached':
      return p.finished > p.goal ? `목표보다 ${p.finished - p.goal}권 더 읽었어요` : '올해 목표를 이뤘어요!';
    case 'early':
      return `한 달에 ${fmtNum(p.perMonth)}권이면 ${p.goal}권이에요`;
    case 'track':
      if (p.status === 'ahead') return `이 속도면 12월까지 ${p.projected}권 · 목표보다 앞서요`;
      if (p.status === 'on') return `이 속도면 12월까지 ${p.projected}권 · 딱 맞게 가고 있어요`;
      return `이 속도면 12월까지 ${p.projected}권 · 한 달에 ${fmtNum(p.perMonth)}권이면 따라잡아요`;
  }
}

// ── 공유 ──
export type YearStats = { year: number; count: number; pages: number; days: number; goal: number; best: Book | null };

export function yearStats(books: Book[], logs: Log[], goals: Record<string, number>, year: number): YearStats {
  const done = finishedIn(books, year);
  let pages = 0;
  const days = new Set<string>();
  for (const l of logs)
    if (yearOf(l.day) === year) {
      pages += l.pages;
      days.add(l.day);
    }
  const rated = done.filter((b) => b.rating);
  const best = rated.length ? rated.reduce((a, b) => ((b.rating ?? 0) > (a.rating ?? 0) ? b : a)) : null;
  return { year, count: done.length, pages, days: days.size, goal: goals[String(year)] ?? 0, best };
}

/** 공유창에 같이 보낼 글(책 제목은 넣지 않는다: 카드에만) */
export function shareMessage(s: YearStats): string {
  const goal = s.goal ? ` (목표 ${s.goal}권)` : '';
  return `${s.year}년 나의 책장: ${s.count}권 읽었어요${goal}\n나도 올해 독서 기록 시작하기 👉`;
}

/** 공유 카드를 만들 수 있는 해(다 읽은 책이 있는 해, 최근 해 먼저) */
export function shareYears(books: Book[]): number[] {
  const ys = new Set<number>();
  for (const b of books) if (b.status === 'done' && b.finished && isDay(b.finished)) ys.add(yearOf(b.finished));
  return [...ys].sort((a, b) => b - a);
}

/** 책등 높이 비율(0.7~1). 쪽수를 모르면 중간 */
export function spineHeight(pages: number | null): number {
  if (!pages) return 0.8;
  return Math.min(1, 0.7 + (Math.min(pages, 900) / 900) * 0.3);
}

/** 책등 두께 비율(0.7~1.3) */
export function spineWidth(pages: number | null): number {
  if (!pages) return 1;
  return Math.min(1.3, Math.max(0.7, 0.7 + (Math.min(pages, 800) / 800) * 0.6));
}
