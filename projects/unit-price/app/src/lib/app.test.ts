import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { commas, josa, parseNum, pctText, roundTo, tidyPrice, won } from './num';
import { BASES, DEFAULT_BASE, UNITS, UNIT_INFO, baseOf, qtyText } from './units';
import { LABELS, MAX_ITEMS, blankItem, compare, evaluate, labelOf, makeSentence, mixedText, needText, same, type ItemInput } from './compare';
import { BACKUP_KEY, MAX_HISTORY, STORE_KEY, addHistory, emptyData, fromRecord, newId, restore, serialize, signature, type Data } from './store';
import { shareText } from './share';
import { EXAMPLES } from './examples';
import { clock, kstDayNo, whenText } from './dates';
import { FAMILY_NAME } from './units';

const item = (id: string, price: string, amount: string, unit: ItemInput['unit'], extra: Partial<ItemInput> = {}): ItemInput => ({ ...blankItem(id, unit), price, amount, ...extra });
const ok = (it: ItemInput) => {
  const e = evaluate(it);
  if (!e.ok) throw new Error('계산 안 됨');
  return e;
};

describe('숫자 읽기', () => {
  it('쉼표·공백·원', () => {
    expect(parseNum('12,900')).toBe(12900);
    expect(parseNum(' 3,000원 ')).toBe(3000);
    expect(parseNum('1 234')).toBe(1234);
  });
  it('소수', () => {
    expect(parseNum('1.5')).toBe(1.5);
    expect(parseNum('.5')).toBe(0.5);
    expect(parseNum('2.')).toBe(2);
  });
  it('한글 단위(만·천·억)', () => {
    expect(parseNum('1만2천')).toBe(12000);
    expect(parseNum('1.5만')).toBe(15000);
    expect(parseNum('3천500')).toBe(3500);
    expect(parseNum('1억')).toBe(100000000);
    expect(parseNum('2만 3천원')).toBe(23000);
  });
  it('전각 숫자', () => {
    expect(parseNum('１２,９００')).toBe(12900);
  });
  it('못 읽는 글은 null', () => {
    expect(parseNum('')).toBeNull();
    expect(parseNum('abc')).toBeNull();
    expect(parseNum('1.2.3')).toBeNull();
    expect(parseNum('-5')).toBeNull();
    expect(parseNum('만')).toBeNull();
    expect(parseNum('1만x')).toBeNull();
  });
  it('쉼표 붙이기', () => {
    expect(commas(1234567)).toBe('1,234,567');
    expect(commas(999)).toBe('999');
    expect(commas(1234.5)).toBe('1,234.5');
    expect(commas(-1200)).toBe('-1,200');
  });
  it('반올림', () => {
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(2.345, 1)).toBe(2.3);
  });
  it('가격 칸 다듬기', () => {
    expect(tidyPrice('12900')).toBe('12,900');
    expect(tidyPrice('1만2천')).toBe('12,000');
    expect(tidyPrice('abc')).toBe('abc');
  });
});

describe('원 표시(반올림은 화면만)', () => {
  it('10원 이상은 원 단위', () => {
    expect(won(312.4)).toBe('312원');
    expect(won(312.5)).toBe('313원');
    expect(won(12345.6)).toBe('12,346원');
  });
  it('10원 미만은 소수 한 자리, 1원 미만은 두 자리', () => {
    expect(won(7.34)).toBe('7.3원');
    expect(won(0.456)).toBe('0.46원');
    expect(won(0.001)).toBe('0.01원 미만');
  });
  it('퍼센트', () => {
    expect(pctText(18.4)).toBe('18%');
    expect(pctText(0.4)).toBe('1% 미만');
    expect(pctText(0)).toBe('0%');
  });
  it('조사', () => {
    expect(josa('가', '이', '가')).toBe('가');
    expect(josa('우유 큰 것', '이', '가')).toBe('이');
    expect(josa('휴지', '은', '는')).toBe('는');
    expect(josa('A', '이', '가')).toBe('이(가)');
    expect(josa('세제3', '이', '가')).toBe('이');
    expect(josa('세제 3kg', '이', '가')).toBe('이');
    expect(josa('우유 2.3L', '이', '가')).toBe('가');
    expect(josa('우유 900ml', '은', '는')).toBe('는');
  });
});

