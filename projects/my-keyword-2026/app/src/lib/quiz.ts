// 결과 계산, 친구 코드, 친구 비교, 1월 1일 잠금, 저장. 화면과 떼어 놓아 테스트하기 쉽게.
import { KEYWORDS, PAIR_TITLES, QUESTIONS, type Keyword } from './keywords';

export const Q_COUNT = QUESTIONS.length;

/** 답(각 0~3, 8개) → 키워드 번호 0~15 */
export function resultOf(answers: readonly number[]): number {
  if (answers.length !== Q_COUNT) throw new Error('답이 8개가 아니에요');
  const sum = [0, 0, 0, 0];
  answers.forEach((a, i) => {
    const q = QUESTIONS[i];
    const opt = q.options[a];
    if (!opt) throw new Error(`보기 번호가 잘못됐어요: ${a}`);
    sum[q.axis] += opt.weight;
  });
  return (sum[0] > 0 ? 8 : 0) | (sum[1] > 0 ? 4 : 0) | (sum[2] > 0 ? 2 : 0) | (sum[3] > 0 ? 1 : 0);
}

// ── 친구 코드(6자리) ─────────────────────────────────────────
// 30비트 = 답 16비트(2비트 x 8) + 키워드 4비트 + 확인값 10비트. 고정 값과 섞어 보기 좋게 만든다.
// 헷갈리는 글자(0, 1, I, O)는 뺀 32글자.
export const CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MASK = 0x2b5e93c7 & 0x3fffffff;

function checkOf(packed20: number): number {
  let h = 2166136261;
  for (let i = 0; i < 3; i++) {
    h ^= (packed20 >>> (i * 8)) & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h & 0x3ff;
}

export function encodeCode(answers: readonly number[]): string {
  const kw = resultOf(answers);
  let packed = 0;
  answers.forEach((a, i) => (packed |= (a & 3) << (i * 2)));
  packed |= kw << 16;
  const full = ((packed << 10) | checkOf(packed)) ^ MASK;
  let out = '';
  for (let i = 5; i >= 0; i--) out += CODE_CHARS[(full >>> (i * 5)) & 31];
  return out;
}

/** 입력 정리: 대문자로, 공백·하이픈 제거 */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, '');
}

export interface Decoded {
  answers: number[];
  keyword: number;
}

/** 코드 → 답과 키워드. 잘못된 코드면 null */
export function decodeCode(raw: string): Decoded | null {
  const s = normalizeCode(raw);
  if (s.length !== 6) return null;
  let full = 0;
  for (const ch of s) {
    const v = CODE_CHARS.indexOf(ch);
    if (v < 0) return null;
    full = full * 32 + v;
  }
  full ^= MASK;
  const packed = full >>> 10;
  if ((full & 0x3ff) !== checkOf(packed)) return null;
  const answers = Array.from({ length: Q_COUNT }, (_, i) => (packed >>> (i * 2)) & 3);
  const keyword = (packed >>> 16) & 15;
  if (resultOf(answers) !== keyword) return null;
  return { answers, keyword };
}

/** 친구 코드 입력 확인. 문제 없으면 '' */
export function friendCodeError(raw: string, myCode: string): string {
  const c = normalizeCode(raw);
  if (!decodeCode(c)) return '코드를 다시 확인해 주세요. 영어와 숫자 6자리예요.';
  if (myCode && c === normalizeCode(myCode)) return '내 코드예요. 친구에게 받은 코드를 넣어 주세요.';
  return '';
}

