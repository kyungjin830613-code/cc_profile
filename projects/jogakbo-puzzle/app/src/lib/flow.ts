// 화면 흐름 규칙(순수 함수): 오늘의 보자기 열기 / 자유 모드 열기.
import { canPlayScored } from './daily';
import { newGame, type GameState } from './game';
import { dailySeed, freeSeed } from './rng';
import { finishGame, type FinishResult, type Save } from './store';

export interface OpenResult {
  save: Save;
  game: GameState;
  resumed: boolean;
  /** 날이 바뀌어 어제의 점수판을 그 점수로 마감했으면 그 결과 */
  closedOld: FinishResult | null;
}

/**
 * 오늘의 보자기 열기.
 * - 오늘 점수판이 진행 중이면 이어서
 * - 지난 날짜의 점수판(또는 끝났는데 마감 전에 닫힌 판)은 그 날짜·그 점수로 마감(기록) 후 새 판으로
 * - 지난 날짜의 진행 중 연습판은 버림(끝난 연습판은 줄 수만 반영)
 * - 오늘 기록이 없으면 점수판(1회), 있으면 연습판(같은 조각 순서, 기록 안 함)
 */
export function openDaily(save: Save, today: string): OpenResult {
  let s = save;
  let closedOld: FinishResult | null = null;
  const cur = s.games.daily;
  if (cur) {
    if (cur.dateKey === today && !cur.over) return { save: s, game: cur, resumed: true, closedOld };
    if (cur.practice && !cur.over) {
      s = { ...s, games: { ...s.games, daily: null } };
    } else {
      // 지난 날짜 점수판, 또는 끝났지만 마감 전에 앱이 닫힌 판 → 그 날짜·그 점수로 마감
      closedOld = finishGame(s, cur);
      s = closedOld.save;
    }
  }
  const practice = !canPlayScored(s.history, today);
  const game = newGame('daily', dailySeed(today), today, practice);
  return { save: { ...s, games: { ...s.games, daily: game } }, game, resumed: false, closedOld };
}

/** 자유 모드 열기: 진행 중이면 이어서, 아니면 새 씨앗으로 */
export function openFree(save: Save, today: string, seed = freeSeed()): OpenResult {
  const cur = save.games.free;
  if (cur && !cur.over) return { save, game: cur, resumed: true, closedOld: null };
  const closedOld = cur ? finishGame(save, cur) : null;
  const s = closedOld ? closedOld.save : save;
  const game = newGame('free', seed, today);
  return { save: { ...s, games: { ...s.games, free: game } }, game, resumed: false, closedOld };
}

/** 진행 중인 판 저장 */
export function withGame(save: Save, game: GameState): Save {
  return { ...save, games: { ...save.games, [game.mode]: game } };
}
