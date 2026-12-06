// 그림: 소모품 아이콘(코드로 그린 선 그림, 글자·이모지 없음), 진행 고리, 빈 화면 그림.
import type { ReactElement, ReactNode } from 'react';
import type { IconKey } from './lib/catalog';

const P: Record<IconKey, ReactElement> = {
  // 정수기: 몸통 + 꼭지 + 물방울
  purifier: (
    <>
      <rect x="6" y="2.8" width="12" height="18.4" rx="2.6" />
      <path d="M6 9h12" />
      <path d="M10 12.2h4v2.2" />
      <path d="M12 17.2c-.9 1.1-1.4 1.8-1.4 2.4a1.4 1.4 0 0 0 2.8 0c0-.6-.5-1.3-1.4-2.4z" />
    </>
  ),
  // 공기청정기: 세로 몸통 + 바람 선
  air: (
    <>
      <rect x="6.5" y="2.8" width="11" height="18.4" rx="3" />
      <path d="M9.5 8.5h5M9.5 12h5M9.5 15.5h5" />
      <circle cx="12" cy="5.6" r=".6" />
    </>
  ),
  // 에어컨: 벽걸이 + 바람
  aircon: (
    <>
      <rect x="2.8" y="4.5" width="18.4" height="8" rx="2.2" />
      <path d="M6 10h12" />
      <path d="M8 15.5c0 1.5-1 2-1 3.5M12 15.5v4M16 15.5c0 1.5 1 2 1 3.5" />
    </>
  ),
  // 가습기: 둥근 몸통 + 김
  humidifier: (
    <>
      <path d="M7 11.5h10l-1 9.7H8z" />
      <path d="M9.5 11.5V9.8a2.5 2.5 0 0 1 5 0v1.7" />
      <path d="M10.5 6.5c0-1.3 1-1.6 1-3M13.5 6.5c0-1.3 1-1.6 1-3" />
    </>
  ),
  // 칫솔
  toothbrush: (
    <>
      <path d="M5 19.5 15 9.5" />
      <path d="M14 6.2l3.8 3.8 3-3a2.7 2.7 0 0 0-3.8-3.8z" />
      <path d="M15.6 4.6l3.8 3.8M17.2 3.2l2.2 2.2" />
    </>
  ),
  // 수세미: 둥근 사각 + 격자
  sponge: (
    <>
      <rect x="3.5" y="7" width="17" height="10" rx="3.2" />
      <path d="M3.5 11h17" />
      <path d="M8 13.6h.01M12 13.6h.01M16 13.6h.01M10 15.4h.01M14 15.4h.01" />
    </>
  ),
  // 샤워기: 헤드 + 물줄기
  shower: (
    <>
      <path d="M4 20.5V9a5 5 0 0 1 5-5h1.5" />
      <path d="M10.5 4h4.5a4 4 0 0 1 4 4H10.5z" />
      <path d="M12 11v1.4M15 11v1.4M18 11v1.4M13.5 14.5v1.4M16.5 14.5v1.4" />
    </>
  ),
  // 보일러: 상자 + 불꽃
  boiler: (
    <>
      <rect x="5" y="2.8" width="14" height="15.5" rx="2.4" />
      <path d="M12 7c1.8 1.6 2.6 2.8 2.6 4.2a2.6 2.6 0 0 1-5.2 0c0-1 .5-1.8 1.2-2.5.2.8.6 1.2 1.1 1.3C11.6 9 11.7 8 12 7z" />
      <path d="M8.5 18.3v2.9M15.5 18.3v2.9" />
    </>
  ),
  // 화재감지기: 천장 원반 + 신호
  smoke: (
    <>
      <path d="M4 5h16" />
      <path d="M6 5.5a6 3.5 0 0 0 12 0" />
      <circle cx="12" cy="7" r=".7" />
      <path d="M8.5 13.5a5 5 0 0 0 7 0M6.3 16.3a8.2 8.2 0 0 0 11.4 0" />
    </>
  ),
  // 냉장고
  fridge: (
    <>
      <rect x="6" y="2.8" width="12" height="18.4" rx="2.2" />
      <path d="M6 10h12M9 6v1.8M9 12.8v3" />
    </>
  ),
  // 침구: 이불 접힘
  bedding: (
    <>
      <path d="M3 8.5h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M3 12.5h18" />
      <path d="M7 8.5V6.5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 17 6.5v2" />
    </>
  ),
  // 매트리스 뒤집기: 판 + 둥근 화살표
  mattress: (
    <>
      <rect x="3" y="13" width="18" height="5.5" rx="1.8" />
      <path d="M7 9.5a5.5 5.5 0 0 1 10 0" />
      <path d="M17.6 6.3 17 9.6l-3.2-.8" />
    </>
  ),
  // 세탁기
  washer: (
    <>
      <rect x="4.5" y="2.8" width="15" height="18.4" rx="2.4" />
      <path d="M4.5 7h15" />
      <circle cx="12" cy="14" r="4.2" />
      <path d="M9.6 14.6c1 .8 1.8-.6 2.8 0s1.6.8 2-.2" />
    </>
  ),
  // 안경
  glasses: (
    <>
      <circle cx="7" cy="13.5" r="3.6" />
      <circle cx="17" cy="13.5" r="3.6" />
      <path d="M10.6 13c.9-.8 1.9-.8 2.8 0M3.4 12.5 2.5 9M20.6 12.5l.9-3.5" />
    </>
  ),
  // 주방 후드
  hood: (
    <>
      <path d="M9.5 3h5v5.5" />
      <path d="M9.5 3v5.5L3.5 14h17l-6-5.5" />
      <path d="M7 17.5h10M9 20.5h6" />
    </>
  ),
  // 청소기
  vacuum: (
    <>
      <path d="M14 3.5 9.5 17" />
      <path d="M5.5 17.5h8a2 2 0 0 1 2 2v1H3.5v-1a2 2 0 0 1 2-2z" />
      <path d="M13 3.5h3" />
      <rect x="15" y="8" width="5" height="8" rx="2.2" />
    </>
  ),
  // 수건: 걸린 수건
  towel: (
    <>
      <path d="M3.5 5h17" />
      <path d="M6.5 5v13a1.8 1.8 0 0 0 1.8 1.8h7.4a1.8 1.8 0 0 0 1.8-1.8V5" />
      <path d="M6.5 15h11M6.5 17h11" />
    </>
  ),
  // 배수구: 원 + 구멍
  drain: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M8 12h8M12 8v8M9.2 9.2l5.6 5.6M14.8 9.2l-5.6 5.6" />
    </>
  ),
  // 도마
  board: (
    <>
      <rect x="3.5" y="6.5" width="14" height="12" rx="2.4" />
      <path d="M17.5 12.5h2.2a1.3 1.3 0 0 0 0-2.6h-2.2" />
      <circle cx="14.3" cy="9.6" r=".7" />
    </>
  ),
  // 베개
  pillow: (
    <>
      <path d="M4.5 7.5c5-2.2 10-2.2 15 0 .9 3 .9 6 0 9-5 2.2-10 2.2-15 0-.9-3-.9-6 0-9z" />
      <path d="M8 12h8" />
    </>
  ),
  // 기타: 상자
  box: (
    <>
      <path d="M3.5 8 12 3.8 20.5 8v8.2L12 20.5 3.5 16.2z" />
      <path d="M3.5 8 12 12.2 20.5 8M12 12.2v8.3" />
    </>
  ),
};

