// 그림은 모두 코드로 그린다(사진·글자 없음). 동물 얼굴은 모양(귀·무늬)으로 구별되게, 바탕색은 식구 색.
import { COLOR_HEX, type Animal, type Color } from './lib/model';

const INK = '#2b2622';

function Face({ animal }: { animal: Animal }) {
  switch (animal) {
    case 'cat':
      return (
        <g>
          <path d="M27 40 L31 17 L46 31 Z M73 40 L69 17 L54 31 Z" fill="#fffaf2" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="50" cy="55" r="25" fill="#fffaf2" stroke={INK} strokeWidth="3" />
          <circle cx="41" cy="52" r="3.4" fill={INK} />
          <circle cx="59" cy="52" r="3.4" fill={INK} />
          <path d="M47 60 h6 l-3 3z" fill="#e58a8a" />
          <path d="M28 58 h10 M28 64 l10 -2 M72 58 h-10 M72 64 l-10 -2" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'dog':
      return (
        <g>
          <circle cx="50" cy="53" r="25" fill="#f2cf9a" stroke={INK} strokeWidth="3" />
          <path d="M28 36 C18 40 18 62 26 66 C32 62 32 46 34 40 Z M72 36 C82 40 82 62 74 66 C68 62 68 46 66 40 Z" fill="#9b6a3c" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="42" cy="50" r="3.4" fill={INK} />
          <circle cx="58" cy="50" r="3.4" fill={INK} />
          <ellipse cx="50" cy="61" rx="9" ry="7" fill="#fff6e6" />
          <ellipse cx="50" cy="58" rx="4" ry="3" fill={INK} />
        </g>
      );
    case 'rabbit':
      return (
        <g>
          <ellipse cx="40" cy="25" rx="6.5" ry="17" fill="#ffffff" stroke={INK} strokeWidth="3" />
          <ellipse cx="60" cy="25" rx="6.5" ry="17" fill="#ffffff" stroke={INK} strokeWidth="3" />
          <ellipse cx="40" cy="26" rx="2.6" ry="10" fill="#f2a7b8" />
          <ellipse cx="60" cy="26" rx="2.6" ry="10" fill="#f2a7b8" />
          <circle cx="50" cy="58" r="23" fill="#ffffff" stroke={INK} strokeWidth="3" />
          <circle cx="42" cy="56" r="3.2" fill={INK} />
          <circle cx="58" cy="56" r="3.2" fill={INK} />
          <path d="M46 63 q4 4 8 0" stroke={INK} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <circle cx="36" cy="64" r="3.5" fill="#f7b6c4" opacity="0.8" />
          <circle cx="64" cy="64" r="3.5" fill="#f7b6c4" opacity="0.8" />
        </g>
      );
    case 'bear':
      return (
        <g>
          <circle cx="31" cy="34" r="9" fill="#b07a4c" stroke={INK} strokeWidth="3" />
          <circle cx="69" cy="34" r="9" fill="#b07a4c" stroke={INK} strokeWidth="3" />
          <circle cx="50" cy="55" r="25" fill="#b07a4c" stroke={INK} strokeWidth="3" />
          <ellipse cx="50" cy="63" rx="11" ry="8" fill="#ecd2b0" />
          <circle cx="41" cy="51" r="3.4" fill={INK} />
          <circle cx="59" cy="51" r="3.4" fill={INK} />
          <ellipse cx="50" cy="60" rx="4" ry="3" fill={INK} />
        </g>
      );
    case 'fox':
      return (
        <g>
          <path d="M26 44 L28 16 L46 32 Z M74 44 L72 16 L54 32 Z" fill="#e8742c" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M24 46 C26 30 74 30 76 46 C76 64 60 78 50 80 C40 78 24 64 24 46 Z" fill="#e8742c" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M26 52 C36 54 44 62 50 79 C56 62 64 54 74 52 C70 68 58 78 50 80 C42 78 30 68 26 52 Z" fill="#fff6ea" />
          <circle cx="40" cy="50" r="3.2" fill={INK} />
          <circle cx="60" cy="50" r="3.2" fill={INK} />
          <circle cx="50" cy="72" r="3.4" fill={INK} />
        </g>
      );
    case 'penguin':
      return (
        <g>
          <circle cx="50" cy="52" r="27" fill="#2f3640" stroke={INK} strokeWidth="3" />
          <path d="M50 40 C38 32 28 44 32 58 C34 70 44 76 50 76 C56 76 66 70 68 58 C72 44 62 32 50 40 Z" fill="#ffffff" />
          <circle cx="42" cy="52" r="3.2" fill={INK} />
          <circle cx="58" cy="52" r="3.2" fill={INK} />
          <path d="M44 60 L56 60 L50 67 Z" fill="#f5a623" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      );
    case 'chick':
      return (
        <g>
          <path d="M46 26 q4 -10 8 0 q4 -6 6 2" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <circle cx="50" cy="54" r="26" fill="#ffd84d" stroke={INK} strokeWidth="3" />
          <circle cx="41" cy="50" r="3.4" fill={INK} />
          <circle cx="59" cy="50" r="3.4" fill={INK} />
          <path d="M43 59 L57 59 L50 67 Z" fill="#f28c28" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="35" cy="60" r="3.6" fill="#f6a7a7" opacity="0.8" />
          <circle cx="65" cy="60" r="3.6" fill="#f6a7a7" opacity="0.8" />
        </g>
      );
    case 'panda':
      return (
        <g>
          <circle cx="30" cy="33" r="9" fill="#2b2b2b" />
          <circle cx="70" cy="33" r="9" fill="#2b2b2b" />
          <circle cx="50" cy="55" r="25" fill="#ffffff" stroke={INK} strokeWidth="3" />
          <ellipse cx="40" cy="52" rx="6.5" ry="8" fill="#2b2b2b" transform="rotate(-20 40 52)" />
          <ellipse cx="60" cy="52" rx="6.5" ry="8" fill="#2b2b2b" transform="rotate(20 60 52)" />
          <circle cx="41" cy="51" r="2.2" fill="#ffffff" />
          <circle cx="59" cy="51" r="2.2" fill="#ffffff" />
          <ellipse cx="50" cy="63" rx="4" ry="3" fill="#2b2b2b" />
        </g>
      );
  }
}

/** 식구 얼굴(동물). 이름은 늘 옆에 따로 적으므로 그림 자체는 읽지 않게 숨긴다 */
export function Avatar({ animal, color, size = 40 }: { animal: Animal; color: Color; size?: number }) {
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="49" fill={COLOR_HEX[color]} />
      <circle cx="50" cy="50" r="47.5" fill="none" stroke="rgba(0,0,0,.18)" strokeWidth="3" />
      <Face animal={animal} />
    </svg>
  );
}

