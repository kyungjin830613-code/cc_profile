// 앱 아이콘(글자 없음): 귤색 바탕 위 흰 시간표 종이(5칸×4줄 색 칸) + 오른쪽 아래 초록 체크 동그라미('챙겼어요')
export function logoSvg() {
  const colors = ['#cfe3ff', '#ffd6d6', '#d3f1db', '#fff0b8', '#e6dcff', '#c9efeb', '#ffd9ec', '#e9e1d6'];
  let cells = '';
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++) {
      const x = 262 + c * 104;
      const y = 330 + r * 104;
      const col = colors[(r * 2 + c * 3) % colors.length];
      cells += `<rect x="${x}" y="${y}" width="88" height="88" rx="18" fill="${col}"/>`;
    }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f97316"/><stop offset="1" stop-color="#c2410c"/></linearGradient></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <rect x="222" y="200" width="600" height="600" rx="56" fill="#fffaf3"/>
  <rect x="222" y="200" width="600" height="96" rx="48" fill="#fed7aa"/>
  <rect x="222" y="250" width="600" height="46" fill="#fed7aa"/>
  <circle cx="330" cy="248" r="18" fill="#c2410c"/><circle cx="512" cy="248" r="18" fill="#c2410c"/><circle cx="694" cy="248" r="18" fill="#c2410c"/>
  ${cells}
  <circle cx="770" cy="770" r="150" fill="#16a34a" stroke="#fffaf3" stroke-width="22"/>
  <path d="M700 772 l50 50 l96 -104" fill="none" stroke="#ffffff" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}
