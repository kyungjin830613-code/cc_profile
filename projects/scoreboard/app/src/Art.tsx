// 종목 그림(글자 없음). 색은 CSS 변수(currentColor)를 따른다.
import type { SportId } from './lib/score';

export function SportIcon({ id }: { id: SportId }) {
  return (
    <svg className="sport-icon" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      {id === 'badminton' && (
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          <circle cx="20" cy="31" r="5" fill="currentColor" />
          <path d="M16 27L9 8h22l-7 19M14 8l3 19M26 8l-3 19M20 8v19M11 15h18" />
        </g>
      )}
      {id === 'tabletennis' && (
        <g>
          <circle cx="17" cy="17" r="11" fill="currentColor" />
          <path d="M24 24l9 9" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <circle cx="32" cy="10" r="4" fill="none" stroke="currentColor" strokeWidth="2.4" />
        </g>
      )}
      {id === 'volleyball' && (
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="20" cy="20" r="14" />
          <path d="M20 6c-2 8 0 14 6 18M34 20c-8-3-14-1-18 5M9 29c6-5 8-11 6-19" />
        </g>
      )}
      {id === 'custom' && (
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M8 12h24M8 20h24M8 28h24" />
          <circle cx="15" cy="12" r="3.5" fill="currentColor" />
          <circle cx="27" cy="20" r="3.5" fill="currentColor" />
          <circle cx="12" cy="28" r="3.5" fill="currentColor" />
        </g>
      )}
    </svg>
  );
}
