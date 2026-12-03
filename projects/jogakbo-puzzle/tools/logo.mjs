// 로고 그림(글자 없음): 한지빛 바탕 위 조각보 보자기(색 천 조각 + 바느질 땀) + 매듭. 1024 기준 SVG.
export function logoSvg() {
  const C = ['#d9534f', '#f0a43a', '#5b9a5d', '#3f6fb5', '#9a5fb0', '#e07fa0', '#f5e9d3'];
  // 4x4 칸을 크고 작은 천 조각으로 나눈 배치(칸 단위 x,y,w,h,색)
  const patches = [
    [0, 0, 2, 1, 0], [2, 0, 1, 2, 3], [3, 0, 1, 1, 1],
    [0, 1, 1, 2, 2], [1, 1, 1, 1, 6], [3, 1, 1, 2, 4],
    [1, 2, 2, 1, 1], [0, 3, 1, 1, 5], [1, 3, 2, 1, 3], [3, 3, 1, 1, 0],
  ];
  const x0 = 202;
  const S = 620;
  const g = 14;
  const u = (S - g * 3) / 4;
  const pat = (i, x, y, w, h) => {
    const k = i % 6;
    const id = `p${i}`;
    if (k === 1) return `<pattern id="${id}" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="36" fill="rgba(255,255,255,0.25)"/></pattern>`;
    if (k === 2) return `<pattern id="${id}" width="46" height="46" patternUnits="userSpaceOnUse"><circle cx="23" cy="23" r="7" fill="rgba(255,255,255,0.32)"/></pattern>`;
    if (k === 3) return `<pattern id="${id}" width="44" height="44" patternUnits="userSpaceOnUse"><path d="M0 0H44M0 0V44" stroke="rgba(255,255,255,0.25)" stroke-width="6"/></pattern>`;
    if (k === 4) return `<pattern id="${id}" width="40" height="40" patternUnits="userSpaceOnUse"><rect y="0" width="40" height="10" fill="rgba(255,255,255,0.25)"/></pattern>`;
    return '';
  };
  const defs = [];
  const shapes = patches.map(([cx, cy, cw, ch, col], i) => {
    const x = x0 + cx * (u + g);
    const y = x0 + cy * (u + g);
    const w = cw * u + (cw - 1) * g;
    const h = ch * u + (ch - 1) * g;
    const p = pat(col, x, y, w, h);
    if (p) defs.push(p.replace(`id="p${col % 6}"`, `id="q${i}"`));
    const over = p ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="url(#q${i})"/>` : '';
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="${C[col]}"/>${over}<rect x="${x + 22}" y="${y + 22}" width="${w - 44}" height="${h - 44}" rx="18" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="7" stroke-dasharray="20 16"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf3e4"/><stop offset="1" stop-color="#efdcbc"/></linearGradient>${defs.join('')}</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
<g transform="rotate(-4 512 512)">
<rect x="168" y="168" width="688" height="688" rx="64" fill="#dcc29a"/>
<rect x="184" y="184" width="656" height="656" rx="52" fill="none" stroke="rgba(110,72,30,0.45)" stroke-width="6" stroke-dasharray="22 16"/>
${shapes.join('\n')}
</g>
<g transform="translate(812 196) rotate(18)"><path d="M-60 -10 C -30 -70, 30 -70, 60 -10 C 30 -30, -30 -30, -60 -10Z" fill="#a8372a"/><path d="M-60 10 C -30 70, 30 70, 60 10 C 30 30, -30 30, -60 10Z" fill="#a8372a"/><circle r="26" fill="#c8483a"/></g>
</svg>`;
}
