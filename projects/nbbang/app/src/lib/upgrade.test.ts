// 0.2.0 테스트: 최소 송금, 끝전 부담, 차수, 저장 복원, 공유 카드 글, 검수 금지어
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXACT_LIMIT, MAX_AMOUNT, minTransfers, roundSums, roundTransfers, roundingNote, settle, simpleSplit, splitAmount, summaryText, transfersOf, type Item, type Transfer } from './settle';
import { HISTORY_MAX, STORE_KEY, type Saved, addPerson, emptySaved, loadPast, removePerson, restore, startNew, todayKst } from './store';
import { cardLayout, cardMessage, dayLabel, detailCard, simpleCard } from './shareCard';
import { findBanned } from './banned';

let seq = 0;
const it_ = (amount: number, payer: number, sharers: number[] = [], round = 1, name = '항목'): Item => ({ id: `t${seq++}`, name, amount, payer, sharers, round });
const apply = (balance: number[], ts: Transfer[]) => {
  const after = [...balance];
  for (const t of ts) {
    after[t.from] += t.amount;
    after[t.to] -= t.amount;
  }
  return after;
};
/** 무리 나누기를 모두 해 보는 느린 정답(작은 인원만) */
function bruteMin(balance: number[]): number {
  const idx = balance.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
  const m = idx.length;
  let best = 0;
  const go = (rest: number[], groups: number) => {
    if (!rest.length) return void (best = Math.max(best, groups));
    const [first, ...others] = rest;
    const k = others.length;
    for (let mask = 0; mask < 1 << k; mask++) {
      const g = [first, ...others.filter((_, j) => mask & (1 << j))];
      if (g.reduce((a, i) => a + balance[i], 0) !== 0) continue;
      go(others.filter((_, j) => !(mask & (1 << j))), groups + 1);
    }
  };
  go(idx, 0);
  return m - best;
}
const rng = (seed: number) => {
  let r = seed;
  return (n: number) => ((r = (r * 1103515245 + 12345) % 2147483648), r % n);
};

describe('최소 송금', () => {
  it('짝짓기만 하면 4번, 무리로 나누면 3번', () => {
    const b = [4, 3, -3, -2, -2];
    expect(transfersOf(b).length).toBe(4);
    const t = minTransfers(b);
    expect(t.length).toBe(3);
    expect(apply(b, t).every((v) => v === 0)).toBe(true);
  });
  it('무작위 300개: 느린 정답과 횟수가 같고, 보내면 모두 0', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const rnd = rng(seed);
      const n = 2 + rnd(6);
      // 작은 금액끼리 맞아떨어지는 경우가 자주 생기게 1~5천 원 단위로
      const items = Array.from({ length: 1 + rnd(6) }, () => it_((1 + rnd(5)) * 1000, rnd(n), Array.from({ length: n }, (_, i) => i).filter(() => rnd(3) > 0)));
      const s = settle(n, items);
      expect(apply(s.balance, s.transfers).every((v) => v === 0)).toBe(true);
      expect(s.transfers.length).toBe(bruteMin(s.balance));
      for (const t of s.transfers) expect(t.amount).toBeGreaterThan(0);
    }
  });
  it('0명·1명·아무도 안 냄', () => {
    expect(settle(0, [it_(1000, 0)]).transfers).toEqual([]);
    const one = settle(1, [it_(12_345, 0)]);
    expect(one.owe).toEqual([12_345]);
    expect(one.transfers).toEqual([]);
    expect(minTransfers([0, 0, 0])).toEqual([]);
    expect(settle(3, []).total).toBe(0);
  });
  it(`보낼 사람이 ${EXACT_LIMIT}명을 넘어도 금방 끝나고 인원-1번 이하`, () => {
    const b = Array.from({ length: 20 }, (_, i) => (i < 10 ? 1000 + i * 7 : -(1000 + (i - 10) * 7)));
    const t0 = Date.now();
    const t = minTransfers(b);
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(apply(b, t).every((v) => v === 0)).toBe(true);
    expect(t.length).toBeLessThanOrEqual(19);
  });
  it(`${EXACT_LIMIT}명 꽉 차도 정확하고 빠르다`, () => {
    const b = [5, -5, 7, -7, 1, 2, -3, 9, -4, -5, 6, -6, 10, -10, 4, -4];
    const t0 = Date.now();
    const t = minTransfers(b);
    expect(Date.now() - t0).toBeLessThan(2000);
    expect(apply(b, t).every((v) => v === 0)).toBe(true);
    expect(t.length).toBe(9); // {5,-5}{7,-7}{1,2,-3}{9,-4,-5}{6,-6}{10,-10}{4,-4} → 16-7
  });
});

