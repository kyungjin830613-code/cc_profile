import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { addDays, dayOfYear, daysBetween, daysInYear, isDay, kstDay, lastDays, monthGrid, msToMidnight, prettyDay, shiftMonth } from './dates';
import {
  EARLY_DAYS,
  checkBook,
  cleanText,
  dayTotals,
  finishBook,
  finishedIn,
  focusYear,
  heatLevel,
  hueOf,
  makeBook,
  makeLog,
  monthSummary,
  paceLine,
  paceOf,
  pagesDone,
  planYear,
  progressOf,
  reopenBook,
  shareMessage,
  shareYears,
  spineHeight,
  streakLine,
  streakOf,
  toInt,
  yearStats,
  type Book,
  type Log,
} from './reading';
import { BACKUP_KEY, STORE_KEY, emptyData, restore, serialize, type Data } from './store';
import { CARD_W, SHELF_MODES, SHELF_X, SHELF_W, cardTexts, inkOn, shelfLayout, spineChars, SPINES } from './shareCard';

const book = (id: string, over: Partial<Book> = {}): Book => ({
  id,
  title: `책 ${id}`,
  author: '',
  pages: null,
  startPage: 0,
  status: 'reading',
  added: '2027-01-01',
  finished: null,
  rating: null,
  memo: '',
  hue: 0,
  ...over,
});
let seq = 0;
const log = (bookId: string, day: string, pages = 10, minutes = 0): Log => ({ id: `l-${seq++}`, day, bookId, pages, minutes, at: seq });
const done = (id: string, finished: string, over: Partial<Book> = {}) => book(id, { status: 'done', finished, ...over });

