// 로고 그림(글자 없음): 부드러운 보라→살구 바탕 + 크림색 초승달 품에 잠든 아기 얼굴 + 작은 별 둘 + 하루를 뜻하는 시계 둘레 점선. 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f9cf2"/><stop offset="1" stop-color="#f6b49a"/></linearGradient>
    <mask id="moon"><rect width="1024" height="1024" fill="#fff"/><circle cx="640" cy="420" r="300" fill="#000"/></mask>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <!-- 하루 둘레(점 12개) -->
  <g fill="#ffffff" opacity="0.55">
    ${Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 3 === 0 ? 16 : 10;
      return `<circle cx="${(512 + Math.sin(a) * 400).toFixed(1)}" cy="${(530 - Math.cos(a) * 400).toFixed(1)}" r="${r}"/>`;
    }).join('')}
  </g>
  <!-- 그림자 -->
  <circle cx="470" cy="560" r="310" fill="#3b2f6b" opacity="0.16" mask="url(#moon)" transform="translate(14 22)"/>
  <!-- 초승달 -->
  <circle cx="470" cy="560" r="310" fill="#fff6e6" mask="url(#moon)"/>
  <!-- 아기 얼굴 -->
  <circle cx="600" cy="610" r="150" fill="#ffd9c2"/>
  <path d="M600 470 q-30 -40 10 -60" fill="none" stroke="#c98a6a" stroke-width="16" stroke-linecap="round"/>
  <path d="M540 610 q22 22 44 0 M618 610 q22 22 44 0" fill="none" stroke="#8a5a3c" stroke-width="15" stroke-linecap="round"/>
  <path d="M582 668 q18 12 36 0" fill="none" stroke="#8a5a3c" stroke-width="13" stroke-linecap="round"/>
  <circle cx="520" cy="655" r="20" fill="#ffab95"/>
  <circle cx="682" cy="655" r="20" fill="#ffab95"/>
  <!-- 별 -->
  <path d="M770 250 l18 42 42 18 -42 18 -18 42 -18 -42 -42 -18 42 -18z" fill="#fff6e6"/>
  <path d="M860 420 l10 24 24 10 -24 10 -10 24 -10 -24 -24 -10 24 -10z" fill="#fff6e6" opacity="0.9"/>
</svg>`;
}
