// 균형 점검용 모의 플레이(테스트 전용). 1초에 tapsPerSec번 누르고, 손님 주문을 받고,
// 살 수 있는 가장 싼 것을 사고, 끝난 미션 보상을 받는 '보통 사장님'을 흉내 낸다.
import {
  CAKES,
  HELPERS,
  buyDecor,
  buyHelper,
  buyTap,
  claimMission,
  earn,
  helperCost,
  helperVisible,
  missionDone,
  newGame,
  nextDecor,
  tap,
  tapCost,
  tick,
  unlockedCakes,
  type GameState,
} from './game';
import { ORDER_GAP_MS, feverActive, feverDecay, feverMult, feverTap, fillOrder, makeOrder, newFever, orderComplete, orderExpired, orderReward, type Order } from './orders';

export type SimKind = 'cake' | 'helper' | 'decor' | 'tap' | 'mission' | 'fever' | 'order';
export interface SimEvent {
  t: number;
  kind: SimKind;
  what: string;
}

export function simulate(seconds: number, tapsPerSec = 3): { state: GameState; events: SimEvent[] } {
  const dt = 0.1;
  let now = 0;
  let s: GameState = { ...newGame(0), tutorial: 5 };
  let fever = newFever();
  let order: Order | null = null;
  let nextOrderAt = 8_000; // 안내가 끝날 무렵 첫 손님
  let tapAcc = 0;
  const events: SimEvent[] = [];
  const seenHelpers = new Set<number>([0]);
  const log = (kind: SimKind, what: string) => events.push({ t: Math.round(now / 100) / 10, kind, what });
  const watchCake = (before: number) => {
    const after = unlockedCakes(s.total);
    if (after > before) log('cake', CAKES[after - 1].name);
  };
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    now += dt * 1000;
    let before = unlockedCakes(s.total);
    s = tick(s, now);
    watchCake(before);
    tapAcc += tapsPerSec * dt;
    while (tapAcc >= 1) {
      tapAcc -= 1;
      const r = feverTap(fever, now);
      fever = r.fever;
      if (r.started) {
        s = { ...s, stats: { ...s.stats, fevers: s.stats.fevers + 1 } };
        log('fever', '피버');
      }
      before = unlockedCakes(s.total);
      s = tap(s, feverMult(fever, now));
      watchCake(before);
      if (order) order = fillOrder(order, feverActive(fever, now) ? 2 : 1);
    }
    fever = feverDecay(fever, now, dt);
    if (!order && now >= nextOrderAt) {
      order = makeOrder(s, s.stats.customers, now);
      s = { ...s, stats: { ...s.stats, customers: s.stats.customers + 1 } };
    }
    if (order && orderComplete(order)) {
      const r = orderReward(s, order, now);
      before = unlockedCakes(s.total);
      s = earn(s, r.pay + r.tip);
      s = { ...s, stats: { ...s.stats, orders: s.stats.orders + 1 } };
      watchCake(before);
      log('order', `+${r.pay + r.tip}`);
      order = null;
      nextOrderAt = now + ORDER_GAP_MS;
    } else if (order && orderExpired(order, now)) {
      order = null;
      nextOrderAt = now + ORDER_GAP_MS;
    }
    for (let k = 0; k < s.missions.length; k++) {
      if (missionDone(s, s.missions[k])) {
        const label = `${s.missions[k].kind} ${s.missions[k].target}`;
        before = unlockedCakes(s.total);
        s = claimMission(s, k)!.state;
        watchCake(before);
        log('mission', label);
      }
    }
    // 가장 싼 것부터 산다
    for (;;) {
      const options: { cost: number; buy: () => GameState | null; kind: SimKind; what: string }[] = [];
      HELPERS.forEach((h, idx) => {
        if (helperVisible(s, idx)) options.push({ cost: helperCost(h, s.helpers[h.id] ?? 0), buy: () => buyHelper(s, h.id), kind: 'helper', what: h.name });
      });
      options.push({ cost: tapCost(s.tapLevel), buy: () => buyTap(s), kind: 'tap', what: `절구 Lv.${s.tapLevel + 1}` });
      const d = nextDecor(s);
      if (d) options.push({ cost: d.cost, buy: () => buyDecor(s), kind: 'decor', what: d.name });
      options.sort((a, b) => a.cost - b.cost);
      const pick = options[0];
      if (!pick || s.coins < pick.cost) break;
      const after = pick.buy();
      if (!after) break;
      s = after;
      if (pick.kind !== 'helper') log(pick.kind, pick.what);
    }
    HELPERS.forEach((h, idx) => {
      if (!seenHelpers.has(idx) && helperVisible(s, idx)) {
        seenHelpers.add(idx);
        log('helper', `새 도우미: ${h.name}`);
      }
    });
  }
  return { state: s, events };
}