export function ItemIcon({ icon, size = 24 }: { icon: IconKey; size?: number }) {
  return (
    <svg className="ic" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      {P[icon]}
    </svg>
  );
}

/** 주기를 얼마나 썼는지 고리(아이콘을 감싼다) */
export function UseRing({ ratio, tone, size = 52, children }: { ratio: number; tone: 'now' | 'soon' | 'ok'; size?: number; children?: ReactNode }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, ratio));
  return (
    <span className={`use-ring ${tone}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 50 50" width={size} height={size} aria-hidden="true">
        <circle cx="25" cy="25" r={r} fill="none" stroke="var(--track)" strokeWidth="4" />
        <circle
          className="use-fill"
          cx="25"
          cy="25"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${c * v} ${c}`}
          transform="rotate(-90 25 25)"
          opacity={v ? 1 : 0}
        />
      </svg>
      <span className="use-ic">{children}</span>
    </span>
  );
}

/** 빈 화면·첫 화면 그림: 달력 + 물방울 필터(로고와 같은 그림 말) */
export function CalendarDrop({ size = 96 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
      <rect x="14" y="22" width="78" height="78" rx="16" fill="var(--card)" stroke="var(--accent)" strokeWidth="4" />
      <path d="M14 38a16 16 0 0 1 16-16h46a16 16 0 0 1 16 16v6H14z" fill="var(--accent)" />
      <rect x="32" y="14" width="7" height="18" rx="3.5" fill="var(--accent-ink)" />
      <rect x="67" y="14" width="7" height="18" rx="3.5" fill="var(--accent-ink)" />
      <g fill="var(--accent-weak2)">
        <rect x="26" y="54" width="12" height="10" rx="3" />
        <rect x="47" y="54" width="12" height="10" rx="3" />
        <rect x="26" y="74" width="12" height="10" rx="3" />
      </g>
      <path d="M90 58c-9 10.5-14 17-14 23a14 14 0 0 0 28 0c0-6-5-12.5-14-23z" fill="var(--drop)" stroke="var(--card)" strokeWidth="4" />
      <path d="M84 82a6 6 0 0 0 6 6" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".85" />
    </svg>
  );
}

export function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5.5 12.5l4 4 9-9.5" />
    </svg>
  );
}

export function Plus() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CalIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  );
}

export function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" />
      <path d="M5 12.5v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}
