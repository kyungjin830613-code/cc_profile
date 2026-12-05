// 로고 그림(글자 없음): 종이빛 바탕 + 나무 선반 위 책 네 권(한 권은 옆 책에 기대어 있음) + 버건디 책갈피 끈. 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf5ea"/><stop offset="1" stop-color="#f1e1c8"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 책 -->
  <rect x="196" y="300" width="128" height="456" rx="20" fill="#9a3b2e"/>
  <rect x="196" y="350" width="128" height="22" fill="#ffffff" opacity="0.35"/>
  <rect x="196" y="690" width="128" height="22" fill="#ffffff" opacity="0.25"/>
  <rect x="340" y="380" width="104" height="376" rx="18" fill="#d4943f"/>
  <rect x="340" y="424" width="104" height="20" fill="#ffffff" opacity="0.4"/>
  <rect x="340" y="694" width="104" height="20" fill="#ffffff" opacity="0.3"/>
  <rect x="460" y="250" width="140" height="506" rx="20" fill="#2f5d62"/>
  <rect x="460" y="300" width="140" height="22" fill="#ffffff" opacity="0.35"/>
  <rect x="460" y="690" width="140" height="22" fill="#ffffff" opacity="0.25"/>
  <!-- 책갈피 끈 -->
  <path d="M500 250 V180 h44 V250" fill="#c4675a"/>
  <g transform="rotate(-10 782 756)">
    <rect x="662" y="376" width="120" height="400" rx="20" fill="#6b8f5e"/>
    <rect x="662" y="420" width="120" height="20" fill="#ffffff" opacity="0.35"/>
    <rect x="662" y="700" width="120" height="20" fill="#ffffff" opacity="0.25"/>
  </g>
  <!-- 선반 -->
  <rect x="132" y="756" width="760" height="52" rx="16" fill="#b98a5a"/>
  <rect x="160" y="808" width="704" height="20" rx="8" fill="#000000" opacity="0.07"/>
</svg>`;
}