// ── 친구 비교(16 x 16, 전부 긍정) ─────────────────────────────────
/** 받침 여부로 조사 고르기 */
export function josa(word: string, withFinal: string, without: string): string {
  const last = word.charCodeAt(word.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return word + without;
  return word + ((last - 0xac00) % 28 ? withFinal : without);
}

export function distance(a: number, b: number): number {
  let x = a ^ b;
  let n = 0;
  while (x) {
    n += x & 1;
    x >>= 1;
  }
  return n;
}

export interface Pair {
  title: string;
  line: string;
  together: string;
}

export function pairOf(a: number, b: number): Pair {
  const A = KEYWORDS[a];
  const B = KEYWORDS[b];
  const d = distance(a, b);
  const ab = `${josa(A.give, '과', '와')} ${josa(B.give, '이', '가')}`;
  const lines = [
    `둘 다 '${A.name}'! ${josa(A.give, '을', '를')} 함께 나누며 서로를 가장 잘 알아준 2026년이었어요.`,
    `${ab} 자연스럽게 어울려, 함께 있으면 편안했던 2026년이었어요.`,
    `${ab} 서로의 빈칸을 채워 주며 함께 자란 2026년이었어요.`,
    `${ab} 만나 서로의 한 해를 더 다채롭게 칠해 준 2026년이었어요.`,
    `${ab} 만나 서로에게 새로운 문을 열어 준 2026년이었어요.`,
  ];
  return { title: PAIR_TITLES[d], line: lines[d], together: KEYWORDS[a | b].together };
}

// ── 2027 다짐 카드: 2027년 1월 1일 0시(기기 시각)부터 열림 ─────
export const UNLOCK = { y: 2027, m: 1, d: 1 };
export function unlockDate(): Date {
  return new Date(UNLOCK.y, UNLOCK.m - 1, UNLOCK.d, 0, 0, 0, 0);
}
export function isUnlocked(now: Date): boolean {
  return now.getTime() >= unlockDate().getTime();
}
export interface Countdown {
  days: number;
  hours: number;
  minutes: number;
  /** 달력 기준 D-day(오늘이 12월 31일이면 1) */
  dday: number;
}
export function countdown(now: Date): Countdown {
  const ms = Math.max(0, unlockDate().getTime() - now.getTime());
  const totalMin = Math.ceil(ms / 60000);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dday = Math.max(0, Math.round((unlockDate().getTime() - today.getTime()) / 86400000));
  return { days: Math.floor(totalMin / 1440), hours: Math.floor((totalMin % 1440) / 60), minutes: totalMin % 60, dday };
}

// ── 저장 ──────────────────────────────────────────────────
export interface Friend {
  code: string;
  name: string;
  at: string;
}
export interface Data {
  v: 1;
  onboarded: boolean;
  answers: number[] | null;
  doneAt: string | null;
  friends: Friend[];
}
export const MAX_FRIENDS = 50;

export function emptyData(): Data {
  return { v: 1, onboarded: false, answers: null, doneAt: null, friends: [] };
}

const validAnswers = (a: unknown): a is number[] => Array.isArray(a) && a.length === Q_COUNT && a.every((x) => Number.isInteger(x) && x >= 0 && x <= 3);

/** 저장값 복원. 깨진 값은 버리고 빈 값으로 */
export function restore(raw: string | null): Data {
  const d = emptyData();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw) as Partial<Data>;
    if (!o || typeof o !== 'object') return d;
    d.onboarded = o.onboarded === true;
    if (validAnswers(o.answers)) {
      d.answers = [...o.answers];
      d.doneAt = typeof o.doneAt === 'string' ? o.doneAt : null;
    }
    if (Array.isArray(o.friends)) {
      for (const f of o.friends) {
        if (f && typeof f.code === 'string' && decodeCode(f.code) && !d.friends.some((x) => x.code === f.code)) {
          d.friends.push({ code: f.code, name: typeof f.name === 'string' ? f.name.slice(0, 12) : '', at: typeof f.at === 'string' ? f.at : '' });
        }
      }
      d.friends = d.friends.slice(0, MAX_FRIENDS);
    }
  } catch {
    /* 깨진 저장값 */
  }
  return d;
}

export function finish(d: Data, answers: number[], at: string): Data {
  return { ...d, answers: [...answers], doneAt: at };
}

/** 친구 추가(같은 코드면 이름만 바꿔 맨 위로). 잘못된 코드면 그대로 */
export function addFriend(d: Data, code: string, name: string, at: string): Data {
  const c = normalizeCode(code);
  if (!decodeCode(c)) return d;
  const rest = d.friends.filter((f) => f.code !== c);
  return { ...d, friends: [{ code: c, name: name.trim().slice(0, 12), at }, ...rest].slice(0, MAX_FRIENDS) };
}

export function removeFriend(d: Data, code: string): Data {
  return { ...d, friends: d.friends.filter((f) => f.code !== code) };
}

export function myKeyword(d: Data): Keyword | null {
  return d.answers ? KEYWORDS[resultOf(d.answers)] : null;
}

export function dayOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
