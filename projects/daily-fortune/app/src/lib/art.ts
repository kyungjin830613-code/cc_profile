// 그림은 전부 직접 그린 SVG(글자 없음). 통일된 틀: 밤하늘 남색 둥근 메달 + 금빛 테 + 아래쪽 동양풍 구름 + 작은 별.
// 띠 12동물은 크림색 얼굴에 금빛 무늬, 별자리 12개는 실제 별 배치를 닮은 금빛 별과 선.

export const PAL = { night0: '#26306e', night1: '#12163d', gold: '#e9c46a', gold2: '#f6dc96', cream: '#f8efdc', cream2: '#ecd9b6', ink: '#1b1f45', rose: '#f2a99a', red: '#d1495b', cloud: '#34408a' };

function sparkle(x: number, y: number, r: number, fill = PAL.gold2, op = 1): string {
  const k = r * 0.28;
  return `<path d="M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}Z" fill="${fill}" opacity="${op}"/>`;
}

/** 아래쪽 구름 무늬(동양풍 말린 구름) */
function clouds(id: string): string {
  return `<g clip-path="url(#c${id})" fill="${PAL.cloud}" opacity="0.9">
<path d="M20 176c8-14 26-16 36-6c4-12 22-16 32-4c8-8 22-6 26 4c10-8 28-6 32 8c10-6 26 0 26 12v20H20Z"/>
<path d="M58 170c0-6 6-10 12-8c-6 2-6 9 0 10c5 1 8-4 6-8" fill="none" stroke="${PAL.gold}" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"/>
<path d="M126 166c0-6 6-10 12-8c-6 2-6 9 0 10c5 1 8-4 6-8" fill="none" stroke="${PAL.gold}" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"/>
</g>`;
}

function medal(id: string, inner: string, opts: { moon?: boolean } = {}): string {
  const bgStars = [
    [44, 62, 2.2], [156, 54, 2.6], [150, 96, 1.6], [40, 112, 1.8], [62, 38, 1.4], [138, 30, 1.4], [168, 128, 1.8], [30, 86, 1.2],
  ]
    .map(([x, y, r]) => sparkle(x, y, r * 1.6, PAL.gold2, 0.75))
    .join('');
  const moon = opts.moon ? `<path d="M156 42a14 14 0 1 0 10 24a11 11 0 1 1-10-24Z" fill="${PAL.gold}" opacity="0.9"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img">
<defs><radialGradient id="g${id}" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="${PAL.night0}"/><stop offset="1" stop-color="${PAL.night1}"/></radialGradient>
<clipPath id="c${id}"><circle cx="100" cy="100" r="94"/></clipPath></defs>
<circle cx="100" cy="100" r="96" fill="url(#g${id})"/>
${bgStars}${moon}${clouds(id)}
${inner}
<circle cx="100" cy="100" r="93" fill="none" stroke="${PAL.gold}" stroke-width="3"/>
<circle cx="100" cy="100" r="87" fill="none" stroke="${PAL.gold}" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="2 5"/>
</svg>`;
}

