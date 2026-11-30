// 코너 아이콘·장바구니 그림을 코드로 직접 그린 SVG(글자 없음, 상표·마트 로고 없음). 100x100 판, 굵은 테두리의 납작한 그림체
import type { CornerId } from './dict';

export type ArtKind = CornerId | 'cart' | 'memo' | 'coin' | 'family' | 'party' | 'basket';
export const ART_KINDS: ArtKind[] = ['fruit', 'veg', 'meat', 'fish', 'dairy', 'processed', 'grain', 'sauce', 'snack', 'drink', 'frozen', 'living', 'etc', 'cart', 'memo', 'coin', 'family', 'party', 'basket'];

const INK = '#2b2f38';
const S = `stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"`;
const T = `stroke="${INK}" stroke-width="2.4" stroke-linecap="round" fill="none"`;
/** 굵기·색을 바꾼 테두리(속성이 겹치지 않게) */
const Sw = (w: number) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const Tc = (color: string, w = 2.4) => `stroke="${color}" stroke-width="${w}" stroke-linecap="round" fill="none"`;
const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inner}</svg>`;

const ART: Record<ArtKind, string> = {
  // 사과
  fruit: `<path d="M50 30 Q30 18 20 36 Q10 58 26 78 Q38 92 50 84 Q62 92 74 78 Q90 58 80 36 Q70 18 50 30 Z" fill="#ff7a85" ${S}/><path d="M50 30 Q50 18 56 10" ${Tc(INK, 3.4)}/><path d="M54 20 Q66 8 78 16 Q68 28 54 20 Z" fill="#5fc98a" ${S}/><path d="M30 46 Q32 38 38 36" ${Tc('#fff')} opacity=".8"/>`,
  // 당근
  veg: `<path d="M30 40 L66 34 Q74 36 72 44 L40 86 Q34 90 32 84 Z" fill="#ff9f43" ${S}/><path d="M42 52 L52 54 M38 64 L46 66" ${T}/><path d="M66 36 Q66 18 58 10 M68 36 Q78 22 90 22 M70 38 Q86 38 92 46" fill="none" stroke="#3fae6a" stroke-width="7" stroke-linecap="round"/><path d="M66 36 Q66 18 58 10 M68 36 Q78 22 90 22 M70 38 Q86 38 92 46" ${T}/>`,
  // 고기 다리
  meat: `<path d="M58 18 Q86 14 86 42 Q86 66 60 66 L44 70 Q30 56 34 40 Q38 22 58 18 Z" fill="#e86a5a" ${S}/><path d="M54 32 Q66 28 72 38" ${Tc('#fff')} opacity=".7"/><path d="M44 66 L28 82" stroke="#f3ead8" stroke-width="10" stroke-linecap="round"/><path d="M44 66 L28 82" ${T}/><circle cx="22" cy="80" r="7" fill="#f3ead8" ${S}/><circle cx="30" cy="88" r="7" fill="#f3ead8" ${S}/>`,
  // 물고기
  fish: `<path d="M14 50 Q34 24 62 30 Q76 34 84 50 Q76 66 62 70 Q34 76 14 50 Z" fill="#5aa9e8" ${S}/><path d="M84 50 L96 36 V64 Z" fill="#5aa9e8" ${S}/><circle cx="30" cy="46" r="4" fill="${INK}"/><path d="M48 38 Q54 50 48 62 M60 38 Q66 50 60 62" ${T} opacity=".6"/>`,
  // 우유갑
  dairy: `<path d="M30 34 L40 16 H60 L70 34 V88 H30 Z" fill="#fff" ${S}/><path d="M30 34 H70" ${S}/><path d="M40 16 L50 34 L60 16" fill="none" ${S}/><rect x="30" y="52" width="40" height="22" fill="#8cc4ff" ${S}/><circle cx="50" cy="63" r="5" fill="#fff" ${S}/>`,
  // 통조림
  processed: `<rect x="22" y="24" width="56" height="62" rx="8" fill="#c08bdb" ${S}/><ellipse cx="50" cy="24" rx="28" ry="9" fill="#e5d0f0" ${S}/><path d="M22 44 H78 M22 66 H78" ${T}/><rect x="36" y="49" width="28" height="12" rx="6" fill="#fff" ${S}/>`,
  // 밥그릇
  grain: `<path d="M24 48 Q24 30 50 28 Q76 30 76 48 Z" fill="#fff" ${S}/><path d="M38 40 l3 -2 M52 36 l3 2 M62 42 l2 -2 M46 44 l2 2" ${T}/><path d="M14 48 H86 Q84 76 62 82 H38 Q16 76 14 48 Z" fill="#d9a066" ${S}/><path d="M36 82 V90 H64 V82" fill="#d9a066" ${S}/>`,
  // 양념병
  sauce: `<rect x="40" y="8" width="20" height="14" rx="4" fill="#d9534f" ${S}/><path d="M42 22 H58 V32 Q72 38 72 52 V86 Q72 90 68 90 H32 Q28 90 28 86 V52 Q28 38 42 32 Z" fill="#8a4b2a" ${S}/><rect x="34" y="54" width="32" height="22" rx="5" fill="#ffd35c" ${S}/>`,
  // 사탕
  snack: `<circle cx="50" cy="50" r="20" fill="#f59e42" ${S}/><path d="M30 50 L12 36 V64 Z M70 50 L88 36 V64 Z" fill="#ffd35c" ${S}/><path d="M40 40 Q50 50 44 62 M54 38 Q62 50 56 62" ${Tc('#fff')}/>`,
  // 컵과 빨대
  drink: `<path d="M26 32 H74 L68 88 H32 Z" fill="#4cc3c9" ${S}/><path d="M28 48 H72" ${T} opacity=".6"/><path d="M56 32 L64 10 H78" fill="none" ${S}/><circle cx="42" cy="62" r="4" fill="#fff"/><circle cx="54" cy="72" r="3" fill="#fff"/>`,
  // 얼음 결정
  frozen: `<rect x="14" y="14" width="72" height="72" rx="18" fill="#cfe3ff" ${S}/><path d="M50 26 V74 M29 38 L71 62 M71 38 L29 62" stroke="#3d7be0" stroke-width="5" stroke-linecap="round"/><path d="M44 30 L50 36 L56 30 M44 70 L50 64 L56 70" fill="none" stroke="#3d7be0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  // 두루마리 휴지
  living: `<path d="M26 30 H66 V82 H26 Z" fill="#f4f6f8" ${S}/><ellipse cx="26" cy="56" rx="12" ry="26" fill="#ffffff" ${S}/><ellipse cx="26" cy="56" rx="4" ry="9" fill="#9aa5b1" ${S}/><path d="M66 30 Q80 30 80 56 Q80 82 66 82" fill="#f4f6f8" ${S}/><path d="M72 70 L90 88 H62 Z" fill="#fff" ${S}/>`,
  etc: `<rect x="16" y="16" width="30" height="30" rx="9" fill="#c7d2fe" ${S}/><rect x="54" y="16" width="30" height="30" rx="9" fill="#fecaca" ${S}/><rect x="16" y="54" width="30" height="30" rx="9" fill="#bbf7d0" ${S}/><rect x="54" y="54" width="30" height="30" rx="9" fill="#fde68a" ${S}/>`,
  // 장바구니 카트(채소·우유·빵이 담긴)
  cart: `<path d="M50 40 V18 Q50 12 56 14 L62 40" fill="#5fc98a" ${S}/><rect x="30" y="20" width="18" height="24" rx="3" fill="#fff" ${S}/><path d="M30 26 L39 18 L48 26" fill="#8cc4ff" ${S}/><circle cx="70" cy="34" r="10" fill="#ff7a85" ${S}/><path d="M6 14 H18 L28 66 H80 L90 32 H22" fill="none" ${Sw(4.5)}/><path d="M24 40 H86 L80 62 H28 Z" fill="#3182f6" ${S}/><path d="M36 42 V60 M50 42 V60 M64 42 V60 M76 42 V60" stroke="#ffffff" stroke-width="2.4" opacity=".7"/><circle cx="34" cy="82" r="7" fill="#fff" ${S}/><circle cx="74" cy="82" r="7" fill="#fff" ${S}/>`,
  // 메모지(줄과 체크)
  memo: `<rect x="18" y="12" width="64" height="78" rx="8" fill="#fff6d6" ${S}/><rect x="36" y="6" width="28" height="12" rx="4" fill="#ffc35c" ${S}/><path d="M28 34 l4 4 l8 -8 M28 54 l4 4 l8 -8" fill="none" stroke="#3182f6" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M48 35 H72 M48 55 H72 M48 75 H72" ${T}/><rect x="28" y="70" width="11" height="11" rx="3" fill="none" ${Sw(2.6)}/>`,
  coin: `<ellipse cx="50" cy="66" rx="34" ry="14" fill="#f0b429" ${S}/><path d="M16 50 V66 M84 50 V66" ${S}/><ellipse cx="50" cy="50" rx="34" ry="14" fill="#ffd35c" ${S}/><ellipse cx="50" cy="50" rx="18" ry="6" fill="none" stroke="${INK}" stroke-width="2.4" opacity=".45"/>`,
  // 가족(두 사람 + 메모 말풍선)
  family: `<circle cx="32" cy="44" r="11" fill="#ffd0a8" ${S}/><circle cx="62" cy="50" r="9" fill="#ffd0a8" ${S}/><path d="M12 90 Q12 62 32 62 Q52 62 52 90 Z" fill="#8cc4ff" ${S}/><path d="M46 90 Q46 66 62 66 Q78 66 78 90 Z" fill="#5fc98a" ${S}/><rect x="56" y="8" width="36" height="26" rx="7" fill="#fff6d6" ${S}/><path d="M64 34 L62 42 L72 34" fill="#fff6d6" ${S}/><path d="M64 17 H84 M64 25 H78" ${T}/>`,
  // 축하(별 반짝)
  party: `<path d="M50 8 L60 36 L90 38 L66 56 L74 86 L50 70 L26 86 L34 56 L10 38 L40 36 Z" fill="#ffd35c" ${S}/><circle cx="44" cy="48" r="3.4" fill="${INK}"/><circle cx="58" cy="48" r="3.4" fill="${INK}"/><path d="M44 58 Q51 64 58 58" ${Tc(INK, 3)}/>`,
  // 손바구니(템플릿)
  basket: `<path d="M28 44 Q28 14 50 14 Q72 14 72 44" fill="none" ${Sw(4.5)}/><path d="M12 44 H88 L80 86 H20 Z" fill="#d9a066" ${S}/><path d="M12 44 H88" ${S}/><path d="M34 52 L38 78 M50 52 V78 M66 52 L62 78" ${T}/>`,
};

export const artSvg = (k: ArtKind) => svg(ART[k]);
export const artUri = (k: ArtKind) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artSvg(k))}`;
