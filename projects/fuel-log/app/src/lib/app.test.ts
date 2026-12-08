import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addDays, dateText, daysBetween, isDate, monthName, shiftMonth, todayKst } from './dates';
import { exampleEntries, exampleMaint } from './examples';
import { analyze, blankForm, byTime, check, cleanMemo, forecast, monthly, priceTrend, solveTrio, stats, toForm, type Entry, type Form } from './fuel';
import { dueText, dues, type Maint } from './maint';
import { commas, eff1, josa, parseNum, perKmWon, tidy, unitWon, won } from './num';
import { CSV_HEAD, csvCell, exportCsv, monthSummary } from './share';
import { BACKUP_KEY, MAX_CARS, STORE_KEY, addCar, cleanCarName, emptyData, removeCar, restore, serialize, upsertEntry, type Car, type Data } from './store';

let N = 0;
/** 기록 만들기: e(날짜, 누적km, 주유량, 단가, 가득?) */
const e = (date: string, odo: number | null, qty: number, unit = 1700, full = true, more: Partial<Entry> = {}): Entry => {
  N++;
  return { id: `e${N}`, car: 'c1', date, odo, trip: null, qty, cost: Math.round(qty * unit), unit, full, missed: false, fuel: 'gas', memo: '', n: N, ...more };
};
const car: Car = { id: 'c1', name: '우리 차', fuel: 'gas' };

describe('숫자 읽기·보여 주기', () => {
  it('쉼표·단위·한글 숫자', () => {
    expect(parseNum('12,345')).toBe(12345);
    expect(parseNum('12,345km')).toBe(12345);
    expect(parseNum('45.2L')).toBe(45.2);
    expect(parseNum('6만5천')).toBe(65000);
    expect(parseNum('7만원')).toBe(70000);
    expect(parseNum('３０')).toBe(30);
    expect(parseNum('')).toBeNull();
    expect(parseNum('abc')).toBeNull();
    expect(parseNum('1.2.3')).toBeNull();
  });
  it('표시', () => {
    expect(commas(1234567)).toBe('1,234,567');
    expect(won(213400.4)).toBe('213,400원');
    expect(unitWon(347.25)).toBe('347.3원');
    expect(perKmWon(128.4)).toBe('128원');
    expect(perKmWon(7.34)).toBe('7.3원');
    expect(eff1(13.249)).toBe('13.2');
    expect(eff1(13)).toBe('13.0');
    expect(tidy('46350')).toBe('46,350');
    expect(tidy('글자')).toBe('글자');
    expect(josa('우리 차', '이', '가')).toBe('가');
    expect(josa('출퇴근 차', '을', '를')).toBe('를');
  });
});

describe('날짜(KST)', () => {
  it('한국 날짜는 기기 시간대와 상관없음', () => {
    expect(todayKst(Date.UTC(2026, 11, 7, 14, 59))).toBe('2026-12-07');
    expect(todayKst(Date.UTC(2026, 11, 7, 15, 0))).toBe('2026-12-08');
  });
  it('날짜 검사·더하기·달', () => {
    expect(isDate('2026-02-29')).toBe(false);
    expect(isDate('2028-02-29')).toBe(true);
    expect(isDate('2026-13-01')).toBe(false);
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(monthName('2026-12', 2026)).toBe('12월');
    expect(monthName('2025-12', 2026)).toBe('2025년 12월');
    expect(dateText('2026-12-08', 2026)).toBe('12월 8일 (화)');
    expect(daysBetween('2026-11-30', '2026-12-08')).toBe(8);
  });
});

