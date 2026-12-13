// 작은 아이콘(글자 없음). currentColor를 따른다.
const S = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

export const BackIcon = () => (
  <svg {...S}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const PlusIcon = () => (
  <svg {...S}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
export const CopyIcon = () => (
  <svg {...S}>
    <rect x="8" y="8" width="12" height="12" rx="2.5" />
    <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </svg>
);
export const ListIcon = () => (
  <svg {...S}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" />
  </svg>
);
export const PenIcon = () => (
  <svg {...S}>
    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
  </svg>
);
export const TrashIcon = () => (
  <svg {...S}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
  </svg>
);
export const CutIcon = () => (
  <svg {...S}>
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="6" cy="6" r="2.5" />
    <path d="M8 8l12 10M8 16L20 6" />
  </svg>
);
export const HelpIcon = () => (
  <svg {...S}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.4" />
    <circle cx="12" cy="17" r="0.6" fill="currentColor" />
  </svg>
);
export const Chevron = () => (
  <svg {...S} width={16} height={16}>
    <path d="M9 6l6 6-6 6" />
  </svg>
);

/** 빈 화면 그림: 종이 + 줄 + 진행 고리 */
export const PaperArt = () => (
  <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
    <rect x="18" y="10" width="52" height="68" rx="8" fill="var(--card)" stroke="var(--line-strong)" strokeWidth="2" />
    <rect x="27" y="24" width="34" height="5" rx="2.5" fill="var(--track)" />
    <rect x="27" y="35" width="28" height="5" rx="2.5" fill="var(--track)" />
    <rect x="27" y="46" width="22" height="5" rx="2.5" fill="var(--track)" />
    <circle cx="68" cy="68" r="17" fill="var(--card)" stroke="var(--track)" strokeWidth="6" />
    <path d="M68 51 a17 17 0 1 1 -16.2 22" fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" />
  </svg>
);
