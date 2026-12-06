import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { addDays, daysBetween, isDay, kstDay, monthLength, msToMidnight, weekDays, weekRange, weekStartOf, weekdayOf, weeksBetween } from './dates';
import { CHORE_MAX, NAME_MAX, cleanName, freqLabel, offLabel, spreadDays, type Chore, type Member } from './model';
import { datesInWeek, occKey, weekOccurrences } from './schedule';
import { assignOccurrences, buildPlan, fairness, hashStr, itemsOn, loads, reassign, reconcile, regenerate, rng, rotationOrder, toggleDone, weekSeed, type Plan } from './rotation';
import { TEMPLATES, fromTemplate, newId } from './templates';
import { BACKUP_KEY, STORE_KEY, applyEdit, emptyData, ensureWeek, isStarted, planOf, restore, serialize, withPlan } from './store';
import { shareText } from './share';

const WS = '2026-12-07'; // 월요일
const mem = (id: string, name: string, off: number[] = []): Member => ({ id, name, animal: 'cat', color: 'orange', off });
const two = [mem('m1', '민지'), mem('m2', '준호')];
const four = [mem('m1', '엄마'), mem('m2', '아빠'), mem('m3', '첫째'), mem('m4', '둘째')];
const ch = (id: string, name: string, weight: 1 | 2 | 3, freq: Chore['freq'] = { kind: 'daily' }): Chore => ({ id, name, weight, freq });
const gapOf = (p: Plan, ms: Member[], cs: Chore[]) => fairness(loads(p, ms, cs)).gap;

describe('날짜(KST, 월~일)', () => {
  it('UTC 15:00 = 다음 날 0시(KST)', () => {
    expect(kstDay(Date.UTC(2026, 11, 6, 14, 59, 59))).toBe('2026-12-06');
    expect(kstDay(Date.UTC(2026, 11, 6, 15, 0, 0))).toBe('2026-12-07');
  });
  it('자정까지 남은 시간', () => {
    expect(msToMidnight(Date.parse('2026-12-06T23:59:00+09:00'))).toBe(60_000);
  });
  it('요일 번호: 월=0, 일=6', () => {
    expect(weekdayOf('2026-12-07')).toBe(0);
    expect(weekdayOf('2026-12-13')).toBe(6);
  });
  it('주 시작은 월요일(일요일은 앞 주)', () => {
    expect(weekStartOf('2026-12-13')).toBe('2026-12-07');
    expect(weekStartOf('2026-12-07')).toBe('2026-12-07');
    expect(weekStartOf('2027-01-01')).toBe('2026-12-28');
  });
  it('해 넘김 주의 7일', () => {
    expect(weekDays('2026-12-28')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  });
  it('주 차이(음수 포함)', () => {
    expect(weeksBetween('2026-12-07', '2026-12-21')).toBe(2);
    expect(weeksBetween('2026-12-21', '2026-12-07')).toBe(-2);
    expect(weeksBetween('2026-12-09', '2026-12-13')).toBe(0);
  });
  it('달 길이·윤년', () => {
    expect(monthLength(2027, 2)).toBe(28);
    expect(monthLength(2028, 2)).toBe(29);
    expect(monthLength(2026, 4)).toBe(30);
  });
  it('날짜 검사', () => {
    expect(isDay('2026-02-29')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('2026-1-5')).toBe(false);
    expect(isDay(20261207)).toBe(false);
  });
  it('주 범위 글', () => {
    expect(weekRange('2026-12-07')).toBe('12월 7일 ~ 13일');
    expect(weekRange('2026-12-28')).toBe('12월 28일 ~ 1월 3일');
  });
  it('날 계산', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-07', '2026-12-13')).toBe(6);
  });
});