describe('큰 금액·나머지', () => {
  it('10억짜리 항목 20개를 20명이 나눠도 정수로 딱 맞는다', () => {
    const items = Array.from({ length: 20 }, (_, i) => it_(MAX_AMOUNT - i, i % 20));
    const s = settle(20, items);
    expect(s.total).toBe(20 * MAX_AMOUNT - 190);
    expect(s.owe.reduce((a, b) => a + b, 0)).toBe(s.total);
    expect(s.balance.reduce((a, b) => a + b, 0)).toBe(0);
    expect(apply(s.balance, s.transfers).every((v) => v === 0)).toBe(true);
  });
  it('10억을 넘는 항목은 계산에서 뺀다', () => {
    expect(settle(2, [it_(MAX_AMOUNT + 1, 0)]).total).toBe(0);
  });
  it('1원 나머지는 낸 사람 → 앞사람 순으로 1원씩', () => {
    const m = splitAmount(10_001, [0, 1, 2], 2);
    expect([m.get(0), m.get(1), m.get(2)]).toEqual([3334, 3333, 3334]);
    expect([...splitAmount(2, [0, 1, 2], 9).values()]).toEqual([1, 1, 0]);
  });
});

describe('끝자리·끝전', () => {
  const b = [6_667, -3_333, -3_334];
  it('받는 사람이 덜 받기(내림)', () => {
    const s = settle(3, [it_(10_000, 0)], 100, 'receiver');
    expect(s.transfers.map((t) => t.amount).sort()).toEqual([3_300, 3_300]);
    expect(s.roundingDiff).toBe(-66);
    expect(roundingNote(s, ['나', '민수', '지영'], 100, 'receiver')).toBe('100원 단위로 내려서, 받는 사람(나)이 모두 합쳐 66원 덜 받아요.');
  });
  it('보내는 사람이 더 내기(올림)', () => {
    const s = settle(3, [it_(10_000, 0)], 100, 'sender');
    expect(s.transfers.map((t) => t.amount)).toEqual([3_400, 3_400]);
    expect(s.roundingDiff).toBe(134);
    expect(roundingNote(s, ['나', '민수', '지영'], 100, 'sender')).toContain('보내는 사람이 모두 합쳐 134원 더 내요');
  });
  it('천 원 단위 내림에서 천 원이 안 되는 송금은 빠진다', () => {
    expect(roundTransfers([{ from: 1, to: 0, amount: 900 }], 1000, 'receiver')).toEqual([]);
    expect(roundTransfers([{ from: 1, to: 0, amount: 900 }], 1000, 'sender')).toEqual([{ from: 1, to: 0, amount: 1000 }]);
  });
  it('1원 단위면 끝전 안내가 없다', () => {
    const s = settle(3, [it_(10_000, 0)], 1);
    expect(s.roundingDiff).toBe(0);
    expect(roundingNote(s, ['a', 'b', 'c'], 1, 'receiver')).toBe('');
    expect(transfersOf(b, 1).reduce((a, t) => a + t.amount, 0)).toBe(6_667);
  });
  it('간단 N빵: 내림이면 총무가 더 낸다', () => {
    expect(simpleSplit(100_000, 3, 1000, 'down')).toEqual({ each: 33_000, collected: 99_000, diff: -1_000 });
    expect(simpleSplit(100_000, 3, 1000, 'up')).toEqual({ each: 34_000, collected: 102_000, diff: 2_000 });
    expect(simpleSplit(0, 3, 100)).toEqual({ each: 0, collected: 0, diff: 0 });
  });
});

describe('차수·빠진 사람', () => {
  const items = [it_(128_000, 0, [], 1, '삼겹살'), it_(36_000, 0, [0, 1, 3], 1, '술'), it_(45_000, 1, [0, 1, 2], 2, '노래방'), it_(8_700, 2, [0, 1, 2], 3, '아이스크림')];
  it('차수별 합계', () => {
    expect(roundSums(items, 4)).toEqual([
      { round: 1, total: 164_000, count: 2 },
      { round: 2, total: 45_000, count: 1 },
      { round: 3, total: 8_700, count: 1 },
    ]);
  });
  it('술 안 마신 사람·2차 안 간 사람은 그 몫이 없다', () => {
    const s = settle(4, items);
    expect(s.owe[2]).toBe(32_000 + 15_000 + 2_900); // 지영: 고기·노래방·아이스크림
    expect(s.owe[3]).toBe(32_000 + 12_000); // 현우: 고기·술
    expect(s.total).toBe(217_700);
  });
  it('정산 글에 차수 합계와 끝전 안내가 들어간다', () => {
    const s = settle(4, items, 100, 'receiver');
    const txt = summaryText('회식', ['나', '민수', '지영', '현우'], s, 100, roundSums(items, 4), 'receiver');
    expect(txt.split('\n')[1]).toBe('1차 164,000원 · 2차 45,000원 · 3차 8,700원');
    expect(txt).toContain('💸 보낼 돈');
  });
  it('차수가 이상하면 1차로', () => {
    expect(roundSums([{ ...it_(1000, 0), round: 9 }], 2)[0].round).toBe(1);
  });
});

