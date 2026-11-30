import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { QUESTIONS, questionFor, questionIndex } from './questions';
import {
  BADGES, MAX_LEN, MOODS, STAGES, addDays, addMonths, bestStreak, canSave, clampLine, dayState, daysOf, deleteEntry, earnedBadges,
  emptyData, lineLength, monthGrid, monthSummary, plantStage, restCount, restore, reviewMonthHint, saveEntry, streak, toNextStage, type Data,
} from './store';
import { PLANT_STAGES, canSvg, plantSvg } from './art';
import { BANNED, findBanned } from './banned';

const TODAY = '2026-11-30';
const withDays = (days: string[], mood: Data['entries'][string]['mood'] = null): Data => {
  let d = emptyData();
  for (const day of days) d = saveEntry(d, day, `${day} 고마운 일`, mood, questionFor(day), 1);
  return d;
};

describe('오늘의 질문', () => {
  it('질문 풀은 120개 이상이고 중복이 없다', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(120);
    expect(new Set(QUESTIONS.map((q) => q.replace(/\s/g, ''))).size).toBe(QUESTIONS.length);
    for (const q of QUESTIONS) {
      expect(q.endsWith('?'), q).toBe(true);
      expect(lineLength(q)).toBeLessThanOrEqual(30);
    }
  });
  it('같은 날짜는 언제 물어도 같은 질문(날짜 고정)', () => {
    expect(questionFor(TODAY)).toBe(questionFor('2026-11-30'));
    expect(questionIndex('2027-03-01')).toBe(questionIndex('2027-03-01'));
    expect(questionFor(TODAY)).not.toBe(questionFor(addDays(TODAY, 1)));
  });
  it('풀 크기만큼 연속된 날에는 질문이 한 번도 겹치지 않는다', () => {
    const seen = new Set<number>();
    for (let i = 0; i < QUESTIONS.length; i++) seen.add(questionIndex(addDays('2026-12-01', i)));
    expect(seen.size).toBe(QUESTIONS.length);
    // 과거 날짜(기준일 이전)도 범위 안
    const idx = questionIndex('2025-06-15');
    expect(idx).toBeGreaterThanOrEqual(0);
    expect(idx).toBeLessThan(QUESTIONS.length);
  });
});

describe('한 줄 60자 제한', () => {
  it('60자를 넘으면 잘리고, 줄바꿈은 공백이 된다', () => {
    expect(MAX_LEN).toBe(60);
    const long = '가'.repeat(75);
    expect(lineLength(clampLine(long))).toBe(60);
    expect(clampLine('첫 줄\n둘째 줄')).toBe('첫 줄 둘째 줄');
    // 이모지도 한 글자로 센다
    expect(lineLength(clampLine('😊'.repeat(70)))).toBe(60);
    expect(canSave('   ')).toBe(false);
    expect(canSave('고마워')).toBe(true);
    expect(canSave('가'.repeat(61))).toBe(false);
  });
  it('저장할 때도 60자까지만, 빈 글은 저장하지 않는다', () => {
    const d = saveEntry(emptyData(), TODAY, `  ${'나'.repeat(80)}  `, 'glad', 'q', 1);
    expect(lineLength(d.entries[TODAY].text)).toBe(60);
    expect(saveEntry(emptyData(), TODAY, '  \n ', null, 'q', 1).entries).toEqual({});
  });
});