describe('주기마다 이번 주 날짜', () => {
  it('매일 = 7번', () => {
    expect(datesInWeek({ kind: 'daily' }, WS)).toHaveLength(7);
  });
  it('주 n회는 고르게 펼친다', () => {
    expect(spreadDays(1)).toEqual([3]);
    expect(spreadDays(2)).toEqual([1, 5]);
    expect(spreadDays(3)).toEqual([1, 3, 5]);
    for (let n = 1; n <= 7; n++) {
      const d = spreadDays(n);
      expect(new Set(d).size).toBe(n);
      expect(d.every((x) => x >= 0 && x <= 6)).toBe(true);
    }
  });
  it('요일 지정(중복·범위 밖 무시, 순서 정렬)', () => {
    expect(datesInWeek({ kind: 'days', days: [6, 2, 2, 9] }, WS)).toEqual(['2026-12-09', '2026-12-13']);
  });
  it('격주: 기준 주와 짝수 주 차이에만', () => {
    const f = { kind: 'biweekly' as const, day: 6, anchor: '2026-12-09' };
    expect(datesInWeek(f, WS)).toEqual(['2026-12-13']);
    expect(datesInWeek(f, '2026-12-14')).toEqual([]);
    expect(datesInWeek(f, '2026-12-21')).toEqual(['2026-12-27']);
  });
  it('격주: 기준보다 앞선 주도 같은 규칙(음수)', () => {
    const f = { kind: 'biweekly' as const, day: 0, anchor: '2026-12-07' };
    expect(datesInWeek(f, '2026-11-30')).toEqual([]);
    expect(datesInWeek(f, '2026-11-23')).toEqual(['2026-11-23']);
  });
  it('격주: 해 넘김에도 이어진다', () => {
    const f = { kind: 'biweekly' as const, day: 4, anchor: '2026-12-21' };
    expect(datesInWeek(f, '2027-01-04')).toEqual(['2027-01-08']);
    expect(datesInWeek(f, '2026-12-28')).toEqual([]);
  });
  it('매월 n일: 그 날이 든 주에만', () => {
    expect(datesInWeek({ kind: 'monthly', date: 10 }, WS)).toEqual(['2026-12-10']);
    expect(datesInWeek({ kind: 'monthly', date: 20 }, WS)).toEqual([]);
  });
  it('매월 31일 → 30일까지인 달은 30일(말일)', () => {
    expect(datesInWeek({ kind: 'monthly', date: 31 }, '2026-11-23')).toEqual([]);
    expect(datesInWeek({ kind: 'monthly', date: 31 }, '2026-11-30')).toEqual(['2026-11-30']);
    expect(datesInWeek({ kind: 'monthly', date: 31 }, '2026-12-28')).toEqual(['2026-12-31']);
  });
  it('매월 30일 → 2월은 28일(평년)·29일(윤년)', () => {
    expect(datesInWeek({ kind: 'monthly', date: 30 }, '2027-02-22')).toEqual(['2027-02-28']);
    expect(datesInWeek({ kind: 'monthly', date: 30 }, '2028-02-28')).toEqual(['2028-02-29']);
  });
  it('매월 1일: 달이 바뀌는 주(해 넘김)', () => {
    expect(datesInWeek({ kind: 'monthly', date: 1 }, '2026-12-28')).toEqual(['2027-01-01']);
  });
  it('한 주 모든 집안일과 키', () => {
    const occ = weekOccurrences([ch('c1', '설거지', 2), ch('c2', '분리수거', 2, { kind: 'days', days: [6] })], WS);
    expect(occ).toHaveLength(8);
    expect(occ[7]).toEqual({ key: occKey('c2', '2026-12-13'), choreId: 'c2', date: '2026-12-13' });
  });
  it('주기 설명', () => {
    expect(freqLabel({ kind: 'weekly', times: 3 })).toBe('주 3회');
    expect(freqLabel({ kind: 'days', days: [2, 6] })).toBe('매주 수·일');
    expect(freqLabel({ kind: 'biweekly', day: 6, anchor: WS })).toBe('2주마다 일요일');
    expect(freqLabel({ kind: 'monthly', date: 31 })).toBe('매월 31일(없으면 말일)');
    expect(offLabel([])).toBe('매일 가능');
    expect(offLabel([1, 4])).toBe('화·금 쉬어요');
  });
});

