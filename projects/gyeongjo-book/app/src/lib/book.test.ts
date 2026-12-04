import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { balanceLine, byPerson, cleanName, feedbackFor, hon, isDay, matchName, normName, personOf, recentNames, upcoming, yearSummary, yearsOf, type Entry } from './ledger';
import { MAX_ENTRIES, mergeEntries, parseBackup, parseCsvRows, toBackupJson, toCsv } from './backup';
import { KEY_V1, KEY_V2, loadBook, saveBookText } from './store';
import { cardMessage, cardModel } from './shareCard';
import { findBanned } from './banned';

// 예시 이름은 모두 지어낸 이름이다(실제 인물 아님)
const M = 10_000;
let n = 0;
const e = (o: Partial<Entry>): Entry => ({ id: `t${n++}`, name: '예시 홍길동', relation: 'friend', event: 'wedding', direction: 'received', amount: 10 * M, date: '2026-05-10', memo: '', ...o });

describe('이름 맞추기', () => {
  it('띄어쓰기·대소문자·끝의 님·보이지 않는 글자를 무시', () => {
    expect(normName(' 홍 길동님 ')).toBe(normName('홍길동'));
    expect(normName('Kim​Minsu')).toBe('kimminsu');
    expect(normName('님')).toBe('님');
    expect(normName('김님님')).toBe('김님');
  });
  it('한글 자모가 따로 들어와도(NFD) 같은 이름', () => {
    expect(normName('홍길동'.normalize('NFD'))).toBe(normName('홍길동'));
  });
  it('화면 이름은 공백만 정리하고, 호칭은 한 번만', () => {
    expect(cleanName('  홍   길동 ')).toBe('홍 길동');
    expect(hon('홍길동')).toBe('홍길동님');
    expect(hon('홍길동님')).toBe('홍길동님');
  });
  it('검색은 일부만 맞아도, 빈 검색은 전부', () => {
    expect(matchName('예시 홍길동', '길 동')).toBe(true);
    expect(matchName('예시 홍길동', '임꺽정')).toBe(false);
    expect(matchName('아무나', '  ')).toBe(true);
  });
});

describe('사람별 주고받은 내역', () => {
  const list = [
    e({ name: '홍길동', amount: 10 * M, date: '2024-03-01' }),
    e({ name: '홍 길동님', direction: 'gave', amount: 5 * M, date: '2026-01-01', event: 'funeral' }),
    e({ name: '홍길동', direction: 'gave', amount: 10 * M, date: '2025-06-01' }),
    e({ name: '성춘향', amount: 7 * M, date: '2025-01-01' }),
  ];
  it('같은 사람으로 묶고 받은 것·드린 것을 따로 더한다', () => {
    const ps = byPerson(list);
    expect(ps).toHaveLength(2);
    const p = ps.find((x) => x.key === normName('홍길동'))!;
    expect(p.received).toBe(10 * M);
    expect(p.gave).toBe(15 * M);
    expect(p.balance).toBe(-5 * M);
    expect(p.entries.map((x) => x.date)).toEqual(['2026-01-01', '2025-06-01', '2024-03-01']);
    expect(personOf(list, normName('홍길동님'))?.gave).toBe(15 * M);
    expect(personOf(list, 'none')).toBeNull();
  });
  it('차이는 중립적인 말로', () => {
    expect(balanceLine({ received: 10 * M, gave: 5 * M })).toBe('받은 것이 5만원 더 많아요');
    expect(balanceLine({ received: 0, gave: 3 * M })).toBe('드린 것이 3만원 더 많아요');
    expect(balanceLine({ received: 5 * M, gave: 5 * M })).toBe('주고받은 금액이 같아요');
  });
  it('최근 이름: 적은 순서, 같은 사람은 한 번', () => {
    const r = recentNames([e({ name: '성춘향' }), e({ name: '홍길동', relation: 'family' }), e({ name: '성 춘향님' }), e({ name: '이몽룡' })], 2);
    expect(r).toEqual([
      { name: '성춘향', relation: 'friend' },
      { name: '홍길동', relation: 'family' },
    ]);
  });
});

