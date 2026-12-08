// 로고 그림(글자 없음): 초록 바탕 + 흰 가격표 + 가격표 안의 긴 막대·짧은 막대(짧은 쪽이 더 싸다) + 짧은 막대 위 아래 화살표. 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1fa866"/><stop offset="1" stop-color="#0f6b3e"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <g transform="translate(-14 -36) rotate(-12 512 540)">
    <!-- 그림자 -->
    <path d="M250 300 a60 60 0 0 1 60 -60 H640 L800 400 V800 a60 60 0 0 1 -60 60 H310 a60 60 0 0 1 -60 -60 Z" fill="#06371f" opacity="0.28" transform="translate(18 26)"/>
    <!-- 가격표 -->
    <path d="M250 300 a60 60 0 0 1 60 -60 H640 L800 400 V800 a60 60 0 0 1 -60 60 H310 a60 60 0 0 1 -60 -60 Z" fill="#fffdf6"/>
    <circle cx="660" cy="372" r="34" fill="#178a52"/>
    <!-- 긴 막대(비싼 쪽) -->
    <rect x="350" y="430" width="120" height="340" rx="28" fill="#b9d2c3"/>
    <!-- 짧은 막대(싼 쪽) -->
    <rect x="540" y="610" width="120" height="160" rx="28" fill="#f2b632"/>
    <!-- 아래 화살표 -->
    <path d="M600 450 V540" stroke="#178a52" stroke-width="40" stroke-linecap="round"/>
    <path d="M552 515 L600 568 L648 515" fill="none" stroke="#178a52" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}
