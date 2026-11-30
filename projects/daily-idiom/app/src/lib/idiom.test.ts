import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BY_ID, IDIOMS, charsOf, chosung, searchIdioms } from './idioms';
import { CHARS, readingFor, soundVariants } from './chars';
import {
  DAILY, INTERVALS, MASTER, addDays, blankQuestion, blanked, dueReviews, emptyData, fixToday, grade, isMastered, makeQuiz, markViewed,
  meaningQuestion, mastered, oftenWrong, pickToday, quizIds, restore, seeded, streak, weekStamps, type Data,
} from './study';
import { shareMessage, wrapText } from './shareImage';
import { cardBg, logoSvg, scrollSvg, stampSvg } from './art';

const HANGUL4 = /^[가-힣]{4}$/;
const HANJA4 = /^[㐀-鿿豈-﫿]{4}$/u;

describe('사자성어 데이터', () => {
  it('240개 이상이고 음·한자 모두 중복이 없다', () => {
    expect(IDIOMS.length).toBeGreaterThanOrEqual(240);
    expect(new Set(IDIOMS.map((x) => x.id)).size).toBe(IDIOMS.length);
    expect(new Set(IDIOMS.map((x) => x.hanja)).size).toBe(IDIOMS.length);
  });

  it('필수 필드가 모두 있다(뜻·유래 또는 쓰임·예문)', () => {
    for (const x of IDIOMS) {
      expect(x.meaning.length, x.id).toBeGreaterThan(5);
      expect(['origin', 'usage'], x.id).toContain(x.kind);
      expect(x.story.length, x.id).toBeGreaterThanOrEqual(45); // 화면에서 2~3줄
      expect(x.example.length, x.id).toBeGreaterThan(10);
      // 예문에는 그 성어가 실제로 들어간다
      expect(x.example, x.id).toContain(x.id);
      // 글자 수 제한: 화면·카드가 넘치지 않게
      expect(x.meaning.length, x.id).toBeLessThanOrEqual(60);
      expect(x.example.length, x.id).toBeLessThanOrEqual(60);
    }
  });

  it('한자 4자, 한글 음 4자(글자 수 일치)', () => {
    for (const x of IDIOMS) {
      expect(x.hanja, x.id).toMatch(HANJA4);
      expect(x.id, x.hanja).toMatch(HANGUL4);
      expect(Array.from(x.hanja).length).toBe(Array.from(x.id).length);
    }
  });

  it('모든 한자에 훈음이 있고, 성어의 음과 글자마다 소리가 맞다(두음 법칙 포함)', () => {
    for (const x of IDIOMS) {
      for (const c of charsOf(x)) {
        expect(CHARS[c.ch], `${x.id} ${c.ch}`).toBeTruthy();
        expect(readingFor(c.ch, c.sound), `${x.id} ${c.ch}=${c.sound}`).not.toBeNull();
        expect(c.hun.length, `${x.id} ${c.ch}`).toBeGreaterThan(0);
      }
    }
    expect(soundVariants('류')).toContain('유');
    expect(soundVariants('로')).toContain('노');
    expect(soundVariants('녀')).toContain('여');
    expect(readingFor('不', '부')?.hun).toBe('아닐');
    expect(readingFor('塞', '새')?.hun).toBe('변방');
    expect(readingFor('塞', '색')?.hun).toBe('막을');
    expect(charsOf(BY_ID['일석이조']).map((c) => `${c.hun} ${c.eum}`)).toEqual(['한 일', '돌 석', '두 이', '새 조']);
  });

  it('비슷한 말·반대말은 모두 사전 안의 다른 성어를 가리킨다', () => {
    for (const x of IDIOMS) {
      for (const r of [...x.similar, ...x.opposite]) {
        expect(BY_ID[r], `${x.id} → ${r}`).toBeTruthy();
        expect(r).not.toBe(x.id);
      }
    }
    expect(BY_ID['금상첨화'].opposite).toContain('설상가상');
  });

  it('자주 쓰는 성어가 앞쪽에 있다', () => {
    const front = IDIOMS.slice(0, 10).map((x) => x.id);
    for (const w of ['일석이조', '우공이산', '새옹지마', '역지사지', '유비무환', '고진감래', '과유불급']) expect(front).toContain(w);
  });
});

