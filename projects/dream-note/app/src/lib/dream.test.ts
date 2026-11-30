import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATS, DREAMS, POPULAR, RELATED, chosung, dreamByWord, matchText, popularFor, searchDreams, similarDreams } from './dict';
import {
  MAX_LEN, addDays, canSave, clampLine, deleteEntry, emptyData, frequentDreams, last7, lineLength, markBlank, restore, saveEntry, stampDays, streak, type Data,
} from './store';
import { ART_KEYS, artKeyFor, artSvg, logoSvg } from './art';
import { BANNED_GROUPS, findBanned } from './banned';
import { headline } from './shareImage';

const TODAY = '2026-11-30';
const allText = (d: (typeof DREAMS)[number]) => [d.word, d.title, d.summary, d.tip, ...d.aliases, ...d.cases.flatMap((c) => [c.when, c.meaning])].join('\n');

describe('꿈 사전', () => {
  it('키워드는 200개 이상이고 겹치지 않는다', () => {
    expect(DREAMS.length).toBeGreaterThanOrEqual(200);
    const words = DREAMS.map((d) => d.word.replace(/\s/g, ''));
    expect(new Set(words).size).toBe(DREAMS.length);
  });
  it('모든 키워드에 한 줄 풀이·길몽/주의/평범·상황별 풀이 2~3개·행동 팁이 있다', () => {
    for (const d of DREAMS) {
      expect(d.summary.length, d.word).toBeGreaterThan(5);
      expect(lineLength(d.summary), d.word).toBeLessThanOrEqual(40);
      expect(['good', 'care', 'plain']).toContain(d.tone);
      expect(d.cases.length, d.word).toBeGreaterThanOrEqual(2);
      expect(d.cases.length, d.word).toBeLessThanOrEqual(3);
      for (const c of d.cases) expect(c.when && c.meaning, d.word).toBeTruthy();
      expect(d.tip.length, d.word).toBeGreaterThan(5);
      expect(d.title).toBe(`${d.word} 꿈`);
      expect(CATS.map((c) => c.id)).toContain(d.cat);
    }
  });
  it('8개 갈래마다 20개 이상, 한국에서 많이 찾는 꿈이 다 들어 있다', () => {
    for (const c of CATS) expect(DREAMS.filter((d) => d.cat === c.id).length, c.label).toBeGreaterThanOrEqual(20);
    for (const w of ['돼지', '뱀', '똥', '이빨 빠지는', '물', '불', '돈', '시험', '쫓기는', '날아다니는', '조상', '아기', '결혼', '집', '차']) expect(dreamByWord(w), w).not.toBeNull();
  });
  it('인기 목록·이어 보기 목록은 모두 사전에 있고, 많이 찾는 꿈 칩은 날마다 바뀐다', () => {
    for (const w of POPULAR) expect(dreamByWord(w), w).not.toBeNull();
    for (const [w, list] of Object.entries(RELATED)) {
      expect(dreamByWord(w), w).not.toBeNull();
      for (const x of list) expect(dreamByWord(x), `${w}→${x}`).not.toBeNull();
    }
    const pop = popularFor(TODAY);
    expect(pop.length).toBe(10);
    expect(new Set(pop.map((d) => d.word)).size).toBe(10);
    expect(pop[0].word).toBe('돼지');
    expect(popularFor(TODAY).map((d) => d.word)).toEqual(pop.map((d) => d.word));
    expect(popularFor(addDays(TODAY, 1)).map((d) => d.word)).not.toEqual(pop.map((d) => d.word));
  });
});

describe('검색', () => {
  it('초성으로 찾는다(ㄷㅈ → 돼지, ㅂ → 뱀)', () => {
    expect(chosung('돼지')).toBe('ㄷㅈ');
    expect(searchDreams('ㄷㅈ')[0].word).toBe('돼지');
    expect(searchDreams('ㅂ').map((d) => d.word)).toContain('뱀');
    expect(searchDreams('ㅇㅃ').map((d) => d.word)).toContain('이빨 빠지는');
  });
  it('부분·섞어 쓰기·띄어쓰기 무시·끝의 "꿈"도 찾는다', () => {
    expect(searchDreams('빠지').map((d) => d.word)).toEqual(expect.arrayContaining(['이빨 빠지는', '물에 빠지는']));
    expect(searchDreams('돼ㅈ')[0].word).toBe('돼지');
    expect(searchDreams('이빨빠지는')[0].word).toBe('이빨 빠지는');
    expect(searchDreams('뱀꿈')[0].word).toBe('뱀');
    expect(matchText('머리카락 자르는', '카락')).toBeGreaterThan(0);
  });
  it('다른 이름으로도 찾고, 없는 말은 빈 결과', () => {
    expect(searchDreams('구렁이').map((d) => d.word)).toContain('뱀');
    expect(searchDreams('치아').map((d) => d.word)).toContain('이빨 빠지는');
    expect(searchDreams('대변').map((d) => d.word)).toContain('똥');
    expect(searchDreams('ㅋㅋㅋㅋㅋ')).toEqual([]);
    expect(searchDreams('   ')).toEqual([]);
  });
  it('키워드 시작 일치가 먼저 나온다', () => {
    const r = searchDreams('물');
    expect(r[0].word).toBe('물');
    expect(r.map((d) => d.word)).toContain('물고기');
  });
});

