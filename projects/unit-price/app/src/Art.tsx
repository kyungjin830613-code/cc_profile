// 그림은 모두 코드로 그린다(사진·글자 없음).

/** 첫 화면 그림: 가격표 두 장 + 짧은 막대(싼 쪽)·긴 막대 */
export function TagsArt({ size = 132 }: { size?: number }) {
  return (
    <svg className="tags-art" width={size} height={size * 0.78} viewBox="0 0 160 124" aria-hidden="true">
      <g transform="rotate(-10 52 64)">
        <path d="M16 30 a10 10 0 0 1 10 -10 H70 L92 44 V100 a10 10 0 0 1 -10 10 H26 a10 10 0 0 1 -10 -10 Z" fill="var(--tag-a)" />
        <circle cx="70" cy="36" r="5" fill="var(--bg)" />
        <rect x="30" y="58" width="12" height="38" rx="4" fill="var(--tag-bar)" />
        <rect x="50" y="76" width="12" height="20" rx="4" fill="var(--accent)" />
      </g>
      <g transform="rotate(8 108 64)">
        <path d="M68 34 a10 10 0 0 1 10 -10 H122 L144 48 V104 a10 10 0 0 1 -10 10 H78 a10 10 0 0 1 -10 -10 Z" fill="var(--card)" stroke="var(--line-strong)" strokeWidth="2" />
        <circle cx="122" cy="40" r="5" fill="var(--bg)" stroke="var(--line-strong)" strokeWidth="2" />
        <path d="M86 78 l12 12 l24 -28" fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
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

export const ClockIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const ResetIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
    <path d="M4 4.5v4h4" />
  </svg>
);

export const CheckMark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12l5 5 9-10" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
