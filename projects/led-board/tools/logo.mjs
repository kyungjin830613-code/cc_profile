// 앱 아이콘(글자 없음): 검정 판 위 호박색 LED 점으로 그린 하트 + 오른쪽 화살표 흐름 줄
export function logoSvg() {
  const heart = [
    '..##...##..',
    '.####.####.',
    '###########',
    '###########',
    '.#########.',
    '..#######..',
    '...#####...',
    '....###....',
    '.....#.....',
  ];
  const cell = 52;
  const ox = 512 - (heart[0].length * cell) / 2 + cell / 2;
  const oy = 300;
  let dots = '';
  heart.forEach((row, y) => [...row].forEach((c, x) => {
    const cx = ox + x * cell;
    const cy = oy + y * cell;
    dots += c === '#' ? `<circle cx="${cx}" cy="${cy}" r="20" fill="#ffb000"/>` : `<circle cx="${cx}" cy="${cy}" r="20" fill="#2a2418"/>`;
  }));
  let line = '';
  for (let i = 0; i < 13; i++) line += `<circle cx="${200 + i * 52}" cy="${800}" r="14" fill="${i % 3 === 2 ? '#2a2418' : '#ff8a3d'}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><radialGradient id="g" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#2b2417"/><stop offset="1" stop-color="#0b0906"/></radialGradient>
  <filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  <rect x="120" y="190" width="784" height="660" rx="60" fill="none" stroke="#3a3122" stroke-width="16"/>
  <g filter="url(#glow)">${dots}${line}</g>
</svg>`;
}
