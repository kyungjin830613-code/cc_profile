// 키워드 16종 대표 그림. 이미지 파일 없이 코드로 직접 그린 SVG(글자 없음).
// 화면(<img src=data URI>)과 공유 이미지(canvas)에서 같은 문자열을 쓴다.

const INK = '#2a2440';
const W = '#ffffff';
const CREAM = '#fff6e0';

type Bg = [string, string];
const BG: Bg[] = [
  ['#dff3e4', '#a8dcb9'], // 단단함
  ['#e0f6f1', '#a6e3d4'], // 쉼표
  ['#fff6cc', '#ffe07a'], // 발견
  ['#ffe3ec', '#ffb5ca'], // 설렘
  ['#2c3e74', '#16224a'], // 든든함(밤)
  ['#ffe9d2', '#ffc58f'], // 온기
  ['#dcebff', '#a9cdfa'], // 연결
  ['#fff3c4', '#ffd76a'], // 웃음
  ['#ecf8dc', '#c3e89c'], // 성장
  ['#ebe4ff', '#c6b6f5'], // 몰입
  ['#ffe0dc', '#ffa79c'], // 도전
  ['#d8f5f6', '#94dfe5'], // 반전
  ['#fff0cf', '#f6cf7a'], // 수확
  ['#ffe4de', '#ffb3a6'], // 응원
  ['#e2f0ff', '#9fcbff'], // 확장
  ['#ffe6d1', '#ffb37a'], // 모험
];

const f1 = (n: number) => n.toFixed(1);

