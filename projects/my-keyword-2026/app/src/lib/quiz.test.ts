import { describe, expect, it } from 'vitest';
import { KEYWORDS, PAIR_TITLES, QUESTIONS } from './keywords';
import { artSvg, lockSvg } from './art';
import appSrc from '../App.tsx?raw';
import shareSrc from './shareImage.ts?raw';
import keywordsSrc from './keywords.ts?raw';
import { CODE_CHARS, addFriend, countdown, dayOf, decodeCode, distance, emptyData, encodeCode, finish, friendCodeError, isUnlocked, josa, myKeyword, normalizeCode, pairOf, removeFriend, restore, resultOf } from './quiz';

/** 4^8 = 65,536가지 모든 답 조합 */
function* allAnswers(): Generator<number[]> {
  for (let n = 0; n < 4 ** 8; n++) yield Array.from({ length: 8 }, (_, i) => Math.floor(n / 4 ** i) % 4);
}

const FORTUNE = ['궁합', '운세', '행운', '사주', '타로', '점괘', '길일', '신년운', '오늘의 운'];
const BANNED = ['죽', '사망', '병', '아프', '아픈', '재난', '사고', '지진', '외모', '얼굴', '뚱뚱', '못생', '남자', '여자', '성별', '실패', '불행', '최악', '나쁜', '점수', '순위', '등수', 'MBTI', '%'];

describe('질문과 키워드 데이터', () => {
  it('질문 8개, 질문마다 보기 4개(빈 문구 없음), 축마다 질문 2개', () => {
    expect(QUESTIONS).toHaveLength(8);
    for (const q of QUESTIONS) {
      expect(q.options).toHaveLength(4);
      for (const o of q.options) expect(o.label.trim().length).toBeGreaterThan(0);
      expect(new Set(q.options.map((o) => o.weight)).size).toBe(4);
    }
    for (const axis of [0, 1, 2, 3]) expect(QUESTIONS.filter((q) => q.axis === axis)).toHaveLength(2);
  });
  it('키워드 16종, 이름 중복 없음, 항목이 모두 채워짐', () => {
    expect(KEYWORDS).toHaveLength(16);
    expect(KEYWORDS.map((k) => k.id)).toEqual(Array.from({ length: 16 }, (_, i) => i));
    expect(new Set(KEYWORDS.map((k) => k.name)).size).toBe(16);
    for (const k of KEYWORDS) {
      for (const v of [k.name, k.summary, k.resolve, k.give, k.together, ...k.strengths, ...k.plan]) expect(v.trim().length, k.name).toBeGreaterThan(0);
      expect(k.strengths).toHaveLength(3);
      expect(k.plan).toHaveLength(3);
    }
  });
  it('검수 주의 단어 없음(외모·성별·질병·재난·죽음·부정 낙인·점수·순위·상표)', () => {
    const texts = [...QUESTIONS.flatMap((q) => [q.title, ...q.options.map((o) => o.label)]), ...KEYWORDS.flatMap((k) => [k.name, k.summary, k.resolve, k.give, k.together, ...k.strengths, ...k.plan]), ...PAIR_TITLES];
    for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) texts.push(pairOf(a, b).line, pairOf(a, b).together);
    const all = texts.join(' ');
    for (const w of BANNED) expect(all.includes(w), w).toBe(false);
  });
  it('운세처럼 보이는 낱말 없음(궁합·운세·행운·사주·타로·점괘·길일) — 화면·공유 카드·키워드 데이터', () => {
    for (const src of [appSrc, shareSrc, keywordsSrc]) for (const w of FORTUNE) expect(src.includes(w), w).toBe(false);
  });
  it('그림 16장이 모두 서로 다르고 글자가 없음', () => {
    const svgs = KEYWORDS.map((k) => artSvg(k.id));
    expect(new Set(svgs).size).toBe(16);
    for (const s of [...svgs, lockSvg()]) {
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).not.toMatch(/<text|<tspan/);
    }
  });
});

