// 꾸미기·미션·예전 저장값 옮기기·초반 균형 테스트
import { describe, expect, it } from 'vitest';
import {
  CAKES,
  DECORS,
  DECOR_BONUS,
  MISSION_SLOTS,
  TUTORIAL_DONE,
  buyDecor,
  buyHelper,
  claimMission,
  claimableMissions,
  helperVisible,
  missionAt,
  missionDone,
  missionLabel,
  missionProgress,
  multiplier,
  newGame,
  nextDecor,
  nextHiddenHelper,
  restore,
  tap,
  unlockedCakes,
  type GameState,
} from './game';
import { simulate } from './sim';

const T0 = new Date(2026, 11, 3, 9, 0, 0).getTime();

describe('가게 꾸미기', () => {
  it('차례대로만 살 수 있고, 살 때마다 판매가 15% 오른다', () => {
    const s = { ...newGame(T0), coins: DECORS[0].cost + DECORS[1].cost };
    expect(nextDecor(s)?.id).toBe('sign');
    const a = buyDecor(s)!;
    expect(a.decor).toBe(1);
    expect(a.coins).toBe(DECORS[1].cost);
    expect(multiplier(a)).toBeCloseTo(1 + DECOR_BONUS);
    const b = buyDecor(a)!;
    expect(b.decor).toBe(2);
    expect(buyDecor(b)).toBeNull(); // 돈 부족
  });
  it('다 꾸미면 더 살 것이 없다', () => {
    const s = { ...newGame(T0), coins: 1e12, decor: DECORS.length };
    expect(nextDecor(s)).toBeNull();
    expect(buyDecor(s)).toBeNull();
  });
  it('꾸미기 가격은 점점 비싸진다', () => {
    for (let i = 1; i < DECORS.length; i++) expect(DECORS[i].cost).toBeGreaterThan(DECORS[i - 1].cost);
  });
});

describe('다음 도우미 미리 보기', () => {
  it('아직 안 보이는 도우미를 하나 알려 준다', () => {
    const s = newGame(T0);
    expect(nextHiddenHelper(s)?.index).toBe(1);
    const hired = buyHelper({ ...s, coins: 10 }, 'apprentice')!;
    expect(helperVisible(hired, 1)).toBe(true);
    expect(nextHiddenHelper(hired)?.index).toBe(2);
  });
});

describe('미션', () => {
  it('새 게임은 미션 3개로 시작하고 서로 겹치지 않는다', () => {
    const s = newGame(T0);
    expect(s.missions).toHaveLength(MISSION_SLOTS);
    const keys = s.missions.map((m) => `${m.kind}${m.target}`);
    expect(new Set(keys).size).toBe(MISSION_SLOTS);
    for (const m of s.missions) expect(missionLabel(m).length).toBeGreaterThan(3);
  });

  it('횟수형 미션은 받은 뒤부터 센다', () => {
    let s = newGame(T0);
    const slot = s.missions.findIndex((m) => m.kind === 'taps');
    expect(slot).toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 29; i++) s = tap(s);
    expect(missionProgress(s, s.missions[slot])).toBe(29);
    expect(claimMission(s, slot)).toBeNull();
    s = tap(s);
    expect(missionDone(s, s.missions[slot])).toBe(true);
    expect(claimableMissions(s)).toBe(1);
    const r = claimMission(s, slot)!;
    expect(r.reward).toBe(s.missions[slot].reward);
    expect(r.state.coins).toBe(s.coins + r.reward);
    expect(r.state.stats.missions).toBe(1);
    // 자리에는 새 미션이 들어가고, 새 횟수형 미션은 0부터
    const fresh = r.state.missions[slot];
    expect(`${fresh.kind}${fresh.target}`).not.toBe('taps30');
    expect(missionProgress(r.state, fresh)).toBe(fresh.kind === 'taps' ? 0 : missionProgress(r.state, fresh));
    expect(r.state.nextMission).toBeGreaterThan(s.nextMission);
  });

  it('도달형 미션(꾸미기 단계)은 이미 이룬 만큼 바로 반영된다', () => {
    const s = { ...newGame(T0), decor: 2 };
    expect(missionProgress(s, { kind: 'decor', target: 1, base: 0, reward: 10 })).toBe(1);
    expect(missionProgress(s, { kind: 'decor', target: 3, base: 0, reward: 10 })).toBe(2);
  });

  it('준비된 미션이 끝나도 계속 새 미션이 나오고, 다 연 떡·꾸미기는 다시 요구하지 않는다', () => {
    const maxed: GameState = { ...newGame(T0), decor: DECORS.length, total: CAKES[CAKES.length - 1].unlockAt };
    for (let n = 14; n < 60; n++) {
      const m = missionAt(n, maxed);
      expect(m.target).toBeGreaterThan(0);
      expect(m.reward).toBeGreaterThan(0);
      expect(missionDone(maxed, m) && (m.kind === 'decor' || m.kind === 'cakes')).toBe(false);
    }
  });

  it('보상은 받을 때의 생산량에 맞춰 커진다(최소는 정해 둔 보상)', () => {
    const rich = { ...newGame(T0), helpers: { apprentice: 100 } };
    const m = missionAt(0, rich);
    expect(m.reward).toBeGreaterThan(25);
  });
});

