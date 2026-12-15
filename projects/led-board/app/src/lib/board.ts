// 전광판 계산(화면과 떨어진 순수 함수). 테스트: board.test.ts
export const TEXT_MAX = 60;
export const RECENT_MAX = 12;
export const STAR_MAX = 20;

export type ColorId = 'amber' | 'red' | 'green' | 'cyan' | 'white' | 'pink';
export const COLORS: { id: ColorId; name: string; hex: string }[] = [
  { id: 'amber', name: '호박색', hex: '#ffb000' },
  { id: 'red', name: '빨강', hex: '#ff4036' },
  { id: 'green', name: '초록', hex: '#35e07c' },
  { id: 'cyan', name: '하늘', hex: '#38d8ff' },
  { id: 'white', name: '흰색', hex: '#ffffff' },
  { id: 'pink', name: '분홍', hex: '#ff62b6' },
];
export type BgId = 'black' | 'navy' | 'white';
export const BGS: { id: BgId; name: string; hex: string }[] = [
  { id: 'black', name: '검정', hex: '#000000' },
  { id: 'navy', name: '남색', hex: '#0b1338' },
  { id: 'white', name: '흰색', hex: '#ffffff' },
];
export type Mode = 'scroll' | 'still';
export type Speed = 1 | 2 | 3;
export const SPEEDS: [Speed, string][] = [
  [1, '느리게'],
  [2, '보통'],
  [3, '빠르게'],
];
export type Size = 'm' | 'l' | 'xl';
export const SIZES: [Size, string][] = [
  ['m', '보통'],
  ['l', '크게'],
  ['xl', '아주 크게'],
];
const SIZE_RATIO: Record<Size, number> = { m: 0.42, l: 0.6, xl: 0.78 };
const SPEED_RATIO: Record<Speed, number> = { 1: 1.6, 2: 2.6, 3: 4 };

export const PHRASES: { group: string; items: string[] }[] = [
  { group: '마중', items: ['여기예요!', '어서 오세요', '환영합니다', '보고 싶었어요', '이쪽으로 오세요'] },
  { group: '응원', items: ['사랑해요', '최고예요!', '앵콜!', '힘내라!', '오늘도 수고했어요'] },
  { group: '부탁', items: ['잠시만요', '조용히 부탁드려요', '주문할게요', '자리 있어요', '천천히 말씀해 주세요'] },
];

export type Data = {
  v: 1;
  text: string;
  color: ColorId;
  bg: BgId;
  mode: Mode;
  speed: Speed;
  size: Size;
  blink: boolean;
  turn: boolean;
  dots: boolean;
  recent: string[];
  stars: string[];
};
export const emptyData = (): Data => ({ v: 1, text: '여기예요!', color: 'amber', bg: 'black', mode: 'scroll', speed: 2, size: 'l', blink: false, turn: true, dots: true, recent: [], stars: [] });

/** 문구 다듬기: 줄바꿈·탭 → 공백, 연속 공백 하나로, 앞 공백 없앰, 60자(이모지 한 글자) */
export function cleanText(s: string): string {
  return Array.from(s.replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trimStart()).slice(0, TEXT_MAX).join('');
}
export const textLen = (s: string): number => Array.from(s).length;

// ───── 색 대비(WCAG 상대 밝기) ─────
function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}
export function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
export const hexOf = (c: ColorId): string => COLORS.find((x) => x.id === c)?.hex ?? '#ffb000';
export const bgHex = (b: BgId): string => BGS.find((x) => x.id === b)?.hex ?? '#000000';
/** 바탕 위에서 읽을 수 있는 색인지(3:1 이상) */
export const readable = (c: ColorId, b: BgId): boolean => contrast(hexOf(c), bgHex(b)) >= 3;
/** 바탕을 바꿨을 때 글자색이 안 보이면 읽히는 첫 색으로 */
export function fixColor(c: ColorId, b: BgId): ColorId {
  if (readable(c, b)) return c;
  return COLORS.find((x) => readable(x.id, b))!.id;
}

// ───── 크기·속도 ─────
/** 글자 크기(px) = 전광판 높이 × 비율 */
export const fontPx = (size: Size, boxH: number): number => Math.max(12, Math.round(boxH * SIZE_RATIO[size]));
/** 멈춤 모드: 글자가 넓으면 폭의 92%에 맞게 줄임(최소 높이의 12%) */
export function fitFont(font: number, textW: number, boxW: number, boxH: number): number {
  if (textW <= boxW * 0.92 || textW <= 0) return font;
  return Math.max(Math.round(boxH * 0.12), Math.floor((font * boxW * 0.92) / textW));
}
/** 흐르기 한 바퀴 시간(초) */
export function scrollSec(font: number, textW: number, boxW: number, speed: Speed): number {
  const pxps = font * SPEED_RATIO[speed];
  return Math.max(2, Math.round(((textW + boxW) / pxps) * 100) / 100);
}

// ───── 최근·즐겨찾기 ─────
export function addRecent(list: string[], text: string): string[] {
  const t = cleanText(text).trim();
  if (!t) return list;
  return [t, ...list.filter((x) => x !== t)].slice(0, RECENT_MAX);
}
export function toggleStar(list: string[], text: string): string[] {
  const t = cleanText(text).trim();
  if (!t) return list;
  if (list.includes(t)) return list.filter((x) => x !== t);
  return [t, ...list].slice(0, STAR_MAX);
}

// ───── 저장 복원 ─────
const pick = <T extends string | number>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
const strList = (v: unknown, max: number): string[] => {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    if (typeof x !== 'string') continue;
    const t = cleanText(x).trim();
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= max) break;
  }
  return out;
};
export type Restored = { data: Data; broken: boolean };
export function restore(raw: string | null): Restored {
  const d = emptyData();
  if (!raw) return { data: d, broken: false };
  try {
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object' || o.v !== 1) return { data: d, broken: true };
    if (typeof o.text === 'string') d.text = cleanText(o.text);
    d.bg = pick(o.bg, BGS.map((x) => x.id), 'black');
    d.color = fixColor(pick(o.color, COLORS.map((x) => x.id), 'amber'), d.bg);
    d.mode = pick(o.mode, ['scroll', 'still'] as const, 'scroll');
    d.speed = pick(o.speed, [1, 2, 3] as const, 2);
    d.size = pick(o.size, ['m', 'l', 'xl'] as const, 'l');
    d.blink = o.blink === true;
    d.turn = o.turn !== false;
    d.dots = o.dots !== false;
    d.recent = strList(o.recent, RECENT_MAX);
    d.stars = strList(o.stars, STAR_MAX);
    return { data: d, broken: false };
  } catch {
    return { data: d, broken: true };
  }
}
export const serialize = (d: Data): string => JSON.stringify(d);
