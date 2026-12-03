// 밸런스 확인용 자동 플레이(테스트에서 씀). 사람 대신 정해진 규칙으로 움직이고 고른다.
import { applyPick, createRun, JAR, setTarget, step, type Run } from './engine';
import { isSkill, type OfferId, type SkillId } from './skills';

/** still: 도깨비불을 그대로 둔다(아무것도 안 하는 사람) · chase: 장독대에 가장 가까운 검댕이를 따라간다 */
export type Strategy = 'still' | 'chase';
/** first: 늘 첫 카드 · focus: 이미 가진 힘을 먼저 올려 진화를 노린다 */
export type Chooser = 'first' | 'focus';

export interface SimResult {
  wave: number;
  seconds: number;
  kills: number;
  picks: number;
  evolved: number;
  run: Run;
}

function choose(run: Run, how: Chooser): OfferId {
  const offer = run.offer!;
  if (how === 'first') return offer[0];
  const owned = offer.filter((o): o is SkillId => isSkill(o) && run.levels[o] > 0);
  if (owned.length) return owned.sort((a, b) => run.levels[b] - run.levels[a])[0];
  return offer.find((o) => isSkill(o)) ?? offer[0];
}

export function simulate(seed: number, strategy: Strategy = 'chase', chooser: Chooser = 'focus', maxSeconds = 1200, blessing: SkillId | null = null): SimResult {
  const run = createRun({ seed, blessing });
  const dt = 1 / 30;
  while (run.phase !== 'over' && run.t < maxSeconds) {
    if (run.offer) {
      applyPick(run, choose(run, chooser));
      continue;
    }
    if (strategy === 'chase') {
      let best: { x: number; y: number; d: number } | null = null;
      for (const e of run.enemies) {
        const d = (e.x - JAR.x) ** 2 + (e.y - JAR.y) ** 2;
        if (!best || d < best.d) best = { x: e.x, y: e.y, d };
      }
      if (best) setTarget(run, best.x, best.y + 70);
    }
    step(run, dt);
    run.events.length = 0;
  }
  return { wave: run.wave, seconds: run.t, kills: run.kills, picks: run.picks.length, evolved: Object.values(run.levels).filter((l) => l >= 3).length, run };
}
