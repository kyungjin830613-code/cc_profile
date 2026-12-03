// 로고 그림(글자 없음): 밤하늘 + 왕관 쓴 금별 요정 + 양옆 작은 별 요정 둘 + 걷히는 먹구름. 1024 기준 SVG.
function star(cx, cy, outer, inner, n = 5, rot = -90) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}
function face(cx, cy, s) {
  return `<ellipse cx="${cx - 10 * s}" cy="${cy}" rx="${4.2 * s}" ry="${5.4 * s}" fill="#2b2340"/><ellipse cx="${cx + 10 * s}" cy="${cy}" rx="${4.2 * s}" ry="${5.4 * s}" fill="#2b2340"/>
<circle cx="${cx - 8.6 * s}" cy="${cy - 2.2 * s}" r="${1.6 * s}" fill="#fff"/><circle cx="${cx + 11.4 * s}" cy="${cy - 2.2 * s}" r="${1.6 * s}" fill="#fff"/>
<ellipse cx="${cx - 17 * s}" cy="${cy + 7 * s}" rx="${4.5 * s}" ry="${2.6 * s}" fill="#ff7f9f" opacity="0.6"/><ellipse cx="${cx + 17 * s}" cy="${cy + 7 * s}" rx="${4.5 * s}" ry="${2.6 * s}" fill="#ff7f9f" opacity="0.6"/>
<path d="M${cx - 4 * s} ${cy + 6 * s} Q${cx} ${cy + 10 * s} ${cx + 4 * s} ${cy + 6 * s}" stroke="#2b2340" stroke-width="${2 * s}" fill="none" stroke-linecap="round"/>`;
}
function sprite(cx, cy, s, color, deep) {
  const p = star(cx, cy, 40 * s, 24 * s);
  return `<polygon points="${p}" fill="none" stroke="${deep}" stroke-width="${17 * s}" stroke-linejoin="round"/>
<polygon points="${p}" fill="${color}" stroke="${color}" stroke-width="${12 * s}" stroke-linejoin="round"/>${face(cx, cy + 2 * s, s)}`;
}
export function logoSvg() {
  const dots = [
    [140, 170, 5],
    [300, 110, 4],
    [860, 150, 6],
    [760, 250, 3],
    [120, 420, 4],
    [930, 430, 4],
    [520, 90, 3],
  ]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="0.85"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1f4b"/><stop offset="0.6" stop-color="#3a2f78"/><stop offset="1" stop-color="#6b4f9e"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffe9a3" stop-opacity="0.55"/><stop offset="1" stop-color="#ffe9a3" stop-opacity="0"/></radialGradient></defs>
<rect width="1024" height="1024" fill="url(#bg)"/>${dots}
<g opacity="0.92"><g fill="#59617f"><circle cx="770" cy="780" r="92"/><circle cx="880" cy="820" r="78"/><circle cx="680" cy="830" r="70"/><rect x="640" y="800" width="290" height="110" rx="55"/></g>
<g fill="#7d86a3"><circle cx="770" cy="770" r="86"/><circle cx="880" cy="812" r="72"/><circle cx="680" cy="822" r="64"/><rect x="636" y="792" width="294" height="104" rx="52"/></g></g>
<ellipse cx="512" cy="520" rx="420" ry="80" fill="none" stroke="#fff" stroke-width="10" opacity="0.35" transform="rotate(-12 512 520)"/>
<circle cx="512" cy="500" r="330" fill="url(#glow)"/>
<g>${sprite(512, 500, 5.6, '#ffd84d', '#d19f00')}</g>
<path d="M392 300 L420 220 L462 278 L512 196 L562 278 L604 220 L632 300 Z" fill="#ffd84d" stroke="#c98d00" stroke-width="12" stroke-linejoin="round" transform="translate(0 -24)"/>
<circle cx="512" cy="236" r="16" fill="#ff7a9a"/>
<g>${sprite(190, 700, 2.1, '#9cc3ff', '#5d8fe0')}</g>
<g>${sprite(250, 880, 1.6, '#ff9fc0', '#d9668f')}</g>
</svg>`;
}
