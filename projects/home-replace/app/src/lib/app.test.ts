import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { addDays, addMonths, dayKo, dayKoFull, daysBetween, daysInMonth, isDay, kstDay, monthGrid, msToMidnight, shiftMonth, weekday } from './dates';
import { CATALOG, CYCLE_NOTE, ICONS, ZONES, catalogById, isIcon, isZone, zoneLabel } from './catalog';
import {
  HISTORY_MAX,
  LIMITS,
  averageGap,
  clampEvery,
  countByGroup,
  cycleLabel,
  dChip,
  daysLeft,
  dueDate,
  groupItems,
  groupOf,
  leftLine,
  markReplaced,
  monthEntries,
  normalizeHistory,
  nthCycle,
  removeHistory,
  shareMessage,
  sortByUrgency,
  usedRatio,
  weekList,
  type Item,
} from './schedule';
import { AGO, BACKUP_KEY, ITEMS_MAX, MEMO_MAX, NAME_MAX, STORE_KEY, VERSION, agoDay, cleanItem, cleanMemo, cleanName, emptyData, itemFromCatalog, migrateV1, newId, restore, serialize } from './store';
import { josa } from './text';

const T = '2026-12-06';
const mk = (p: Partial<Item> & { id: string }): Item => ({ name: p.id, icon: 'box', zone: 'etc', every: 1, unit: 'month', last: T, history: [p.last ?? T], memo: '', ...p });

describe('KST 날짜', () => {
  it('UTC 15:00 = 다음 날 0시(KST)', () => {
    expect(kstDay(Date.UTC(2026, 11, 31, 14, 59, 59))).toBe('2026-12-31');
    expect(kstDay(Date.UTC(2026, 11, 31, 15, 0, 0))).toBe('2027-01-01');
  });
  it('해외 서머타임 바뀌는 날에도 KST 날짜는 그대로', () => {
    // 미국 서머타임 시작(2027-03-14 02:00 PST)·끝(2026-11-01)
    expect(kstDay(Date.parse('2027-03-14T10:00:00Z'))).toBe('2027-03-14');
    expect(kstDay(Date.parse('2026-11-01T09:30:00Z'))).toBe('2026-11-01');
  });
  it('자정까지 남은 시간', () => {
    expect(msToMidnight(Date.parse('2026-12-06T23:59:00+09:00'))).toBe(60_000);
    expect(msToMidnight(Date.parse('2026-12-31T00:00:00+09:00'))).toBe(86_400_000);
  });
  it('날 수(해 넘김·윤년)', () => {
    expect(daysBetween('2026-12-06', '2026-12-31')).toBe(25);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1);
    expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
  });
  it('isDay: 없는 날·이상한 글은 거짓', () => {
    expect(isDay('2026-12-06')).toBe(true);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('2027-02-29')).toBe(false);
    expect(isDay('2026-13-01')).toBe(false);
    expect(isDay('2026-1-1')).toBe(false);
    expect(isDay(20261206)).toBe(false);
    expect(isDay('1999-12-31')).toBe(false);
  });
  it('addDays: 달·해 넘김', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('그달 날 수', () => {
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28); // 100의 배수는 평년
    expect(daysInMonth(2000, 2)).toBe(29); // 400의 배수는 윤년
    expect(daysInMonth(2026, 12)).toBe(31);
  });
  it('요일·한국어 날짜', () => {
    expect(weekday('2026-12-06')).toBe(0);
    expect(dayKo('2026-12-09')).toBe('12월 9일(수)');
    expect(dayKo('2026-12-09', false)).toBe('12월 9일');
    expect(dayKoFull('2027-06-06', T)).toBe('2027년 6월 6일');
    expect(dayKoFull('2026-12-20', T)).toBe('12월 20일');
  });
  it('달 옮기기·달력 한 장', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    const g = monthGrid('2026-12');
    expect(g.lead).toBe(2); // 12월 1일은 화요일
    expect(g.days).toHaveLength(31);
    expect(monthGrid('2028-02').days).toHaveLength(29);
  });
});

