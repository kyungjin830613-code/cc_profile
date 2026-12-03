import { describe, expect, it } from 'vitest';
import { CAKES, newGame, tapValue } from './game';
import {
  CUSTOMERS,
  FEVER_IDLE_MS,
  FEVER_MS,
  FEVER_MULT,
  FEVER_TAPS,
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
  orderTimeLeft,
} from './orders';
import { callCustomer, newWorld, tapCake, worldTick, FIRST_ORDER_MS } from './session';

const T0 = new Date(2026, 11, 3, 9, 0, 0).getTime();

describe('손님 주문', () => {
  it('첫 손님은 가래떡 6개, 넉넉한 시간', () => {
    const o = makeOrder(newGame(T0), 0, T0);
    expect(o.cake).toBe(0);
    expect(o.qty).toBe(6);
    expect((o.expiresAt - T0) / 1000).toBeGreaterThanOrEqual(8);
    expect(CUSTOMERS[o.customer]).toBeTruthy();
  });

  it('열린 떡 안에서만 주문하고, 점점 많이 사 간다(최대 24개)', () => {
    const s = { ...newGame(T0), total: CAKES[3].unlockAt }; // 떡 4종
    let lastQty = 0;
    for (let seq = 1; seq < 40; seq++) {
      const o = makeOrder(s, seq, T0);
      expect(o.cake).toBeGreaterThanOrEqual(0);
      expect(o.cake).toBeLessThan(4);
      expect(o.qty).toBeGreaterThanOrEqual(lastQty);
      expect(o.qty).toBeLessThanOrEqual(24);
      // 1초에 2.5번 누르면 충분히 채울 수 있는 시간
      expect((o.expiresAt - o.startedAt) / 1000).toBeGreaterThanOrEqual(o.qty / 2.5);
      lastQty = o.qty;
    }
    expect(makeOrder(s, 3, T0).cake).toBe(3); // 세 번에 한 번은 가장 새 떡
  });

  it('같은 순번이면 같은 주문(무작위 없음)', () => {
    const s = { ...newGame(T0), total: 5_000 };
    expect(makeOrder(s, 7, T0)).toEqual(makeOrder(s, 7, T0));
  });

  it('다 채우면 완료, 시간이 지나면 떠난다', () => {
    let o = makeOrder(newGame(T0), 0, T0);
    o = fillOrder(o, 5);
    expect(orderComplete(o)).toBe(false);
    expect(orderExpired(o, T0 + 1000)).toBe(false);
    expect(orderExpired(o, o.expiresAt)).toBe(true);
    o = fillOrder(o, 5);
    expect(o.filled).toBe(o.qty);
    expect(orderComplete(o)).toBe(true);
    expect(orderExpired(o, o.expiresAt + 1)).toBe(false);
  });

  it('보상은 그냥 누른 것보다 크고, 빨리 줄수록 팁이 크다', () => {
    const s = { ...newGame(T0), helpers: { apprentice: 3 } };
    const o = makeOrder(s, 5, T0);
    const fast = orderReward(s, o, T0 + 1000);
    const slow = orderReward(s, o, o.expiresAt - 100);
    expect(fast.pay).toBeGreaterThan(o.qty * tapValue(s));
    expect(fast.tip).toBeGreaterThan(slow.tip);
    expect(fast.tip).toBeLessThanOrEqual(Math.floor(fast.pay * 0.6));
    expect(orderTimeLeft(o, o.expiresAt + 5000)).toBe(0);
  });
});