/** 무게 점(●○○) — 글자로도 '가벼움·보통·힘듦'을 같이 적는다 */
export function Dots({ n }: { n: number }) {
  return (
    <span className="dots" aria-hidden="true">
      {[1, 2, 3].map((i) => (
        <i key={i} className={i <= n ? 'on' : ''} />
      ))}
    </span>
  );
}

export function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 12.5l4 4 8-9" />
    </svg>
  );
}

/** 첫 화면·빈 화면 그림: 지붕 아래 동물 셋과 돌아가는 화살표 */
export function HouseArt({ size = 150 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 200 160" aria-hidden="true" className="house-art">
      <ellipse cx="100" cy="150" rx="86" ry="8" fill="var(--shadow)" />
      <path d="M30 70 L100 18 L170 70" fill="none" stroke="var(--accent)" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="44" y="66" width="112" height="80" rx="14" fill="var(--card)" stroke="var(--accent)" strokeWidth="6" />
      <g transform="translate(54 92) scale(0.3)">
        <circle cx="50" cy="50" r="49" fill="#e69f00" />
        <Face animal="cat" />
      </g>
      <g transform="translate(85 86) scale(0.32)">
        <circle cx="50" cy="50" r="49" fill="#56b4e9" />
        <Face animal="bear" />
      </g>
      <g transform="translate(117 92) scale(0.3)">
        <circle cx="50" cy="50" r="49" fill="#009e73" />
        <Face animal="dog" />
      </g>
      <g fill="none" stroke="var(--sun)" strokeWidth="6" strokeLinecap="round">
        <path d="M160 24 a18 18 0 0 1 22 22" />
        <path d="M184 46 l-2 -10 M184 46 l-10 -1" />
      </g>
    </svg>
  );
}

/** 나눔 화살표(다시 나누기) */
export function ShuffleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8" />
      <path d="M4 3v5h5" />
      <path d="M4 13a8 8 0 0 0 14.3 4.9L20 16" />
      <path d="M20 21v-5h-5" />
    </svg>
  );
}

export function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <path d="M16 6h5M16 10h5M18 14h3" />
    </svg>
  );
}