describe('연비: 가득 → 가득', () => {
  it('첫 기록은 출발점, 둘째 가득부터 연비', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-10', 10500, 40)];
    const a = analyze(list);
    expect(a.rows[0].status).toBe('start');
    expect(a.rows[1].status).toBe('seg');
    expect(a.segs).toHaveLength(1);
    expect(a.segs[0].eff).toBeCloseTo(12.5);
    expect(a.segs[0].cost).toBe(68000);
  });
  it('기록 하나뿐이면 연비 없음', () => {
    const a = analyze([e('2026-11-01', 10000, 40)]);
    expect(a.segs).toHaveLength(0);
    expect(stats(a.segs, 'L').avg).toBeNull();
  });
  it('부분 주유는 다음 가득 때 함께(거리·연료 합)', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-05', 10200, 15, 1700, false), e('2026-11-12', 10600, 35)];
    const a = analyze(list);
    expect(a.rows[1].status).toBe('wait');
    expect(a.segs).toHaveLength(1);
    expect(a.segs[0].dist).toBe(600);
    expect(a.segs[0].qty).toBe(50);
    expect(a.segs[0].eff).toBeCloseTo(12);
    expect(a.segs[0].fills).toBe(2);
  });
  it('부분 주유가 여러 번 이어져도', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-03', 10100, 10, 1700, false), e('2026-11-05', 10250, 10, 1700, false), e('2026-11-09', 10500, 20)];
    expect(analyze(list).segs[0].eff).toBeCloseTo(500 / 40);
  });
  it('첫 가득 전 부분 주유는 연비에서 빠짐', () => {
    const list = [e('2026-11-01', 9800, 20, 1700, false), e('2026-11-03', 10000, 30), e('2026-11-10', 10450, 30)];
    const a = analyze(list);
    expect(a.rows[0].status).toBe('before');
    expect(a.rows[1].status).toBe('start');
    expect(a.segs[0].eff).toBeCloseTo(15);
  });
  it('마지막이 부분 주유면 아직 계산 안 함', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-10', 10500, 40), e('2026-11-15', 10700, 10, 1700, false)];
    const a = analyze(list);
    expect(a.segs).toHaveLength(1);
    expect(a.rows[2].status).toBe('wait');
  });
  it('평균은 가중 평균(전체 거리 ÷ 전체 연료)', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-10', 10100, 10), e('2026-11-20', 11000, 60)];
    const s = stats(analyze(list).segs, 'L');
    // 구간 10 · 15 → 단순 평균 12.5가 아니라 1000 / 70
    expect(s.avg).toBeCloseTo(1000 / 70);
    expect(s.recent!.eff).toBeCloseTo(15);
    expect(s.perKm).toBeCloseTo((17000 + 102000) / 1000);
    expect(s.count).toBe(2);
  });
  it('입력 순서가 뒤섞여도 날짜 순서로 계산', () => {
    const a = e('2026-11-01', 10000, 40);
    const b = e('2026-11-10', 10500, 40);
    const c = e('2026-11-20', 11100, 50);
    expect(analyze([c, a, b]).segs.map((s) => s.dist)).toEqual([500, 600]);
  });
  it('같은 날 두 번이면 넣은 순서(주행거리 오타가 숨지 않게)', () => {
    const a = e('2026-11-10', 10500, 10, 1700, false);
    const b = e('2026-11-10', 10450, 30);
    expect([b, a].sort(byTime).map((x) => x.odo)).toEqual([10500, 10450]);
    expect(analyze([a, b]).rows[1].issue).toBe('down');
  });
  it('지난 주유 후 거리로 넣어도 같은 결과', () => {
    const list = [e('2026-11-01', null, 40, 1700, true, { trip: 400 }), e('2026-11-05', null, 15, 1700, false, { trip: 200 }), e('2026-11-12', null, 35, 1700, true, { trip: 400 })];
    const a = analyze(list);
    expect(a.rows[0].status).toBe('start');
    expect(a.segs[0].eff).toBeCloseTo(12);
    expect(a.lastOdo).toBeNull();
  });
  it('누적과 지난 주유 후 거리를 섞어도', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-10', null, 40, 1700, true, { trip: 520 }), e('2026-11-20', 11100, 50)];
    const a = analyze(list);
    expect(a.rows[1].odo).toBe(10520);
    expect(a.segs.map((s) => s.dist)).toEqual([520, 580]);
    expect(a.lastOdo).toBe(11100);
  });
  it('주행거리가 줄면(오타) 그 구간은 빼고 둘 다 확인 표시', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-10', 1050, 40), e('2026-11-20', 11100, 50), e('2026-11-30', 11700, 50)];
    const a = analyze(list);
    expect(a.rows[1].issue).toBe('down');
    expect(a.rows[1].status).toBe('broken');
    expect(a.rows[2].issue).toBe('jump');
    expect(a.rows[2].status).toBe('broken');
    expect(a.segs.map((s) => s.dist)).toEqual([600]);
  });
  it('주행거리가 같으면 확인 표시', () => {
    const a = analyze([e('2026-11-01', 10000, 40), e('2026-11-10', 10000, 40)]);
    expect(a.rows[1].issue).toBe('same');
    expect(a.segs).toHaveLength(0);
  });
  it('지난 주유를 기록하지 못했으면 그 구간은 빼고 다음부터 다시', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-20', 11000, 40, 1700, true, { missed: true }), e('2026-11-30', 11500, 40)];
    const a = analyze(list);
    expect(a.rows[1].status).toBe('broken');
    expect(a.rows[1].why).toBe('missed');
    expect(a.segs.map((s) => s.eff)).toEqual([12.5]);
  });
  it('기록 못 한 채 많이 달려도 jump로 보지 않음', () => {
    const a = analyze([e('2026-11-01', 10000, 40), e('2026-12-01', 17000, 40, 1700, true, { missed: true })]);
    expect(a.rows[1].issue).toBeNull();
    expect(a.segs).toHaveLength(0);
  });
  it('연료 단위가 바뀌면(L ↔ kWh) 그 구간은 빼고 단위별로', () => {
    const list = [e('2026-11-01', 10000, 40), e('2026-11-10', 10300, 50, 350, true, { fuel: 'ev' }), e('2026-11-20', 10600, 50, 350, true, { fuel: 'ev' })];
    const a = analyze(list);
    expect(a.rows[1].why).toBe('unit');
    expect(a.segs).toHaveLength(1);
    expect(a.segs[0].unit).toBe('kWh');
    expect(stats(a.segs, 'kWh').avg).toBeCloseTo(6);
    expect(stats(a.segs, 'L').avg).toBeNull();
  });
  it('무료 충전(0원)도 계산', () => {
    const list = [e('2026-11-01', 10000, 40, 0, true, { fuel: 'ev' }), e('2026-11-10', 10240, 40, 0, true, { fuel: 'ev' })];
    const s = stats(analyze(list).segs, 'kWh');
    expect(s.avg).toBeCloseTo(6);
    expect(s.perKm).toBe(0);
  });
});

