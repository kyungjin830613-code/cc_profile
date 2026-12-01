// 해 고도(도) → 하늘·바다·땅 색. 화면 큰 카드(canvas), 공유 카드, 안내 그림(SVG), CSS 그라데이션이 모두 이 표 하나를 쓴다.
// 밤(-18°) → 박명 → 블루아워(-6~-4°) → 골든아워(-4~+6°) → 낮. 저녁은 지평선 쪽을 조금 더 붉게.
export type RGB = [number, number, number];
type Stop = { alt: number; top: RGB; mid: RGB; low: RGB; sea: RGB; land: RGB };

const STOPS: Stop[] = [
  { alt: -18, top: [5, 8, 22], mid: [9, 14, 36], low: [18, 24, 56], sea: [6, 10, 26], land: [3, 5, 14] },
  { alt: -10, top: [8, 13, 40], mid: [20, 30, 74], low: [52, 56, 112], sea: [10, 16, 42], land: [6, 9, 24] },
  { alt: -6, top: [16, 28, 80], mid: [54, 70, 142], low: [156, 112, 160], sea: [24, 34, 74], land: [12, 15, 36] },
  { alt: -3, top: [30, 52, 120], mid: [116, 112, 182], low: [246, 150, 108], sea: [56, 60, 104], land: [24, 23, 46] },
  { alt: 0, top: [50, 86, 160], mid: [168, 152, 200], low: [255, 180, 118], sea: [86, 86, 126], land: [34, 31, 56] },
  { alt: 4, top: [62, 118, 200], mid: [174, 192, 226], low: [255, 212, 160], sea: [92, 122, 166], land: [40, 43, 70] },
  { alt: 12, top: [48, 128, 220], mid: [122, 182, 236], low: [204, 230, 250], sea: [50, 120, 180], land: [42, 58, 82] },
  { alt: 40, top: [30, 110, 215], mid: [92, 166, 236], low: [178, 216, 246], sea: [40, 110, 176], land: [46, 64, 90] },
];

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const rgb = (c: RGB, a = 1) => (a >= 1 ? `rgb(${c.map((v) => Math.round(v)).join(',')})` : `rgba(${c.map((v) => Math.round(v)).join(',')},${a.toFixed(3)})`);
export const hex = (c: RGB) => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');

export type SkyColors = { top: RGB; mid: RGB; low: RGB; sea: RGB; land: RGB };

export function skyColors(alt: number, evening = false): SkyColors {
  const a = clamp(alt, STOPS[0].alt, STOPS[STOPS.length - 1].alt);
  let i = 0;
  while (i < STOPS.length - 2 && a > STOPS[i + 1].alt) i++;
  const s0 = STOPS[i];
  const s1 = STOPS[i + 1];
  const t = (a - s0.alt) / (s1.alt - s0.alt);
  const c: SkyColors = { top: mixRGB(s0.top, s1.top, t), mid: mixRGB(s0.mid, s1.mid, t), low: mixRGB(s0.low, s1.low, t), sea: mixRGB(s0.sea, s1.sea, t), land: mixRGB(s0.land, s1.land, t) };
  if (evening) {
    // 노을: 지평선 근처일수록 붉게
    const k = clamp(1 - Math.abs(a - 0.5) / 7, 0, 1) * 0.45;
    c.low = mixRGB(c.low, [255, 118, 84], k);
    c.mid = mixRGB(c.mid, [214, 120, 150], k * 0.6);
  }
  return c;
}

/** 별이 보이는 정도(0~1): 블루아워 즈음부터 사라진다 */
export const starAlpha = (alt: number) => clamp((-alt - 3.5) / 8, 0, 1);

/** 해 원반 색: 낮을수록 주황, 높을수록 흰빛 */
export function sunColor(alt: number): { core: RGB; edge: RGB } {
  const t = clamp((alt + 1) / 14, 0, 1);
  return { core: mixRGB([255, 196, 120], [255, 250, 236], t), edge: mixRGB([255, 120, 64], [255, 226, 170], t) };
}

/** 그 고도의 하늘을 CSS 그라데이션으로(큰 카드 뒤 바탕, canvas가 그려지기 전 첫 화면) */
export function cssSky(alt: number, evening = false): string {
  const c = skyColors(alt, evening);
  return `linear-gradient(180deg, ${rgb(c.top)} 0%, ${rgb(c.mid)} 52%, ${rgb(c.low)} 68%, ${rgb(c.sea)} 70%, ${rgb(c.land)} 100%)`;
}

/** 감속 곡선(처음 빠르고 끝에서 천천히 멈춤) */
export const easeOutCubic = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;

/** 지금 하늘 이름(블루아워·골든아워 등). 오전/오후는 남중 기준 */
export type SkyPhase = 'night' | 'twilight' | 'blue' | 'golden' | 'day';
export function skyPhase(alt: number): SkyPhase {
  if (alt < -6) return alt < -12 ? 'night' : 'twilight';
  if (alt < -4) return 'blue';
  if (alt < 6) return 'golden';
  return 'day';
}