describe('단위', () => {
  it('8가지 단위, 모두 종류가 있음', () => {
    expect(UNITS).toHaveLength(8);
    for (const u of UNITS) expect(BASES[UNIT_INFO[u].family].length).toBeGreaterThan(0);
  });
  it('기본 기준: 100g·100ml·1개·1매·1롤·1m', () => {
    expect(Object.values(DEFAULT_BASE)).toEqual(['100g', '100ml', '1개', '1매', '1롤', '1m']);
    expect(baseOf('weight').size).toBe(100);
    expect(baseOf('volume', '1L').size).toBe(1000);
    expect(baseOf('weight', '없는기준').id).toBe('100g');
  });
  it('양 글(kg·L로 올림)', () => {
    expect(qtyText(2300, 'volume')).toBe('2.3L');
    expect(qtyText(900, 'volume')).toBe('900ml');
    expect(qtyText(1500, 'weight')).toBe('1.5kg');
    expect(qtyText(48, 'roll')).toBe('48롤');
    expect(qtyText(1234567, 'sheet')).toBe('1,234,567매');
  });
});

describe('한 상품 계산', () => {
  it('기본: 가격·양·단위', () => {
    const e = ok(item('i1', '2,650', '900', 'ml'));
    expect(e.cost).toBe(2650);
    expect(e.qty).toBe(900);
    expect(e.family).toBe('volume');
  });
  it('kg·L는 g·ml로 바꿈', () => {
    expect(ok(item('i1', '1000', '2.3', 'L')).qty).toBe(2300);
    expect(ok(item('i1', '1000', '1.5', 'kg')).qty).toBe(1500);
  });
  it('묶음: 양 × 개수, 가격은 묶음 전체', () => {
    const e = ok(item('i1', '7,800', '200', 'ml', { packs: 6 }));
    expect(e.qty).toBe(1200);
    expect(e.cost).toBe(7800);
  });
  it('1+1: 한 개 값으로 두 개', () => {
    const e = ok(item('i1', '21,900', '24', '롤', { promo: '1+1' }));
    expect(e.cost).toBe(21900);
    expect(e.qty).toBe(48);
  });
  it('2+1: 두 개 값으로 세 개(묶음과 함께)', () => {
    const e = ok(item('i1', '1,000', '100', 'g', { promo: '2+1', packs: 2 }));
    expect(e.cost).toBe(2000);
    expect(e.qty).toBe(600);
    expect(e.count).toBe(6);
  });
  it('직접 n+m', () => {
    const e = ok(item('i1', '1,000', '1', '개', { promo: 'nm', n: '3', m: '2' }));
    expect(e.cost).toBe(3000);
    expect(e.qty).toBe(5);
  });
  it('n+m 잘못된 값', () => {
    const e = evaluate(item('i1', '1000', '1', '개', { promo: 'nm', n: '0', m: '' }));
    expect(e.ok).toBe(false);
    expect(e.errors.n).toMatch(/1~99/);
    expect(e.errors.m).toMatch(/몇 개 더/);
    expect(evaluate(item('i1', '1000', '1', '개', { promo: 'nm', n: '1.5', m: '1' })).ok).toBe(false);
  });
  it('% 할인', () => {
    expect(ok(item('i1', '19,800', '3', 'kg', { promo: 'pct', off: '20' })).cost).toBeCloseTo(15840, 6);
    expect(evaluate(item('i1', '1000', '1', 'kg', { promo: 'pct', off: '100' })).errors.off).toBeTruthy();
    expect(evaluate(item('i1', '1000', '1', 'kg', { promo: 'pct', off: '' })).errors.off).toMatch(/몇 %/);
  });
  it('원 할인(가격보다 크거나 같으면 안 됨)', () => {
    expect(ok(item('i1', '5,000', '1', 'kg', { promo: 'won', off: '1,000' })).cost).toBe(4000);
    expect(evaluate(item('i1', '5,000', '1', 'kg', { promo: 'won', off: '5000' })).errors.off).toMatch(/가격보다/);
    // 가격이 비어 있으면 '가격보다 크다'고 하지 않는다
    expect(evaluate(item('i1', '', '1', 'kg', { promo: 'won', off: '5000' })).errors.off).toBeUndefined();
  });
  it('빈 칸·0·음수·글자·너무 큰 값', () => {
    const empty = evaluate(blankItem('i1'));
    expect(empty.ok).toBe(false);
    expect(!empty.ok && empty.empty).toBe(true);
    expect(evaluate(item('i1', '0', '100', 'g')).errors.price).toMatch(/0보다/);
    expect(evaluate(item('i1', '1000', '0', 'g')).errors.amount).toMatch(/0보다/);
    expect(evaluate(item('i1', '천원', '100', 'g')).errors.price).toMatch(/숫자/);
    expect(evaluate(item('i1', '200000000', '100', 'g')).errors.price).toMatch(/1억/);
    expect(evaluate(item('i1', '1000', '9999999', 'g')).errors.amount).toMatch(/100만/);
  });
  it('한쪽만 넣으면 빠진 칸을 알려 줌', () => {
    const e = evaluate(item('i1', '1000', '', 'g'));
    expect(!e.ok && e.missing).toEqual(['amount']);
    expect(!e.ok && e.empty).toBe(false);
  });
  it('이름이 없으면 가·나·다', () => {
    expect(labelOf({ name: '' }, 0)).toBe('가');
    expect(labelOf({ name: '  ' }, 5)).toBe('바');
    expect(labelOf({ name: '큰 우유' }, 1)).toBe('큰 우유');
    expect(LABELS).toHaveLength(MAX_ITEMS);
  });
});

