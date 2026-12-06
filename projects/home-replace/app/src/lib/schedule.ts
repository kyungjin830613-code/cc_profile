// 교체 일정 계산(순수 함수): 다음 교체일, 남은 날, 얼마나 썼는지, 급한 순서, 묶음, 이번 달·이번 주 목록.
import { addDays, addMonths, dayKo, daysBetween, monthKey } from './dates';
import type { IconKey, Unit, Zone } from './catalog';

export type Item = {
  id: string;
  name: string;
  icon: IconKey;
  zone: Zone;
  every: number;
  unit: Unit;
  /** 마지막으로 바꾼 날(KST 'YYYY-MM-DD') */
  last: string;
  /** 바꾼 날 기록, 최근 것부터 최대 10개(last 포함) */
  history: string[];
  memo: string;
  /** 목록에서 고른 항목이면 그 id */
  catalogId?: string;
};

export const HISTORY_MAX = 10;
export const SOON_DAYS = 7;
export const LIMITS: Record<Unit, number> = { day: 365, week: 52, month: 36 };
export const UNIT_LABEL: Record<Unit, string> = { day: '일', week: '주', month: '개월' };

/** 주기 숫자를 단위 범위 안 정수로 */
export function clampEvery(n: number, unit: Unit): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(LIMITS[unit], Math.max(1, Math.round(n)));
}

/** '2주마다', '6개월마다', '1년마다', '매일' */
export function cycleLabel(every: number, unit: Unit): string {
  if (unit === 'day' && every === 1) return '매일';
  if (unit === 'week' && every === 1) return '매주';
  if (unit === 'month' && every === 1) return '매달';
  if (unit === 'month' && every % 12 === 0) return `${every / 12}년마다`;
  return `${every}${UNIT_LABEL[unit]}마다`;
}

/** 처음 날짜에서 k번째 주기 뒤의 날(달 단위는 말일 보정, 날짜가 밀리지 않게 늘 처음에서 계산) */
export function nthCycle(from: string, every: number, unit: Unit, k: number): string {
  if (unit === 'month') return addMonths(from, every * k);
  return addDays(from, every * k * (unit === 'week' ? 7 : 1));
}

export const dueDate = (it: Pick<Item, 'last' | 'every' | 'unit'>) => nthCycle(it.last, it.every, it.unit, 1);
/** 오늘부터 다음 교체일까지 남은 날(지났으면 음수) */
export const daysLeft = (it: Pick<Item, 'last' | 'every' | 'unit'>, today: string) => daysBetween(today, dueDate(it));

export type Group = 'now' | 'soon' | 'ok';
export function groupOf(left: number): Group {
  if (left <= 0) return 'now';
  if (left <= SOON_DAYS) return 'soon';
  return 'ok';
}
export const GROUP_LABEL: Record<Group, string> = { now: '오늘 교체', soon: '곧 교체 · 7일 이내', ok: '여유 있어요' };

/** 주기 가운데 얼마나 지났는지 0~1(지나면 1). 마지막 교체일이 미래면 0 */
export function usedRatio(it: Pick<Item, 'last' | 'every' | 'unit'>, today: string): number {
  const total = daysBetween(it.last, dueDate(it));
  const used = daysBetween(it.last, today);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, used / total));
}

/** D-day 칩 글자: 'D-3', '오늘', '2일 지남' */
export function dChip(left: number): string {
  if (left > 0) return `D-${left}`;
  if (left === 0) return '오늘';
  return `${-left}일 지남`;
}

/** 읽어 주기용 긴 문장 */
export function leftLine(left: number): string {
  if (left > 0) return `${left}일 남았어요`;
  if (left === 0) return '오늘 바꿀 날이에요';
  return `${-left}일 지났어요`;
}

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, 'ko') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** 급한 순서: 남은 날이 적은 것부터, 같으면 이름 순 */
export function sortByUrgency(items: Item[], today: string): Item[] {
  return items
    .map((it) => ({ it, left: daysLeft(it, today) }))
    .sort((a, b) => a.left - b.left || byName(a.it, b.it))
    .map((x) => x.it);
}

