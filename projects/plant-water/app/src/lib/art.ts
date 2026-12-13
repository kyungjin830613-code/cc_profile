// 그림: 식물 8종 일러스트와 앱 아이콘(모두 SVG 문자열, 글자 없음). 이모지 대신 직접 그려 기기마다 같은 모습.
export type IconId = 'monstera' | 'cactus' | 'succulent' | 'snake' | 'rubber' | 'herb' | 'flower' | 'pothos';

const POT: Record<string, [string, string]> = {
  terra: ['#d9774b', '#b85c33'],
  cream: ['#efe7da', '#d6cab6'],
  blue: ['#6b8fc7', '#4f72a8'],
  sage: ['#9cb9a0', '#7d9c82'],
};

function pot(kind: keyof typeof POT, y = 62): string {
  const [a, b] = POT[kind];
  return `<path d="M27 ${y}h46l-5 ${32 - (y - 62)}a4 4 0 0 1-4 3.5H36a4 4 0 0 1-4-3.5z" fill="${a}"/><rect x="24" y="${y - 2}" width="52" height="9" rx="3" fill="${b}"/>`;
}

const LEAF = '#3f9a55';
const LEAF2 = '#2f7d44';
const LEAF3 = '#6cc07c';

const BODY: Record<IconId, string> = {
  monstera:
    `<path d="M50 60V40" stroke="${LEAF2}" stroke-width="3"/><path d="M50 60c-4-10-12-18-24-20" stroke="${LEAF2}" stroke-width="3" fill="none"/><path d="M50 60c4-9 12-15 23-16" stroke="${LEAF2}" stroke-width="3" fill="none"/>` +
    `<path d="M50 42c-14 0-22-10-20-24 12-2 24 6 22 22z" fill="${LEAF}"/><path d="M38 24l7 6M35 31l9 3" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>` +
    `<path d="M27 42c-12 0-19-9-17-21 11-1 21 6 19 19z" fill="${LEAF2}"/><path d="M73 45c11-1 17-10 15-20-10-1-19 6-17 18z" fill="${LEAF3}"/><path d="M80 31l-6 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
  cactus:
    `<rect x="41" y="20" width="18" height="44" rx="9" fill="${LEAF}"/><path d="M41 44h-6a6 6 0 0 1-6-6v-8a4 4 0 0 1 8 0v6h4z" fill="${LEAF}"/><path d="M59 38h6a6 6 0 0 0 6-6v-6a4 4 0 0 0-8 0v4h-4z" fill="${LEAF3}"/>` +
    `<path d="M50 26v32" stroke="${LEAF2}" stroke-width="2" stroke-linecap="round"/><circle cx="50" cy="19" r="4.5" fill="#f2778f"/>`,
  succulent:
    `<path d="M50 62c-16 0-26-6-28-14 10-2 20 2 28 10 8-8 18-12 28-10-2 8-12 14-28 14z" fill="${LEAF2}"/>` +
    `<path d="M50 60c-8-6-12-14-10-24 6 4 10 12 10 20 0-8 4-16 10-20 2 10-2 18-10 24z" fill="${LEAF3}"/><path d="M50 58c-3-8-3-16 0-24 3 8 3 16 0 24z" fill="#a6dcae"/>`,
  snake:
    `<path d="M44 62c-6-14-6-32-2-46 4 14 6 30 6 46z" fill="${LEAF2}"/><path d="M52 62c0-18 2-32 8-44 2 16 0 30-2 44z" fill="${LEAF}"/><path d="M38 62c-6-8-10-20-10-30 6 8 10 18 12 30z" fill="${LEAF3}"/><path d="M60 62c2-10 6-18 12-24 0 10-4 18-8 24z" fill="${LEAF3}"/>` +
    `<path d="M44 52c0-10 0-20 0-28M55 50c0-8 1-16 3-24" stroke="#c9e8b0" stroke-width="1.6" stroke-linecap="round" fill="none"/>`,
  rubber:
    `<path d="M50 62V18" stroke="#7a5a3c" stroke-width="3"/>` +
    `<ellipse cx="38" cy="44" rx="11" ry="6" transform="rotate(-25 38 44)" fill="${LEAF2}"/><ellipse cx="62" cy="38" rx="11" ry="6" transform="rotate(25 62 38)" fill="#245f35"/><ellipse cx="40" cy="28" rx="9" ry="5" transform="rotate(-35 40 28)" fill="${LEAF}"/><ellipse cx="58" cy="22" rx="7" ry="4" transform="rotate(35 58 22)" fill="${LEAF3}"/>` +
    `<path d="M33 46l11-5M57 36l11 4" stroke="#7fbf8f" stroke-width="1.3"/>`,
  herb:
    `<path d="M50 62V36M50 50l-10-10M50 46l10-10" stroke="${LEAF2}" stroke-width="2.4"/>` +
    `<circle cx="38" cy="38" r="8" fill="${LEAF}"/><circle cx="62" cy="34" r="8" fill="${LEAF3}"/><circle cx="50" cy="28" r="9" fill="${LEAF}"/><circle cx="44" cy="52" r="6" fill="${LEAF3}"/><circle cx="57" cy="50" r="6" fill="${LEAF2}"/>`,
  flower:
    `<path d="M50 62V34M50 50c-6 0-12-4-14-10 6 0 12 4 14 10zM50 46c6 0 12-4 14-10-6 0-12 4-14 10z" stroke="${LEAF2}" stroke-width="2" fill="${LEAF}"/>` +
    `<g fill="#f2778f"><circle cx="50" cy="20" r="7"/><circle cx="41" cy="27" r="7"/><circle cx="59" cy="27" r="7"/><circle cx="45" cy="36" r="6"/><circle cx="55" cy="36" r="6"/></g><circle cx="50" cy="29" r="5" fill="#ffd36b"/>`,
  pothos:
    `<path d="M30 60c-6 8-8 18-6 28M70 60c6 6 8 14 7 24" stroke="${LEAF2}" stroke-width="2" fill="none"/>` +
    `<path d="M24 76c-5-3-6-9-2-12 4 1 6 7 2 12zM76 74c5-3 6-9 2-12-4 1-6 7-2 12zM26 90c-5-2-7-8-3-11 4 1 6 6 3 11z" fill="${LEAF3}"/>` +
    `<path d="M50 58c-10 0-16-8-14-18 8 0 14 8 14 18zM50 58c10 0 16-8 14-18-8 0-14 8-14 18zM50 50c-4-8-2-18 4-22 4 8 2 16-4 22z" fill="${LEAF}"/><path d="M36 58c-6-2-10-8-8-14 6 1 9 7 8 14zM64 58c6-2 10-8 8-14-6 1-9 7-8 14z" fill="#e8d36a"/>`,
};

const POT_OF: Record<IconId, keyof typeof POT> = { monstera: 'cream', cactus: 'terra', succulent: 'blue', snake: 'cream', rubber: 'terra', herb: 'sage', flower: 'blue', pothos: 'terra' };

export const ICONS: { id: IconId; name: string }[] = [
  { id: 'monstera', name: '큰 잎' },
  { id: 'cactus', name: '선인장' },
  { id: 'succulent', name: '다육이' },
  { id: 'snake', name: '뾰족 잎' },
  { id: 'rubber', name: '나무' },
  { id: 'herb', name: '허브' },
  { id: 'flower', name: '꽃' },
  { id: 'pothos', name: '늘어지는 잎' },
];

/** 식물 그림(100x100). 글자 없음 */
export function plantSvg(id: IconId): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">${BODY[id] ?? BODY.monstera}${pot(POT_OF[id] ?? 'terra')}</svg>`;
}

