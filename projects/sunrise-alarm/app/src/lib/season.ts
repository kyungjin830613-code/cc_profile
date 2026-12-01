// 새해 해맞이 모드(12월 1일 ~ 1월 1일, KST)와 카운트다운.
import { kstDay, parts } from './dates';
import { kstMidnight } from './sun';

/** 지금이 해맞이 모드 기간이면 맞이할 새해(연도), 아니면 null. 12/1~12/31 → 다음 해, 1/1 → 그 해 */
export function newYearTarget(nowMs: number): number | null {
  const { y, m, d } = parts(kstDay(nowMs));
  if (m === 12) return y + 1;
  if (m === 1 && d === 1) return y;
  return null;
}

export const newYearDay = (year: number) => `${year}-01-01`;

export type Countdown = { days: number; hours: number; minutes: number; seconds: number; totalSeconds: number; done: boolean };

/** target까지 남은 시간(초 내림). 지났으면 done */
export function countdown(nowMs: number, targetMs: number): Countdown {
  const total = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    totalSeconds: total,
    done: targetMs - nowMs <= 0,
  };
}

/**
 * 해맞이 단계
 * - waiting: 새해 0시 전(12월)
 * - newYearNight: 1월 1일 0시 ~ 첫 해 뜨기 전
 * - risen: 1월 1일 첫 해가 뜬 뒤
 */
export type Phase = 'waiting' | 'newYearNight' | 'risen';
export function phaseOf(nowMs: number, year: number, sunriseMs: number): Phase {
  if (nowMs < kstMidnight(newYearDay(year))) return 'waiting';
  return nowMs < sunriseMs ? 'newYearNight' : 'risen';
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