describe('비슷한 꿈', () => {
  it('모든 꿈에 비슷한 꿈 3개 이상, 자기 자신·중복 없음', () => {
    for (const d of DREAMS) {
      const s = similarDreams(d.word, 4);
      expect(s.length, d.word).toBeGreaterThanOrEqual(3);
      expect(s.map((x) => x.word)).not.toContain(d.word);
      expect(new Set(s.map((x) => x.word)).size).toBe(s.length);
    }
  });
  it('이어 보기 목록이 먼저 나온다', () => {
    expect(similarDreams('돼지').map((d) => d.word).slice(0, 2)).toEqual(['돈', '똥']);
    expect(similarDreams('없는꿈')).toEqual([]);
  });
});

describe('검수 금지 표현', () => {
  it('금지어 검사기가 복권 번호·성별 예측·불행 예언 표현을 잡는다', () => {
    expect(findBanned('오늘 로또 번호는 7')).toContain('로또');
    expect(findBanned('이 태몽은 아들이에요')).toContain('아들');
    expect(findBanned('곧 불행이 닥쳐요')).toContain('불행');
    expect(findBanned('가족이 병에 걸릴 수 있어요')).toContain('병에 걸');
    expect(findBanned('딸기를 나눠 먹음')).toEqual([]);
  });
  it('꿈 사전 풀이 전부에 금지 표현이 없다', () => {
    for (const d of DREAMS) expect(findBanned(allText(d)), d.word).toEqual([]);
  });
  it('화면·공유 카드 소스 문구에도 금지 표현이 없다', () => {
    const src = join(__dirname, '..');
    const files = ['App.tsx', ...readdirSync(join(src, 'lib')).filter((f) => /\.ts$/.test(f) && !/test|banned|dict/.test(f)).map((f) => `lib/${f}`)];
    for (const f of files) expect(findBanned(readFileSync(join(src, f), 'utf8')), f).toEqual([]);
    expect(Object.keys(BANNED_GROUPS)).toEqual(['money', 'gender', 'doom', 'medical']);
  });
  it('죽음·재난 꿈도 생활 조언으로, 태몽 관련 꿈에 성별 표현 없음', () => {
    for (const w of ['죽는', '지진', '태풍', '홍수', '귀신', '장례식장', '수술']) expect(findBanned(allText(dreamByWord(w)!)), w).toEqual([]);
    expect(dreamByWord('죽는')!.summary).toMatch(/변화|정리|새로/);
    for (const w of ['임신', '아기', '출산', '임신한 배']) expect(allText(dreamByWord(w)!)).not.toMatch(/아들|딸[^기]|성별|남자|여자/);
  });
});

