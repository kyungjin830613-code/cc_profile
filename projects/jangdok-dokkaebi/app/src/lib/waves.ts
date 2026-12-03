// 웨이브(밤물결) 세기 공식. 숫자표가 아니라 식으로 정해서 끝없이 이어진다.
// 목표: 처음 하는 사람은 6~10웨이브, 힘 조합을 익히면 15웨이브 이상. 한 판 3~5분.

export type EnemyKind = 'soot' | 'bean' | 'pot' | 'boss';

export interface EnemyBase {
  hp: number;
  speed: number;
  r: number;
  /** 장독대에 붙어 있을 때 1초마다 깎는 체력 */
  dps: number;
  /** 털어 냈을 때 나오는 반딧불 */
  ff: number;
}

export const ENEMY: Record<EnemyKind, EnemyBase> = {
  soot: { hp: 18, speed: 34, r: 13, dps: 4, ff: 1 },
  bean: { hp: 10, speed: 60, r: 9, dps: 3, ff: 1 },
  pot: { hp: 64, speed: 22, r: 20, dps: 8, ff: 3 },
  boss: { hp: 300, speed: 15, r: 34, dps: 12, ff: 12 },
};

export const BOSS_EVERY = 5;

export function isBossWave(wave: number): boolean {
  return wave > 0 && wave % BOSS_EVERY === 0;
}

/** 웨이브 w에 나오는 검댕이 수(대장 빼고) */
export function waveCount(wave: number): number {
  return 6 + Math.floor(wave * 1.7);
}

/** 체력 배수: 처음엔 천천히, 뒤로 갈수록 빨리 오른다 */
export function hpMult(wave: number): number {
  const w = Math.max(0, wave - 1);
  return 1 + 0.3 * w + 0.055 * w * w;
}

/** 속도 배수: 조금만 오르고 1.5배에서 멈춘다 */
export function speedMult(wave: number): number {
  return Math.min(1.5, 1 + 0.025 * Math.max(0, wave - 1));
}

/** 검댕이가 나오는 간격(초) */
export function spawnGap(wave: number): number {
  return Math.max(0.28, 0.9 - 0.045 * wave);
}

/** 웨이브 안 i번째 검댕이의 종류(0부터). 무작위 대신 정해진 규칙이라 같은 웨이브는 늘 같은 구성 */
export function kindAt(wave: number, i: number): EnemyKind {
  if (wave >= 3 && i % 7 === 6) return 'pot';
  if (wave >= 2 && i % 3 === 1) return 'bean';
  if (wave >= 8 && i % 11 === 4) return 'pot';
  return 'soot';
}

/** 실제 수치(웨이브 배수 반영) */
export function enemyStats(kind: EnemyKind, wave: number): EnemyBase {
  const b = ENEMY[kind];
  const hm = hpMult(wave) * (kind === 'boss' ? 1 + 0.1 * Math.floor(wave / BOSS_EVERY - 1) : 1);
  return {
    hp: Math.round(b.hp * hm),
    speed: b.speed * speedMult(wave),
    r: b.r,
    dps: b.dps * (1 + 0.06 * Math.max(0, wave - 1)),
    ff: b.ff,
  };
}

/** 반딧불 단지: n번째(0부터) 힘을 고르려면 모아야 하는 반딧불 */
export function fireflyNeed(n: number): number {
  return 3 + 2 * n + Math.floor(n * n * 0.25);
}