describe('달 더하기(말일 보정)', () => {
  it('1월 31일 + 1달 = 2월 28일, 윤년은 29일', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
  });
  it('3월 31일 + 1달 = 4월 30일, 8월 31일 + 6달 = 2월 말', () => {
    expect(addMonths('2027-03-31', 1)).toBe('2027-04-30');
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
  });
  it('해 넘김·빼기', () => {
    expect(addMonths('2026-12-06', 1)).toBe('2027-01-06');
    expect(addMonths('2026-12-06', 12)).toBe('2027-12-06');
    expect(addMonths('2026-12-06', -6)).toBe('2026-06-06');
    expect(addMonths('2027-03-31', -1)).toBe('2027-02-28');
    expect(addMonths('2026-01-15', -13)).toBe('2024-12-15');
  });
  it('2월 29일 + 12달 = 다음 해 2월 28일', () => {
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(addMonths('2028-02-29', 48)).toBe('2032-02-29');
  });
  it('반복은 처음 날짜에서 계산해 날짜가 밀리지 않는다(1/31 → 2/28 → 3/31)', () => {
    expect(nthCycle('2027-01-31', 1, 'month', 1)).toBe('2027-02-28');
    expect(nthCycle('2027-01-31', 1, 'month', 2)).toBe('2027-03-31');
    expect(nthCycle('2027-01-31', 1, 'month', 3)).toBe('2027-04-30');
  });
  it('주·일 단위', () => {
    expect(nthCycle('2026-12-06', 2, 'week', 1)).toBe('2026-12-20');
    expect(nthCycle('2026-12-06', 2, 'week', 3)).toBe('2027-01-17');
    expect(nthCycle('2026-12-30', 3, 'day', 1)).toBe('2027-01-02');
  });
});

describe('주기', () => {
  it('주기 글자', () => {
    expect(cycleLabel(1, 'day')).toBe('매일');
    expect(cycleLabel(1, 'week')).toBe('매주');
    expect(cycleLabel(1, 'month')).toBe('매달');
    expect(cycleLabel(2, 'week')).toBe('2주마다');
    expect(cycleLabel(6, 'month')).toBe('6개월마다');
    expect(cycleLabel(12, 'month')).toBe('1년마다');
    expect(cycleLabel(24, 'month')).toBe('2년마다');
    expect(cycleLabel(10, 'day')).toBe('10일마다');
  });
  it('주기 숫자는 1~단위 최대, 정수', () => {
    expect(clampEvery(0, 'month')).toBe(1);
    expect(clampEvery(-3, 'week')).toBe(1);
    expect(clampEvery(99, 'month')).toBe(LIMITS.month);
    expect(clampEvery(400, 'day')).toBe(365);
    expect(clampEvery(2.6, 'week')).toBe(3);
    expect(clampEvery(Number.NaN, 'day')).toBe(1);
  });
});

describe('다음 교체일·남은 날·사용률', () => {
  const it6 = mk({ id: 'a', every: 6, unit: 'month', last: '2026-09-06', history: ['2026-09-06'] });
  it('다음 교체일과 남은 날', () => {
    expect(dueDate(it6)).toBe('2027-03-06');
    expect(daysLeft(it6, T)).toBe(90);
  });
  it('묶음 경계: 0 이하 오늘, 1~7 곧, 8부터 여유', () => {
    expect(groupOf(-5)).toBe('now');
    expect(groupOf(0)).toBe('now');
    expect(groupOf(1)).toBe('soon');
    expect(groupOf(7)).toBe('soon');
    expect(groupOf(8)).toBe('ok');
  });
  it('D-day 칩·문장', () => {
    expect(dChip(3)).toBe('D-3');
    expect(dChip(0)).toBe('오늘');
    expect(dChip(-2)).toBe('2일 지남');
    expect(leftLine(5)).toBe('5일 남았어요');
    expect(leftLine(0)).toBe('오늘 바꿀 날이에요');
    expect(leftLine(-1)).toBe('1일 지났어요');
  });
  it('사용률: 0~1, 지나면 1, 미래 날짜면 0', () => {
    const w2 = mk({ id: 'b', every: 2, unit: 'week', last: '2026-11-29', history: ['2026-11-29'] });
    expect(usedRatio(w2, T)).toBeCloseTo(0.5);
    expect(usedRatio(w2, '2026-12-25')).toBe(1);
    expect(usedRatio(w2, '2026-11-29')).toBe(0);
    expect(usedRatio(mk({ id: 'c', last: '2026-12-10', history: ['2026-12-10'] }), T)).toBe(0);
  });
});

