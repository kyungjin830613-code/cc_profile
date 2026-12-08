import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DAY, HOUR, MIN, addDays, agoText, atTime, clock, dateText, dayDiff, dayKey, dayLabel, dayStart, durText, hhmm, overlap, stopwatch } from './time';
import {
  breastFinish,
  breastStart,
  breastTap,
  breastTimes,
  dayEntries,
  entryText,
  justAdded,
  lastDays,
  lastOf,
  sleepFinish,
  statsFor,
  todayStats,
  type Entry,
} from './model';
import {
  BACKUP_KEY,
  MAX_BABIES,
  STORE_KEY,
  addBaby,
  addEntry,
  cleanName,
  cleanNote,
  dropEntry,
  emptyData,
  entryId,
  newId,
  prune,
  putEntry,
  removeBaby,
  restore,
  serialize,
  setRuns,
  type Data,
} from './store';
import { MAX_ENTRIES } from './limits';
import { buildEntry, draftOf, intOf, newDraft } from './draft';
import { FOOT_NOTE, summaryText } from './share';

// 기기 시간대(TZ)를 따라 만든 시각: test:tz로 LA·서울·키리티마티에서 모두 돌린다
const T = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();
const NOW = T(2026, 12, 8, 18, 20);
let n = 0;
const E = (p: Partial<Entry> & Pick<Entry, 'kind' | 'at'>): Entry => ({ id: `e${++n}`, baby: 'b1', ...p });

describe('시간 글', () => {
  it('하루 시작·다음 날', () => {
    expect(dayStart(T(2026, 12, 8, 23, 59))).toBe(T(2026, 12, 8));
    expect(addDays(T(2026, 12, 8, 13), 1)).toBe(T(2026, 12, 9));
    expect(addDays(T(2026, 12, 31, 13), 1)).toBe(T(2027, 1, 1));
    expect(addDays(T(2026, 3, 1, 5), -1)).toBe(T(2026, 2, 28));
  });
  it('날짜 열쇠·며칠 차이', () => {
    expect(dayKey(T(2026, 1, 5, 23, 59))).toBe('2026-01-05');
    expect(dayDiff(T(2026, 12, 8, 0, 1), T(2026, 12, 7, 23, 59))).toBe(1);
    expect(dayDiff(NOW, NOW)).toBe(0);
  });
  it('시계 글', () => {
    expect(clock(T(2026, 12, 8, 0, 5))).toBe('오전 12:05');
    expect(clock(T(2026, 12, 8, 12, 0))).toBe('오후 12:00');
    expect(clock(T(2026, 12, 8, 15, 7))).toBe('오후 3:07');
    expect(hhmm(T(2026, 12, 8, 3, 4))).toBe('03:04');
  });
  it('날짜·오늘/어제/그제', () => {
    expect(dateText(T(2026, 12, 8))).toBe('12월 8일 (화)');
    expect(dayLabel(T(2026, 12, 8, 1), NOW)).toBe('오늘');
    expect(dayLabel(T(2026, 12, 7, 23), NOW)).toBe('어제');
    expect(dayLabel(T(2026, 12, 6), NOW)).toBe('그제');
    expect(dayLabel(T(2026, 12, 1), NOW)).toBe('12월 1일 (화)');
  });
  it('지난 시간 글', () => {
    expect(agoText(NOW - 30 * 1000, NOW)).toBe('방금 전');
    expect(agoText(NOW - 5 * MIN, NOW)).toBe('5분 전');
    expect(agoText(NOW - 2 * HOUR - 10 * MIN, NOW)).toBe('2시간 10분 전');
    expect(agoText(NOW - 3 * HOUR, NOW)).toBe('3시간 전');
    expect(agoText(NOW - 27 * HOUR, NOW)).toBe('1일 3시간 전');
  });
  it('길이·타이머 글', () => {
    expect(durText(45 * 1000, true)).toBe('45초');
    expect(durText(45 * 1000)).toBe('0분');
    expect(durText(65 * MIN)).toBe('1시간 5분');
    expect(durText(2 * HOUR)).toBe('2시간');
    expect(stopwatch(65 * 1000)).toBe('01:05');
    expect(stopwatch(HOUR + 2 * MIN + 5000)).toBe('1:02:05');
    expect(stopwatch(-5)).toBe('00:00');
  });
  it('시각 입력 읽기', () => {
    expect(atTime(T(2026, 12, 8), '07:30')).toBe(T(2026, 12, 8, 7, 30));
    expect(atTime(T(2026, 12, 8), '7:05')).toBe(T(2026, 12, 8, 7, 5));
    expect(atTime(T(2026, 12, 8), '24:00')).toBeNull();
    expect(atTime(T(2026, 12, 8), '')).toBeNull();
  });
  it('겹치는 길이', () => {
    expect(overlap(0, 10, 5, 20)).toBe(5);
    expect(overlap(0, 10, 10, 20)).toBe(0);
  });
});

