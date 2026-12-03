// 직접 그린 벡터 그림(SVG). 밖에서 받아온 그림 없음.
import { memo } from 'react';
import { unitInfo, type EnemyInfo } from './lib/units';

function starPoints(cx: number, cy: number, outer: number, inner: number, n: number, rot = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function Face({ y = 54, s = 1 }: { y?: number; s?: number }) {
  return (
    <g>
      <ellipse cx={50 - 10 * s} cy={y} rx={4.2 * s} ry={5.4 * s} fill="#2b2340" />
      <ellipse cx={50 + 10 * s} cy={y} rx={4.2 * s} ry={5.4 * s} fill="#2b2340" />
      <circle cx={50 - 8.6 * s} cy={y - 2.2 * s} r={1.6 * s} fill="#fff" />
      <circle cx={50 + 11.4 * s} cy={y - 2.2 * s} r={1.6 * s} fill="#fff" />
      <ellipse cx={50 - 17 * s} cy={y + 7 * s} rx={4.5 * s} ry={2.6 * s} fill="#ff7f9f" opacity="0.55" />
      <ellipse cx={50 + 17 * s} cy={y + 7 * s} rx={4.5 * s} ry={2.6 * s} fill="#ff7f9f" opacity="0.55" />
      <path d={`M${50 - 4 * s} ${y + 6 * s} Q50 ${y + 10 * s} ${50 + 4 * s} ${y + 6 * s}`} stroke="#2b2340" strokeWidth={2 * s} fill="none" strokeLinecap="round" />
    </g>
  );
}

/** 별 요정. 단계가 오를수록 뿔 수·고리·왕관·빛살이 붙는다 */
export const UnitSprite = memo(function UnitSprite({ tier, size = 56 }: { tier: number; size?: number }) {
  const u = unitInfo(tier);
  const body =
    tier <= 3 ? (
      <g>
        <polygon points={starPoints(50, 22, 9, 4, 5)} fill={u.deep} stroke={u.deep} strokeWidth="3" strokeLinejoin="round" />
        <ellipse cx="50" cy="60" rx={24 + tier * 3} ry={22 + tier * 2.5} fill={u.color} stroke={u.deep} strokeWidth="3" />
      </g>
    ) : (
      <polygon
        points={starPoints(50, 56, 38 + Math.min(tier, 9) * 0.6, 22 + Math.min(tier, 9) * 0.5, tier >= 10 ? 6 : 5)}
        fill={u.color}
        stroke={u.color}
        strokeWidth="12"
        strokeLinejoin="round"
      />
    );
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="sprite">
      {tier >= 10 && (
        <g opacity="0.55">
          {Array.from({ length: 8 }, (_, i) => (
            <rect key={i} x="48" y="2" width="4" height="14" rx="2" fill={u.deep} transform={`rotate(${i * 45} 50 56)`} />
          ))}
        </g>
      )}
      {tier >= 7 && <ellipse cx="50" cy="60" rx="46" ry="12" fill="none" stroke={tier >= 10 ? '#fff' : u.deep} strokeWidth="3" opacity="0.7" transform="rotate(-12 50 60)" />}
      {tier > 3 && (
        <polygon
          points={starPoints(50, 56, 38 + Math.min(tier, 9) * 0.6, 22 + Math.min(tier, 9) * 0.5, tier >= 10 ? 6 : 5)}
          fill="none"
          stroke={u.deep}
          strokeWidth="17"
          strokeLinejoin="round"
          opacity="0.9"
        />
      )}
      {body}
      <Face y={tier <= 3 ? 60 : 58} s={tier <= 3 ? 0.9 : 1} />
      {tier >= 9 && (
        <g>
          <path d="M36 20 L40 8 L46 16 L50 4 L54 16 L60 8 L64 20 Z" fill="#ffd84d" stroke="#c98d00" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="50" cy="13" r="2.4" fill="#ff7a9a" />
        </g>
      )}
      {tier >= 5 && tier < 9 && <circle cx="50" cy="15" r="4.5" fill="#fff" opacity="0.85" />}
    </svg>
  );
});

