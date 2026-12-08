// 공유할 결과 글. 사용자가 넣은 이름·결과 칸과 결과 코드만 담는다.
import { codeOf, prettyCode } from './rng';
import { teamName, TEAM_LOOK } from './teams';

export const APP_TITLE = '사다리 팀 나누기';
export const FAIR_NOTE = '공정하게 섞었어요';
export const CODE_NOTE = '같은 명단·같은 설정에 이 코드를 넣으면 같은 결과가 나와요';

const tail = (seed: number, link: string) => {
  const lines = ['', `결과 코드 ${prettyCode(codeOf(seed))} (${CODE_NOTE})`, `${FAIR_NOTE} — ${APP_TITLE}`];
  if (link) lines.push(link);
  return lines;
};

/** 사다리: 이름 → 결과. 같은 결과끼리 모아 먼저 보여 준다(당번이 누구인지 한눈에) */
export function ladderText(names: string[], labels: string[], result: number[], seed: number, link = ''): string {
  const lines = [`사다리 결과 (${names.length}명)`, ''];
  const groups = new Map<string, string[]>();
  names.forEach((nm, i) => {
    const lb = labels[result[i]];
    groups.set(lb, [...(groups.get(lb) ?? []), nm]);
  });
  // 적은 사람이 받은 결과(당번 등)를 먼저
  const sorted = [...groups.entries()].sort((a, b) => a[1].length - b[1].length);
  for (const [lb, who] of sorted) lines.push(`${lb}: ${who.join(', ')}`);
  return [...lines, ...tail(seed, link)].join('\n');
}

export function teamsText(teams: string[][], seed: number, link = ''): string {
  const n = teams.reduce((s, t) => s + t.length, 0);
  const lines = [`팀 나누기 결과 (${n}명 · ${teams.length}팀)`, ''];
  teams.forEach((t, i) => lines.push(`${TEAM_LOOK[i % TEAM_LOOK.length].emoji} ${teamName(i)} (${t.length}명): ${t.join(', ')}`));
  return [...lines, ...tail(seed, link)].join('\n');
}

export function orderText(order: string[], seed: number, link = ''): string {
  const lines = [`순서 정하기 결과 (${order.length}명)`, ''];
  order.forEach((nm, i) => lines.push(`${i + 1}. ${nm}`));
  return [...lines, ...tail(seed, link)].join('\n');
}
