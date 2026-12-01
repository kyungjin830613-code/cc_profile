// 분류 아이콘·빈 상태 그림·로고를 코드로 직접 그린다(SVG, 글자 없음). 팔레트는 categories.ts의 tile/ink 한 벌.
import { catById, type CatId } from './categories';

const W = '#ffffff';

/** 64x64 안에 들어가는 분류별 모양. c = 진한 선 색 */
function shape(id: CatId, c: string): string {
  const s = `stroke="${c}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
  switch (id) {
    case 'paper': // 접힌 상자
      return `<path d="M14 26 L32 18 L50 26 L50 46 L32 54 L14 46 Z" fill="${W}" ${s}/><path d="M14 26 L32 34 L50 26 M32 34 L32 54" fill="none" ${s}/><path d="M23 22 L41 30" fill="none" ${s} opacity=".5"/>`;
    case 'pack': // 우유팩
      return `<path d="M22 24 L27 14 L41 14 L46 24 L46 52 L22 52 Z" fill="${W}" ${s}/><path d="M22 24 L46 24 M27 14 L32 24" fill="none" ${s}/><rect x="27" y="32" width="14" height="12" rx="3" fill="${c}" opacity=".25"/>`;
    case 'plastic': // 페트병
      return `<rect x="27" y="10" width="10" height="6" rx="2" fill="${c}"/><path d="M27 16 L37 16 L37 20 C44 24 44 26 44 30 L44 52 C44 54 43 55 41 55 L23 55 C21 55 20 54 20 52 L20 30 C20 26 20 24 27 20 Z" fill="${W}" ${s}/><rect x="20" y="33" width="24" height="10" fill="${c}" opacity=".25"/>`;
    case 'vinyl': // 손잡이 봉투
      return `<path d="M16 22 L48 22 L45 54 L19 54 Z" fill="${W}" ${s}/><path d="M24 22 C24 12 40 12 40 22" fill="none" ${s}/><path d="M22 32 C30 36 36 30 42 34" fill="none" ${s} opacity=".45"/>`;
    case 'can': // 캔
      return `<ellipse cx="32" cy="16" rx="13" ry="4.5" fill="${W}" ${s}/><path d="M19 16 L19 48 C19 51 25 53 32 53 C39 53 45 51 45 48 L45 16" fill="${W}" ${s}/><path d="M19 24 C25 27 39 27 45 24 M19 42 C25 45 39 45 45 42" fill="none" ${s} opacity=".45"/><path d="M29 15 L35 15" ${s}/>`;
    case 'glass': // 목이 긴 병
      return `<rect x="28" y="8" width="8" height="6" rx="2" fill="${c}"/><path d="M28 14 L36 14 L36 24 C42 27 43 30 43 34 L43 53 C43 55 42 56 40 56 L24 56 C22 56 21 55 21 53 L21 34 C21 30 22 27 28 24 Z" fill="${W}" ${s}/><path d="M26 36 L26 48" ${s} opacity=".45"/>`;
    case 'styro': // 구멍 뚫린 블록
      return `<path d="M12 26 L32 18 L52 26 L52 44 L32 52 L12 44 Z" fill="${W}" ${s}/><path d="M12 26 L32 34 L52 26 M32 34 L32 52" fill="none" ${s}/><circle cx="20" cy="38" r="2" fill="${c}"/><circle cx="25" cy="42" r="2" fill="${c}"/><circle cx="40" cy="40" r="2" fill="${c}"/><circle cx="45" cy="36" r="2" fill="${c}"/><circle cx="32" cy="26" r="2" fill="${c}"/>`;
    case 'clothes': // 티셔츠
      return `<path d="M24 14 L18 16 L9 26 L16 33 L20 29 L20 52 L44 52 L44 29 L48 33 L55 26 L46 16 L40 14 C38 19 26 19 24 14 Z" fill="${W}" ${s}/>`;
    case 'food': // 사과 반쪽 + 잎
      return `<path d="M32 22 C22 14 12 22 14 34 C16 46 24 54 32 50 C40 54 48 46 50 34 C52 22 42 14 32 22 Z" fill="${W}" ${s}/><path d="M32 22 C32 16 34 12 37 10" fill="none" ${s}/><path d="M35 15 C40 9 47 11 47 11 C46 17 40 18 35 15 Z" fill="${c}" opacity=".5"/>`;
    case 'general': // 묶은 종량제 봉투
      return `<path d="M20 26 C14 34 14 50 22 54 L42 54 C50 50 50 34 44 26 Z" fill="${W}" ${s}/><path d="M26 26 L24 16 L32 22 L40 16 L38 26" fill="${W}" ${s}/><path d="M24 26 L40 26" ${s}/>`;
    case 'bulky': // 소파
      return `<rect x="16" y="20" width="32" height="18" rx="5" fill="${W}" ${s}/><rect x="10" y="30" width="44" height="16" rx="5" fill="${W}" ${s}/><path d="M16 46 L16 52 M48 46 L48 52" ${s}/><path d="M22 38 L42 38" ${s} opacity=".45"/>`;
    case 'special': // 건전지
      return `<rect x="17" y="20" width="30" height="34" rx="5" fill="${W}" ${s}/><rect x="26" y="13" width="12" height="7" rx="2" fill="${c}"/><path d="M34 26 L27 38 L33 38 L30 48 L38 34 L32 34 Z" fill="${c}" opacity=".8"/>`;
  }
}

/** 분류 아이콘 SVG 문자열. 바탕 원(tile) + 모양(ink) */
export function catIcon(id: CatId, opt: { bg?: boolean } = {}): string {
  const c = catById(id);
  const bg = opt.bg === false ? '' : `<circle cx="32" cy="32" r="32" fill="${c.tile}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">${bg}${shape(id, c.ink)}</svg>`;
}

export const svgUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** 빈 상태 그림: 돋보기 + 잎. 글자 없음 */
export function emptyArt(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" aria-hidden="true">
<ellipse cx="80" cy="108" rx="54" ry="6" fill="#dfe6ee"/>
<rect x="40" y="34" width="56" height="64" rx="10" fill="#e6f5d8" stroke="#4f8a24" stroke-width="3"/>
<path d="M52 50 L84 50 M52 62 L78 62 M52 74 L82 74" stroke="#4f8a24" stroke-width="3" stroke-linecap="round" opacity=".5"/>
<circle cx="104" cy="56" r="18" fill="#ffffff" stroke="#2f73c8" stroke-width="4"/>
<path d="M117 69 L132 84" stroke="#2f73c8" stroke-width="7" stroke-linecap="round"/>
<path d="M30 30 C30 18 42 12 50 14 C50 24 42 32 30 30 Z" fill="#9fd07a"/>
</svg>`;
}

