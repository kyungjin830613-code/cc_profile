import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  BOSS_TIME,
  CELLS,
  ENEMIES_PER_STAGE,
  LUCKY_EVERY,
  MAX_TIER,
  OFFLINE_CAP_SEC,
  OFFLINE_EFFICIENCY,
  SPAWN_TIME,
  START_COINS,
  UPGRADES,
  coinPerKill,
  enemyHp,
  isBossStage,
  prestigeGain,
  summonCost,
  unitPower,
} from './balance';
import {
  applyDrop,
  applyMergeAll,
  buyUpgrade,
  canMergeAny,
  canPrestige,
  challengeBoss,
  currentSummonCost,
  dropUnit,
  mergeAll,
  newGame,
  nextSummonTier,
  offlineRate,
  offlineReward,
  partyPower,
  prestige,
  settleOffline,
  step,
  summon,
  summonsToLucky,
  upgradeCost,
  type GameState,
} from './game';
import {
  ATTEND_DAYS,
  QUESTS,
  addDays,
  attend,
  attendReward,
  canAttend,
  canClaimBonus,
  canClaimQuest,
  claimBonus,
  claimQuest,
  dayKey,
  ensureQuestDay,
  msToKstMidnight,
  nextAttendDay,
  questBadge,
} from './daily';
import { SAVE_KEY, parseSave, serialize } from './save';
import { fmt, fmtDuration } from './format';
import { UNITS } from './units';
import { simulate } from './sim';

const T0 = Date.parse('2026-12-03T11:10:00Z'); // 서울 20:10
const DAY = '2026-12-03';
const g = (over: Partial<GameState> = {}): GameState => ({ ...newGame(T0, DAY), ...over });
const grid = (cells: Record<number, number>) => {
  const a = Array<number>(CELLS).fill(0);
  for (const [k, v] of Object.entries(cells)) a[Number(k)] = v;
  return a;
};

describe('밸런스 공식', () => {
  it('합치면 둘보다 세다(1.2배)', () => {
    for (let t = 1; t < MAX_TIER; t++) expect(unitPower(t + 1)).toBeCloseTo(unitPower(t) * 2 * 1.2, 6);
  });
  it('이상한 단계는 0', () => {
    expect(unitPower(0)).toBe(0);
    expect(unitPower(-3)).toBe(0);
    expect(unitPower(NaN)).toBe(0);
  });
  it('10스테이지마다 보스', () => {
    expect([9, 10, 11, 20, 30].map(isBossStage)).toEqual([false, true, false, true, true]);
    expect(isBossStage(0)).toBe(false);
  });
  it('보스는 앞 스테이지보다 훨씬 단단하고 보상도 크다', () => {
    expect(enemyHp(10)).toBeGreaterThan(enemyHp(9) * 5);
    expect(coinPerKill(10)).toBeGreaterThan(coinPerKill(9) * 10);
  });
  it('먹구름 체력이 별사탕보다 빨리 늘어난다(언젠가 벽 → 귀환 이유)', () => {
    expect(enemyHp(50) / enemyHp(1)).toBeGreaterThan((coinPerKill(50) / coinPerKill(1)) * 10);
  });
  it('소환 비용은 계속 오른다', () => {
    for (let n = 0; n < 100; n++) expect(summonCost(n + 1)).toBeGreaterThanOrEqual(summonCost(n));
    expect(summonCost(0)).toBe(10);
  });
  it('강화 비용은 단계마다 오른다', () => {
    for (const u of UPGRADES) for (let l = 0; l < 5; l++) expect(u.cost(l + 1)).toBeGreaterThan(u.cost(l));
  });
  it('귀환 별가루: 25스테이지 전엔 0', () => {
    expect([1, 24, 25, 30, 40, 50].map(prestigeGain)).toEqual([0, 0, 1, 2, 4, 6]);
    expect(prestigeGain(NaN)).toBe(0);
  });
});