describe('한 해 정리', () => {
  const list = [
    e({ date: '2026-05-10', direction: 'gave', amount: 10 * M }),
    e({ date: '2026-05-20', direction: 'received', amount: 5 * M, name: '성춘향' }),
    e({ date: '2026-11-02', direction: 'gave', amount: 5 * M, event: 'funeral' }),
    e({ date: '2025-12-31', direction: 'gave', amount: 30 * M }),
  ];
  it('해·종류·달별로 나눈다', () => {
    const s = yearSummary(list, 2026);
    expect(s.gave).toBe(15 * M);
    expect(s.received).toBe(5 * M);
    expect(s.count).toBe(3);
    expect(s.people).toBe(2);
    expect(s.byEvent.wedding).toEqual({ gave: 10 * M, received: 5 * M, count: 2 });
    expect(s.byEvent.funeral).toEqual({ gave: 5 * M, received: 0, count: 1 });
    expect(s.byEvent.firstBirthday.count).toBe(0);
    expect(s.byMonth[4]).toBe(2);
    expect(s.byMonth[10]).toBe(1);
    expect(s.byMonth.reduce((a, b) => a + b, 0)).toBe(3);
    expect(yearSummary(list, 2025).gave).toBe(30 * M);
    expect(yearSummary([], 2026).count).toBe(0);
  });
  it('기록이 있는 해 목록(올해는 늘 포함)', () => {
    expect(yearsOf(list, 2026)).toEqual([2026, 2025]);
    expect(yearsOf([], 2027)).toEqual([2027]);
  });
  it('공유 카드에는 다른 사람 이름이 없고, 금액은 켰을 때만', () => {
    const s = yearSummary(list, 2026);
    const plain = cardModel(s, false);
    const text = cardMessage(plain, 'https://example.invalid');
    expect(text).not.toContain('홍길동');
    expect(text).not.toContain('성춘향');
    expect(text).not.toContain('만원');
    expect(plain.rows).toEqual([
      { label: '결혼식', value: '2번' },
      { label: '장례식', value: '1번' },
    ]);
    const rich = cardMessage(cardModel(s, true), 'x');
    expect(rich).toContain('드린 마음 15만원');
    expect(rich).not.toContain('홍길동');
  });
});

