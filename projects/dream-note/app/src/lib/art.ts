// 카테고리·대표 꿈 아이콘을 코드로 직접 그린 SVG(글자 없음). 100x100 판, 달·구름·별이 있는 밤하늘 톤.
import type { Cat, Dream } from './dict';

const INK = '#1d1f45';
const S = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
const CREAM = '#fff3c4';
const GOLD = '#ffd25a';
const LAV = '#c9b8ff';
const PINK = '#ffb3c9';
const SKY = '#8fd3ff';

const sparkle = (x: number, y: number, s: number, c = CREAM) =>
  `<path d="M${x} ${y - s} Q${x + s * 0.2} ${y - s * 0.2} ${x + s} ${y} Q${x + s * 0.2} ${y + s * 0.2} ${x} ${y + s} Q${x - s * 0.2} ${y + s * 0.2} ${x - s} ${y} Q${x - s * 0.2} ${y - s * 0.2} ${x} ${y - s} Z" fill="${c}"/>`;
const dot = (x: number, y: number, r = 1.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${CREAM}" opacity=".85"/>`;
const crescent = (x: number, y: number, r: number, c = CREAM) =>
  `<path d="M${x} ${y - r} A${r} ${r} 0 1 0 ${x + r * 0.95} ${y + r * 0.55} A${r * 0.78} ${r * 0.78} 0 1 1 ${x} ${y - r} Z" fill="${c}" ${S}/>`;
const cloud = (x: number, y: number, k = 1, c = '#ffffff') =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="M0 0 a9 9 0 0 1 3-17 a13 13 0 0 1 24-4 a10 10 0 0 1 15 11 a7 7 0 0 1 -2 10 Z" fill="${c}" ${S}/>`;

/** 밤하늘 바탕(둥근 네모 + 작은 별) */
function frame(inner: string, id: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d2f74"/><stop offset="1" stop-color="#5a4aa6"/></linearGradient></defs><rect width="100" height="100" rx="26" fill="url(#g${id})"/>${dot(16, 18)}${dot(84, 14, 1.1)}${dot(88, 44, 1)}${dot(12, 58, 1)}${sparkle(80, 82, 3.5)}${inner}</svg>`;
}

