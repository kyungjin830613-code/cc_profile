// N빵 정산기: 모임 비용을 항목(1차·2차…)별로 나누고, 누가 누구에게 얼마 보내면 되는지 계산한다.
// 금액은 모두 원 단위 정수. 실제 송금은 하지 않는다(정산 문구만 만든다).

export const MAX_ROUND = 5;
export const MAX_AMOUNT = 1_000_000_000; // 항목 하나 10억 원까지
export const MAX_PEOPLE = 20;
export const MAX_ITEMS = 50;

export interface Item {
  id: string;
  name: string;
  amount: number;
  /** 낸 사람(사람 목록의 인덱스) */
  payer: number;
  /** 나눠 낼 사람들(인덱스). 비어 있으면 전원 */
  sharers: number[];
  /** 몇 차(1~5). 없으면 1차 */
  round?: number;
}

export interface Transfer {
  from: number;
  to: number;
  amount: number;
}

/** 끝자리를 맞출 때 생기는 끝전을 누가 부담하나. receiver: 보낼 돈 내림(받는 사람이 덜 받음), sender: 올림(보내는 사람이 조금 더) */
export type Absorb = 'receiver' | 'sender';

export interface Settlement {
  /** 사람별 부담액 */
  owe: number[];
  /** 사람별 실제로 낸 돈 */
  paid: number[];
  /** paid - owe (양수면 받을 돈) */
  balance: number[];
  transfers: Transfer[];
  total: number;
  /** 끝자리 맞추며 생긴 차이(보낼 돈 합 - 원래 갚을 돈 합). 내림이면 0 이하, 올림이면 0 이상 */
  roundingDiff: number;
}

/** 금액을 k명이 나눈다. 1원 단위 나머지는 낸 사람(payer)이 있으면 그 사람이 먼저, 아니면 앞사람부터 1원씩 더 부담. */
export function splitAmount(amount: number, sharers: number[], payer: number): Map<number, number> {
  const out = new Map<number, number>();
  const k = sharers.length;
  if (k === 0 || amount <= 0) return out;
  const base = Math.floor(amount / k);
  let rest = amount - base * k;
  const order = sharers.includes(payer) ? [payer, ...sharers.filter((s) => s !== payer)] : sharers;
  for (const s of order) {
    out.set(s, base + (rest > 0 ? 1 : 0));
    if (rest > 0) rest--;
  }
  return out;
}

export const roundOf = (it: Item) => (Number.isInteger(it.round) && it.round! >= 1 && it.round! <= MAX_ROUND ? it.round! : 1);

/** 계산에 쓸 수 있는 항목인지(금액·낸 사람·나눌 사람) */
export function sharersOf(it: Item, n: number): number[] {
  const everyone = Array.from({ length: n }, (_, i) => i);
  return [...new Set((it.sharers.length ? it.sharers : everyone).filter((s) => Number.isInteger(s) && s >= 0 && s < n))].sort((a, b) => a - b);
}
export function validItem(it: Item, n: number): boolean {
  const amount = Math.round(it.amount);
  return amount > 0 && amount <= MAX_AMOUNT && Number.isInteger(it.payer) && it.payer >= 0 && it.payer < n && sharersOf(it, n).length > 0;
}

export function settle(peopleCount: number, items: Item[], unit = 1, absorb: Absorb = 'receiver'): Settlement {
  const n = Math.max(0, Math.floor(peopleCount));
  const owe = Array(n).fill(0);
  const paid = Array(n).fill(0);
  let total = 0;

  for (const it of items) {
    if (!validItem(it, n)) continue;
    const amount = Math.round(it.amount);
    total += amount;
    paid[it.payer] += amount;
    for (const [s, v] of splitAmount(amount, sharersOf(it, n), it.payer)) owe[s] += v;
  }

  const balance = paid.map((p, i) => p - owe[i]);
  const exact = minTransfers(balance);
  const transfers = roundTransfers(exact, unit, absorb);
  const roundingDiff = transfers.reduce((a, t) => a + t.amount, 0) - exact.reduce((a, t) => a + t.amount, 0);
  return { owe, paid, balance, transfers, total, roundingDiff };
}

/** 그룹 안에서: 가장 많이 보낼 사람 ↔ 가장 많이 받을 사람부터 짝짓는다(그룹 인원-1번 이하) */
function greedy(balance: number[], members: number[]): Transfer[] {
  const debt = members.map((i) => ({ i, v: -balance[i] })).filter((x) => x.v > 0);
  const credit = members.map((i) => ({ i, v: balance[i] })).filter((x) => x.v > 0);
  const out: Transfer[] = [];
  while (debt.length && credit.length) {
    debt.sort((a, b) => b.v - a.v || a.i - b.i);
    credit.sort((a, b) => b.v - a.v || a.i - b.i);
    const d = debt[0];
    const c = credit[0];
    const x = Math.min(d.v, c.v);
    out.push({ from: d.i, to: c.i, amount: x });
    d.v -= x;
    c.v -= x;
    if (d.v === 0) debt.shift();
    if (c.v === 0) credit.shift();
  }
  return out;
}

/** 보낼 돈이 있는 사람이 이 수보다 많으면 그냥 짝짓기만 한다(계산이 너무 오래 걸리지 않게) */
export const EXACT_LIMIT = 16;

/**
 * 가장 적은 횟수의 송금 목록.
 * 합이 0이 되는 작은 무리로 최대한 많이 나누면(무리마다 인원-1번) 송금 횟수가 가장 적다.
 * 잔액이 0이 아닌 사람이 EXACT_LIMIT명 이하면 정확히 최소, 넘으면 짝짓기(인원-1번 이하).
 */
