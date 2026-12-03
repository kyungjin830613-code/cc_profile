// 작은 그림(SVG). 글자 없이 도형만.
import type { OfferId } from './lib/skills';

export function SkillIcon({ id, size = 44 }: { id: OfferId; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 48 48', 'aria-hidden': true } as const;
  const bg = (c: string) => <circle cx="24" cy="24" r="23" fill={c} />;
  switch (id) {
    case 'orb':
      return (
        <svg {...common}>
          {bg('#1f3a6e')}
          <path d="M24 8c4 6 11 10 11 19a11 11 0 0 1-22 0c0-6 4-8 6-12 1 3 3 4 4 4-1-4-1-8 1-11z" fill="#9ff0ff" />
          <circle cx="24" cy="29" r="5" fill="#fff" />
        </svg>
      );
    case 'gust':
      return (
        <svg {...common}>
          {bg('#26502f')}
          <g fill="none" stroke="#b8f28a" strokeWidth="3.5" strokeLinecap="round">
            <path d="M10 18h18a5 5 0 1 0-5-5" />
            <path d="M8 26h28a5 5 0 1 1-5 5" />
            <path d="M12 34h10" />
          </g>
        </svg>
      );
    case 'flies':
      return (
        <svg {...common}>
          {bg('#4a3f12')}
          <circle cx="24" cy="24" r="12" fill="none" stroke="#ffe06655" strokeWidth="2" strokeDasharray="3 4" />
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2 - 0.5;
            return <circle key={i} cx={24 + Math.cos(a) * 12} cy={24 + Math.sin(a) * 12} r="4.5" fill="#fff3a0" />;
          })}
          <circle cx="24" cy="24" r="3" fill="#9ff0ff" />
        </svg>
      );
    case 'lamp':
      return (
        <svg {...common}>
          {bg('#4a2230')}
          <path d="M24 7v6" stroke="#f6d9a8" strokeWidth="2" />
          <rect x="15" y="13" width="18" height="11" rx="4" fill="#3d6fd8" />
          <rect x="15" y="23" width="18" height="12" rx="4" fill="#e0453f" />
          <rect x="22" y="15" width="4" height="18" fill="#fff0b4" />
          <path d="M24 35v6" stroke="#e0453f" strokeWidth="2" />
        </svg>
      );
    case 'rope':
      return (
        <svg {...common}>
          {bg('#4d2a1c')}
          <path d="M7 16q17 12 34 0" fill="none" stroke="#e8d28c" strokeWidth="3" strokeDasharray="5 3" />
          <ellipse cx="15" cy="27" rx="3" ry="7" fill="#e8402f" />
          <ellipse cx="33" cy="27" rx="3" ry="7" fill="#e8402f" />
          <rect x="21" y="23" width="7" height="7" fill="#1e1b26" />
        </svg>
      );
    case 'needle':
      return (
        <svg {...common}>
          {bg('#1f4836')}
          <g stroke="#7be0a8" strokeWidth="3" strokeLinecap="round">
            {Array.from({ length: 8 }, (_, i) => {
              const a = (i / 8) * Math.PI * 2;
              return <line key={i} x1={24 + Math.cos(a) * 7} y1={24 + Math.sin(a) * 7} x2={24 + Math.cos(a) * 17} y2={24 + Math.sin(a) * 17} />;
            })}
          </g>
        </svg>
      );
    case 'moon':
      return (
        <svg {...common}>
          {bg('#272a52')}
          <path d="M16 6h16l-3 34h-10z" fill="#fff8d2" opacity=".35" />
          <circle cx="24" cy="18" r="10" fill="#fff3c4" />
          <circle cx="20" cy="16" r="2" fill="#e9dca5" />
          <circle cx="27" cy="21" r="1.6" fill="#e9dca5" />
        </svg>
      );
    case 'lid':
      return (
        <svg {...common}>
          {bg('#47301f')}
          <path d="M17 18c-7 3-7 17 0 21h14c7-4 7-18 0-21z" fill="#a0603a" />
          <ellipse cx="24" cy="17" rx="10" ry="3.5" fill="#6b3a22" />
          <ellipse cx="24" cy="13.5" rx="6" ry="2.6" fill="#7e4a2c" />
          <path d="M14 27q10 4 20 0" stroke="#5a2f19" strokeWidth="2" fill="none" />
        </svg>
      );
    case 'heal':
      return (
        <svg {...common}>
          {bg('#1f3e5c')}
          <path d="M24 9c5 8 10 13 10 19a10 10 0 0 1-20 0c0-6 5-11 10-19z" fill="#9ad0ff" />
          <path d="M20 29h8M24 25v8" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'power':
      return (
        <svg {...common}>
          {bg('#5a3412')}
          <path d="M24 9c3 6 9 9 9 17a9 9 0 0 1-18 0c0-4 3-7 5-10 0 3 2 4 3 4-1-4 0-8 1-11z" fill="#ffb74d" />
          <path d="M31 12l2-4 2 4 4 2-4 2-2 4-2-4-4-2z" fill="#fff3c4" />
        </svg>
      );
  }
}

export function PauseIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <rect x="5" y="4" width="5" height="16" rx="2" fill="currentColor" />
      <rect x="14" y="4" width="5" height="16" rx="2" fill="currentColor" />
    </svg>
  );
}

export function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      {on ? (
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M16 9a4 4 0 0 1 0 6" />
          <path d="M18.5 6.5a7.5 7.5 0 0 1 0 11" />
        </g>
      ) : (
        <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** 작은 장독(체력 막대 앞) */
export function JarIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d="M8 7c-5 2-5 11 0 14h8c5-3 5-12 0-14z" fill="#a0603a" />
      <ellipse cx="12" cy="6.5" rx="5" ry="2" fill="#6b3a22" />
    </svg>
  );
}

/** 반딧불(반딧불 막대 앞) */
export function FireflyIcon({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="13" r="8" fill="#ffe066" opacity=".35" />
      <ellipse cx="8" cy="9" rx="4" ry="2.5" fill="#fff" opacity=".7" transform="rotate(-30 8 9)" />
      <ellipse cx="16" cy="9" rx="4" ry="2.5" fill="#fff" opacity=".7" transform="rotate(30 16 9)" />
      <circle cx="12" cy="13" r="4" fill="#fff3a0" />
    </svg>
  );
}
