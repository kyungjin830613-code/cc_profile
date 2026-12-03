// 게임 규칙(순수 함수). 화면은 이 함수들만 부른다. 모든 함수는 새 상태를 돌려주고 받은 상태를 바꾸지 않는다.
import {
  BOSS_TIME,
  CELLS,
  ENEMIES_PER_STAGE,
  LUCKY_EVERY,
  MAX_TIER,
  OFFLINE_CAP_SEC,
  OFFLINE_EFFICIENCY,
  OFFLINE_MIN_SEC,
  SPAWN_TIME,
  START_COINS,
  atkMult,
  coinMult,
  coinPerKill,
  dustAtkMult,
  dustCoinMult,
  enemyHp,
  isBossStage,
  prestigeGain,
  summonBaseTier,
  summonCost,
  unitPower,
  upgradeDef,
  type UpgradeId,
} from './balance';

export const SAVE_VERSION = 2;

export interface Quests {
  /** 서울 날짜 YYYY-MM-DD */
  day: string;
  summon: number;
  merge: number;
  kill: number;
  claimed: [boolean, boolean, boolean];
  bonus: boolean;
}

export interface GameState {
  v: typeof SAVE_VERSION;
  coins: number;
  /** 별가루(귀환으로 얻는 영구 재화) */
  dust: number;
  /** 0 = 빈 칸, 1~12 = 요정 단계 */
  grid: number[];
  stage: number;
  /** 이번 원정 최고 스테이지 */
  runBest: number;
  /** 모든 원정 최고 스테이지(리더보드 점수) */
  bestStage: number;
  killsInStage: number;
  enemyHp: number;
  bossLeft: number;
  spawnWait: number;
  /** 보스에 지면 앞 스테이지를 반복(자동 진행 멈춤) */
  farming: boolean;
  summonCount: number;
  /** 지금까지 만나 본 가장 높은 요정 단계(도감) */
  maxTier: number;
  upg: Record<UpgradeId, number>;
  prestiges: number;
  totals: { kills: number; summons: number; merges: number };
  attendance: { lastDay: string | null; streak: number };
  quests: Quests;
  /** 마지막으로 게임이 돌던 시각(ms) — 자리 비움 보상 기준 */
  lastSeen: number;
  settings: { haptic: boolean };
  introSeen: boolean;
}

export function emptyQuests(day: string): Quests {
  return { day, summon: 0, merge: 0, kill: 0, claimed: [false, false, false], bonus: false };
}

export function newGame(now: number, day: string): GameState {
  const grid = Array<number>(CELLS).fill(0);
  grid[0] = 1;
  grid[1] = 1;
  return {
    v: SAVE_VERSION,
    coins: START_COINS,
    dust: 0,
    grid,
    stage: 1,
    runBest: 1,
    bestStage: 1,
    killsInStage: 0,
    enemyHp: enemyHp(1),
    bossLeft: 0,
    spawnWait: SPAWN_TIME,
    farming: false,
    summonCount: 0,
    maxTier: 1,
    upg: { atk: 0, coin: 0, summon: 0 },
    prestiges: 0,
    totals: { kills: 0, summons: 0, merges: 0 },
    attendance: { lastDay: null, streak: 0 },
    quests: emptyQuests(day),
    lastSeen: now,
    settings: { haptic: true },
    introSeen: false,
  };
}

function clone(s: GameState): GameState {
  return {
    ...s,
    grid: [...s.grid],
    upg: { ...s.upg },
    totals: { ...s.totals },
    attendance: { ...s.attendance },
    quests: { ...s.quests, claimed: [...s.quests.claimed] as [boolean, boolean, boolean] },
    settings: { ...s.settings },
  };
}

// ───────── 파티 세기 ─────────

export function partyPower(s: GameState): number {
  let sum = 0;
  for (const t of s.grid) sum += unitPower(t);
  return sum * atkMult(s.upg.atk) * dustAtkMult(s.dust);
}