describe('모유 타이머', () => {
  const t0 = T(2026, 12, 8, 3, 0);
  it('왼쪽 시작 → 오른쪽으로 바꿈 → 끝', () => {
    let r = breastStart('L', t0);
    r = breastTap(r, 'R', t0 + 7 * MIN);
    const e = breastFinish(r, t0 + 12 * MIN, 'x1', 'b1');
    expect(e.l).toBe(7 * MIN);
    expect(e.r).toBe(5 * MIN);
    expect(e.side).toBe('R');
    expect(e.at).toBe(t0);
    expect(e.end).toBe(t0 + 12 * MIN);
  });
  it('같은 쪽을 다시 누르면 멈춤, 멈춘 동안은 안 셈', () => {
    let r = breastStart('L', t0);
    r = breastTap(r, 'L', t0 + 4 * MIN);
    expect(r.cur).toBeNull();
    expect(breastTimes(r, t0 + 30 * MIN).total).toBe(4 * MIN);
    r = breastTap(r, 'L', t0 + 30 * MIN);
    expect(breastTimes(r, t0 + 31 * MIN).l).toBe(5 * MIN);
    expect(r.last).toBe('L');
  });
  it('저장해 둔 시작 시각으로 다시 계산(앱을 닫았다 열어도 이어짐)', () => {
    const r = breastStart('R', t0);
    const back = JSON.parse(JSON.stringify(r));
    expect(breastTimes(back, t0 + 9 * MIN).r).toBe(9 * MIN);
  });
  it('자정을 넘겨도 시간이 이어짐', () => {
    const s = T(2026, 12, 7, 23, 50);
    const e = breastFinish(breastStart('L', s), T(2026, 12, 8, 0, 10), 'x2', 'b1');
    expect(e.l).toBe(20 * MIN);
  });
  it('시계가 뒤로 가도 음수가 되지 않음', () => {
    expect(breastTimes(breastStart('L', t0), t0 - MIN).total).toBe(0);
  });
});

describe('수면 타이머', () => {
  it('끝 = 지금, 24시간을 넘으면 24시간까지', () => {
    const s = T(2026, 12, 7, 22, 0);
    expect(sleepFinish({ start: s }, s + 8 * HOUR, 'x', 'b1').end).toBe(s + 8 * HOUR);
    expect(sleepFinish({ start: s }, s + 40 * HOUR, 'x', 'b1').end).toBe(s + DAY);
  });
});