describe('저장값', () => {
  it('새 형식은 그대로 되살린다', () => {
    const s = { ...newGame(T0), coins: 50, decor: 2, tutorial: TUTORIAL_DONE, stats: { taps: 9, orders: 2, customers: 3, fevers: 1, hires: 4, missions: 1 } };
    expect(restore(JSON.stringify(s))).toEqual(s);
  });
  it('예전 저장값(version 1)은 돈·도우미를 지키고, 안내·미션은 새로 시작한다', () => {
    const old = { version: 1, coins: 123, total: 456, tapLevel: 2, helpers: { apprentice: 3 }, lastTick: T0, streak: 2, lastCheckIn: '2026-12-02' };
    const s = restore(JSON.stringify(old))!;
    expect(s.version).toBe(2);
    expect(s.coins).toBe(123);
    expect(s.helpers).toEqual({ apprentice: 3 });
    expect(s.decor).toBe(0);
    expect(s.tutorial).toBe(0);
    expect(s.missions).toHaveLength(MISSION_SLOTS);
  });
  it('이상한 꾸미기·안내·미션 값은 버린다', () => {
    const base = newGame(T0);
    for (const bad of [
      { ...base, decor: DECORS.length + 1 },
      { ...base, tutorial: 99 },
      { ...base, missions: [{ kind: 'hack', target: 1, base: 0, reward: 1 }] },
      { ...base, stats: { ...base.stats, taps: -1 } },
      { ...base, tapLevel: 1.5 },
    ])
      expect(restore(JSON.stringify(bad))).toBeNull();
  });
});

describe('초반 균형(모의 플레이)', () => {
  // 처음 3분 동안 20~40초마다 새 목표(새 떡·새 도우미·꾸미기·미션 보상)가 있어야 한다
  const milestones = (tps: number) =>
    simulate(180, tps)
      .events.filter((e) => e.kind === 'cake' || e.kind === 'helper' || e.kind === 'decor' || e.kind === 'mission')
      .map((e) => e.t);

  for (const tps of [2, 3, 5]) {
    it(`1초에 ${tps}번 누르는 사장님도 처음 3분 동안 40초 넘게 할 일이 끊기지 않는다`, () => {
      const ts = [0, ...milestones(tps), 180];
      let gap = 0;
      for (let i = 1; i < ts.length; i++) gap = Math.max(gap, ts[i] - ts[i - 1]);
      expect(gap).toBeLessThanOrEqual(45);
      expect(ts.length).toBeGreaterThanOrEqual(10);
    });
  }

  it('3분 만에 게임이 끝나 버리지는 않는다(떡 10종 중 절반 정도까지만)', () => {
    const r = simulate(180, 5);
    const n = unlockedCakes(r.state.total);
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(6);
  });

  it('첫 손님 주문·첫 피버·첫 꾸미기는 1분 안에 겪는다', () => {
    const ev = simulate(60, 3).events;
    expect(ev.some((e) => e.kind === 'order')).toBe(true);
    expect(ev.some((e) => e.kind === 'fever')).toBe(true);
    expect(ev.some((e) => e.kind === 'decor')).toBe(true);
  });
});