describe('정렬·묶음', () => {
  const list = [
    mk({ id: 'ok', name: '보일러 점검', every: 12, last: '2026-10-01', history: ['2026-10-01'] }),
    mk({ id: 'late', name: '칫솔', every: 3, last: '2026-08-01', history: ['2026-08-01'] }),
    mk({ id: 'soon', name: '수세미', every: 1, last: '2026-11-10', history: ['2026-11-10'] }),
    mk({ id: 'today', name: '가습기 세척', every: 1, unit: 'week', last: '2026-11-29', history: ['2026-11-29'] }),
    mk({ id: 'today2', name: '가방', every: 1, unit: 'week', last: '2026-11-29', history: ['2026-11-29'] }),
  ];
  it('급한 순서, 같으면 이름 순', () => {
    expect(sortByUrgency(list, T).map((x) => x.id)).toEqual(['late', 'today2', 'today', 'soon', 'ok']);
  });
  it('세 묶음', () => {
    const g = groupItems(list, T);
    expect(g.now.map((x) => x.id)).toEqual(['late', 'today2', 'today']);
    expect(g.soon.map((x) => x.id)).toEqual(['soon']);
    expect(g.ok.map((x) => x.id)).toEqual(['ok']);
    expect(countByGroup(list, T)).toEqual({ now: 3, soon: 1, ok: 1 });
  });
  it('원래 배열은 바꾸지 않는다', () => {
    const ids = list.map((x) => x.id);
    sortByUrgency(list, T);
    expect(list.map((x) => x.id)).toEqual(ids);
  });
});

describe('교체했어요·기록', () => {
  const base = mk({ id: 'f', every: 6, last: '2026-06-01', history: ['2026-06-01', '2025-12-01'] });
  it('오늘 기록하면 마지막 교체일이 오늘, 다음 교체일 다시 계산', () => {
    const n = markReplaced(base, T, T);
    expect(n.last).toBe(T);
    expect(n.history).toEqual([T, '2026-06-01', '2025-12-01']);
    expect(dueDate(n)).toBe('2027-06-06');
    expect(base.last).toBe('2026-06-01'); // 원본 그대로(되돌리기용)
  });
  it('같은 날 두 번 눌러도 기록은 하나', () => {
    const n = markReplaced(markReplaced(base, T, T), T, T);
    expect(n.history.filter((d) => d === T)).toHaveLength(1);
  });
  it('미래 날짜는 오늘로', () => {
    expect(markReplaced(base, '2027-01-01', T).last).toBe(T);
  });
  it('예전 날짜를 넣으면 순서대로 끼우고 마지막 교체일은 가장 최근', () => {
    const n = markReplaced(base, '2026-03-01', T);
    expect(n.history).toEqual(['2026-06-01', '2026-03-01', '2025-12-01']);
    expect(n.last).toBe('2026-06-01');
  });
  it('기록은 최근 10개까지만', () => {
    let x = mk({ id: 'g', every: 1, unit: 'day', last: '2026-11-01', history: ['2026-11-01'] });
    for (let i = 1; i <= 15; i++) x = markReplaced(x, addDays('2026-11-01', i), T);
    expect(x.history).toHaveLength(HISTORY_MAX);
    expect(x.history[0]).toBe('2026-11-16');
  });
  it('기록 지우기: 마지막 하나는 남긴다', () => {
    const n = removeHistory(base, '2026-06-01');
    expect(n.history).toEqual(['2025-12-01']);
    expect(n.last).toBe('2025-12-01');
    expect(removeHistory(n, '2025-12-01')).toBe(n);
  });
  it('기록 정리: 중복 제거·최신순', () => {
    expect(normalizeHistory(['2026-01-01', '2026-03-01', '2026-01-01', '2026-02-01'])).toEqual(['2026-03-01', '2026-02-01', '2026-01-01']);
  });
  it('평균 간격', () => {
    expect(averageGap(['2026-12-06'])).toBeNull();
    expect(averageGap(['2026-12-06', '2026-11-06', '2026-10-07'])).toBe(30);
  });
});