describe('저장 복원', () => {
  it('0.1.0 기록을 그대로 읽고, 안내는 띄우지 않는다', () => {
    const old = JSON.stringify({ title: '회식', names: ['a', 'b', 'c'], items: [{ id: 'x', name: '고기', amount: 30000, payer: 0, sharers: [] }], unit: 100 });
    const d = restore(old);
    expect(d.guide).toBe(true);
    expect(d.mode).toBe('detail');
    expect(d.items[0].round).toBe(1);
    expect(d.absorb).toBe('receiver');
    expect(d.history).toEqual([]);
  });
  it('처음이면 안내를 띄운다', () => {
    expect(restore(null).guide).toBe(false);
    expect(restore('{깨짐').guide).toBe(false);
    expect(restore('"문자열"').names).toHaveLength(3);
  });
  it('깨진 항목·범위 밖 번호·중복 id는 버린다', () => {
    const raw = JSON.stringify({
      names: ['a', 'b'],
      items: [
        { id: '1', name: 'ok', amount: 1000, payer: 1, sharers: [0, 1], round: 2 },
        { id: '1', name: '중복', amount: 1000, payer: 0, sharers: [] },
        { id: '2', name: '낸 사람 없음', amount: 1000, payer: 5, sharers: [] },
        { id: '3', name: '나눌 사람 범위 밖', amount: 1000, payer: 0, sharers: [7] },
        { id: '4', name: '음수', amount: -1, payer: 0, sharers: [] },
        { id: '5', name: '너무 큼', amount: MAX_AMOUNT * 2, payer: 0, sharers: [] },
        null,
      ],
      unit: 7,
      absorb: '???',
      guide: true,
      mode: 'simple',
      simple: { total: -5, people: 99, unit: 100, round: 'down' },
    });
    const d = restore(raw);
    expect(d.items.map((i) => i.id)).toEqual(['1']);
    expect(d.items[0].sharers).toEqual([]); // 두 명 다 고른 건 '모두'
    expect(d.unit).toBe(1);
    expect(d.absorb).toBe('receiver');
    expect(d.simple).toEqual({ total: 0, people: 4, unit: 100, round: 'down' });
  });
  it('저장 → 복원하면 같은 값', () => {
    let d: Saved = { ...emptySaved(), guide: true, mode: 'detail', title: 'MT', items: [it_(50_000, 1, [0, 1], 2)], unit: 1000, absorb: 'sender' };
    d = startNew(d, '2026-12-04', 'h1');
    d = { ...d, items: [it_(9_000, 0)] };
    const back = restore(JSON.stringify(d));
    expect(back).toEqual(d);
  });
  it('새 모임: 지난 모임은 최대 5개, 빈 모임은 저장 안 함', () => {
    let d = { ...emptySaved(), guide: true };
    d = startNew(d, '2026-12-01', 'empty');
    expect(d.history).toEqual([]);
    for (let i = 0; i < 7; i++) d = startNew({ ...d, title: `모임${i}`, items: [it_(1000 * (i + 1), 0)] }, '2026-12-04', `h${i}`);
    expect(d.history).toHaveLength(HISTORY_MAX);
    expect(d.history[0].title).toBe('모임6');
    expect(d.items).toEqual([]);
    const back = loadPast({ ...d, items: [it_(500, 1)], title: '지금' }, 'h4', '2026-12-04', 'now');
    expect(back.title).toBe('모임4');
    expect(back.history[0].title).toBe('지금');
    expect(back.history.some((h) => h.id === 'h4')).toBe(false);
  });
  it('사람 빼기·더하기', () => {
    const m = { ...emptySaved(), names: ['a', 'b', 'c'], items: [it_(3000, 2), it_(2000, 0, [1, 2]), it_(1000, 0, [2])] };
    const r = removePerson(m, 2);
    expect(r.names).toEqual(['a', 'b']);
    expect(r.items).toHaveLength(1); // c가 낸 것, c만 나누던 것은 빠짐
    expect(r.items[0].sharers).toEqual([1]);
    expect(removePerson({ ...m, names: ['a', 'b'] }, 0).names).toEqual(['a', 'b']);
    const a = addPerson({ ...m, names: ['나', '친구3', '친구1'] });
    expect(a.names[3]).toBe('친구4');
  });
  it('한국 날짜', () => {
    expect(todayKst(Date.parse('2026-12-04T14:59:59Z'))).toBe('2026-12-04');
    expect(todayKst(Date.parse('2026-12-04T15:00:00Z'))).toBe('2026-12-05');
    expect(STORE_KEY).toBe('nbbang.v1');
  });
});