export function totalCoinMult(s: GameState): number {
  return coinMult(s.upg.coin) * dustCoinMult(s.dust);
}

// ───────── 소환·합치기 ─────────

export function nextSummonTier(s: GameState): number {
  const lucky = s.summonCount % LUCKY_EVERY === LUCKY_EVERY - 1;
  return Math.min(MAX_TIER, summonBaseTier(s.upg.summon) + (lucky ? 1 : 0));
}

/** 다음 행운 소환까지 남은 횟수(1이면 다음이 행운) */
export function summonsToLucky(s: GameState): number {
  return LUCKY_EVERY - (s.summonCount % LUCKY_EVERY);
}

export function currentSummonCost(s: GameState): number {
  return summonCost(s.summonCount);
}

export function firstEmpty(grid: number[]): number {
  return grid.findIndex((t) => t === 0);
}

export type SummonResult = { ok: true; state: GameState; cell: number; tier: number } | { ok: false; reason: 'full' | 'coins' };

export function summon(s: GameState): SummonResult {
  const cell = firstEmpty(s.grid);
  if (cell < 0) return { ok: false, reason: 'full' };
  const cost = currentSummonCost(s);
  if (s.coins < cost) return { ok: false, reason: 'coins' };
  const n = clone(s);
  const tier = nextSummonTier(s);
  n.coins -= cost;
  n.grid[cell] = tier;
  n.maxTier = Math.max(n.maxTier, tier);
  n.summonCount += 1;
  n.totals.summons += 1;
  n.quests.summon += 1;
  return { ok: true, state: n, cell, tier };
}

export type MoveKind = 'none' | 'move' | 'merge' | 'swap';

/** from 칸의 요정을 to 칸으로 끌어다 놓기 */
export function dropUnit(grid: number[], from: number, to: number): { grid: number[]; kind: MoveKind } {
  const inRange = (i: number) => Number.isInteger(i) && i >= 0 && i < grid.length;
  if (!inRange(from) || !inRange(to) || from === to || grid[from] === 0) return { grid, kind: 'none' };
  const g = [...grid];
  const a = g[from];
  const b = g[to];
  if (b === 0) {
    g[to] = a;
    g[from] = 0;
    return { grid: g, kind: 'move' };
  }
  if (a === b && a < MAX_TIER) {
    g[to] = a + 1;
    g[from] = 0;
    return { grid: g, kind: 'merge' };
  }
  g[to] = a;
  g[from] = b;
  return { grid: g, kind: 'swap' };
}

export function canMergeAny(grid: number[]): boolean {
  const seen = new Set<number>();
  for (const t of grid) {
    if (t === 0 || t >= MAX_TIER) continue;
    if (seen.has(t)) return true;
    seen.add(t);
  }
  return false;
}

/** 같은 단계끼리 모두 합치기(낮은 단계부터, 앞 칸으로 모음). 더 합칠 게 없을 때까지 반복 */
export function mergeAll(grid: number[]): { grid: number[]; merges: number; cells: number[] } {
  const g = [...grid];
  let merges = 0;
  const cells = new Set<number>();
  for (let guard = 0; guard < 100; guard++) {
    let did = false;
    for (let t = 1; t < MAX_TIER; t++) {
      const idx = g.map((v, i) => (v === t ? i : -1)).filter((i) => i >= 0);
      for (let k = 0; k + 1 < idx.length; k += 2) {
        g[idx[k]] = t + 1;
        g[idx[k + 1]] = 0;
        cells.add(idx[k]);
        cells.delete(idx[k + 1]);
        merges += 1;
        did = true;
      }
    }
    if (!did) break;
  }
  return { grid: g, merges, cells: [...cells] };
}

