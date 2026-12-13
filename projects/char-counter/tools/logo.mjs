// 로고 그림(글자 없음): 잉크 파랑 바탕 + 흰 원고지(줄 4개) + 아래 진행 막대 + 오른쪽 아래 둥근 계기(거의 찬 고리). 1024 기준 SVG.
export function logoSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b6cf0"/><stop offset="1" stop-color="#1d3fa8"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <g transform="rotate(-6 512 512)">
    <rect x="232" y="196" width="500" height="620" rx="56" fill="#0f2a78" opacity="0.30" transform="translate(16 24)"/>
    <rect x="232" y="196" width="500" height="620" rx="56" fill="#ffffff"/>
    <rect x="302" y="286" width="360" height="34" rx="17" fill="#d6def0"/>
    <rect x="302" y="370" width="320" height="34" rx="17" fill="#d6def0"/>
    <rect x="302" y="454" width="360" height="34" rx="17" fill="#d6def0"/>
    <rect x="302" y="538" width="220" height="34" rx="17" fill="#d6def0"/>
    <rect x="302" y="680" width="360" height="40" rx="20" fill="#e6ebf6"/>
    <rect x="302" y="680" width="270" height="40" rx="20" fill="#2a5bd7"/>
  </g>
  <circle cx="742" cy="742" r="150" fill="#ffffff"/>
  <circle cx="742" cy="742" r="104" fill="none" stroke="#e6ebf6" stroke-width="40"/>
  <path d="M742 638 A104 104 0 1 1 652 690" fill="none" stroke="#ffb020" stroke-width="40" stroke-linecap="round"/>
  <circle cx="742" cy="742" r="26" fill="#2a5bd7"/>
</svg>`;
}