describe('하루 합계', () => {
  const d0 = T(2026, 12, 8);
  const d1 = T(2026, 12, 9);
  const list: Entry[] = [
    E({ kind: 'breast', at: T(2026, 12, 8, 1), l: 10 * MIN, r: 5 * MIN, side: 'R', end: T(2026, 12, 8, 1, 15) }),
    E({ kind: 'formula', at: T(2026, 12, 8, 5), ml: 120 }),
    E({ kind: 'pumped', at: T(2026, 12, 8, 9), ml: 80 }),
    E({ kind: 'diaper', at: T(2026, 12, 8, 2), diaper: 'pee' }),
    E({ kind: 'diaper', at: T(2026, 12, 8, 6), diaper: 'poo' }),
    E({ kind: 'diaper', at: T(2026, 12, 8, 10), diaper: 'both' }),
    E({ kind: 'sleep', at: T(2026, 12, 7, 23), end: T(2026, 12, 8, 5) }),
    E({ kind: 'sleep', at: T(2026, 12, 8, 13), end: T(2026, 12, 8, 14, 30) }),
    E({ kind: 'food', at: T(2026, 12, 8, 12) }),
    E({ kind: 'bath', at: T(2026, 12, 8, 19) }),
    E({ kind: 'formula', at: T(2026, 12, 7, 22), ml: 100 }),
    E({ kind: 'formula', at: T(2026, 12, 8, 7), ml: 90, baby: 'b2' }),
  ];
  const s = statsFor(list, 'b1', d0, d1, NOW);
  it('수유 횟수·ml(그날 시작한 것만, 다른 아기 빼고)', () => {
    expect(s.feeds).toBe(3);
    expect(s.breast).toBe(1);
    expect(s.formula).toBe(1);
    expect(s.pumped).toBe(1);
    expect(s.ml).toBe(200);
    expect(s.breastMs).toBe(15 * MIN);
  });
  it('기저귀', () => {
    expect([s.diapers, s.pee, s.poo, s.both]).toEqual([3, 1, 1, 1]);
  });
  it('자정을 넘긴 잠은 겹친 만큼만(오늘 5시간 + 1시간 30분)', () => {
    expect(s.sleepMs).toBe(6.5 * HOUR);
    expect(s.sleeps).toBe(1);
    const y = statsFor(list, 'b1', T(2026, 12, 7), d0, NOW);
    expect(y.sleepMs).toBe(HOUR);
    expect(y.sleeps).toBe(1);
  });
  it('이유식·목욕', () => {
    expect([s.food, s.bath]).toEqual([1, 1]);
  });
  it('켜져 있는 수면 타이머는 지금까지 더함(자정 넘김 포함)', () => {
    const now = T(2026, 12, 9, 2, 0);
    const runs = { sleep: { start: T(2026, 12, 8, 22, 0) } };
    expect(statsFor([], 'b1', d0, d1, now, runs).sleepMs).toBe(2 * HOUR);
    expect(statsFor([], 'b1', d1, addDays(d1, 1), now, runs).sleepMs).toBe(2 * HOUR);
  });
  it('켜져 있는 모유 타이머는 수유 1회로 셈', () => {
    const runs = { breast: breastStart('L', NOW - 5 * MIN) };
    const t = todayStats([], 'b1', NOW, runs);
    expect(t.feeds).toBe(1);
    expect(t.breastMs).toBe(5 * MIN);
  });
  it('7일 막대: 오래된 날부터 7개, 마지막이 오늘', () => {
    const w = lastDays(list, 'b1', NOW);
    expect(w).toHaveLength(7);
    expect(w[6].day).toBe(d0);
    expect(w[0].day).toBe(T(2026, 12, 2));
    expect(w[5].stats.formula).toBe(1);
    expect(w[6].stats.feeds).toBe(3);
  });
  it('하루 기록 목록: 전날 시작한 잠도 보이고 최근 것부터', () => {
    const l = dayEntries(list, 'b1', d0, d1);
    expect(l[0].kind).toBe('bath');
    expect(l.some((e) => e.kind === 'sleep' && e.at < d0)).toBe(true);
    expect(l.some((e) => e.kind === 'formula' && e.at < d0)).toBe(false);
  });
  it('마지막 수유', () => {
    const f = lastOf(list, 'b1', (e) => e.kind === 'breast' || e.kind === 'formula' || e.kind === 'pumped');
    expect(f?.kind).toBe('pumped');
  });
});