export function groupItems(items: Item[], today: string): Record<Group, Item[]> {
  const out: Record<Group, Item[]> = { now: [], soon: [], ok: [] };
  for (const it of sortByUrgency(items, today)) out[groupOf(daysLeft(it, today))].push(it);
  return out;
}

export const countByGroup = (items: Item[], today: string) => {
  const g = groupItems(items, today);
  return { now: g.now.length, soon: g.soon.length, ok: g.ok.length };
};

/** 바꾼 날 기록 정리: 같은 날은 하나, 최근 것부터, 최대 10개 */
export function normalizeHistory(list: string[]): string[] {
  return [...new Set(list)].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)).slice(0, HISTORY_MAX);
}

/** '교체했어요': 그날을 기록에 넣고 마지막 교체일을 가장 최근 날로. 미래 날짜는 받지 않는다 */
export function markReplaced(it: Item, day: string, today: string): Item {
  const d = day > today ? today : day;
  const history = normalizeHistory([d, ...it.history]);
  return { ...it, history, last: history[0] };
}

/** 기록 한 줄 지우기(마지막 하나는 지우지 않는다: 계산의 기준이라) */
export function removeHistory(it: Item, day: string): Item {
  if (it.history.length <= 1) return it;
  const history = it.history.filter((d) => d !== day);
  return { ...it, history, last: history[0] };
}

/** 기록 사이 평균 간격(일). 기록이 2개 미만이면 null */
export function averageGap(history: string[]): number | null {
  if (history.length < 2) return null;
  const h = normalizeHistory(history);
  return Math.round(daysBetween(h[h.length - 1], h[0]) / (h.length - 1));
}

export type MonthEntry = { item: Item; day: string; kind: 'due' | 'overdue' | 'done' };

/**
 * 그달 달력에 올릴 것.
 * - due: 다음 교체일과 그 뒤 반복 예정일 가운데 그달에 드는 날(오늘 이후)
 * - overdue: 이번 달을 볼 때, 이미 지난(오늘 교체) 항목은 오늘 칸에
 * - done: 그달에 실제로 바꾼 날(기록)
 */
export function monthEntries(items: Item[], ym: string, today: string): MonthEntry[] {
  const out: MonthEntry[] = [];
  const thisMonth = monthKey(today) === ym;
  for (const it of items) {
    for (const d of it.history) if (monthKey(d) === ym) out.push({ item: it, day: d, kind: 'done' });
    const late = dueDate(it) <= today;
    if (late && thisMonth) out.push({ item: it, day: today, kind: 'overdue' });
    // 반복 예정일: 오늘 뒤, 그달 안. 이미 지난 항목은 '오늘 바꾼다'고 보고 오늘부터 센다.
    // 매일 주기도 1년 치는 400번 안에 끝난다
    const base = late ? today : it.last;
    for (let k = 1; k < 400; k++) {
      const d = nthCycle(base, it.every, it.unit, k);
      if (d <= today) continue;
      const mk = monthKey(d);
      if (mk > ym) break;
      if (mk === ym) out.push({ item: it, day: d, kind: 'due' });
    }
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : byName(a.item, b.item)));
}

/** 이번 주(오늘~6일 뒤) 바꿀 것: 지난 것 포함, 급한 순서 */
export function weekList(items: Item[], today: string): { item: Item; left: number }[] {
  return sortByUrgency(items, today)
    .map((item) => ({ item, left: daysLeft(item, today) }))
    .filter((x) => x.left <= 6);
}

/** 가족에게 보낼 글. 금액·링크 없이 이름과 날짜만(앱 링크는 따로 붙인다) */
export function shareMessage(items: Item[], today: string): string {
  const list = weekList(items, today);
  const head = '[우리집 교체 달력]';
  if (!items.length) return `${head}\n아직 챙기는 항목이 없어요.`;
  if (!list.length) {
    const next = sortByUrgency(items, today)[0];
    return `${head}\n이번 주에는 바꿀 게 없어요.\n다음: ${next.name} · ${dayKo(dueDate(next))}`;
  }
  const lines = list.map(({ item, left }) => `· ${item.name} — ${left < 0 ? `${-left}일 지났어요` : left === 0 ? '오늘' : dayKo(addDays(today, left))}`);
  return `${head}\n이번 주 교체할 것 ${list.length}개\n${lines.join('\n')}`;
}