describe('화분 단계', () => {
  it('기록 수로 7단계가 정해진다(경계값)', () => {
    const cases: [number, number][] = [[0, 1], [2, 1], [3, 2], [6, 2], [7, 3], [13, 3], [14, 4], [29, 4], [30, 5], [59, 5], [60, 6], [99, 6], [100, 7], [365, 7]];
    for (const [n, s] of cases) expect(plantStage(n), `${n}개`).toBe(s);
    expect(STAGES).toHaveLength(7);
    expect(toNextStage(0)).toBe(3);
    expect(toNextStage(29)).toBe(1);
    expect(toNextStage(100)).toBeNull();
  });
  it('빠진 날이 있어도 화분은 줄지 않는다(벌주지 않는 설계)', () => {
    const steady = withDays(Array.from({ length: 10 }, (_, i) => addDays('2026-11-01', i)));
    const gappy = withDays(Array.from({ length: 10 }, (_, i) => addDays('2026-11-01', i * 3)));
    expect(plantStage(daysOf(gappy).length)).toBe(plantStage(daysOf(steady).length));
  });
  it('화분 그림 7단계·물뿌리개는 글자가 없는 SVG이고 단계마다 다르다', () => {
    const all = PLANT_STAGES.map(plantSvg);
    expect(new Set(all).size).toBe(7);
    for (const s of [...all, canSvg()]) {
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).not.toMatch(/<text|<tspan|font-/);
    }
  });
});