const eye = (x: number, y: number, r = 4.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${PAL.ink}"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#fff"/>`;
const cheeks = (y: number, dx = 26) => `<circle cx="${100 - dx}" cy="${y}" r="6" fill="${PAL.rose}" opacity="0.55"/><circle cx="${100 + dx}" cy="${y}" r="6" fill="${PAL.rose}" opacity="0.55"/>`;
const C = PAL.cream;
const G = PAL.gold;

/** 12띠 얼굴(0 쥐 ~ 11 돼지) */
const ANIMALS: string[] = [
  // 쥐
  `<circle cx="64" cy="72" r="24" fill="${C}"/><circle cx="136" cy="72" r="24" fill="${C}"/><circle cx="64" cy="72" r="13" fill="${PAL.rose}"/><circle cx="136" cy="72" r="13" fill="${PAL.rose}"/>
<ellipse cx="100" cy="112" rx="42" ry="38" fill="${C}"/>${eye(86, 106)}${eye(114, 106)}${cheeks(122, 28)}
<ellipse cx="100" cy="128" rx="13" ry="9" fill="${PAL.cream2}"/><circle cx="100" cy="123" r="5" fill="${PAL.ink}"/>
<path d="M80 128H56M80 134L58 140M120 128h24M120 134l22 6" stroke="${G}" stroke-width="2.2" stroke-linecap="round"/>`,
  // 소
  `<path d="M66 84C50 76 44 60 50 46c4 12 12 20 26 24Z" fill="${G}"/><path d="M134 84c16-8 22-24 16-38c-4 12-12 20-26 24Z" fill="${G}"/>
<ellipse cx="54" cy="98" rx="18" ry="9" fill="${PAL.cream2}" transform="rotate(-15 54 98)"/><ellipse cx="146" cy="98" rx="18" ry="9" fill="${PAL.cream2}" transform="rotate(15 146 98)"/>
<rect x="64" y="70" width="72" height="84" rx="34" fill="${C}"/><path d="M88 74c4 8 20 8 24 0" fill="${PAL.cream2}"/>
${eye(84, 104)}${eye(116, 104)}<ellipse cx="100" cy="136" rx="30" ry="18" fill="${PAL.cream2}"/><ellipse cx="89" cy="136" rx="4.5" ry="6" fill="${PAL.ink}"/><ellipse cx="111" cy="136" rx="4.5" ry="6" fill="${PAL.ink}"/>`,
  // 호랑이
  `<circle cx="64" cy="74" r="17" fill="${C}"/><circle cx="136" cy="74" r="17" fill="${C}"/><circle cx="64" cy="74" r="8" fill="${PAL.ink}" opacity="0.8"/><circle cx="136" cy="74" r="8" fill="${PAL.ink}" opacity="0.8"/>
<circle cx="100" cy="110" r="46" fill="${G}"/><path d="M92 68l8 14l8-14M100 66v4" stroke="${PAL.ink}" stroke-width="4" stroke-linecap="round" fill="none"/>
<path d="M56 104h14M54 116h14M146 104h-14M146 116h-14" stroke="${PAL.ink}" stroke-width="4" stroke-linecap="round"/>
<ellipse cx="89" cy="128" rx="14" ry="11" fill="${C}"/><ellipse cx="111" cy="128" rx="14" ry="11" fill="${C}"/>${eye(84, 102)}${eye(116, 102)}
<path d="M93 118h14l-7 8Z" fill="${PAL.ink}"/>`,
  // 토끼
  `<ellipse cx="82" cy="60" rx="13" ry="36" fill="${C}" transform="rotate(-8 82 60)"/><ellipse cx="118" cy="60" rx="13" ry="36" fill="${C}" transform="rotate(8 118 60)"/>
<ellipse cx="82" cy="62" rx="6" ry="26" fill="${PAL.rose}" transform="rotate(-8 82 62)"/><ellipse cx="118" cy="62" rx="6" ry="26" fill="${PAL.rose}" transform="rotate(8 118 62)"/>
<circle cx="100" cy="120" r="38" fill="${C}"/>${eye(86, 116)}${eye(114, 116)}${cheeks(130, 24)}
<path d="M96 128h8l-4 5Z" fill="${PAL.red}"/><path d="M100 133v5M100 138c-3 4-8 4-10 1M100 138c3 4 8 4 10 1" stroke="${PAL.ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  // 용
  `<path d="M74 78C64 62 62 46 70 34M70 52L58 48M72 62L60 64M126 78c10-16 12-32 4-44M130 52l12-4M128 62l12 2" stroke="${G}" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M58 96l-10 6l10 6l-10 8l12 4M142 96l10 6l-10 6l10 8l-12 4" fill="${PAL.red}" opacity="0.9"/>
<ellipse cx="100" cy="112" rx="42" ry="42" fill="${C}"/><path d="M76 92c6-6 14-6 18 0M106 92c4-6 12-6 18 0" stroke="${G}" stroke-width="4" fill="none" stroke-linecap="round"/>
${eye(86, 104, 5)}${eye(114, 104, 5)}<ellipse cx="100" cy="134" rx="24" ry="14" fill="${PAL.cream2}"/><circle cx="92" cy="130" r="3" fill="${PAL.ink}"/><circle cx="108" cy="130" r="3" fill="${PAL.ink}"/>
<path d="M78 134c-16 0-24 10-18 20M122 134c16 0 24 10 18 20" stroke="${G}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  // 뱀
  `<path d="M100 150c-34 0-46-22-34-38c12-16 40-12 56-2c14 9 12 26-4 28c-14 2-24-6-18-14" fill="none" stroke="${C}" stroke-width="18" stroke-linecap="round"/>
<path d="M100 150c-34 0-46-22-34-38c12-16 40-12 56-2c14 9 12 26-4 28" fill="none" stroke="${G}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>
<ellipse cx="100" cy="78" rx="24" ry="20" fill="${C}"/>${eye(91, 76, 3.8)}${eye(109, 76, 3.8)}${cheeks(86, 16)}
<path d="M100 96v8M100 104l-5 5M100 104l5 5" stroke="${PAL.red}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`,
  // 말
  `<path d="M78 70l-6-22l18 14ZM122 70l6-22l-18 14Z" fill="${C}"/>
<path d="M118 60c18 4 30 22 28 46c-2 18-8 30-16 36c4-14 2-30-4-42Z" fill="${G}"/>
<path d="M76 66c8-8 40-8 48 0c6 14 6 38 0 62c-4 16-12 24-24 24s-20-8-24-24c-6-24-6-48 0-62Z" fill="${C}"/>
<path d="M92 62c4 8 14 10 20 2" fill="${G}"/>${eye(86, 98)}${eye(114, 98)}<ellipse cx="100" cy="138" rx="20" ry="14" fill="${PAL.cream2}"/>
<ellipse cx="92" cy="138" rx="3.4" ry="5" fill="${PAL.ink}"/><ellipse cx="108" cy="138" rx="3.4" ry="5" fill="${PAL.ink}"/>`,
  // 양
  `<g fill="${C}"><circle cx="72" cy="86" r="16"/><circle cx="88" cy="72" r="16"/><circle cx="112" cy="72" r="16"/><circle cx="128" cy="86" r="16"/><circle cx="66" cy="106" r="14"/><circle cx="134" cy="106" r="14"/></g>
<path d="M70 100c-14-2-20 12-12 20c8 6 18-2 12-8M130 100c14-2 20 12 12 20c-8 6-18-2-12-8" stroke="${G}" stroke-width="6" fill="none" stroke-linecap="round"/>
<ellipse cx="100" cy="118" rx="28" ry="34" fill="${PAL.cream2}"/>${eye(89, 112)}${eye(111, 112)}${cheeks(128, 20)}
<path d="M94 136c3 4 9 4 12 0" stroke="${PAL.ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  // 원숭이
  `<circle cx="56" cy="110" r="17" fill="${G}"/><circle cx="144" cy="110" r="17" fill="${G}"/><circle cx="56" cy="110" r="9" fill="${PAL.cream2}"/><circle cx="144" cy="110" r="9" fill="${PAL.cream2}"/>
<circle cx="100" cy="108" r="44" fill="${G}"/><circle cx="86" cy="102" r="17" fill="${C}"/><circle cx="114" cy="102" r="17" fill="${C}"/><ellipse cx="100" cy="126" rx="28" ry="20" fill="${C}"/>
${eye(87, 102)}${eye(113, 102)}<circle cx="95" cy="120" r="2.4" fill="${PAL.ink}"/><circle cx="105" cy="120" r="2.4" fill="${PAL.ink}"/>
<path d="M90 132c6 6 14 6 20 0" stroke="${PAL.ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  // 닭
  `<circle cx="88" cy="66" r="11" fill="${PAL.red}"/><circle cx="102" cy="60" r="12" fill="${PAL.red}"/><circle cx="116" cy="68" r="10" fill="${PAL.red}"/>
<circle cx="100" cy="112" r="40" fill="${C}"/><path d="M62 124c-10 6-12 18-4 24M138 124c10 6 12 18 4 24" stroke="${G}" stroke-width="5" fill="none" stroke-linecap="round"/>
${eye(86, 104)}${eye(114, 104)}<path d="M100 112l12 8l-12 8l-12-8Z" fill="${G}"/><path d="M96 128c0 10 8 10 8 0" fill="${PAL.red}"/>${cheeks(122, 26)}`,
  // 개
  `<ellipse cx="60" cy="102" rx="15" ry="30" fill="${G}" transform="rotate(18 60 102)"/><ellipse cx="140" cy="102" rx="15" ry="30" fill="${G}" transform="rotate(-18 140 102)"/>
<circle cx="100" cy="106" r="40" fill="${C}"/><ellipse cx="114" cy="96" rx="14" ry="12" fill="${G}" opacity="0.55"/>
${eye(86, 102)}${eye(114, 102)}<ellipse cx="100" cy="128" rx="22" ry="16" fill="${PAL.cream2}"/><ellipse cx="100" cy="121" rx="8" ry="6" fill="${PAL.ink}"/>
<path d="M100 127v6M100 133c-4 4-9 3-11 0M100 133c4 4 9 3 11 0" stroke="${PAL.ink}" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="100" cy="142" rx="5" ry="6" fill="${PAL.red}"/>`,
  // 돼지
  `<path d="M62 64l26 18l-28 14ZM138 64l-26 18l28 14Z" fill="${PAL.rose}"/>
<circle cx="100" cy="112" r="44" fill="#f6d5c8"/>${eye(84, 102)}${eye(116, 102)}
<ellipse cx="100" cy="126" rx="20" ry="14" fill="${PAL.rose}"/><ellipse cx="93" cy="126" rx="3.6" ry="5" fill="${PAL.ink}" opacity="0.75"/><ellipse cx="107" cy="126" rx="3.6" ry="5" fill="${PAL.ink}" opacity="0.75"/>
<circle cx="70" cy="122" r="6" fill="${PAL.red}" opacity="0.3"/><circle cx="130" cy="122" r="6" fill="${PAL.red}" opacity="0.3"/>`,
];

