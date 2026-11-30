import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONSONANT, VOWEL, decompose, jamoStrokes, nameStrokes, syllableStrokes } from './strokes';
import {
  ACTIVITIES, BAND_KEYWORDS, READINGS, RELS, activityFor, bandOf, calcMatch, chemistry, checkName, interleave, maskName, parseShare, pyramid,
  reading, reduceRow, shareQuery, toPercent,
} from './match';
import { MAX_HISTORY, addRecord, clearHistory, emptyData, removeRecord, restore, sortedHistory, toggleFav, type Data } from './store';
import { findBanned } from './banned';
import { headline } from './shareImage';
import { logoSvg, relSvg } from './art';

describe('자모 획수 표', () => {
  it('기본 자음 14개·모음 10개 획수가 기준과 같다', () => {
    expect(CONSONANT).toEqual({ ㄱ: 1, ㄴ: 1, ㄷ: 2, ㄹ: 3, ㅁ: 3, ㅂ: 4, ㅅ: 2, ㅇ: 1, ㅈ: 2, ㅊ: 3, ㅋ: 2, ㅌ: 3, ㅍ: 4, ㅎ: 3 });
    expect(VOWEL).toEqual({ ㅏ: 2, ㅑ: 3, ㅓ: 2, ㅕ: 3, ㅗ: 2, ㅛ: 3, ㅜ: 2, ㅠ: 3, ㅡ: 1, ㅣ: 1 });
  });
  it('겹자음·겹모음·겹받침은 들어 있는 자모의 합', () => {
    expect([jamoStrokes('ㄲ'), jamoStrokes('ㄸ'), jamoStrokes('ㅃ'), jamoStrokes('ㅆ'), jamoStrokes('ㅉ')]).toEqual([2, 4, 8, 4, 4]);
    expect([jamoStrokes('ㅐ'), jamoStrokes('ㅒ'), jamoStrokes('ㅔ'), jamoStrokes('ㅖ'), jamoStrokes('ㅘ'), jamoStrokes('ㅙ'), jamoStrokes('ㅚ'), jamoStrokes('ㅝ'), jamoStrokes('ㅞ'), jamoStrokes('ㅟ'), jamoStrokes('ㅢ')]).toEqual([3, 4, 3, 4, 4, 5, 3, 4, 5, 3, 2]);
    expect([jamoStrokes('ㄳ'), jamoStrokes('ㄺ'), jamoStrokes('ㄻ'), jamoStrokes('ㄼ'), jamoStrokes('ㅀ'), jamoStrokes('ㅄ')]).toEqual([3, 4, 6, 7, 6, 6]);
  });
});

describe('음절 획수', () => {
  it('초성+중성+종성의 합', () => {
    expect(decompose('김')).toEqual(['ㄱ', 'ㅣ', 'ㅁ']);
    expect(decompose('a')).toBeNull();
    // 김 1+1+3, 민 3+1+1, 수 2+2, 이 1+1, 지 2+1, 은 1+1+1
    expect(nameStrokes('김민수')).toEqual([5, 5, 4]);
    expect(nameStrokes('이지은')).toEqual([2, 3, 3]);
    // 쌍 4+2+1, 닭 2+2+4, 꽹 2+5+1, 의 1+2, 뷁 4+5+4
    expect(['쌍', '닭', '꽹', '의', '뷁'].map(syllableStrokes)).toEqual([7, 8, 8, 3, 13]);
  });
});