describe('이번 달·이번 주', () => {
  const air = mk({ id: 'air', name: '에어컨 필터 청소', every: 2, unit: 'week', last: '2026-12-01', history: ['2026-12-01', '2026-11-17'] });
  const late = mk({ id: 'late', name: '칫솔', every: 3, last: '2026-08-01', history: ['2026-08-01'] });
  const far = mk({ id: 'far', name: '보일러 점검', every: 12, last: '2026-10-01', history: ['2026-10-01'] });
  it('짧은 주기는 한 달에 여러 번(오늘 뒤만)', () => {
    const e = monthEntries([air], '2026-12', T).filter((x) => x.kind === 'due').map((x) => x.day);
    expect(e).toEqual(['2026-12-15', '2026-12-29']);
  });
  it('바꾼 기록은 done, 지난 항목은 이번 달 오늘 칸에', () => {
    const e = monthEntries([air, late], '2026-12', T);
    expect(e.find((x) => x.kind === 'done')?.day).toBe('2026-12-01');
    expect(e.find((x) => x.kind === 'overdue')).toMatchObject({ day: T });
    // 지난 항목의 다음 예정은 오늘부터 다시 센다(3달 뒤 = 3월)
    expect(monthEntries([late], '2027-03', T).map((x) => x.day)).toEqual(['2027-03-06']);
  });
  it('지난 달에는 예정이 없고 기록만', () => {
    const e = monthEntries([air], '2026-11', T);
    expect(e.map((x) => `${x.kind}:${x.day}`)).toEqual(['done:2026-11-17']);
  });
  it('1년 주기는 그 달에만', () => {
    expect(monthEntries([far], '2027-10', T).map((x) => x.day)).toEqual(['2027-10-01']);
    expect(monthEntries([far], '2027-09', T)).toHaveLength(0);
  });
  it('이번 주 목록: 지난 것 + 6일 안', () => {
    const soon = mk({ id: 's', name: '수세미', last: '2026-11-10', history: ['2026-11-10'] }); // 12-10, 4일 남음
    expect(weekList([far, soon, late], T).map((x) => x.item.id)).toEqual(['late', 's']);
  });
});

describe('가족에게 보낼 글', () => {
  it('바꿀 것 목록(이름·날짜만, 메모 없음)', () => {
    const a = mk({ id: 'a', name: '칫솔', every: 3, last: '2026-08-01', history: ['2026-08-01'], memo: '비밀 메모' });
    const b = mk({ id: 'b', name: '수세미', last: '2026-11-10', history: ['2026-11-10'] });
    const m = shareMessage([a, b], T);
    expect(m).toBe('[우리집 교체 달력]\n이번 주 교체할 것 2개\n· 칫솔 — 35일 지났어요\n· 수세미 — 12월 10일(목)');
    expect(m).not.toContain('비밀');
    expect(m).not.toMatch(/https?:/);
  });
  it('바꿀 게 없으면 다음 것', () => {
    const far = mk({ id: 'far', name: '보일러 점검', every: 12, last: '2026-10-01', history: ['2026-10-01'] });
    expect(shareMessage([far], T)).toBe('[우리집 교체 달력]\n이번 주에는 바꿀 게 없어요.\n다음: 보일러 점검 · 10월 1일(금)');
  });
  it('항목이 없을 때', () => {
    expect(shareMessage([], T)).toContain('아직 챙기는 항목이 없어요');
  });
});

