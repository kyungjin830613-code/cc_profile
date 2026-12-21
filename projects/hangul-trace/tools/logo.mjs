// 앱 아이콘(글자 없음): 청록 바탕 위 크림색 공책 칸(분홍 점선 십자) + 연한 물결 길을 따라 칠한 크레용 선과 크레용(글자 모양 아님)
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0a87a8"/><stop offset="1" stop-color="#005a73"/></linearGradient></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <rect x="190" y="190" width="644" height="644" rx="56" fill="#fffdf7"/>
  <g stroke="#e3b3aa" stroke-width="12" stroke-dasharray="30 26"><line x1="512" y1="200" x2="512" y2="824"/><line x1="200" y1="512" x2="824" y2="512"/></g>
  <path d="M300 600 C380 380 480 380 520 520 S660 660 720 420" fill="none" stroke="#f0d9b8" stroke-width="76" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M300 600 C380 380 480 380 520 520" fill="none" stroke="#d0342c" stroke-width="56" stroke-linecap="round" stroke-linejoin="round"/>
  <g transform="rotate(35 700 700)">
    <rect x="660" y="560" width="84" height="300" rx="20" fill="#ffc43d"/>
    <rect x="660" y="620" width="84" height="40" fill="#e3a313"/>
    <path d="M660 860 L702 940 L744 860 Z" fill="#f2dfb8"/>
    <path d="M688 915 L702 940 L716 915 Z" fill="#d0342c"/>
  </g>
</svg>`;
}