/** 먹구름(보스는 크고 번개 장식) */
export const CloudSprite = memo(function CloudSprite({ info, boss, size }: { info: EnemyInfo; boss: boolean; size: number }) {
  return (
    <svg viewBox="0 0 120 100" width={size} height={(size * 100) / 120} aria-hidden="true" className="sprite">
      {boss && <path d="M88 64 L98 64 L90 80 L102 80 L82 100 L88 84 L78 84 Z" fill="#ffd84d" stroke="#c98d00" strokeWidth="2" strokeLinejoin="round" />}
      <g fill={info.shade}>
        <circle cx="34" cy="60" r="24" />
        <circle cx="62" cy="46" r="30" />
        <circle cx="88" cy="60" r="22" />
        <rect x="20" y="58" width="82" height="26" rx="13" />
      </g>
      <g fill={info.body}>
        <circle cx="34" cy="56" r="22" />
        <circle cx="62" cy="42" r="28" />
        <circle cx="88" cy="56" r="20" />
        <rect x="18" y="54" width="84" height="24" rx="12" />
      </g>
      <circle cx="52" cy="30" r="8" fill="#fff" opacity="0.25" />
      {boss ? (
        <g>
          <path d="M42 50 L54 54" stroke="#2b2340" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M80 50 L68 54" stroke="#2b2340" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      ) : null}
      <ellipse cx="48" cy="60" rx="4" ry="4.6" fill="#2b2340" />
      <ellipse cx="74" cy="60" rx="4" ry="4.6" fill="#2b2340" />
      <path d="M54 72 Q61 67 68 72" stroke="#2b2340" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
});

/** 별사탕(돈) 아이콘 */
export function CandyIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <polygon points={starPoints(12, 12.5, 10.5, 6, 8, -90)} fill="#ffb84d" stroke="#d98a10" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="9.5" cy="10" r="2" fill="#fff" opacity="0.7" />
    </svg>
  );
}

/** 별가루(귀환 재화) 아이콘 */
export function DustIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <polygon points={starPoints(12, 12, 10, 4, 4, -90)} fill="#b99bff" stroke="#7b55e0" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="19" cy="5" r="1.8" fill="#b99bff" />
      <circle cx="5" cy="19" r="1.4" fill="#b99bff" />
    </svg>
  );
}

export function SilhouetteSprite({ size = 44 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <polygon points={starPoints(50, 56, 40, 24, 5)} fill="currentColor" stroke="currentColor" strokeWidth="12" strokeLinejoin="round" opacity="0.35" />
      <text x="50" y="66" textAnchor="middle" fontSize="28" fontWeight="800" fill="currentColor" opacity="0.7">?</text>
    </svg>
  );
}

type IconName = 'up' | 'quest' | 'calendar' | 'home' | 'book' | 'pause' | 'trophy' | 'merge' | 'help';
export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const p = { stroke: 'currentColor', strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {name === 'up' && <path d="M12 19V6M6 11l6-6 6 6" {...p} />}
      {name === 'quest' && (
        <g {...p}>
          <rect x="5" y="3.5" width="14" height="17" rx="2.5" />
          <path d="M8.5 9l1.5 1.5 3-3M8.5 15h7" />
        </g>
      )}
      {name === 'calendar' && (
        <g {...p}>
          <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </g>
      )}
      {name === 'home' && <path d="M4 11.5L12 4l8 7.5M6.5 10v9.5h11V10" {...p} />}
      {name === 'book' && (
        <g {...p}>
          <path d="M4 5.5c3-1.3 5.5-1.3 8 .5 2.5-1.8 5-1.8 8-.5V19c-3-1.3-5.5-1.3-8 .5-2.5-1.8-5-1.8-8-.5z" />
          <path d="M12 6v13.5" />
        </g>
      )}
      {name === 'pause' && <path d="M9 6v12M15 6v12" {...p} strokeWidth={2.6} />}
      {name === 'trophy' && (
        <g {...p}>
          <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" />
        </g>
      )}
      {name === 'merge' && <path d="M6 5v4a5 5 0 0 0 5 5h1M18 5v4a5 5 0 0 1-5 5M12 14v6M9 17l3 3 3-3" {...p} />}
      {name === 'help' && (
        <g {...p}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6" />
          <circle cx="12" cy="17" r="0.4" fill="currentColor" />
        </g>
      )}
    </svg>
  );
}
