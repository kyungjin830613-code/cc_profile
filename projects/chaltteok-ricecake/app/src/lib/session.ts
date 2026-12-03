// 한 판(앱을 켜 둔 동안)의 움직임: 떡 누르기 + 피버 + 손님 주문 + 시간 흐름을 한곳에서 계산한다.
// 화면(App.tsx)은 이 함수들이 돌려준 결과와 '이벤트'(효과음·떨림·알림용)만 보여 준다.
import { earn, tap, tick, type GameState } from './game';
import {
  ORDER_GAP_MS,
  ORDER_THANKS_MS,
  feverActive,
  feverDecay,
  feverMult,
  feverTap,
  fillOrder,
  makeOrder,
  newFever,
  orderComplete,
  orderExpired,
  orderReward,
  type Fever,
  type Order,
} from './orders';

export type Mood = 'none' | 'thanks' | 'sad';

export interface World {
  game: GameState;
  fever: Fever;
  order: Order | null;
  /** 손님이 떠나며 보여 주는 표정과 끝나는 시각 */
  mood: Mood;
  moodUntil: number;
  /** 손님이 막 떠난 자리(감사·아쉬움 표시용) */
  lastCustomer: number;
  nextOrderAt: number;
  /** 처음 안내 중에는 손님이 오지 않는다 */
  ordersEnabled: boolean;
}

export type WorldEvent =
  | { type: 'fever' }
  | { type: 'orderDone'; pay: number; tip: number }
  | { type: 'orderMissed' }
  | { type: 'newCustomer' };

/** 앱을 켜고 첫 손님이 오기까지 */
export const FIRST_ORDER_MS = 3_000;

export function newWorld(game: GameState, now: number, ordersEnabled: boolean): World {
  return { game, fever: newFever(), order: null, mood: 'none', moodUntil: 0, lastCustomer: 0, nextOrderAt: now + FIRST_ORDER_MS, ordersEnabled };
}

function spawn(w: World, now: number): World {
  const seq = w.game.stats.customers;
  const order = makeOrder(w.game, seq, now);
  return { ...w, order, game: { ...w.game, stats: { ...w.game.stats, customers: seq + 1 } } };
}

/** 안내의 '손님' 단계처럼 바로 손님을 부를 때 */
export function callCustomer(w: World, now: number): World {
  if (w.order) return w;
  return spawn({ ...w, ordersEnabled: true }, now);
}

/** 떡을 한 번 누른다 */
export function tapCake(w: World, now: number): { world: World; gained: number; events: WorldEvent[] } {
  const events: WorldEvent[] = [];
  const fr = feverTap(w.fever, now);
  let game = w.game;
  if (fr.started) {
    events.push({ type: 'fever' });
    game = { ...game, stats: { ...game.stats, fevers: game.stats.fevers + 1 } };
  }
  const before = game.coins;
  game = tap(game, feverMult(fr.fever, now));
  const gained = game.coins - before;
  let next: World = { ...w, game, fever: fr.fever };
  if (next.order) {
    const order = fillOrder(next.order, feverActive(fr.fever, now) ? 2 : 1);
    if (orderComplete(order)) {
      const r = orderReward(next.game, order, now);
      const paid = earn(next.game, r.pay + r.tip);
      next = {
        ...next,
        game: { ...paid, stats: { ...paid.stats, orders: paid.stats.orders + 1 } },
        order: null,
        mood: 'thanks',
        moodUntil: now + ORDER_THANKS_MS,
        lastCustomer: order.customer,
        nextOrderAt: now + ORDER_GAP_MS,
      };
      events.push({ type: 'orderDone', pay: r.pay, tip: r.tip });
    } else {
      next = { ...next, order };
    }
  }
  return { world: next, gained, events };
}

/** 시간이 흐름: 자동 판매, 피버 게이지 감소, 손님 오고 가기. sold = 이번에 자동으로 판 떡 */
export function worldTick(w: World, now: number): { world: World; sold: number; events: WorldEvent[] } {
  const events: WorldEvent[] = [];
  const dtSec = Math.max(0, (now - w.game.lastTick) / 1000);
  const game = tick(w.game, now);
  const sold = game.total - w.game.total;
  let next: World = { ...w, game, fever: feverDecay(w.fever, now, dtSec) };
  if (next.mood !== 'none' && now >= next.moodUntil) next = { ...next, mood: 'none' };
  if (next.order && orderExpired(next.order, now)) {
    next = { ...next, lastCustomer: next.order.customer, order: null, mood: 'sad', moodUntil: now + ORDER_THANKS_MS, nextOrderAt: now + ORDER_GAP_MS };
    events.push({ type: 'orderMissed' });
  }
  if (next.ordersEnabled && !next.order && now >= next.nextOrderAt) {
    next = spawn(next, now);
    events.push({ type: 'newCustomer' });
  }
  return { world: next, sold, events };
}
