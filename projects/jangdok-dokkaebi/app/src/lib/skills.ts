// 힘(스킬) 8가지와 고르기·진화 규칙. 이름·수치·설명은 이 게임을 위해 새로 만든 것.
// 규칙: 반딧불 단지가 차면 힘 3개 중 1개를 고른다. 같은 힘을 다시 고르면 단계가 오르고, 3단계가 되면 '진화'한다.
// 모든 힘이 3단계가 되면(또는 남은 힘이 3개보다 적으면) 몇 번이고 고를 수 있는 '장독 닦기'·'불씨 키우기'로 채운다.
import { nextRand } from './rng';

export type SkillId = 'orb' | 'gust' | 'flies' | 'lamp' | 'rope' | 'needle' | 'moon' | 'lid';
export type ExtraId = 'heal' | 'power';
export type OfferId = SkillId | ExtraId;

export const MAX_LEVEL = 3;

export interface SkillDef {
  id: SkillId;
  name: string;
  /** 3단계(진화) 이름 */
  evolved: string;
  /** 단계별 설명: [0] = 1단계를 얻을 때, [1] = 2단계, [2] = 진화 */
  lines: [string, string, string];
  color: string;
}

export const SKILLS: SkillDef[] = [
  {
    id: 'orb',
    name: '도깨비불 구슬',
    evolved: '쌍둥이 도깨비불',
    lines: ['가까운 검댕이에게 불구슬을 쏴요', '불구슬이 더 세고 더 빨라져요', '구슬 3개를 부채꼴로 쏘고, 1마리를 뚫어요'],
    color: '#7fe3ff',
  },
  {
    id: 'gust',
    name: '뚝딱 바람',
    evolved: '뚝딱 회오리',
    lines: ['3초마다 도깨비불 둘레에 바람을 일으켜요', '바람이 더 넓고 자주 불어요', '큰 회오리가 검댕이를 밀어내요'],
    color: '#b8f28a',
  },
  {
    id: 'flies',
    name: '반딧불 친구',
    evolved: '은하수 반딧불',
    lines: ['반딧불 2마리가 도깨비불 곁을 돌아요', '3마리가 되고 더 세져요', '5마리가 넓게 돌며 크게 털어요'],
    color: '#ffe066',
  },
  {
    id: 'lamp',
    name: '청사초롱',
    evolved: '초롱 잔치',
    lines: ['장독대 옆 초롱이 가까운 검댕이를 쏴요', '초롱이 양쪽에 하나씩 걸려요', '초롱 3개가 빠르게 쏴요'],
    color: '#ff8a8a',
  },
  {
    id: 'rope',
    name: '고추 금줄',
    evolved: '숯고추 금줄',
    lines: ['장독대 둘레 금줄 안에서 검댕이가 느려지고 조금씩 털려요', '더 느려지고 더 많이 털려요', '금줄이 넓어지고 아주 느려져요'],
    color: '#ff7043',
  },
  {
    id: 'needle',
    name: '솔잎 바늘',
    evolved: '솔바람',
    lines: ['솔잎 8개가 사방으로 퍼져요', '솔잎 12개, 더 자주 퍼져요', '솔잎 16개가 2마리씩 뚫어요'],
    color: '#66d19e',
  },
  {
    id: 'moon',
    name: '보름달빛',
    evolved: '한가위 달빛',
    lines: ['가장 튼튼한 검댕이에게 달빛을 내려요', '달빛이 더 세고 자주 내려요', '달빛 두 줄기가 한꺼번에 내려요'],
    color: '#fff3c4',
  },
  {
    id: 'lid',
    name: '옹기 뚜껑',
    evolved: '옹기장이 손길',
    lines: ['장독 체력 +20, 받는 얼룩 15% 줄어요', '체력 +20, 30% 줄고 조금씩 나아요', '체력 +30, 40% 줄고 빨리 나아요'],
    color: '#d7a26c',
  },
];

export const EXTRAS: Record<ExtraId, { name: string; line: string; color: string }> = {
  heal: { name: '장독 닦기', line: '장독 체력을 40 채워요', color: '#9ad0ff' },
  power: { name: '불씨 키우기', line: '모든 힘이 10% 세져요', color: '#ffb74d' },
};

export function skillDef(id: SkillId): SkillDef {
  return SKILLS.find((s) => s.id === id)!;
}

