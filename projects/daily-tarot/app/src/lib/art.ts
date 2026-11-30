// 카드 그림. 이미지 파일 없이 코드로 그린 SVG(글자 없음). 보라·남색·금색 팔레트.
// 화면(인라인)과 공유 이미지(canvas) 양쪽에서 같은 문자열을 쓴다.

const G = '#f2c14e'; // 금색
const G2 = '#ffe39a'; // 밝은 금색
const L = '#b9a6ff'; // 라벤더
const P = '#6b4fc8'; // 보라
const P2 = '#4a3596'; // 진보라
const C = '#fff4d6'; // 크림
const S = '#c9d1e3'; // 은색
const N = '#0e0a2b'; // 남색(가장 어두운)
const PINK = '#ff9cc2';
const SKY = '#8ecbff';
const LEAF = '#7ccf8a';

/** 별 모양 꼭짓점 */
function star(cx: number, cy: number, R: number, r: number, n = 5, rot = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const rad = ((rot + (i * 180) / n) * Math.PI) / 180;
    const len = i % 2 ? r : R;
    pts.push(`${(cx + len * Math.cos(rad)).toFixed(1)},${(cy + len * Math.sin(rad)).toFixed(1)}`);
  }
  return pts.join(' ');
}
const starEl = (cx: number, cy: number, R: number, fill = G, n = 5, ratio = 0.45) => `<polygon points="${star(cx, cy, R, R * ratio, n)}" fill="${fill}"/>`;
/** 초승달(오른쪽이 열린 모양). flip이면 왼쪽이 열림 */
function crescent(cx: number, cy: number, r: number, fill: string, flip = false): string {
  const s = flip ? 0 : 1;
  return `<path d="M${cx} ${cy - r} A${r} ${r} 0 1 ${1 - s} ${cx} ${cy + r} A${r * 0.72} ${r} 0 1 ${s} ${cx} ${cy - r}Z" fill="${fill}"/>`;
}
function heart(cx: number, cy: number, s: number, fill: string): string {
  return `<path d="M${cx} ${cy + s * 0.9} C${cx - s * 1.4} ${cy} ${cx - s * 0.9} ${cy - s * 1.1} ${cx} ${cy - s * 0.4} C${cx + s * 0.9} ${cy - s * 1.1} ${cx + s * 1.4} ${cy} ${cx} ${cy + s * 0.9}Z" fill="${fill}"/>`;
}
function rays(cx: number, cy: number, r1: number, r2: number, n: number, stroke = G, w = 3): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out += `<line x1="${(cx + r1 * Math.cos(a)).toFixed(1)}" y1="${(cy + r1 * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cy + r2 * Math.sin(a)).toFixed(1)}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
  }
  return out;
}
function flower(cx: number, cy: number, r: number, petal: string, mid: string): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    out += `<circle cx="${(cx + r * Math.cos(a)).toFixed(1)}" cy="${(cy + r * Math.sin(a)).toFixed(1)}" r="${r * 0.7}" fill="${petal}"/>`;
  }
  return out + `<circle cx="${cx}" cy="${cy}" r="${r * 0.75}" fill="${mid}"/>`;
}
/** 배경의 작은 별 (카드마다 위치가 다름) */
function dust(seed: number): string {
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  let out = '';
  for (let i = 0; i < 9; i++) {
    const x = 24 + rnd() * 152;
    const y = 24 + rnd() * 252;
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + rnd() * 1.4).toFixed(1)}" fill="${C}" opacity="${(0.35 + rnd() * 0.5).toFixed(2)}"/>`;
  }
  return out;
}