describe('서머타임이 있는 날(LA 3월 8일은 23시간)', () => {
  it('하루 시작은 날짜로 계산', () => {
    const d = T(2026, 3, 8);
    expect(addDays(d, 1)).toBe(T(2026, 3, 9));
    expect(dayDiff(T(2026, 3, 9, 1), T(2026, 3, 8, 23))).toBe(1);
    const s = statsFor([E({ kind: 'sleep', at: T(2026, 3, 8, 0), end: T(2026, 3, 9, 0) })], 'b1', d, addDays(d, 1), T(2026, 3, 10));
    expect(s.sleepMs).toBe(addDays(d, 1) - d);
  });
});

describe('기록 글·연타', () => {
  it('한 줄 요약', () => {
    expect(entryText(E({ kind: 'breast', at: 1, l: 7 * MIN, r: 0 }))).toBe('모유 왼쪽 7분');
    expect(entryText(E({ kind: 'breast', at: 1, l: 20 * 1000, r: 0 }))).toBe('모유 1분 미만');
    expect(entryText(E({ kind: 'formula', at: 1, ml: 120 }))).toBe('분유 120ml');
    expect(entryText(E({ kind: 'pumped', at: 1, ml: 60 }))).toBe('유축 수유 60ml');
    expect(entryText(E({ kind: 'diaper', at: 1, diaper: 'both' }))).toBe('기저귀 둘 다');
    expect(entryText(E({ kind: 'memo', at: 1, note: '첫 웃음' }))).toBe('첫 웃음');
  });
  it('2초 안 같은 기록은 연타로 봄', () => {
    const l = [E({ kind: 'diaper', at: NOW, diaper: 'pee' })];
    expect(justAdded(l, { baby: 'b1', kind: 'diaper', diaper: 'pee', at: NOW + 500 })).toBe(true);
    expect(justAdded(l, { baby: 'b1', kind: 'diaper', diaper: 'poo', at: NOW + 500 })).toBe(false);
    expect(justAdded(l, { baby: 'b1', kind: 'diaper', diaper: 'pee', at: NOW + 3000 })).toBe(false);
    expect(justAdded(l, { baby: 'b2', kind: 'diaper', diaper: 'pee', at: NOW })).toBe(false);
  });
});

