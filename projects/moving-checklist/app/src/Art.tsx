// 첫 화면 그림: 이삿짐 박스 두 개 + 새 집 + 체크 표시. 글자 없음(로고와 같은 그림 말).
export function BoxArt({ size = 168 }: { size?: number }) {
  return (
    <svg className="box-art" width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="이삿짐 상자와 새 집 그림">
      <circle cx="100" cy="100" r="92" fill="var(--art-bg)" />
      <path d="M118 52l34-26 34 26v40h-68z" fill="var(--art-house)" />
      <path d="M112 56l40-31 40 31" fill="none" stroke="var(--art-roof)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="143" y="68" width="18" height="24" rx="3" fill="var(--art-door)" />
      <rect x="38" y="96" width="74" height="62" rx="6" fill="#c98f55" />
      <path d="M38 96h74l-8-16H46z" fill="#e0ac72" />
      <rect x="68" y="96" width="14" height="62" fill="#e8c38f" />
      <rect x="96" y="112" width="70" height="46" rx="6" fill="#b9814a" />
      <rect x="124" y="112" width="14" height="46" fill="#dcb07a" />
      <circle cx="150" cy="148" r="22" fill="var(--accent)" />
      <path d="M139 148l8 8 14-16" fill="none" stroke="var(--on-accent)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