describe('비교', () => {
  it('우유 예시: 큰 것이 100ml당 56원(19%) 싸요', () => {
    const r = compare(EXAMPLES.milk.items);
    expect(r.kind).toBe('ok');
    if (r.kind !== 'ok') return;
    expect(r.base.label).toBe('100ml');
    expect(r.rows[0].label).toBe('우유 큰 것');
    expect(won(r.rows[0].per)).toBe('238원');
    expect(won(r.rows[1].per)).toBe('294원');
    expect(r.sentence.text).toBe('우유 큰 것이 우유 작은 것보다 100ml당 56원(19%) 싸요');
  });
  it('휴지 예시: 1+1이 1롤당 174원(28%) 싸요', () => {
    const r = compare(EXAMPLES.tissue.items);
    if (r.kind !== 'ok') throw new Error();
    expect(r.rows[0].label).toBe('휴지 24롤');
    expect(r.sentence.text).toBe('휴지 24롤이 휴지 30롤보다 1롤당 174원(28%) 싸요');
  });
  it('세제 4가지: 할인·묶음·g/kg 섞어도 줄 세움', () => {
    const r = compare(EXAMPLES.detergent.items);
    if (r.kind !== 'ok') throw new Error();
    expect(r.rows.map((x) => x.label)).toEqual(['세제 3kg', '세제 2.5kg', '세제 리필', '세제 1kg']);
    expect(r.rows.map((x) => x.place)).toEqual([1, 2, 3, 4]);
    expect(r.rows[3].morePct).toBeGreaterThan(30);
  });
  it('기준 바꾸기(1L당)', () => {
    const r = compare(EXAMPLES.milk.items, { volume: '1L' });
    if (r.kind !== 'ok') throw new Error();
    expect(won(r.rows[0].per)).toBe('2,383원');
    expect(r.sentence.text).toContain('1L당');
  });
  it('기본 이름으로 B가 A보다', () => {
    const r = compare([item('i1', '1000', '100', 'g'), item('i2', '1500', '200', 'g')]);
    if (r.kind !== 'ok') throw new Error();
    expect(r.sentence.text).toBe('나가 가보다 100g당 250원(25%) 싸요');
  });
  it('같은 값이면 같다고(순서·자리 같음)', () => {
    const r = compare([item('i1', '1,000', '100', 'g'), item('i2', '2,000', '0.2', 'kg')]);
    if (r.kind !== 'ok') throw new Error();
    expect(r.allSame).toBe(true);
    expect(r.rows.every((x) => x.cheapest && x.place === 1)).toBe(true);
    expect(r.sentence.text).toBe('모두 100g당 1,000원으로 같아요');
  });
  it('부동소수 오차는 같다고 봄(0.1+0.2)', () => {
    expect(same(0.1 + 0.2, 0.3)).toBe(true);
    const r = compare([item('i1', '0.3', '1', '개'), item('i2', '0.1', '1', '개', { promo: 'pct', off: '0.0000000000001' })]);
    expect(r.kind).toBe('ok');
  });
  it('가장 싼 것 둘이 같으면 함께, 다음 것과 견줌', () => {
    const r = compare([item('i1', '1000', '100', 'g'), item('i2', '3000', '200', 'g'), item('i3', '500', '50', 'g')]);
    if (r.kind !== 'ok') throw new Error();
    expect(r.rows.map((x) => x.place)).toEqual([1, 1, 3]);
    expect(r.sentence.text).toBe('가·다가 나보다 100g당 500원(33%) 싸요');
  });
  it('반올림하면 같아 보여도 정확한 값으로 정함', () => {
    // 100g당 300.4원 vs 300.2원 → 둘 다 '300원'이지만 나가 싸다
    const r = compare([item('i1', '3004', '1000', 'g'), item('i2', '3002', '1000', 'g')]);
    if (r.kind !== 'ok') throw new Error();
    expect(r.rows[0].label).toBe('나');
    expect(r.allSame).toBe(false);
    expect(r.sentence.diff).toBe('0.2원');
  });
  it('아주 작은 차이는 거의 같아요', () => {
    const s = makeSentence(['가'], ['나'], 100, 100.001, baseOf('weight'));
    expect(s.tiny).toBe(true);
    expect(s.text).toContain('거의 같아요');
  });
  it('단위 종류가 다르면 비교하지 않음', () => {
    const r = compare([item('i1', '1000', '100', 'g'), item('i2', '1000', '100', 'ml')]);
    expect(r.kind).toBe('mixed');
    if (r.kind !== 'mixed') return;
    expect(r.groups.map((g) => g.family)).toEqual(['weight', 'volume']);
    expect(mixedText(r.groups, (f) => FAMILY_NAME[f])).toBe('가는 무게(g·kg), 나는 부피(ml·L) 단위예요. 단위 종류가 달라 비교할 수 없어요. 같은 종류끼리 넣어 주세요(g↔kg, ml↔L는 바꿔서 비교해요).');
    expect(needText(r)).toMatch(/비교할 수 없어요/);
  });
  it('하나만 채우면 기다림, 빈 칸은 빼고 비교', () => {
    expect(compare([item('i1', '1000', '100', 'g'), blankItem('i2')])).toEqual({ kind: 'need', valid: 1 });
    expect(needText({ kind: 'need', valid: 0 })).toMatch(/가격과 양/);
    const r = compare([item('i1', '1000', '100', 'g'), blankItem('i2'), item('i3', '900', '100', 'g')]);
    if (r.kind !== 'ok') throw new Error();
    expect(r.rows.map((x) => x.label)).toEqual(['다', '가']);
  });
  it('아주 큰 값·아주 작은 값도 계산(무한대·NaN 없음)', () => {
    const r = compare([item('i1', '100,000,000', '0.001', 'g'), item('i2', '0.01', '1000000', 'kg')]);
    if (r.kind !== 'ok') throw new Error();
    for (const row of r.rows) expect(Number.isFinite(row.per)).toBe(true);
    expect(won(r.rows[0].per)).toBe('0.01원 미만');
  });
  it('6개 모두 비교', () => {
    const six = Array.from({ length: 6 }, (_, i) => item(`i${i + 1}`, String(1000 + i * 100), '100', 'g'));
    const r = compare(six);
    if (r.kind !== 'ok') throw new Error();
    expect(r.rows).toHaveLength(6);
    expect(r.rows[0].label).toBe('가');
    expect(r.rows[5].label).toBe('바');
  });
  it('설명 글에 묶음·행사가 보임', () => {
    const r = compare([item('i1', '7,800', '200', 'ml', { packs: 6, promo: '1+1' }), item('i2', '1000', '1', 'L')]);
    if (r.kind !== 'ok') throw new Error();
    expect(r.rows.find((x) => x.label === '가')?.detail).toBe('6개 묶음 · 1+1 · 2.4L에 7,800원');
  });
});