/** 12별자리 별 배치(점 좌표 + 이을 선) — 실제 별자리 모양을 단순하게 닮게 */
const CONSTELLATIONS: { pts: [number, number, number][]; lines: [number, number][] }[] = [
  // 양자리
  { pts: [[58, 96, 6], [104, 80, 8], [128, 92, 6], [140, 110, 5]], lines: [[0, 1], [1, 2], [2, 3]] },
  // 황소자리
  { pts: [[100, 116, 6], [88, 100, 5], [72, 82, 5], [116, 98, 8], [132, 82, 5], [52, 58, 6], [152, 62, 6], [100, 136, 4]], lines: [[0, 1], [1, 2], [0, 3], [3, 4], [2, 5], [4, 6], [0, 7]] },
  // 쌍둥이자리
  { pts: [[74, 54, 8], [72, 86, 5], [68, 116, 5], [60, 146, 5], [122, 50, 8], [120, 84, 5], [124, 116, 5], [132, 146, 5]], lines: [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [1, 5]] },
  // 게자리
  { pts: [[100, 96, 6], [100, 56, 5], [68, 140, 6], [136, 138, 5], [100, 116, 4]], lines: [[0, 1], [0, 4], [4, 2], [4, 3]] },
  // 사자자리
  { pts: [[66, 64, 5], [76, 50, 5], [92, 54, 6], [94, 74, 5], [82, 90, 6], [92, 108, 8], [140, 98, 6], [152, 126, 6], [104, 126, 5]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 5]] },
  // 처녀자리
  { pts: [[58, 72, 5], [84, 80, 5], [102, 100, 6], [130, 94, 5], [152, 70, 5], [104, 136, 8], [76, 148, 5]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]] },
  // 천칭자리
  { pts: [[100, 54, 7], [70, 98, 6], [132, 98, 7], [62, 144, 5], [140, 140, 5]], lines: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4]] },
  // 전갈자리
  { pts: [[52, 70, 5], [64, 82, 5], [74, 96, 8], [84, 116, 5], [100, 130, 5], [120, 140, 5], [140, 136, 5], [152, 120, 6], [146, 104, 5]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]] },
  // 사수자리
  { pts: [[66, 112, 5], [88, 94, 6], [114, 100, 6], [132, 82, 5], [138, 112, 5], [116, 128, 6], [88, 128, 6]], lines: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [6, 0], [2, 5]] },
  // 염소자리
  { pts: [[54, 74, 6], [80, 90, 5], [110, 132, 6], [142, 98, 5], [152, 72, 6], [122, 80, 5]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1]] },
  // 물병자리
  { pts: [[54, 64, 5], [80, 76, 6], [100, 60, 6], [120, 86, 5], [108, 110, 5], [130, 130, 5], [152, 118, 5]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]] },
  // 물고기자리
  { pts: [[54, 60, 5], [76, 96, 5], [100, 140, 7], [126, 116, 5], [148, 94, 5], [140, 76, 4], [160, 74, 4], [156, 92, 4], [44, 46, 4], [64, 46, 4]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 4], [0, 8], [0, 9], [8, 9]] },
];

