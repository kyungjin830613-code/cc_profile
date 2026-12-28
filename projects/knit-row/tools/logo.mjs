// 앱 아이콘(글자 없음): 마른 장미색 바탕 위 크림색 실뭉치 하나와 비껴 꽂은 나무 대바늘 두 개, 풀려 나온 실 한 가닥
export function logoSvg() {
  const needle = (deg) => `<g transform="rotate(${deg} 512 500)"><rect x="494" y="96" width="36" height="800" rx="18" fill="#c98d55"/><circle cx="512" cy="104" r="46" fill="#5b2636"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c0637c"/><stop offset="1" stop-color="#8f3a54"/></linearGradient>
  <clipPath id="b"><circle cx="512" cy="560" r="270"/></clipPath></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  ${needle(38)}${needle(-38)}
  <path d="M640 790c90 60 150 40 190 10s90-10 110 40" fill="none" stroke="#fbe6d6" stroke-width="30" stroke-linecap="round"/>
  <circle cx="512" cy="560" r="270" fill="#fbe6d6"/>
  <g clip-path="url(#b)" fill="none" stroke="#d99a8e" stroke-width="24" stroke-linecap="round">
    <path d="M230 470c150-120 380-130 570 0M220 560c170-120 410-120 590 10M240 660c160-110 360-110 540 0"/>
    <path d="M400 300c-60 90-70 150-60 200M520 280c-40 70-50 120-46 160M640 310c-20 50-26 80-24 120"/>
    <path d="M330 720c120-60 250-60 370 10M400 800c80-34 150-34 230 0"/>
  </g>
</svg>`;
}