describe('씨앗·순번', () => {
  it('같은 글이면 같은 해시', () => {
    expect(hashStr('2026-12-07')).toBe(hashStr('2026-12-07'));
    expect(hashStr('a')).not.toBe(hashStr('b'));
  });
  it('난수는 씨앗이 같으면 같고 0~1', () => {
    const a = rng(42);
    const b = rng(42);
    const xs = Array.from({ length: 20 }, () => a());
    expect(xs).toEqual(Array.from({ length: 20 }, () => b()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });
  it('섞은 순번은 모든 사람을 한 번씩', () => {
    const o = rotationOrder(['a', 'b', 'c', 'd'], 7);
    expect([...o].sort()).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('공평하게 나누기', () => {
  const tpl = fromTemplate('family4', WS);
  it('모든 집안일이 꼭 한 사람에게', () => {
    const p = buildPlan(tpl.members, tpl.chores, WS);
    const occ = weekOccurrences(tpl.chores, WS);
    expect(p.items).toHaveLength(occ.length);
    expect(new Set(p.items.map((a) => a.key)).size).toBe(occ.length);
    expect(p.items.every((a) => tpl.members.some((m) => m.id === a.memberId))).toBe(true);
  });
  it('같은 씨앗 = 같은 표(결정적)', () => {
    expect(buildPlan(tpl.members, tpl.chores, WS, 123)).toEqual(buildPlan(tpl.members, tpl.chores, WS, 123));
  });
  it('다른 씨앗이면 다른 표가 나올 수 있다', () => {
    const a = buildPlan(tpl.members, tpl.chores, WS, 1).items.map((x) => x.memberId).join();
    const others = [2, 3, 4, 5, 6].map((s) => buildPlan(tpl.members, tpl.chores, WS, s).items.map((x) => x.memberId).join());
    expect(others.some((o) => o !== a)).toBe(true);
  });
  it('틀 3가지 × 12주: 무게 합 차이는 가장 무거운 일(3) 이하', () => {
    for (const t of TEMPLATES) {
      const d = fromTemplate(t.id, WS);
      for (let w = 0; w < 12; w++) {
        const ws = addDays(WS, 7 * w);
        expect(gapOf(buildPlan(d.members, d.chores, ws), d.members, d.chores)).toBeLessThanOrEqual(3);
      }
    }
  });
  it('여러 씨앗에서도 차이 3 이하(무작위 집안일 묶음)', () => {
    const r = rng(99);
    for (let k = 0; k < 40; k++) {
      const n = 2 + Math.floor(r() * 5);
      const ms = Array.from({ length: n }, (_, i) => mem(`m${i + 1}`, `식구${i + 1}`));
      const cs = Array.from({ length: 3 + Math.floor(r() * 8) }, (_, i) => ch(`c${i + 1}`, `일${i}`, (1 + Math.floor(r() * 3)) as 1 | 2 | 3, { kind: 'weekly', times: 1 + Math.floor(r() * 6) }));
      expect(gapOf(buildPlan(ms, cs, WS, k), ms, cs)).toBeLessThanOrEqual(3);
    }
  });
  it('쉬는 요일에는 맡기지 않는다', () => {
    const ms = [mem('m1', '엄마', [0, 1, 2]), mem('m2', '아빠', [5, 6]), mem('m3', '첫째')];
    const p = buildPlan(ms, tpl.chores, WS);
    for (const a of p.items) {
      const m = ms.find((x) => x.id === a.memberId)!;
      expect(m.off).not.toContain(weekdayOf(a.date));
      expect(a.forced).toBe(false);
    }
  });
  it('그날 모두 쉬면 억지로 맡기고 forced 표시', () => {
    const ms = [mem('m1', '가', [6]), mem('m2', '나', [6])];
    const p = buildPlan(ms, [ch('c1', '분리수거', 2, { kind: 'days', days: [6] })], WS);
    expect(p.items).toHaveLength(1);
    expect(p.items[0].forced).toBe(true);
  });
  it('매일 하는 일은 번갈아 맡는다(한 사람에게 몰리지 않음)', () => {
    const p = buildPlan(two, [ch('c1', '설거지', 2)], WS);
    const cnt = loads(p, two, [ch('c1', '설거지', 2)]);
    expect(Math.abs(cnt.m1 - cnt.m2)).toBe(2);
    for (let i = 1; i < 7; i++) expect(p.items[i].memberId).not.toBe(p.items[i - 1].memberId);
  });
  it('같은 날 일은 여러 사람에게 나눈다', () => {
    const cs = [ch('c1', '설거지', 2), ch('c2', '빨래', 2), ch('c3', '청소', 2), ch('c4', '정리', 2)];
    const p = buildPlan(four, cs, WS);
    for (const day of weekDays(WS)) expect(new Set(itemsOn(p, day).map((a) => a.memberId)).size).toBe(4);
  });
  it('지난주에 맡은 무거운 일은 이번 주엔 다른 사람에게', () => {
    const cs = [ch('c1', '화장실 청소', 3, { kind: 'days', days: [5] })];
    const last = buildPlan(four, cs, WS);
    const next = buildPlan(four, cs, addDays(WS, 7), weekSeed(addDays(WS, 7)), last);
    expect(next.items[0].memberId).not.toBe(last.items[0].memberId);
  });
  it('4주 동안 화장실 청소를 4명이 한 번씩(돌아가며)', () => {
    const cs = [ch('c1', '화장실 청소', 3, { kind: 'days', days: [5] })];
    const who: string[] = [];
    let prev: Plan | undefined;
    const all: Plan[] = [];
    for (let w = 0; w < 4; w++) {
      const ws = addDays(WS, 7 * w);
      // 지난 여러 주를 합쳐 보도록 이어 붙인다
      const merged = prev ? { ...prev, items: all.flatMap((x) => x.items) } : undefined;
      const p = buildPlan(four, cs, ws, weekSeed(ws), merged);
      who.push(p.items[0].memberId);
      all.push(p);
      prev = p;
    }
    expect(new Set(who).size).toBe(4);
  });
  it('식구가 없으면 아무것도 맡기지 않는다', () => {
    expect(assignOccurrences(weekOccurrences(tpl.chores, WS), [], { members: [], chores: tpl.chores, seed: 1 })).toEqual([]);
  });
  it('표는 날짜 → 집안일 순서', () => {
    const p = buildPlan(tpl.members, tpl.chores, WS);
    const dates = p.items.map((a) => a.date);
    expect([...dates].sort()).toEqual(dates);
  });
});

describe('했어요·바꾸기·다시 나누기', () => {
  const d = fromTemplate('family4', WS);
  const base = buildPlan(d.members, d.chores, WS);
  it('했어요 → 되돌리기', () => {
    const k = base.items[0].key;
    const p1 = toggleDone(base, k);
    expect(p1.items[0].done).toBe(true);
    expect(toggleDone(p1, k).items[0].done).toBe(false);
    expect(base.items[0].done).toBe(false); // 원본은 그대로
  });
  it('손으로 바꾸면 manual 표시, 무게 합 이동', () => {
    const a = base.items[0];
    const to = d.members.find((m) => m.id !== a.memberId)!.id;
    const before = loads(base, d.members, d.chores);
    const p = reassign(base, a.key, to);
    const after = loads(p, d.members, d.chores);
    const w = d.chores.find((c) => c.id === a.choreId)!.weight;
    expect(after[to]).toBe(before[to] + w);
    expect(after[a.memberId]).toBe(before[a.memberId] - w);
    expect(p.items[0].manual).toBe(true);
  });
  it('다시 나누기: 한 칸과 지난 날은 그대로, 씨앗은 바뀜', () => {
    const today = '2026-12-10';
    let p = toggleDone(base, base.items.find((a) => a.date === '2026-12-11')!.key);
    p = reassign(p, p.items[0].key, 'm4');
    const r = regenerate(p, d.members, d.chores, today);
    expect(r.seed).not.toBe(p.seed);
    for (const a of p.items.filter((x) => x.done || x.date < today)) expect(r.items.find((x) => x.key === a.key)).toEqual(a);
    expect(r.items).toHaveLength(p.items.length);
  });
  it('다시 나누기도 결정적(같은 입력 = 같은 결과)', () => {
    expect(regenerate(base, d.members, d.chores, WS)).toEqual(regenerate(base, d.members, d.chores, WS));
  });
  it('다시 나누면 차이를 다시 줄인다(손으로 몰아준 뒤)', () => {
    let p = base;
    for (const a of base.items) p = reassign(p, a.key, 'm1');
    expect(fairness(loads(p, d.members, d.chores)).level).toBe('uneven');
    const r = regenerate(p, d.members, d.chores, WS);
    expect(gapOf(r, d.members, d.chores)).toBeLessThanOrEqual(3);
  });
});

describe('식구·집안일 고친 뒤 표 맞추기', () => {
  const d = fromTemplate('family4', WS);
  const today = '2026-12-09';
  const base = buildPlan(d.members, d.chores, WS);
  it('식구를 빼면 그 사람의 남은 칸을 나머지에게', () => {
    const ms = d.members.filter((m) => m.id !== 'm4');
    const r = reconcile(base, ms, d.chores, today);
    expect(r.items.filter((a) => a.date >= today).every((a) => a.memberId !== 'm4')).toBe(true);
    expect(r.items.filter((a) => a.date >= today)).toHaveLength(base.items.filter((a) => a.date >= today).length);
  });
  it('쉬는 요일이 생기면 그날 칸을 옮긴다(지난 날은 그대로)', () => {
    const ms = d.members.map((m) => (m.id === 'm1' ? { ...m, off: [0, 4] } : m));
    const r = reconcile(base, ms, d.chores, today);
    expect(r.items.some((a) => a.memberId === 'm1' && a.date === '2026-12-11')).toBe(false);
    const mon = (p: Plan) => p.items.filter((a) => a.date === '2026-12-07');
    expect(mon(r)).toEqual(mon(base));
  });
  it('집안일을 더하면 이번 주 칸이 생기고, 지우면 사라진다', () => {
    const cs = [...d.chores, ch('c99', '창문 닦기', 3, { kind: 'days', days: [5] })];
    const r = reconcile(base, d.members, cs, today);
    expect(r.items.filter((a) => a.choreId === 'c99')).toHaveLength(1);
    const r2 = reconcile(r, d.members, cs.filter((c) => c.id !== 'c1'), today);
    expect(r2.items.some((a) => a.choreId === 'c1')).toBe(false);
  });
  it('한 칸은 주기가 바뀌어도 기록으로 남는다', () => {
    const k = base.items.find((a) => a.choreId === 'c1' && a.date === '2026-12-08')!.key;
    const p = toggleDone(base, k);
    const cs = d.chores.map((c) => (c.id === 'c1' ? { ...c, freq: { kind: 'days' as const, days: [5] } } : c));
    const r = reconcile(p, d.members, cs, today);
    expect(r.items.find((a) => a.key === k)?.done).toBe(true);
    expect(r.items.filter((a) => a.choreId === 'c1' && !a.done).map((a) => a.date)).toEqual(['2026-12-12']);
  });
  it('아무것도 안 바꾸면 표 그대로', () => {
    expect(reconcile(base, d.members, d.chores, today).items).toEqual(base.items);
  });
});

describe('고르게 나눴는지', () => {
  it('차이 2 이하 = 고르게', () => {
    expect(fairness({ a: 10, b: 8, c: 9 }).level).toBe('even');
  });
  it('차이 3 = 조금 차이', () => {
    expect(fairness({ a: 10, b: 7 }).level).toBe('slight');
  });
  it('차이가 크면 많은·적은 사람을 알려 준다', () => {
    const f = fairness({ a: 20, b: 8, c: 8 });
    expect(f.level).toBe('uneven');
    expect(f.heavy).toEqual(['a']);
    expect(f.light).toEqual(['b', 'c']);
    expect(f.gap).toBe(12);
  });
  it('모두 같으면 많은·적은 사람 없음', () => {
    expect(fairness({ a: 4, b: 4 }).heavy).toEqual([]);
    expect(fairness({}).level).toBe('even');
  });
});

describe('이름·틀', () => {
  it('이름 다듬기: 공백 정리·글자 수 제한(이모지 한 글자)', () => {
    expect(cleanName('  엄 마  ', NAME_MAX)).toBe('엄 마');
    expect(cleanName('가나다라마바사아자차', NAME_MAX)).toHaveLength(8);
    expect(Array.from(cleanName('🐱🐶🐰🐻🐼🦊🐧🐤🐸', NAME_MAX))).toHaveLength(8);
    expect(cleanName('설거지\n하기', CHORE_MAX)).toBe('설거지 하기');
  });
  it('틀 3가지: 식구 2~6명, 이름·id 겹치지 않음', () => {
    for (const t of TEMPLATES) {
      const d = fromTemplate(t.id, WS);
      expect(d.members.length).toBeGreaterThanOrEqual(2);
      expect(d.members.length).toBeLessThanOrEqual(6);
      expect(new Set(d.members.map((m) => m.name)).size).toBe(d.members.length);
      expect(new Set(d.members.map((m) => m.animal)).size).toBe(d.members.length);
      expect(new Set(d.chores.map((c) => c.id)).size).toBe(d.chores.length);
      expect(d.chores.every((c) => Array.from(c.name).length <= CHORE_MAX)).toBe(true);
    }
  });
  it('틀의 격주 기준은 이번 주', () => {
    const d = fromTemplate('couple', '2027-01-04');
    expect(d.chores.find((c) => c.freq.kind === 'biweekly')?.freq).toEqual({ kind: 'biweekly', day: 6, anchor: '2027-01-04' });
  });
  it('새 id는 지난 표에 남은 id와도 겹치지 않는다', () => {
    expect(newId('m', ['m1', 'm2', 'm4'])).toBe('m3');
    expect(newId('c', [])).toBe('c1');
  });
});

describe('저장·복원·옮기기', () => {
  const d = fromTemplate('roommate3', WS);
  const full = ensureWeek({ v: 1, ...d, plans: [] }, WS, '2026-12-08');
  it('저장 키에 버전', () => {
    expect(STORE_KEY).toBe('jibanil-dangbeon.v1');
    expect(BACKUP_KEY).not.toBe(STORE_KEY);
  });
  it('저장 → 복원하면 같다', () => {
    const r = restore(serialize(full));
    expect(r.data).toEqual(full);
    expect(r.keep).toBeNull();
  });
  it('빈 값 → 처음 상태', () => {
    expect(restore(null)).toEqual({ data: emptyData(), keep: null, migrated: false });
    expect(isStarted(emptyData())).toBe(false);
  });
  it('깨진 글·모르는 버전 → 원본 보관(keep)', () => {
    expect(restore('{oops').keep).toBe('{oops');
    const future = JSON.stringify({ v: 2, members: [] });
    expect(restore(future)).toEqual({ data: emptyData(), keep: future, migrated: false });
    expect(restore('[1,2]').keep).toBe('[1,2]');
  });
  it('v0(첫 시험판) → v1로 옮기고 원본도 보관', () => {
    const raw = JSON.stringify({ members: [{ id: 'm1', name: '엄마' }, { id: 'm2', name: '아빠' }], chores: [{ id: 'c1', name: '설거지', freq: 'daily' }, { id: 'c2', name: '화장실', freq: 'weekly', heavy: true }] });
    const r = restore(raw);
    expect(r.migrated).toBe(true);
    expect(r.keep).toBe(raw);
    expect(r.data.members.map((m) => [m.name, m.off.length])).toEqual([['엄마', 0], ['아빠', 0]]);
    expect(r.data.members[0].animal).not.toBe(r.data.members[1].animal);
    expect(r.data.chores[1]).toEqual({ id: 'c2', name: '화장실', weight: 3, freq: { kind: 'weekly', times: 1 } });
  });
  it('이상한 값은 걸러 낸다(식구)', () => {
    const r = restore(
      JSON.stringify({ v: 1, members: [{ id: 'm1', name: '  ', animal: 'dragon', color: 'red', off: [9, 1, 1, -1] }, { id: 'm1', name: '중복' }, { id: 'bad id', name: 'x' }, { id: 'm2', name: '아주아주아주긴이름입니다' }], chores: [], plans: [] }),
    );
    expect(r.data.members).toHaveLength(2);
    expect(r.data.members[0]).toEqual({ id: 'm1', name: '식구1', animal: 'cat', color: 'orange', off: [1] });
    expect(Array.from(r.data.members[1].name)).toHaveLength(NAME_MAX);
  });
  it('이상한 값은 걸러 낸다(집안일 주기·무게)', () => {
    const r = restore(
      JSON.stringify({
        v: 1,
        members: [],
        chores: [
          { id: 'c1', name: '가', weight: 7, freq: { kind: 'weekly', times: 99 } },
          { id: 'c2', name: '나', weight: 1, freq: { kind: 'days', days: [] } },
          { id: 'c3', name: '다', weight: 3, freq: { kind: 'biweekly', day: 8, anchor: '2026-12-10' } },
          { id: 'c4', name: '라', weight: 2, freq: { kind: 'monthly', date: 0 } },
          { id: 'c5', name: '', weight: 2 },
          { id: 'c6', name: '바', weight: 2, freq: { kind: 'weekly', times: 7 } },
        ],
      }),
    );
    expect(r.data.chores.map((c) => [c.id, c.weight, c.freq])).toEqual([
      ['c1', 2, { kind: 'weekly', times: 1 }],
      ['c2', 1, { kind: 'daily' }],
      ['c3', 3, { kind: 'biweekly', day: 6, anchor: '2026-12-07' }],
      ['c4', 2, { kind: 'monthly', date: 1 }],
      ['c6', 2, { kind: 'daily' }],
    ]);
  });
  it('표의 칸: 없는 사람·집안일·주 밖 날짜·중복은 버린다', () => {
    const o = JSON.parse(serialize(full));
    const items = o.plans[0].items;
    items.push({ ...items[0] }, { ...items[0], memberId: 'ghost', choreId: 'c2' }, { ...items[0], date: '2026-12-20' }, { ...items[0], choreId: 'nope' });
    o.plans.push({ weekStart: '2026-12-08', seed: 1, items: [] }); // 월요일 아님
    const r = restore(JSON.stringify(o));
    expect(r.data.plans).toHaveLength(1);
    expect(r.data.plans[0].items).toEqual(full.plans[0].items);
  });
  it('이번 주 표가 없으면 만들고, 있으면 그대로(같은 객체)', () => {
    expect(full.plans).toHaveLength(1);
    expect(ensureWeek(full, WS, '2026-12-09')).toBe(full);
  });
  it('오래된 표(4주 넘게 지난)는 정리', () => {
    let x = full;
    for (let w = 1; w <= 6; w++) x = ensureWeek(x, addDays(WS, 7 * w), addDays(WS, 7 * w));
    expect(x.plans.map((p) => p.weekStart)[0]).toBe(addDays(WS, 14));
    expect(x.plans).toHaveLength(5);
  });
  it('시작 전(식구 2명 미만)에는 표를 만들지 않는다', () => {
    const e = emptyData();
    expect(ensureWeek(e, WS, WS)).toBe(e);
  });
  it('고친 뒤 지난 주 표는 기록으로 그대로', () => {
    const x = ensureWeek(ensureWeek(full, addDays(WS, 7), addDays(WS, 7)), addDays(WS, 7), addDays(WS, 7));
    const ms = x.members.slice(0, 2);
    const y = applyEdit(x, ms, x.chores, addDays(WS, 7));
    expect(planOf(y, WS)).toBe(planOf(x, WS));
    expect(planOf(y, addDays(WS, 7))!.items.every((a) => a.memberId !== 'm3' || a.done)).toBe(true);
  });
  it('주중에 식구를 더하면 남은 날 몫을 받는다(0이 아님), 한 칸은 그대로', () => {
    const x = ensureWeek({ v: 1, ...fromTemplate('family4', WS), plans: [] }, WS, WS);
    const today = '2026-12-10';
    let p = planOf(x, WS)!;
    for (const a of p.items.filter((i) => i.date < today)) p = toggleDone(p, a.key);
    const y = applyEdit(withPlan(x, p), [...x.members, mem('m5', '할머니')], x.chores, today);
    const t = loads(planOf(y, WS)!, y.members, y.chores);
    expect(t.m5).toBeGreaterThan(0);
    expect(planOf(y, WS)!.items.filter((a) => a.done)).toEqual(p.items.filter((a) => a.done));
  });
  it('이름·얼굴만 바꾸면 표는 그대로', () => {
    const y = applyEdit(full, full.members.map((m) => ({ ...m, name: m.name + '님', animal: 'panda' as const })), full.chores, '2026-12-08');
    expect(y.plans[0].items).toEqual(full.plans[0].items);
  });
  it('손으로 바꾼 칸은 다시 맞출 때도 그대로', () => {
    const p0 = full.plans[0];
    const a = p0.items.find((i) => i.date >= '2026-12-09')!;
    const to = full.members.find((m) => m.id !== a.memberId)!.id;
    const x = withPlan(full, reassign(p0, a.key, to));
    const y = applyEdit(x, x.members, x.chores.map((c) => ({ ...c, weight: 3 as const })), '2026-12-09');
    expect(y.plans[0].items.find((i) => i.key === a.key)?.memberId).toBe(to);
  });
  it('한 주 표 바꿔 넣기', () => {
    const p = toggleDone(full.plans[0], full.plans[0].items[0].key);
    expect(withPlan(full, p).plans[0].items[0].done).toBe(true);
  });
});

describe('단톡방에 보낼 글', () => {
  const d = fromTemplate('couple', WS);
  const p = buildPlan(d.members, d.chores, WS);
  it('요일별: 제목·요일·사람·무게 합', () => {
    const t = shareText(p, d.members, d.chores, 'day');
    expect(t.startsWith('이번 주 집안일 당번표 (12월 7일 ~ 13일)')).toBe(true);
    expect(t).toContain('[월 12/7]');
    expect(t).toContain('[일 12/13]');
    expect(t).toMatch(/· 민지: /);
    expect(t).toMatch(/집안일 무게 합: 민지 \d+ · 준호 \d+/);
    expect(t).toContain('— 우리집 집안일 당번표');
  });
  it('사람별: 사람마다 요일 목록', () => {
    const t = shareText(p, d.members, d.chores, 'person', 'https://example.test/x');
    expect(t).toContain('[민지]');
    expect(t).toContain('[준호]');
    expect(t).toMatch(/· 월: /);
    expect(t.trim().endsWith('https://example.test/x')).toBe(true);
  });
  it('모든 칸이 글에 들어간다', () => {
    const t = shareText(p, d.members, d.chores, 'day');
    const names = t.split('\n').filter((l) => l.startsWith('· ')).flatMap((l) => l.split(': ')[1].split(', '));
    expect(names).toHaveLength(p.items.length);
  });
  it('집안일이 없는 주', () => {
    expect(shareText({ weekStart: WS, seed: 1, items: [] }, d.members, [], 'day')).toContain('정해진 집안일이 없어요');
  });
  it('일이 없는 사람은 "쉬어요"', () => {
    const one = { ...p, items: p.items.map((a) => ({ ...a, memberId: 'm1' })) };
    expect(shareText(one, d.members, d.chores, 'person')).toContain('[준호]\n· 이번 주는 쉬어요');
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
  it('게임·보상처럼 보이는 말 없음(점수·순위·보상·포인트·벌금·내기)', () => {
    expect(all).not.toMatch(/점수|순위|랭킹|리더보드|보상|포인트|상금|벌금|벌칙|[^보]내기|레벨 ?업|경험치|코인|우승|1등/);
  });
  it('iOS 16.3 이하에서 하얀 화면을 만드는 정규식 뒤보기 없음', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('appName이 config·package·toss.ts에서 같고 권한 없음', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'jibanil-dangbeon'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('jibanil-dangbeon');
    expect(pkg.version).toBe('0.1.0');
    expect(all).toContain("APP_NAME = 'jibanil-dangbeon'");
  });
  it('빌드 대상이 iOS 15(safari15)', () => {
    expect(readFileSync(join(__dirname, '../../vite.config.ts'), 'utf8')).toContain("'safari15'");
  });
});
