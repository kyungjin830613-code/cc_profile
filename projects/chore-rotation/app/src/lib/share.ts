// 가족 단톡방에 보낼 '이번 주 당번표' 글. 요일별·사람별 두 가지.
import { WEEKDAYS, short, weekDays, weekRange, weekdayOf } from './dates';
import type { Chore, Member } from './model';
import { loads, type Plan } from './rotation';

export type ShareMode = 'day' | 'person';
export const APP_TITLE = '우리집 집안일 당번표';

export function shareText(plan: Plan, members: Member[], chores: Chore[], mode: ShareMode, link = ''): string {
  const name = new Map(members.map((m) => [m.id, m.name]));
  const chore = new Map(chores.map((c) => [c.id, c.name]));
  const items = plan.items.filter((a) => name.has(a.memberId) && chore.has(a.choreId));
  const lines: string[] = [`이번 주 집안일 당번표 (${weekRange(plan.weekStart)})`, ''];
  if (!items.length) lines.push('이번 주에는 정해진 집안일이 없어요.');
  else if (mode === 'day') {
    for (const day of weekDays(plan.weekStart)) {
      const today = items.filter((a) => a.date === day);
      if (!today.length) continue;
      lines.push(`[${WEEKDAYS[weekdayOf(day)]} ${short(day)}]`);
      for (const m of members) {
        const mine = today.filter((a) => a.memberId === m.id).map((a) => chore.get(a.choreId));
        if (mine.length) lines.push(`· ${m.name}: ${mine.join(', ')}`);
      }
    }
  } else {
    for (const m of members) {
      const mine = items.filter((a) => a.memberId === m.id);
      lines.push(`[${m.name}]`);
      if (!mine.length) {
        lines.push('· 이번 주는 쉬어요');
        continue;
      }
      for (const day of weekDays(plan.weekStart)) {
        const list = mine.filter((a) => a.date === day).map((a) => chore.get(a.choreId));
        if (list.length) lines.push(`· ${WEEKDAYS[weekdayOf(day)]}: ${list.join(', ')}`);
      }
    }
  }
  const t = loads(plan, members, chores);
  lines.push('', `집안일 무게 합: ${members.map((m) => `${m.name} ${t[m.id]}`).join(' · ')}`, '(가벼움 1 · 보통 2 · 힘듦 3으로 고르게 나눴어요)');
  lines.push('', `— ${APP_TITLE}`);
  if (link) lines.push(link);
  return lines.join('\n');
}