describe('결과 매핑', () => {
  it('모든 답 조합(65,536가지)이 16종 중 하나로 매핑되고 16종 모두 도달 가능', () => {
    const count = new Array(16).fill(0);
    let n = 0;
    for (const a of allAnswers()) {
      const r = resultOf(a);
      expect(Number.isInteger(r) && r >= 0 && r < 16).toBe(true);
      count[r]++;
      n++;
    }
    expect(n).toBe(65536);
    expect(count.every((c) => c > 0)).toBe(true);
    // 축이 대칭이라 16종이 똑같이 나온다
    expect(new Set(count).size).toBe(1);
  });
  it('같은 답이면 항상 같은 결과', () => {
    const a = [0, 1, 2, 3, 3, 2, 1, 0];
    const r = resultOf(a);
    for (let i = 0; i < 10; i++) expect(resultOf([...a])).toBe(r);
    expect(resultOf([0, 0, 0, 0, 0, 0, 0, 0])).toBe(15); // 전부 첫 보기 → 모험
    expect(resultOf([3, 3, 3, 3, 3, 3, 3, 3])).toBe(0); // 전부 마지막 보기 → 단단함
    expect(KEYWORDS[resultOf([0, 0, 0, 0, 0, 0, 0, 0])].name).toBe('모험');
  });
  it('잘못된 답 개수·보기 번호는 거절', () => {
    expect(() => resultOf([0, 1, 2])).toThrow();
    expect(() => resultOf([0, 0, 0, 0, 0, 0, 0, 4])).toThrow();
  });
});

describe('친구 코드', () => {
  it('모든 답 조합: 6자리, 허용 글자만, 인코딩 → 디코딩이 그대로 돌아옴', () => {
    const seen = new Set<string>();
    const wrong: string[] = [];
    const ok = new RegExp(`^[${CODE_CHARS}]{6}$`);
    for (const a of allAnswers()) {
      const c = encodeCode(a);
      const d = decodeCode(c);
      if (!ok.test(c) || !d || d.answers.join() !== a.join() || d.keyword !== resultOf(a)) wrong.push(`${a.join('')}→${c}`);
      seen.add(c);
    }
    expect(wrong).toEqual([]);
    expect(seen.size).toBe(65536);
  }, 30000);
  it('소문자·띄어쓰기·하이픈은 정리해서 받음', () => {
    const c = encodeCode([1, 2, 3, 0, 1, 2, 3, 0]);
    expect(decodeCode(c.toLowerCase())).not.toBeNull();
    expect(decodeCode(` ${c.slice(0, 3)}-${c.slice(3)} `)).not.toBeNull();
    expect(normalizeCode(' ab-c d ')).toBe('ABCD');
  });
  it('잘못된 코드는 null(길이·글자·확인값)', () => {
    expect(decodeCode('')).toBeNull();
    expect(decodeCode('ABC')).toBeNull();
    expect(decodeCode('ABCDEFG')).toBeNull();
    expect(decodeCode('O0I1AB')).toBeNull();
    // 한 글자만 바꾼 코드는 거의 모두 거절된다
    let bad = 0;
    let total = 0;
    for (const a of [[0, 0, 0, 0, 0, 0, 0, 0], [1, 2, 3, 0, 1, 2, 3, 0], [3, 3, 3, 3, 3, 3, 3, 3]]) {
      const c = encodeCode(a);
      for (let i = 0; i < 6; i++)
        for (const ch of CODE_CHARS) {
          if (ch === c[i]) continue;
          total++;
          if (!decodeCode(c.slice(0, i) + ch + c.slice(i + 1))) bad++;
        }
    }
    expect(bad / total).toBeGreaterThan(0.99);
  });
});

