// 앱 안 그림(글자 없음): 계량컵 + 큰술. 색은 CSS 변수를 따른다.
export function CupArt({ size = 120 }: { size?: number }) {
  return (
    <svg className="cup-art" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <ellipse cx="60" cy="104" rx="42" ry="6" fill="var(--shadow)" />
      {/* 컵 */}
      <path d="M26 30 h52 l-5 66 a6 6 0 0 1 -6 6 H37 a6 6 0 0 1 -6 -6 Z" fill="var(--card)" stroke="var(--accent)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M30 60 h44 l-2.6 36 a4 4 0 0 1 -4 4 H36.6 a4 4 0 0 1 -4 -4 Z" fill="var(--accent-weak2)" />
      <path d="M78 42 h8 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-10" fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
      <path d="M34 46 h10 M34 60 h14 M34 74 h10" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
      {/* 숟가락 */}
      <g transform="rotate(28 92 60)">
        <ellipse cx="96" cy="34" rx="9" ry="12" fill="var(--tag-a)" />
        <rect x="93.5" y="44" width="5" height="44" rx="2.5" fill="var(--tag-a)" />
      </g>
    </svg>
  );
}

export const StarIcon = ({ on }: { on: boolean }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6 6.7 19.5l1.1-5.9L3.4 9.5l6-.8z" fill={on ? 'var(--tag-a)' : 'none'} stroke={on ? 'var(--tag-a)' : 'currentColor'} strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

export const CloseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const SwapIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 4v14M7 18l-3-3M7 18l3-3M17 20V6M17 6l-3 3M17 6l3 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
