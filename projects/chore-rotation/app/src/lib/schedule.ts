// 집안일이 이번 주 어느 날에 있는지. 주는 월~일, 날짜는 KST 'YYYY-MM-DD'.
import { monthLength, parts, weekDays, weeksBetween } from './dates';
import { spreadDays, type Chore, type Freq } from './model';

/** 한 번의 집안일(어느 집안일을 어느 날) */
export type Occurrence = { key: string; choreId: string; date: string };

export const occKey = (choreId: string, date: string) => `${choreId}@${date}`;

/** 그 주(월요일 시작)에 이 주기가 걸리는 날짜들 */
export function datesInWeek(freq: Freq, weekStart: string): string[] {
  const days = weekDays(weekStart);
  switch (freq.kind) {
    case 'daily':
      return days;
    case 'weekly':
      return spreadDays(freq.times).map((i) => days[i]);
    case 'days':
      return [...new Set(freq.days)].filter((d) => d >= 0 && d <= 6).sort((a, b) => a - b).map((i) => days[i]);
    case 'biweekly': {
      // 기준 주(anchor가 든 주)와 짝수 주 차이일 때만. 기준보다 앞선 주도 같은 규칙(음수 나머지 처리)
      const diff = weeksBetween(freq.anchor, weekStart);
      return ((diff % 2) + 2) % 2 === 0 ? [days[freq.day]] : [];
    }
    case 'monthly':
      // 31일처럼 그 달에 없는 날은 그 달 마지막 날
      return days.filter((d) => {
        const [y, m, dd] = parts(d);
        return dd === Math.min(freq.date, monthLength(y, m));
      });
  }
}

/** 이번 주 모든 집안일(집안일 순서 → 날짜 순서) */
export function weekOccurrences(chores: Chore[], weekStart: string): Occurrence[] {
  return chores.flatMap((c) => datesInWeek(c.freq, weekStart).map((date) => ({ key: occKey(c.id, date), choreId: c.id, date })));
}

/** 한 주에 몇 번인지(설정 화면 안내용) */
export function timesPerWeek(freq: Freq, weekStart: string): number {
  return datesInWeek(freq, weekStart).length;
}
