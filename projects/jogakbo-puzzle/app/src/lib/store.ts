// 기기 안 저장(토스 Storage / 웹 localStorage) 데이터 모양과 판 끝내기 규칙. 서버로 보내는 것은 없다.
import { addRecord, bumpStreak, EMPTY_STREAK, type DailyRecord, type Streak } from './daily';
import { isValidGame, type GameState } from './game';
import { DEFAULT_PALETTE, newlyUnlocked, PALETTES, unlockedIds, type Palette, type UnlockStats } from './palettes';

export const SAVE_KEY = 'jogakbo-puzzle.v1';

export interface Stats {
  totalLines: number;
  gamesPlayed: number;
  bestFree: number;
}

export interface Save {
  v: 1;
  onboarded: boolean;
  stats: Stats;
  streak: Streak;
  history: DailyRecord[];
  games: { daily: GameState | null; free: GameState | null };
  palette: string;
  haptics: boolean;
}

export function defaultSave(): Save {
  return {
    v: 1,
    onboarded: false,
    stats: { totalLines: 0, gamesPlayed: 0, bestFree: 0 },
    streak: { ...EMPTY_STREAK },
    history: [],
    games: { daily: null, free: null },
    palette: DEFAULT_PALETTE,
    haptics: true,
  };
}

const nonNeg = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
const isKey = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** 저장 글자를 읽는다. 깨진 값은 기본값으로 바꾸고, 망가진 판은 버린다. */
export function parseSave(raw: string | null): Save {
  const d = defaultSave();
  if (!raw) return d;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(raw);
  } catch {
    return d;
  }
  if (!o || typeof o !== 'object' || o.v !== 1) return d;
  const st = (o.stats ?? {}) as Record<string, unknown>;
  const sk = (o.streak ?? {}) as Record<string, unknown>;
  const games = (o.games ?? {}) as Record<string, unknown>;
  const history = Array.isArray(o.history)
    ? (o.history as unknown[])
        .filter((h): h is DailyRecord => !!h && typeof h === 'object' && isKey((h as DailyRecord).dateKey))
        .map((h) => ({ dateKey: h.dateKey, score: nonNeg(h.score), lines: nonNeg(h.lines) }))
    : [];
  const dedup: DailyRecord[] = [];
  for (const h of history) if (!dedup.some((x) => x.dateKey === h.dateKey)) dedup.push(h);
  const daily = isValidGame(games.daily) && games.daily.mode === 'daily' ? games.daily : null;
  const free = isValidGame(games.free) && games.free.mode === 'free' ? games.free : null;
  const palette = typeof o.palette === 'string' && PALETTES.some((p) => p.id === o.palette) ? o.palette : DEFAULT_PALETTE;
  const streak: Streak = {
    count: nonNeg(sk.count),
    last: isKey(sk.last) ? sk.last : null,
    best: Math.max(nonNeg(sk.best), nonNeg(sk.count)),
  };
  return {
    v: 1,
    onboarded: o.onboarded === true,
    stats: { totalLines: nonNeg(st.totalLines), gamesPlayed: nonNeg(st.gamesPlayed), bestFree: nonNeg(st.bestFree) },
    streak,
    history: dedup.sort((a, b) => (a.dateKey < b.dateKey ? 1 : -1)),
    games: { daily, free },
    palette,
    haptics: o.haptics !== false,
  };
}

export function unlockStats(s: Save): UnlockStats {
  return { totalLines: s.stats.totalLines, bestStreak: s.streak.best, gamesPlayed: s.stats.gamesPlayed };
}

export interface FinishResult {
  save: Save;
  /** 이번 판이 점수 기록(오늘의 보자기 1회)으로 남았나 */
  recorded: boolean;
  /** 자유 모드 최고 기록을 넘었나 */
  newBest: boolean;
  unlocked: Palette[];
}

/**
 * 판을 끝낸다(놓을 곳이 없거나 '그만하기'). 판 슬롯을 비우고 통계·기록·연속 일수·무늬 해금을 반영한다.
 * - 오늘의 보자기 점수판: 그 판의 날짜(dateKey)로 1번만 기록, 연속 일수 반영
 * - 연습판: 줄 수·판 수만 반영(점수 기록 없음)
 * - 자유 모드: 최고 점수 반영
 */
export function finishGame(save: Save, game: GameState): FinishResult {
  const before = unlockStats(save);
  const stats: Stats = {
    totalLines: save.stats.totalLines + game.lines,
    gamesPlayed: save.stats.gamesPlayed + 1,
    bestFree: game.mode === 'free' ? Math.max(save.stats.bestFree, game.score) : save.stats.bestFree,
  };
  let history = save.history;
  let streak = save.streak;
  let recorded = false;
  if (game.mode === 'daily' && !game.practice && !history.some((h) => h.dateKey === game.dateKey)) {
    history = addRecord(history, { dateKey: game.dateKey, score: game.score, lines: game.lines });
    streak = bumpStreak(streak, game.dateKey);
    recorded = true;
  }
  const games = { ...save.games, [game.mode]: null };
  const next: Save = { ...save, stats, history, streak, games };
  return {
    save: next,
    recorded,
    newBest: game.mode === 'free' && game.score > save.stats.bestFree && game.score > 0,
    unlocked: newlyUnlocked(before, unlockStats(next)),
  };
}

export function availablePalettes(s: Save): string[] {
  return unlockedIds(unlockStats(s));
}
