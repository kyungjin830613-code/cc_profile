// 로고 그림(글자 없음): 청록 바탕 + 흰 집 + 집 안에서 도는 두 색 화살표(돌아가며 나누기) + 세 식구 점. 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16a394"/><stop offset="1" stop-color="#0d6f66"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 집 그림자 -->
  <path d="M530 196 L862 470 V840 a40 40 0 0 1 -40 40 H238 a40 40 0 0 1 -40 -40 V470 Z" fill="#073f3a" opacity="0.25" transform="translate(16 22)"/>
  <!-- 집 -->
  <path d="M512 176 L844 452 a24 24 0 0 1 -15 42 H800 V820 a40 40 0 0 1 -40 40 H264 a40 40 0 0 1 -40 -40 V494 H195 a24 24 0 0 1 -15 -42 Z" fill="#fffaf0"/>
  <!-- 굴뚝 -->
  <rect x="690" y="236" width="70" height="140" rx="16" fill="#fffaf0"/>
  <!-- 도는 화살표 두 개 -->
  <g fill="none" stroke-width="58" stroke-linecap="round">
    <path d="M362 630 A150 150 0 0 1 616 522" stroke="#e69f00"/>
    <path d="M662 650 A150 150 0 0 1 408 758" stroke="#56b4e9"/>
  </g>
  <path d="M590 452 L690 530 L578 586 Z" fill="#e69f00"/>
  <path d="M434 828 L334 750 L446 694 Z" fill="#56b4e9"/>
  <!-- 가운데 식구 점 -->
  <circle cx="512" cy="640" r="42" fill="#0f766e"/>
</svg>`;
}
