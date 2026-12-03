// 손님 주문과 피버(연타 보너스) 규칙. 화면과 분리해서 테스트한다(orders.test.ts).
// 손님 순서·떡·개수는 모두 정해진 규칙으로 나온다(무작위·뽑기 없음).
import { CAKES, perSec, tapValue, unlockedCakes, type GameState } from './game';

export const CUSTOMERS = ['토끼 손님', '곰 손님', '고양이 손님', '다람쥐 손님', '오리 손님', '강아지 손님'] as const;

export interface Order {
  /** 몇 번째 손님인지(0부터) */
  seq: number;
  customer: number;
  /** 원하는 떡(CAKES 번호) */
  cake: number;
  qty: number;
  filled: number;
  startedAt: number;
  expiresAt: number;
}

/** 손님이 떠난 뒤(또는 받은 뒤) 다음 손님이 오기까지 */
export const ORDER_GAP_MS = 3_000;
/** 받기 직후 '감사 인사'를 보여 주는 시간 */
export const ORDER_THANKS_MS = 1_400;

/** seq번째 손님의 주문. 첫 손님은 아주 쉽게, 점점 많이 사 간다. */
export function makeOrder(s: GameState, seq: number, now: number): Order {
  const open = unlockedCakes(s.total);
  // 세 번에 한 번은 가장 최근에 연 떡, 나머지는 열린 떡을 돌아가며
  const cake = open <= 1 ? 0 : seq % 3 === 0 ? open - 1 : (seq * 7) % open;
  const qty = seq === 0 ? 6 : Math.min(24, 8 + seq);
  const sec = Math.ceil(6 + qty * 0.5);
  return { seq, customer: seq % CUSTOMERS.length, cake: Math.min(cake, CAKES.length - 1), qty, filled: 0, startedAt: now, expiresAt: now + sec * 1000 };
}

/** 떡을 빚으면 주문이 찬다(피버 중에는 2개씩) */
export function fillOrder(o: Order, count: number): Order {
  return { ...o, filled: Math.min(o.qty, o.filled + count) };
}

export function orderComplete(o: Order): boolean {
  return o.filled >= o.qty;
}

export function orderExpired(o: Order, now: number): boolean {
  return !orderComplete(o) && now >= o.expiresAt;
}

/** 남은 시간 비율 0~1 */
export function orderTimeLeft(o: Order, now: number): number {
  const total = o.expiresAt - o.startedAt;
  return total <= 0 ? 0 : Math.max(0, Math.min(1, (o.expiresAt - now) / total));
}

/**
 * 주문 보상: 값(pay) + 빨리 줄수록 큰 팁(tip, 최대 값의 60%).
 * 값은 '그만큼 그냥 누른 것'의 1.2배 + 생산량 5초어치, 비싼 떡일수록 +10%씩.
 */
export function orderReward(s: GameState, o: Order, now: number): { pay: number; tip: number } {
  const pay = Math.max(20, Math.ceil((o.qty * tapValue(s) * 1.2 + perSec(s) * 5) * (1 + 0.1 * o.cake)));
  const tip = Math.floor(pay * 0.6 * orderTimeLeft(o, now));
  return { pay, tip };
}

// ---------- 피버 ----------

/** 쉬지 않고 이만큼 누르면 피버 */
export const FEVER_TAPS = 20;
/** 이 시간 넘게 안 누르면 게이지가 줄기 시작 */
export const FEVER_IDLE_MS = 700;
/** 1초에 줄어드는 양(게이지 0~1 기준) */
export const FEVER_DECAY = 0.6;
export const FEVER_MS = 6_000;
export const FEVER_MULT = 3;

export interface Fever {
  gauge: number;
  lastTap: number;
  /** 피버가 끝나는 시각(0이면 피버 아님) */
  until: number;
}

export function newFever(): Fever {
  return { gauge: 0, lastTap: 0, until: 0 };
}

export function feverActive(f: Fever, now: number): boolean {
  return now < f.until;
}

/** 한 번 누름. 게이지가 꽉 차면 피버 시작(started=true) */
export function feverTap(f: Fever, now: number): { fever: Fever; started: boolean } {
  if (feverActive(f, now)) return { fever: { ...f, lastTap: now }, started: false };
  const gauge = Math.min(1, f.gauge + 1 / FEVER_TAPS);
  if (gauge >= 1 - 1e-9) return { fever: { gauge: 0, lastTap: now, until: now + FEVER_MS }, started: true };
  return { fever: { gauge, lastTap: now, until: f.until }, started: false };
}

/** 시간이 흐르면: 쉬는 동안 게이지가 준다 */
export function feverDecay(f: Fever, now: number, dtSec: number): Fever {
  if (feverActive(f, now) || f.gauge <= 0 || now - f.lastTap < FEVER_IDLE_MS) return f;
  return { ...f, gauge: Math.max(0, f.gauge - FEVER_DECAY * dtSec) };
}

/** 피버면 3배 */
export function feverMult(f: Fever, now: number): number {
  return feverActive(f, now) ? FEVER_MULT : 1;
}
