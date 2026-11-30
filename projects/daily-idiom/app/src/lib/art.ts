// 코드로 직접 그린 그림(SVG). 글자는 넣지 않는다: 한지·먹·붓·낙관(무늬만) 느낌.
const INK = '#1f1d1a';
const PAPER = '#f6efe1';
const PAPER2 = '#efe4cf';
const SEAL = '#c23b2e';
const WOOD = '#b98a4e';

const uri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** 같은 그림이 늘 같게 나오도록 고정된 난수 */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 한지 결(짧은 섬유 무늬) */
function fibers(w: number, h: number, n: number, seed: number, color = '#c9b48d'): string {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * w;
    const y = r() * h;
    const len = 8 + r() * 26;
    const a = r() * Math.PI;
    out += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q${((Math.cos(a) * len) / 2).toFixed(1)} ${(r() * 6 - 3).toFixed(1)} ${(Math.cos(a) * len).toFixed(1)} ${(Math.sin(a) * len).toFixed(1)}" stroke="${color}" stroke-width="${(0.6 + r()).toFixed(2)}" fill="none" opacity="${(0.25 + r() * 0.3).toFixed(2)}"/>`;
  }
  return out;
}

/** 먹물 방울 */
function splatter(cx: number, cy: number, n: number, spread: number, seed: number, color = INK): string {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = r() * spread;
    out += `<circle cx="${(cx + Math.cos(a) * d).toFixed(1)}" cy="${(cy + Math.sin(a) * d).toFixed(1)}" r="${(1 + r() * 5).toFixed(1)}" fill="${color}" opacity="${(0.25 + r() * 0.5).toFixed(2)}"/>`;
  }
  return out;
}

/** 붓으로 한 번에 그린 원(원상). 굵기가 변하는 붓 자국을 여러 겹으로 흉내 낸다 */
function enso(cx: number, cy: number, rad: number, width: number, opacity: number): string {
  let out = '';
  const layers: [number, number, number][] = [
    [0, 1, 1],
    [0.03, 0.75, 0.7],
    [-0.025, 0.55, 0.6],
  ];
  for (const [dr, wk, op] of layers) {
    const R = rad * (1 + dr);
    const start = -100;
    const end = 235;
    const p = (deg: number) => {
      const t = (deg * Math.PI) / 180;
      return `${(cx + Math.cos(t) * R).toFixed(1)} ${(cy + Math.sin(t) * R).toFixed(1)}`;
    };
    out += `<path d="M${p(start)} A${R} ${R} 0 1 1 ${p(end)}" fill="none" stroke="${INK}" stroke-width="${(width * wk).toFixed(1)}" stroke-linecap="round" opacity="${(opacity * op).toFixed(2)}"/>`;
  }
  // 붓을 뗀 자리의 갈라진 끝
  const t = (235 * Math.PI) / 180;
  out += `<path d="M${(cx + Math.cos(t) * rad).toFixed(1)} ${(cy + Math.sin(t) * rad).toFixed(1)} l${-width * 0.9} ${width * 0.5}" stroke="${INK}" stroke-width="${(width * 0.25).toFixed(1)}" stroke-linecap="round" opacity="${(opacity * 0.6).toFixed(2)}"/>`;
  return out;
}

/** 먹 번진 산 */
function mountains(w: number, base: number, opacity: number): string {
  return `<path d="M0 ${base} C ${w * 0.12} ${base - 120}, ${w * 0.2} ${base - 160}, ${w * 0.3} ${base - 70} C ${w * 0.38} ${base - 10}, ${w * 0.46} ${base - 190}, ${w * 0.6} ${base - 90} C ${w * 0.7} ${base - 30}, ${w * 0.82} ${base - 150}, ${w} ${base - 60} V ${base + 400} H 0 Z" fill="${INK}" opacity="${opacity}"/>
<path d="M0 ${base + 60} C ${w * 0.18} ${base - 20}, ${w * 0.3} ${base + 10}, ${w * 0.42} ${base + 40} C ${w * 0.55} ${base - 40}, ${w * 0.7} ${base + 30}, ${w} ${base} V ${base + 400} H 0 Z" fill="${INK}" opacity="${(opacity * 1.6).toFixed(3)}"/>`;
}

/** 낙관(빨간 도장) — 글자 대신 매화 무늬 */
function seal(x: number, y: number, s: number): string {
  const c = s / 2;
  let petals = '';
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * (Math.PI / 180);
    petals += `<circle cx="${(x + c + Math.cos(a) * s * 0.17).toFixed(1)}" cy="${(y + c + Math.sin(a) * s * 0.17).toFixed(1)}" r="${(s * 0.13).toFixed(1)}" fill="${PAPER}"/>`;
  }
  return `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.12}" fill="${SEAL}"/><rect x="${x + s * 0.08}" y="${y + s * 0.08}" width="${s * 0.84}" height="${s * 0.84}" rx="${s * 0.08}" fill="none" stroke="${PAPER}" stroke-width="${s * 0.04}"/>${petals}<circle cx="${x + c}" cy="${y + c}" r="${s * 0.07}" fill="${SEAL}"/>`;
}