/** 첫 사용 안내 그림 3장: 달력+통, 돋보기, 도장 */
export function introArt(step: number): string {
  if (step === 0)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160" aria-hidden="true">
<rect x="30" y="22" width="110" height="104" rx="14" fill="#ffffff" stroke="#2f73c8" stroke-width="4"/>
<rect x="30" y="22" width="110" height="26" rx="12" fill="#dcefff"/>
<path d="M58 14 L58 32 M112 14 L112 32" stroke="#2f73c8" stroke-width="6" stroke-linecap="round"/>
${[0, 1, 2, 3].map((i) => `<rect x="${44 + i * 22}" y="62" width="14" height="14" rx="4" fill="${i === 1 ? '#4f8a24' : '#e5ebf1'}"/>`).join('')}
${[0, 1, 2, 3].map((i) => `<rect x="${44 + i * 22}" y="88" width="14" height="14" rx="4" fill="${i === 2 ? '#2f73c8' : '#e5ebf1'}"/>`).join('')}
<g transform="translate(120 70)"><rect x="0" y="12" width="52" height="58" rx="8" fill="#e6f5d8" stroke="#4f8a24" stroke-width="4"/><rect x="-4" y="2" width="60" height="12" rx="5" fill="#4f8a24"/><path d="M16 26 L16 58 M26 26 L26 58 M36 26 L36 58" stroke="#4f8a24" stroke-width="3" stroke-linecap="round" opacity=".5"/></g>
</svg>`;
  if (step === 1)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160" aria-hidden="true">
<g transform="translate(18 40) scale(.9)">${shape('plastic', '#2f73c8').replace(/#ffffff/g, '#dcefff')}</g>
<g transform="translate(66 18) scale(.9)">${shape('pack', '#c4513f').replace(/#ffffff/g, '#fde4e1')}</g>
<g transform="translate(116 46) scale(.9)">${shape('can', '#55697f').replace(/#ffffff/g, '#e5ebf1')}</g>
<circle cx="104" cy="96" r="30" fill="#ffffffcc" stroke="#191f28" stroke-width="5"/>
<path d="M126 118 L150 142" stroke="#191f28" stroke-width="10" stroke-linecap="round"/>
</svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160" aria-hidden="true">
${[0, 1, 2, 3, 4, 5, 6].map((i) => `<circle cx="${28 + i * 24}" cy="70" r="10" fill="${i < 4 ? '#4f8a24' : '#ffffff'}" stroke="${i < 4 ? '#4f8a24' : '#cfd6de'}" stroke-width="3" ${i < 4 ? '' : 'stroke-dasharray="4 4"'}/>`).join('')}
${[0, 1, 2, 3].map((i) => `<path d="M${23 + i * 24} 70 L${27 + i * 24} 74 L${34 + i * 24} 66" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
<g transform="translate(70 92)"><rect x="0" y="0" width="60" height="44" rx="10" fill="#fff6c9" stroke="#9a7a00" stroke-width="4"/><path d="M14 22 L26 32 L46 12" fill="none" stroke="#9a7a00" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
</svg>`;
}

/** 내놓았어요 도장(체크 표시) */
export function stampArt(color = '#4f8a24'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="${color}"/><path d="M11 20 L17 26 L29 13" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/** 로고: 초록 바탕 + 흰 재활용 통 + 달력 체크. 글자 없음 */
export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc95a"/><stop offset="1" stop-color="#3f8f2a"/></linearGradient></defs>
<rect width="1024" height="1024" fill="url(#g)"/>
<g transform="translate(262 236)">
<rect x="-18" y="40" width="536" height="70" rx="35" fill="#ffffff"/>
<rect x="190" y="0" width="120" height="56" rx="24" fill="#ffffff"/>
<path d="M20 130 L480 130 L440 560 C436 586 418 600 392 600 L108 600 C82 600 64 586 60 560 Z" fill="#ffffff"/>
<path d="M170 210 L190 520 M250 210 L250 520 M330 210 L310 520" stroke="#cfe8c2" stroke-width="34" stroke-linecap="round"/>
</g>
<circle cx="706" cy="706" r="150" fill="#ffd25a" stroke="#ffffff" stroke-width="28"/>
<path d="M640 706 L690 756 L776 664" fill="none" stroke="#ffffff" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}