export function applyDrop(s: GameState, from: number, to: number): { state: GameState; kind: MoveKind } {
  const r = dropUnit(s.grid, from, to);
  if (r.kind === 'none') return { state: s, kind: 'none' };
  const n = clone(s);
  n.grid = r.grid;
  if (r.kind === 'merge') {
    n.maxTier = Math.max(n.maxTier, r.grid[to]);
    n.totals.merges += 1;
    n.quests.merge += 1;
  }
  return { state: n, kind: r.kind };
}

export function applyMergeAll(s: GameState): { state: GameState; merges: number; cells: number[] } {
  const r = mergeAll(s.grid);
  if (r.merges === 0) return { state: s, merges: 0, cells: [] };
  const n = clone(s);
  n.grid = r.grid;
  n.maxTier = Math.max(n.maxTier, ...r.grid);
  n.totals.merges += r.merges;
  n.quests.merge += r.merges;
  return { state: n, merges: r.merges, cells: r.cells };
}

// ───────── 강화 ─────────

export function upgradeCost(s: GameState, id: UpgradeId): number {
  return upgradeDef(id).cost(s.upg[id]);
}
export function upgradeMaxed(s: GameState, id: UpgradeId): boolean {
  return s.upg[id] >= upgradeDef(id).max;
}

export function buyUpgrade(s: GameState, id: UpgradeId): GameState | null {
  if (upgradeMaxed(s, id)) return null;
  const cost = upgradeCost(s, id);
  if (s.coins < cost) return null;
  const n = clone(s);
  n.coins -= cost;
  n.upg[id] += 1;
  return n;
}

// ───────── 전투 ─────────

export interface StepEvents {
  kills: number;
  coins: number;
  stageUp: number;
  bossWin: boolean;
  bossFail: boolean;
  bossStart: boolean;
}

function spawn(n: GameState): void {
  n.enemyHp = enemyHp(n.stage);
  n.spawnWait = SPAWN_TIME;
  n.bossLeft = isBossStage(n.stage) ? BOSS_TIME : 0;
}

/** dt초만큼 자동 전투를 진행한다. 큰 dt도 정확히(처치 여러 번) 계산한다 */
export function step(s: GameState, dtSec: number): { state: GameState; ev: StepEvents } {
  const ev: StepEvents = { kills: 0, coins: 0, stageUp: 0, bossWin: false, bossFail: false, bossStart: false };
  if (!(dtSec > 0) || !Number.isFinite(dtSec)) return { state: s, ev };
  const n = clone(s);
  const dps = partyPower(n);
  const cm = totalCoinMult(n);
  let rem = Math.min(dtSec, 3600);
  for (let guard = 0; rem > 1e-9 && guard < 100000; guard++) {
    if (n.spawnWait > 0) {
      const w = Math.min(n.spawnWait, rem);
      n.spawnWait -= w;
      rem -= w;
      continue;
    }
    const boss = isBossStage(n.stage);
    const ttk = dps > 0 ? n.enemyHp / dps : Infinity;
    if (boss && n.bossLeft < ttk && n.bossLeft <= rem) {
      // 시간 안에 못 걷었다 → 앞 스테이지로 물러나 반복
      rem -= n.bossLeft;
      ev.bossFail = true;
      n.stage = Math.max(1, n.stage - 1);
      n.farming = true;
      n.killsInStage = 0;
      spawn(n);
      continue;
    }
    if (ttk > rem) {
      n.enemyHp -= dps * rem;
      if (boss) n.bossLeft -= rem;
      rem = 0;
      break;
    }
    // 처치
    rem -= ttk;
    const c = coinPerKill(n.stage) * cm;
    n.coins += c;
    ev.coins += c;
    ev.kills += 1;
    n.totals.kills += 1;
    n.quests.kill += 1;
    if (boss) {
      ev.bossWin = true;
      n.stage += 1;
      n.killsInStage = 0;
      ev.stageUp += 1;
    } else {
      n.killsInStage += 1;
      if (n.killsInStage >= ENEMIES_PER_STAGE) {
        n.killsInStage = 0;
        if (!n.farming) {
          n.stage += 1;
          ev.stageUp += 1;
          if (isBossStage(n.stage)) ev.bossStart = true;
        }
      }
    }
    n.runBest = Math.max(n.runBest, n.stage);
    n.bestStage = Math.max(n.bestStage, n.stage);
    spawn(n);
  }
  return { state: n, ev };
}