describe('저장·복원', () => {
  const sample = (): Data => {
    let d = emptyData();
    d = { ...d, babies: [{ id: 'b1', name: '콩이' }] };
    d = addEntry(d, E({ kind: 'formula', at: NOW - HOUR, ml: 120 }), NOW);
    d = setRuns(d, 'b1', { sleep: { start: NOW - 10 * MIN }, breast: breastStart('L', NOW - 3 * MIN) });
    return d;
  };
  it('저장 키 이름', () => {
    expect(STORE_KEY).toBe('agi-haru-girok.v1');
    expect(BACKUP_KEY).toBe('agi-haru-girok.backup');
  });
  it('저장 → 복원이 같음(타이머 포함)', () => {
    const d = sample();
    const r = restore(serialize(d), NOW);
    expect(r.keep).toBeNull();
    expect(r.data).toEqual(d);
  });
  it('빈 값은 처음 상태', () => {
    const r = restore(null, NOW);
    expect(r.data.babies).toEqual([{ id: 'b1', name: '아기' }]);
    expect(r.keep).toBeNull();
  });
  it('깨진 값·배열·모르는 버전은 원본을 backup으로', () => {
    for (const raw of ['{broken', '[1,2]', '"x"', JSON.stringify({ v: 9, babies: [] })]) {
      const r = restore(raw, NOW);
      expect(r.keep).toBe(raw);
      expect(r.data.entries).toEqual([]);
    }
  });
  it('v0(entries만) → v1로 옮기고 원본은 backup', () => {
    const raw = JSON.stringify({ name: '두부', entries: [{ id: 'a1', kind: 'diaper', at: NOW - HOUR, diaper: 'poo' }, { id: 'a2', kind: 'nope', at: NOW }] });
    const r = restore(raw, NOW);
    expect(r.migrated).toBe(true);
    expect(r.keep).toBe(raw);
    expect(r.data.babies[0].name).toBe('두부');
    expect(r.data.entries).toEqual([{ id: 'a1', baby: 'b1', kind: 'diaper', at: NOW - HOUR, diaper: 'poo' }]);
  });
  it('이상한 칸은 고치거나 뺌', () => {
    const raw = JSON.stringify({
      v: 1,
      babies: [{ id: 'b1', name: '' }, { id: 'b1', name: '중복' }, { id: 'B!', name: 'x' }, { id: 'b2', name: '쌍둥이동생이름이너무길어요' }, { id: 'b3' }, { id: 'b4' }],
      cur: 'zz',
      entries: [
        { id: 'e1', baby: 'b1', kind: 'formula', at: NOW, ml: 5000 },
        { id: 'e1', baby: 'b1', kind: 'formula', at: NOW, ml: 10 },
        { id: 'e2', baby: 'b9', kind: 'bath', at: NOW },
        { id: 'e3', baby: 'b1', kind: 'formula', at: NOW, ml: -3 },
        { id: 'e4', baby: 'b1', kind: 'sleep', at: NOW, end: NOW - 5 },
        { id: 'e5', baby: 'b1', kind: 'memo', at: NOW, note: '  ' },
        { id: 'e6', baby: 'b1', kind: 'breast', at: NOW, l: 60000, r: 'x' },
        { id: 'e7', baby: 'b1', kind: 'diaper', at: 'x' },
      ],
      runs: { b1: { sleep: { start: 'x' }, breast: { start: NOW, cur: 'L', curStart: null } }, b9: { sleep: { start: NOW } } },
      prefs: { theme: 'neon', formulaMl: 0 },
    });
    const r = restore(raw, NOW);
    expect(r.data.babies.map((b) => b.id)).toEqual(['b1', 'b2', 'b3']);
    expect(r.data.babies[0].name).toBe('아기');
    expect(r.data.babies[1].name).toBe('쌍둥이동생이름이');
    expect(r.data.cur).toBe('b1');
    expect(r.data.entries.map((e) => e.id)).toEqual(['e1', 'e4', 'e6']);
    expect(r.data.entries[0].ml).toBe(999);
    expect(r.data.entries[1].end).toBe(NOW);
    expect(r.data.entries[2]).toMatchObject({ l: 60000, r: 0, side: 'L' });
    expect(r.data.runs).toEqual({ b1: { breast: { start: NOW, cur: null, curStart: null, l: 0, r: 0, last: 'L' } } });
    expect(r.data.prefs).toEqual({ theme: 'auto', formulaMl: 100, pumpedMl: 80 });
  });
  it('90일보다 오래된 기록은 정리', () => {
    const old = E({ kind: 'bath', at: NOW - 100 * DAY });
    const edge = E({ kind: 'bath', at: addDays(NOW, -89) + HOUR });
    const kept = prune([old, edge], NOW);
    expect(kept).toEqual([edge]);
    const r = restore(serialize({ ...emptyData(), entries: [old, edge] }), NOW);
    expect(r.data.entries).toHaveLength(1);
  });
  it(`최대 ${MAX_ENTRIES}개(최근 것 남김)`, () => {
    const many = Array.from({ length: MAX_ENTRIES + 50 }, (_, i) => E({ kind: 'diaper', at: NOW - i * MIN, diaper: 'pee' }));
    const kept = prune(many, NOW);
    expect(kept).toHaveLength(MAX_ENTRIES);
    expect(kept[0].at).toBe(NOW);
  });
  it('정리할 게 없으면 같은 배열', () => {
    const l = [E({ kind: 'bath', at: NOW })];
    expect(prune(l, NOW)).toBe(l);
  });
  it('기록 더하기·바꾸기·지우기', () => {
    let d = emptyData();
    const e = E({ kind: 'formula', at: NOW, ml: 100 });
    d = addEntry(d, e, NOW);
    d = putEntry(d, { ...e, ml: 140 });
    expect(d.entries[0].ml).toBe(140);
    d = dropEntry(d, e.id);
    expect(d.entries).toEqual([]);
  });
  it('타이머 비우면 그 아기 칸을 지움', () => {
    const d = setRuns(setRuns(emptyData(), 'b1', { sleep: { start: NOW } }), 'b1', {});
    expect(d.runs).toEqual({});
  });
  it('기록 id는 같은 순간에도 겹치지 않음', () => {
    const used: { id: string }[] = [];
    for (let i = 0; i < 50; i++) used.push({ id: entryId(NOW, used) });
    expect(new Set(used.map((x) => x.id)).size).toBe(50);
    for (const u of used) expect(u.id).toMatch(/^[a-z][a-z0-9]{0,23}$/);
  });
  it('이름·메모 다듬기', () => {
    expect(cleanName('  콩이\n')).toBe('콩이');
    expect(cleanName('가나다라마바사아자차')).toBe('가나다라마바사아');
    expect(cleanNote('a\nb')).toBe('a b');
    expect(Array.from(cleanNote('가'.repeat(80)))).toHaveLength(60);
    expect(newId('b', ['b1', 'b3'])).toBe('b2');
  });
});

