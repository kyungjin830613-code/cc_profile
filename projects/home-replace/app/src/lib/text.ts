// 한국어 조사: 마지막 글자에 받침이 있으면 앞 조사(을·이·은·과), 없으면 뒤 조사(를·가·는·와).
// 받침 'ㄹ' + '으로/로'는 '로'. 한글이 아니면(숫자·영어) 읽는 소리로 대강 판단한다.
type Pair = '을/를' | '이/가' | '은/는' | '과/와' | '으로/로';

const DIGIT_BATCHIM = [true, true, false, true, false, false, true, true, true, false]; // 영·일·이·삼·사·오·육·칠·팔·구
const LATIN_BATCHIM = /[LMNR]$/i; // 대강: 엘·엠·엔·알

/** 받침: null(없음) · 'ㄹ' · 'other' */
function batchim(word: string): null | 'ㄹ' | 'other' {
  const t = word.replace(/[\s)\]}'"”’.,!?·…-]+$/u, '');
  const ch = t.charAt(t.length - 1);
  if (!ch) return null;
  const code = ch.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const jong = (code - 0xac00) % 28;
    if (jong === 0) return null;
    return jong === 8 ? 'ㄹ' : 'other';
  }
  if (/[0-9]/.test(ch)) {
    if (ch === '1' || ch === '7' || ch === '8') return 'ㄹ';
    return DIGIT_BATCHIM[Number(ch)] ? 'other' : null;
  }
  if (LATIN_BATCHIM.test(ch)) return /[LR]$/i.test(ch) ? 'ㄹ' : 'other';
  return null;
}

/** josa('칫솔', '을/를') → '칫솔을', josa('수세미', '을/를') → '수세미를' */
export function josa(word: string, pair: Pair): string {
  const [a, b] = pair.split('/');
  const bc = batchim(word);
  if (pair === '으로/로') return word + (bc === null || bc === 'ㄹ' ? b : a);
  return word + (bc === null ? b : a);
}