/** 보스에 다시 도전(반복 중일 때) */
export function challengeBoss(s: GameState): GameState {
  if (!s.farming) return s;
  const n = clone(s);
  n.farming = false;
  n.stage = s.stage + 1;
  n.killsInStage = 0;
  spawn(n);
  if (!isBossStage(n.stage)) n.bossLeft = 0;
  return n;
}

// ───────── 자리 비움 보상 ─────────

/** 자리 비운 동안 초당 별사탕(켜 둔 것의 OFFLINE_EFFICIENCY 배) */
export function offlineRate(s: GameState): number {
  const stage = isBossStage(s.stage) ? Math.max(1, s.stage - 1) : s.stage;
  const dps = partyPower(s);
  if (dps <= 0) return 0;
  const perKill = enemyHp(stage) / dps + SPAWN_TIME;
  return (coinPerKill(stage) * totalCoinMult(s) * OFFLINE_EFFICIENCY) / perKill;
}

export interface OfflineReward {
  seconds: number;
  coins: number;
  capped: boolean;
}

/**
 * lastSeen부터 now까지 비운 시간의 보상. 시계를 뒤로 돌렸거나(음수) 값이 이상하면 0.
 * 8시간을 넘으면 8시간까지만.
 */
export function offlineReward(s: GameState, now: number): OfflineReward {
  const none = { seconds: 0, coins: 0, capped: false };
  if (!Number.isFinite(now) || !Number.isFinite(s.lastSeen)) return none;
  const away = (now - s.lastSeen) / 1000;
  if (!(away >= OFFLINE_MIN_SEC)) return none;
  const seconds = Math.min(away, OFFLINE_CAP_SEC);
  return { seconds, coins: Math.floor(offlineRate(s) * seconds), capped: away > OFFLINE_CAP_SEC };
}

/**
 * 보상을 받고(배수 적용) 기준 시각을 옮긴다. 기준 시각은 절대 뒤로 가지 않는다:
 * 시계를 앞으로 돌려 보상을 받은 뒤 되돌리면, 실제 시간이 그 시각을 지날 때까지 보상이 없다.
 */
export function settleOffline(s: GameState, now: number, multiplier: 1 | 2): { state: GameState; coins: number } {
  const r = offlineReward(s, now);
  const n = clone(s);
  const coins = r.coins * multiplier;
  n.coins += coins;
  n.lastSeen = Number.isFinite(now) ? Math.max(n.lastSeen, now) : n.lastSeen;
  return { state: n, coins };
}

export function touch(s: GameState, now: number): GameState {
  if (!Number.isFinite(now) || now <= s.lastSeen) return s;
  return { ...s, lastSeen: now };
}

// ───────── 귀환(환생) ─────────

export function canPrestige(s: GameState): boolean {
  return prestigeGain(s.runBest) > 0;
}

export function prestige(s: GameState): GameState | null {
  const gain = prestigeGain(s.runBest);
  if (gain <= 0) return null;
  const n = clone(s);
  n.dust += gain;
  n.prestiges += 1;
  n.coins = START_COINS;
  n.grid = Array<number>(CELLS).fill(0);
  n.grid[0] = 1;
  n.grid[1] = 1;
  n.stage = 1;
  n.runBest = 1;
  n.killsInStage = 0;
  n.farming = false;
  n.summonCount = 0;
  n.upg = { atk: 0, coin: 0, summon: 0 };
  spawn(n);
  return n;
}

export function setCoins(s: GameState, coins: number): GameState {
  return { ...s, coins };
}

export { clone as cloneState };