describe('목록(카탈로그)', () => {
  it('id가 겹치지 않고 그림·장소가 올바르다', () => {
    expect(new Set(CATALOG.map((c) => c.id)).size).toBe(CATALOG.length);
    for (const c of CATALOG) {
      expect(isIcon(c.icon)).toBe(true);
      expect(isZone(c.zone)).toBe(true);
      expect(c.every).toBe(clampEvery(c.every, c.unit));
      expect(Array.from(c.name).length).toBeLessThanOrEqual(NAME_MAX);
    }
  });
  it('필수 항목이 들어 있다', () => {
    for (const n of ['정수기 필터', '공기청정기 필터', '에어컨 필터 청소', '가습기 세척', '칫솔', '수세미', '샤워기 필터', '보일러 점검', '냉장고 탈취제', '침구 세탁', '매트리스 뒤집기', '세탁조 청소']) {
      expect(CATALOG.some((c) => c.name === n)).toBe(true);
    }
    expect(CATALOG.filter((c) => c.popular).length).toBeGreaterThanOrEqual(8);
  });
  it('장소 5곳 모두 쓰이고 이름표가 있다', () => {
    expect(ZONES.map((z) => z.label)).toEqual(['주방', '욕실', '거실', '침실', '기타']);
    for (const z of ZONES) expect(CATALOG.some((c) => c.zone === z.id)).toBe(true);
    expect(zoneLabel('bath')).toBe('욕실');
    expect(isZone('garage')).toBe(false);
  });
  it('주기 안내 문구', () => {
    expect(CYCLE_NOTE).toBe('보통 권장 주기 · 제품 설명서 기준으로 바꾸세요');
  });
  it('목록에서 항목 만들기', () => {
    const it = itemFromCatalog(catalogById('toothbrush')!, '2026-11-01', 'x1');
    expect(it).toMatchObject({ id: 'x1', name: '칫솔', every: 3, unit: 'month', last: '2026-11-01', history: ['2026-11-01'], catalogId: 'toothbrush' });
    expect(dueDate(it)).toBe('2027-02-01');
  });
  it('그림 키는 모두 그려져 있다', () => {
    const art = readFileSync(join(__dirname, '..', 'Art.tsx'), 'utf8');
    for (const k of ICONS) expect(art).toMatch(new RegExp(`\\n  ${k}: \\(`));
  });
});

describe('첫 안내: 마지막으로 바꾼 때', () => {
  it('오늘·1주·1달·3달·6달 전', () => {
    expect(AGO.map((a) => a.id)).toEqual(['today', 'w1', 'm1', 'm3', 'm6']);
    expect(agoDay(T, 'today')).toBe(T);
    expect(agoDay(T, 'w1')).toBe('2026-11-29');
    expect(agoDay(T, 'm1')).toBe('2026-11-06');
    expect(agoDay('2026-05-31', 'm3')).toBe('2026-02-28');
    expect(agoDay(T, 'm6')).toBe('2026-06-06');
  });
});

describe('저장·복원·옮기기', () => {
  it('빈 값·깨진 값', () => {
    expect(restore(null, T)).toEqual({ data: emptyData(), keep: null, migrated: false });
    const r = restore('{깨짐', T);
    expect(r.data).toEqual(emptyData());
    expect(r.keep).toBe('{깨짐');
  });
  it('모르는 버전은 비우되 원본을 보관', () => {
    const raw = JSON.stringify({ v: 9, items: [{ id: 'a' }] });
    const r = restore(raw, T);
    expect(r.data.items).toHaveLength(0);
    expect(r.keep).toBe(raw);
    expect(restore('[1,2]', T).keep).toBe('[1,2]');
  });
  it('저장 → 복원 그대로(되돌림 없음)', () => {
    const d = { ...emptyData(), onboarded: true, items: [itemFromCatalog(CATALOG[0], '2026-11-01', 'a'), { ...mk({ id: 'b', name: '전기밥솥 패킹', every: 6 }), memo: '모델 AB-12 · 마트' }] };
    const r = restore(serialize(d), T);
    expect(r.data).toEqual(d);
    expect(r.keep).toBeNull();
  });
  it('v1 → v2 옮기기: 날 수 주기를 달·주·일로', () => {
    const v1 = { v: 1, items: [
      { id: 'a', name: '정수기 필터', cycleDays: 180, lastDone: '2026-10-01', catalogId: 'water-filter' },
      { id: 'b', name: '침구 세탁', cycleDays: 14, lastDone: '2026-12-01' },
      { id: 'c', name: '렌즈', cycleDays: 10, lastDone: '2026-12-02' },
    ] };
    const r = restore(JSON.stringify(v1), T);
    expect(r.migrated).toBe(true);
    expect(r.keep).toBe(JSON.stringify(v1)); // 옮기기 전 원본 보관
    expect(r.data.v).toBe(VERSION);
    expect(r.data.onboarded).toBe(true);
    expect(r.data.items.map((x) => `${x.every}${x.unit}`)).toEqual(['6month', '2week', '10day']);
    expect(r.data.items[0]).toMatchObject({ last: '2026-10-01', history: ['2026-10-01'], icon: 'purifier', zone: 'kitchen' });
    expect(migrateV1({ v: 1 }).items).toEqual([]);
  });
  it('항목 정리: 이상한 값은 고치거나 버림', () => {
    expect(cleanItem({ id: 'a', name: '   ' }, T)).toBeNull();
    expect(cleanItem({ name: '칫솔' }, T)).toBeNull();
    expect(cleanItem('x', T)).toBeNull();
    const it = cleanItem({ id: 'a', name: ' 칫솔  ', icon: 'rocket', zone: 'moon', every: 500, unit: 'month', last: '2099-01-01', history: ['2026-02-30', '2026-11-01', 'x'] }, T)!;
    expect(it).toMatchObject({ name: '칫솔', icon: 'box', zone: 'etc', every: 36, unit: 'month', last: '2026-11-01', history: ['2026-11-01'] });
    // 날짜가 하나도 없으면 오늘부터
    expect(cleanItem({ id: 'b', name: '수세미', unit: 'weird' }, T)).toMatchObject({ last: T, history: [T], unit: 'month', every: 1 });
  });
  it('같은 id·너무 많은 항목은 버리고 원본 보관', () => {
    const items = Array.from({ length: ITEMS_MAX + 5 }, (_, i) => ({ id: `i${i}`, name: `항목${i}`, last: T }));
    items.push({ id: 'i0', name: '중복', last: T });
    const raw = JSON.stringify({ v: 2, onboarded: true, items });
    const r = restore(raw, T);
    expect(r.data.items).toHaveLength(ITEMS_MAX);
    expect(r.keep).toBe(raw);
  });
  it('이름·메모 정리', () => {
    expect(cleanName('  정수기\n필터  ')).toBe('정수기 필터');
    expect(Array.from(cleanName('가'.repeat(40)))).toHaveLength(NAME_MAX);
    expect(cleanMemo('줄1\n\n\n줄2\n 줄3 ')).toBe('줄1 · 줄2 · 줄3');
    expect(cleanMemo('a'.repeat(300))).toHaveLength(MEMO_MAX);
    expect(cleanMemo(42)).toBe('');
  });
  it('저장 키·새 id', () => {
    expect(STORE_KEY).toBe('gyoche-dallyeok.data');
    expect(BACKUP_KEY).not.toBe(STORE_KEY);
    const a = newId(1_000);
    const b = newId(1_000);
    expect(a).not.toBe(b);
  });
});

