// 카드 → 링크 꼬리표(?s=…) 인코딩. 서버 없이 메시지를 링크에 담는다.
//
// 직접 만든 비트 압축(의존성 없음). 한 글자마다 길이가 다른 부호를 쓴다.
//   '0'   + 14비트 : 한글 완성형(가~힣, 11,172자) → 15비트 (UTF-8은 24비트)
//   '10'  + 6비트  : 자주 쓰는 기호 64개(띄어쓰기·숫자·문장부호·ㅋㅎㅠ·♡ 등) → 8비트
//   '110' + 7비트  : 그 밖의 ASCII → 10비트
//   '111' + 21비트 : 그 밖의 모든 문자(이모지 포함) → 24비트
// 추천 문구를 고치지 않고 보내면 문구 번호(5비트)만 담는다.
// 구성: 판(3) 장면(3) 문구여부(1) 호칭(길이4+글자) 메시지(번호5 또는 길이7+글자) 이름(길이4+글자) 검사값(12) → 6비트씩 base64url.
// 받는 쪽은 길이·판·장면·글자 범위·검사값을 모두 확인하고, 하나라도 어긋나면 열지 않는다.
import { PHRASES } from './phrases';

export const VERSION = 1;
export const SCENE_COUNT = 8;
export const MAX_TO = 10;
export const MAX_FROM = 10;
export const MAX_MSG = 120;
/** 꼬리표 길이 상한. 넘으면 메시지를 줄이라고 안내한다(이모지만 아주 많이 쓴 경우) */
export const MAX_CODE = 480;
/** 받는 쪽에서 이보다 긴 꼬리표는 읽지도 않는다 */
export const REJECT_CODE = 640;

export type CardData = { scene: number; to: string; msg: string; from: string };

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
/** 자주 쓰는 기호 64개 */
export const COMMON = [...' \n.,!?~^\'"()-:;/0123456789ㅋㅎㅠㅜㅡㅇㄱㄷㅂㅅㅈㄴㅁㄹㅊㅍㅏㅣ♡♥★☆❤…·*+%&@#<>[]_=♪'];
const COMMON_IDX = new Map(COMMON.map((c, i) => [c, i]));

/** 글자 수(이모지 하나 = 유니코드 문자 단위) */
export const charLen = (s: string) => Array.from(s).length;

class Writer {
  bits: number[] = [];
  put(v: number, n: number) {
    for (let i = n - 1; i >= 0; i--) this.bits.push(Math.floor(v / 2 ** i) % 2);
  }
}
class Reader {
  i = 0;
  readonly bits: number[];
  constructor(bits: number[]) {
    this.bits = bits;
  }
  get(n: number): number {
    if (this.i + n > this.bits.length) throw new Error('short');
    let v = 0;
    for (let k = 0; k < n; k++) v = v * 2 + this.bits[this.i++];
    return v;
  }
}

function putText(w: Writer, s: string) {
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0xac00 && cp <= 0xd7a3) {
      w.put(0, 1);
      w.put(cp - 0xac00, 14);
    } else if (COMMON_IDX.has(ch)) {
      w.put(0b10, 2);
      w.put(COMMON_IDX.get(ch)!, 6);
    } else if (cp < 128) {
      w.put(0b110, 3);
      w.put(cp, 7);
    } else {
      w.put(0b111, 3);
      w.put(cp, 21);
    }
  }
}

function getText(r: Reader, n: number, allowNewline: boolean): string {
  let s = '';
  for (let k = 0; k < n; k++) {
    let cp: number;
    if (r.get(1) === 0) {
      cp = 0xac00 + r.get(14);
      if (cp > 0xd7a3) throw new Error('range');
    } else {
      const second = r.get(1);
      if (second === 0) cp = COMMON[r.get(6)].codePointAt(0)!;
      else cp = r.get(1) === 0 ? r.get(7) : r.get(21);
    }
    // 제어 문자·짝 없는 서로게이트·범위 밖 거절
    if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) throw new Error('range');
    if (cp < 0x20 && !(allowNewline && cp === 10)) throw new Error('control');
    if ((cp >= 0x7f && cp < 0xa0) || (cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069)) throw new Error('control');
    s += String.fromCodePoint(cp);
  }
  return s;
}

/** 검사값 12비트(FNV 비슷한 섞기) */
function check(bits: number[]): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < bits.length; i++) h = Math.imul(h ^ (bits[i] + i * 2), 0x01000193) >>> 0;
  return (h ^ (h >>> 12) ^ (h >>> 24)) & 0xfff;
}