describe('검색', () => {
  it('한글 음·초성·섞어 쓰기·한자·뜻으로 찾는다', () => {
    expect(searchIdioms('일석')[0].id).toBe('일석이조');
    expect(searchIdioms('ㅇㅅㅇㅈ').map((x) => x.id)).toContain('일석이조');
    expect(chosung('새옹지마')).toBe('ㅅㅇㅈㅁ');
    expect(searchIdioms('ㅅㅇㅈㅁ')[0].id).toBe('새옹지마');
    expect(searchIdioms('고진ㄱ')[0].id).toBe('고진감래');
    expect(searchIdioms('龍頭')[0].id).toBe('용두사미');
    expect(searchIdioms('은혜').map((x) => x.id)).toContain('결초보은');
    expect(searchIdioms('')).toEqual([]);
    expect(searchIdioms('ㅋㅋㅋㅋㅋ')).toEqual([]);
  });
});

describe('오늘의 3개', () => {
  it('같은 날은 같은 3개(날짜 고정), 저장 후에도 그대로', () => {
    const d = emptyData();
    const a = pickToday(d, '2026-11-30');
    expect(a).toHaveLength(DAILY);
    expect(new Set(a).size).toBe(DAILY);
    expect(pickToday(d, '2026-11-30')).toEqual(a);
    const fixed = fixToday(d, '2026-11-30');
    // 오늘 것을 다 배워도 같은 날에는 같은 3개
    let g: Data = fixed;
    for (const id of a) g = grade(g, id, true, '2026-11-30');
    expect(pickToday(g, '2026-11-30')).toEqual(a);
    // 다음 날은 배운 것을 빼고 새로
    const next = pickToday(g, '2026-12-01');
    expect(next.some((id) => a.includes(id))).toBe(false);
    // 자주 쓰는 순 앞쪽에서 고른다
    for (const id of a) expect(BY_ID[id].rank).toBeLessThan(12);
  });

  it('본 표시는 오늘의 성어에만 남는다', () => {
    const d = fixToday(emptyData(), '2026-11-30');
    const id = d.today!.ids[0];
    const v = markViewed(d, '2026-11-30', id);
    expect(v.today!.viewed).toEqual([id]);
    expect(markViewed(v, '2026-11-30', '없는성어').today!.viewed).toEqual([id]);
  });
});

