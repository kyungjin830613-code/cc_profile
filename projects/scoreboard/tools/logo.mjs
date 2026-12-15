// 앱 아이콘(글자·숫자 없음): 슬레이트 바탕 위 산호색·파랑 두 점수 칸 + 가운데 네트 + 셔틀콕
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b4a5e"/><stop offset="1" stop-color="#1e2836"/></linearGradient></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <rect x="150" y="250" width="330" height="520" rx="56" fill="#d23a40"/>
  <rect x="544" y="250" width="330" height="520" rx="56" fill="#2b66cf"/>
  <rect x="200" y="640" width="70" height="70" rx="35" fill="#ffffff" opacity=".9"/>
  <rect x="290" y="640" width="70" height="70" rx="35" fill="#ffffff" opacity=".35"/>
  <rect x="594" y="640" width="70" height="70" rx="35" fill="#ffffff" opacity=".35"/>
  <rect x="684" y="640" width="70" height="70" rx="35" fill="#ffffff" opacity=".35"/>
  <path d="M512 200v640" stroke="#e8edf3" stroke-width="14" stroke-dasharray="26 22" stroke-linecap="round"/>
  <g transform="translate(512 420) rotate(-30)">
    <path d="M-62 -150 L62 -150 L34 0 L-34 0 Z" fill="#ffffff"/>
    <path d="M-40 -150 L-14 0 M0 -150 V0 M40 -150 L14 0 M-52 -95 H52" stroke="#c9d3df" stroke-width="10" fill="none"/>
    <circle cx="0" cy="34" r="44" fill="#f5b52e"/>
  </g>
</svg>`;
}
