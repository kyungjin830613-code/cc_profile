// 로고 그림(글자 없음): 남색 바탕 + 흰 세로줄 3개·가로줄 사다리 + 위 동그라미 3개(사람) + 한 사람이 내려가는 노랑 길 + 아래 노랑 체크 칸. 1024 기준 SVG.
export function logoSvg() {
  const rail = '#ffffff';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5656d6"/><stop offset="1" stop-color="#2e2e96"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <g stroke="${rail}" stroke-width="40" stroke-linecap="round" opacity="0.9">
    <path d="M292 330 V760 M512 330 V760 M732 330 V760"/>
    <path d="M292 420 H512 M512 500 H732 M292 590 H512 M512 680 H732"/>
  </g>
  <!-- 내려가는 길(가운데 사람): 가로줄을 따라 왼쪽 → 가운데 → 오른쪽 -->
  <path d="M512 330 V420 H292 V590 H512 V680 H732 V770" fill="none" stroke="#ffc83d" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- 사람 동그라미 -->
  <circle cx="292" cy="250" r="60" fill="#ffffff"/>
  <circle cx="512" cy="250" r="60" fill="#ffc83d"/>
  <circle cx="732" cy="250" r="60" fill="#ffffff"/>
  <!-- 도착 칸(체크) -->
  <rect x="642" y="770" width="180" height="104" rx="40" fill="#ffc83d"/>
  <path d="M690 822 l28 28 52 -54" fill="none" stroke="#2e2e96" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}
