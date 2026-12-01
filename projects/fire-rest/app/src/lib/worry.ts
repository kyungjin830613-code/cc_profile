// 걱정 쪽지: 한 줄, 최대 40자. 글은 화면 안에서만 잠깐 쓰고 어디에도 저장하지 않는다.
import { isRisky } from './safety';

export const MAX_WORRY = 40;

/** 글자 수(한글·이모지 한 글자 = 1) */
export const worryLength = (text: string) => Array.from(text).length;

/** 40자를 넘으면 자르고, 줄바꿈은 띄어쓰기로(한 줄 쪽지) */
export function clampWorry(text: string): string {
  return Array.from(text.replace(/[\r\n]+/g, ' ')).slice(0, MAX_WORRY).join('');
}

export type WorryCheck = 'empty' | 'risky' | 'ok';

/** 불에 넣기 전에 확인: 빈 글이면 못 넣고, 위험 신호면 태우지 않고 안내를 보여 준다 */
export function checkWorry(text: string): WorryCheck {
  const t = clampWorry(text).trim();
  if (!t) return 'empty';
  return isRisky(t) ? 'risky' : 'ok';
}