describe('정산표 카드', () => {
  const names = ['나', '민수', '지영', '현우'];
  const items = [it_(128_000, 0), it_(45_000, 1, [0, 1, 2], 2)];
  it('카드 모델: 차수·보낼 돈·사람별 몫', () => {
    const s = settle(4, items, 100);
    const m = detailCard('회식', names, s, roundSums(items, 4), 100, 'receiver', '2026-12-04');
    expect(m.title).toBe('회식 정산');
    expect(m.date).toBe('12월 4일(금)');
    expect(m.big).toBe('173,000원');
    expect(m.sub).toBe('1차 128,000원 · 2차 45,000원');
    expect(m.people).toHaveLength(4);
    expect(m.transfers.every((t) => t.left.includes('→'))).toBe(true);
    expect(detailCard('', names, settle(4, []), [], 1, 'receiver', 'x').title).toBe('모임 정산');
  });
  it('간단 카드와 날짜', () => {
    expect(simpleCard(100_000, 3, 33_400, 200, '2026-12-31').note).toBe('총무가 200원 더 걷어요');
    expect(simpleCard(100_000, 3, 33_000, -1000, '2026-12-31').note).toBe('총무가 1,000원 더 내요');
    expect(dayLabel('2027-01-01')).toBe('1월 1일(금)');
    expect(dayLabel('')).toBe('');
  });
  it('사람이 많아도 칸을 넘치지 않는다', () => {
    const many = Array.from({ length: 20 }, (_, i) => `사람${i}`);
    const its = many.map((_, i) => it_(10_000 + i * 1000, i));
    const m = detailCard('큰 모임', many, settle(20, its), [], 1, 'receiver', '2026-12-04');
    const lay = cardLayout(m);
    expect(lay.transfers).toBeLessThanOrEqual(6);
    expect(90 + lay.transfers * 84 + 40 + 90 + Math.ceil(lay.people / 2) * 64).toBeLessThanOrEqual(900);
  });
  it('공유 글에 계좌 같은 칸이 없고 앱 링크가 붙는다', () => {
    const msg = cardMessage(summaryText('회식', names, settle(4, items), 1), 'https://example.com');
    expect(msg.endsWith('정산기: https://example.com')).toBe(true);
    expect(msg).not.toMatch(/계좌|은행|\d{3,}-\d{2,}-\d{3,}/);
  });
});

describe('검수 금지어', () => {
  it('화면 문구·공유 글·소스 전체에 금지어 없음', () => {
    const s = settle(4, [it_(10_000, 0)], 100, 'sender');
    const names = ['나', '민수', '지영', '현우'];
    for (const txt of [summaryText('회식', names, s, 100, [], 'sender'), roundingNote(s, names, 100, 'sender'), JSON.stringify(simpleCard(1, 1, 1, 1, '2026-12-04'))]) expect(findBanned(txt)).toEqual([]);
    const dir = join(__dirname, '..');
    const files = ['App.tsx', 'main.tsx', 'index.css', ...readdirSync(__dirname).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'banned.ts').map((f) => `lib/${f}`)];
    for (const f of files) expect(findBanned(readFileSync(join(dir, f), 'utf8')), f).toEqual([]);
    expect(findBanned(readFileSync(join(dir, '..', 'index.html'), 'utf8'))).toEqual([]);
  });
  it('토스 결제·송금 기능을 부르지 않는다', () => {
    const src = ['App.tsx', 'lib/toss.ts'].map((f) => readFileSync(join(__dirname, '..', f), 'utf8')).join('\n');
    expect(src).not.toMatch(/checkoutPayment|TossPay|requestPayment|IAP|transfer\(/);
  });
});