function constellation(i: number): string {
  const c = CONSTELLATIONS[i];
  const ln = c.lines.map(([a, b]) => `<line x1="${c.pts[a][0]}" y1="${c.pts[a][1]}" x2="${c.pts[b][0]}" y2="${c.pts[b][1]}"/>`).join('');
  const glow = c.pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r * 1.9}" fill="${G}" opacity="0.18"/>`).join('');
  const st = c.pts.map(([x, y, r]) => sparkle(x, y, r * 1.5, PAL.gold2)).join('');
  return `<g stroke="${PAL.cream}" stroke-opacity="0.7" stroke-width="2.2" stroke-linecap="round">${ln}</g>${glow}${st}`;
}

export const ttiSvg = (i: number, id = `t${i}`) => medal(id, ANIMALS[i]);
export const signSvg = (i: number, id = `s${i}`) => medal(id, constellation(i), { moon: true });

/** 별 5개(채움 n개) — 기분 표시 */
export function starPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)} ${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}

/** 로고: 밤하늘 사각 + 금빛 초승달 + 구름 + 별(글자 없음) */
export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs><radialGradient id="lg" cx="45%" cy="35%" r="75%"><stop offset="0" stop-color="#2f3a86"/><stop offset="1" stop-color="#11153a"/></radialGradient>
<linearGradient id="lm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a8"/><stop offset="1" stop-color="#e2a93f"/></linearGradient></defs>
<rect width="1024" height="1024" fill="url(#lg)"/>
<circle cx="512" cy="470" r="300" fill="none" stroke="#e9c46a" stroke-opacity="0.35" stroke-width="10" stroke-dasharray="10 26"/>
<path d="M600 200a270 270 0 1 0 160 420a215 215 0 1 1-160-420Z" fill="url(#lm)"/>
${sparkle(700, 300, 46, '#fff2c8')}${sparkle(780, 450, 26, '#f6dc96')}${sparkle(290, 250, 22, '#f6dc96', 0.9)}${sparkle(250, 520, 16, '#f6dc96', 0.8)}
<g fill="#3b4796"><circle cx="90" cy="930" r="110"/><circle cx="270" cy="880" r="120"/><circle cx="470" cy="900" r="110"/><circle cx="660" cy="870" r="125"/><circle cx="860" cy="905" r="115"/><circle cx="1010" cy="940" r="100"/><rect x="0" y="930" width="1024" height="94"/></g>
<path d="M250 860c0-30 30-50 60-40c-30 10-30 45 0 50c25 5 40-20 30-40M640 850c0-30 30-50 60-40c-30 10-30 45 0 50c25 5 40-20 30-40" fill="none" stroke="#e9c46a" stroke-opacity="0.7" stroke-width="12" stroke-linecap="round"/>
</svg>`;
}

/** 빈 상태 그림: 구름 위 작은 달 */
export function emptySvg(): string {
  return medal('e', `<path d="M112 70a30 30 0 1 0 22 50a24 24 0 1 1-22-50Z" fill="${G}"/>`, {});
}
