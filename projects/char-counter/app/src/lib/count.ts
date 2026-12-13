// 글자 수 세는 규칙. 서버 없이 기기 안에서만 센다.
// - 줄바꿈: CRLF(\r\n)·CR(\r)은 모두 LF(\n) 하나로 바꾼 뒤 센다(윈도우에서 붙여 넣어도 같은 값).
// - 글자: 눈에 보이는 한 글자(이모지 👨‍👩‍👧, 국기 🇰🇷, 결합 문자 é)를 1자로 센다(Intl.Segmenter, 없으면 코드 포인트).
// - 공백: 스페이스·탭·줄바꿈·전각 공백(U+3000)·줄 바꿈 없는 공백(U+00A0) 등 자바스크립트 \s 전부.
// - 줄바꿈 세는 법(nl): 1이면 줄바꿈 1자, 2이면 2자(\r\n으로 세는 채용 사이트 맞춤). 공백 포함·바이트에만 영향.
// - 바이트(한글 2): 영문·숫자·기호(0~127) 1바이트, 그 밖(한글·한자·전각)은 2바이트. 이모지는 UTF-16 두 칸이라 4바이트
//   (채용 사이트들이 쓰는 charCodeAt 방식과 같다).
// - 바이트(UTF-8): 실제 UTF-8 길이(한글 3, 영문 1, 이모지 4).
// - 줄 수: 빈 글이면 0, 아니면 줄바꿈 수 + 1(빈 줄도 한 줄).
// - 문단 수: 빈 줄(공백만 있는 줄 포함)로 나뉜 글 덩어리 수.

export type NewlineRule = 1 | 2;
export type Basis = 'with' | 'without' | 'byte2' | 'byte3';

export const BASIS_LABEL: Record<Basis, string> = {
  with: '공백 포함',
  without: '공백 제외',
  byte2: '바이트(한글 2)',
  byte3: '바이트(UTF-8)',
};
export const BASIS_UNIT: Record<Basis, string> = { with: '자', without: '자', byte2: '바이트', byte3: '바이트' };
export const BASES: Basis[] = ['with', 'without', 'byte2', 'byte3'];

export type Counts = {
  with: number;
  without: number;
  byte2: number;
  byte3: number;
  lines: number;
  paragraphs: number;
  /** 보이지 않는 문자(폭 없는 공백 U+200B 등) 수 */
  invisible: number;
};

/** 줄바꿈을 \n 하나로 */
export const normalize = (s: string): string => s.replace(/\r\n?/g, '\n');

type Seg = { segment(s: string): Iterable<{ segment: string }> };
let segmenter: Seg | null | undefined;
function getSegmenter(): Seg | null {
  if (segmenter !== undefined) return segmenter;
  try {
    const I = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => Seg }).Segmenter;
    segmenter = I ? new I('ko', { granularity: 'grapheme' }) : null;
  } catch {
    segmenter = null;
  }
  return segmenter;
}

/** 테스트용: Segmenter 없는 휴대폰 흉내 */
export function _setSegmenterForTest(on: boolean): void {
  segmenter = on ? undefined : null;
}

/** \uC55E \uAE00\uC790\uC5D0 \uBD99\uB294 \uCF54\uB4DC \uD3EC\uC778\uD2B8: ZWJ\u00B7\uC774\uCCB4 \uC120\uD0DD\uC790\u00B7\uACB0\uD569 \uBD80\uD638\u00B7\uD53C\uBD80\uC0C9\u00B7\uD0DC\uADF8 */
const JOIN_RANGES: [number, number][] = [
  [0x200d, 0x200d],
  [0xfe0e, 0xfe0f],
  [0x0300, 0x036f],
  [0x1ab0, 0x1aff],
  [0x20d0, 0x20ff],
  [0xfe20, 0xfe2f],
  [0x1f3fb, 0x1f3ff],
  [0xe0020, 0xe007f],
];
const cpOf = (ch: string): number => ch.codePointAt(0) ?? 0;
const isJoiner = (ch: string): boolean => JOIN_RANGES.some(([a, b]) => cpOf(ch) >= a && cpOf(ch) <= b);
const isRI = (ch: string): boolean => cpOf(ch) >= 0x1f1e6 && cpOf(ch) <= 0x1f1ff;

/** 눈에 보이는 글자 단위로 나눈다 */
export function graphemes(s: string): string[] {
  const seg = getSegmenter();
  if (seg) return Array.from(seg.segment(s), (x) => x.segment);
  // 대체: 코드 포인트 + 결합 문자·ZWJ 이어 붙이기·국기(지역 표시 2개) 묶기
  const out: string[] = [];
  let glue = false;
  for (const cp of Array.from(s)) {
    const last = out.length - 1;
    if (last >= 0 && (glue || isJoiner(cp))) {
      out[last] += cp;
      glue = cpOf(cp) === 0x200d;
      continue;
    }
    if (last >= 0 && isRI(cp) && isRI(out[last]) && Array.from(out[last]).length === 1) {
      out[last] += cp;
      continue;
    }
    out.push(cp);
    glue = false;
  }
  return out;
}