describe('친구 비교', () => {
  it('16 x 16 = 256조합 모두 이름·문구·함께 할 일이 있고 긍정적', () => {
    let n = 0;
    for (let a = 0; a < 16; a++)
      for (let b = 0; b < 16; b++) {
        const p = pairOf(a, b);
        expect(PAIR_TITLES).toContain(p.title);
        expect(p.line.length).toBeGreaterThan(15);
        expect(p.line).toContain('2026');
        expect(p.together.length).toBeGreaterThan(0);
        expect(p.line).not.toMatch(/undefined|NaN/);
        n++;
      }
    expect(n).toBe(256);
  });
  it('순서를 바꿔도 같은 조합 이름, 같은 키워드끼리는 쌍둥이', () => {
    for (let a = 0; a < 16; a++) {
      expect(pairOf(a, a).title).toBe('쌍둥이 같은 사이');
      for (let b = 0; b < 16; b++) expect(pairOf(a, b).title).toBe(pairOf(b, a).title);
    }
    expect(distance(0, 15)).toBe(4);
    expect(pairOf(0, 15).title).toBe('정반대라 더 빛나는 조합');
  });
  it('조사(을/를, 과/와, 이/가)가 받침에 맞게 붙음', () => {
    expect(josa('힘', '과', '와')).toBe('힘과');
    expect(josa('여유', '과', '와')).toBe('여유와');
    expect(josa('어깨', '이', '가')).toBe('어깨가');
    expect(pairOf(1, 4).line).toContain('편안한 여유와 믿음직한 어깨가');
  });
});

describe('2027 다짐 카드 잠금', () => {
  it('12월 31일 23:59까지 잠김, 1월 1일 0시부터 열림', () => {
    expect(isUnlocked(new Date(2026, 10, 30, 20, 0))).toBe(false);
    expect(isUnlocked(new Date(2026, 11, 31, 23, 59, 59))).toBe(false);
    expect(isUnlocked(new Date(2027, 0, 1, 0, 0, 0))).toBe(true);
    expect(isUnlocked(new Date(2027, 5, 1))).toBe(true);
  });
  it('카운트다운: D-day와 남은 시간', () => {
    expect(countdown(new Date(2026, 10, 30, 20, 10)).dday).toBe(32);
    expect(countdown(new Date(2026, 11, 31, 9, 0)).dday).toBe(1);
    const c = countdown(new Date(2026, 11, 31, 22, 30));
    expect([c.days, c.hours, c.minutes]).toEqual([0, 1, 30]);
    expect(countdown(new Date(2027, 0, 2)).dday).toBe(0);
  });
});