describe('달별·단가·예상', () => {
  const list = [e('2026-10-05', 10000, 40, 1600), e('2026-11-03', 10500, 40, 1700), e('2026-11-20', 11000, 40, 1650), e('2026-12-02', 11600, 50, 1680)];
  it('달별 주유비(오래된 달부터)', () => {
    const m = monthly(list, '2026-12', 3);
    expect(m.map((x) => x.key)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(m.map((x) => x.cost)).toEqual([64000, 68000 + 66000, 84000]);
    expect(m[1].fills).toBe(2);
  });
  it('해가 바뀌는 달', () => {
    expect(monthly([], '2027-01', 3).map((x) => x.key)).toEqual(['2026-11', '2026-12', '2027-01']);
  });
  it('단가 흐름', () => {
    expect(priceTrend(list, 'L', 3).map((p) => p.unit)).toEqual([1700, 1650, 1680]);
    expect(priceTrend(list, 'kWh')).toEqual([]);
  });
  it('다음 주유까지 예상 비용', () => {
    const f = forecast(500, 12.5, 1700)!;
    expect(f.qty).toBeCloseTo(40);
    expect(f.cost).toBeCloseTo(68000);
    expect(forecast(0, 12.5, 1700)).toBeNull();
    expect(forecast(500, 0, 1700)).toBeNull();
  });
});

describe('주유량·금액·단가 중 둘 → 나머지', () => {
  it('주유량 + 단가 → 금액', () => {
    const t = solveTrio('40', '', '1,689', 'L');
    expect(t.cost).toBe(67560);
    expect(t.auto).toBe('cost');
  });
  it('금액 + 단가 → 주유량(소수 둘째 자리)', () => {
    const t = solveTrio('', '5만', '1689', 'L');
    expect(t.qty).toBe(29.6);
    expect(t.auto).toBe('qty');
  });
  it('주유량 + 금액 → 단가', () => {
    const t = solveTrio('29.6', '50,000', '', 'L');
    expect(t.unit).toBe(1689.2);
    expect(t.auto).toBe('unit');
  });
  it('셋 다 맞으면 그대로, 크게 다르면 알려 줌', () => {
    expect(solveTrio('40', '67,560', '1689', 'L').errors.trio).toBeUndefined();
    expect(solveTrio('40', '67,600', '1689', 'L').errors.trio).toBeUndefined();
    expect(solveTrio('40', '80,000', '1689', 'L').errors.trio).toMatch(/금액과 달라요/);
  });
  it('하나만 넣으면 계산 안 함', () => {
    const t = solveTrio('40', '', '', 'L');
    expect(t.auto).toBeNull();
    expect(t.cost).toBeNull();
  });
  it('잘못된 값', () => {
    expect(solveTrio('0', '1000', '', 'L').errors.qty).toMatch(/0보다/);
    expect(solveTrio('500', '1000', '', 'L').errors.qty).toMatch(/300L까지/);
    expect(solveTrio('글자', '1000', '', 'L').errors.qty).toMatch(/숫자/);
    expect(solveTrio('', '1000', '0', 'kWh').errors.trio).toMatch(/0원이면/);
    expect(solveTrio('', '900000', '1', 'L').errors.trio).toMatch(/300L/);
  });
  it('무료 충전: 주유량 + 0원', () => {
    const t = solveTrio('30', '0', '', 'kWh');
    expect(t.unit).toBe(0);
  });
});

describe('입력 확인(check)', () => {
  const today = '2026-12-08';
  const ctx = { id: 'new', car: 'c1', n: 999, today };
  const others = [e('2026-11-01', 10000, 40), e('2026-11-20', 10500, 40)];
  const f = (p: Partial<Form>): Form => ({ ...blankForm('gas', today), ...p });
  it('정상 저장', () => {
    const r = check(f({ odo: '11,000', qty: '40', unit: '1689' }), others, ctx);
    expect(r.entry).not.toBeNull();
    expect(r.entry!.cost).toBe(67560);
    expect(r.entry!.odo).toBe(11000);
    expect(r.prevOdo).toBe(10500);
  });
  it('주행거리가 앞 기록보다 작으면 막음', () => {
    const r = check(f({ odo: '10400', qty: '40', unit: '1689' }), others, ctx);
    expect(r.entry).toBeNull();
    expect(r.errors.dist).toMatch(/앞 기록\(10,500km\)보다 커야/);
  });
  it('주행거리가 같으면 막음', () => {
    expect(check(f({ odo: '10500', qty: '40', unit: '1689' }), others, ctx).errors.dist).toMatch(/같아요/);
  });
  it('지난 날짜로 넣을 때 뒤 기록보다 크면 막음', () => {
    const r = check(f({ date: '2026-11-10', odo: '10600', qty: '20', unit: '1689' }), others, ctx);
    expect(r.errors.dist).toMatch(/뒤 기록\(11\/20 10,500km\)보다 작아야/);
    expect(check(f({ date: '2026-11-10', odo: '10300', qty: '20', unit: '1689' }), others, ctx).entry).not.toBeNull();
  });
  it('같은 날 앞 기록보다 작은 주행거리도 막음', () => {
    const same = [e('2026-12-08', 12000, 40)];
    expect(check(f({ odo: '11500', qty: '40', unit: '1700' }), same, ctx).errors.dist).toMatch(/앞 기록\(12,000km\)/);
  });
  it('크게 늘면 안내(저장은 됨), 5,000km 넘으면 막음', () => {
    const r = check(f({ odo: '13000', qty: '40', unit: '1689' }), others, ctx);
    expect(r.entry).not.toBeNull();
    expect(r.warns.join()).toMatch(/2,500km 늘었어요/);
    expect(check(f({ odo: '16000', qty: '40', unit: '1689' }), others, ctx).errors.dist).toMatch(/기록하지 못했어요/);
    expect(check(f({ odo: '16000', qty: '40', unit: '1689', missed: true }), others, ctx).entry).not.toBeNull();
  });
  it('첫 기록', () => {
    const r = check(f({ odo: '500', qty: '40', cost: '6만8천' }), [], ctx);
    expect(r.entry!.unit).toBe(1700);
    expect(r.prevOdo).toBeNull();
  });
  it('지난 주유 후 거리', () => {
    const r = check(f({ mode: 'trip', trip: '480', qty: '40', unit: '1700' }), others, ctx);
    expect(r.entry!.trip).toBe(480);
    expect(r.entry!.odo).toBeNull();
    expect(check(f({ mode: 'trip', trip: '6000', qty: '40', unit: '1700' }), others, ctx).errors.dist).toMatch(/5,000km까지/);
    expect(check(f({ mode: 'trip', trip: '480', qty: '40', unit: '1700' }), [], ctx).warns.join()).toMatch(/출발점/);
  });
  it('빈 값·날짜 오류', () => {
    const r = check(f({}), others, ctx);
    expect(r.errors.dist).toBeTruthy();
    expect(r.errors.need).toMatch(/두 가지/);
    expect(check(f({ date: '2026-12-09', odo: '11000', qty: '40', unit: '1700' }), others, ctx).errors.date).toMatch(/앞으로/);
    expect(check(f({ date: '2026-02-30', odo: '11000', qty: '40', unit: '1700' }), others, ctx).errors.date).toBeTruthy();
    expect(check(f({ odo: '-5', qty: '40', unit: '1700' }), others, ctx).errors.dist).toBeTruthy();
  });
  it('고치기: 자기 자신은 빼고 비교, 폼으로 되돌리기', () => {
    const me = others[1];
    const rest = others.filter((x) => x !== me);
    const form = toForm(me);
    expect(form.odo).toBe('10500');
    expect(form.unit).toBe('');
    const r = check(form, rest, { ...ctx, id: me.id, n: me.n });
    expect(r.entry!.cost).toBe(me.cost);
    expect(r.entry!.unit).toBe(1700);
  });
  it('메모는 줄바꿈 없이 40자', () => {
    expect(cleanMemo('가\n나')).toBe('가 나');
    expect(Array.from(cleanMemo('가'.repeat(60)))).toHaveLength(40);
  });
});

describe('정비 메모', () => {
  const m = (id: string, kind: string, km: number, every: number | null, date = '2026-06-01'): Maint => ({ id, car: 'c1', kind, km, date, every, memo: '' });
  it('항목별 최근 기록으로 다음 교체', () => {
    const d = dues([m('m1', '엔진오일', 30000, 10000), m('m2', '엔진오일', 40000, 10000), m('m3', '와이퍼', 41000, null)], 49500);
    expect(d).toHaveLength(1);
    expect(d[0].due).toBe(50000);
    expect(d[0].left).toBe(500);
    expect(d[0].state).toBe('soon');
    expect(dueText(d[0])).toBe('엔진오일: 교체까지 500km 남았어요');
  });
  it('지남·모름·급한 순서', () => {
    const d = dues([m('m1', '엔진오일', 30000, 10000), m('m2', '타이어', 20000, 40000)], 41000);
    expect(d.map((x) => x.state)).toEqual(['over', 'ok']);
    expect(dueText(d[0])).toBe('엔진오일: 교체 예정 40,000km을 1,000km 지났어요');
    expect(dues([m('m1', '엔진오일', 30000, 10000)], null)[0].state).toBe('unknown');
  });
});

describe('저장·복원', () => {
  const base = (): Data => {
    let d = addCar(emptyData(), '우리 차', 'gas');
    d = upsertEntry(d, { ...e('2026-11-01', 10000, 40), id: 'e2', car: d.cur!, n: 2 });
    return d;
  };
  it('저장 키', () => {
    expect(STORE_KEY).toBe('juyu-yeonbi.v1');
    expect(BACKUP_KEY).toBe('juyu-yeonbi.backup');
  });
  it('저장 → 복원 그대로', () => {
    const d = base();
    const r = restore(serialize(d));
    expect(r.data).toEqual(d);
    expect(r.keep).toBeNull();
  });
  it('빈 값·깨진 값·모르는 버전 → 빈 데이터 + 원본 보관', () => {
    expect(restore(null).data).toEqual(emptyData());
    expect(restore('{broken').keep).toBe('{broken');
    expect(restore('[1,2]').keep).toBe('[1,2]');
    const v9 = JSON.stringify({ v: 9, cars: [] });
    expect(restore(v9).keep).toBe(v9);
    expect(restore(v9).data.cars).toEqual([]);
  });
  it('v0(차 없는 시험판) → v1로 옮김', () => {
    const raw = JSON.stringify({ entries: [{ date: '2026-11-01', odo: 10000, liters: 40, price: 68000, full: true }, { date: '2026-11-10', odo: 10500, liters: 40, price: 68000 }] });
    const r = restore(raw);
    expect(r.migrated).toBe(true);
    expect(r.keep).toBe(raw);
    expect(r.data.cars[0].name).toBe('우리 차');
    expect(r.data.entries).toHaveLength(2);
    expect(r.data.entries[0].unit).toBe(1700);
    expect(analyze(r.data.entries).segs[0].eff).toBeCloseTo(12.5);
    expect(r.data.seq).toBeGreaterThanOrEqual(2);
  });
  it('이상한 줄은 빼고 고쳐 읽음(원본은 보관)', () => {
    const d = base();
    const raw = JSON.stringify({
      ...d,
      cars: [...d.cars, { id: 'c9', name: '가'.repeat(20), fuel: 'rocket' }, { id: 'bad id' }],
      entries: [...d.entries, { id: 'e8', car: 'c1', date: '2026-13-01', odo: 1, qty: 1, cost: 1, unit: 1 }, { id: 'e9', car: 'nope', date: '2026-11-01', odo: 1, qty: 1, cost: 1, unit: 1 }, { id: 'e10', car: 'c1', date: '2026-11-02', odo: 10100, qty: 'x', cost: 3400, unit: 1700 }],
      cur: 'zzz',
    });
    const r = restore(raw);
    expect(r.data.cars).toHaveLength(2);
    expect(r.data.cars[1].fuel).toBe('gas');
    expect(Array.from(r.data.cars[1].name)).toHaveLength(8);
    expect(r.data.entries.map((x) => x.id)).toEqual(['e2', 'e10']);
    expect(r.data.entries[1].qty).toBe(2);
    expect(r.data.cur).toBe('c1');
    expect(r.keep).toBe(raw);
    expect(r.data.seq).toBeGreaterThanOrEqual(10);
  });
  it('차는 3대까지, 지우면 기록도 함께', () => {
    let d = emptyData();
    for (let i = 0; i < 5; i++) d = addCar(d, `차${i}`, 'gas');
    expect(d.cars).toHaveLength(MAX_CARS);
    d = upsertEntry(d, { ...e('2026-11-01', 1, 1), id: 'e50', car: d.cars[0].id, n: 50 });
    const after = removeCar(d, d.cars[0].id);
    expect(after.cars).toHaveLength(2);
    expect(after.entries).toHaveLength(0);
    expect(after.cur).toBe(d.cur);
    const gone = removeCar(after, after.cur!);
    expect(gone.cur).toBe(gone.cars[0].id);
    expect(removeCar(removeCar(gone, gone.cars[0].id), gone.cars[0].id).cur).toBeNull();
  });
  it('차 이름 8자', () => {
    expect(cleanCarName('출퇴근 차\n')).toBe('출퇴근 차 ');
    expect(addCar(emptyData(), '   ', 'ev').cars[0].name).toBe('차 1');
  });
  it('예시 기록: 오늘 기준 날짜, 연비·정비 계산', () => {
    const list = exampleEntries('c1', '2026-12-08', 10);
    expect(list[list.length - 1].date).toBe('2026-12-06');
    const a = analyze(list);
    expect(a.rows[3].status).toBe('wait');
    expect(a.segs).toHaveLength(8);
    const st = stats(a.segs, 'L');
    expect(st.avg!).toBeGreaterThan(12);
    expect(st.avg!).toBeLessThan(15);
    expect(dues([exampleMaint('c1', '2026-12-08', 'm1')], a.lastOdo)[0].state).toBe('soon');
  });
});

describe('공유 글·내보내기', () => {
  const list = [e('2026-11-03', 10000, 40, 1700), e('2026-11-20', 10500, 40, 1650), e('2026-12-02', 11100, 50, 1680)];
  it('이번 달 요약', () => {
    const t = monthSummary(car, list, '2026-12', 2026, 'intoss://juyu-yeonbi');
    expect(t.split('\n')[0]).toBe('[우리 차] 12월 주유 기록');
    expect(t).toContain('주유 1번 · 50L · 84,000원');
    expect(t).toContain('11월(134,000원)보다 50,000원 덜 썼어요');
    expect(t).toContain('평균 연비 12.2km/L');
    expect(t).toContain('최근 연비 12.0km/L');
    expect(t).toContain('직접 입력한 기록으로 계산했어요.');
    expect(t.trim().endsWith('intoss://juyu-yeonbi')).toBe(true);
  });
  it('기록 없는 달', () => {
    expect(monthSummary(car, [], '2026-12', 2026)).toContain('이달 주유 기록이 없어요');
  });
  it('CSV: 머리줄·가득/부분·구간 연비·메모 감싸기', () => {
    const l2 = [...list, e('2026-12-05', 11300, 10, 1700, false, { memo: '=SUM(1), "조금"' })];
    const t = exportCsv(car, l2).split('\n');
    expect(t[0]).toBe(CSV_HEAD);
    expect(t).toHaveLength(5);
    expect(t[2]).toBe('2026-11-20,우리 차,10500,,40,L,66000,1650,가득,휘발유,12.5km/L,');
    expect(t[4]).toContain('부분');
    expect(t[4].endsWith(`"'=SUM(1), ""조금"""`)).toBe(true);
    expect(csvCell('-1')).toBe("'-1");
  });
});

describe('정책·호환 점검(소스 검사)', () => {
  const files = (dir: string): [string, string][] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? (x.name === '_preview' ? [] : files(join(dir, x.name))) : /\.(tsx?|css)$/.test(x.name) && !x.name.endsWith('.test.ts') ? [[x.name, readFileSync(join(dir, x.name), 'utf8')] as [string, string]] : []));
  const src = files(join(__dirname, '..'));
  const all = src.map(([, s]) => s).join('\n');
  it('서버 전송·광고·결제·로그인·알림·위치 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(\s*['"`]http|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|showAdMob|TossAds|IAP\.|createOneTimePurchaseOrder|appLogin|getUserKeyForGame|requestNotification|Notification\.|geolocation|getCurrentLocation/);
  });
  it('외부 링크 없음', () => {
    expect(all).not.toMatch(/href=["']https?:|window\.open\(|openURL/);
  });
  it('검수 금지어 없음(절약 보장·투자·수익·최저가·주유소/상표 이름)', () => {
    expect(all).not.toMatch(/절약|보장|투자|수익|최저가|재테크|돈 ?버는|무조건|최고의|1등|주유소|오피넷|opinet|칼텍스|SK에너지|에쓰오일|S-OIL|오일뱅크|유가 ?정보/i);
  });
  it('예시 차 이름은 일반 이름', () => {
    expect(all).toContain("'우리 차'");
    expect(all).not.toMatch(/쏘나타|아반떼|그랜저|모닝|테슬라|현대차|기아차/);
  });
  it('iOS 16.3 이하에서 하얀 화면을 만드는 정규식 뒤보기 없음', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('appName이 config·package·toss.ts에서 같고 권한 없음', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'juyu-yeonbi'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('juyu-yeonbi');
    expect(pkg.version).toBe('0.1.0');
    expect(all).toContain("APP_NAME = 'juyu-yeonbi'");
  });
  it('빌드 대상이 iOS 15(safari15)', () => {
    expect(readFileSync(join(__dirname, '../../vite.config.ts'), 'utf8')).toContain("'safari15'");
  });
  it('안내 문구: 직접 입력한 기록으로 계산', () => {
    expect(all).toContain('직접 입력한 기록으로 계산했어요');
  });
});
