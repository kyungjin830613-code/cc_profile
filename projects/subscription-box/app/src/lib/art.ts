// 카테고리 아이콘과 안내 그림을 코드로 직접 그린 SVG(글자 없음, 서비스 로고 사용 없음). 100x100 판, 굵은 테두리의 납작한 그림체
import type { CategoryId } from './subs';

export type ArtKind = CategoryId | 'box' | 'coin' | 'calendar' | 'people' | 'bell' | 'card';
export const ART_KINDS: ArtKind[] = ['video', 'music', 'shop', 'delivery', 'cloud', 'ai', 'read', 'etc', 'box', 'coin', 'calendar', 'people', 'bell', 'card'];

const INK = '#2b2f38';
const S = `stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inner}</svg>`;

const ART: Record<ArtKind, string> = {
  video: `<rect x="12" y="22" width="76" height="52" rx="10" fill="#ff8a95" ${S}/><path d="M43 36 L62 48 L43 60 Z" fill="#fff" ${S}/><path d="M36 84 H64" ${S} fill="none"/>`,
  music: `<path d="M40 70 V24 L78 16 V62" fill="none" ${S}/><path d="M40 34 L78 26" ${S}/><ellipse cx="31" cy="72" rx="11" ry="9" fill="#b69cff" ${S}/><ellipse cx="69" cy="64" rx="11" ry="9" fill="#b69cff" ${S}/>`,
  shop: `<path d="M20 34 H80 L74 86 H26 Z" fill="#ffc35c" ${S}/><path d="M36 42 V28 Q36 14 50 14 Q64 14 64 28 V42" fill="none" ${S}/><circle cx="36" cy="44" r="3" fill="${INK}"/><circle cx="64" cy="44" r="3" fill="${INK}"/>`,
  delivery: `<path d="M14 50 H86 Q86 80 50 82 Q14 80 14 50 Z" fill="#5fd3a5" ${S}/><path d="M10 50 H90" ${S}/><path d="M38 40 Q34 32 40 26 M52 40 Q48 30 54 22 M66 40 Q62 32 68 26" fill="none" ${S}/>`,
  cloud: `<path d="M28 74 Q12 74 12 60 Q12 46 28 46 Q30 28 48 28 Q64 28 68 42 Q88 42 88 58 Q88 74 72 74 Z" fill="#8cc4ff" ${S}/><path d="M50 66 V50 M42 56 L50 48 L58 56" fill="none" ${S}/>`,
  ai: `<path d="M44 14 Q48 40 72 44 Q48 48 44 76 Q40 48 16 44 Q40 40 44 14 Z" fill="#6fe0cf" ${S}/><path d="M74 62 Q76 72 86 74 Q76 76 74 86 Q72 76 62 74 Q72 72 74 62 Z" fill="#ffe27a" ${S}/>`,
  read: `<path d="M50 26 Q34 16 14 20 V78 Q34 74 50 84 Q66 74 86 78 V20 Q66 16 50 26 Z" fill="#f6d7a7" ${S}/><path d="M50 26 V84" ${S}/><path d="M24 34 Q34 32 42 36 M24 46 Q34 44 42 48 M58 36 Q66 32 76 34 M58 48 Q66 44 76 46" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>`,
  etc: `<rect x="16" y="16" width="30" height="30" rx="9" fill="#c7d2fe" ${S}/><rect x="54" y="16" width="30" height="30" rx="9" fill="#fecaca" ${S}/><rect x="16" y="54" width="30" height="30" rx="9" fill="#bbf7d0" ${S}/><rect x="54" y="54" width="30" height="30" rx="9" fill="#fde68a" ${S}/>`,
  box: `<rect x="24" y="14" width="40" height="30" rx="5" fill="#ff8a95" ${S} transform="rotate(-10 44 29)"/><rect x="40" y="12" width="40" height="30" rx="5" fill="#8cc4ff" ${S} transform="rotate(8 60 27)"/><path d="M12 40 H88 L82 88 H18 Z" fill="#ffc35c" ${S}/><path d="M12 40 L22 30 H78 L88 40" fill="#ffd98a" ${S}/><rect x="40" y="56" width="20" height="8" rx="4" fill="#fff" ${S}/>`,
  coin: `<ellipse cx="50" cy="66" rx="34" ry="14" fill="#f0b429" ${S}/><path d="M16 50 V66 M84 50 V66" ${S}/><ellipse cx="50" cy="50" rx="34" ry="14" fill="#ffd35c" ${S}/><ellipse cx="50" cy="50" rx="18" ry="6" fill="none" stroke="${INK}" stroke-width="2.4" opacity=".45"/>`,
  calendar: `<rect x="14" y="20" width="72" height="66" rx="10" fill="#fff" ${S}/><path d="M14 40 H86" ${S}/><rect x="14" y="20" width="72" height="20" rx="10" fill="#ff8a95" ${S}/><path d="M32 12 V28 M68 12 V28" ${S}/><circle cx="34" cy="56" r="5" fill="#cbd5e1"/><circle cx="50" cy="56" r="5" fill="#cbd5e1"/><circle cx="66" cy="56" r="8" fill="#3182f6" ${S}/><circle cx="34" cy="72" r="5" fill="#cbd5e1"/><circle cx="50" cy="72" r="5" fill="#cbd5e1"/>`,
  people: `<circle cx="34" cy="36" r="12" fill="#ffd0a8" ${S}/><circle cx="66" cy="36" r="12" fill="#ffd0a8" ${S}/><path d="M12 84 Q12 56 34 56 Q56 56 56 84 Z" fill="#8cc4ff" ${S}/><path d="M44 84 Q44 56 66 56 Q88 56 88 84 Z" fill="#5fd3a5" ${S}/>`,
  bell: `<path d="M50 14 Q26 16 26 44 V62 L16 74 H84 L74 62 V44 Q74 16 50 14 Z" fill="#ffd35c" ${S}/><path d="M40 80 Q42 90 50 90 Q58 90 60 80" fill="none" ${S}/><circle cx="76" cy="22" r="9" fill="#f45b69" ${S}/>`,
  card: `<rect x="10" y="24" width="80" height="52" rx="9" fill="#8cc4ff" ${S}/><path d="M10 40 H90" stroke="${INK}" stroke-width="9"/><rect x="20" y="56" width="24" height="8" rx="4" fill="#fff" ${S}/>`,
};

export const artSvg = (k: ArtKind) => svg(ART[k]);
export const artUri = (k: ArtKind) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artSvg(k))}`;