export function isSkill(id: OfferId): id is SkillId {
  return id !== 'heal' && id !== 'power';
}

export type Levels = Record<SkillId, number>;

export function emptyLevels(): Levels {
  return { orb: 1, gust: 0, flies: 0, lamp: 0, rope: 0, needle: 0, moon: 0, lid: 0 };
}

/** 고를 수 있는 3개. 같은 것이 두 번 나오지 않는다. 3단계가 된 힘은 안 나온다. */
export function makeOffer(levels: Levels, rng: { seed: number }, count = 3): OfferId[] {
  const pool: SkillId[] = SKILLS.map((s) => s.id).filter((id) => levels[id] < MAX_LEVEL);
  const out: OfferId[] = [];
  // 이미 가진 힘(진화가 가까운 것)이 조금 더 자주 나오게: 가진 힘은 두 장씩 넣는다
  const bag: SkillId[] = [];
  for (const id of pool) {
    bag.push(id);
    if (levels[id] > 0) bag.push(id);
  }
  while (out.length < count && bag.length > 0) {
    const pick = bag[Math.floor(nextRand(rng) * bag.length)];
    out.push(pick);
    for (let i = bag.length - 1; i >= 0; i--) if (bag[i] === pick) bag.splice(i, 1);
  }
  for (const extra of ['power', 'heal'] as ExtraId[]) if (out.length < count) out.push(extra);
  return out;
}

/** 고른 힘의 단계를 올린다. 진화(3단계)에 닿으면 evolved=true */
export function pickSkill(levels: Levels, id: SkillId): { levels: Levels; evolved: boolean } {
  const cur = levels[id];
  if (cur >= MAX_LEVEL) return { levels, evolved: false };
  const next = { ...levels, [id]: cur + 1 };
  return { levels: next, evolved: cur + 1 === MAX_LEVEL };
}

/** 카드에 쓸 이름(다음 단계 기준)과 설명 */
export function offerText(levels: Levels, id: OfferId): { name: string; line: string; nextLevel: number; evolve: boolean } {
  if (!isSkill(id)) return { name: EXTRAS[id].name, line: EXTRAS[id].line, nextLevel: 0, evolve: false };
  const d = skillDef(id);
  const nextLevel = Math.min(MAX_LEVEL, levels[id] + 1);
  return { name: nextLevel === MAX_LEVEL ? d.evolved : d.name, line: d.lines[nextLevel - 1], nextLevel, evolve: nextLevel === MAX_LEVEL };
}

// ───────── 단계별 수치(엔진이 읽는다) ─────────

export const ORB = [
  null,
  { dmg: 10, every: 0.5, shots: 1, pierce: 0, range: 250 },
  { dmg: 15, every: 0.4, shots: 1, pierce: 0, range: 270 },
  { dmg: 19, every: 0.36, shots: 3, pierce: 1, range: 290 },
] as const;

export const GUST = [null, { dmg: 14, radius: 70, every: 3 }, { dmg: 22, radius: 92, every: 2.5 }, { dmg: 34, radius: 120, every: 2, push: 34 }] as const;

export const FLIES = [null, { count: 2, dmg: 9, radius: 46 }, { count: 3, dmg: 12, radius: 50 }, { count: 5, dmg: 17, radius: 60 }] as const;

export const LAMP = [null, { count: 1, dmg: 9, every: 1, range: 220 }, { count: 2, dmg: 12, every: 0.9, range: 230 }, { count: 3, dmg: 16, every: 0.65, range: 250 }] as const;

export const ROPE = [null, { slow: 0.35, dps: 6, radius: 96 }, { slow: 0.5, dps: 11, radius: 104 }, { slow: 0.6, dps: 18, radius: 124 }] as const;

export const NEEDLE = [null, { count: 8, dmg: 9, every: 2.5, pierce: 0 }, { count: 12, dmg: 12, every: 2.1, pierce: 0 }, { count: 16, dmg: 16, every: 1.7, pierce: 2 }] as const;

export const MOON = [null, { dmg: 45, every: 4, beams: 1 }, { dmg: 75, every: 3.4, beams: 1 }, { dmg: 110, every: 3, beams: 2 }] as const;

export const LID = [
  { hp: 0, guard: 0, regen: 0 },
  { hp: 20, guard: 0.15, regen: 0 },
  { hp: 40, guard: 0.3, regen: 0.5 },
  { hp: 70, guard: 0.4, regen: 1.2 },
] as const;
