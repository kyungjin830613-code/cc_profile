// 그림: 진행 고리, 달력+체크 그림(로고와 같은 그림 말, 글자 없음).

export function Ring({ done, total, size = 112 }: { done: number; total: number; size?: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const ratio = total ? Math.min(1, done / total) : 0;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`할 일 ${total}개 중 ${done}개 확인`}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--ring-track)" strokeWidth="11" />
        <circle
          className="ring-fill"
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={`${c * ratio} ${c}`}
          transform="rotate(-90 50 50)"
          opacity={ratio ? 1 : 0}
        />
      </svg>
      <span className="ring-num" aria-hidden="true">
        <b>{done}</b>/{total}
      </span>
    </div>
  );
}

/** 체크 표시(체크 상자 안) */
export function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 12.5l4 4 8-9" />
    </svg>
  );
}

/** 계산기 아이콘: 저울(원천징수 비교) */
export function ScaleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="tool-ic">
      <rect x="22.5" y="8" width="3" height="30" rx="1.5" fill="var(--accent)" />
      <rect x="10" y="12" width="28" height="3" rx="1.5" fill="var(--accent)" />
      <path d="M6 26l6-11 6 11z" fill="var(--accent-weak2)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M30 26l6-11 6 11z" fill="var(--accent-weak2)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      <rect x="15" y="38" width="18" height="4" rx="2" fill="var(--accent)" />
    </svg>
  );
}

/** 계산기 아이콘: 카드와 문턱 선 */
export function CardIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="tool-ic">
      <rect x="6" y="12" width="32" height="22" rx="4" fill="var(--accent-weak2)" stroke="var(--accent)" strokeWidth="2" />
      <rect x="6" y="17" width="32" height="4" fill="var(--accent)" />
      <path d="M42 8v32" stroke="var(--gold)" strokeWidth="3" strokeDasharray="4 3" strokeLinecap="round" />
    </svg>
  );
}

/** 공유 카드 자리 그림 */
export function CalendarArt({ size = 88 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="체크 표시가 있는 달력 그림">
      <rect x="14" y="20" width="72" height="66" rx="12" fill="var(--card)" stroke="var(--accent)" strokeWidth="4" />
      <path d="M14 34a12 12 0 0 1 12-14h48a12 12 0 0 1 12 14z" fill="var(--accent)" />
      <rect x="30" y="12" width="7" height="16" rx="3.5" fill="var(--accent-ink)" />
      <rect x="63" y="12" width="7" height="16" rx="3.5" fill="var(--accent-ink)" />
      <path d="M33 58l11 11 22-23" fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
