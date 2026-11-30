// 로고·관계 아이콘을 코드로 직접 그린 SVG(글자 없음). 100x100 판, 살구빛 바탕 + 코랄·민트 두 색.
import type { RelId } from './match';

export const CORAL = '#ff7a6b';
export const MINT = '#33c3a5';
const INK = '#3b2a2a';
const CREAM = '#fff6ec';
const S = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

const heart = (x: number, y: number, k: number, fill: string, extra = S) =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="M0 6 C-2 -2 -12 -2 -12 6 C-12 13 -4 18 0 22 C4 18 12 13 12 6 C12 -2 2 -2 0 6 Z" fill="${fill}" ${extra}/>`;
const sparkle = (x: number, y: number, s: number, c = '#ffd25a') =>
  `<path d="M${x} ${y - s} Q${x + s * 0.2} ${y - s * 0.2} ${x + s} ${y} Q${x + s * 0.2} ${y + s * 0.2} ${x} ${y + s} Q${x - s * 0.2} ${y + s * 0.2} ${x - s} ${y} Q${x - s * 0.2} ${y - s * 0.2} ${x} ${y - s} Z" fill="${c}"/>`;

function tile(inner: string, bg: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="28" fill="${bg}"/>${inner}</svg>`;
}

const REL_ART: Record<RelId, () => string> = {
  lover: () => tile(heart(40, 30, 1.6, CORAL) + heart(62, 40, 1.3, '#ffb3a8') + sparkle(80, 24, 5), '#ffe6e0'),
  friend: () =>
    tile(
      `<circle cx="36" cy="50" r="17" fill="#ffd25a" ${S}/><circle cx="64" cy="50" r="17" fill="${MINT}" ${S}/><circle cx="31" cy="47" r="2.2" fill="${INK}"/><circle cx="41" cy="47" r="2.2" fill="${INK}"/><path d="M31 55 Q36 59 41 55" fill="none" ${S}/><circle cx="59" cy="47" r="2.2" fill="${INK}"/><circle cx="69" cy="47" r="2.2" fill="${INK}"/><path d="M59 55 Q64 59 69 55" fill="none" ${S}/>${sparkle(50, 22, 5)}`,
      '#fff3cf',
    ),
  coworker: () =>
    tile(
      `<path d="M20 44 H44 V70 Q44 78 36 78 H28 Q20 78 20 70 Z" fill="#ffffff" ${S}/><path d="M44 50 Q52 50 52 57 Q52 64 44 64" fill="none" ${S}/><path d="M50 40 H74 V66 Q74 74 66 74 H58 Q50 74 50 66 Z" fill="${MINT}" ${S}/><path d="M74 46 Q82 46 82 53 Q82 60 74 60" fill="none" ${S}/><path d="M28 36 Q26 30 30 26 M36 36 Q34 30 38 26 M60 32 Q58 26 62 22" fill="none" stroke="#c9a89a" stroke-width="2.6" stroke-linecap="round"/>`,
      '#dff6ef',
    ),
  family: () =>
    tile(
      `<path d="M20 50 L50 24 L80 50" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 50 L50 24 L80 50" fill="none" stroke="${CORAL}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M28 48 V80 H72 V48" fill="${CREAM}" ${S}/>${heart(50, 54, 0.9, CORAL)}`,
      '#ffeedd',
    ),
  crush: () =>
    tile(
      `<rect x="20" y="34" width="60" height="40" rx="6" fill="#ffffff" ${S}/><path d="M20 38 L50 58 L80 38" fill="none" ${S}/>${heart(50, 50, 0.75, CORAL)}${sparkle(78, 24, 6)}${sparkle(24, 24, 4, '#ffb3a8')}`,
      '#f1e6ff',
    ),
};
export const relSvg = (id: RelId) => REL_ART[id]();
export const relUri = (id: RelId) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(relSvg(id))}`;

/** 로고: 두 색 점이 번갈아 놓인 획수 피라미드가 아래로 줄어들어 하트 하나가 된다(글자 없음) */
export function logoSvg(): string {
  const dots: string[] = [];
  const rows = [4, 3, 2];
  rows.forEach((n, ri) => {
    const y = 26 + ri * 15;
    const gap = 15;
    const x0 = 50 - ((n - 1) * gap) / 2;
    for (let i = 0; i < n; i++) {
      const fill = ri === 0 ? (i % 2 === 0 ? CORAL : MINT) : '#ffffff';
      dots.push(`<circle cx="${x0 + i * gap}" cy="${y}" r="6" fill="${fill}" ${S}/>`);
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9d6"/><stop offset="1" stop-color="#ffc7bd"/></linearGradient></defs><rect width="100" height="100" fill="url(#lg)"/><path d="M27.5 26 L50 60 L72.5 26" fill="none" stroke="#ffffff" stroke-width="2" opacity=".7"/>${dots.join('')}${heart(50, 66, 1.05, CORAL)}${sparkle(84, 16, 5)}${sparkle(16, 80, 4, '#ffffff')}</svg>`;
}
export const logoUri = () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg())}`;
