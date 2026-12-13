// 로고 그림(글자 없음): 구운 주황 바탕 + 흰 계량컵(눈금 3줄, 주황 물) + 노란 큰술. 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8762e"/><stop offset="1" stop-color="#a8420c"/></linearGradient>
    <clipPath id="cup"><path d="M250 290 H690 L650 800 a50 50 0 0 1 -50 46 H340 a50 50 0 0 1 -50 -46 Z"/></clipPath>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 그림자 -->
  <ellipse cx="500" cy="872" rx="290" ry="34" fill="#5a2105" opacity="0.3"/>
  <!-- 손잡이 -->
  <path d="M676 380 h56 a64 64 0 0 1 64 64 v120 a64 64 0 0 1 -64 64 h-80" fill="none" stroke="#fffaf3" stroke-width="54" stroke-linecap="round"/>
  <!-- 컵 -->
  <path d="M250 290 H690 L650 800 a50 50 0 0 1 -50 46 H340 a50 50 0 0 1 -50 -46 Z" fill="#fffaf3"/>
  <rect x="200" y="560" width="560" height="320" fill="#f6c08f" clip-path="url(#cup)"/>
  <path d="M250 560 Q 360 530 470 560 T 690 560" fill="none" stroke="#f0a35e" stroke-width="16" clip-path="url(#cup)"/>
  <!-- 눈금 -->
  <path d="M310 400 H400 M310 490 H440 M310 660 H400" stroke="#c4561a" stroke-width="30" stroke-linecap="round"/>
  <!-- 큰술 -->
  <g transform="rotate(32 760 300)">
    <ellipse cx="760" cy="230" rx="78" ry="104" fill="#ffd451"/>
    <ellipse cx="760" cy="222" rx="50" ry="72" fill="#f5b52e"/>
    <rect x="738" y="320" width="44" height="330" rx="22" fill="#ffd451"/>
  </g>
</svg>`;
}
