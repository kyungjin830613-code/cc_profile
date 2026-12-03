// 밸런스 확인용 "보통 사람" 플레이 흉내. 테스트(sim.test.ts)와 PRD 표 만들 때만 쓴다.
// 행동: 2초마다 한 번 손을 댄다 → 합칠 수 있으면 모두 합치기, 빈 칸 있으면 소환, 아니면 가장 싼 강화.
// 보스에 지면 30초 동안 앞 스테이지를 돌다가 다시 도전한다.
import { UPGRADES, enemyHp } from './balance';
import {
  applyMergeAll,
  buyUpgrade,
  challengeBoss,
  currentSummonCost,
  firstEmpty,
  newGame,
  partyPower,
  step,
  summon,
  upgradeCost,
  upgradeMaxed,
  type GameState,
} from './game';

export interface SimResult {
  seconds: number;
  stage: number;
  state: GameState;
  bossFails: number;
  /** 스테이지 10·20·30 도달 시각(초) */
  reached: Record<number, number>;
}

function act(s: GameState): GameState {
  for (let k = 0; k < 40; k++) {
    const m = applyMergeAll(s);
    if (m.merges > 0) {
      s = m.state;
      continue;
    }
    const cheapest = UPGRADES.filter((u) => !upgradeMaxed(s, u.id))
      .map((u) => ({ id: u.id, cost: upgradeCost(s, u.id) }))
      .sort((a, b) => a.cost - b.cost)[0];
    const sc = currentSummonCost(s);
    if (firstEmpty(s.grid) >= 0 && s.coins >= sc && (!cheapest || sc <= cheapest.cost * 1.5)) {
      const r = summon(s);
      if (r.ok) {
        s = r.state;
        continue;
      }
    }
    if (cheapest && s.coins >= cheapest.cost) {
      const n = buyUpgrade(s, cheapest.id);
      if (n) {
        s = n;
        continue;
      }
    }
    if (firstEmpty(s.grid) >= 0 && s.coins >= sc) {
      const r = summon(s);
      if (r.ok) {
        s = r.state;
        continue;
      }
    }
    break;
  }
  return s;
}

export function simulate(opts: { untilStage: number; maxSeconds: number; start?: GameState; actEvery?: number }): SimResult {
  let s = opts.start ?? newGame(0, '2026-12-03');
  const dt = 0.25;
  const every = opts.actEvery ?? 2;
  let t = 0;
  let nextAct = 0;
  let farmSince = -1;
  let bossFails = 0;
  const reached: Record<number, number> = {};
  while (t < opts.maxSeconds && s.stage < opts.untilStage) {
    if (t >= nextAct) {
      s = act(s);
      nextAct = t + every;
      if (s.farming && farmSince >= 0 && t - farmSince >= 30 && partyPower(s) * 30 >= enemyHp(s.stage + 1) * 0.8) {
        s = challengeBoss(s);
        farmSince = -1;
      }
    }
    const r = step(s, dt);
    s = r.state;
    if (r.ev.bossFail) {
      bossFails += 1;
      farmSince = t;
    }
    t += dt;
    for (const m of [10, 20, 30, 40, 50]) if (s.stage >= m && reached[m] === undefined) reached[m] = t;
  }
  return { seconds: t, stage: s.stage, state: s, bossFails, reached };
}
