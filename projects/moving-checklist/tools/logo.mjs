// 로고 그림(글자 없음): 따뜻한 크라프트 바탕 + 이삿짐 상자 + 상자 위 초록 체크 + 뒤쪽 새 집 지붕. 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf3e6"/><stop offset="1" stop-color="#f1dfc4"/></linearGradient>
    <linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6b57c"/><stop offset="1" stop-color="#d79f63"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 새 집(뒤) -->
  <path d="M572 300 L760 160 L948 300 V520 H572 Z" fill="#ffffff"/>
  <path d="M540 322 L760 158 L980 322" fill="none" stroke="#1d7a55" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="716" y="380" width="88" height="140" rx="14" fill="#f2c48d"/>
  <!-- 상자 -->
  <path d="M150 470 H690 L640 380 H200 Z" fill="url(#top)"/>
  <rect x="150" y="470" width="540" height="420" rx="34" fill="#c98f55"/>
  <rect x="380" y="470" width="80" height="420" fill="#e8c38f"/>
  <path d="M380 470 H460 L446 380 H394 Z" fill="#f0d3a6"/>
  <rect x="150" y="470" width="540" height="26" fill="#b57c44" opacity="0.55"/>
  <!-- 체크 -->
  <circle cx="724" cy="772" r="170" fill="#1d7a55"/>
  <circle cx="724" cy="772" r="170" fill="none" stroke="#fbf3e6" stroke-width="22"/>
  <path d="M648 774 L702 828 L806 714" fill="none" stroke="#ffffff" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}