describe('날짜 경계(12월 출시)', () => {
  it('12월 1일 0시: D-31, 정확히 31일 남음', () => {
    const c = countdown(new Date(2026, 11, 1, 0, 0, 0));
    expect(c.dday).toBe(31);
    expect([c.days, c.hours, c.minutes]).toEqual([31, 0, 0]);
  });
  it('12월 내내 D-day는 하루에 1씩 줄고 0이 되지 않음', () => {
    for (let d = 1; d <= 31; d++) {
      for (const [h, m] of [[0, 0], [12, 0], [23, 59]]) {
        const now = new Date(2026, 11, d, h, m);
        expect(countdown(now).dday, `12/${d} ${h}:${m}`).toBe(32 - d);
        expect(isUnlocked(now)).toBe(false);
      }
    }
  });
  it('12월 31일 23:59:59.5에도 잠겨 있고 남은 시간은 0분이 아니라 1분', () => {
    const now = new Date(2026, 11, 31, 23, 59, 59, 500);
    expect(isUnlocked(now)).toBe(false);
    const c = countdown(now);
    expect([c.dday, c.days, c.hours, c.minutes]).toEqual([1, 0, 0, 1]);
  });
  it('1월 1일 0시 0분 0초 정각에 열리고, 그 뒤로는 계속 열림(남은 시간 0)', () => {
    const at = new Date(2027, 0, 1, 0, 0, 0, 0);
    expect(isUnlocked(new Date(at.getTime() - 1))).toBe(false);
    expect(isUnlocked(at)).toBe(true);
    const c = countdown(at);
    expect([c.dday, c.days, c.hours, c.minutes]).toEqual([0, 0, 0, 0]);
    for (const t of [new Date(2027, 0, 1, 9), new Date(2027, 11, 31, 23, 59), new Date(2028, 1, 29)]) {
      expect(isUnlocked(t)).toBe(true);
      expect(countdown(t).dday).toBe(0);
    }
  });
  it('11월에 미리 해도 D-day가 맞음(11월 1일 = D-61)', () => {
    expect(countdown(new Date(2026, 10, 1, 8)).dday).toBe(61);
    expect(countdown(new Date(2026, 0, 1)).dday).toBe(365);
  });
  it('남은 시간 합이 실제 남은 분과 같음(12월 아무 시각)', () => {
    for (const now of [new Date(2026, 11, 5, 20, 10), new Date(2026, 11, 24, 7, 3, 20), new Date(2026, 11, 31, 0, 0, 1)]) {
      const c = countdown(now);
      const mins = Math.ceil((new Date(2027, 0, 1).getTime() - now.getTime()) / 60000);
      expect(c.days * 1440 + c.hours * 60 + c.minutes).toBe(mins);
      expect(c.hours).toBeLessThan(24);
      expect(c.minutes).toBeLessThan(60);
    }
  });
  it('기록 날짜는 기기 날짜 기준 YYYY-MM-DD(연말·연초)', () => {
    expect(dayOf(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(dayOf(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
  });
});

describe('친구 코드 입력 확인', () => {
  const mine = encodeCode([0, 1, 2, 3, 0, 1, 2, 3]);
  const friend = encodeCode([3, 3, 3, 3, 3, 3, 3, 3]);
  it('올바른 친구 코드는 통과(소문자·하이픈도)', () => {
    expect(friendCodeError(friend, mine)).toBe('');
    expect(friendCodeError(`${friend.slice(0, 3).toLowerCase()}-${friend.slice(3)}`, mine)).toBe('');
  });
  it('내 코드를 넣으면 안내', () => {
    expect(friendCodeError(mine, mine)).toContain('내 코드');
    expect(friendCodeError(mine.toLowerCase(), mine)).toContain('내 코드');
  });
  it('잘못된 코드는 다시 확인 안내', () => {
    expect(friendCodeError('ZZZZZZ', mine)).toContain('다시 확인');
    expect(friendCodeError('', mine)).toContain('다시 확인');
  });
});

describe('저장과 복원', () => {
  it('결과·친구 목록이 저장 후 그대로 복원(다시 열면 내 결과)', () => {
    const ans = [0, 1, 2, 3, 0, 1, 2, 3];
    let d = finish({ ...emptyData(), onboarded: true }, ans, '2026-11-30');
    const f1 = encodeCode([3, 3, 3, 3, 3, 3, 3, 3]);
    const f2 = encodeCode([0, 0, 0, 0, 0, 0, 0, 0]);
    d = addFriend(d, f1, '  민지  ', '2026-11-30');
    d = addFriend(d, f2.toLowerCase(), '', '2026-11-30');
    const r = restore(JSON.stringify(d));
    expect(r).toEqual(d);
    expect(r.onboarded).toBe(true);
    expect(myKeyword(r)?.id).toBe(resultOf(ans));
    expect(r.friends.map((f) => f.code)).toEqual([f2, f1]);
    expect(r.friends[1].name).toBe('민지');
  });
  it('같은 친구는 한 번만, 잘못된 코드는 추가 안 함, 빼기 가능', () => {
    const c = encodeCode([1, 1, 1, 1, 1, 1, 1, 1]);
    let d = addFriend(emptyData(), c, 'A', 'x');
    d = addFriend(d, c, 'B', 'y');
    expect(d.friends).toHaveLength(1);
    expect(d.friends[0].name).toBe('B');
    expect(addFriend(d, 'ZZZZZZ', 'C', 'z').friends.length).toBeLessThanOrEqual(2);
    expect(addFriend(d, 'nope', 'C', 'z')).toBe(d);
    expect(removeFriend(d, c).friends).toHaveLength(0);
  });
  it('깨진 저장값·이상한 값은 버림', () => {
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{broken')).toEqual(emptyData());
    expect(restore('"text"')).toEqual(emptyData());
    const r = restore(JSON.stringify({ onboarded: true, answers: [9, 9], friends: [{ code: 'BAD' }, null, 3] }));
    expect(r.answers).toBeNull();
    expect(r.friends).toEqual([]);
    expect(r.onboarded).toBe(true);
  });
});
