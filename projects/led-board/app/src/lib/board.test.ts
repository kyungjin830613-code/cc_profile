import { describe, expect, it } from 'vitest';
import {
  BGS,
  COLORS,
  PHRASES,
  RECENT_MAX,
  STAR_MAX,
  addRecent,
  cleanText,
  contrast,
  emptyData,
  fitFont,
  fixColor,
  fontPx,
  readable,
  restore,
  scrollSec,
  serialize,
  textLen,
  toggleStar,
} from './board';

describe('문구 다듬기', () => {
  it('줄바꿈·탭은 공백, 연속 공백은 하나', () => {
    expect(cleanText('여기\n예요\t  !')).toBe('여기 예요 !');
  });
  it('앞 공백은 지우고 뒤 공백은 입력 중이라 둔다', () => {
    expect(cleanText('  안녕 ')).toBe('안녕 ');
  });
  it('60자까지, 이모지는 한 글자', () => {
    expect(textLen(cleanText('가'.repeat(80)))).toBe(60);
    expect(textLen('😀😀')).toBe(2);
    expect(textLen(cleanText('😀'.repeat(70)))).toBe(60);
  });
});

describe('색 대비', () => {
  it('흑백은 21:1', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0);
  });
  it('검정·남색 바탕에는 모든 글자색이 읽힌다', () => {
    for (const c of COLORS) {
      expect(readable(c.id, 'black')).toBe(true);
      expect(readable(c.id, 'navy')).toBe(true);
    }
  });
  it('흰 바탕에 흰·호박색·초록·하늘은 막힌다', () => {
    expect(readable('white', 'white')).toBe(false);
    expect(readable('amber', 'white')).toBe(false);
    expect(readable('green', 'white')).toBe(false);
    expect(readable('cyan', 'white')).toBe(false);
  });
  it('흰 바탕에 읽히는 색이 적어도 하나 있다', () => {
    expect(COLORS.some((c) => readable(c.id, 'white'))).toBe(true);
  });
  it('안 읽히는 색은 읽히는 색으로 바꾼다', () => {
    expect(readable(fixColor('white', 'white'), 'white')).toBe(true);
    expect(fixColor('amber', 'black')).toBe('amber');
  });
  it('바탕 3가지가 모두 있다', () => {
    expect(BGS.map((b) => b.id)).toEqual(['black', 'navy', 'white']);
  });
});

describe('크기·속도', () => {
  it('글자 크기는 높이 비율', () => {
    expect(fontPx('m', 400)).toBe(168);
    expect(fontPx('l', 400)).toBe(240);
    expect(fontPx('xl', 400)).toBe(312);
    expect(fontPx('m', 10)).toBe(12);
  });
  it('멈춤: 좁으면 그대로, 넓으면 92%에 맞춤', () => {
    expect(fitFont(200, 300, 390, 400)).toBe(200);
    expect(fitFont(200, 1000, 390, 400)).toBe(Math.floor((200 * 390 * 0.92) / 1000));
  });
  it('멈춤: 아주 길어도 최소 크기', () => {
    expect(fitFont(200, 100000, 390, 400)).toBe(48);
  });
  it('흐르기 시간 = (글자 폭 + 화면 폭) ÷ (글자 크기 × 속도)', () => {
    expect(scrollSec(100, 1000, 390, 2)).toBeCloseTo(1390 / 260, 2);
    expect(scrollSec(100, 1000, 390, 1)).toBeGreaterThan(scrollSec(100, 1000, 390, 3));
  });
  it('짧은 글자도 최소 2초', () => {
    expect(scrollSec(300, 10, 10, 3)).toBe(2);
  });
});

describe('최근·즐겨찾기', () => {
  it('최근은 맨 앞에, 같은 문구는 하나만', () => {
    expect(addRecent(['a', 'b'], 'b')).toEqual(['b', 'a']);
    expect(addRecent(['a'], '  ')).toEqual(['a']);
  });
  it(`최근은 ${RECENT_MAX}개까지`, () => {
    let l: string[] = [];
    for (let i = 0; i < 20; i++) l = addRecent(l, `문구${i}`);
    expect(l.length).toBe(RECENT_MAX);
    expect(l[0]).toBe('문구19');
  });
  it('별표 켜고 끄기', () => {
    expect(toggleStar([], '여기예요!')).toEqual(['여기예요!']);
    expect(toggleStar(['여기예요!'], '여기예요!')).toEqual([]);
  });
  it(`즐겨찾기는 ${STAR_MAX}개까지`, () => {
    let l: string[] = [];
    for (let i = 0; i < 30; i++) l = toggleStar(l, `s${i}`);
    expect(l.length).toBe(STAR_MAX);
  });
  it('바로 쓰는 문구 3묶음 15개, 60자 이내', () => {
    expect(PHRASES.length).toBe(3);
    expect(PHRASES.flatMap((p) => p.items).length).toBe(15);
    for (const t of PHRASES.flatMap((p) => p.items)) expect(cleanText(t)).toBe(t);
  });
});

describe('저장 복원', () => {
  it('빈 값은 기본값', () => {
    expect(restore(null).data).toEqual(emptyData());
  });
  it('깨진 값', () => {
    expect(restore('{').broken).toBe(true);
    expect(restore('{"v":3}').broken).toBe(true);
  });
  it('왕복', () => {
    const d = { ...emptyData(), text: '앵콜!', color: 'pink' as const, bg: 'navy' as const, mode: 'still' as const, speed: 3 as const, size: 'xl' as const, blink: true, turn: true, dots: false, recent: ['앵콜!'], stars: ['사랑해요'] };
    expect(restore(serialize(d)).data).toEqual(d);
  });
  it('이상한 값은 고친다', () => {
    const { data } = restore(JSON.stringify({ v: 1, text: 'a\nb', color: 'gold', bg: 'white', mode: 'zig', speed: 9, size: 's', recent: ['x', 'x', 3, '', 'y'], stars: 'nope' }));
    expect(data).toMatchObject({ text: 'a b', bg: 'white', mode: 'scroll', speed: 2, size: 'l', recent: ['x', 'y'], stars: [] });
    expect(readable(data.color, data.bg)).toBe(true);
  });
  it('흰 바탕 + 흰 글자로 저장돼 있어도 읽히는 색으로', () => {
    const { data } = restore(JSON.stringify({ v: 1, color: 'white', bg: 'white' }));
    expect(data.color).not.toBe('white');
  });
});
