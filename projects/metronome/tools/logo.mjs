// 앱 아이콘(글자 없음): 자홍 바탕 + 흰 메트로놈 몸통 + 금색 추가 달린 흔들이
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d63d8a"/><stop offset="1" stop-color="#8f1a55"/></linearGradient></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <ellipse cx="512" cy="860" rx="300" ry="34" fill="#000" opacity=".16"/>
  <path d="M420 170h184l150 650H270z" fill="#ffffff"/>
  <path d="M446 236h132l104 470H342z" fill="#fde3ef"/>
  <path d="M512 720L700 280" stroke="#3b0a24" stroke-width="30" stroke-linecap="round"/>
  <rect x="590" y="400" width="110" height="78" rx="20" transform="rotate(23 645 439)" fill="#f5b52e"/>
  <circle cx="512" cy="720" r="26" fill="#3b0a24"/>
  <rect x="240" y="800" width="544" height="64" rx="32" fill="#5e0f37"/>
  <path d="M300 300c-40 40-60 90-60 140M724 300c40 40 60 90 60 140" stroke="#ffffff" stroke-width="22" stroke-linecap="round" fill="none" opacity=".55"/>
</svg>`;
}
