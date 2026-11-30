// 옷·소품·하늘 그림을 코드로 직접 그린 SVG(글자 없음). 100x100 판에 굵은 테두리의 납작한 그림체.
export type ArtKind =
  | 'sleeveless' | 'tshirt' | 'longsleeve' | 'knit' | 'heattech' | 'cardigan' | 'trench' | 'coat' | 'padding'
  | 'shorts' | 'chino' | 'jeans' | 'slacks' | 'warmpants'
  | 'cap' | 'scarf' | 'gloves' | 'umbrella' | 'mask' | 'hanger'
  | 'sun' | 'cloud' | 'rain' | 'snow' | 'moon';

export const ART_KINDS: ArtKind[] = [
  'sleeveless', 'tshirt', 'longsleeve', 'knit', 'heattech', 'cardigan', 'trench', 'coat', 'padding',
  'shorts', 'chino', 'jeans', 'slacks', 'warmpants', 'cap', 'scarf', 'gloves', 'umbrella', 'mask', 'hanger',
  'sun', 'cloud', 'rain', 'snow', 'moon',
];

const INK = '#2b2f38';
const S = `stroke="${INK}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;
const LINE = `fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"`;

const SHORT = 'M36 16 L22 24 L14 40 L26 46 L30 38 L30 86 L70 86 L70 38 L74 46 L86 40 L78 24 L64 16 Q50 27 36 16 Z';
const LONG = 'M36 16 L22 22 L12 72 L24 74 L30 42 L30 86 L70 86 L70 42 L76 74 L88 72 L78 22 L64 16 Q50 27 36 16 Z';
const LONGCOAT = 'M36 12 L22 18 L12 70 L24 72 L30 40 L28 94 L72 94 L70 40 L76 72 L88 70 L78 18 L64 12 Q50 20 36 12 Z';
const PANTS = 'M31 12 L69 12 L73 90 L56 90 L50 36 L44 90 L27 90 Z';

