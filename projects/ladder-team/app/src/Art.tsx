// 그림은 모두 코드로 그린다(사진·글자 없음).

/** 첫 화면 그림: 세로줄 4개 사다리 + 한 사람이 내려가는 색 줄 */
export function LadderArt({ size = 128 }: { size?: number }) {
  return (
    <svg className="hero-art" width={size} height={size * 0.8} viewBox="0 0 160 128" aria-hidden="true">
      {[30, 63, 97, 130].map((x) => (
        <line key={x} x1={x} y1="22" x2={x} y2="110" stroke="var(--rail)" strokeWidth="6" strokeLinecap="round" />
      ))}
      {[
        [30, 63, 40],
        [97, 130, 52],
        [63, 97, 66],
        [30, 63, 84],
        [97, 130, 94],
      ].map(([a, b, y]) => (
        <line key={`${a}-${y}`} x1={a} y1={y} x2={b} y2={y} stroke="var(--rail)" strokeWidth="6" strokeLinecap="round" />
      ))}
      <path d="M63 22 V40 H30 V84 H63 V110" fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      {[30, 63, 97, 130].map((x, i) => (
        <circle key={x} cx={x} cy="14" r="9" fill={i === 1 ? 'var(--accent)' : 'var(--card)'} stroke={i === 1 ? 'var(--accent)' : 'var(--rail)'} strokeWidth="3" />
      ))}
      <rect x="51" y="112" width="24" height="12" rx="5" fill="var(--pop)" />
    </svg>
  );
}

export const PlusIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const CloseIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const ListIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 6h11M9 12h11M9 18h11" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="4.5" cy="6" r="1.6" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1.6" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1.6" fill="currentColor" />
  </svg>
);

export const ShuffleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 7h4c4 0 6 10 10 10h4M3 17h4c1.6 0 2.8-1.4 4-3.2M14.6 9.6C15.6 8.2 16.4 7 17 7h4M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ShieldIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
    <path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
