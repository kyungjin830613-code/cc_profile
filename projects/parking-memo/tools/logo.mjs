// 로고 그림(글자 없음): 하늘색 바탕 + 파란 위치 핀 + 핀 안 흰 원에 자동차 앞모습 + 바닥 주차선. 1024 기준 SVG.
// 앱 안 그림(src/Art.tsx의 PinCar)과 같은 모양.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf1ff"/><stop offset="1" stop-color="#c9d9fb"/></linearGradient>
    <linearGradient id="pin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6fe0"/><stop offset="1" stop-color="#1a4fb0"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 바닥 주차선 -->
  <g stroke="#ffffff" stroke-width="22" stroke-linecap="round" opacity="0.9">
    <path d="M150 905h170"/><path d="M704 905h170"/>
  </g>
  <ellipse cx="512" cy="900" rx="150" ry="34" fill="#1a3f8a" opacity="0.18"/>
  <!-- 핀 -->
  <path d="M512 878C470 830 222 610 222 420a290 290 0 0 1 580 0C802 610 554 830 512 878z" fill="url(#pin)"/>
  <circle cx="512" cy="420" r="206" fill="#ffffff"/>
  <!-- 자동차 앞모습 -->
  <path d="M418 352q8-34 42-34h104q34 0 42 34l20 70H398z" fill="#1f5fbf"/>
  <path d="M440 360q4-16 22-16h100q18 0 22 16l12 50H428z" fill="#cfe0ff"/>
  <rect x="352" y="410" width="320" height="124" rx="40" fill="#2f6fe0"/>
  <rect x="380" y="520" width="58" height="66" rx="18" fill="#163f8c"/>
  <rect x="586" y="520" width="58" height="66" rx="18" fill="#163f8c"/>
  <rect x="352" y="410" width="320" height="124" rx="40" fill="#2f6fe0"/>
  <circle cx="410" cy="468" r="26" fill="#ffd25e"/>
  <circle cx="614" cy="468" r="26" fill="#ffd25e"/>
  <rect x="466" y="456" width="92" height="24" rx="12" fill="#cfe0ff"/>
</svg>`;
}