function body(inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inner}</svg>`;
}

const ART: Record<ArtKind, () => string> = {
  sleeveless: () => `<path d="M38 14 L34 30 Q29 37 30 46 L30 86 L70 86 L70 46 Q71 37 66 30 L62 14 Q50 32 38 14 Z" fill="#ffb84d" ${S}/><path d="M36 70 H64" ${LINE} opacity=".4"/>`,
  tshirt: () => `<path d="${SHORT}" fill="#7cc6ff" ${S}/><circle cx="50" cy="56" r="7" fill="#fff" opacity=".85"/>`,
  longsleeve: () => `<path d="${LONG}" fill="#a7e0b8" ${S}/><path d="M30 60 H70" ${LINE} opacity=".35"/>`,
  knit: () => `<path d="${LONG}" fill="#f3a37b" ${S}/><path d="M30 80 H70 M14 66 L25 68 M86 66 L75 68" ${LINE}/><path d="M40 40 v34 M50 44 v30 M60 40 v34" ${LINE} stroke-dasharray="3 4" opacity=".55"/>`,
  heattech: () => `<path d="${LONG}" fill="#e9cfae" ${S}/><rect x="40" y="9" width="20" height="12" rx="4" fill="#e9cfae" ${S}/><path d="M32 52 H68 M32 64 H68" ${LINE} opacity=".3"/>`,
  cardigan: () => `<path d="${LONG}" fill="#c9b3f5" ${S}/><path d="M50 24 V86" ${LINE}/><circle cx="55" cy="40" r="2.6" fill="${INK}"/><circle cx="55" cy="54" r="2.6" fill="${INK}"/><circle cx="55" cy="68" r="2.6" fill="${INK}"/><path d="M34 72 h10 v8 h-10 z" fill="none" stroke="${INK}" stroke-width="2.2"/>`,
  trench: () => `<path d="${LONGCOAT}" fill="#d9b77e" ${S}/><path d="M36 12 L44 34 L50 26 L56 34 L64 12" fill="#c9a266" ${S}/><path d="M28 56 H72" stroke="${INK}" stroke-width="5"/><rect x="45" y="52" width="10" height="8" rx="2" fill="#d9b77e" stroke="${INK}" stroke-width="2.4"/><path d="M50 34 V94" ${LINE}/><circle cx="44" cy="44" r="2.4" fill="${INK}"/><circle cx="56" cy="44" r="2.4" fill="${INK}"/><circle cx="44" cy="70" r="2.4" fill="${INK}"/><circle cx="56" cy="70" r="2.4" fill="${INK}"/>`,
  coat: () => `<path d="${LONGCOAT}" fill="#5a6b8c" ${S}/><path d="M36 12 L45 36 L50 28 L55 36 L64 12" fill="#46557a" ${S}/><path d="M50 36 V94" ${LINE}/><circle cx="56" cy="50" r="2.8" fill="#f4d58d"/><circle cx="56" cy="64" r="2.8" fill="#f4d58d"/><circle cx="56" cy="78" r="2.8" fill="#f4d58d"/><path d="M33 66 h10" ${LINE}/>`,
  padding: () => `<path d="M34 14 L20 22 Q10 46 12 74 L26 76 L30 46 L28 92 Q50 98 72 92 L70 46 L74 76 L88 74 Q90 46 80 22 L66 14 Q50 24 34 14 Z" fill="#ff7a6b" ${S}/><path d="M30 10 Q50 0 70 10 L66 18 Q50 26 34 18 Z" fill="#ffd2c9" ${S}/><path d="M29 38 Q50 44 71 38 M29 56 Q50 62 71 56 M28 74 Q50 80 72 74 M14 48 L28 50 M86 48 L72 50" ${LINE}/><path d="M50 22 V94" ${LINE}/>`,
  shorts: () => `<path d="M28 22 L72 22 L76 62 L55 62 L50 40 L45 62 L24 62 Z" fill="#6aa8e8" ${S}/><path d="M28 30 H72" ${LINE}/>`,
  chino: () => `<path d="${PANTS}" fill="#e3c99a" ${S}/><path d="M31 20 H69" ${LINE}/><path d="M36 26 q4 6 10 6" ${LINE} opacity=".6"/>`,
  jeans: () => `<path d="${PANTS}" fill="#4f7cc2" ${S}/><path d="M31 20 H69" ${LINE}/><path d="M37 24 q3 8 11 8 M63 24 q-3 8 -11 8" fill="none" stroke="#f4d58d" stroke-width="2" stroke-dasharray="3 3"/>`,
  slacks: () => `<path d="${PANTS}" fill="#7c8696" ${S}/><path d="M31 20 H69" ${LINE}/><path d="M38 30 L36 86 M62 30 L64 86" ${LINE} opacity=".45"/>`,
  warmpants: () => `<path d="${PANTS}" fill="#3e4a5e" ${S}/><path d="M31 20 H69" ${LINE}/><path d="M33 80 H44 M56 80 H71" stroke="#e9cfae" stroke-width="5" stroke-linecap="round"/><g fill="#ffffff55"><circle cx="38" cy="40" r="2"/><circle cx="62" cy="46" r="2"/><circle cx="40" cy="62" r="2"/><circle cx="60" cy="66" r="2"/></g>`,
  cap: () => `<path d="M22 60 Q22 28 50 28 Q78 28 78 60 Z" fill="#ff8fa3" ${S}/><path d="M50 60 L92 62 Q90 72 78 72 L50 68 Z" fill="#ff6b86" ${S}/><circle cx="50" cy="27" r="4" fill="#ff6b86" ${S}/>`,
  scarf: () => `<path d="M20 34 Q50 52 80 34 L82 48 Q50 66 18 48 Z" fill="#e5484d" ${S}/><path d="M58 52 L66 92 L50 94 L46 56 Z" fill="#e5484d" ${S}/><path d="M50 82 L65 80 M48 70 L63 68" stroke="#fff" stroke-width="3.4"/><path d="M50 94 l-2 4 M56 94 l0 4 M62 93 l2 4" ${LINE}/>`,
  gloves: () => `<g transform="rotate(-12 34 56)"><path d="M22 40 Q22 24 34 24 Q46 24 46 40 L46 74 L22 74 Z" fill="#5bb5a2" ${S}/><path d="M22 46 Q12 44 12 54 Q14 62 22 60" fill="#5bb5a2" ${S}/><rect x="20" y="70" width="28" height="12" rx="3" fill="#f4d58d" ${S}/></g><g transform="rotate(12 66 56)"><path d="M54 40 Q54 24 66 24 Q78 24 78 40 L78 74 L54 74 Z" fill="#5bb5a2" ${S}/><path d="M78 46 Q88 44 88 54 Q86 62 78 60" fill="#5bb5a2" ${S}/><rect x="52" y="70" width="28" height="12" rx="3" fill="#f4d58d" ${S}/></g>`,
  umbrella: () => `<path d="M12 50 Q14 16 50 14 Q86 16 88 50 Q80 44 72 50 Q63 43 50 50 Q37 43 28 50 Q20 44 12 50 Z" fill="#3182f6" ${S}/><path d="M50 14 Q40 30 28 50 M50 14 Q60 30 72 50" ${LINE} opacity=".5"/><path d="M50 50 V80 Q50 90 41 90 Q34 90 34 83" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="12" r="3" fill="${INK}"/>`,
  mask: () => `<path d="M16 38 Q8 40 10 52 Q12 64 24 62 M84 38 Q92 40 90 52 Q88 64 76 62" ${LINE}/><path d="M24 34 Q50 26 76 34 L76 62 Q50 76 24 62 Z" fill="#f4f6fa" ${S}/><path d="M28 44 Q50 38 72 44 M28 54 Q50 50 72 54" ${LINE} opacity=".5"/>`,
  hanger: () => `<path d="M50 30 Q50 22 56 22 Q62 22 62 28 Q62 33 56 35 L50 40 L14 66 Q10 70 16 72 L84 72 Q90 70 86 66 L50 40" fill="none" stroke="#b0b8c1" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 0"/>`,
  sun: () => `<g stroke="#ffb020" stroke-width="5" stroke-linecap="round"><path d="M50 8 V20 M50 80 V92 M8 50 H20 M80 50 H92 M20 20 L28 28 M72 72 L80 80 M80 20 L72 28 M28 72 L20 80"/></g><circle cx="50" cy="50" r="20" fill="#ffc94d" ${S}/>`,
  cloud: () => `<circle cx="38" cy="36" r="14" fill="#ffc94d" ${S}/><path d="M26 76 Q12 76 12 64 Q12 52 26 52 Q28 38 44 38 Q58 38 62 50 Q66 44 74 46 Q88 48 88 62 Q88 76 74 76 Z" fill="#eef1f6" ${S}/>`,
  rain: () => `<path d="M24 60 Q10 60 10 48 Q10 36 24 36 Q26 22 42 22 Q56 22 60 34 Q64 28 72 30 Q86 32 86 46 Q86 60 72 60 Z" fill="#c9d3e0" ${S}/><g stroke="#3182f6" stroke-width="5" stroke-linecap="round"><path d="M30 70 L26 82 M50 70 L46 82 M70 70 L66 82"/></g>`,
  snow: () => `<path d="M24 58 Q10 58 10 46 Q10 34 24 34 Q26 20 42 20 Q56 20 60 32 Q64 26 72 28 Q86 30 86 44 Q86 58 72 58 Z" fill="#e3e9f2" ${S}/><g fill="#7cb8ff"><circle cx="30" cy="74" r="5"/><circle cx="50" cy="82" r="5"/><circle cx="70" cy="74" r="5"/></g>`,
  moon: () => `<path d="M62 14 Q40 18 38 46 Q38 74 66 82 Q48 92 30 82 Q12 70 14 48 Q16 22 42 14 Q52 11 62 14 Z" fill="#ffd96a" ${S}/><circle cx="72" cy="30" r="3" fill="#ffd96a"/><circle cx="80" cy="52" r="2" fill="#ffd96a"/>`,
};

export function artSvg(kind: ArtKind): string {
  return body(ART[kind]());
}

export const svgUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
export const artUri = (kind: ArtKind) => svgUri(artSvg(kind));

/** 하늘 그림: 비·눈·밤·구름·해 */
export function skyKind(o: { rain: number; temp: number; hour: number }): ArtKind {
  if (o.rain >= 50) return o.temp <= 1 ? 'snow' : 'rain';
  if (o.hour >= 19 || o.hour < 6) return 'moon';
  if (o.rain >= 20) return 'cloud';
  return 'sun';
}
