// 처음 시작할 때 고르는 틀 3가지. 한 번 눌러 시작하고, 이름·집안일은 나중에 바꾼다.
import type { Animal, Chore, Color, Freq, Member, Weight } from './model';

export type TemplateId = 'couple' | 'family4' | 'roommate3';
export type Template = { id: TemplateId; title: string; sub: string; members: [string, Animal, Color][]; chores: [string, Freq | 'biweekly-sun', Weight][] };

export const TEMPLATES: Template[] = [
  {
    id: 'couple',
    title: '둘이 살아요',
    sub: '신혼·동거 2명, 집안일 7가지',
    members: [
      ['민지', 'rabbit', 'pink'],
      ['준호', 'bear', 'sky'],
    ],
    chores: [
      ['설거지', { kind: 'daily' }, 2],
      ['빨래 돌리기', { kind: 'weekly', times: 2 }, 2],
      ['빨래 개기', { kind: 'weekly', times: 2 }, 1],
      ['청소기 돌리기', { kind: 'weekly', times: 2 }, 2],
      ['분리수거', { kind: 'days', days: [6] }, 2],
      ['화장실 청소', { kind: 'days', days: [5] }, 3],
      ['이불 빨래', 'biweekly-sun', 3],
    ],
  },
  {
    id: 'family4',
    title: '4인 가족',
    sub: '엄마·아빠·아이 둘, 집안일 9가지',
    members: [
      ['엄마', 'cat', 'orange'],
      ['아빠', 'bear', 'blue'],
      ['첫째', 'dog', 'green'],
      ['둘째', 'chick', 'yellow'],
    ],
    chores: [
      ['설거지', { kind: 'daily' }, 2],
      ['식탁 차리기', { kind: 'daily' }, 1],
      ['빨래 돌리기', { kind: 'weekly', times: 3 }, 2],
      ['빨래 개기', { kind: 'weekly', times: 3 }, 1],
      ['청소기 돌리기', { kind: 'weekly', times: 2 }, 2],
      ['음식물 쓰레기', { kind: 'weekly', times: 3 }, 1],
      ['분리수거', { kind: 'days', days: [2, 6] }, 2],
      ['화장실 청소', { kind: 'days', days: [5] }, 3],
      ['냉장고 정리', { kind: 'monthly', date: 1 }, 3],
    ],
  },
  {
    id: 'roommate3',
    title: '룸메이트 3명',
    sub: '공용 공간만 나눠요, 집안일 6가지',
    members: [
      ['지수', 'fox', 'orange'],
      ['하늘', 'penguin', 'sky'],
      ['도윤', 'panda', 'green'],
    ],
    chores: [
      ['주방 정리', { kind: 'daily' }, 1],
      ['거실 청소기', { kind: 'weekly', times: 2 }, 2],
      ['음식물 쓰레기', { kind: 'weekly', times: 3 }, 1],
      ['분리수거', { kind: 'days', days: [1, 4] }, 2],
      ['공용 화장실 청소', { kind: 'days', days: [5] }, 3],
      ['공용 물품 채우기', 'biweekly-sun', 1],
    ],
  },
];

/** 틀로 식구·집안일 만들기. 격주는 이번 주(weekStart)를 기준 주로 */
export function fromTemplate(id: TemplateId, weekStart: string): { members: Member[]; chores: Chore[] } {
  const t = TEMPLATES.find((x) => x.id === id) ?? TEMPLATES[0];
  return {
    members: t.members.map(([name, animal, color], i) => ({ id: `m${i + 1}`, name, animal, color, off: [] })),
    chores: t.chores.map(([name, f, weight], i) => ({ id: `c${i + 1}`, name, weight, freq: f === 'biweekly-sun' ? { kind: 'biweekly', day: 6, anchor: weekStart } : f })),
  };
}

/** 겹치지 않는 새 id(m7, c12 …). 지운 식구·집안일의 id는 지난 표에 남아 있을 수 있어 used에 같이 넣는다 */
export function newId(prefix: 'm' | 'c', used: string[]): string {
  const ids = new Set(used);
  let n = 1;
  while (ids.has(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}