describe('여러 아기(쌍둥이)', () => {
  it(`최대 ${MAX_BABIES}명, 더하면 그 아기로 바뀜`, () => {
    let d = emptyData();
    d = addBaby(d, '두부');
    expect(d.cur).toBe('b2');
    d = addBaby(d, '');
    expect(d.babies[2].name).toBe('아기3');
    expect(addBaby(d, '넷째')).toBe(d);
  });
  it('빼면 그 아기 기록·타이머도 빠지고 한 명은 남음', () => {
    let d = addBaby(emptyData(), '두부');
    d = addEntry(d, E({ kind: 'bath', at: NOW, baby: 'b2' }), NOW);
    d = addEntry(d, E({ kind: 'bath', at: NOW, baby: 'b1' }), NOW);
    d = setRuns(d, 'b2', { sleep: { start: NOW } });
    d = removeBaby(d, 'b2');
    expect(d.babies.map((b) => b.id)).toEqual(['b1']);
    expect(d.cur).toBe('b1');
    expect(d.entries).toHaveLength(1);
    expect(d.runs).toEqual({});
    expect(removeBaby(d, 'b1')).toBe(d);
  });
  it('아기마다 타이머가 따로', () => {
    let d = addBaby(emptyData(), '두부');
    d = setRuns(d, 'b1', { sleep: { start: NOW } });
    d = setRuns(d, 'b2', { breast: breastStart('R', NOW) });
    expect(Object.keys(d.runs)).toEqual(['b1', 'b2']);
    expect(d.runs.b1.breast).toBeUndefined();
  });
});