describe('피라미드 계산(손계산과 일치)', () => {
  it('예시 1: 김민수 → 이지은 = 99%', () => {
    // 5 2 5 3 4 3 → 7 7 8 7 7 → 4 5 5 4 → 9 0 9 → 9 9
    const m = calcMatch('김민수', '이지은');
    expect(m.first.map((c) => c.ch).join('')).toBe('김이민지수은');
    expect(m.rows).toEqual([[5, 2, 5, 3, 4, 3], [7, 7, 8, 7, 7], [4, 5, 5, 4], [9, 0, 9], [9, 9]]);
    expect(m.pct).toBe(99);
  });
  it('예시 2: 이름 길이가 달라도(박하늘 3자 · 최솔 2자) 남는 글자는 뒤에 = 77%', () => {
    // 박7 최6 하5 솔7 늘5 → 3 1 2 2 → 4 3 4 → 7 7
    const m = calcMatch('박하늘', '최솔');
    expect(m.first.map((c) => c.ch).join('')).toBe('박최하솔늘');
    expect(m.rows).toEqual([[7, 6, 5, 7, 5], [3, 1, 2, 2], [4, 3, 4], [7, 7]]);
    expect(m.pct).toBe(77);
  });
  it('예시 3: 윤서 → 도현 = 79%', () => {
    // 윤5 도4 서4 현7 → 9 8 1 → 7 9
    expect(calcMatch('윤서', '도현').rows).toEqual([[5, 4, 4, 7], [9, 8, 1], [7, 9]]);
    expect(calcMatch('윤서', '도현').pct).toBe(79);
  });
  it('4자 이름끼리도 두 수까지 줄고, 일의 자리만 남긴다', () => {
    expect(reduceRow([9, 9, 1])).toEqual([8, 0]);
    const rows = pyramid([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(rows.map((r) => r.length)).toEqual([8, 7, 6, 5, 4, 3, 2]);
    expect(interleave('남궁하늘', '김솔').map((c) => c.side).join('')).toBe('ababaa');
    expect(toPercent(0, 0)).toBe(100);
    expect(toPercent(0, 7)).toBe(7);
  });
  it('순서를 바꾸면 결과가 달라질 수 있다(김민수 ↔ 이지은: 99% / 33%)', () => {
    // 2 5 3 5 3 4 → 7 8 8 8 7 → 5 6 6 5 → 1 2 1 → 3 3
    const r = calcMatch('이지은', '김민수');
    expect(r.rows.at(-1)).toEqual([3, 3]);
    expect(r.pct).toBe(33);
    expect(r.first[0].ch).toBe('이');
  });
});

describe('입력 검증', () => {
  it('한글 2~4자만, 띄어쓰기는 지운다', () => {
    expect(checkName(' 김 하늘 ')).toEqual({ ok: true, name: '김하늘' });
    expect(checkName('남궁하늘').ok).toBe(true);
    expect(checkName('').ok).toBe(false);
    expect(checkName('김').ok).toBe(false);
    expect(checkName('독고하늘별').ok).toBe(false);
    expect(checkName('kim').ok).toBe(false);
    expect(checkName('ㄱㄴ').ok).toBe(false);
    expect(checkName('김하1').ok).toBe(false);
    expect(checkName('김하😀').ok).toBe(false);
  });
});

describe('풀이 문구', () => {
  const allText = [
    ...Object.values(READINGS).flat(),
    ...BAND_KEYWORDS.flat(),
    ...Object.values(ACTIVITIES).flat(),
    ...RELS.flatMap((r) => [r.label, r.flavor]),
  ];
  it('관계 5개 × 구간 10개 = 50문구가 모두 있고 겹치지 않는다', () => {
    expect(RELS.map((r) => r.id)).toEqual(['lover', 'friend', 'coworker', 'family', 'crush']);
    const lines = Object.values(READINGS).flat();
    expect(lines.length).toBe(50);
    for (const r of RELS) expect(READINGS[r.id].length, r.id).toBe(10);
    expect(new Set(lines).size).toBe(50);
    for (const l of lines) expect(l.length).toBeGreaterThan(15);
    expect([bandOf(1), bandOf(9), bandOf(10), bandOf(55), bandOf(99), bandOf(100)]).toEqual([0, 0, 1, 5, 9, 9]);
    expect(reading('friend', 7)).toContain('반전 매력');
  });
  it('결혼·이별 권유, 외모, 성별 고정관념, 순위·보상, 놀림 표현이 없다', () => {
    expect(findBanned('결혼하세요')).toContain('결혼');
    for (const t of allText) expect(findBanned(t), t).toEqual([]);
  });
  it('케미 키워드 4개·오늘 함께 할 일은 같은 날 같은 결과면 늘 같다', () => {
    expect(chemistry('lover', 99)).toEqual(['설렘', '찰떡', '단짝 기운', '반짝임']);
    expect(activityFor('family', 77, 33, '2026-11-30')).toBe(activityFor('family', 77, 33, '2026-11-30'));
    for (const r of RELS) expect(ACTIVITIES[r.id].length).toBeGreaterThanOrEqual(8);
  });
  it('화면·공유 카드 소스에도 금지 표현이 없고, 아이콘·로고에 글자가 없다', () => {
    const dir = join(__dirname, '..');
    const files = [join(dir, 'App.tsx'), ...readdirSync(__dirname).filter((f) => !f.includes('test') && f !== 'banned.ts').map((f) => join(__dirname, f))];
    for (const f of files) expect(findBanned(readFileSync(f, 'utf8')), f).toEqual([]);
    for (const s of [logoSvg(), ...RELS.map((r) => relSvg(r.id))]) expect(s).not.toMatch(/<text/);
  });
});

describe('공유·개인정보', () => {
  it('공유 링크·문구에는 이름이 없고 %와 관계만', () => {
    const q = shareQuery(99, 'friend');
    expect(q).toBe('?r=99&rel=friend');
    for (const ch of '김민수이지은') expect(q).not.toContain(ch);
    expect(headline('친구', 99)).toBe('우리 둘의 친구 궁합은 99%!');
    expect(parseShare(q)).toEqual({ pct: 99, rel: 'friend' });
    expect(parseShare('?r=0&rel=friend')).toBeNull();
    expect(parseShare('?r=101&rel=friend')).toBeNull();
    expect(parseShare('?r=50&rel=boss')).toBeNull();
    expect(parseShare('?a=김민수')).toBeNull();
  });
  it('공유 카드 이름은 기본으로 첫 글자만', () => {
    expect(maskName('김민수')).toBe('김○○');
    expect(maskName('최솔')).toBe('최○');
    expect(maskName('남궁하늘')).toBe('남○○○');
  });
});

describe('기록', () => {
  const add = (d: Data, a: string, b: string, at: number) => addRecord(d, { a, b, rel: 'friend', pct: 50, rev: 40, at });
  const NAMES = ['가나', '다라', '마바', '사아', '자차', '카타', '파하', '거너', '더러', '머버', '서어', '저처', '커터', '퍼허', '고노', '도로', '모보', '소오', '조초', '코토', '포호', '구누'];
  it('최근 궁합은 20개까지, 넘으면 즐겨찾기가 아닌 오래된 것부터 빠진다', () => {
    let d = emptyData();
    d = add(d, '김민수', '이지은', 0);
    d = toggleFav(d, d.history[0].id);
    NAMES.forEach((n, i) => (d = add(d, '김민수', n, i + 1)));
    expect(d.history.length).toBe(MAX_HISTORY);
    expect(d.history.some((h) => h.b === '이지은' && h.fav)).toBe(true);
    expect(d.history.some((h) => h.b === '가나')).toBe(false);
    expect(sortedHistory(d)[0].b).toBe('이지은');
  });
  it('같은 두 이름·관계는 겹치지 않고 위로, 지우기·전체 지우기', () => {
    let d = add(add(emptyData(), '김민수', '이지은', 1), '김민수', '최솔', 2);
    d = add(d, '김민수', '이지은', 3);
    expect(d.history.map((h) => h.b)).toEqual(['이지은', '최솔']);
    expect(d.myName).toBe('김민수');
    d = removeRecord(d, d.history[1].id);
    expect(d.history.length).toBe(1);
    expect(clearHistory(d).history).toEqual([]);
  });
  it('저장값 복원: 이상한 값은 버리고 20개까지만', () => {
    let d = add(emptyData(), '김민수', '이지은', 5);
    d = toggleFav({ ...d, onboarded: true }, d.history[0].id);
    expect(restore(JSON.stringify(d))).toEqual(d);
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨짐')).toEqual(emptyData());
    const bad = { onboarded: true, lastRel: 'boss', myName: 'abc', history: [{ a: '김', b: '이지은', rel: 'friend', pct: 50, rev: 1 }, { a: '김민수', b: '이지은', rel: 'x', pct: 50, rev: 1 }, { a: '김민수', b: '이지은', rel: 'friend', pct: 0, rev: 1 }, { a: '김민수', b: '최솔', rel: 'crush', pct: 77, rev: 12, at: 9, fav: true }] };
    const r = restore(JSON.stringify(bad));
    expect(r.history.map((h) => h.b)).toEqual(['최솔']);
    expect(r.lastRel).toBe('friend');
    expect(r.myName).toBe('');
    const many = { history: Array.from({ length: 30 }, (_, i) => ({ a: '김민수', b: NAMES[i % NAMES.length] + (i >= NAMES.length ? '다' : ''), rel: 'friend', pct: 10, rev: 10, at: i })) };
    expect(restore(JSON.stringify(many)).history.length).toBe(MAX_HISTORY);
  });
});
