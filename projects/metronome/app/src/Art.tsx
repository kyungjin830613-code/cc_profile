// 앱 안 그림(글자 없음): 추가 흔들리는 메트로놈. 색은 CSS 변수를 따른다.
export function MetroArt({ size = 120 }: { size?: number }) {
  return (
    <svg className="metro-art" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <ellipse cx="60" cy="106" rx="38" ry="5" fill="var(--shadow)" />
      <path d="M46 14h28l18 88H28z" fill="var(--accent)" />
      <path d="M50 22h20l12 62H38z" fill="var(--accent-weak)" />
      <path d="M60 86L80 30" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
      <rect x="66" y="44" width="14" height="10" rx="3" transform="rotate(20 73 49)" fill="var(--gold)" />
      <rect x="26" y="98" width="68" height="8" rx="4" fill="var(--accent-ink)" />
    </svg>
  );
}