describe('조사', () => {
  it('받침에 따라 을/를·이/가·으로/로', () => {
    expect(josa('칫솔', '을/를')).toBe('칫솔을');
    expect(josa('수세미', '을/를')).toBe('수세미를');
    expect(josa('정수기 필터', '이/가')).toBe('정수기 필터가');
    expect(josa('보일러 점검', '은/는')).toBe('보일러 점검은');
    expect(josa('칫솔', '으로/로')).toBe('칫솔로');
    expect(josa('필터 2', '을/를')).toBe('필터 2를');
    expect(josa('필터 3', '을/를')).toBe('필터 3을');
    expect(josa('렌즈(소프트)', '을/를')).toBe('렌즈(소프트)를');
  });
});

describe('정책·소스 검사', () => {
  const srcDir = join(__dirname, '..');
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      if (f.name === '_preview' || f.name.endsWith('.test.ts')) continue;
      const p = join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(f.name)) files.push(p);
    }
  };
  walk(srcDir);
  // 주석은 빼고 실제 코드·화면 글자만 검사
  const all = files.map((f) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '')).join('\n');
  it('광고·결제·로그인·외부 링크·서버 통신 코드가 없다', () => {
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|TossAds|IAP|appLogin|requestPayment|fetch\(|XMLHttpRequest|window\.open|<a\s/);
    expect(all).not.toMatch(/https?:\/\//);
  });
  it('건강·의학 효과를 말하지 않는다', () => {
    expect(all).not.toMatch(/세균|박테리아|곰팡이|질병|건강|감염|호흡기|의학|살균|면역/);
  });
  it('푸시·알림 권한을 쓰지 않는다', () => {
    const cfg = readFileSync(join(srcDir, '..', 'apps-in-toss.config.ts'), 'utf8');
    expect(cfg).toMatch(/permissions: \[\]/);
    expect(cfg).toMatch(/appName: 'gyoche-dallyeok'/);
    expect(all).not.toMatch(/Notification\.|requestPermission/);
  });
  it('iOS 15에서 문법 오류가 나는 정규식 뒤보기를 쓰지 않는다', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('이모지를 쓰지 않는다(그림은 코드로 그린 SVG)', () => {
    expect(all).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
