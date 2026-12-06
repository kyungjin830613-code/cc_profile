// 앱 안 그림(글자 없음). 로고(tools/logo.mjs)와 같은 핀 + 자동차 앞모습.
export function PinCar({ size = 96 }: { size?: number }) {
  return (
    <svg className="pincar" width={size} height={size * 1.12} viewBox="222 90 580 650" aria-hidden="true">
      <path d="M512 760C474 716 232 520 232 380a280 280 0 0 1 560 0C792 520 550 716 512 760z" fill="var(--accent)" />
      <circle cx="512" cy="380" r="196" fill="var(--card)" />
      <g transform="translate(0 -40)">
        <path d="M418 352q8-34 42-34h104q34 0 42 34l20 70H398z" fill="var(--car-dark)" />
        <path d="M440 360q4-16 22-16h100q18 0 22 16l12 50H428z" fill="var(--car-glass)" />
        <rect x="380" y="520" width="58" height="66" rx="18" fill="var(--car-wheel)" />
        <rect x="586" y="520" width="58" height="66" rx="18" fill="var(--car-wheel)" />
        <rect x="352" y="410" width="320" height="124" rx="40" fill="var(--car)" />
        <circle cx="410" cy="468" r="26" fill="#ffd25e" />
        <circle cx="614" cy="468" r="26" fill="#ffd25e" />
        <rect x="466" y="456" width="92" height="24" rx="12" fill="var(--car-glass)" />
      </g>
    </svg>
  );
}

/** 빈 화면 그림: 비어 있는 주차 칸 */
export function EmptyBay({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" aria-hidden="true">
      <rect x="4" y="4" width="64" height="64" rx="18" fill="var(--accent-weak)" />
      <path d="M20 54V20M52 54V20" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
      <path d="M28 54h16" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" strokeDasharray="4 5" />
      <circle cx="36" cy="32" r="7" fill="none" stroke="var(--accent)" strokeWidth="4" />
    </svg>
  );
}