const ART: Record<string, () => string> = {
  // ----- 카테고리 -----
  animal: () =>
    `<ellipse cx="40" cy="30" rx="7" ry="17" fill="${CREAM}" ${S}/><ellipse cx="60" cy="30" rx="7" ry="17" fill="${CREAM}" ${S}/><ellipse cx="40" cy="31" rx="3" ry="10" fill="${PINK}"/><ellipse cx="60" cy="31" rx="3" ry="10" fill="${PINK}"/><circle cx="50" cy="60" r="22" fill="${CREAM}" ${S}/><circle cx="42" cy="57" r="2.6" fill="${INK}"/><circle cx="58" cy="57" r="2.6" fill="${INK}"/><path d="M46 66 Q50 70 54 66" fill="none" ${S}/><circle cx="37" cy="65" r="3.5" fill="${PINK}" opacity=".7"/><circle cx="63" cy="65" r="3.5" fill="${PINK}" opacity=".7"/>`,
  person: () =>
    `<circle cx="38" cy="40" r="11" fill="${CREAM}" ${S}/><path d="M20 80 Q20 56 38 56 Q56 56 56 80 Z" fill="${LAV}" ${S}/><circle cx="64" cy="46" r="9" fill="${CREAM}" ${S}/><path d="M50 80 Q50 60 64 60 Q78 60 78 80 Z" fill="${PINK}" ${S}/>${sparkle(52, 24, 5, GOLD)}`,
  nature: () => crescent(46, 34, 20) + cloud(34, 74, 1.05) + sparkle(74, 30, 6, GOLD) + sparkle(24, 40, 4),
  thing: () =>
    `<circle cx="36" cy="42" r="15" fill="${GOLD}" ${S}/><circle cx="36" cy="42" r="6" fill="#4a3f8f" ${S}/><path d="M48 52 L74 78" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M48 52 L74 78" stroke="${GOLD}" stroke-width="5" stroke-linecap="round"/><path d="M62 66 L56 72 M68 72 L63 77" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>${sparkle(72, 30, 6)}`,
  action: () =>
    `<path d="M22 74 L52 44" stroke="${LAV}" stroke-width="5" stroke-linecap="round" opacity=".8"/><path d="M18 60 L44 36" stroke="${SKY}" stroke-width="4" stroke-linecap="round" opacity=".7"/><path d="M34 82 L58 58" stroke="${PINK}" stroke-width="4" stroke-linecap="round" opacity=".7"/><path d="M64 22 L69 34 L82 35 L72 43 L75 56 L64 49 L53 56 L56 43 L46 35 L59 34 Z" fill="${GOLD}" ${S}/>`,
  place: () =>
    `<path d="M28 84 V48 A22 22 0 0 1 72 48 V84 Z" fill="${LAV}" ${S}/><path d="M37 84 V52 A13 13 0 0 1 63 52 V84 Z" fill="#24265e" ${S}/>${sparkle(50, 62, 6, GOLD)}${dot(43, 74, 1.5)}${dot(57, 76, 1.2)}<path d="M20 84 H80" ${S}/>`,
  food: () =>
    `<path d="M24 54 Q50 26 76 54 Z" fill="#ffffff" ${S}/><path d="M20 54 H80 Q78 82 50 82 Q22 82 20 54 Z" fill="${SKY}" ${S}/><path d="M30 64 H70" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".7"/><path d="M40 22 Q36 16 40 10 M50 24 Q46 17 50 10 M60 22 Q56 16 60 10" fill="none" stroke="${CREAM}" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>`,
  body: () =>
    `<path d="M32 86 V52 Q32 46 37 46 Q42 46 42 52 V28 Q42 22 47 22 Q52 22 52 28 V48 V26 Q52 20 57 20 Q62 20 62 26 V50 V32 Q62 27 67 27 Q72 27 72 32 V62 Q72 86 52 86 Z" fill="${CREAM}" ${S}/>${sparkle(56, 66, 6, PINK)}`,
  // ----- 대표 꿈 -----
  돼지: () =>
    `<path d="M30 32 L26 18 L40 26 Z M70 32 L74 18 L60 26 Z" fill="${PINK}" ${S}/><circle cx="50" cy="52" r="26" fill="#ffc2d4" ${S}/><ellipse cx="50" cy="60" rx="11" ry="8" fill="${PINK}" ${S}/><circle cx="46" cy="60" r="2" fill="${INK}"/><circle cx="54" cy="60" r="2" fill="${INK}"/><circle cx="40" cy="46" r="2.6" fill="${INK}"/><circle cx="60" cy="46" r="2.6" fill="${INK}"/>${sparkle(82, 26, 5, GOLD)}`,
  뱀: () =>
    `<path d="M24 80 Q40 86 52 76 Q62 66 48 58 Q34 50 46 40 Q58 30 72 34" fill="none" stroke="${INK}" stroke-width="14" stroke-linecap="round"/><path d="M24 80 Q40 86 52 76 Q62 66 48 58 Q34 50 46 40 Q58 30 72 34" fill="none" stroke="#7fd68a" stroke-width="9" stroke-linecap="round"/><circle cx="74" cy="33" r="9" fill="#7fd68a" ${S}/><circle cx="77" cy="31" r="2" fill="${INK}"/><path d="M83 36 L89 38 M83 36 L88 41" stroke="#ff7a8a" stroke-width="2" stroke-linecap="round"/>${sparkle(28, 30, 5, GOLD)}`,
  물: () =>
    `<path d="M50 16 Q70 44 70 58 A20 20 0 0 1 30 58 Q30 44 50 16 Z" fill="${SKY}" ${S}/><path d="M40 60 Q40 70 48 72" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/><ellipse cx="50" cy="86" rx="26" ry="5" fill="none" stroke="${SKY}" stroke-width="2.6"/>`,
  불: () =>
    `<path d="M50 14 Q58 30 66 36 Q78 48 74 64 Q70 82 50 84 Q30 82 26 64 Q24 50 36 40 Q38 52 44 52 Q40 32 50 14 Z" fill="#ff9a5a" ${S}/><path d="M50 46 Q60 58 60 68 A10 10 0 0 1 40 68 Q40 58 50 46 Z" fill="${GOLD}" ${S}/>`,
  돈: () =>
    `<circle cx="44" cy="56" r="24" fill="${GOLD}" ${S}/><circle cx="44" cy="56" r="16" fill="none" stroke="#e0a020" stroke-width="3"/><circle cx="66" cy="38" r="15" fill="#ffe28a" ${S}/><circle cx="66" cy="38" r="9" fill="none" stroke="#e0a020" stroke-width="2.4"/>${sparkle(44, 56, 7, '#fff7d6')}${sparkle(22, 28, 5)}`,
  '이빨 빠지는': () =>
    `<path d="M30 30 Q30 18 42 20 Q50 23 58 20 Q70 18 70 30 Q70 44 64 58 Q62 76 56 78 Q52 66 50 60 Q48 66 44 78 Q38 76 36 58 Q30 44 30 30 Z" fill="#ffffff" ${S}/><path d="M40 30 Q44 27 48 29" fill="none" stroke="${SKY}" stroke-width="2.6" stroke-linecap="round"/>${sparkle(78, 26, 6, GOLD)}${sparkle(20, 70, 4)}`,
  날아다니는: () =>
    `<path d="M50 50 Q30 26 12 34 Q22 40 20 46 Q30 46 34 54 Z" fill="#ffffff" ${S}/><path d="M50 50 Q70 26 88 34 Q78 40 80 46 Q70 46 66 54 Z" fill="#ffffff" ${S}/><ellipse cx="50" cy="56" rx="7" ry="12" fill="${LAV}" ${S}/>${cloud(30, 88, 0.8)}`,
  아기: () => crescent(46, 46, 26, CREAM) + `<circle cx="40" cy="52" r="9" fill="#ffd9c2" ${S}/><path d="M36 51 Q38 53 40 51" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>` + sparkle(76, 30, 5, GOLD) + sparkle(70, 70, 4, PINK),
  집: () =>
    `<path d="M22 50 L50 24 L78 50" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 50 L50 24 L78 50" fill="none" stroke="${PINK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 48 V82 H70 V48" fill="${CREAM}" ${S}/><rect x="42" y="56" width="16" height="14" rx="3" fill="${GOLD}" ${S}/>${crescent(78, 22, 8)}`,
  차: () =>
    `<path d="M16 66 V56 Q16 50 22 50 L32 38 Q34 36 38 36 H62 Q66 36 68 38 L78 50 Q84 50 84 56 V66 Z" fill="${SKY}" ${S}/><path d="M36 42 H48 V50 H30 Z M52 42 H64 L70 50 H52 Z" fill="#ffffff" ${S}/><circle cx="32" cy="68" r="8" fill="#3a3c7a" ${S}/><circle cx="68" cy="68" r="8" fill="#3a3c7a" ${S}/><circle cx="80" cy="57" r="2.6" fill="${GOLD}"/>`,
  똥: () =>
    `<ellipse cx="50" cy="74" rx="28" ry="10" fill="#b97a4e" ${S}/><ellipse cx="50" cy="60" rx="21" ry="9" fill="#c98b5e" ${S}/><ellipse cx="50" cy="47" rx="14" ry="8" fill="#d89c6e" ${S}/><path d="M50 39 Q54 32 50 26" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M50 39 Q54 32 50 26" fill="none" stroke="#d89c6e" stroke-width="2" stroke-linecap="round"/><circle cx="44" cy="60" r="2" fill="${INK}"/><circle cx="56" cy="60" r="2" fill="${INK}"/>${sparkle(78, 30, 6, GOLD)}${sparkle(22, 36, 5, GOLD)}`,
  조상: () =>
    `<path d="M50 12 V22" ${S}/><rect x="40" y="22" width="20" height="6" rx="2" fill="#3a3c7a" ${S}/><path d="M34 30 Q30 50 34 70 H66 Q70 50 66 30 Z" fill="#ff8a7a" ${S}/><path d="M34 52 H66" stroke="#3f6fd8" stroke-width="10"/><path d="M34 52 H66" ${S} opacity=".2"/><rect x="40" y="70" width="20" height="6" rx="2" fill="#3a3c7a" ${S}/><path d="M44 76 V86 M50 76 V88 M56 76 V86" stroke="${GOLD}" stroke-width="2.6" stroke-linecap="round"/>`,
};

