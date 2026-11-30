// 사자성어 사전: 세 부분 데이터를 합치고, 글자별 훈음·검색(한글·초성·한자·뜻)을 제공한다.
import { PART1 } from './data/part1';
import { PART2 } from './data/part2';
import { PART3 } from './data/part3';
import { readingFor, type Reading } from './chars';

export interface Idiom {
  id: string; // 한글 음 '일석이조' (고유)
  hanja: string; // '一石二鳥'
  meaning: string; // 뜻 풀이 한 줄
  kind: 'origin' | 'usage'; // 유래 / 쓰임
  story: string;
  example: string; // 오늘 바로 쓰는 예문
  similar: string[];
  opposite: string[];
  rank: number; // 자주 쓰는 순(0부터)
}

export const KIND_LABEL: Record<Idiom['kind'], string> = { origin: '유래', usage: '쓰임' };

const list = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

function parse(raw: string): Omit<Idiom, 'rank'>[] {
  return raw
    .trim()
    .split('\n')
    .filter((l) => l.includes('|'))
    .map((l) => {
      const [id, hanja, meaning, kind, story, example, similar = '', opposite = ''] = l.split('|');
      return { id, hanja, meaning, kind: kind === '유' ? 'origin' : 'usage', story, example, similar: list(similar), opposite: list(opposite) };
    });
}

export const IDIOMS: Idiom[] = [...parse(PART1), ...parse(PART2), ...parse(PART3)].map((x, rank) => ({ ...x, rank }));
export const BY_ID: Record<string, Idiom> = Object.fromEntries(IDIOMS.map((x) => [x.id, x]));

export interface CharInfo extends Reading {
  ch: string; // 한자
  sound: string; // 성어 속 소리
  shown: string; // 표시용 소리('류→유'처럼 두음 법칙이면 화살표)
}
/** 글자별 훈음 4개 */
export function charsOf(x: Idiom): CharInfo[] {
  const hs = Array.from(x.hanja);
  const ss = Array.from(x.id);
  return hs.map((ch, i) => {
    const r = readingFor(ch, ss[i]);
    return { ch, sound: ss[i], hun: r?.hun ?? '', eum: r?.eum ?? ss[i], shown: r?.shown ?? ss[i] };
  });
}

// ---------- 검색 ----------
const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
export function choOf(ch: string): string {
  const c = ch.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return CHO[Math.floor((c - 0xac00) / 588)];
  return ch;
}
export const chosung = (s: string) => Array.from(s).map(choOf).join('');
const isJamo = (ch: string) => /[ㄱ-ㅎ]/.test(ch);
const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

/** 검색어 q가 target 안에 있으면 그 위치. 검색어의 자음(ㄱ~ㅎ)은 그 자리 글자의 초성과 맞춰 본다(초성·섞어 쓰기) */
export function matchText(target: string, q: string): number {
  const t = Array.from(norm(target));
  const qq = Array.from(norm(q));
  if (!qq.length) return -1;
  for (let i = 0; i + qq.length <= t.length; i++) {
    let ok = true;
    for (let j = 0; j < qq.length && ok; j++) {
      const a = t[i + j];
      const b = qq[j];
      ok = a === b || (isJamo(b) && choOf(a) === b);
    }
    if (ok) return i;
  }
  return -1;
}

/** 검색: 음 시작 일치 → 음 안쪽 일치(초성 포함) → 한자 → 뜻·예문. 같은 순위면 자주 쓰는 순 */
export function searchIdioms(q: string, pool: Idiom[] = IDIOMS): Idiom[] {
  const query = norm(q);
  if (!query) return [];
  const scored: { x: Idiom; s: number }[] = [];
  for (const x of pool) {
    const at = matchText(x.id, query);
    let s = -1;
    if (at === 0) s = 0;
    else if (at > 0) s = 1;
    else if (x.hanja.includes(query)) s = 2;
    else if (!Array.from(query).some(isJamo) && query.length >= 2 && (norm(x.meaning).includes(query) || norm(x.example).includes(query))) s = 3;
    if (s >= 0) scored.push({ x, s });
  }
  return scored.sort((a, b) => a.s - b.s || a.x.rank - b.x.rank).map((r) => r.x);
}