describe('KST 날짜', () => {
  it('UTC 15:00 = 다음 날 0시(KST)', () => {
    expect(kstDay(Date.UTC(2026, 11, 31, 14, 59, 59))).toBe('2026-12-31');
    expect(kstDay(Date.UTC(2026, 11, 31, 15, 0, 0))).toBe('2027-01-01');
  });
  it('기기 시간대(TZ)와 상관없이 같은 값', () => {
    const ms = Date.parse('2027-03-01T00:30:00+09:00');
    expect(kstDay(ms)).toBe('2027-03-01');
    expect(msToMidnight(Date.parse('2027-03-01T23:59:00+09:00'))).toBe(60_000);
  });
  it('날짜 계산', () => {
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(dayOfYear('2027-01-01')).toBe(1);
    expect(dayOfYear('2027-12-31')).toBe(365);
    expect(dayOfYear('2028-12-31')).toBe(366);
    expect(daysInYear(2028)).toBe(366);
    expect(isDay('2027-02-29')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(prettyDay('2027-01-01')).toBe('1월 1일(금)');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(lastDays('2027-01-02', 3)).toEqual(['2026-12-31', '2027-01-01', '2027-01-02']);
  });
  it('달력 칸: 2027년 1월은 금요일 시작, 7의 배수', () => {
    const g = monthGrid('2027-01');
    expect(g.slice(0, 6)).toEqual([null, null, null, null, null, '2027-01-01']);
    expect(g.length % 7).toBe(0);
    expect(g.filter(Boolean)).toHaveLength(31);
  });
});

describe('입력 정리', () => {
  it('cleanText: 줄바꿈·겹친 띄어쓰기·길이', () => {
    expect(cleanText('  작별\n하지   않는다 ', 40)).toBe('작별 하지 않는다');
    expect(cleanText('가'.repeat(50), 40)).toHaveLength(40);
  });
  it('toInt', () => {
    expect(toInt('1,200', 1, 5000)).toBe(1200);
    expect(toInt('0', 1, 10)).toBeNull();
    expect(toInt('12a', 1, 100)).toBeNull();
    expect(toInt('-3', 0, 100)).toBeNull();
  });
  it('checkBook: 제목 필수, 쪽수 범위, 이미 읽은 쪽 ≤ 전체, 같은 책 막기', () => {
    expect(checkBook({ title: ' ', author: '', pages: '', startPage: '' }, []).ok).toBe(false);
    expect(checkBook({ title: '책', author: '', pages: '0', startPage: '' }, []).ok).toBe(false);
    expect(checkBook({ title: '책', author: '', pages: '100', startPage: '120' }, []).ok).toBe(false);
    const ok = checkBook({ title: '데미안', author: '헤세', pages: '240', startPage: '30' }, []);
    expect(ok).toEqual({ ok: true, title: '데미안', author: '헤세', pages: 240, startPage: 30 });
    const b = book('b-1', { title: '데미안', author: '헤세' });
    expect(checkBook({ title: '데 미안', author: '헤세', pages: '', startPage: '' }, [b]).ok).toBe(false);
    // 자기 자신은 고칠 수 있고, 다 읽은 같은 책은 다시 읽기로 넣을 수 있다
    expect(checkBook({ title: '데미안', author: '헤세', pages: '', startPage: '' }, [b], 'b-1').ok).toBe(true);
    expect(checkBook({ title: '데미안', author: '헤세', pages: '', startPage: '' }, [{ ...b, status: 'done', finished: '2026-05-01' }]).ok).toBe(true);
  });
  it('makeBook: 책등 색은 id로 늘 같다', () => {
    const c = checkBook({ title: '책', author: '', pages: '', startPage: '' }, []);
    if (!c.ok) throw new Error();
    const a = makeBook(c, 'b-xyz', '2027-01-03');
    expect(a.hue).toBe(hueOf('b-xyz'));
    expect(a.hue).toBeGreaterThanOrEqual(0);
    expect(a.hue).toBeLessThan(SPINES.length);
    expect(a.status).toBe('reading');
  });
});

describe('기록과 진행률', () => {
  const b = book('b-p', { pages: 100, startPage: 20 });
  it('쪽 더하기, 진행률', () => {
    const logs = [log('b-p', '2027-01-02', 30)];
    expect(pagesDone(b, logs)).toBe(50);
    expect(progressOf(b, logs)).toBe(0.5);
    expect(progressOf(book('b-q'), [])).toBeNull();
    expect(progressOf(done('b-d', '2027-01-02'), [])).toBe(1);
  });
  it('남은 쪽까지만 기록하고 끝에 닿으면 reachedEnd', () => {
    const logs = [log('b-p', '2027-01-02', 70)];
    const r = makeLog(b, logs, { kind: 'pages', n: 50 }, '2027-01-03', 1, 'l-a');
    expect(r.ok && r.log.pages).toBe(10);
    expect(r.ok && r.reachedEnd).toBe(true);
    const r2 = makeLog(b, [...logs, log('b-p', '2027-01-03', 10)], { kind: 'pages', n: 5 }, '2027-01-03', 1, 'l-b');
    expect(r2.ok).toBe(false);
  });
  it('몇 쪽까지 읽었나(toPage)', () => {
    const r = makeLog(b, [], { kind: 'toPage', n: 45 }, '2027-01-03', 1, 'l-c');
    expect(r.ok && r.log.pages).toBe(25);
    expect(makeLog(b, [], { kind: 'toPage', n: 20 }, '2027-01-03', 1, 'l-d').ok).toBe(false);
    expect(makeLog(b, [], { kind: 'toPage', n: 101 }, '2027-01-03', 1, 'l-e').ok).toBe(false);
  });
  it('시간 기록은 쪽에 영향 없음, 범위 검사', () => {
    const r = makeLog(b, [], { kind: 'minutes', n: 30 }, '2027-01-03', 1, 'l-f');
    expect(r.ok && r.log).toMatchObject({ pages: 0, minutes: 30 });
    expect(makeLog(b, [], { kind: 'minutes', n: 0 }, '2027-01-03', 1, 'l-g').ok).toBe(false);
    expect(makeLog(b, [], { kind: 'minutes', n: 601 }, '2027-01-03', 1, 'l-h').ok).toBe(false);
  });
  it('쪽수 모르는 책은 끝 없이 쌓인다', () => {
    const nb = book('b-n');
    const r = makeLog(nb, [log('b-n', '2027-01-01', 500)], { kind: 'pages', n: 40 }, '2027-01-02', 1, 'l-i');
    expect(r.ok && r.log.pages).toBe(40);
    expect(r.ok && r.reachedEnd).toBe(false);
  });
  it('다 읽은 책엔 기록 못 함, 다 읽기·다시 읽기', () => {
    expect(makeLog(done('b-x', '2027-01-01'), [], { kind: 'pages', n: 1 }, '2027-01-02', 1, 'l-j').ok).toBe(false);
    const f = finishBook(b, 4, '  좋았다\n정말 ', '2027-02-01');
    expect(f).toMatchObject({ status: 'done', finished: '2027-02-01', rating: 4, memo: '좋았다 정말' });
    expect(finishBook(b, 9, '', '2027-02-01').rating).toBeNull();
    // 다 읽은 날은 별점을 고쳐도 그대로
    expect(finishBook(f, 5, '', '2027-03-01').finished).toBe('2027-02-01');
    const r = reopenBook(f);
    expect(r).toMatchObject({ status: 'reading', finished: null, rating: 4 });
  });
});

describe('연속 독서(KST)', () => {
  const t = '2027-01-10';
  it('오늘까지 3일 연속', () => {
    const logs = ['2027-01-08', '2027-01-09', '2027-01-10'].map((d) => log('b', d));
    expect(streakOf(logs, t)).toEqual({ current: 3, best: 3, today: true });
  });
  it('오늘 아직 안 읽어도 어제까지 이어졌으면 유지', () => {
    const logs = ['2027-01-08', '2027-01-09'].map((d) => log('b', d));
    const s = streakOf(logs, t);
    expect(s).toEqual({ current: 2, best: 2, today: false });
    expect(streakLine(s)).toBe('2일 이어 읽는 중 · 오늘 읽으면 3일');
  });
  it('하루 빠지면 끊김, 최고 기록은 남음', () => {
    const logs = ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-08'].map((d) => log('b', d));
    const s = streakOf(logs, t);
    expect(s).toEqual({ current: 0, best: 4, today: false });
    expect(streakLine(s)).toBe('오늘 다시 시작해요 · 최고 4일');
  });
  it('해를 넘겨도 이어짐, 같은 날 여러 번은 하루', () => {
    const logs = [log('a', '2026-12-31'), log('b', '2027-01-01'), log('a', '2027-01-01')];
    expect(streakOf(logs, '2027-01-01').current).toBe(2);
  });
  it('기록 없음', () => {
    expect(streakLine(streakOf([], t))).toBe('오늘 첫 기록을 남겨 봐요');
    expect(streakLine({ current: 1, best: 1, today: true })).toBe('오늘 읽었어요');
    expect(streakLine({ current: 5, best: 9, today: true })).toBe('5일째 이어 읽고 있어요');
  });
  it('UTC 자정 근처 기록이 KST 날짜로 들어간다', () => {
    // 한국 1월 2일 오전 8시 = UTC 1월 1일 23시
    const day = kstDay(Date.UTC(2027, 0, 1, 23, 0));
    expect(day).toBe('2027-01-02');
    expect(streakOf([log('b', '2027-01-01'), log('b', day)], '2027-01-02').current).toBe(2);
  });
});

describe('달력 요약', () => {
  it('dayTotals·heatLevel·monthSummary', () => {
    const logs = [log('a', '2027-01-03', 15), log('b', '2027-01-03', 0, 40), log('a', '2027-01-04', 60), log('a', '2027-02-01', 5)];
    const t = dayTotals(logs);
    expect(t.get('2027-01-03')).toEqual({ pages: 15, minutes: 40, books: 2 });
    expect(heatLevel(t.get('2027-01-03'))).toBe(2);
    expect(heatLevel(t.get('2027-01-04'))).toBe(3);
    expect(heatLevel(t.get('2027-02-01'))).toBe(1);
    expect(heatLevel(undefined)).toBe(0);
    const books = [done('a', '2027-01-20'), done('b', '2027-02-02')];
    expect(monthSummary(logs, books, '2027-01')).toEqual({ days: 2, pages: 75, minutes: 40, finished: 1 });
  });
});

describe('올해 목표와 속도', () => {
  const goals = { '2027': 24 };
  it('focusYear·planYear: 12월에 내년 목표를 세우면 내년을 보여 준다', () => {
    expect(planYear('2026-12-05')).toBe(2027);
    expect(planYear('2027-01-01')).toBe(2027);
    expect(focusYear('2026-12-05', goals)).toBe(2027);
    expect(focusYear('2026-12-05', {})).toBe(2026);
    expect(focusYear('2026-11-30', goals)).toBe(2026);
    expect(focusYear('2027-01-01', goals)).toBe(2027);
  });
  it('12월(미리 보기): 1월 1일까지 남은 날', () => {
    const p = paceOf([], [], goals, '2026-12-05');
    expect(p).toMatchObject({ kind: 'before', year: 2027, goal: 24, daysLeft: 27, perMonth: 2 });
    expect(paceLine(p)).toBe('1월 1일부터 세어요 · 한 달에 2권이면 돼요');
    expect(paceOf([], [], goals, '2026-12-31')).toMatchObject({ daysLeft: 1 });
  });
  it('12월에 다 읽은 책은 그해(2026) 책장', () => {
    const books = [done('a', '2026-12-20')];
    expect(finishedIn(books, 2026)).toHaveLength(1);
    expect(paceOf(books, [], goals, '2026-12-21')).toMatchObject({ kind: 'before' });
    expect(paceOf(books, [], goals, '2027-01-01', 2027)).toMatchObject({ kind: 'early', finished: 0 });
  });
  it('첫 2주는 예측 대신 한 달에 몇 권', () => {
    const p = paceOf([done('a', '2027-01-05')], [], goals, `2027-01-${String(EARLY_DAYS - 1).padStart(2, '0')}`);
    expect(p.kind).toBe('early');
    expect(paceLine(p)).toBe('한 달에 2권이면 24권이에요');
  });
  it('이 속도면 12월까지 N권: 7월 2일(183일째)에 12권 → 23권, 목표와 비슷', () => {
    const books = Array.from({ length: 12 }, (_, i) => done(`d${i}`, '2027-03-01'));
    const p = paceOf(books, [], goals, '2027-07-02');
    expect(p.kind).toBe('track');
    if (p.kind !== 'track') return;
    expect(p.projected).toBe(23);
    expect(p.status).toBe('on');
    expect(paceLine(p)).toBe('이 속도면 12월까지 23권 · 딱 맞게 가고 있어요');
  });
  it('읽는 중인 책 진행률도 조금 반영', () => {
    const books = [...Array.from({ length: 12 }, (_, i) => done(`d${i}`, '2027-03-01')), book('r', { pages: 100 })];
    const p = paceOf(books, [log('r', '2027-07-01', 50)], goals, '2027-07-02');
    expect(p.kind === 'track' && p.projected).toBe(24);
  });
  it('뒤처지면 남은 달 동안 한 달에 몇 권', () => {
    const books = Array.from({ length: 3 }, (_, i) => done(`d${i}`, '2027-02-01'));
    const p = paceOf(books, [], goals, '2027-07-02');
    expect(p).toMatchObject({ kind: 'track', status: 'behind', projected: 5 });
    if (p.kind !== 'track') return;
    // 남은 21권 / 남은 약 6.05달
    expect(p.perMonth).toBeCloseTo(3.5, 1);
    expect(paceLine(p)).toContain('한 달에 3.5권이면 따라잡아요');
  });
  it('앞서면 ahead, 다 이루면 reached', () => {
    const ahead = paceOf(Array.from({ length: 6 }, (_, i) => done(`d${i}`, '2027-02-01')), [], { '2027': 12 }, '2027-03-01');
    expect(ahead).toMatchObject({ kind: 'track', status: 'ahead' });
    const reached = paceOf(Array.from({ length: 13 }, (_, i) => done(`d${i}`, '2027-02-01')), [], { '2027': 12 }, '2027-08-01');
    expect(reached).toMatchObject({ kind: 'reached', finished: 13 });
    expect(paceLine(reached)).toBe('목표보다 1권 더 읽었어요');
  });
  it('목표 없음', () => {
    expect(paceOf([done('a', '2027-02-01')], [], {}, '2027-03-01')).toEqual({ kind: 'nogoal', year: 2027, finished: 1 });
  });
  it('기기 시간대 영향 없음: 같은 KST 날짜면 같은 결과', () => {
    const ms = Date.UTC(2027, 6, 1, 15, 30); // KST 7월 2일 0시 30분
    expect(kstDay(ms)).toBe('2027-07-02');
  });
});

describe('공유', () => {
  it('yearStats·shareMessage: 제목은 글에 넣지 않음', () => {
    const books = [done('a', '2027-02-01', { rating: 3, title: '비밀책' }), done('b', '2027-03-01', { rating: 5, title: '최고책' }), done('c', '2026-12-01')];
    const logs = [log('a', '2027-01-05', 100), log('b', '2027-02-05', 50, 20), log('c', '2026-12-01', 30)];
    const s = yearStats(books, logs, { '2027': 10 }, 2027);
    expect(s).toMatchObject({ year: 2027, count: 2, pages: 150, days: 2, goal: 10 });
    expect(s.best?.title).toBe('최고책');
    const m = shareMessage(s);
    expect(m).toContain('2027년 나의 책장: 2권 읽었어요 (목표 10권)');
    expect(m).not.toContain('비밀책');
    expect(cardTexts(s).sub).toBe('목표 10권 중 2권 읽었어요');
    expect(cardTexts({ ...s, goal: 2 }).sub).toBe('목표 2권을 이뤘어요');
    expect(cardTexts({ ...s, goal: 0 }).sub).toBe('2권을 끝까지 읽었어요');
    expect(shareYears(books)).toEqual([2027, 2026]);
  });
  it('책장 배치: 책장 안, 줄 넘김, 넘치면 +n권', () => {
    const few = shelfLayout([book('a', { pages: 300 }), book('b')]);
    expect(few.spines).toHaveLength(2);
    expect(few.more).toBe(0);
    expect(few.plant).not.toBeNull();
    const many = shelfLayout(Array.from({ length: 120 }, (_, i) => book(`m${i}`, { pages: 200 + i * 7 })));
    expect(many.more).toBeGreaterThan(0);
    expect(many.spines.length + many.more).toBe(120);
    for (const s of many.spines) {
      expect(s.x).toBeGreaterThanOrEqual(SHELF_X);
      expect(s.x + s.w).toBeLessThanOrEqual(SHELF_X + SHELF_W);
      expect(s.row).toBeLessThan(many.rows);
    }
    expect(many.rows).toBe(SHELF_MODES[SHELF_MODES.length - 1].rows);
    expect(new Set(many.spines.map((s) => s.row)).size).toBe(many.rows);
    // 적으면 큰 책등 2칸, 30권 안팎이면 작은 책등으로 다 들어간다
    expect(few.rows).toBe(2);
    const mid = shelfLayout(Array.from({ length: 30 }, (_, i) => book(`k${i}`, { pages: 250 })));
    expect(mid.more).toBe(0);
    expect(mid.rows).toBeGreaterThan(2);
    expect(SHELF_X + SHELF_W).toBeLessThanOrEqual(CARD_W);
  });
  it('세로 책등 글자 자르기', () => {
    expect(spineChars('데미안', 200, 24)).toEqual(['데', '미', '안']);
    const c = spineChars('아주아주긴제목의책이름입니다정말로', 150, 24);
    expect(c[c.length - 1]).toBe('…');
    expect(c.length).toBeLessThanOrEqual(Math.floor((150 - 44) / (24 * 1.06)));
  });
  it('책등 글자 색은 바탕과 대비', () => {
    expect(inkOn('#d4943f')).toBe('#2a1f16');
    expect(inkOn('#3d4f7c')).toBe('#fffaf2');
    expect(spineHeight(null)).toBe(0.8);
    expect(spineHeight(5000)).toBe(1);
  });
});

describe('저장·복원', () => {
  const full: Data = {
    v: 1,
    goals: { '2027': 24 },
    books: [book('b-1', { pages: 200, startPage: 10, hue: 3 }), done('b-2', '2027-02-01', { rating: 5, memo: '좋았다' })],
    logs: [log('b-1', '2027-01-02', 20), log('b-2', '2027-01-03', 0, 30)],
    unit: 'minutes',
    onboarded: true,
  };
  it('그대로 저장했다 되살린다', () => {
    const r = restore(serialize(full));
    expect(r.keep).toBeNull();
    expect(r.data).toEqual(full);
  });
  it('없으면 빈 값, 깨졌거나 모르는 버전이면 원본을 따로 보관', () => {
    expect(restore(null)).toEqual({ data: emptyData(), keep: null });
    expect(restore('{깨짐')).toEqual({ data: emptyData(), keep: '{깨짐' });
    const v2 = JSON.stringify({ ...full, v: 2 });
    expect(restore(v2)).toEqual({ data: emptyData(), keep: v2 });
    expect(BACKUP_KEY).not.toBe(STORE_KEY);
  });
  it('이상한 값은 걸러 낸다', () => {
    const raw = JSON.stringify({
      v: 1,
      goals: { '2027': 0, '2028': 12, abc: 5, '2029': 1000 },
      books: [
        { ...full.books[0] },
        { ...full.books[0] }, // 같은 id
        { ...full.books[0], id: 'x-1' }, // 접두어 틀림
        { ...full.books[0], id: 'b-3', title: '   ' },
        { ...full.books[0], id: 'b-4', status: 'weird' },
        { ...full.books[0], id: 'b-5', pages: 50, startPage: 80, rating: 7, hue: 99 },
        { ...full.books[0], id: 'b-6', status: 'done', finished: 'nope' },
      ],
      logs: [
        { id: 'l-1', day: '2027-01-02', bookId: 'b-1', pages: 10, minutes: 0, at: 1 },
        { id: 'l-1', day: '2027-01-02', bookId: 'b-1', pages: 10, minutes: 0, at: 1 },
        { id: 'l-2', day: '2027-13-02', bookId: 'b-1', pages: 10, minutes: 0, at: 1 },
        { id: 'l-3', day: '2027-01-02', bookId: 'b-없음', pages: 10, minutes: 0, at: 1 },
        { id: 'l-4', day: '2027-01-02', bookId: 'b-1', pages: 0, minutes: 0, at: 1 },
        { id: 'l-5', day: '2027-01-02', bookId: 'b-1', pages: -5, minutes: 20, at: 'x' },
      ],
      unit: 'hours',
    });
    const d = restore(raw).data;
    expect(d.goals).toEqual({ '2028': 12 });
    expect(d.books.map((b) => b.id)).toEqual(['b-1', 'b-5', 'b-6']);
    expect(d.books[1]).toMatchObject({ startPage: 50, rating: null, hue: 0 });
    expect(d.books[2].finished).toBe(d.books[2].added);
    expect(d.logs.map((l) => l.id)).toEqual(['l-1', 'l-5']);
    expect(d.logs[1]).toMatchObject({ pages: 0, minutes: 20, at: 0 });
    expect(d.unit).toBe('pages');
    expect(d.onboarded).toBe(true); // 책이 있으면 안내를 다시 보이지 않음
  });
});

describe('정책 점검(소스 검사)', () => {
  const src = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '_preview' ? [] : src(join(dir, e.name))) : /\.(tsx?|css)$/.test(e.name) && !e.name.endsWith('.test.ts') ? [readFileSync(join(dir, e.name), 'utf8')] : []));
  const all = src(join(__dirname, '..')).join('\n');
  it('서버 전송·광고·결제·로그인 코드 없음', () => {
    expect(all).not.toMatch(/\bfetch\(\s*['"`]http|XMLHttpRequest|sendBeacon|WebSocket/);
    expect(all).not.toMatch(/GoogleAdMob|loadAdMob|showAdMob|TossAds|IAP\.|createOneTimePurchaseOrder|appLogin|getUserKeyForGame/);
  });
  it('점수·순위·포인트 경쟁 문구 없음(게임 분류 피하기)', () => {
    expect(all).not.toMatch(/랭킹|순위|리더보드|포인트|점수/);
  });
  it('appName이 config·toss.ts에서 같다', () => {
    const cfg = readFileSync(join(__dirname, '../../apps-in-toss.config.ts'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8'));
    expect(cfg).toContain("appName: 'dokseo-girokjang'");
    expect(cfg).toContain('permissions: []');
    expect(pkg.name).toBe('dokseo-girokjang');
    expect(all).toContain("APP_NAME = 'dokseo-girokjang'");
  });
});