describe('간격 복습', () => {
  it('맞히면 1·3·7·14·30일 뒤', () => {
    let d = emptyData();
    let day = '2026-11-30';
    const gaps: number[] = [];
    for (let i = 0; i < 5; i++) {
      d = grade(d, '일석이조', true, day);
      const due = d.cards['일석이조'].due;
      let n = 0;
      while (addDays(day, n) !== due) n++;
      gaps.push(n);
      day = due;
    }
    expect(gaps).toEqual(INTERVALS);
  });

  it('틀리면 단계는 그대로, 다음 날 다시 나오고 틀린 횟수가 쌓인다', () => {
    let d = grade(emptyData(), '우공이산', true, '2026-11-30');
    d = grade(d, '우공이산', false, '2026-12-01');
    expect(d.cards['우공이산']).toMatchObject({ stage: 1, due: '2026-12-02', wrong: 1 });
    expect(dueReviews(d, '2026-12-01')).toEqual([]);
    expect(dueReviews(d, '2026-12-02')).toEqual(['우공이산']);
    expect(oftenWrong(d).map((x) => x.id)).toEqual(['우공이산']);
  });

  it('다섯 번 맞히면 내 것이 된 성어(복습에서 빠짐)', () => {
    let d = emptyData();
    let day = '2026-11-30';
    for (let i = 0; i < MASTER; i++) {
      d = grade(d, '새옹지마', true, day);
      day = d.cards['새옹지마'].due;
    }
    expect(isMastered(d.cards['새옹지마'])).toBe(true);
    expect(mastered(d).map((x) => x.id)).toEqual(['새옹지마']);
    expect(dueReviews(d, '2027-12-31')).toEqual([]);
    // 중간에 틀려도 맞힌 횟수 다섯 번이면 졸업
    let e = emptyData();
    e = grade(e, '역지사지', true, '2026-11-30');
    e = grade(e, '역지사지', false, '2026-12-01');
    for (let i = 0; i < 3; i++) e = grade(e, '역지사지', true, '2026-12-05');
    expect(isMastered(e.cards['역지사지'])).toBe(false);
    e = grade(e, '역지사지', true, '2026-12-06');
    expect(isMastered(e.cards['역지사지'])).toBe(true);
  });

  it('오늘 퀴즈 = 안 푼 오늘의 성어 + 기한 된 복습', () => {
    let d = fixToday(emptyData(), '2026-11-30');
    const today = d.today!.ids;
    expect(quizIds(d, '2026-11-30')).toEqual({ fresh: today, review: [] });
    for (const id of today) d = grade(d, id, true, '2026-11-30');
    expect(quizIds(d, '2026-11-30').fresh).toEqual([]);
    d = fixToday(d, '2026-12-01');
    const q = quizIds(d, '2026-12-01');
    expect(q.fresh).toHaveLength(3);
    expect([...q.review].sort()).toEqual([...today].sort());
  });
});

describe('퀴즈 문제', () => {
  it('뜻 문제: 보기 4개, 중복 없고 정답 1개', () => {
    for (let i = 0; i < 60; i++) {
      const x = IDIOMS[(i * 7) % IDIOMS.length];
      const q = meaningQuestion(x.id, seeded(`m${i}`));
      expect(q.choices).toHaveLength(4);
      expect(new Set(q.choices.map((c) => c.main)).size).toBe(4);
      expect(q.choices[q.answer].main).toBe(x.id);
      expect(q.choices.filter((c) => c.main === x.id)).toHaveLength(1);
    }
  });

  it('빈칸 문제: 한 글자를 비우고, 소리가 다른 보기 4개, 다른 성어가 되는 보기 없음', () => {
    const ids = new Set(IDIOMS.map((x) => x.id));
    for (let i = 0; i < IDIOMS.length; i++) {
      const x = IDIOMS[i];
      const q = blankQuestion(x.id, seeded(`b${i}`));
      expect(q.blank).toBeGreaterThanOrEqual(0);
      expect(q.blank).toBeLessThan(4);
      expect(q.choices).toHaveLength(4);
      expect(new Set(q.choices.map((c) => c.main)).size).toBe(4);
      expect(q.choices[q.answer].main).toBe(Array.from(x.id)[q.blank]);
      expect(q.choices[q.answer].sub).toBe(Array.from(x.hanja)[q.blank]);
      for (const [k, c] of q.choices.entries()) {
        if (k === q.answer) continue;
        const s = Array.from(x.id);
        s[q.blank] = c.main;
        expect(ids.has(s.join(''))).toBe(false);
      }
      const b = blanked(q);
      expect(Array.from(b.sound)[q.blank]).toBe('○');
      expect(b.sound.replace('○', q.choices[q.answer].main)).toBe(x.id);
    }
    const fixed = blankQuestion('일석이조', seeded('x'), 2);
    expect(blanked(fixed)).toEqual({ sound: '일석○조', hanja: '一石○鳥' });
  });

  it('문제 묶음: 오늘의 성어는 뜻 + 빈칸, 복습은 하나씩', () => {
    const qs = makeQuiz(['일석이조', '우공이산'], ['새옹지마'], seeded('q'));
    expect(qs).toHaveLength(5);
    expect(qs.filter((q) => q.id === '일석이조').map((q) => q.type).sort()).toEqual(['blank', 'meaning']);
  });
});

