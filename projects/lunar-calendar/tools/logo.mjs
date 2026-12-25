// 앱 아이콘(글자 없음): 밤색 바탕 위 큰 노란 초승달과 한지색 달력 한 장(칸 가운데 하나가 붉은 동그라미)
export function logoSvg() {
  let cells = '';
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++) {
      const x = 330 + c * 122;
      const y = 600 + r * 96;
      cells += r === 1 && c === 2 ? `<circle cx="${x}" cy="${y}" r="42" fill="#c8372d"/>` : `<circle cx="${x}" cy="${y}" r="24" fill="#cbb896"/>`;
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b2614"/><stop offset="1" stop-color="#7a4f2a"/></linearGradient>
  <mask id="m"><rect width="1024" height="1024" fill="#000"/><circle cx="512" cy="300" r="190" fill="#fff"/><circle cx="430" cy="258" r="168" fill="#000"/></mask></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <rect width="1024" height="1024" fill="#ffd667" mask="url(#m)"/>
  <rect x="222" y="500" width="580" height="380" rx="52" fill="#fff8ea"/>
  ${cells}
</svg>`;
}
