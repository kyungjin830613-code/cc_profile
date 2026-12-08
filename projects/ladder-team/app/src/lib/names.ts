// 이름 넣기: 쉼표·띄어쓰기·줄바꿈으로 여러 명을 한 번에. 같은 이름은 빼고, 8자까지.
export const NAME_MAX = 8;
export const NAMES_MAX = 30;
export const EXAMPLE_NAMES = ['지수', '하늘', '도윤', '민지', '준호', '서연'];
export const EXAMPLE_MORE = ['유나', '태오', '수아', '건우', '하린', '시우'];

/** 한 사람 이름 다듬기: 앞뒤 공백·제어 문자 빼고 8자까지 */
export const cleanName = (s: string) =>
  Array.from(
    Array.from(s)
      .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? ' ' : ch))
      .join('')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, NAME_MAX)
    .join('')
    .trim();

export type AddResult = { names: string[]; added: string[]; dup: string[]; cut: string[]; full: boolean };

/** 입력 글을 이름으로 나눠 더한다. 이름 안 띄어쓰기는 쉼표가 있을 때만 살린다("김 지수, 이 하늘") */
export function addNames(current: string[], input: string): AddResult {
  const hasSep = /[,，、;\n]/.test(input);
  const parts = input.split(hasSep ? /[,，、;\n]+/ : /\s+/).map((x) => x.trim()).filter(Boolean);
  const names = [...current];
  const added: string[] = [];
  const dup: string[] = [];
  const cut: string[] = [];
  let full = false;
  for (const raw of parts) {
    const nm = cleanName(raw);
    if (!nm) continue;
    if (Array.from(raw.trim()).length > NAME_MAX) cut.push(nm);
    if (names.includes(nm)) {
      dup.push(nm);
      continue;
    }
    if (names.length >= NAMES_MAX) {
      full = true;
      break;
    }
    names.push(nm);
    added.push(nm);
  }
  return { names, added, dup, cut, full };
}

/** 목록 이름 '지수·하늘·도윤 외 3명' */
export function namesSummary(names: string[], show = 3): string {
  if (!names.length) return '비어 있어요';
  const head = names.slice(0, show).join('·');
  return names.length > show ? `${head} 외 ${names.length - show}명` : head;
}

/** 받침 있으면 a, 없으면 b(이름 뒤 조사). 한글이 아니면 b */
export function josa(word: string, a: string, b: string): string {
  const ch = word.trim().slice(-1);
  const code = ch.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return /[0-9]$/.test(ch) ? ('013678'.includes(ch) ? a : b) : b;
  return code % 28 ? a : b;
}
