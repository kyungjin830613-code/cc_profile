// 품목 검색: 이름·다른 이름, 띄어쓰기 무시, 초성(ㅇㅇㅍ → 우유팩) 검색.
import { ITEMS, type Item } from './items';

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export function choseong(s: string): string {
  return Array.from(s)
    .map((ch) => {
      const c = ch.charCodeAt(0) - 0xac00;
      return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
    })
    .join('');
}
const isCho = (ch: string) => CHO.includes(ch);
/** 띄어쓰기·기호를 지우고 영문은 소문자로 */
export const norm = (s: string) => s.toLowerCase().replace(/[\s()·,./-]/g, '');

/** 글자마다 비교: 검색어 글자가 초성이면 대상 글자의 초성과, 아니면 글자 그대로. 어디서든 이어지면 맞음 */
export function looseIncludes(target: string, q: string): number {
  const t = Array.from(target);
  const qs = Array.from(q);
  for (let s = 0; s + qs.length <= t.length; s++) {
    if (qs.every((c, i) => (isCho(c) ? choseong(t[s + i]) === c : t[s + i] === c))) return s;
  }
  return -1;
}

function scoreText(text: string, q: string): number {
  const t = norm(text);
  if (!t) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 60;
  const at = looseIncludes(t, q);
  if (at === 0) return 45;
  if (at > 0) return 35;
  return 0;
}

export function scoreItem(item: Item, query: string): number {
  const q = norm(query);
  if (!q) return 0;
  const name = scoreText(item.name, q);
  const alias = Math.max(0, ...item.alias.map((a) => scoreText(a, q) - 8));
  return Math.max(name, alias);
}

/** 잘 맞는 순, 같으면 이름이 짧은 순 */
export function searchItems(query: string, limit = 40): Item[] {
  const q = norm(query);
  if (!q) return [];
  return ITEMS.map((it) => ({ it, s: scoreItem(it, q) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.it.name.length - b.it.name.length || a.it.id - b.it.id)
    .slice(0, limit)
    .map((r) => r.it);
}

/** 어떤 이름으로 찾았는지(다른 이름으로 찾았을 때만) */
export function matchedAlias(item: Item, query: string): string | null {
  const q = norm(query);
  if (!q || scoreText(item.name, q) > 0) return null;
  return item.alias.find((a) => scoreText(a, q) > 0) ?? null;
}

export const MAX_RECENT = 8;
export function pushRecent(list: string[], word: string): string[] {
  const w = word.trim().slice(0, 20);
  if (!w) return list;
  return [w, ...list.filter((x) => x !== w)].slice(0, MAX_RECENT);
}