describe('저장·복원', () => {
  it('빈 값이면 빈 칸 2개', () => {
    const r = restore(null);
    expect(r.data.items).toHaveLength(2);
    expect(r.keep).toBeNull();
    expect(STORE_KEY).toBe('danga-bigyo.v1');
    expect(BACKUP_KEY).toBe('danga-bigyo.backup');
  });
  it('저장했다 다시 읽으면 같음', () => {
    const d: Data = { ...emptyData(), items: EXAMPLES.detergent.items, bases: { weight: '1kg' } };
    const back = restore(serialize(d));
    expect(back.data).toEqual(d);
    expect(back.keep).toBeNull();
  });
  it('깨진 값·모르는 버전은 백업할 원본을 돌려줌', () => {
    expect(restore('{broken').keep).toBe('{broken');
    expect(restore('[1,2]').keep).toBe('[1,2]');
    const future = JSON.stringify({ v: 9, items: [] });
    const r = restore(future);
    expect(r.keep).toBe(future);
    expect(r.data.items).toHaveLength(2);
  });
  it('v0(버전 없는 items만) → v1로 옮김', () => {
    const v0 = JSON.stringify({ items: [{ id: 'a1', price: '1000', amount: '100', unit: 'g' }] });
    const r = restore(v0);
    expect(r.migrated).toBe(true);
    expect(r.keep).toBe(v0);
    expect(r.data.items).toHaveLength(2);
    expect(r.data.items[0]).toMatchObject({ id: 'a1', price: '1000', packs: 1, promo: 'none' });
  });
  it('이상한 칸은 고쳐서 읽음', () => {
    const raw = JSON.stringify({
      v: 1,
      items: [
        { id: 'i1', name: '아주아주긴상품이름입니다', price: 123, unit: 'lb', packs: 0, promo: '3+3' },
        { id: 'i1', price: '500', amount: '1', unit: 'kg', packs: 3 },
        null,
        ...Array.from({ length: 10 }, (_, k) => ({ id: `x${k}` })),
      ],
      bases: { weight: '1kg', bogus: '1', volume: 5 },
      history: [{ id: 'r1', at: -1, items: [] }, 'x'],
    });
    const d = restore(raw).data;
    expect(d.items).toHaveLength(MAX_ITEMS);
    expect(d.items[0]).toMatchObject({ name: '아주아주긴상품이', price: '', unit: 'g', packs: 1, promo: 'none' });
    expect(d.items[1].id).not.toBe('i1');
    expect(d.items[1].packs).toBe(3);
    expect(d.bases).toEqual({ weight: '1kg' });
    expect(d.history).toEqual([]);
  });
  it('id 만들기', () => {
    expect(newId('i', ['i1', 'i2'])).toBe('i3');
    expect(newId('r', ['r2'])).toBe('r1');
  });
});

