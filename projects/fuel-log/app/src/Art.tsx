// 그림은 모두 코드로 그린다(사진·글자 없음).

/** 첫 화면 그림: 주유기 + 물방울 + 계기판 바늘 */
export function PumpArt({ size = 128 }: { size?: number }) {
  return (
    <svg className="pump-art" width={size} height={size * 0.8} viewBox="0 0 160 128" aria-hidden="true">
      <rect x="22" y="18" width="62" height="98" rx="12" fill="var(--accent)" />
      <rect x="32" y="30" width="42" height="28" rx="6" fill="var(--card)" />
      <path d="M40 50 a13 13 0 0 1 26 0" fill="none" stroke="var(--accent-weak2)" strokeWidth="5" strokeLinecap="round" />
      <path d="M53 50 L62 40" stroke="var(--ink)" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="16" y="108" width="74" height="10" rx="5" fill="var(--line-strong)" />
      <path d="M84 44 h12 a8 8 0 0 1 8 8 v34 a6 6 0 0 0 12 0 V46 l-10 -12" fill="none" stroke="var(--sub2)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M132 40 c0 0 -16 18 -16 29 a16 16 0 0 0 32 0 c0 -11 -16 -29 -16 -29 Z" fill="var(--drop)" />
    </svg>
  );
}

export const PlusIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const ListIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1.2" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1.2" fill="currentColor" />
  </svg>
);

export const WrenchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 6.5a4 4 0 0 0 5 5l-8.5 8.5a2.1 2.1 0 0 1-3-3L16.5 8.5" />
    <path d="M14.5 6.5l3-3a4 4 0 0 1 3 3l-3 3" />
  </svg>
);

export const CarIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 16V12l2-5h10l2 5v4" />
    <path d="M3.5 16h17v2.5h-17z" />
    <circle cx="7.5" cy="13.5" r="0.6" fill="currentColor" />
    <circle cx="16.5" cy="13.5" r="0.6" fill="currentColor" />
  </svg>
);

export const ChevDown = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
