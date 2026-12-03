// 공유 카드(1080×1350) 배치와 문구. 이름 같은 개인정보는 넣지 않는다(점수·판 그림·날짜만).
import { dotDate } from './daily';
import type { GameState } from './game';

export const CARD_W = 1080;
export const CARD_H = 1350;

export interface CardLayout {
  w: number;
  h: number;
  board: { x: number; y: number; size: number };
  cell: number;
  gap: number;
  pad: number;
  titleY: number;
  kickerY: number;
  scoreY: number;
  metaY: number;
  footY: number;
}

export function cardLayout(): CardLayout {
  const size = 720;
  const pad = 28;
  const gap = 8;
  const cell = (size - pad * 2 - gap * 7) / 8;
  return {
    w: CARD_W,
    h: CARD_H,
    board: { x: (CARD_W - size) / 2, y: 430, size },
    cell,
    gap,
    pad,
    kickerY: 118,
    titleY: 190,
    scoreY: 320,
    metaY: 385,
    footY: CARD_H - 80,
  };
}

export interface CardTexts {
  kicker: string;
  title: string;
  score: string;
  meta: string;
  foot: string;
}

export function cardTexts(g: Pick<GameState, 'mode' | 'practice' | 'dateKey' | 'score' | 'lines'>, streak: number): CardTexts {
  const daily = g.mode === 'daily';
  const kicker = daily ? `오늘의 보자기 · ${dotDate(g.dateKey)}${g.practice ? ' (연습)' : ''}` : `자유 모드 · ${dotDate(g.dateKey)}`;
  const meta = [`바느질 ${g.lines}줄`, daily && !g.practice && streak > 0 ? `${streak}일 연속` : ''].filter(Boolean).join(' · ');
  return { kicker, title: '조각보 퍼즐', score: `${g.score.toLocaleString('ko-KR')}점`, meta, foot: "토스 '조각보 퍼즐'에서 같은 조각으로 겨뤄 봐요" };
}

export function cardMessage(g: Pick<GameState, 'mode' | 'practice' | 'dateKey' | 'score' | 'lines'>, streak: number): string {
  const t = cardTexts(g, streak);
  return `${t.title} ${t.kicker}\n${t.score} · ${t.meta}\n같은 조각으로 도전해 봐요 👉`;
}
