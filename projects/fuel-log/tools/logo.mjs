// 로고 그림(글자 없음): 주황 바탕 + 흰 연료 방울 + 방울 안의 연비 계기판(반원 눈금·바늘). 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2672a"/><stop offset="1" stop-color="#a83c0e"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 그림자 -->
  <path d="M512 176 C512 176 262 470 262 640 A250 250 0 0 0 762 640 C762 470 512 176 512 176 Z" fill="#5a1d04" opacity="0.25" transform="translate(16 26)"/>
  <!-- 연료 방울 -->
  <path d="M512 176 C512 176 262 470 262 640 A250 250 0 0 0 762 640 C762 470 512 176 512 176 Z" fill="#fffaf5"/>
  <!-- 계기판 반원 -->
  <path d="M372 680 A140 140 0 0 1 652 680" fill="none" stroke="#f3c9ad" stroke-width="44" stroke-linecap="round"/>
  <path d="M372 680 A140 140 0 0 1 560 548" fill="none" stroke="#c4501a" stroke-width="44" stroke-linecap="round"/>
  <!-- 바늘 -->
  <path d="M512 680 L606 590" stroke="#3a1a0a" stroke-width="30" stroke-linecap="round"/>
  <circle cx="512" cy="680" r="34" fill="#3a1a0a"/>
</svg>`;
}