describe('연속 기록과 쉼표', () => {
  it('연속 일수: 오늘 안 썼어도 어제까지 이어졌으면 유지, 이틀 비면 끊긴다', () => {
    const run = ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'];
    expect(streak(run, TODAY)).toBe(4);
    expect(streak([...run, TODAY], TODAY)).toBe(5);
    expect(streak(['2026-11-27', '2026-11-28'], TODAY)).toBe(0);
    expect(streak([], TODAY)).toBe(0);
    expect(bestStreak(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-05'])).toBe(3);
  });
  it('쉼표: 첫 기록 이후 비어 있는 지난날만 쉼표, 오늘·미래·시작 전은 아니다', () => {
    const days = ['2026-11-20', '2026-11-22', '2026-11-23', '2026-11-26'];
    expect(dayState(days, '2026-11-21', TODAY)).toBe('rest');
    expect(dayState(days, '2026-11-22', TODAY)).toBe('written');
    expect(dayState(days, '2026-11-19', TODAY)).toBe('before');
    expect(dayState(days, TODAY, TODAY)).toBe('today');
    expect(dayState(days, '2026-12-01', TODAY)).toBe('future');
    // 21, 24, 25, 27, 28, 29 → 6일
    expect(restCount(days, TODAY)).toBe(6);
    expect(restCount([], TODAY)).toBe(0);
  });
  it('배지는 모은 한 줄 수 기준(7·30·100), 빠진 날이 있어도 잃지 않는다', () => {
    expect(BADGES).toEqual([7, 30, 100]);
    expect(earnedBadges(6)).toEqual([]);
    expect(earnedBadges(7)).toEqual([7]);
    expect(earnedBadges(30)).toEqual([7, 30]);
    expect(earnedBadges(120)).toEqual([7, 30, 100]);
  });
});

describe('달력', () => {
  it('일요일 시작 달력 칸에 날짜가 정확히 놓인다', () => {
    const nov = monthGrid('2026-11'); // 2026-11-01은 일요일
    expect(nov[0][0]).toBe('2026-11-01');
    expect(nov.flat().filter(Boolean)).toHaveLength(30);
    expect(nov.every((w) => w.length === 7)).toBe(true);
    const feb = monthGrid('2027-02'); // 2027-02-01은 월요일, 28일
    expect(feb[0][0]).toBeNull();
    expect(feb[0][1]).toBe('2027-02-01');
    expect(feb.flat().filter(Boolean)).toHaveLength(28);
    const leap = monthGrid('2028-02');
    expect(leap.flat().filter(Boolean)).toHaveLength(29);
  });
  it('달 이동은 해를 넘긴다', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
});

describe('월말 돌아보기', () => {
  it('그 달 기록만 날짜순으로 모으고 가장 많은 기분을 고른다', () => {
    let d = emptyData();
    d = saveEntry(d, '2026-11-03', '셋째 날', 'calm', 'q', 1);
    d = saveEntry(d, '2026-11-01', '첫날', 'glad', 'q', 1);
    d = saveEntry(d, '2026-11-10', '열흘', 'calm', 'q', 1);
    d = saveEntry(d, '2026-11-12', '기분 없음', null, 'q', 1);
    d = saveEntry(d, '2026-10-31', '지난달', 'glad', 'q', 1);
    const s = monthSummary(d, '2026-11');
    expect(s.count).toBe(4);
    expect(s.items.map((i) => i.day)).toEqual(['2026-11-01', '2026-11-03', '2026-11-10', '2026-11-12']);
    expect(s.moodCounts.calm).toBe(2);
    expect(s.moodCounts.glad).toBe(1);
    expect(s.topMood).toBe('calm');
    // 동점이면 MOODS 순서가 앞인 기분, 기분이 없으면 null
    const tie = monthSummary(withDays(['2026-11-01']), '2026-11');
    expect(tie.topMood).toBeNull();
    let t = saveEntry(emptyData(), '2026-11-01', 'a', 'blue', 'q', 1);
    t = saveEntry(t, '2026-11-02', 'b', 'glad', 'q', 1);
    expect(monthSummary(t, '2026-11').topMood).toBe(MOODS[0].id);
    expect(monthSummary(d, '2026-12').count).toBe(0);
  });
  it('월말 3일 전부터는 이번 달, 1~3일은 지난달을 먼저 권한다', () => {
    expect(reviewMonthHint('2026-11-28')).toBe('2026-11');
    expect(reviewMonthHint(TODAY)).toBe('2026-11');
    expect(reviewMonthHint('2026-12-02')).toBe('2026-11');
    expect(reviewMonthHint('2027-01-01')).toBe('2026-12');
    expect(reviewMonthHint('2026-11-15')).toBeNull();
  });
});

describe('수정·삭제와 저장 복원', () => {
  it('같은 날 다시 저장하면 고쳐지고, 지우면 그날만 사라진다', () => {
    let d = withDays(['2026-11-28', '2026-11-29']);
    d = saveEntry(d, '2026-11-29', '고친 한 줄', 'tired', 'q', 2);
    expect(d.entries['2026-11-29']).toMatchObject({ text: '고친 한 줄', mood: 'tired' });
    expect(daysOf(d)).toHaveLength(2);
    d = deleteEntry(d, '2026-11-29');
    expect(daysOf(d)).toEqual(['2026-11-28']);
    expect(deleteEntry(d, '2026-01-01')).toBe(d);
  });
  it('저장값을 그대로 되살리고, 깨진 값은 버린다', () => {
    const d = { ...withDays(['2026-11-28']), onboarded: true };
    expect(restore(JSON.stringify(d))).toEqual(d);
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨짐')).toEqual(emptyData());
    expect(restore('"문자열"')).toEqual(emptyData());
    const bad = restore(JSON.stringify({ onboarded: 'yes', entries: { '2026-11-01': { text: '좋아', mood: 'angry', q: 3 }, '11월': { text: 'x' }, '2026-11-02': { text: '   ' }, '2026-11-03': { text: '가'.repeat(90), mood: 'glad', q: '질문', at: 5 } } }));
    expect(bad.onboarded).toBe(false);
    expect(Object.keys(bad.entries)).toEqual(['2026-11-01', '2026-11-03']);
    expect(bad.entries['2026-11-01']).toEqual({ text: '좋아', mood: null, q: '', at: 0 });
    expect(lineLength(bad.entries['2026-11-03'].text)).toBe(60);
  });
});

describe('검수 주의: 금지어', () => {
  it('질문·화면 문구 어디에도 진단·치료·효과 표현이 없다', () => {
    expect(findBanned('우울 해소에 좋아요')).toContain('우울');
    for (const q of QUESTIONS) expect(findBanned(q), q).toEqual([]);
    for (const m of MOODS) expect(findBanned(m.label)).toEqual([]);
    for (const s of STAGES) expect(findBanned(s.name)).toEqual([]);
    const src = join(__dirname, '..');
    const files = ['App.tsx', ...readdirSync(__dirname).filter((f) => f.endsWith('.ts') && !f.includes('.test.') && f !== 'banned.ts').map((f) => `lib/${f}`)];
    for (const f of files) {
      const text = readFileSync(join(src, f), 'utf8');
      expect(findBanned(text), f).toEqual([]);
    }
    expect(BANNED.length).toBeGreaterThan(10);
  });
});
