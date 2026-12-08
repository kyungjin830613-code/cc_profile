// 그림은 모두 코드로 그린다(사진·글자 없음).
import type { Kind } from './lib/model';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** 기록 종류 아이콘(24px 기준) */
export function KindIcon({ kind, size = 24 }: { kind: Kind; size?: number }) {
  const body = (() => {
    switch (kind) {
      case 'breast':
        return <path {...S} d="M12 3.5c3 4 6 7.3 6 10.5a6 6 0 0 1-12 0c0-3.2 3-6.5 6-10.5z" />;
      case 'formula':
        return (
          <g {...S}>
            <path d="M9.5 3.5h5M10 3.5v2.5l-2 2.5v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-10L14 6V3.5" />
            <path d="M8 12h3M8 15.5h3" />
          </g>
        );
      case 'pumped':
        return (
          <g {...S}>
            <path d="M8 8.5h8v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z" />
            <path d="M12 2.5c1.3 1.7 2.3 2.9 2.3 4a2.3 2.3 0 0 1-4.6 0c0-1.1 1-2.3 2.3-4z" />
          </g>
        );
      case 'diaper':
        return <path {...S} d="M3.5 7h17v3.5c0 5-4 8.5-8.5 8.5S3.5 15.5 3.5 10.5zM9 19l3-6 3 6" />;
      case 'sleep':
        return <path {...S} d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />;
      case 'food':
        return (
          <g {...S}>
            <path d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z" />
            <path d="M14 3.5l-3 8" />
          </g>
        );
      case 'bath':
        return (
          <g {...S}>
            <path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z" />
            <path d="M6 12V6a2 2 0 0 1 4 0M7.5 19l-1 2M16.5 19l1 2" />
          </g>
        );
      default:
        return (
          <g {...S}>
            <path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z" />
            <path d="M13.5 7l3 3" />
          </g>
        );
    }
  })();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {body}
    </svg>
  );
}

/** 빈 화면 그림: 달과 별, 잠든 아기 얼굴 */
export function MoonArt({ size = 120 }: { size?: number }) {
  return (
    <svg className="moon-art" width={size} height={size * 0.8} viewBox="0 0 150 120" aria-hidden="true">
      <circle cx="75" cy="64" r="44" fill="var(--soft)" />
      <circle cx="75" cy="66" r="30" fill="var(--face)" />
      <path d="M62 66q4 4 8 0M80 66q4 4 8 0" fill="none" stroke="var(--face-ink)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M70 77q5 3 10 0" fill="none" stroke="var(--face-ink)" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="61" cy="74" r="3.5" fill="var(--cheek)" />
      <circle cx="89" cy="74" r="3.5" fill="var(--cheek)" />
      <path d="M118 18a12 12 0 1 0 10 16 10 10 0 0 1-10-16z" fill="var(--star)" />
      <path d="M28 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="var(--star)" />
      <path d="M126 70l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z" fill="var(--star)" />
    </svg>
  );
}

export const ChartIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...S}>
    <path d="M5 20V11M12 20V5M19 20v-6" strokeWidth="2.6" />
  </svg>
);

export const GearIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...S}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8" />
  </svg>
);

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

export const ShareIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" {...S} strokeWidth={2.2}>
    <path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" />
  </svg>
);