describe('피버', () => {
  it(`쉬지 않고 ${FEVER_TAPS}번 누르면 피버, ${FEVER_MS / 1000}초 동안 ${FEVER_MULT}배`, () => {
    let f = newFever();
    let started = false;
    for (let i = 0; i < FEVER_TAPS; i++) {
      const r = feverTap(f, T0 + i * 200);
      f = r.fever;
      started = r.started;
    }
    expect(started).toBe(true);
    const at = T0 + (FEVER_TAPS - 1) * 200;
    expect(feverActive(f, at + 1)).toBe(true);
    expect(feverMult(f, at + 1)).toBe(FEVER_MULT);
    expect(feverActive(f, at + FEVER_MS)).toBe(false);
    expect(f.gauge).toBe(0);
  });

  it('멈추면 잠깐 뒤부터 게이지가 줄어든다', () => {
    let f = newFever();
    for (let i = 0; i < 10; i++) f = feverTap(f, T0 + i * 100).fever;
    const g = f.gauge;
    expect(feverDecay(f, T0 + 900 + FEVER_IDLE_MS - 50, 0.1).gauge).toBe(g); // 아직 안 줄어듦
    expect(feverDecay(f, T0 + 900 + FEVER_IDLE_MS + 100, 0.5).gauge).toBeLessThan(g);
    expect(feverDecay(f, T0 + 60_000, 100).gauge).toBe(0);
  });

  it('피버 중에 누르는 것은 게이지를 채우지 않는다', () => {
    const f = { gauge: 0, lastTap: T0, until: T0 + FEVER_MS };
    const r = feverTap(f, T0 + 100);
    expect(r.started).toBe(false);
    expect(r.fever.gauge).toBe(0);
  });
});

describe('한 판 흐름(session)', () => {
  it('안내 중에는 손님이 오지 않고, 끝나면 온다', () => {
    const w = newWorld(newGame(T0), T0, false);
    expect(worldTick(w, T0 + 60_000).world.order).toBeNull();
    const open = newWorld(newGame(T0), T0, true);
    const r = worldTick(open, T0 + FIRST_ORDER_MS);
    expect(r.world.order).not.toBeNull();
    expect(r.events).toContainEqual({ type: 'newCustomer' });
    expect(r.world.game.stats.customers).toBe(1);
  });

  it('떡을 눌러 주문을 채우면 값+팁을 받고 손님이 고마워한다', () => {
    let w = callCustomer(newWorld(newGame(T0), T0, false), T0);
    expect(w.ordersEnabled).toBe(true);
    const qty = w.order!.qty;
    let done = false;
    for (let i = 0; i < qty; i++) {
      const r = tapCake(w, T0 + 100 + i * 300);
      w = r.world;
      if (r.events.some((e) => e.type === 'orderDone')) done = true;
    }
    expect(done).toBe(true);
    expect(w.order).toBeNull();
    expect(w.mood).toBe('thanks');
    expect(w.game.stats.orders).toBe(1);
    expect(w.game.coins).toBeGreaterThan(qty); // 누른 값 + 주문 보상
  });

  it('시간 안에 못 채우면 손님이 아쉬워하며 떠나고, 잠시 뒤 다음 손님이 온다', () => {
    let w = callCustomer(newWorld(newGame(T0), T0, true), T0);
    const exp = w.order!.expiresAt;
    const r = worldTick(w, exp + 10);
    expect(r.events).toContainEqual({ type: 'orderMissed' });
    w = r.world;
    expect(w.order).toBeNull();
    expect(w.mood).toBe('sad');
    expect(worldTick(w, exp + 1000).world.order).toBeNull();
    expect(worldTick(w, w.nextOrderAt).world.order).not.toBeNull();
  });

  it('피버 중에는 떡이 3배, 주문도 2개씩 찬다', () => {
    let w = callCustomer(newWorld(newGame(T0), T0, true), T0);
    w = { ...w, fever: { gauge: 0, lastTap: T0, until: T0 + FEVER_MS } };
    const r = tapCake(w, T0 + 10);
    expect(r.gained).toBe(FEVER_MULT);
    expect(r.world.order!.filled).toBe(2);
  });

  it('피버가 터지면 기록이 남는다', () => {
    let w = newWorld(newGame(T0), T0, false);
    let fevers = 0;
    for (let i = 0; i < FEVER_TAPS; i++) {
      const r = tapCake(w, T0 + i * 150);
      w = r.world;
      fevers += r.events.filter((e) => e.type === 'fever').length;
    }
    expect(fevers).toBe(1);
    expect(w.game.stats.fevers).toBe(1);
    expect(w.game.stats.taps).toBe(FEVER_TAPS);
  });

  it('자동 판매량(sold)을 알려 준다', () => {
    const w = newWorld({ ...newGame(T0), helpers: { apprentice: 2 } }, T0, false);
    expect(worldTick(w, T0 + 1500).sold).toBeCloseTo(3);
  });
});