/** 이 꿈에 쓸 그림 키: 대표 꿈이면 그 그림, 아니면 갈래 그림 */
export const artKeyFor = (d: Pick<Dream, 'word' | 'cat'>) => (ART[d.word] ? d.word : d.cat);
export const ART_KEYS = Object.keys(ART);
export const CAT_ART: Cat[] = ['animal', 'person', 'nature', 'thing', 'action', 'place', 'food', 'body'];

let n = 0;
export function artSvg(key: string): string {
  const f = ART[key] ?? ART.nature;
  return frame(f(), `${n++}`);
}
const cache = new Map<string, string>();
export function artUri(key: string): string {
  let u = cache.get(key);
  if (!u) {
    u = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artSvg(key))}`;
    cache.set(key, u);
  }
  return u;
}

/** 로고 그림(글자 없음): 밤하늘 + 초승달 + 구름 + 펼친 노트 */
export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26286a"/><stop offset="1" stop-color="#6a56b8"/></linearGradient></defs><rect width="100" height="100" fill="url(#lg)"/>${dot(14, 16, 1.2)}${dot(86, 20, 1.4)}${dot(80, 52, 1)}${dot(18, 50, 1)}${sparkle(24, 30, 4)}${sparkle(76, 36, 3)}
<path d="M18 70 Q34 62 50 70 Q66 62 82 70 V88 Q66 80 50 88 Q34 80 18 88 Z" fill="#ffffff" ${S}/><path d="M50 70 V88" ${S}/><path d="M26 74 Q34 71 42 74 M58 74 Q66 71 74 74 M26 79 Q34 76 42 79 M58 79 Q66 76 74 79" fill="none" stroke="${LAV}" stroke-width="2" stroke-linecap="round"/>
${crescent(48, 34, 20)}${cloud(42, 62, 0.75)}${sparkle(70, 22, 6, GOLD)}</svg>`;
}
export const logoUri = () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg())}`;