const ART: string[] = [
  // 0 바보: 해, 벼랑 끝 땅, 지팡이 보따리, 점선 발자국, 흰 꽃
  `<circle cx="150" cy="68" r="20" fill="${G}"/>${rays(150, 68, 27, 37, 12)}
   <path d="M14 222 H118 L132 288 H14Z" fill="${P2}"/><path d="M14 222 H118" stroke="${L}" stroke-width="3"/>
   <line x1="58" y1="222" x2="96" y2="140" stroke="${C}" stroke-width="5" stroke-linecap="round"/>
   <circle cx="99" cy="136" r="13" fill="${PINK}"/>
   <path d="M122 214 Q152 158 178 200" stroke="${C}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" fill="none"/>
   ${flower(38, 206, 7, C, G)}`,
  // 1 마법사: 무한대, 지팡이와 별, 탁자 위 잔·동전·칼·막대
  `<path d="M74 66 C74 50 94 50 100 66 C106 82 126 82 126 66 C126 50 106 50 100 66 C94 82 74 82 74 66Z" fill="none" stroke="${G}" stroke-width="5"/>
   <line x1="100" y1="104" x2="100" y2="190" stroke="${C}" stroke-width="6" stroke-linecap="round"/>${starEl(100, 100, 14, G2)}
   <rect x="26" y="208" width="148" height="12" rx="4" fill="${P}"/><rect x="34" y="220" width="8" height="52" fill="${P2}"/><rect x="158" y="220" width="8" height="52" fill="${P2}"/>
   <path d="M40 182 H62 L58 200 H44Z" fill="${G}"/><rect x="48" y="200" width="6" height="8" fill="${G}"/>
   <circle cx="86" cy="198" r="9" fill="${G2}"/><circle cx="86" cy="198" r="4" fill="${P}"/>
   <line x1="122" y1="206" x2="138" y2="176" stroke="${S}" stroke-width="4"/><line x1="122" y1="192" x2="134" y2="198" stroke="${S}" stroke-width="3"/>
   <line x1="152" y1="206" x2="160" y2="176" stroke="${LEAF}" stroke-width="5" stroke-linecap="round"/>`,
  // 2 여사제: 어두운 기둥과 밝은 기둥, 두루마리, 발밑 초승달
  `<rect x="30" y="54" width="26" height="196" rx="3" fill="${N}" stroke="${L}" stroke-width="2"/><rect x="144" y="54" width="26" height="196" rx="3" fill="${C}"/>
   <rect x="24" y="46" width="38" height="10" rx="3" fill="${L}"/><rect x="138" y="46" width="38" height="10" rx="3" fill="${G}"/>
   <path d="M64 80 Q100 60 136 80 V180 Q100 196 64 180Z" fill="${P}" opacity="0.55"/>
   <rect x="80" y="112" width="40" height="54" rx="6" fill="${C}"/><line x1="88" y1="128" x2="112" y2="128" stroke="${L}" stroke-width="2"/><line x1="88" y1="138" x2="112" y2="138" stroke="${L}" stroke-width="2"/><line x1="88" y1="148" x2="106" y2="148" stroke="${L}" stroke-width="2"/>
   ${crescent(100, 232, 26, S)}`,
  // 3 여황제: 별 12개 왕관, 금성 표시, 밀 이삭
  `${Array.from({ length: 12 }, (_, i) => {
     const a = Math.PI + (i / 11) * Math.PI;
     return starEl(100 + 62 * Math.cos(a), 112 + 50 * Math.sin(a), 6, G2);
   }).join('')}
   <circle cx="100" cy="140" r="26" fill="none" stroke="${G}" stroke-width="6"/><line x1="100" y1="166" x2="100" y2="222" stroke="${G}" stroke-width="6"/><line x1="78" y1="196" x2="122" y2="196" stroke="${G}" stroke-width="6"/>
   ${[42, 158]
     .map((x) => `<line x1="${x}" y1="268" x2="${x}" y2="170" stroke="${LEAF}" stroke-width="3"/>${[0, 1, 2, 3, 4].map((k) => `<ellipse cx="${x - 6}" cy="${186 + k * 16}" rx="5" ry="9" fill="${G}" transform="rotate(-25 ${x - 6} ${186 + k * 16})"/><ellipse cx="${x + 6}" cy="${186 + k * 16}" rx="5" ry="9" fill="${G}" transform="rotate(25 ${x + 6} ${186 + k * 16})"/>`).join('')}`)
     .join('')}`,
  // 4 황제: 산, 왕좌, 숫양 뿔 소용돌이, 보주
  `<path d="M14 150 L60 80 L96 140 L136 70 L186 150 V286 H14Z" fill="${P2}" opacity="0.7"/>
   <rect x="48" y="112" width="104" height="140" rx="10" fill="${P}" stroke="${G}" stroke-width="4"/>
   <circle cx="56" cy="112" r="15" fill="none" stroke="${G}" stroke-width="5"/><circle cx="56" cy="112" r="6" fill="${G}"/>
   <circle cx="144" cy="112" r="15" fill="none" stroke="${G}" stroke-width="5"/><circle cx="144" cy="112" r="6" fill="${G}"/>
   <circle cx="100" cy="184" r="24" fill="${G}"/><line x1="100" y1="148" x2="100" y2="160" stroke="${G2}" stroke-width="5"/><line x1="93" y1="152" x2="107" y2="152" stroke="${G2}" stroke-width="5"/>
   <rect x="40" y="252" width="120" height="12" rx="4" fill="${G}"/>`,
  // 5 교황: 세 줄 십자 지팡이, 엇갈린 열쇠 두 개
  `<line x1="100" y1="48" x2="100" y2="196" stroke="${G}" stroke-width="7" stroke-linecap="round"/>
   <line x1="80" y1="76" x2="120" y2="76" stroke="${G}" stroke-width="6" stroke-linecap="round"/><line x1="72" y1="98" x2="128" y2="98" stroke="${G}" stroke-width="6" stroke-linecap="round"/><line x1="64" y1="120" x2="136" y2="120" stroke="${G}" stroke-width="6" stroke-linecap="round"/>
   <circle cx="100" cy="48" r="8" fill="${G2}"/>
   <line x1="62" y1="212" x2="138" y2="266" stroke="${S}" stroke-width="6"/><circle cx="56" cy="207" r="11" fill="none" stroke="${S}" stroke-width="5"/><line x1="128" y1="260" x2="122" y2="270" stroke="${S}" stroke-width="5"/>
   <line x1="138" y1="212" x2="62" y2="266" stroke="${G}" stroke-width="6"/><circle cx="144" cy="207" r="11" fill="none" stroke="${G}" stroke-width="5"/><line x1="72" y1="260" x2="78" y2="270" stroke="${G}" stroke-width="5"/>`,
  // 6 연인: 날개 달린 해, 겹친 두 하트
  `<circle cx="100" cy="76" r="18" fill="${G}"/>${rays(100, 76, 24, 32, 10)}
   <path d="M76 80 Q48 56 22 70 Q44 80 50 96 Q62 84 76 86Z" fill="${C}"/><path d="M124 80 Q152 56 178 70 Q156 80 150 96 Q138 84 124 86Z" fill="${C}"/>
   ${heart(80, 184, 34, PINK)}${heart(122, 196, 34, L)}
   <path d="M30 268 Q100 240 170 268" stroke="${G}" stroke-width="3" fill="none"/>`,
  // 7 전차: 별 지붕, 수레, 두 바퀴, 앞쪽 흑백 원
  `<path d="M40 82 H160 L150 98 H50Z" fill="${P}" stroke="${G}" stroke-width="3"/>${[60, 82, 104, 126, 146].map((x) => starEl(x, 112, 5, G2)).join('')}
   <line x1="56" y1="98" x2="56" y2="130" stroke="${G}" stroke-width="3"/><line x1="144" y1="98" x2="144" y2="130" stroke="${G}" stroke-width="3"/>
   <rect x="50" y="130" width="100" height="66" rx="8" fill="${P2}" stroke="${G}" stroke-width="4"/>${starEl(100, 162, 18, G, 8, 0.5)}
   ${[64, 136].map((x) => `<circle cx="${x}" cy="222" r="24" fill="none" stroke="${G}" stroke-width="5"/>${rays(x, 222, 4, 22, 8, G, 2.5)}`).join('')}
   <circle cx="78" cy="268" r="10" fill="${N}" stroke="${S}" stroke-width="2"/><circle cx="122" cy="268" r="10" fill="${C}"/>`,
  // 8 힘: 무한대, 갈기 달린 사자 얼굴, 꽃
  `<path d="M84 58 C84 48 97 48 100 58 C103 68 116 68 116 58 C116 48 103 48 100 58 C97 68 84 68 84 58Z" fill="none" stroke="${G}" stroke-width="4"/>
   <polygon points="${star(100, 170, 66, 50, 16)}" fill="${G}"/>
   <circle cx="100" cy="170" r="42" fill="${G2}"/>
   <circle cx="86" cy="160" r="5" fill="${N}"/><circle cx="114" cy="160" r="5" fill="${N}"/>
   <path d="M92 176 H108 L100 186Z" fill="${P2}"/><path d="M92 192 Q100 199 108 192" stroke="${P2}" stroke-width="3" fill="none" stroke-linecap="round"/>
   ${flower(100, 112, 7, PINK, C)}`,
  // 9 은둔자: 산봉우리, 지팡이, 육각별 등불과 빛
  `<path d="M14 288 L78 196 L104 226 L140 170 L186 236 V288Z" fill="${P2}"/>
   <circle cx="104" cy="122" r="50" fill="${G}" opacity="0.18"/><circle cx="104" cy="122" r="32" fill="${G}" opacity="0.2"/>
   <line x1="70" y1="70" x2="62" y2="250" stroke="${C}" stroke-width="5" stroke-linecap="round"/>
   <line x1="104" y1="74" x2="104" y2="96" stroke="${S}" stroke-width="3"/><path d="M90 96 H118 L114 104 H94Z" fill="${S}"/>
   <rect x="88" y="104" width="32" height="40" rx="4" fill="none" stroke="${S}" stroke-width="3"/>
   <polygon points="104,110 112,130 96,130" fill="${G2}"/><polygon points="104,138 112,118 96,118" fill="${G2}"/>
   <path d="M90 144 H118 L112 152 H96Z" fill="${S}"/>`,
  // 10 운명의 수레바퀴: 겹 원, 바큇살 8개, 네 귀퉁이 구름
  `<circle cx="100" cy="154" r="70" fill="${P}" opacity="0.45"/><circle cx="100" cy="154" r="70" fill="none" stroke="${G}" stroke-width="6"/>
   <circle cx="100" cy="154" r="50" fill="none" stroke="${L}" stroke-width="3"/>${rays(100, 154, 16, 66, 8, G, 4)}
   <circle cx="100" cy="154" r="16" fill="${G}"/><circle cx="100" cy="154" r="6" fill="${N}"/>
   ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<circle cx="${(100 + 60 * Math.cos((i * Math.PI) / 4 + Math.PI / 8)).toFixed(1)}" cy="${(154 + 60 * Math.sin((i * Math.PI) / 4 + Math.PI / 8)).toFixed(1)}" r="4" fill="${C}"/>`).join('')}
   ${[
     [36, 44],
     [164, 44],
     [36, 264],
     [164, 264],
   ]
     .map(([x, y]) => `<circle cx="${x - 8}" cy="${y}" r="9" fill="${S}"/><circle cx="${x + 6}" cy="${y - 4}" r="11" fill="${S}"/><circle cx="${x + 14}" cy="${y + 4}" r="7" fill="${S}"/>`)
     .join('')}`,
  // 11 정의: 곧은 칼, 균형 잡힌 저울
  `<line x1="100" y1="50" x2="100" y2="232" stroke="${S}" stroke-width="7" stroke-linecap="round"/><polygon points="94,56 106,56 100,40" fill="${S}"/>
   <line x1="80" y1="222" x2="120" y2="222" stroke="${G}" stroke-width="7" stroke-linecap="round"/><rect x="95" y="226" width="10" height="26" rx="3" fill="${G}"/><circle cx="100" cy="258" r="7" fill="${G}"/>
   <line x1="40" y1="104" x2="160" y2="104" stroke="${G}" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="104" r="7" fill="${G2}"/>
   <line x1="48" y1="104" x2="34" y2="160" stroke="${G}" stroke-width="2"/><line x1="48" y1="104" x2="62" y2="160" stroke="${G}" stroke-width="2"/>
   <line x1="152" y1="104" x2="138" y2="160" stroke="${G}" stroke-width="2"/><line x1="152" y1="104" x2="166" y2="160" stroke="${G}" stroke-width="2"/>
   <path d="M28 160 H68 Q48 184 28 160Z" fill="${G}"/><path d="M132 160 H172 Q152 184 132 160Z" fill="${G}"/>`,
  // 12 매달린 사람: T자 나무와 잎, 거꾸로 된 삼각형, 머리의 후광
  `<line x1="40" y1="70" x2="160" y2="70" stroke="${LEAF}" stroke-width="8" stroke-linecap="round"/><line x1="48" y1="70" x2="48" y2="270" stroke="${LEAF}" stroke-width="7"/><line x1="152" y1="70" x2="152" y2="270" stroke="${LEAF}" stroke-width="7"/>
   ${[60, 84, 116, 140].map((x, i) => `<ellipse cx="${x}" cy="${i % 2 ? 60 : 62}" rx="7" ry="4" fill="${LEAF}"/>`).join('')}
   <line x1="100" y1="70" x2="100" y2="140" stroke="${C}" stroke-width="3"/>
   <polygon points="80,140 120,140 100,186" fill="${P}" stroke="${L}" stroke-width="2"/>
   <circle cx="100" cy="210" r="34" fill="${G}" opacity="0.25"/><circle cx="100" cy="206" r="18" fill="${G2}"/>`,
  // 13 변화와 새 출발: 두 탑 사이로 떠오르는 해, 나비, 흰 꽃
  `<rect x="22" y="160" width="30" height="128" fill="${P2}"/><rect x="148" y="160" width="30" height="128" fill="${P2}"/>
   <path d="M22 160 L37 140 L52 160Z" fill="${L}"/><path d="M148 160 L163 140 L178 160Z" fill="${L}"/>
   <path d="M60 228 A40 40 0 0 1 140 228Z" fill="${G}"/>${rays(100, 228, 48, 62, 14)}
   <rect x="14" y="228" width="172" height="60" fill="${N}" opacity="0.6"/>
   <ellipse cx="86" cy="96" rx="16" ry="22" fill="${L}" transform="rotate(-25 86 96)"/><ellipse cx="114" cy="96" rx="16" ry="22" fill="${L}" transform="rotate(25 114 96)"/>
   <ellipse cx="88" cy="124" rx="10" ry="13" fill="${PINK}" transform="rotate(20 88 124)"/><ellipse cx="112" cy="124" rx="10" ry="13" fill="${PINK}" transform="rotate(-20 112 124)"/>
   <rect x="97" y="90" width="6" height="42" rx="3" fill="${C}"/>
   ${flower(100, 258, 8, C, G)}`,
  // 14 절제: 위아래 두 잔 사이로 흐르는 물, 삼각형, 물결
  `<polygon points="100,46 116,74 84,74" fill="none" stroke="${G}" stroke-width="4"/>
   <path d="M40 108 H82 L76 140 H46Z" fill="${G}"/><rect x="57" y="140" width="8" height="14" fill="${G}"/>
   <path d="M118 182 H160 L154 214 H124Z" fill="${S}"/><rect x="135" y="214" width="8" height="14" fill="${S}"/>
   <path d="M78 112 Q120 110 132 180" stroke="${SKY}" stroke-width="6" fill="none" stroke-linecap="round"/>
   <path d="M84 120 Q114 122 124 178" stroke="${C}" stroke-width="2" fill="none" opacity="0.7"/>
   <path d="M20 262 Q40 250 60 262 T100 262 T140 262 T180 262" stroke="${SKY}" stroke-width="4" fill="none"/><path d="M20 278 Q40 266 60 278 T100 278 T140 278 T180 278" stroke="${L}" stroke-width="3" fill="none"/>`,
  // 15 유혹: 촛불, 끊어진 사슬
  `<circle cx="100" cy="98" r="44" fill="${G}" opacity="0.14"/>
   <path d="M100 58 Q120 90 106 110 Q100 116 94 110 Q80 90 100 58Z" fill="${G}"/><path d="M100 78 Q108 96 102 106 Q98 108 96 104 Q92 94 100 78Z" fill="${C}"/>
   <rect x="86" y="114" width="28" height="64" rx="4" fill="${L}"/><path d="M82 178 H118 L122 188 H78Z" fill="${G}"/>
   <ellipse cx="46" cy="232" rx="24" ry="14" fill="none" stroke="${S}" stroke-width="6"/>
   <path d="M76 222 A24 14 0 0 1 96 228" fill="none" stroke="${S}" stroke-width="6" stroke-linecap="round"/><path d="M104 236 A24 14 0 0 1 124 242" fill="none" stroke="${S}" stroke-width="6" stroke-linecap="round" transform="rotate(180 114 239)"/>
   <ellipse cx="154" cy="232" rx="24" ry="14" fill="none" stroke="${S}" stroke-width="6"/>
   ${starEl(98, 214, 6, G2, 4, 0.35)}${starEl(108, 252, 5, G2, 4, 0.35)}`,
  // 16 탑: 탑, 창문, 번개, 기울어진 왕관, 불꽃 점
  `<rect x="72" y="104" width="56" height="172" fill="${P2}" stroke="${L}" stroke-width="3"/>
   <rect x="66" y="96" width="68" height="12" fill="${L}"/>
   <rect x="92" y="136" width="16" height="24" rx="8" fill="${G}"/><rect x="92" y="190" width="16" height="24" rx="8" fill="${G}"/><rect x="92" y="236" width="16" height="40" rx="8" fill="${N}"/>
   <polygon points="38,34 72,34 58,62 82,62 44,108 54,72 32,72" fill="${G2}"/>
   <g transform="rotate(28 146 78)"><path d="M126 86 L130 64 L140 76 L146 60 L152 76 L162 64 L166 86Z" fill="${G}"/></g>
   ${[
     [40, 150],
     [160, 140],
     [48, 200],
     [156, 214],
     [36, 248],
   ]
     .map(([x, y]) => starEl(x, y, 6, G, 4, 0.4))
     .join('')}`,
  // 17 별: 큰 팔각별, 작은 별 일곱, 물 붓는 항아리, 물결
  `${starEl(100, 104, 44, G2, 8, 0.36)}${starEl(100, 104, 20, C, 8, 0.4)}
   ${[
     [40, 52],
     [160, 54],
     [30, 120],
     [170, 124],
     [54, 176],
     [146, 178],
     [100, 42],
   ]
     .map(([x, y]) => starEl(x, y, 8, C, 8, 0.4))
     .join('')}
   <path d="M64 196 Q60 216 76 222 H96 Q110 216 104 196Z" fill="${L}"/><path d="M102 202 Q122 206 120 236" stroke="${SKY}" stroke-width="4" fill="none" stroke-linecap="round"/>
   <path d="M20 248 Q45 236 70 248 T120 248 T180 248 V288 H20Z" fill="${SKY}" opacity="0.55"/><path d="M20 262 Q45 250 70 262 T120 262 T180 262" stroke="${C}" stroke-width="2" fill="none" opacity="0.7"/>`,
  // 18 달: 보름달과 그림자, 떨어지는 물방울, 두 탑, 굽은 길, 물
  `<circle cx="100" cy="96" r="42" fill="${S}"/>${crescent(112, 96, 36, P, true)}<circle cx="100" cy="96" r="42" fill="none" stroke="${C}" stroke-width="2"/>
   ${[
     [70, 156],
     [96, 166],
     [124, 154],
   ]
     .map(([x, y]) => `<path d="M${x} ${y - 9} Q${x + 6} ${y} ${x} ${y + 4} Q${x - 6} ${y} ${x} ${y - 9}Z" fill="${G}"/>`)
     .join('')}
   <rect x="20" y="178" width="22" height="80" fill="${P2}"/><path d="M20 178 L31 164 L42 178Z" fill="${L}"/><rect x="158" y="178" width="22" height="80" fill="${P2}"/><path d="M158 178 L169 164 L180 178Z" fill="${L}"/>
   <path d="M100 196 Q80 216 104 232 Q124 248 96 270" stroke="${G}" stroke-width="5" fill="none" stroke-dasharray="1 8" stroke-linecap="round"/>
   <path d="M14 258 Q50 248 86 262 T186 258 V288 H14Z" fill="${P}" opacity="0.7"/>`,
  // 19 태양: 큰 해와 햇살, 해바라기 셋
  `<polygon points="${star(100, 118, 72, 46, 16)}" fill="${G}" opacity="0.85"/><circle cx="100" cy="118" r="40" fill="${G2}"/><circle cx="100" cy="118" r="40" fill="none" stroke="${C}" stroke-width="3"/>
   <rect x="14" y="236" width="172" height="52" fill="${P2}"/>
   ${[52, 100, 148]
     .map((x, i) => `<line x1="${x}" y1="${i === 1 ? 214 : 224}" x2="${x}" y2="266" stroke="${LEAF}" stroke-width="4"/>${flower(x, i === 1 ? 206 : 218, 9, G, '#8a5a2b')}`)
     .join('')}`,
  // 20 심판: 구름, 깃발 달린 나팔, 빛줄기, 위로 올라가는 세 개의 원
  `${[
     [60, 58],
     [140, 52],
   ]
     .map(([x, y]) => `<circle cx="${x - 14}" cy="${y}" r="13" fill="${S}"/><circle cx="${x + 4}" cy="${y - 8}" r="17" fill="${S}"/><circle cx="${x + 22}" cy="${y + 2}" r="12" fill="${S}"/>`)
     .join('')}
   <path d="M52 88 L132 132 L142 112 L150 150 L114 144 L128 136Z" fill="${G}"/>
   <rect x="78" y="114" width="28" height="22" fill="${C}" transform="rotate(29 92 125)"/><line x1="86" y1="118" x2="96" y2="134" stroke="${PINK}" stroke-width="3" transform="rotate(29 92 125)"/><line x1="82" y1="128" x2="102" y2="124" stroke="${PINK}" stroke-width="3" transform="rotate(29 92 125)"/>
   ${rays(150, 150, 14, 26, 7, G2, 2)}
   ${[56, 100, 144].map((x) => `<circle cx="${x}" cy="206" r="10" fill="${L}"/><path d="M${x - 16} 252 Q${x} 214 ${x + 16} 252" stroke="${L}" stroke-width="6" fill="none" stroke-linecap="round"/><line x1="${x}" y1="190" x2="${x}" y2="176" stroke="${G}" stroke-width="2" stroke-dasharray="2 3"/>`).join('')}
   <rect x="14" y="258" width="172" height="30" fill="${P2}"/>`,
  // 21 세계: 월계관 타원, 리본, 가운데 별, 네 귀퉁이의 색 다른 원
  `<ellipse cx="100" cy="154" rx="54" ry="84" fill="none" stroke="${LEAF}" stroke-width="7"/>
   ${Array.from({ length: 16 }, (_, i) => {
     const a = (i / 16) * Math.PI * 2;
     const x = 100 + 54 * Math.cos(a);
     const y = 154 + 84 * Math.sin(a);
     return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5" ry="10" fill="${LEAF}" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
   }).join('')}
   <path d="M88 64 L112 76 M112 64 L88 76" stroke="${PINK}" stroke-width="5" stroke-linecap="round"/><path d="M88 232 L112 244 M112 232 L88 244" stroke="${PINK}" stroke-width="5" stroke-linecap="round"/>
   ${starEl(100, 154, 30, G2, 5, 0.42)}
   <circle cx="34" cy="44" r="12" fill="${SKY}"/><circle cx="166" cy="44" r="12" fill="${G}"/><circle cx="34" cy="264" r="12" fill="${PINK}"/><circle cx="166" cy="264" r="12" fill="${L}"/>`,
];

function frame(id: string, inner: string, seed: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2170"/><stop offset="1" stop-color="${N}"/></linearGradient></defs><rect x="2" y="2" width="196" height="296" rx="16" fill="url(#${id})" stroke="${G}" stroke-width="4"/><rect x="11" y="11" width="178" height="278" rx="10" fill="none" stroke="${G}" stroke-opacity="0.45" stroke-width="1.5"/>${dust(seed)}${inner}</svg>`;
}

