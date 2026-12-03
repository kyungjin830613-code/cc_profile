// 동네 손님 그림(직접 그린 단순 도형). 글자는 넣지 않는다.
import type { Mood } from './lib/session';

const INK = '#2b1720';
// [털색, 귀·무늬 색]
const LOOKS: [string, string][] = [
  ['#ffffff', '#ffb3c7'], // 토끼
  ['#c98b5a', '#8a5a36'], // 곰
  ['#ffcf8a', '#f29b4b'], // 고양이
  ['#d9915a', '#fff1dc'], // 다람쥐
  ['#fff27a', '#ff9f43'], // 오리
  ['#f3e3cf', '#9b6b4a'], // 강아지
];

function ears(kind: number, fur: string, mark: string): string {
  const st = `stroke="${INK}" stroke-width="4"`;
  switch (kind) {
    case 0:
      return `<ellipse cx="44" cy="22" rx="11" ry="26" fill="${fur}" ${st}/><ellipse cx="76" cy="22" rx="11" ry="26" fill="${fur}" ${st}/><ellipse cx="44" cy="24" rx="5" ry="17" fill="${mark}"/><ellipse cx="76" cy="24" rx="5" ry="17" fill="${mark}"/>`;
    case 1:
      return `<circle cx="32" cy="38" r="14" fill="${fur}" ${st}/><circle cx="88" cy="38" r="14" fill="${fur}" ${st}/><circle cx="32" cy="38" r="6" fill="${mark}"/><circle cx="88" cy="38" r="6" fill="${mark}"/>`;
    case 2:
      return `<path d="M26 52 L32 18 L54 38 Z" fill="${fur}" ${st} stroke-linejoin="round"/><path d="M94 52 L88 18 L66 38 Z" fill="${fur}" ${st} stroke-linejoin="round"/>`;
    case 3:
      return `<path d="M30 44 Q26 16 44 26 Z" fill="${fur}" ${st}/><path d="M90 44 Q94 16 76 26 Z" fill="${fur}" ${st}/><path d="M98 112 Q132 70 104 40 Q96 70 92 100 Z" fill="${fur}" ${st} stroke-linejoin="round"/>`;
    case 4:
      return `<path d="M58 22 q4 -14 12 -6" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    default:
      return `<ellipse cx="28" cy="56" rx="11" ry="20" fill="${mark}" ${st} transform="rotate(18 28 56)"/><ellipse cx="92" cy="56" rx="11" ry="20" fill="${mark}" ${st} transform="rotate(-18 92 56)"/>`;
  }
}

export function customerSvg(kind: number, mood: Mood): string {
  const k = ((kind % LOOKS.length) + LOOKS.length) % LOOKS.length;
  const [fur, mark] = LOOKS[k];
  const st = `stroke="${INK}" stroke-width="4"`;
  const mouth =
    mood === 'sad'
      ? `<path d="M52 92 q8 -7 16 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`
      : k === 4
        ? `<ellipse cx="60" cy="88" rx="14" ry="7" fill="#ff9f43" ${st}/>`
        : `<path d="M52 86 q8 ${mood === 'thanks' ? 10 : 6} 16 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  const eyes =
    mood === 'thanks'
      ? `<path d="M38 72 q6 -8 12 0M70 72 q6 -8 12 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`
      : `<circle cx="44" cy="72" r="5" fill="${INK}"/><circle cx="76" cy="72" r="5" fill="${INK}"/><circle cx="45.5" cy="70" r="1.6" fill="#fff"/><circle cx="77.5" cy="70" r="1.6" fill="#fff"/>`;
  const tear = mood === 'sad' ? `<path d="M82 80 q4 8 0 10 q-4 -2 0 -10z" fill="#7cc6ff"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130">
<ellipse cx="60" cy="124" rx="34" ry="5" fill="#000" opacity=".12"/>
<path d="M28 124 Q28 100 60 100 Q92 100 92 124 Z" fill="${mark}" ${st}/>
${ears(k, fur, mark)}
<circle cx="60" cy="74" r="36" fill="${fur}" ${st}/>
<ellipse cx="38" cy="86" rx="7" ry="4" fill="#ff8fb4" opacity=".7"/><ellipse cx="82" cy="86" rx="7" ry="4" fill="#ff8fb4" opacity=".7"/>
${eyes}${mouth}${tear}</svg>`;
}

export function Customer({ kind, mood, className }: { kind: number; mood: Mood; className?: string }) {
  return (
    <img
      className={className}
      src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(customerSvg(kind, mood))}`}
      alt=""
      width={120}
      height={130}
      draggable={false}
    />
  );
}