/** 매화 가지 */
function plum(x: number, y: number, k: number): string {
  const blossom = (bx: number, by: number, r: number) => {
    let p = '';
    for (let i = 0; i < 5; i++) {
      const a = (i * 72 - 90) * (Math.PI / 180);
      p += `<circle cx="${(bx + Math.cos(a) * r * 0.8).toFixed(1)}" cy="${(by + Math.sin(a) * r * 0.8).toFixed(1)}" r="${(r * 0.62).toFixed(1)}" fill="#e98a8a" opacity=".9"/>`;
    }
    return p + `<circle cx="${bx}" cy="${by}" r="${(r * 0.35).toFixed(1)}" fill="#f6d36b"/>`;
  };
  return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0 C 60 20, 110 60, 150 130 M70 30 C 90 10, 120 0, 150 -5 M120 85 C 150 80, 180 90, 200 110" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/>${blossom(150, -5, 16)}${blossom(200, 110, 14)}${blossom(105, 62, 12)}${blossom(150, 130, 11)}</g>`;
}

/** 공유 카드 바탕(1080x1350): 한지 + 원상 + 먹 산 + 매화 + 낙관 */
export function cardBg(): string {
  const w = 1080;
  const h = 1350;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs><radialGradient id="p" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="${PAPER}"/><stop offset="1" stop-color="${PAPER2}"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="url(#p)"/>
${fibers(w, h, 260, 7)}
${mountains(w, 1170, 0.06)}
${enso(540, 480, 238, 40, 0.14)}
${splatter(860, 220, 14, 60, 3)}
${splatter(170, 1080, 8, 40, 11)}
${plum(36, 120, 1.05)}
<rect x="36" y="36" width="${w - 72}" height="${h - 72}" fill="none" stroke="${INK}" stroke-width="3" opacity=".55"/>
<rect x="50" y="50" width="${w - 100}" height="${h - 100}" fill="none" stroke="${INK}" stroke-width="1.2" opacity=".35"/>
${seal(w - 170, h - 230, 84)}
</svg>`;
}
export const cardBgUri = () => uri(cardBg());

/** 로고(글자 없음): 한지 바탕 + 벼루 + 먹 묻은 붓 + 먹 방울 + 낙관 */
export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf5e8"/><stop offset="1" stop-color="#eadcc0"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3733"/><stop offset="1" stop-color="#1b1a18"/></linearGradient>
<linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d2a466"/><stop offset=".5" stop-color="${WOOD}"/><stop offset="1" stop-color="#8f6532"/></linearGradient>
</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
${fibers(1024, 1024, 120, 21)}
${enso(512, 470, 290, 58, 0.18)}
<ellipse cx="512" cy="780" rx="300" ry="70" fill="#000" opacity=".12"/>
<rect x="232" y="640" width="560" height="150" rx="60" fill="url(#stone)"/>
<ellipse cx="512" cy="680" rx="230" ry="38" fill="#0e0d0c"/>
<ellipse cx="460" cy="672" rx="90" ry="14" fill="#5d5853" opacity=".45"/>
<g transform="rotate(38 520 420)">
<rect x="492" y="120" width="56" height="420" rx="26" fill="url(#wood)"/>
<rect x="492" y="190" width="56" height="14" fill="#7a5426" opacity=".6"/>
<rect x="492" y="470" width="56" height="30" fill="#6f4c22"/>
<path d="M486 500 C 470 560, 488 640, 520 700 C 552 640, 570 560, 554 500 Z" fill="${INK}"/>
<path d="M500 520 C 494 570, 504 620, 520 660" stroke="#4a4641" stroke-width="6" fill="none" stroke-linecap="round"/>
</g>
<path d="M300 520 c -10 22, -10 40, 6 46 c 16 -6, 16 -24, -6 -46 z" fill="${INK}"/>
${splatter(330, 600, 9, 34, 5)}
${seal(730, 200, 96)}
</svg>`;
}
export const logoUri = () => uri(logoSvg());

/** 안내 2: 펼친 두루마리(먹 선만, 글자 없음) */
export function scrollSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<rect width="400" height="400" rx="90" fill="#f3ead8"/>
${fibers(400, 400, 50, 9)}
<rect x="70" y="80" width="260" height="240" fill="${PAPER}" stroke="${INK}" stroke-width="4"/>
<rect x="52" y="66" width="20" height="268" rx="10" fill="${WOOD}" stroke="${INK}" stroke-width="4"/>
<rect x="328" y="66" width="20" height="268" rx="10" fill="${WOOD}" stroke="${INK}" stroke-width="4"/>
<path d="M120 130 q30 -10 60 0 M120 175 q40 8 70 -4 M220 125 q10 40 0 80 M260 130 q14 30 -6 70 M118 230 q60 -14 120 6" stroke="${INK}" stroke-width="12" stroke-linecap="round" fill="none"/>
${seal(266, 250, 46)}
</svg>`;
}
/** 안내 3: 주간 도장(빨간 동그라미) */
export function stampSvg(): string {
  let dots = '';
  for (let i = 0; i < 7; i++) {
    const x = 70 + (i % 4) * 85;
    const y = 150 + Math.floor(i / 4) * 100;
    dots += i < 5 ? `<circle cx="${x}" cy="${y}" r="32" fill="${SEAL}" opacity=".9"/><circle cx="${x}" cy="${y}" r="22" fill="none" stroke="${PAPER}" stroke-width="4"/>` : `<circle cx="${x}" cy="${y}" r="30" fill="none" stroke="${INK}" stroke-width="4" stroke-dasharray="8 8" opacity=".5"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" rx="90" fill="#f3ead8"/>${fibers(400, 400, 50, 13)}${dots}${enso(320, 90, 36, 10, 0.5)}</svg>`;
}
export const artUri = (name: 'logo' | 'scroll' | 'stamp') => uri(name === 'logo' ? logoSvg() : name === 'scroll' ? scrollSvg() : stampSvg());
