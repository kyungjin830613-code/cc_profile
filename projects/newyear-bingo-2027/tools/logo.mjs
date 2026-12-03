// 로고 그림(글자 없음): 한지빛 바탕 + 3x3 빙고판 + 대각선 빨간 도장 3개 + 금빛 빙고 줄. 1024 기준 SVG.
export function logoSvg() {
  const cells = [];
  const x0 = 202;
  const gap = 26;
  const s = (620 - gap * 2) / 3;
  const stamp = (cx, cy, r) =>
    `<g transform="translate(${cx} ${cy}) rotate(-12)" stroke="#c2342b" fill="none" opacity="0.92"><circle r="${r}" stroke-width="${r * 0.13}"/><circle r="${r * 0.8}" stroke-width="${r * 0.055}"/><path d="M${-r * 0.42} ${r * 0.02} L${-r * 0.1} ${r * 0.32} L${r * 0.45} ${-r * 0.3}" stroke-width="${r * 0.17}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const x = x0 + c * (s + gap);
      const y = x0 + r * (s + gap);
      const on = r === c;
      cells.push(`<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="36" fill="${on ? '#fff3d6' : '#ffffff'}"/>`);
      if (!on)
        cells.push(
          `<rect x="${x + s * 0.24}" y="${y + s * 0.36}" width="${s * 0.52}" height="${s * 0.09}" rx="${s * 0.045}" fill="#ecdcc7"/><rect x="${x + s * 0.32}" y="${y + s * 0.55}" width="${s * 0.36}" height="${s * 0.09}" rx="${s * 0.045}" fill="#ecdcc7"/>`,
        );
      else cells.push(stamp(x + s / 2, y + s / 2, s * 0.36));
    }
  const conf = [
    [120, 150, '#c2342b', 20],
    [880, 130, '#f2b632', -25],
    [900, 870, '#2f7d6d', 35],
    [110, 880, '#1d3a7a', -15],
    [512, 92, '#e98a8a', 10],
    [930, 500, '#c2342b', 60],
    [92, 520, '#f2b632', -40],
  ]
    .map(([x, y, c, r]) => `<rect x="${x - 20}" y="${y - 9}" width="40" height="18" rx="4" fill="${c}" opacity="0.8" transform="rotate(${r} ${x} ${y})"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7ec"/><stop offset="1" stop-color="#fbe2c6"/></linearGradient></defs>
<rect width="1024" height="1024" fill="url(#bg)"/>${conf}
<rect x="172" y="172" width="680" height="680" rx="64" fill="#e8d3b8"/>
${cells.join('')}
<line x1="250" y1="250" x2="774" y2="774" stroke="#f2b632" stroke-width="30" stroke-linecap="round" opacity="0.78"/>
</svg>`;
}