/** 앞면 그림 */
export function cardSvg(id: number): string {
  return frame(`tc${id}`, ART[id] ?? '', id + 1);
}

/** 뒷면 무늬 (모든 카드 공통) */
export function backSvg(): string {
  let lattice = '';
  for (let i = -300; i <= 300; i += 24) {
    lattice += `<line x1="${i}" y1="0" x2="${i + 300}" y2="300" /><line x1="${i + 300}" y1="0" x2="${i}" y2="300" />`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><defs><linearGradient id="tb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${P2}"/><stop offset="1" stop-color="${N}"/></linearGradient><clipPath id="tbc"><rect x="14" y="14" width="172" height="272" rx="10"/></clipPath></defs>
<rect x="2" y="2" width="196" height="296" rx="16" fill="url(#tb)" stroke="${G}" stroke-width="4"/>
<g clip-path="url(#tbc)" stroke="${G}" stroke-opacity="0.22" stroke-width="1.5">${lattice}</g>
<rect x="14" y="14" width="172" height="272" rx="10" fill="none" stroke="${G}" stroke-opacity="0.6" stroke-width="2"/>
<circle cx="100" cy="150" r="46" fill="${N}" stroke="${G}" stroke-width="3"/>
<polygon points="${star(100, 150, 34, 12, 8)}" fill="${G}"/>
${crescent(100, 64, 16, G2)}${crescent(100, 236, 16, G2, true)}
<circle cx="100" cy="150" r="6" fill="${C}"/></svg>`;
}

export const svgUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