describe('기록장', () => {
  const base = (): Data => ({ ...emptyData(), onboarded: true });
  it('한 줄 60자·줄바꿈·태그 3개 제한, 빈 기록 거부', () => {
    expect(lineLength(clampLine('가'.repeat(80)))).toBe(MAX_LEN);
    expect(clampLine('첫 줄\n둘째')).toBe('첫 줄 둘째');
    expect(canSave('', [])).toBe(false);
    expect(canSave('', ['뱀'])).toBe(true);
    const d = saveEntry(base(), TODAY, '  큰 뱀이 마당에  ', ['뱀', '집', '뱀', '없는말', '물', '불'], 'wonder', 1);
    expect(d.entries[TODAY]).toEqual({ text: '큰 뱀이 마당에', tags: ['뱀', '집', '물'], mood: 'wonder', at: 1 });
    expect(saveEntry(base(), TODAY, '   ', [], null, 1)).toEqual(base());
  });
  it('저장 → 복원하면 그대로, 깨진 값은 버린다', () => {
    let d = saveEntry(base(), TODAY, '날아다니는 꿈', ['날아다니는'], 'flutter', 5);
    d = markBlank(d, '2026-11-28');
    d = { ...d, recent: ['뱀', '돼지'] };
    expect(restore(JSON.stringify(d))).toEqual(d);
    expect(restore(null)).toEqual(emptyData());
    expect(restore('{깨짐')).toEqual(emptyData());
    const bad = restore(JSON.stringify({ onboarded: true, entries: { 'x-1': { text: 'a' }, '2026-11-01': { text: '', tags: ['없음'] }, '2026-11-02': { text: '물', tags: ['물', 3], mood: '이상함' } }, blanks: ['2026-11-02', 'zz'], recent: ['뱀', '없음'] }));
    expect(Object.keys(bad.entries)).toEqual(['2026-11-02']);
    expect(bad.entries['2026-11-02']).toEqual({ text: '물', tags: ['물'], mood: null, at: 0 });
    expect(bad.blanks).toEqual([]);
    expect(bad.recent).toEqual(['뱀']);
  });
  it('지우기, 기억 안 나는 날 도장, 기록하면 꿈 도장으로 바뀜', () => {
    let d = markBlank(base(), TODAY);
    expect(d.blanks).toEqual([TODAY]);
    d = saveEntry(d, TODAY, '물', ['물'], null, 1);
    expect(d.blanks).toEqual([]);
    expect(markBlank(d, TODAY)).toBe(d);
    expect(deleteEntry(d, TODAY).entries[TODAY]).toBeUndefined();
  });
});

describe('아침 출석', () => {
  it('연속 일수: 오늘 안 했으면 어제까지, 끊기면 다시, 해 넘김', () => {
    const days = ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'];
    expect(streak(days, TODAY)).toBe(4);
    expect(streak([...days, TODAY], TODAY)).toBe(5);
    expect(streak(['2026-11-27', '2026-11-28'], TODAY)).toBe(0);
    expect(streak([], TODAY)).toBe(0);
    expect(streak(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
  });
  it('최근 7일 도장: 꿈 기록·기억 안 남·없음', () => {
    let d = saveEntry(emptyData(), '2026-11-29', '돼지', ['돼지'], null, 1);
    d = markBlank(d, '2026-11-27');
    const s = last7(d, TODAY);
    expect(s.length).toBe(7);
    expect(s[0].day).toBe('2026-11-24');
    expect(s[6].day).toBe(TODAY);
    expect(s.map((x) => x.kind)).toEqual(['none', 'none', 'none', 'blank', 'none', 'dream', 'none']);
    expect(stampDays(d)).toEqual(['2026-11-27', '2026-11-29']);
  });
});

describe('자주 꾸는 꿈', () => {
  it('태그 횟수 순, 같으면 최근에 꾼 꿈이 앞', () => {
    let d = emptyData();
    d = saveEntry(d, '2026-11-01', 'a', ['뱀', '물'], null, 1);
    d = saveEntry(d, '2026-11-05', 'b', ['뱀', '돼지'], null, 1);
    d = saveEntry(d, '2026-11-09', 'c', ['돼지', '물'], null, 1);
    d = saveEntry(d, '2026-11-10', 'd', ['뱀'], null, 1);
    d = saveEntry(d, '2026-11-11', 'e', ['집'], null, 1);
    const f = frequentDreams(d, 5);
    expect(f.map((x) => [x.word, x.count])).toEqual([['뱀', 3], ['물', 2], ['돼지', 2], ['집', 1]]);
    expect(frequentDreams(d, 2).length).toBe(2);
    expect(frequentDreams(emptyData())).toEqual([]);
  });
});

describe('그림·공유 카드', () => {
  it('아이콘 SVG는 글자가 없고, 모든 꿈이 그림을 갖는다', () => {
    for (const k of ART_KEYS) {
      const s = artSvg(k);
      expect(s.startsWith('<svg')).toBe(true);
      expect(s).not.toMatch(/<text|<tspan/);
    }
    expect(logoSvg()).not.toMatch(/<text/);
    for (const d of DREAMS) expect(ART_KEYS).toContain(artKeyFor(d));
    expect(artKeyFor(dreamByWord('돼지')!)).toBe('돼지');
    expect(artKeyFor(dreamByWord('용')!)).toBe('animal');
  });
  it('공유 카드 문구: "오늘 내 꿈은 ○○ 꿈 — 길몽!"', () => {
    expect(headline('돼지 꿈', '길몽')).toBe('오늘 내 꿈은 돼지 꿈 — 길몽!');
  });
});