/**
 * 받는 쪽이 거절하는 글자를 보내는 쪽에서 먼저 없앤다(안 그러면 보낸 링크가 '열 수 없어요'가 된다).
 * 탭 → 띄어쓰기, 그 밖의 제어 문자·글 방향 바꾸기 문자(U+202A~E, U+2066~9)·짝 없는 서로게이트는 지운다.
 */
export function sanitize(s: string): string {
  return s
    .replace(/\t/g, ' ')
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex -- 제어 문자를 지우려고 일부러 쓴다
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f‪-‮⁦-⁩]/g, '')
    .replace(/\p{Cs}/gu, '');
}

/** 입력 다듬기: 앞뒤 공백 제거, 호칭·이름은 줄바꿈 없앰, 메시지는 빈 줄 3개 이상을 2개로 */
export function tidy(c: CardData): CardData {
  const one = (s: string) => sanitize(s).replace(/\s+/g, ' ').trim();
  return { scene: c.scene, to: one(c.to), from: one(c.from), msg: sanitize(c.msg).replace(/\n{3,}/g, '\n\n').trim() };
}

export function encodeCard(input: CardData): string {
  const c = tidy(input);
  const w = new Writer();
  w.put(VERSION, 3);
  w.put(c.scene, 3);
  const preset = PHRASES.indexOf(c.msg);
  w.put(preset >= 0 ? 1 : 0, 1);
  w.put(charLen(c.to), 4);
  putText(w, c.to);
  if (preset >= 0) w.put(preset, 5);
  else {
    w.put(charLen(c.msg), 7);
    putText(w, c.msg);
  }
  w.put(charLen(c.from), 4);
  putText(w, c.from);
  w.put(check(w.bits), 12);
  while (w.bits.length % 6) w.bits.push(0);
  let out = '';
  for (let i = 0; i < w.bits.length; i += 6) {
    let v = 0;
    for (let k = 0; k < 6; k++) v = v * 2 + w.bits[i + k];
    out += B64[v];
  }
  return out;
}

export type DecodeFail = 'empty' | 'too-long' | 'broken';
export type Decoded = { ok: true; card: CardData } | { ok: false; reason: DecodeFail };

export function decodeCard(code: string | null | undefined): Decoded {
  if (typeof code !== 'string' || !code) return { ok: false, reason: 'empty' };
  if (code.length > REJECT_CODE) return { ok: false, reason: 'too-long' };
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return { ok: false, reason: 'broken' };
  const bits: number[] = [];
  for (const ch of code) {
    const v = B64.indexOf(ch);
    for (let k = 5; k >= 0; k--) bits.push((v >> k) & 1);
  }
  try {
    const r = new Reader(bits);
    if (r.get(3) !== VERSION) throw new Error('version');
    const scene = r.get(3);
    if (scene >= SCENE_COUNT) throw new Error('scene');
    const preset = r.get(1) === 1;
    const toLen = r.get(4);
    if (toLen < 1 || toLen > MAX_TO) throw new Error('to');
    const to = getText(r, toLen, false);
    let msg: string;
    if (preset) {
      const idx = r.get(5);
      if (idx >= PHRASES.length) throw new Error('preset');
      msg = PHRASES[idx];
    } else {
      const n = r.get(7);
      if (n < 1 || n > MAX_MSG) throw new Error('msg');
      msg = getText(r, n, true);
    }
    const fromLen = r.get(4);
    if (fromLen > MAX_FROM) throw new Error('from');
    const from = getText(r, fromLen, false);
    const body = bits.slice(0, r.i);
    if (r.get(12) !== check(body)) throw new Error('check');
    // 남은 비트는 6비트 맞춤용 0만, 5개 이하
    const rest = bits.length - r.i;
    if (rest > 5 || bits.slice(r.i).some((b) => b)) throw new Error('tail');
    if (!to.trim() || !msg.trim()) throw new Error('blank');
    return { ok: true, card: { scene, to, msg, from } };
  } catch {
    return { ok: false, reason: 'broken' };
  }
}

/** 링크 꼬리표 */
export const linkQuery = (code: string) => `?s=${code}`;

/** 주소의 꼬리표에서 코드 꺼내기(없으면 null) */
export function codeFromSearch(search: string): string | null {
  let raw: string | null;
  try {
    raw = new URLSearchParams(search).get('s');
  } catch {
    return null;
  }
  if (raw === null) return null;
  // 너무 긴 값은 손대지 않고 넘긴다(decodeCard가 'too-long'으로 거절)
  if (raw.length > REJECT_CODE + 16) return raw;
  // 메신저가 링크 끝에 붙이는 공백·마침표·괄호·따옴표 등을 떼어 낸다(검사값이 있어 잘못 열리지는 않는다)
  return raw.trim().replace(/[^A-Za-z0-9_-]+$/, '');
}