function star(cx: number, cy: number, R: number, fill: string, n = 5, ratio = 0.45): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((-90 + (i * 180) / n) * Math.PI) / 180;
    const len = i % 2 ? R * ratio : R;
    pts.push(`${f1(cx + len * Math.cos(a))},${f1(cy + len * Math.sin(a))}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
}
function heart(cx: number, cy: number, s: number, fill: string, extra = ''): string {
  return `<path d="M${cx} ${cy + s * 0.9} C${cx - s * 1.4} ${cy} ${cx - s * 0.9} ${cy - s * 1.1} ${cx} ${cy - s * 0.4} C${cx + s * 0.9} ${cy - s * 1.1} ${cx + s * 1.4} ${cy} ${cx} ${cy + s * 0.9}Z" fill="${fill}" ${extra}/>`;
}
function rays(cx: number, cy: number, r1: number, r2: number, n: number, stroke: string, w = 6): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out += `<line x1="${f1(cx + r1 * Math.cos(a))}" y1="${f1(cy + r1 * Math.sin(a))}" x2="${f1(cx + r2 * Math.cos(a))}" y2="${f1(cy + r2 * Math.sin(a))}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round"/>`;
  }
  return out;
}
/** 반짝이(네 꼭지 별) */
const twinkle = (x: number, y: number, s: number, fill = W) => `<path d="M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const sw = (w: number) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const S = sw(5);

const SCENES: (() => string)[] = [
  // 0 단단함: 산과 깃발
  () => `
    ${twinkle(52, 58, 10)}${twinkle(196, 46, 8)}
    <path d="M18 196 L92 84 L128 136 L156 104 L222 196Z" fill="#3f9a64" ${S}/>
    <path d="M92 84 L110 111 L98 106 L86 116 L78 105Z" fill="${W}"/>
    <path d="M156 104 L170 124 L160 120 L150 126 L144 120Z" fill="${W}"/>
    <line x1="92" y1="84" x2="92" y2="40" ${S}/>
    <path d="M92 42 L126 52 L92 62Z" fill="#ff6a4d" ${S}/>
    <rect x="10" y="194" width="220" height="30" rx="8" fill="#2f7a4f"/>`,
  // 1 쉼표: 김 나는 찻잔과 초승달
  () => `
    <path d="M182 44 a30 30 0 1 0 22 50 a24 24 0 1 1 -22 -50Z" fill="#fff4c2" ${S}/>
    ${twinkle(60, 50, 9)}${twinkle(150, 34, 6)}
    <path d="M96 78 q-10 -14 0 -28 q10 -14 0 -28" fill="none" stroke="${W}" stroke-width="7" stroke-linecap="round"/>
    <path d="M124 82 q-10 -14 0 -28" fill="none" stroke="${W}" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="114" cy="196" rx="84" ry="14" fill="#7fcdb8" ${S}/>
    <path d="M56 104 h116 v40 a58 50 0 0 1 -116 0Z" fill="${W}" ${S}/>
    <path d="M172 116 a22 22 0 0 1 0 44" fill="none" ${sw(9)}/>
    <path d="M70 116 h88" stroke="#4fbfa5" stroke-width="8" stroke-linecap="round"/>`,
  // 2 발견: 돋보기와 반짝이는 별
  () => `
    ${star(104, 108, 38, '#ffffff')}${twinkle(46, 60, 9, W)}${twinkle(196, 186, 10, W)}
    <circle cx="104" cy="104" r="58" fill="#ffffff55" ${sw(9)}/>
    ${star(104, 106, 30, '#ffb800')}
    <line x1="146" y1="146" x2="198" y2="198" stroke="${INK}" stroke-width="20" stroke-linecap="round"/>
    <line x1="150" y1="150" x2="196" y2="196" stroke="#ff8a3d" stroke-width="10" stroke-linecap="round"/>
    <path d="M40 186 q22 -34 52 -20 q-22 34 -52 20Z" fill="#7cc84a" ${sw(4)}/>`,
  // 3 설렘: 하트 풍선 셋
  () => `
    <path d="M78 150 q10 30 -4 70 M124 128 q-8 40 4 92 M170 146 q-12 34 2 74" fill="none" stroke="${INK}" stroke-width="3"/>
    ${heart(78, 112, 34, '#ff5f8f', S)}
    ${heart(124, 86, 40, '#ff8fb0', S)}
    ${heart(170, 110, 32, '#ffc2d4', S)}
    <ellipse cx="112" cy="70" rx="7" ry="11" fill="${W}" opacity="0.8" transform="rotate(-25 112 70)"/>
    ${twinkle(40, 46, 9)}${twinkle(206, 52, 8)}${twinkle(206, 196, 7)}`,
  // 4 든든함: 불 켜진 집과 밤하늘
  () => `
    ${star(46, 50, 9, '#ffe27a')}${star(190, 40, 7, '#ffe27a')}${twinkle(150, 64, 6, '#ffe27a')}${twinkle(70, 92, 5, W)}
    <path d="M180 60 a22 22 0 1 0 16 36 a17 17 0 1 1 -16 -36Z" fill="#ffe27a"/>
    <rect x="148" y="92" width="18" height="40" fill="#c75a3a" stroke="#0f1733" stroke-width="5"/>
    <path d="M40 130 L120 70 L200 130Z" fill="#e2704b" stroke="#0f1733" stroke-width="5" stroke-linejoin="round"/>
    <rect x="56" y="128" width="128" height="80" fill="#fff1d6" stroke="#0f1733" stroke-width="5"/>
    <rect x="72" y="144" width="30" height="28" rx="4" fill="#ffc94a" stroke="#0f1733" stroke-width="4"/>
    <rect x="138" y="144" width="30" height="28" rx="4" fill="#ffc94a" stroke="#0f1733" stroke-width="4"/>
    <rect x="106" y="160" width="28" height="48" rx="4" fill="#8a5a3c" stroke="#0f1733" stroke-width="4"/>
    <rect x="20" y="206" width="200" height="18" rx="8" fill="#3d5a3a"/>`,
  // 5 온기: 따뜻한 빛의 등불
  () => `
    <circle cx="120" cy="132" r="86" fill="#ffffff66"/>
    <circle cx="120" cy="132" r="62" fill="#fff2c4aa"/>
    <line x1="120" y1="16" x2="120" y2="54" ${S}/>
    <rect x="96" y="52" width="48" height="16" rx="6" fill="#8a5a3c" ${S}/>
    <path d="M84 68 h72 l10 100 h-92Z" fill="#ffb347" ${S}/>
    <path d="M96 80 h48 l6 76 h-60Z" fill="#fff2b0"/>
    ${heart(120, 118, 16, '#ff6a4d')}
    <rect x="70" y="166" width="100" height="16" rx="6" fill="#8a5a3c" ${S}/>
    ${twinkle(44, 70, 8)}${twinkle(200, 92, 9)}${twinkle(194, 196, 7)}${twinkle(44, 186, 6)}`,
  // 6 연결: 종이컵 전화
  () => `
    <path d="M76 132 q44 -50 88 0" fill="none" stroke="${INK}" stroke-width="4"/>
    ${heart(120, 84, 14, '#ff6a8a')}${heart(96, 66, 7, '#ffffff')}${heart(146, 64, 8, '#ffffff')}
    <path d="M22 116 L74 96 L74 168 L22 148Z" fill="${W}" ${S}/>
    <path d="M22 116 L22 148" stroke="#3a8dde" stroke-width="10" stroke-linecap="round"/>
    <ellipse cx="74" cy="132" rx="10" ry="36" fill="#3a8dde" ${sw(4)}/>
    <path d="M218 116 L166 96 L166 168 L218 148Z" fill="${W}" ${S}/>
    <path d="M218 116 L218 148" stroke="#ff9a3c" stroke-width="10" stroke-linecap="round"/>
    <ellipse cx="166" cy="132" rx="10" ry="36" fill="#ff9a3c" ${sw(4)}/>
    <path d="M40 200 q20 -10 40 0 M160 200 q20 -10 40 0" fill="none" stroke="${W}" stroke-width="6" stroke-linecap="round"/>
    ${twinkle(120, 34, 9)}${twinkle(40, 52, 6)}${twinkle(200, 52, 6)}${twinkle(120, 190, 8)}`,
  // 7 웃음: 웃는 해와 꽃가루
  () => `
    ${rays(120, 116, 68, 92, 12, '#ff9f1c', 9)}
    <circle cx="120" cy="116" r="58" fill="#ffd23f" ${S}/>
    <path d="M94 104 q8 -10 16 0 M130 104 q8 -10 16 0" fill="none" ${S}/>
    <path d="M92 126 q28 34 56 0Z" fill="#ff6a4d" ${S}/>
    ${dot(88, 128, 7, '#ff9fb2')}${dot(152, 128, 7, '#ff9fb2')}
    <rect x="30" y="196" width="12" height="7" rx="2" fill="#ff5f8f" transform="rotate(30 36 199)"/>
    <rect x="200" y="200" width="12" height="7" rx="2" fill="#3a8dde" transform="rotate(-20 206 203)"/>
    <rect x="34" y="34" width="12" height="7" rx="2" fill="#7cc84a" transform="rotate(-30 40 37)"/>
    <rect x="196" y="30" width="12" height="7" rx="2" fill="#7b5cd6" transform="rotate(40 202 33)"/>
    ${dot(70, 214, 5, '#7b5cd6')}${dot(176, 222, 5, '#ff5f8f')}`,
  // 8 성장: 화분 새싹과 계단
  () => `
    <rect x="150" y="150" width="70" height="58" fill="#9ed36a" ${sw(4)}/>
    <rect x="172" y="110" width="48" height="40" fill="#b9e38c" ${sw(4)}/>
    <rect x="194" y="70" width="26" height="40" fill="#d3efb3" ${sw(4)}/>
    ${star(207, 50, 12, '#ffb800')}
    <path d="M90 136 C90 110 92 86 92 62" fill="none" stroke="#3f8f2f" stroke-width="7" stroke-linecap="round"/>
    <path d="M92 64 C70 40 44 50 46 70 C66 78 84 74 92 64Z" fill="#7cc84a" ${sw(4)}/>
    <path d="M92 84 C112 60 140 66 138 86 C120 96 102 94 92 84Z" fill="#7cc84a" ${sw(4)}/>
    <path d="M90 110 C72 96 54 104 56 118 C70 124 84 120 90 110Z" fill="#9ed36a" ${sw(4)}/>
    <path d="M52 136 h76 l-10 72 h-56Z" fill="#e2704b" ${S}/>
    <rect x="46" y="128" width="88" height="16" rx="5" fill="#c75a3a" ${S}/>
    ${twinkle(130, 40, 8)}`,
  // 9 몰입: 펼친 책과 떠오르는 별
  () => `
    <path d="M120 104 L60 40 L180 40Z" fill="#ffffff66"/>
    ${star(92, 70, 12, '#ffd23f')}${star(144, 56, 9, '#ffffff')}${twinkle(120, 86, 8, '#ffd23f')}${twinkle(170, 92, 6)}
    <path d="M120 128 C96 112 58 110 30 118 L30 196 C58 188 96 190 120 206Z" fill="${W}" ${S}/>
    <path d="M120 128 C144 112 182 110 210 118 L210 196 C182 188 144 190 120 206Z" fill="${CREAM}" ${S}/>
    <path d="M46 140 c20 -4 40 -2 58 6 M46 158 c20 -4 40 -2 58 6 M136 146 c18 -8 38 -10 58 -6 M136 164 c18 -8 38 -10 58 -6" fill="none" stroke="#b4a6e6" stroke-width="4" stroke-linecap="round"/>
    <path d="M120 128 V206" ${S}/>
    <rect x="16" y="200" width="208" height="16" rx="6" fill="#7b5cd6"/>`,
  // 10 도전: 로켓
  () => `
    ${twinkle(46, 56, 9)}${twinkle(196, 70, 7)}${star(56, 150, 8, W)}${star(190, 170, 6, W)}
    <path d="M104 172 q16 46 16 46 q0 0 16 -46Z" fill="#ffb800" ${sw(4)}/>
    <path d="M112 172 q8 26 8 26 q0 0 8 -26Z" fill="#fff2b0"/>
    <path d="M120 28 C150 56 156 110 148 172 H92 C84 110 90 56 120 28Z" fill="${W}" ${S}/>
    <path d="M92 132 L66 166 L92 166Z M148 132 L174 166 L148 166Z" fill="#ff5a4e" ${S}/>
    <circle cx="120" cy="96" r="18" fill="#6fc3ff" ${S}/>
    <path d="M104 50 C112 42 128 42 136 50" fill="none" stroke="#ff5a4e" stroke-width="10" stroke-linecap="round"/>`,
  // 11 반전: 고리를 그리며 나는 종이비행기
  () => `
    <path d="M30 186 C70 186 96 150 96 118 C96 84 140 84 140 112 C140 140 100 138 112 108 C124 76 166 64 190 56" fill="none" stroke="${W}" stroke-width="6" stroke-dasharray="10 10" stroke-linecap="round"/>
    <path d="M168 44 L224 34 L196 86 L186 66Z" fill="${W}" ${S}/>
    <path d="M186 66 L224 34 L176 58Z" fill="#c9eef0" ${sw(4)}/>
    ${twinkle(52, 60, 10)}${twinkle(200, 172, 9, '#ffd23f')}${twinkle(156, 196, 6)}
    <circle cx="44" cy="186" r="10" fill="#ffd23f" ${sw(4)}/>`,
  // 12 수확: 과일 바구니와 이삭
  () => `
    <path d="M56 120 C62 76 80 48 80 48 M76 64 l-12 -6 M78 78 l-14 -4 M78 92 l-14 -2 M80 64 l12 -8 M80 78 l12 -6 M80 92 l12 -4" fill="none" stroke="#c9902a" stroke-width="5" stroke-linecap="round"/>
    <path d="M184 120 C178 76 160 52 160 52 M162 66 l12 -6 M162 80 l14 -4 M162 94 l14 -2 M160 66 l-12 -8 M160 80 l-12 -6" fill="none" stroke="#c9902a" stroke-width="5" stroke-linecap="round"/>
    <circle cx="94" cy="116" r="24" fill="#ff5a4e" ${S}/>
    <circle cx="140" cy="112" r="24" fill="#ffb800" ${S}/>
    <circle cx="118" cy="96" r="22" fill="#7cc84a" ${S}/>
    <path d="M118 76 q4 -10 12 -12" fill="none" ${sw(4)}/>
    <path d="M44 128 h152 l-18 76 h-116Z" fill="#c98a4a" ${S}/>
    <path d="M56 152 h128 M62 178 h116" stroke="#a96c34" stroke-width="5"/>
    <path d="M60 128 c0 -30 120 -30 120 0" fill="none" stroke="#a96c34" stroke-width="5"/>
    ${twinkle(206, 40, 8)}${twinkle(34, 50, 7)}`,
  // 13 응원: 깃발 장식과 꽃가루
  () => `
    <path d="M10 54 Q120 110 230 54" fill="none" stroke="${INK}" stroke-width="4"/>
    <path d="M30 64 l20 8 l-14 30Z" fill="#ff5a4e" ${sw(3)}/>
    <path d="M66 78 l22 6 l-16 30Z" fill="#ffd23f" ${sw(3)}/>
    <path d="M106 86 l24 0 l-12 32Z" fill="#3a8dde" ${sw(3)}/>
    <path d="M150 84 l22 -6 l-6 32Z" fill="#7cc84a" ${sw(3)}/>
    <path d="M188 72 l20 -8 l-4 32Z" fill="#ff8fb0" ${sw(3)}/>
    ${star(120, 168, 34, '#ffd23f')}
    <polygon points="120,134 128,158 154,160 133,175 141,200 120,186 99,200 107,175 86,160 112,158" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    ${rays(120, 168, 48, 60, 8, W, 6)}
    ${dot(40, 190, 6, '#7b5cd6')}${dot(204, 196, 6, '#ff5a4e')}${dot(56, 140, 5, '#3a8dde')}${dot(190, 136, 5, '#ffb800')}`,
  // 14 확장: 접힌 지도와 점선 길, 핀
  () => `
    <path d="M24 64 L84 44 L156 64 L216 44 V180 L156 200 L84 180 L24 200Z" fill="${W}" ${S}/>
    <path d="M84 44 V180 M156 64 V200" stroke="${INK}" stroke-width="4"/>
    <path d="M84 44 L156 64 V200 L84 180Z" fill="#e8f3ff"/>
    <path d="M84 44 V180 M156 64 V200" stroke="${INK}" stroke-width="4"/>
    <path d="M44 172 C70 150 70 120 104 120 S140 160 172 132 S188 92 196 80" fill="none" stroke="#4aa3ff" stroke-width="6" stroke-dasharray="4 10" stroke-linecap="round"/>
    <path d="M196 84 c-14 -18 -14 -40 0 -40 c14 0 14 22 0 40Z" fill="#ff5a4e" ${sw(4)}/>
    ${dot(196, 58, 5, W)}
    <circle cx="44" cy="172" r="9" fill="#7cc84a" ${sw(4)}/>
    ${twinkle(120, 26, 8)}${twinkle(30, 34, 6)}`,
  // 15 모험: 돛단배와 해, 물결
  () => `
    <circle cx="182" cy="62" r="28" fill="#ffd23f" ${S}/>
    ${twinkle(40, 46, 8)}${twinkle(110, 30, 6)}
    <line x1="112" y1="40" x2="112" y2="160" ${S}/>
    <path d="M118 46 L182 148 H118Z" fill="${W}" ${S}/>
    <path d="M106 66 L56 148 H106Z" fill="#ff7b2e" ${S}/>
    <path d="M40 160 H196 L176 192 H62Z" fill="#c75a3a" ${S}/>
    <path d="M10 204 q20 -14 40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="${W}" stroke-width="7" stroke-linecap="round"/>
    <path d="M0 222 q20 -12 40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#3a8dde" stroke-width="7" stroke-linecap="round"/>`,
];

export const ART_COUNT = SCENES.length;

/** 키워드 그림 SVG(정사각형 240) */
export function artSvg(id: number): string {
  const [c1, c2] = BG[id];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><clipPath id="c"><rect width="240" height="240" rx="40"/></clipPath></defs><g clip-path="url(#c)"><rect width="240" height="240" fill="url(#g)"/>${SCENES[id]()}</g></svg>`;
}

/** 잠긴 2027 다짐 카드 그림(자물쇠 + 별) */
export function lockSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3e74"/><stop offset="1" stop-color="#16224a"/></linearGradient></defs><rect width="240" height="240" rx="40" fill="url(#g)"/>${twinkle(50, 50, 10, '#ffe27a')}${twinkle(194, 64, 8, W)}${twinkle(60, 190, 7, W)}${star(190, 184, 10, '#ffe27a')}<path d="M84 110 V84 a36 36 0 0 1 72 0 V110" fill="none" stroke="#ffe27a" stroke-width="14" stroke-linecap="round"/><rect x="64" y="106" width="112" height="86" rx="18" fill="#ffd23f" stroke="#0f1733" stroke-width="5"/>${heart(120, 146, 16, '#ff6a4d')}</svg>`;
}

export function svgUri(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
