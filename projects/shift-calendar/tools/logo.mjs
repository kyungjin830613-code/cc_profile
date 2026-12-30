// 앱 아이콘(글자 없음): 낮(해 노랑)과 밤(남색)으로 비스듬히 나뉜 바탕 위 흰 달력, 칸마다 낮·밤·쉬는 날 색
export function logoSvg() {
  const C = ['#ffc928', '#26355e', '#8fd3a0', '#8fd3a0', '#ffc928', '#26355e', '#8fd3a0', '#8fd3a0', '#ffc928'];
  const cells = C.map((c, i) => `<rect x="${298 + (i % 3) * 150}" y="${434 + Math.floor(i / 3) * 122}" width="128" height="100" rx="24" fill="${c}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="#ffd34d"/>
  <path d="M1024 0V1024H0Z" fill="#173a55"/>
  <circle cx="170" cy="170" r="84" fill="#ff9d3c"/>
  <path d="M900 800a92 92 0 1 0 40 118a74 74 0 0 1-40-118Z" fill="#ffe9a8"/>
  <rect x="236" y="250" width="552" height="576" rx="72" fill="#ffffff"/>
  <path d="M236 322a72 72 0 0 1 72-72h408a72 72 0 0 1 72 72v66H236Z" fill="#e8603c"/>
  <g fill="#173a55"><rect x="366" y="196" width="40" height="116" rx="20"/><rect x="618" y="196" width="40" height="116" rx="20"/></g>
  ${cells}
</svg>`;
}