describe('연속 일수·주간 도장', () => {
  it('오늘(아직이면 어제)부터 이어진 날 수, 끊기면 다시', () => {
    expect(streak([], '2026-11-30')).toBe(0);
    expect(streak(['2026-11-28', '2026-11-29', '2026-11-30'], '2026-11-30')).toBe(3);
    expect(streak(['2026-11-28', '2026-11-29'], '2026-11-30')).toBe(2);
    expect(streak(['2026-11-27', '2026-11-29'], '2026-11-30')).toBe(1);
    expect(streak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01')).toBe(3);
  });
  it('이번 주 월~일 도장', () => {
    const w = weekStamps(['2026-11-30', '2026-11-29'], '2026-11-30'); // 2026-11-30은 월요일
    expect(w).toHaveLength(7);
    expect(w[0]).toEqual({ day: '2026-11-30', done: true, future: false });
    expect(w[6]).toMatchObject({ day: '2026-12-06', future: true });
    const w2 = weekStamps(['2026-12-02'], '2026-12-03');
    expect(w2.map((s) => s.done)).toEqual([false, false, true, false, false, false, false]);
  });
});

describe('저장 복원', () => {
  it('저장한 그대로 복원하고, 깨진 값은 버린다', () => {
    let d = fixToday({ ...emptyData(), onboarded: true }, '2026-11-30');
    d = grade(d, '일석이조', true, '2026-11-30');
    d = grade(d, '우공이산', false, '2026-11-30');
    d = markViewed(d, '2026-11-30', d.today!.ids[1]);
    expect(restore(JSON.stringify(d))).toEqual(d);
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨짐')).toEqual(emptyData());
    const bad = restore(JSON.stringify({ onboarded: 'yes', cards: { 없는성어: { stage: 1, due: '2026-11-30' }, 일석이조: { stage: 99, due: '2026-12-01', wrong: -3 }, 우공이산: { stage: 'x' } }, days: ['2026-11-30', 'x', '2026-11-30'], today: { day: '2026-11-30', ids: ['일석이조'] } }));
    expect(bad.onboarded).toBe(false);
    expect(Object.keys(bad.cards)).toEqual(['일석이조']);
    expect(bad.cards['일석이조']).toMatchObject({ stage: MASTER, wrong: 0 });
    expect(bad.days).toEqual(['2026-11-30']);
    expect(bad.today).toBeNull();
  });
});

describe('그림·공유', () => {
  it('그림 SVG에는 글자(text)가 없다', () => {
    for (const svg of [cardBg(), logoSvg(), scrollSvg(), stampSvg()]) {
      expect(svg).not.toMatch(/<text|<tspan/);
      expect(svg).not.toMatch(/[가-힣一-鿿]/u);
    }
  });
  it('공유 문구와 줄바꿈', () => {
    const m = shareMessage('일석이조', '一石二鳥', '한 가지 일로 두 가지 이득', 'intoss://x');
    expect(m).toContain('일석이조(一石二鳥)');
    expect(m).toContain('intoss://x');
    const lines = wrapText((s) => s.length, '가나다라마바사아자차카타파하', 5, 2);
    expect(lines).toEqual(['가나다라마', '바사아자…']);
    expect(wrapText((s) => s.length, '오늘 바로 쓰는 예문이에요', 8, 3)).toEqual(['오늘 바로 쓰는', '예문이에요']);
  });
  it('화면 소스에 점수 경쟁·보상 표현이 없다', () => {
    const src = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
    for (const w of ['랭킹', '포인트', '리워드', '상금', '경품', '순위']) expect(src).not.toContain(w);
  });
});
