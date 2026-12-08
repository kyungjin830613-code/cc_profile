// 오늘 요약 글(다른 보호자에게 보내기). 횟수·양·시간만 담고, 평가하는 말은 넣지 않는다.
import { DIAPER_NAME, SIDE_NAME, entryText, lastOf, statsFor, type Entry, type Runs } from './model';
import { addDays, clock, dateText, dayStart, durText } from './time';

export const APP_TITLE = '아기 하루 기록';
export const FOOT_NOTE = '기록용 도구예요. 아기 건강이 걱정되면 소아청소년과에 문의하세요.';

export function summaryText(entries: Entry[], baby: string, name: string, now: number, runs?: Runs, link = ''): string {
  const d0 = dayStart(now);
  const s = statsFor(entries, baby, d0, addDays(now, 1), now, runs);
  const lines: string[] = [`${name} ${dateText(now)} 기록 (${clock(now)} 기준)`, ''];
  const feedParts: string[] = [];
  if (s.breast) feedParts.push(`모유 ${s.breast}회`);
  if (s.formula) feedParts.push(`분유 ${s.formula}회`);
  if (s.pumped) feedParts.push(`유축 수유 ${s.pumped}회`);
  lines.push(`수유 ${s.feeds}회${feedParts.length ? ` (${feedParts.join(' · ')})` : ''}`);
  if (s.ml) lines.push(`분유·유축 합계 ${s.ml}ml`);
  const lastFeed = lastOf(entries, baby, (e) => e.kind === 'breast' || e.kind === 'formula' || e.kind === 'pumped');
  if (runs?.breast) lines.push(`지금 수유 중 (${clock(runs.breast.start)} 시작, ${SIDE_NAME[runs.breast.last]})`);
  else if (lastFeed) lines.push(`마지막 수유 ${clock(lastFeed.at)} · ${lastFeed.kind === 'breast' && lastFeed.side ? `모유 ${SIDE_NAME[lastFeed.side]}` : entryText(lastFeed)}`);
  const dp: string[] = [];
  if (s.pee) dp.push(`${DIAPER_NAME.pee} ${s.pee}`);
  if (s.poo) dp.push(`${DIAPER_NAME.poo} ${s.poo}`);
  if (s.both) dp.push(`${DIAPER_NAME.both} ${s.both}`);
  lines.push(`기저귀 ${s.diapers}회${dp.length ? ` (${dp.join(' · ')})` : ''}`);
  lines.push(`수면 합계 ${durText(s.sleepMs)}${runs?.sleep ? ` (${clock(runs.sleep.start)}부터 자는 중)` : ''}`);
  const extra: string[] = [];
  if (s.food) extra.push(`이유식 ${s.food}회`);
  if (s.bath) extra.push(`목욕 ${s.bath}회`);
  if (extra.length) lines.push(extra.join(' · '));
  lines.push('', `— ${APP_TITLE}`);
  if (link) lines.push(link);
  return lines.join('\n');
}
