// 앱 아이콘(글자 없음): 올리브 바탕 위 비스듬한 상아색 자(눈금) + 동그란 동전 테두리
export function logoSvg() {
  let t = '';
  for (let i = 0; i <= 16; i++) {
    const x = 170 + i * 42;
    const h = i % 4 === 0 ? 120 : i % 2 === 0 ? 84 : 56;
    t += `<rect x="${x - 5}" y="430" width="10" height="${h}" rx="4" fill="#3a4300"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6f7d00"/><stop offset="1" stop-color="#3f4800"/></linearGradient>
  <linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe6"/><stop offset="1" stop-color="#ece6c4"/></linearGradient></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <g transform="rotate(-28 512 512)">
    <rect x="120" y="410" width="784" height="230" rx="34" fill="url(#r)"/>
    ${t}
  </g>
  <circle cx="742" cy="742" r="128" fill="none" stroke="#e2f07a" stroke-width="30"/>
  <circle cx="742" cy="742" r="84" fill="none" stroke="#e2f07a" stroke-width="10" opacity=".7"/>
</svg>`;
}