describe('최근 기록', () => {
  const milk = (): Data => ({ ...emptyData(), items: EXAMPLES.milk.items.map((x) => ({ ...x })) });
  it('비교가 될 때만 남김', () => {
    expect(addHistory(emptyData(), 1, 'r1').added).toBe(false);
    const r = addHistory(milk(), 1000, 'r1');
    expect(r.added).toBe(true);
    expect(r.data.history[0]).toMatchObject({ id: 'r1', at: 1000 });
  });
  it('같은 비교를 또 남기면 시간만 바꿈', () => {
    const a = addHistory(milk(), 1000, 'r1').data;
    const b = addHistory(a, 2000, 'r2');
    expect(b.added).toBe(false);
    expect(b.data.history).toHaveLength(1);
    expect(b.data.history[0].at).toBe(2000);
  });
  it('20개까지만', () => {
    let d = milk();
    for (let k = 0; k < 25; k++) d = addHistory({ ...d, items: [d.items[0], { ...d.items[1], price: String(5000 + k) }] }, k + 1, `r${k + 1}`).data;
    expect(d.history).toHaveLength(MAX_HISTORY);
    expect(d.history[0].id).toBe('r25');
  });
  it('빈 칸은 빼고 남기고, 다시 열면 2칸 이상', () => {
    const d = { ...milk(), items: [...milk().items, blankItem('i3')] };
    const rec = addHistory(d, 1, 'r1').data.history[0];
    expect(rec.items).toHaveLength(2);
    const back = fromRecord(rec);
    expect(back.items.map((x) => x.id)).toEqual(['i1', 'i2']);
  });
  it('기록도 저장·복원', () => {
    const d = addHistory(milk(), 1700000000000, 'r1').data;
    expect(restore(serialize(d)).data.history).toEqual(d.history);
  });
  it('같은 비교 열쇠(쉼표·공백 무시)', () => {
    const a = [item('i1', '1,000', '100', 'g')];
    const b = [item('i9', '1000', ' 100', 'g')];
    expect(signature(a)).toBe(signature(b));
  });
});