export function minTransfers(balance: number[]): Transfer[] {
  const idx = balance.map((b, i) => (b !== 0 ? i : -1)).filter((i) => i >= 0);
  const m = idx.length;
  if (m === 0) return [];
  if (m > EXACT_LIMIT) return greedy(balance, idx);
  const full = (1 << m) - 1;
  const sum = new Float64Array(full + 1);
  for (let mask = 1; mask <= full; mask++) {
    const low = mask & -mask;
    sum[mask] = sum[mask ^ low] + balance[idx[31 - Math.clz32(low)]];
  }
  // dp[mask] = mask를 합 0인 무리로 나눌 때 가장 많은 무리 수(빼는 순서대로 따라간다)
  const dp = new Int8Array(full + 1);
  for (let mask = 1; mask <= full; mask++) {
    let best = 0;
    for (let r = mask; r; r &= r - 1) {
      const v = dp[mask ^ (r & -r)];
      if (v > best) best = v;
    }
    dp[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }
  // 따라 내려가며 합 0인 지점을 경계로 무리를 자른다
  const groups: number[][] = [];
  let mask = full;
  let cur: number[] = [];
  while (mask) {
    const need = dp[mask] - (sum[mask] === 0 ? 1 : 0);
    if (sum[mask] === 0 && cur.length) {
      groups.push(cur);
      cur = [];
    }
    let pick = -1;
    for (let r = mask; r; r &= r - 1) {
      const bit = r & -r;
      if (dp[mask ^ bit] === need) {
        pick = 31 - Math.clz32(bit);
        break;
      }
    }
    cur.push(idx[pick]);
    mask ^= 1 << pick;
  }
  if (cur.length) groups.push(cur);
  return groups.flatMap((g) => greedy(balance, g));
}

/** 보낼 돈 끝자리 맞추기. receiver: 내림(끝전은 받는 사람 부담), sender: 올림(보내는 사람이 조금 더) */
export function roundTransfers(ts: Transfer[], unit = 1, absorb: Absorb = 'receiver'): Transfer[] {
  const u = Math.max(1, Math.floor(unit));
  return ts
    .map((t) => ({ ...t, amount: (absorb === 'sender' ? Math.ceil(t.amount / u) : Math.floor(t.amount / u)) * u }))
    .filter((t) => t.amount > 0);
}

/** 예전 방식(0.1.0 호환): 짝짓기 + 내림 */
export function transfersOf(balance: number[], unit = 1): Transfer[] {
  return roundTransfers(greedy(balance, balance.map((_, i) => i)), unit, 'receiver');
}

export interface RoundSum {
  round: number;
  total: number;
  count: number;
}
/** 차수별 합계(항목이 있는 차수만, 1차부터) */
export function roundSums(items: Item[], n: number): RoundSum[] {
  const m = new Map<number, RoundSum>();
  for (const it of items) {
    if (!validItem(it, n)) continue;
    const r = roundOf(it);
    const s = m.get(r) ?? { round: r, total: 0, count: 0 };
    s.total += Math.round(it.amount);
    s.count++;
    m.set(r, s);
  }
  return [...m.values()].sort((a, b) => a.round - b.round);
}

/**
 * 단순 N빵: 총액 ÷ 인원을 unit 단위로 맞춘다.
 * up: 올림(총무가 diff만큼 더 걷음), down: 내림(총무가 모자란 만큼 더 냄 → diff 음수)
 */
export function simpleSplit(total: number, people: number, unit = 100, mode: 'up' | 'down' = 'up'): { each: number; collected: number; diff: number } {
  const n = Math.max(1, Math.floor(people));
  const u = Math.max(1, Math.floor(unit));
  const t = Math.max(0, Math.round(total));
  const each = (mode === 'down' ? Math.floor(t / n / u) : Math.ceil(t / n / u)) * u;
  return { each, collected: each * n, diff: each * n - t };
}

export function won(n: number): string {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

/** 끝전 안내 한 줄(없으면 빈 글) */
export function roundingNote(s: Settlement, names: string[], unit: number, absorb: Absorb): string {
  if (unit <= 1 || s.roundingDiff === 0) return '';
  const d = Math.abs(s.roundingDiff);
  if (absorb === 'sender') return `${won(unit)} 단위로 올려서, 보내는 사람이 모두 합쳐 ${won(d)} 더 내요.`;
  const to = [...new Set(s.transfers.map((t) => t.to))];
  const who = to.length === 1 ? `받는 사람(${names[to[0]]})` : '받는 사람';
  return `${won(unit)} 단위로 내려서, ${who}이 모두 합쳐 ${won(d)} 덜 받아요.`;
}

/** 단톡방에 붙여 넣을 정산 문구 */
export function summaryText(title: string, names: string[], s: Settlement, unit: number, rounds: RoundSum[] = [], absorb: Absorb = 'receiver'): string {
  const lines = [`[${title || '모임'} 정산] 총 ${won(s.total)}`];
  if (rounds.length > 1) lines.push(rounds.map((r) => `${r.round}차 ${won(r.total)}`).join(' · '));
  names.forEach((nm, i) => lines.push(`· ${nm}: ${won(s.owe[i])}`));
  if (s.transfers.length) {
    lines.push('', '💸 보낼 돈');
    for (const t of s.transfers) lines.push(`${names[t.from]} → ${names[t.to]} ${won(t.amount)}`);
    const note = roundingNote(s, names, unit, absorb);
    if (note) lines.push(`(${note})`);
  } else {
    lines.push('', '주고받을 돈이 없어요 👍');
  }
  return lines.join('\n');
}
