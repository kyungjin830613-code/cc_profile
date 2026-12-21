// 앱 아이콘(글자 없음): 자두색 바탕 위 둥근 나무 테이블 + 둘레 의자 8개(그중 하나는 강조색으로 '고른 자리')
export function logoSvg() {
  let chairs = '';
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8;
    const x = 512 + 300 * Math.sin(a);
    const y = 512 - 300 * Math.cos(a);
    const pick = i === 1;
    chairs += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="74" fill="${pick ? '#ffd166' : '#f6ecfa'}"/>`;
    if (pick) chairs += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="94" fill="none" stroke="#ffd166" stroke-width="12" opacity=".6"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#93399f"/><stop offset="1" stop-color="#5a1f6b"/></linearGradient>
  <radialGradient id="t" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#f1dfc0"/><stop offset="1" stop-color="#d2b48a"/></radialGradient></defs>
  <rect width="1024" height="1024" fill="url(#g)"/>
  ${chairs}
  <circle cx="512" cy="512" r="190" fill="url(#t)"/>
  <circle cx="512" cy="512" r="150" fill="none" stroke="#b8956a" stroke-width="8" opacity=".6"/>
</svg>`;
}
