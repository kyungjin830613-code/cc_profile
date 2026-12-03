// 성장 공식(밸런스) — 숫자는 전부 여기서만 바꾼다. PRD.md '밸런스 공식표'와 같아야 한다.
// 다른 게임의 수치표를 옮겨 오지 않고, 시뮬레이션 테스트(sim.test.ts)로 직접 맞춘 값이다.

export const COLS = 5;
export const ROWS = 3;
export const CELLS = COLS * ROWS;
export const MAX_TIER = 12;

/** 일반 스테이지마다 걷어 내야 하는 먹구름 수 */
export const ENEMIES_PER_STAGE = 5;
/** 10스테이지마다 큰 먹구름(보스) */
export const BOSS_EVERY = 10;
/** 보스 제한 시간(초) */
export const BOSS_TIME = 30;
/** 먹구름이 새로 나타나는 데 걸리는 시간(초). 이 동안은 공격하지 않는다(초당 최대 처치 수 제한) */
export const SPAWN_TIME = 0.35;

/** 자리 비움 보상 최대 시간(초) = 8시간 */
export const OFFLINE_CAP_SEC = 8 * 3600;
/** 이보다 짧게 비우면 보상 창을 띄우지 않는다 */
export const OFFLINE_MIN_SEC = 60;
/** 자리 비운 동안은 켜 둔 것보다 덜 번다 */
export const OFFLINE_EFFICIENCY = 0.5;

/** 처음 시작·귀환 직후 별사탕 */
export const START_COINS = 30;

/** 별 요정 한 명의 초당 별빛 세기. 2명 → 1명으로 합쳐도 1.2배 세지고 칸이 하나 빈다 */
export function unitPower(tier: number): number {
  if (!Number.isFinite(tier) || tier < 1) return 0;
  return 5 * 2.4 ** (Math.min(tier, MAX_TIER) - 1);
}

export function isBossStage(stage: number): boolean {
  return stage > 0 && stage % BOSS_EVERY === 0;
}

/** 먹구름 단단함(체력) */
export function enemyHp(stage: number): number {
  const base = 16 * 1.34 ** (Math.max(1, stage) - 1);
  return isBossStage(stage) ? base * 7 : base;
}

/** 먹구름 하나를 걷으면 받는 별사탕(보너스 배율 적용 전) */
export function coinPerKill(stage: number): number {
  const base = 2 * 1.2 ** (Math.max(1, stage) - 1);
  return isBossStage(stage) ? base * 12 : base;
}

/** n번째(0부터) 소환 비용. 이번 원정에서 소환한 횟수만큼 오른다 */
export function summonCost(n: number): number {
  return Math.round(10 * 1.075 ** Math.max(0, n));
}

/** 10번째 소환마다 한 단계 높은 요정(행운 소환). 무작위 없음 — 정해진 차례 */
export const LUCKY_EVERY = 10;

export type UpgradeId = 'atk' | 'coin' | 'summon';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: (lvl: number) => string;
  max: number;
  cost: (lvl: number) => number;
}

/** 모두의 별빛 세기 배율 */
export function atkMult(lvl: number): number {
  return 1.15 ** lvl;
}
/** 별사탕 배율 */
export function coinMult(lvl: number): number {
  return 1 + 0.2 * lvl;
}
/** 소환되는 요정의 기본 단계 */
export function summonBaseTier(lvl: number): number {
  return 1 + lvl;
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'atk',
    name: '별빛 세기',
    desc: (l) => `모든 요정 별빛 ×${atkMult(l).toFixed(2)}`,
    max: 200,
    cost: (l) => Math.round(25 * 1.5 ** l),
  },
  {
    id: 'coin',
    name: '별사탕 주머니',
    desc: (l) => `별사탕 +${Math.round((coinMult(l) - 1) * 100)}%`,
    max: 200,
    cost: (l) => Math.round(40 * 1.65 ** l),
  },
  {
    id: 'summon',
    name: '소환 단계',
    desc: (l) => `${summonBaseTier(l)}단계 요정이 나와요`,
    max: 6,
    cost: (l) => Math.round(400 * 10 ** l),
  },
];

export function upgradeDef(id: UpgradeId): UpgradeDef {
  return UPGRADES.find((u) => u.id === id)!;
}

/** 귀환하면 얻는 별가루. 25스테이지부터 */
export const PRESTIGE_MIN_STAGE = 25;
export function prestigeGain(runBest: number): number {
  if (!Number.isFinite(runBest) || runBest < PRESTIGE_MIN_STAGE) return 0;
  return Math.floor((runBest - 20) / 5);
}
/** 별가루 1개당 별빛 +25%, 별사탕 +10% (영구) */
export function dustAtkMult(dust: number): number {
  return 1 + 0.25 * Math.max(0, dust);
}
export function dustCoinMult(dust: number): number {
  return 1 + 0.1 * Math.max(0, dust);
}
