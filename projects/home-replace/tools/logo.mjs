// 로고 그림(글자 없음): 청록 바탕 + 흰 달력 + 파란 물방울(필터) + 둥근 화살표(교체). 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3f4f2"/><stop offset="1" stop-color="#bfe5e0"/></linearGradient>
    <linearGradient id="drop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fb0ef"/><stop offset="1" stop-color="#1f7ac4"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 달력 그림자 -->
  <rect x="168" y="232" width="560" height="560" rx="76" fill="#0b7470" opacity="0.12"/>
  <!-- 달력 -->
  <rect x="148" y="206" width="560" height="560" rx="76" fill="#ffffff"/>
  <path d="M148 282a76 76 0 0 1 76-76h408a76 76 0 0 1 76 76v70H148z" fill="#0b7470"/>
  <rect x="266" y="150" width="48" height="122" rx="24" fill="#075f5b"/>
  <rect x="542" y="150" width="48" height="122" rx="24" fill="#075f5b"/>
  <!-- 칸 -->
  <g fill="#cde9e5">
    <rect x="226" y="420" width="88" height="72" rx="20"/><rect x="350" y="420" width="88" height="72" rx="20"/><rect x="474" y="420" width="88" height="72" rx="20"/>
    <rect x="226" y="540" width="88" height="72" rx="20"/><rect x="350" y="540" width="88" height="72" rx="20"/>
  </g>
  <rect x="474" y="540" width="88" height="72" rx="20" fill="#0b7470"/>
  <!-- 물방울 -->
  <path d="M736 420c-108 126-168 204-168 276a168 168 0 0 0 336 0c0-72-60-150-168-276z" fill="url(#drop)" stroke="#ffffff" stroke-width="28" stroke-linejoin="round"/>
  <!-- 교체(둥근 화살표) -->
  <path d="M664 706a74 74 0 0 1 128-52" fill="none" stroke="#ffffff" stroke-width="30" stroke-linecap="round"/>
  <path d="M800 610v52h-52" fill="none" stroke="#ffffff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M808 714a74 74 0 0 1-128 52" fill="none" stroke="#ffffff" stroke-width="30" stroke-linecap="round"/>
  <path d="M672 810v-52h52" fill="none" stroke="#ffffff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}