export const svgUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** 물방울(작은 표시용) */
export const dropSvg = (color = '#3a8be0') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5C8 8 5 11.5 5 15a7 7 0 0 0 14 0c0-3.5-3-7-7-12.5z" fill="${color}"/><path d="M9 15.5a3 3 0 0 0 3 3" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".8"/></svg>`;

/** 앱 아이콘: 초록 바탕 + 화분 새싹 + 물방울. 글자 없음 */
export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f7e4"/><stop offset="1" stop-color="#bfe6c3"/></linearGradient>
<linearGradient id="dr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fb6ff"/><stop offset="1" stop-color="#2f7fe0"/></linearGradient></defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
<circle cx="512" cy="560" r="330" fill="#ffffff" opacity=".55"/>
<path d="M512 690V470" stroke="#2f7d44" stroke-width="34" stroke-linecap="round"/>
<path d="M506 540c-120 10-210-60-220-190 130-20 230 60 220 190z" fill="#3f9a55"/>
<path d="M518 500c20-140 120-220 250-210 0 140-100 230-250 210z" fill="#5fbf73"/>
<path d="M330 380c60 40 120 90 170 150M740 320c-70 40-140 100-210 170" stroke="#c9eccb" stroke-width="14" stroke-linecap="round" fill="none" opacity=".9"/>
<path d="M300 660h424l-44 250a40 40 0 0 1-39 33H383a40 40 0 0 1-39-33z" fill="#d9774b"/>
<rect x="272" y="630" width="480" height="84" rx="26" fill="#b85c33"/>
<path d="M770 120c-60 84-104 140-104 196a104 104 0 0 0 208 0c0-56-44-112-104-196z" fill="url(#dr)"/>
<path d="M722 322a50 50 0 0 0 48 46" stroke="#ffffff" stroke-width="18" stroke-linecap="round" fill="none" opacity=".85"/>
</svg>`;
}