describe('소환(확률 없음)', () => {
  it('첫 빈 칸에 1단계, 비용만큼 빠진다', () => {
    const r = summon(g({ coins: 100 }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.cell).toBe(2);
    expect(r.tier).toBe(1);
    expect(r.state.coins).toBe(90);
    expect(r.state.summonCount).toBe(1);
  });
  it('별사탕이 모자라면 못 부른다', () => {
    expect(summon(g({ coins: 9 }))).toEqual({ ok: false, reason: 'coins' });
  });
  it('칸이 꽉 차면 못 부른다', () => {
    expect(summon(g({ coins: 1e9, grid: Array(CELLS).fill(1) }))).toEqual({ ok: false, reason: 'full' });
  });
  it('10번째마다 한 단계 높은 요정(정해진 차례)', () => {
    let s = g({ coins: 1e12, grid: Array(CELLS).fill(0) });
    const tiers: number[] = [];
    for (let i = 0; i < 20; i++) {
      const r = summon(s);
      if (!r.ok) throw new Error('x');
      tiers.push(r.tier);
      s = { ...r.state, grid: Array(CELLS).fill(0) };
    }
    expect(tiers.filter((t) => t === 2).length).toBe(2);
    expect(tiers[LUCKY_EVERY - 1]).toBe(2);
    expect(tiers[2 * LUCKY_EVERY - 1]).toBe(2);
  });
  it('행운까지 남은 횟수', () => {
    expect(summonsToLucky(g({ summonCount: 0 }))).toBe(10);
    expect(summonsToLucky(g({ summonCount: 9 }))).toBe(1);
    expect(nextSummonTier(g({ summonCount: 9 }))).toBe(2);
  });
  it('소환 단계 강화하면 높은 요정', () => {
    expect(nextSummonTier(g({ upg: { atk: 0, coin: 0, summon: 3 } }))).toBe(4);
  });
  it('같은 상태에서 소환하면 늘 같은 결과(무작위 없음)', () => {
    const s = g({ coins: 1000, summonCount: 37 });
    expect(summon(s)).toEqual(summon(s));
  });
  it('원래 상태는 바뀌지 않는다', () => {
    const s = g({ coins: 100 });
    const copy = JSON.stringify(s);
    summon(s);
    expect(JSON.stringify(s)).toBe(copy);
  });
  it('소환하면 오늘의 임무 진행', () => {
    const r = summon(g({ coins: 100 }));
    expect(r.ok && r.state.quests.summon).toBe(1);
  });
});

describe('합치기 규칙', () => {
  it('같은 단계 둘 → 한 단계 위', () => {
    const r = dropUnit(grid({ 0: 3, 4: 3 }), 0, 4);
    expect(r.kind).toBe('merge');
    expect(r.grid[4]).toBe(4);
    expect(r.grid[0]).toBe(0);
  });
  it('빈 칸으로 끌면 옮기기', () => {
    const r = dropUnit(grid({ 0: 2 }), 0, 7);
    expect(r.kind).toBe('move');
    expect(r.grid[7]).toBe(2);
  });
  it('다른 단계끼리는 자리 바꾸기', () => {
    const r = dropUnit(grid({ 0: 2, 1: 5 }), 0, 1);
    expect(r.kind).toBe('swap');
    expect([r.grid[0], r.grid[1]]).toEqual([5, 2]);
  });
  it('최고 단계끼리는 안 합쳐진다', () => {
    const r = dropUnit(grid({ 0: MAX_TIER, 1: MAX_TIER }), 0, 1);
    expect(r.kind).toBe('swap');
    expect(r.grid.filter((t) => t === MAX_TIER).length).toBe(2);
  });
  it('빈 칸을 끌거나 제자리·범위 밖은 아무 일 없음', () => {
    const base = grid({ 1: 2 });
    expect(dropUnit(base, 0, 1).kind).toBe('none');
    expect(dropUnit(base, 1, 1).kind).toBe('none');
    expect(dropUnit(base, 1, 99).kind).toBe('none');
    expect(dropUnit(base, -1, 1).kind).toBe('none');
  });
  it('합치기 전후 요정 세기 합은 늘어난다', () => {
    const before = g({ grid: grid({ 0: 4, 1: 4 }) });
    const after = applyDrop(before, 0, 1).state;
    expect(partyPower(after)).toBeGreaterThan(partyPower(before));
  });
  it('합치기 횟수·임무 집계', () => {
    const r = applyDrop(g({ grid: grid({ 0: 1, 1: 1 }) }), 0, 1);
    expect(r.state.totals.merges).toBe(1);
    expect(r.state.quests.merge).toBe(1);
  });
  it('모두 합치기: 1단계 4개 → 3단계 1개', () => {
    const r = mergeAll(grid({ 0: 1, 3: 1, 5: 1, 9: 1 }));
    expect(r.merges).toBe(3);
    expect(r.grid.filter((t) => t > 0)).toEqual([3]);
  });
  it('모두 합치기: 짝 없는 건 남긴다', () => {
    const r = mergeAll(grid({ 0: 1, 1: 1, 2: 1, 3: 5 }));
    expect(r.grid.filter((t) => t > 0).sort()).toEqual([1, 2, 5]);
  });
  it('모두 합치기는 요정 수를 늘리지 않고, 세기를 줄이지 않는다', () => {
    const src = [1, 1, 2, 2, 2, 3, 4, 4, 4, 4, 7, 7, 12, 12, 0];
    const r = mergeAll(src);
    const pw = (a: number[]) => a.reduce((x, t) => x + unitPower(t), 0);
    expect(r.grid.filter(Boolean).length).toBeLessThan(src.filter(Boolean).length);
    expect(pw(r.grid)).toBeGreaterThan(pw(src));
    expect(canMergeAny(r.grid)).toBe(false);
  });
  it('합칠 게 없으면 상태 그대로', () => {
    const s = g({ grid: grid({ 0: 1, 1: 2 }) });
    expect(applyMergeAll(s).state).toBe(s);
  });
});

describe('요정 도감', () => {
  it('합쳐서 새 단계를 만나면 도감에 남는다', () => {
    const s = applyDrop(g({ grid: grid({ 0: 3, 1: 3 }), maxTier: 3 }), 0, 1).state;
    expect(s.maxTier).toBe(4);
  });
  it('모두 합치기·소환도 도감을 채운다', () => {
    expect(applyMergeAll(g({ grid: grid({ 0: 1, 1: 1, 2: 1, 3: 1 }) })).state.maxTier).toBe(3);
    const r = summon(g({ coins: 1e9, upg: { atk: 0, coin: 0, summon: 4 } }));
    expect(r.ok && r.state.maxTier).toBe(5);
  });
  it('귀환해도 도감은 남는다', () => {
    expect(prestige(g({ runBest: 30, maxTier: 9 }))!.maxTier).toBe(9);
  });
  it('12단계 이름이 모두 다르다', () => {
    expect(new Set(UNITS.map((u) => u.name)).size).toBe(MAX_TIER);
    expect(UNITS.map((u) => u.tier)).toEqual(Array.from({ length: MAX_TIER }, (_, i) => i + 1));
  });
});

describe('강화', () => {
  it('돈이 있으면 사고, 없으면 못 산다', () => {
    const s = g({ coins: 25 });
    expect(buyUpgrade(s, 'atk')?.upg.atk).toBe(1);
    expect(buyUpgrade(g({ coins: 24 }), 'atk')).toBeNull();
  });
  it('공격 강화는 파티 세기를 올린다', () => {
    const s = g({ coins: 1e6 });
    expect(partyPower(buyUpgrade(s, 'atk')!)).toBeCloseTo(partyPower(s) * 1.15, 6);
  });
  it('소환 단계는 최대치에서 멈춘다', () => {
    const s = g({ coins: 1e30, upg: { atk: 0, coin: 0, summon: 6 } });
    expect(buyUpgrade(s, 'summon')).toBeNull();
  });
  it('비용은 단계에 맞게', () => {
    expect(upgradeCost(g({ upg: { atk: 2, coin: 0, summon: 0 } }), 'atk')).toBe(Math.round(25 * 1.5 ** 2));
  });
});

describe('자동 전투', () => {
  it('처음 나타나는 동안엔 공격하지 않는다', () => {
    const s = g();
    const r = step(s, SPAWN_TIME / 2);
    expect(r.state.enemyHp).toBe(s.enemyHp);
  });
  it('세기 × 시간만큼 깎는다', () => {
    const s = g({ spawnWait: 0 });
    const r = step(s, 0.1);
    expect(r.state.enemyHp).toBeCloseTo(s.enemyHp - partyPower(s) * 0.1, 6);
  });
  it('처치하면 별사탕·처치 수', () => {
    const s = g({ spawnWait: 0, enemyHp: 1 });
    const r = step(s, 0.5);
    expect(r.ev.kills).toBe(1);
    expect(r.state.coins).toBeCloseTo(START_COINS + coinPerKill(1), 6);
    expect(r.state.killsInStage).toBe(1);
  });
  it(`${ENEMIES_PER_STAGE}개 걷으면 다음 스테이지`, () => {
    const s = g({ grid: grid({ 0: 12 }) });
    const r = step(s, SPAWN_TIME * ENEMIES_PER_STAGE + 0.01);
    expect(r.state.stage).toBe(2);
    expect(r.ev.stageUp).toBe(1);
  });
  it('긴 시간도 한 번에 정확히(처치 여러 번)', () => {
    const s = g({ grid: grid({ 0: 12 }) });
    const a = step(s, 10).state;
    let b = s;
    for (let i = 0; i < 100; i++) b = step(b, 0.1).state;
    expect(a.stage).toBe(b.stage);
    expect(a.coins).toBeCloseTo(b.coins, 3);
  });
  it('보스 스테이지에 들어가면 제한 시간이 붙는다', () => {
    const s = g({ stage: 9, killsInStage: ENEMIES_PER_STAGE - 1, spawnWait: 0, enemyHp: 0.01, grid: grid({ 0: 1 }) });
    const r = step(s, 0.01);
    expect(r.state.stage).toBe(10);
    expect(r.ev.bossStart).toBe(true);
    expect(r.state.bossLeft).toBe(BOSS_TIME);
  });
  it('시간 안에 못 걷으면 앞 스테이지로 물러나 반복', () => {
    const s = g({ stage: 10, enemyHp: enemyHp(10), bossLeft: BOSS_TIME, spawnWait: 0, grid: grid({ 0: 1 }) });
    const r = step(s, BOSS_TIME + 0.1);
    expect(r.ev.bossFail).toBe(true);
    expect(r.state.stage).toBe(9);
    expect(r.state.farming).toBe(true);
  });
  it('반복 중엔 스테이지가 오르지 않는다', () => {
    const s = g({ stage: 9, farming: true, grid: grid({ 0: 12 }) });
    const r = step(s, 20);
    expect(r.state.stage).toBe(9);
    expect(r.ev.kills).toBeGreaterThan(5);
  });
  it('보스 다시 도전', () => {
    const s = challengeBoss(g({ stage: 9, farming: true }));
    expect(s.stage).toBe(10);
    expect(s.farming).toBe(false);
    expect(s.bossLeft).toBe(BOSS_TIME);
    expect(s.enemyHp).toBe(enemyHp(10));
  });
  it('보스를 이기면 다음 스테이지, 최고 기록 갱신', () => {
    const s = g({ stage: 10, enemyHp: 1, bossLeft: 5, spawnWait: 0 });
    const r = step(s, 0.5);
    expect(r.ev.bossWin).toBe(true);
    expect(r.state.stage).toBe(11);
    expect(r.state.bestStage).toBe(11);
  });
  it('요정이 없으면 먹구름이 그대로', () => {
    const s = g({ grid: grid({}), spawnWait: 0 });
    expect(step(s, 5).state.enemyHp).toBe(s.enemyHp);
  });
  it('dt가 0·음수·NaN이면 아무 일 없음', () => {
    const s = g();
    expect(step(s, 0).state).toBe(s);
    expect(step(s, -1).state).toBe(s);
    expect(step(s, NaN).state).toBe(s);
  });
});

describe('자리 비움 보상', () => {
  const s = g({ grid: grid({ 0: 5, 1: 4 }), stage: 12, lastSeen: T0 });
  it('1분 미만이면 없음', () => {
    expect(offlineReward(s, T0 + 59_000).coins).toBe(0);
  });
  it('비운 시간에 비례', () => {
    const a = offlineReward(s, T0 + 600_000);
    const b = offlineReward(s, T0 + 1_200_000);
    expect(a.seconds).toBe(600);
    expect(b.coins).toBeGreaterThan(a.coins * 1.99);
    expect(b.coins).toBeLessThanOrEqual(a.coins * 2 + 1);
  });
  it('8시간에서 멈춘다(3일 비워도 8시간치)', () => {
    const eight = offlineReward(s, T0 + OFFLINE_CAP_SEC * 1000);
    const three = offlineReward(s, T0 + 3 * 86400_000);
    expect(three.seconds).toBe(OFFLINE_CAP_SEC);
    expect(three.coins).toBe(eight.coins);
    expect(three.capped).toBe(true);
    expect(eight.capped).toBe(false);
  });
  it('시계를 뒤로 돌리면 0', () => {
    expect(offlineReward(s, T0 - 3600_000).coins).toBe(0);
  });
  it('시계를 뒤로 돌렸다 다시 돌아와도 두 번 받지 못한다', () => {
    const fwd = settleOffline(s, T0 + 86400_000, 1); // 시계를 하루 앞으로 → 8시간치
    expect(fwd.coins).toBeGreaterThan(0);
    const back = settleOffline(fwd.state, T0 + 60_000, 1); // 다시 원래 시각으로
    expect(back.coins).toBe(0);
    expect(back.state.lastSeen).toBe(T0 + 86400_000);
    expect(offlineReward(back.state, T0 + 86400_000).coins).toBe(0); // 또 앞으로 돌려도 0
  });
  it('이상한 시각(NaN)이면 0', () => {
    expect(offlineReward(s, NaN).coins).toBe(0);
    expect(offlineReward({ ...s, lastSeen: NaN }, T0).coins).toBe(0);
  });
  it('켜 둔 것보다 적게 번다(효율 50%)', () => {
    const r = offlineReward({ ...s, farming: true, stage: 11 }, T0 + 600_000);
    const live = step({ ...s, farming: true, stage: 11, spawnWait: 0, enemyHp: enemyHp(11) }, 600).ev.coins;
    expect(r.coins / live).toBeGreaterThan(OFFLINE_EFFICIENCY * 0.9);
    expect(r.coins / live).toBeLessThan(OFFLINE_EFFICIENCY * 1.1);
  });
  it('광고 2배', () => {
    const one = settleOffline(s, T0 + 3600_000, 1).coins;
    const two = settleOffline(s, T0 + 3600_000, 2).coins;
    expect(two).toBe(one * 2);
  });
  it('보스 스테이지에서 나갔으면 앞 스테이지 기준', () => {
    expect(offlineRate({ ...s, stage: 20 })).toBeCloseTo(offlineRate({ ...s, stage: 19 }), 6);
  });
  it('요정이 없으면 0', () => {
    expect(offlineReward({ ...s, grid: grid({}) }, T0 + 3600_000).coins).toBe(0);
  });
});

describe('귀환', () => {
  it('25스테이지 전엔 못 한다', () => {
    expect(canPrestige(g({ runBest: 24 }))).toBe(false);
    expect(prestige(g({ runBest: 24 }))).toBeNull();
  });
  it('스테이지·요정·강화·별사탕을 처음으로, 별가루·최고 기록은 남긴다', () => {
    const s = g({ runBest: 32, stage: 31, bestStage: 40, coins: 1e9, dust: 3, grid: grid({ 0: 9, 1: 8 }), upg: { atk: 20, coin: 10, summon: 3 }, summonCount: 120 });
    const p = prestige(s)!;
    expect(p.dust).toBe(3 + 2);
    expect(p.stage).toBe(1);
    expect(p.runBest).toBe(1);
    expect(p.bestStage).toBe(40);
    expect(p.coins).toBe(START_COINS);
    expect(p.upg).toEqual({ atk: 0, coin: 0, summon: 0 });
    expect(p.summonCount).toBe(0);
    expect(p.grid.filter(Boolean)).toEqual([1, 1]);
    expect(p.prestiges).toBe(1);
  });
  it('별가루가 세기·별사탕을 영구로 올린다', () => {
    const a = g({ dust: 0 });
    const b = g({ dust: 4 });
    expect(partyPower(b) / partyPower(a)).toBeCloseTo(2, 6);
    const ka = step({ ...a, spawnWait: 0, enemyHp: 0.0001 }, 0.01).ev.coins;
    const kb = step({ ...b, spawnWait: 0, enemyHp: 0.0001 }, 0.01).ev.coins;
    expect(kb / ka).toBeCloseTo(1.4, 6);
  });
});

describe('밸런스 시뮬레이션', () => {
  it('보통 플레이로 30스테이지까지 10~20분', () => {
    const r = simulate({ untilStage: 30, maxSeconds: 3600 });
    expect(r.stage).toBe(30);
    expect(r.seconds).toBeGreaterThanOrEqual(600);
    expect(r.seconds).toBeLessThanOrEqual(1200);
  });
  it('자주 만지든 가끔 만지든 10~20분 안', () => {
    for (const every of [1, 4]) {
      const r = simulate({ untilStage: 30, maxSeconds: 3600, actEvery: every });
      expect(r.seconds).toBeGreaterThanOrEqual(600);
      expect(r.seconds).toBeLessThanOrEqual(1200);
    }
  });
  it('첫 보스(10)는 2분 안에 깬다', () => {
    const r = simulate({ untilStage: 11, maxSeconds: 600 });
    expect(r.reached[10]).toBeLessThan(120);
    expect(r.stage).toBe(11);
  });
  it('귀환 후 두 번째 원정은 더 빨리 30에 닿는다', () => {
    const first = simulate({ untilStage: 30, maxSeconds: 3600 });
    const p = prestige(first.state)!;
    const second = simulate({ untilStage: 30, maxSeconds: 3600, start: p });
    expect(second.seconds).toBeLessThan(first.seconds);
  });
  it('30스테이지 뒤엔 벽이 있다(1시간에 50 못 감 → 귀환할 이유)', () => {
    const r = simulate({ untilStage: 50, maxSeconds: 3600 });
    expect(r.stage).toBeLessThan(50);
  });
  it('보통 플레이 8시간 자리 비움 보상은 상한에서 멈춘다', () => {
    const r = simulate({ untilStage: 30, maxSeconds: 3600 }).state;
    const s = { ...r, lastSeen: T0 };
    const cap = offlineReward(s, T0 + OFFLINE_CAP_SEC * 1000).coins;
    expect(offlineReward(s, T0 + 30 * 3600_000).coins).toBe(cap);
    expect(cap).toBeGreaterThan(0);
  });
});

describe('서울 날짜·출석', () => {
  it('서울 자정 기준 날짜', () => {
    expect(dayKey(Date.parse('2026-12-03T14:59:59Z'))).toBe('2026-12-03');
    expect(dayKey(Date.parse('2026-12-03T15:00:00Z'))).toBe('2026-12-04');
  });
  it('날짜 더하기(달·해 넘김)', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('서울 자정까지 남은 시간', () => {
    expect(msToKstMidnight(Date.parse('2026-12-03T14:59:00Z'))).toBe(60_000);
  });
  it('첫 출석 = 1일째, 같은 날 두 번 안 됨', () => {
    const r = attend(g(), T0)!;
    expect(r.day).toBe(1);
    expect(canAttend(r.state, T0 + 3600_000)).toBe(false);
    expect(attend(r.state, T0 + 3600_000)).toBeNull();
  });
  it('서울 자정을 넘기면 2일째(23:59 → 00:01)', () => {
    const late = Date.parse('2026-12-03T14:59:00Z');
    const s1 = attend(g(), late)!.state;
    const r = attend(s1, late + 120_000)!;
    expect(r.day).toBe(2);
  });
  it('하루 빠지면 1일째로', () => {
    const s1 = attend(g(), T0)!.state;
    expect(nextAttendDay(s1, T0 + 2 * 86400_000)).toBe(1);
  });
  it('7일째 별가루, 8일째는 다시 1일째', () => {
    let s = g();
    const days: number[] = [];
    for (let i = 0; i < 8; i++) {
      const r = attend(s, T0 + i * 86400_000)!;
      days.push(r.day);
      if (r.day === ATTEND_DAYS) expect(r.reward.dust).toBe(1);
      s = r.state;
    }
    expect(days).toEqual([1, 2, 3, 4, 5, 6, 7, 1]);
  });
  it('시계를 뒤로 돌리면 출석 못 한다', () => {
    const s = attend(g(), T0 + 86400_000)!.state;
    expect(canAttend(s, T0)).toBe(false);
  });
  it('뒤쪽 날일수록 보상이 크다', () => {
    const s = g({ bestStage: 20 });
    for (let d = 1; d < 7; d++) expect(attendReward(s, d + 1).coins).toBeGreaterThan(attendReward(s, d).coins);
  });
});

describe('오늘의 임무', () => {
  it('목표를 채우면 받기, 두 번 못 받는다', () => {
    const s = g({ quests: { ...g().quests, summon: 20 } });
    expect(canClaimQuest(s, 0)).toBe(true);
    const r = claimQuest(s, 0)!;
    expect(r.coins).toBeGreaterThan(0);
    expect(claimQuest(r.state, 0)).toBeNull();
  });
  it('못 채우면 못 받는다', () => {
    expect(claimQuest(g({ quests: { ...g().quests, kill: 149 } }), 2)).toBeNull();
  });
  it('셋 다 받으면 별가루 보너스 한 번', () => {
    let s = g({ quests: { ...g().quests, summon: 99, merge: 99, kill: 999 } });
    expect(canClaimBonus(s)).toBe(false);
    for (let i = 0; i < QUESTS.length; i++) s = claimQuest(s, i)!.state;
    expect(questBadge(s)).toBe(true);
    s = claimBonus(s)!;
    expect(s.dust).toBe(1);
    expect(claimBonus(s)).toBeNull();
    expect(questBadge(s)).toBe(false);
  });
  it('서울 자정이 지나면 새 임무', () => {
    const s = g({ quests: { ...g().quests, summon: 20, claimed: [true, false, false] } });
    const next = ensureQuestDay(s, Date.parse('2026-12-03T15:00:01Z'));
    expect(next.quests.day).toBe('2026-12-04');
    expect(next.quests.summon).toBe(0);
    expect(next.quests.claimed).toEqual([false, false, false]);
  });
  it('같은 날·시계를 뒤로 돌린 날은 그대로(다시 받기 막기)', () => {
    const s = g({ quests: { ...g().quests, day: '2026-12-04', claimed: [true, true, true] } });
    expect(ensureQuestDay(s, T0)).toBe(s);
    expect(ensureQuestDay(s, Date.parse('2026-12-04T03:00:00Z'))).toBe(s);
  });
});

describe('저장·불러오기', () => {
  it('저장 이름', () => {
    expect(SAVE_KEY).toBe('byeolbit-wonjeongdae.save');
  });
  it('없으면 새 게임', () => {
    const r = parseSave(null, T0, DAY);
    expect(r.fresh).toBe(true);
    expect(r.state.grid.filter(Boolean)).toEqual([1, 1]);
  });
  it('깨진 글자면 새 게임', () => {
    expect(parseSave('{oops', T0, DAY).fresh).toBe(true);
    expect(parseSave('[1,2]', T0, DAY).fresh).toBe(true);
    expect(parseSave('"x"', T0, DAY).fresh).toBe(true);
  });
  it('저장 → 불러오기 그대로', () => {
    let s = g({ coins: 1234.5, stage: 17, runBest: 17, bestStage: 22, dust: 2, grid: grid({ 0: 5, 7: 3 }), maxTier: 6 });
    s = attend(s, T0)!.state;
    const back = parseSave(serialize(s), T0 + 1000, DAY).state;
    expect(back).toEqual(s);
  });
  it('v1(시제품) 저장을 v2로 옮긴다', () => {
    const v1 = { version: 1, gold: 500, rows: [[1, 2, 0, 0, 0], [0, 0, 3, 0, 0], [0, 0, 0, 0, 4]], stage: 8, best: 9, atkLv: 3, coinLv: 2, lastSeen: T0 - 3600_000 };
    const r = parseSave(JSON.stringify(v1), T0, DAY);
    expect(r.migrated).toBe(true);
    expect(r.state.v).toBe(2);
    expect(r.state.coins).toBe(500);
    expect(r.state.grid.slice(0, 3)).toEqual([1, 2, 0]);
    expect(r.state.grid[7]).toBe(3);
    expect(r.state.grid[14]).toBe(4);
    expect(r.state.stage).toBe(8);
    expect(r.state.bestStage).toBe(9);
    expect(r.state.upg).toEqual({ atk: 3, coin: 2, summon: 0 });
    expect(r.state.lastSeen).toBe(T0 - 3600_000);
    expect(r.state.introSeen).toBe(true);
  });
  it('도감 단계는 칸에 있는 요정보다 낮을 수 없다', () => {
    const s = parseSave(JSON.stringify({ v: 2, grid: [7, 2], maxTier: 3 }), T0, DAY).state;
    expect(s.maxTier).toBe(7);
  });
  it('이상한 값은 안전한 값으로', () => {
    const bad = { v: 2, coins: 'many', grid: [99, -1, 'x', 2.7], stage: -5, upg: { atk: 1e9, summon: 50 }, attendance: { lastDay: 'yesterday', streak: 99 }, quests: { day: 5, claimed: 'yes' }, lastSeen: 'later' };
    const s = parseSave(JSON.stringify(bad), T0, DAY).state;
    expect(s.coins).toBe(START_COINS);
    expect(s.grid.slice(0, 4)).toEqual([MAX_TIER, 0, 0, 2]);
    expect(s.grid.length).toBe(CELLS);
    expect(s.stage).toBe(1);
    expect(s.upg.atk).toBe(200);
    expect(s.upg.summon).toBe(6);
    expect(s.attendance).toEqual({ lastDay: null, streak: 7 });
    expect(s.quests.day).toBe(DAY);
    expect(s.quests.claimed).toEqual([false, false, false]);
    expect(s.lastSeen).toBe(T0);
  });
  it('더 높은 버전도 아는 칸은 읽는다', () => {
    const s = parseSave(JSON.stringify({ v: 9, coins: 77, stage: 3, newThing: true }), T0, DAY);
    expect(s.fresh).toBe(false);
    expect(s.state.coins).toBe(77);
    expect(s.state.v).toBe(2);
  });
  it('버전 표시가 없으면 새 게임', () => {
    expect(parseSave(JSON.stringify({ coins: 5 }), T0, DAY).fresh).toBe(true);
  });
  it('남은 먹구름 체력이 최대보다 크면 최대로', () => {
    const s = parseSave(JSON.stringify({ v: 2, stage: 3, enemyHp: 1e30 }), T0, DAY).state;
    expect(s.enemyHp).toBe(enemyHp(3));
  });
});

describe('숫자 표시', () => {
  it('한국식 단위', () => {
    expect(fmt(999)).toBe('999');
    expect(fmt(1234)).toBe('1,234');
    expect(fmt(12345)).toBe('1.2만');
    expect(fmt(3.45e8)).toBe('3.4억');
    expect(fmt(5.6e12)).toBe('5.6조');
    expect(fmt(1.5e17)).toBe('15경');
    expect(fmt(2e25)).toBe('2.00e25');
    expect(fmt(NaN)).toBe('0');
  });
  it('시간', () => {
    expect(fmtDuration(45)).toBe('45초');
    expect(fmtDuration(720)).toBe('12분');
    expect(fmtDuration(8 * 3600)).toBe('8시간');
    expect(fmtDuration(3 * 3600 + 300)).toBe('3시간 5분');
  });
});

describe('소스 검사', () => {
  const src = join(__dirname, '..');
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      if (f.isDirectory()) walk(join(d, f.name));
      else if (/\.(ts|tsx|css)$/.test(f.name) && !f.name.endsWith('.test.ts')) files.push(join(d, f.name));
    }
  };
  walk(src);
  const all = files.map((f) => readFileSync(f, 'utf8')).join('\n');
  it('서버로 보내는 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  });
  it('밖에서 그림을 받아오지 않는다', () => {
    expect(all).not.toMatch(/https?:\/\/[^\s'"]+\.(png|jpe?g|gif|webp|svg)/);
  });
  it('현금·뽑기·도박 연상 낱말 없음', () => {
    expect(all).not.toMatch(/(\d|만|억)\s*원(?!정)|뽑기|가챠|확률(?!형 아이템 없음)|캐시|베팅|피가|선혈/);
  });
  it('광고 ID를 코드에 넣지 않았다', () => {
    expect(all).toMatch(/REWARDED_AD_GROUP_ID = ''/);
  });
  it('다른 게임 이름을 쓰지 않는다', () => {
    expect(all).not.toMatch(/용사단|거지|애니팡|돌돌디|무한의 계단/);
  });
  it('요정 단계는 1~12, 소환 단계 강화 최대 6', () => {
    expect(UPGRADES.find((u) => u.id === 'summon')!.max).toBe(6);
    expect(currentSummonCost(g())).toBe(10);
  });
});
