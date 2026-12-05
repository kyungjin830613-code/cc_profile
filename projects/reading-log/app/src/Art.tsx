// 그림: 작은 책장(책등 여러 권 + 기댄 책 + 화분). 글자 없음(로고와 같은 그림 말).
import { SPINES } from './lib/shareCard';

export function ShelfArt({ size = 168 }: { size?: number }) {
  const books: [number, number, number, number][] = [
    // x, w, h, 색
    [44, 16, 62, 0],
    [62, 13, 54, 2],
    [77, 18, 68, 1],
    [97, 12, 50, 5],
    [111, 15, 60, 3],
  ];
  return (
    <svg className="shelf-art" width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="책이 꽂힌 작은 책장 그림">
      <circle cx="100" cy="100" r="92" fill="var(--art-bg)" />
      {books.map(([x, w, h, c], i) => (
        <g key={i}>
          <rect x={x} y={136 - h} width={w} height={h} rx="3" fill={SPINES[c]} />
          <rect x={x} y={136 - h + 7} width={w} height="3" fill="#fff" opacity="0.35" />
          <rect x={x} y={128} width={w} height="3" fill="#fff" opacity="0.25" />
        </g>
      ))}
      <g transform="rotate(16 136 136)">
        <rect x="128" y="76" width="16" height="60" rx="3" fill={SPINES[4]} />
        <rect x="128" y="83" width="16" height="3" fill="#fff" opacity="0.35" />
      </g>
      <path d="M150 112h22l-3 24h-16z" fill={SPINES[5]} />
      <ellipse cx="161" cy="100" rx="7" ry="10" fill={SPINES[4]} />
      <ellipse cx="153" cy="106" rx="6" ry="8" fill={SPINES[4]} transform="rotate(-30 153 106)" />
      <ellipse cx="169" cy="106" rx="6" ry="8" fill={SPINES[4]} transform="rotate(30 169 106)" />
      <rect x="34" y="136" width="146" height="9" rx="3" fill="var(--wood)" />
    </svg>
  );
}

/** 작은 책등(목록·책장 미리보기용) */
export function Spine({ hue, h = 56, w = 14, className = '' }: { hue: number; h?: number; w?: number; className?: string }) {
  return (
    <span className={`spine ${className}`} aria-hidden="true" style={{ height: h, width: w, background: SPINES[hue % SPINES.length] }}>
      <i />
      <i />
    </span>
  );
}