describe('지난 시간으로 넣기·고치기', () => {
  it('분유: 숫자 확인', () => {
    const d = newDraft('formula', 'n1', NOW, 120);
    expect(buildEntry(d, 'b1', NOW)).toMatchObject({ ok: true, entry: { ml: 120, at: dayStart(NOW) + 18 * HOUR + 20 * MIN } });
    expect(buildEntry({ ...d, ml: '0' }, 'b1', NOW).ok).toBe(false);
    expect(buildEntry({ ...d, ml: '1000' }, 'b1', NOW).ok).toBe(false);
    expect(buildEntry({ ...d, ml: '１２０' }, 'b1', NOW)).toMatchObject({ ok: true, entry: { ml: 120 } });
  });
  it('미래 시각은 받지 않음, 어제로 바꾸면 됨', () => {
    const d = { ...newDraft('bath', 'n2', NOW), time: '23:00' };
    const r = buildEntry(d, 'b1', NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('아직 오지 않은');
    expect(buildEntry({ ...d, day: addDays(NOW, -1) }, 'b1', NOW)).toMatchObject({ ok: true, entry: { at: T(2026, 12, 7, 23) } });
  });
  it('수면: 깬 시각이 더 이르면 다음 날 아침', () => {
    const d = { ...newDraft('sleep', 'n3', NOW), day: addDays(NOW, -1), time: '22:30', endTime: '05:10' };
    const r = buildEntry(d, 'b1', NOW);
    expect(r).toMatchObject({ ok: true, entry: { at: T(2026, 12, 7, 22, 30), end: T(2026, 12, 8, 5, 10) } });
  });
  it('수면: 깬 시각이 미래면 안내', () => {
    const d = { ...newDraft('sleep', 'n4', NOW), time: '17:00', endTime: '19:00' };
    expect(buildEntry(d, 'b1', NOW).ok).toBe(false);
  });
  it('새 수면 칸은 1시간 전 ~ 지금(자정 직후면 어제 시작)', () => {
    const t = T(2026, 12, 8, 0, 20);
    const d = newDraft('sleep', 'n5', t);
    expect(d.day).toBe(T(2026, 12, 7));
    expect(buildEntry(d, 'b1', t)).toMatchObject({ ok: true, entry: { at: T(2026, 12, 7, 23, 20), end: t } });
  });
  it('모유: 분 입력, 한쪽만이면 그쪽이 마지막', () => {
    const d = { ...newDraft('breast', 'n6', NOW), lMin: '0', rMin: '12' };
    expect(buildEntry(d, 'b1', NOW)).toMatchObject({ ok: true, entry: { l: 0, r: 12 * MIN, side: 'R' } });
    expect(buildEntry({ ...d, rMin: '0' }, 'b1', NOW).ok).toBe(false);
    expect(buildEntry({ ...d, rMin: '200' }, 'b1', NOW).ok).toBe(false);
  });
  it('고치기: 분이 그대로면 초 단위 값을 지킴', () => {
    const e = E({ kind: 'breast', at: NOW - HOUR, l: 7 * MIN + 20 * 1000, r: 3 * MIN, side: 'L', end: NOW - HOUR + 15 * MIN });
    const d = draftOf(e);
    expect(d.lMin).toBe('7');
    const r = buildEntry(d, 'b1', NOW);
    expect(r).toMatchObject({ ok: true, entry: { l: e.l, r: e.r, end: e.end } });
    const r2 = buildEntry({ ...d, lMin: '9' }, 'b1', NOW);
    expect(r2).toMatchObject({ ok: true, entry: { l: 9 * MIN } });
  });
  it('시각을 그대로 두면 초까지 지켜 같은 분 기록 순서가 그대로', () => {
    const t = NOW + 37 * 1000;
    expect(buildEntry(newDraft('formula', 'n8', t), 'b1', t)).toMatchObject({ ok: true, entry: { at: t } });
    const moved = { ...newDraft('formula', 'n9', t), time: '18:10' };
    expect(buildEntry(moved, 'b1', t)).toMatchObject({ ok: true, entry: { at: T(2026, 12, 8, 18, 10) } });
    const e = E({ kind: 'sleep', at: NOW - HOUR + 5000, end: NOW - 7000 });
    expect(buildEntry(draftOf(e), 'b1', NOW)).toMatchObject({ ok: true, entry: { at: e.at, end: e.end } });
  });
  it('메모는 글이 있어야 함', () => {
    const d = newDraft('memo', 'n7', NOW);
    expect(buildEntry(d, 'b1', NOW).ok).toBe(false);
    expect(buildEntry({ ...d, note: ' 첫 뒤집기 ' }, 'b1', NOW)).toMatchObject({ ok: true, entry: { note: '첫 뒤집기' } });
  });
  it('숫자 읽기', () => {
    expect(intOf('12')).toBe(12);
    expect(intOf('1,200')).toBe(1200);
    expect(intOf('-1')).toBeNull();
    expect(intOf('')).toBeNull();
  });
});

describe('오늘 요약 글', () => {
  it('횟수·양·마지막 수유·수면, 평가하는 말 없음', () => {
    const list = [
      E({ kind: 'breast', at: T(2026, 12, 8, 14), l: 8 * MIN, r: 6 * MIN, side: 'L', end: T(2026, 12, 8, 14, 20) }),
      E({ kind: 'formula', at: T(2026, 12, 8, 9), ml: 120 }),
      E({ kind: 'diaper', at: T(2026, 12, 8, 10), diaper: 'pee' }),
      E({ kind: 'sleep', at: T(2026, 12, 8, 1), end: T(2026, 12, 8, 6) }),
    ];
    const t = summaryText(list, 'b1', '콩이', NOW);
    expect(t.split('\n')[0]).toBe('콩이 12월 8일 (화) 기록 (오후 6:20 기준)');
    expect(t).toContain('수유 2회 (모유 1회 · 분유 1회)');
    expect(t).toContain('분유·유축 합계 120ml');
    expect(t).toContain('마지막 수유 오후 2:00 · 모유 왼쪽');
    expect(t).toContain('기저귀 1회 (소변 1)');
    expect(t).toContain('수면 합계 5시간');
    expect(t).toContain('— 아기 하루 기록');
  });
  it('켜진 타이머와 링크', () => {
    const t = summaryText([], 'b1', '콩이', NOW, { sleep: { start: NOW - HOUR }, breast: breastStart('R', NOW - 2 * MIN) }, 'https://x');
    expect(t).toContain('지금 수유 중 (오후 6:18 시작, 오른쪽)');
    expect(t).toContain('(오후 5:20부터 자는 중)');
    expect(t.endsWith('https://x')).toBe(true);
  });
});

describe('정책·호환 점검(소스 검사)', () => {
  const files = (dir: string): [string, string][] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '_preview' ? [] : files(join(dir, e.name))) : /\.(tsx?|css)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [[e.name, readFileSync(join(dir, e.name), 'utf8')] as [string, string]] : []));
  const src = files(join(__dirname, '..'));
  const html = readFileSync(join(__dirname, '../../index.html'), 'utf8');
  const all = src.map(([, s]) => s).join('\n') + html;
  it('의료·건강 판단 말 없음(정상·비정상·권장·부족·진단·치료·질병·발달 지연 등)', () => {
    expect(all).not.toMatch(/정상|비정상|권장|부족|진단|치료|질병|발달 ?지연|발열|체온|백분위|성장 ?곡선|적정|과다|위험해|평균보다/);
  });
  it('수유량 추천 말 없음', () => {
    expect(all).not.toMatch(/먹여야|먹이세요|하루 ?권|필요량|적당량|목표량|추천/);
  });
  it('안내 문구: 기록용 도구 + 소아청소년과', () => {
    expect(FOOT_NOTE).toBe('기록용 도구예요. 아기 건강이 걱정되면 소아청소년과에 문의하세요.');
    expect(all).toContain('FOOT_NOTE');
  });
  it('서버 전송·광고·결제·로그인·알림 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(\s*['"`]http|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|showAdMob|TossAds|IAP\.|createOneTimePurchaseOrder|appLogin|getUserKeyForGame|requestNotification|Notification\./);
  });
  it('외부 링크 없음', () => {
    expect(all).not.toMatch(/href=["']https?:|window\.open\(|openURL/);
  });
  it('iOS 16.3 이하에서 하얀 화면을 만드는 정규식 뒤보기 없음', () => {
    expect(all).not.toMatch(/\(\?<[=!]/);
  });
  it('appName이 config·package·toss.ts에서 같고 권한 없음', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'agi-haru-girok'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('agi-haru-girok');
    expect(pkg.version).toBe('0.1.0');
    expect(all).toContain("APP_NAME = 'agi-haru-girok'");
  });
  it('빌드 대상이 iOS 15(safari15)', () => {
    expect(readFileSync(join(__dirname, '../../vite.config.ts'), 'utf8')).toContain("'safari15'");
  });
  it('표시 이름 10자 이내', () => {
    expect(Array.from('아기 하루 기록').length).toBeLessThanOrEqual(10);
    expect(html).toContain('<title>아기 하루 기록</title>');
  });
});
