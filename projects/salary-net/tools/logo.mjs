// 로고 그림(글자 없음): 토스 파랑 바탕 + 월급봉투 + 봉투에서 나온 지폐 + 실수령/공제 막대
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4b93ff"/>
      <stop offset="1" stop-color="#1b64da"/>
    </linearGradient>
    <linearGradient id="env" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff6dc"/>
      <stop offset="1" stop-color="#ffe7a8"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <circle cx="820" cy="190" r="70" fill="#ffffff" opacity="0.12"/>
  <circle cx="170" cy="860" r="110" fill="#ffffff" opacity="0.08"/>
  <!-- 지폐 -->
  <g transform="rotate(-8 512 360)">
    <rect x="292" y="210" width="440" height="250" rx="28" fill="#e9fff4" stroke="#0f9d76" stroke-width="14"/>
    <circle cx="512" cy="335" r="62" fill="none" stroke="#0f9d76" stroke-width="14"/>
    <circle cx="512" cy="335" r="20" fill="#0f9d76"/>
  </g>
  <!-- 봉투 -->
  <rect x="222" y="380" width="580" height="400" rx="44" fill="url(#env)"/>
  <path d="M222 430 L512 610 L802 430" fill="none" stroke="#f2b632" stroke-width="22" stroke-linejoin="round" stroke-linecap="round"/>
  <!-- 막대: 실수령(파랑) + 공제 4칸 -->
  <g>
    <rect x="292" y="672" width="440" height="56" rx="28" fill="#ffffff"/>
    <clipPath id="bar"><rect x="292" y="672" width="440" height="56" rx="28"/></clipPath>
    <g clip-path="url(#bar)">
      <rect x="292" y="672" width="330" height="56" fill="#3182f6"/>
      <rect x="628" y="672" width="30" height="56" fill="#8b5cf6"/>
      <rect x="664" y="672" width="28" height="56" fill="#0f9d76"/>
      <rect x="698" y="672" width="12" height="56" fill="#f59e0b"/>
      <rect x="716" y="672" width="16" height="56" fill="#f04452"/>
    </g>
  </g>
</svg>`;
}