describe('장례식 기록은 차분하게', () => {
  it('장례식은 햅틱·움직임 없음, 다른 경조사는 가벼운 반응만', () => {
    expect(feedbackFor('funeral')).toEqual({ haptic: null, motion: false });
    expect(feedbackFor('wedding')).toEqual({ haptic: 'tickWeak', motion: true });
    expect(feedbackFor('firstBirthday').haptic).toBe('tickWeak');
  });
  it('조의금 상황에서는 공유 버튼을 숨기고, 저장 반응은 feedbackFor로만 정한다', () => {
    const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
    expect(app).toContain("event !== 'funeral' && (");
    expect(app).toContain('feedbackFor(entry.event)');
    expect(app).not.toMatch(/haptic\(\);?\s*\n\s*setStatus\(/);
  });
});

describe('공유 글에 다른 사람 이름을 넣지 않는다', () => {
  it('얼마 낼까 공유 글은 관계·경조사만(이름 칸 who를 쓰지 않음)', () => {
    const app = readFileSync(join(__dirname, '..', 'App.tsx'), 'utf8');
    const share = app.slice(app.indexOf('const shareAdvice'), app.indexOf('const cardImg'));
    expect(share).toContain('RELATION_NAME[relation]');
    expect(share).not.toContain('who');
  });
});

describe('다가오는 날', () => {
  it('오늘 이후 기록만, 가까운 날 먼저, D-일수', () => {
    const list = [e({ date: '2026-12-20' }), e({ date: '2026-12-05' }), e({ date: '2026-12-04' }), e({ date: '2027-01-01' })];
    const u = upcoming(list, '2026-12-04', 2);
    expect(u.map((x) => [x.entry.date, x.days])).toEqual([
      ['2026-12-05', 1],
      ['2026-12-20', 16],
    ]);
  });
});

describe('백업 내보내기·불러오기', () => {
  const list = [
    e({ name: '홍길동', memo: '부부가 같이, "오심"' }),
    e({ name: '성춘향', direction: 'gave', event: 'funeral', amount: 5 * M, date: '2025-02-03', relation: 'coworker' }),
    e({ name: '=SUM(A1)', amount: 3 * M, event: 'other', relation: 'acquaintance', memo: '줄\n바꿈' }),
  ];
  it('JSON 왕복: 그대로 돌아온다', () => {
    const r = parseBackup(toBackupJson(list));
    expect(r.ok && r.entries).toEqual(list);
    expect(r.ok && r.bad).toBe(0);
  });
  it('CSV 왕복: 내용이 같고, 수식처럼 보이는 칸은 막는다', () => {
    const csv = toCsv(list);
    expect(csv.startsWith('﻿날짜,구분,이름')).toBe(true);
    expect(csv).toContain("'=SUM(A1)");
    const r = parseBackup(csv);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const strip = (x: Entry) => ({ ...x, id: '' });
    const sort = (xs: Entry[]) => [...xs].sort((a, b) => a.name.localeCompare(b.name));
    expect(sort(r.entries).map(strip)).toEqual(sort(list).map(strip));
  });
  it('따옴표 안 쉼표·줄바꿈을 한 칸으로', () => {
    expect(parseCsvRows('a,"b,c","d\n""e"""\r\n1,2,3')).toEqual([
      ['a', 'b,c', 'd\n"e"'],
      ['1', '2', '3'],
    ]);
  });
  it('예전 앱의 배열 그대로 붙여 넣어도 읽는다', () => {
    const r = parseBackup(JSON.stringify(list));
    expect(r.ok && r.entries.length).toBe(3);
  });
  it('깨진 입력은 이유와 함께 거절하고 아무것도 바꾸지 않는다', () => {
    for (const bad of ['', '   ', '{', '{"entries":', 'null', '42', '"text"', '{"foo":1}', '아무 글이나', 'a,b,c\n1,2,3', '<html>']) {
      const r = parseBackup(bad);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.reason.length).toBeGreaterThan(0);
    }
    const r = parseBackup(JSON.stringify({ entries: [{ ...list[0], amount: 'x' }, { ...list[0], date: '2026-02-30' }] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('읽지 못한 줄 2개');
  });
  it('일부만 깨졌으면 멀쩡한 것만 읽고 깨진 수를 알려 준다', () => {
    const csv = toCsv(list) + '\r\n2026-13-01,받음,가짜,10000,결혼식,친구,\r\n2026-01-01,몰라,가짜,10000,결혼식,친구,';
    const r = parseBackup(csv);
    expect(r.ok && r.entries.length).toBe(3);
    expect(r.ok && r.bad).toBe(2);
  });
  it('너무 많으면 거절', () => {
    const many = Array.from({ length: MAX_ENTRIES + 1 }, (_, i) => e({ id: `m${i}`, amount: (i + 1) * 1000 }));
    expect(parseBackup(JSON.stringify(many)).ok).toBe(false);
  });
  it('합칠 때 겹치는 기록은 건너뛴다(id 같거나 내용 같으면)', () => {
    const fresh = e({ name: '이몽룡', date: '2026-07-07' });
    const sameContent = { ...list[1], id: 'other-id', name: '성 춘향' };
    const m = mergeEntries(list, [list[0], sameContent, fresh]);
    expect(m.added).toBe(1);
    expect(m.skipped).toBe(2);
    expect(m.entries).toHaveLength(4);
    expect(m.entries[0]).toEqual(fresh);
    // 두 번 불러와도 늘지 않는다
    expect(mergeEntries(m.entries, [fresh]).added).toBe(0);
  });
});

describe('저장값 복원·이전 버전 옮기기', () => {
  const v1 = [e({ name: '홍길동' }), e({ name: '성춘향', direction: 'gave' })];
  it('키 이름', () => {
    expect(KEY_V1).toBe('entries.v1');
    expect(KEY_V2).toBe('book.v2');
  });
  it('0.1.x 기록(entries.v1)만 있으면 그대로 옮기고 첫 안내는 건너뛴다', () => {
    const { book, migrated } = loadBook(null, JSON.stringify(v1));
    expect(migrated).toBe(true);
    expect(book.entries).toEqual(v1);
    expect(book.guide).toBe(true);
  });
  it('0.1.x 기록 중 깨진 것은 버리고 나머지는 살린다', () => {
    const { book } = loadBook(null, JSON.stringify([...v1, { ...v1[0], amount: -1 }, null, 'x']));
    expect(book.entries).toEqual(v1);
  });
  it('v2가 있으면 v2를 쓴다(v1은 무시)', () => {
    const text = saveBookText({ v: 2, entries: [v1[0]], guide: false });
    const { book, migrated } = loadBook(text, JSON.stringify(v1));
    expect(migrated).toBe(false);
    expect(book.entries).toEqual([v1[0]]);
    expect(book.guide).toBe(false);
  });
  it('v2가 깨졌으면 v1로, 둘 다 없으면 빈 장부 + 첫 안내', () => {
    expect(loadBook('{broken', JSON.stringify(v1)).book.entries).toEqual(v1);
    expect(loadBook('{"v":3,"entries":[]}', null).book.entries).toEqual([]);
    const empty = loadBook(null, null).book;
    expect(empty).toEqual({ v: 2, entries: [], guide: false });
    expect(loadBook(null, '[]').book.guide).toBe(false);
  });
  it('저장 → 복원 왕복', () => {
    const b = { v: 2 as const, entries: v1, guide: true };
    expect(loadBook(saveBookText(b), null).book).toEqual(b);
  });
  it('없는 날짜는 거른다', () => {
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('2026-1-1')).toBe(false);
  });
});

describe('검수 금지어', () => {
  it('화면 문구·소스 전체에 금지어가 없음', () => {
    const dir = join(__dirname, '..');
    const files = ['App.tsx', 'main.tsx', 'index.css', ...readdirSync(__dirname).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'banned.ts').map((f) => `lib/${f}`)];
    for (const f of files) expect(findBanned(readFileSync(join(dir, f), 'utf8')), f).toEqual([]);
    expect(findBanned(readFileSync(join(dir, '..', 'index.html'), 'utf8'))).toEqual([]);
  });
  it('금지어 검사가 실제로 잡는다', () => {
    expect(findBanned('갚을 돈 순위')).toEqual(['순위', '갚을']);
  });
});