describe('기록 시간(KST)', () => {
  const at = Date.parse('2026-12-08T15:05:00+09:00');
  it('오후 3:05', () => {
    expect(clock(at)).toBe('오후 3:05');
    expect(clock(Date.parse('2026-12-08T00:30:00+09:00'))).toBe('오전 12:30');
    expect(clock(Date.parse('2026-12-08T12:00:00+09:00'))).toBe('오후 12:00');
  });
  it('오늘·어제·올해·지난해', () => {
    expect(whenText(at, at + 60_000)).toBe('오늘 오후 3:05');
    expect(whenText(at, Date.parse('2026-12-09T00:01:00+09:00'))).toBe('어제 오후 3:05');
    expect(whenText(at, Date.parse('2026-12-20T10:00:00+09:00'))).toBe('12월 8일 오후 3:05');
    expect(whenText(at, Date.parse('2027-01-02T10:00:00+09:00'))).toBe('2026년 12월 8일');
  });
  it('한국 자정 경계(UTC 15:00)', () => {
    expect(kstDayNo(Date.UTC(2026, 11, 7, 14, 59)) + 1).toBe(kstDayNo(Date.UTC(2026, 11, 7, 15, 0)));
  });
});

describe('공유 글', () => {
  it('결과·문장·안내·앱 이름', () => {
    const t = shareText(EXAMPLES.milk.items, {}, 'intoss://danga-bigyo');
    expect(t.split('\n')[0]).toBe('단가 비교 결과 (100ml당)');
    expect(t).toContain('1. 우유 큰 것: 100ml당 238원 (가장 싸요)');
    expect(t).toContain('2. 우유 작은 것: 100ml당 294원 (가장 싼 것보다 56원 더)');
    expect(t).toContain('→ 우유 큰 것이 우유 작은 것보다 100ml당 56원(19%) 싸요');
    expect(t).toContain('입력한 값으로 계산한 결과예요.');
    expect(t.trim().endsWith('intoss://danga-bigyo')).toBe(true);
  });
  it('비교가 안 되면 빈 글, 빠진 상품은 알려 줌', () => {
    expect(shareText([blankItem('i1'), blankItem('i2')], {})).toBe('');
    const t = shareText([...EXAMPLES.milk.items, item('i3', '1000', '', 'ml')], {});
    expect(t).toContain('(다: 값이 비어 있거나 잘못돼 빼고 비교했어요)');
  });
});

describe('정책·호환 점검(소스 검사)', () => {
  const files = (dir: string): [string, string][] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '_preview' ? [] : files(join(dir, e.name))) : /\.(tsx?|css)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [[e.name, readFileSync(join(dir, e.name), 'utf8')] as [string, string]] : []));
  const src = files(join(__dirname, '..'));
  const all = src.map(([, s]) => s).join('\n');
  it('서버 전송·광고·결제·로그인·알림 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(\s*['"`]http|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|showAdMob|TossAds|IAP\.|createOneTimePurchaseOrder|appLogin|getUserKeyForGame|requestNotification|Notification\./);
  });
  it('외부 링크 없음', () => {
    expect(all).not.toMatch(/href=["']https?:|window\.open\(|openURL/);
  });
  it('검수 금지어 없음(투자·수익·최저가·보장·할인율 보장·추천 상품)', () => {
    expect(all).not.toMatch(/투자|수익|최저가|보장|할인율|재테크|추천 ?상품|무조건|최고의|1등|돈 ?버는|절약 ?효과/);
  });
  it('예시에 상표·가게 이름 없음(일반 이름만)', () => {
    const names = Object.values(EXAMPLES).flatMap((e) => e.items.map((x) => x.name));
    for (const n of names) expect(n).toMatch(/^(우유|휴지|세제) /);
    expect(all).not.toMatch(/이마트|홈플러스|롯데마트|코스트코|쿠팡|마켓컬리|다이소|서울우유|매일우유|남양|크리넥스|깨끗한나라|모나리자|피죤|퍼실|테크/);
  });
  it('iOS 16.3 이하에서 하얀 화면을 만드는 정규식 뒤보기 없음', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('appName이 config·package·toss.ts에서 같고 권한 없음', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'danga-bigyo'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('danga-bigyo');
    expect(pkg.version).toBe('0.1.0');
    expect(all).toContain("APP_NAME = 'danga-bigyo'");
  });
  it('빌드 대상이 iOS 15(safari15)', () => {
    expect(readFileSync(join(__dirname, '../../vite.config.ts'), 'utf8')).toContain("'safari15'");
  });
  it('안내 문구: 입력한 값으로 계산한 결과', () => {
    expect(all).toContain('입력한 값으로 계산한 결과예요');
  });
});
