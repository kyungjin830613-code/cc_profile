// 로고 그림(글자 없음): 민트 바탕 + 초록 머리띠 달력 + 큰 체크 + 금색 동전 두 개. 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf7f0"/><stop offset="1" stop-color="#cdeadb"/></linearGradient>
    <linearGradient id="coin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3c45a"/><stop offset="1" stop-color="#d39a22"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 달력 그림자 -->
  <rect x="196" y="236" width="560" height="560" rx="72" fill="#0d7353" opacity="0.10"/>
  <!-- 달력 -->
  <rect x="176" y="212" width="560" height="560" rx="72" fill="#ffffff"/>
  <path d="M176 284a72 72 0 0 1 72-72h416a72 72 0 0 1 72 72v66H176z" fill="#0d7353"/>
  <rect x="290" y="160" width="44" height="118" rx="22" fill="#0a5c43"/>
  <rect x="578" y="160" width="44" height="118" rx="22" fill="#0a5c43"/>
  <!-- 칸 점 -->
  <g fill="#d9ece2">
    <circle cx="276" cy="430" r="22"/><circle cx="376" cy="430" r="22"/><circle cx="476" cy="430" r="22"/>
  </g>
  <!-- 체크 -->
  <path d="M300 572l112 112 220-236" fill="none" stroke="#0d7353" stroke-width="72" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- 동전 -->
  <circle cx="760" cy="760" r="150" fill="#b07c12" opacity="0.25"/>
  <circle cx="742" cy="742" r="150" fill="url(#coin)"/>
  <circle cx="742" cy="742" r="108" fill="none" stroke="#fff3cf" stroke-width="16" opacity="0.9"/>
  <path d="M690 700a72 72 0 0 1 62-46" fill="none" stroke="#ffffff" stroke-width="18" stroke-linecap="round" opacity="0.85"/>
</svg>`;
}