const SPACE = /^\s+$/;
const INVISIBLE_SET = new Set([0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0x00ad]);
const INVISIBLE_ALL = /[\u200B\u200C\u2060\uFEFF\u00AD]/g;

export const isSpace = (g: string): boolean => SPACE.test(g);
export const isInvisible = (g: string): boolean => g.length > 0 && Array.from(g).every((ch) => INVISIBLE_SET.has(cpOf(ch)));

/** 한 글자(그래핌)의 한글 2바이트 값 */
function byte2Of(g: string, nl: NewlineRule): number {
  if (g === '\n') return nl;
  let n = 0;
  for (let i = 0; i < g.length; i++) n += g.charCodeAt(i) <= 0x7f ? 1 : 2;
  return n;
}

/** 한 글자(그래핌)의 UTF-8 바이트 값 */
function byte3Of(g: string, nl: NewlineRule): number {
  if (g === '\n') return nl;
  let n = 0;
  for (let i = 0; i < g.length; i++) {
    const c = g.charCodeAt(i);
    if (c <= 0x7f) n += 1;
    else if (c <= 0x7ff) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < g.length) {
      const d = g.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        n += 4;
        i++;
      } else n += 3;
    } else n += 3; // 짝 없는 서로게이트는 U+FFFD(3바이트)로 저장된다
  }
  return n;
}

/** 한 글자가 기준별로 몇인지 */
export function unitOf(g: string, basis: Basis, nl: NewlineRule): number {
  switch (basis) {
    case 'with':
      return g === '\n' ? nl : 1;
    case 'without':
      return isSpace(g) ? 0 : 1;
    case 'byte2':
      return byte2Of(g, nl);
    case 'byte3':
      return byte3Of(g, nl);
  }
}

export function countText(raw: string, nl: NewlineRule = 1): Counts {
  const s = normalize(raw);
  const gs = graphemes(s);
  const c: Counts = { with: 0, without: 0, byte2: 0, byte3: 0, lines: 0, paragraphs: 0, invisible: 0 };
  for (const g of gs) {
    c.with += g === '\n' ? nl : 1;
    if (!isSpace(g)) c.without += 1;
    if (isInvisible(g)) c.invisible += 1;
    c.byte2 += byte2Of(g, nl);
    c.byte3 += byte3Of(g, nl);
  }
  if (s.length) {
    const lines = s.split('\n');
    c.lines = lines.length;
    let inPara = false;
    for (const line of lines) {
      const blank = line.replace(INVISIBLE_ALL, '').trim() === '';
      if (!blank && !inPara) c.paragraphs += 1;
      inPara = !blank;
    }
  }
  return c;
}

/**
 * 제한(limit) 안에 들어가는 가장 긴 앞부분의 길이(정규화된 글 기준 문자열 위치).
 * 이 위치 뒤가 '넘친 부분'. 전체가 들어가면 글 길이를 돌려준다.
 */
export function fitIndex(raw: string, limit: number, basis: Basis, nl: NewlineRule = 1): number {
  const s = normalize(raw);
  let used = 0;
  let pos = 0;
  for (const g of graphemes(s)) {
    const u = unitOf(g, basis, nl);
    if (used + u > limit) return pos;
    used += u;
    pos += g.length;
  }
  return s.length;
}

/** 보이지 않는 문자 지우기(이모지 안의 ZWJ는 남긴다) */
export function removeInvisible(raw: string): string {
  return graphemes(raw)
    .filter((g) => !isInvisible(g))
    .map((g) => (/\p{Extended_Pictographic}/u.test(g) ? g : g.split(String.fromCharCode(0x200d)).join('')))
    .join('')
    .replace(INVISIBLE_ALL, '');
}

export type LimitState = { value: number; limit: number; left: number; over: number; ratio: number; level: 'ok' | 'near' | 'full' | 'over' };

/** 제한 대비 상태. near = 90% 이상, full = 딱 맞음 */
export function limitState(value: number, limit: number): LimitState {
  const left = Math.max(0, limit - value);
  const over = Math.max(0, value - limit);
  const ratio = limit > 0 ? value / limit : 0;
  const level = over > 0 ? 'over' : value === limit ? 'full' : ratio >= 0.9 ? 'near' : 'ok';
  return { value, limit, left, over, ratio, level };
}

/** '1,234' */
export const commas = (n: number): string => n.toLocaleString('en-US');
