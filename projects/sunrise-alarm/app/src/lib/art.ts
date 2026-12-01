// 직접 그린 실루엣·그림(SVG, 글자 없음). 장면 좌표는 400x300, 수평선 y=204.
// 같은 path를 화면 canvas(Path2D)·공유 카드·안내 그림·로고가 함께 쓴다.
import { hex, rgb, skyColors, starAlpha, sunColor, type RGB } from './sky';
import type { SpotKind } from './spots';

export const SCENE_W = 400;
export const SCENE_H = 300;
export const HORIZON = 204;
/** 고도 1°가 장면에서 몇 칸 위로 가는지(실제보다 크게 과장해 떠오름이 잘 보이게) */
export const DEG_PX = 10.5;
export const SUN_R = 17;

export type Layer = { d: string; /** 땅색에 하늘 지평선 색을 섞는 비율(멀수록 흐릿) */ haze: number };

function skyline(): string {
  // 낮은 건물 줄 + 가운데 탑(특정 건물을 그대로 본뜨지 않은 단순한 모양)
  const xs: [number, number][] = [];
  let x = 0;
  let k = 7;
  while (x < 400) {
    k = (k * 37 + 11) % 97;
    const w = 12 + (k % 5) * 4;
    const h = 236 + (k % 7) * 5 - (x > 120 && x < 260 ? 10 : 0);
    xs.push([x, h]);
    x += w;
  }
  let d = 'M0 300 L0 ' + xs[0][1];
  for (let i = 0; i < xs.length; i++) {
    const [x0, h] = xs[i];
    const x1 = i + 1 < xs.length ? xs[i + 1][0] : 400;
    d += ` L${x0} ${h} L${x1} ${h}`;
  }
  return d + ' L400 300 Z M316 240 L316 206 L311 206 L311 199 L329 199 L329 206 L324 206 L324 240 Z M319 199 L319 176 L321 176 L321 199 Z';
}

export const SILHOUETTES: Record<SpotKind, Layer[]> = {
  sea: [
    { d: 'M286 206 C300 200 316 194 336 192 C354 190 372 193 386 197 C392 199 396 200 400 201 L400 206 Z', haze: 0.55 },
    { d: 'M0 300 L0 250 C12 243 24 240 38 245 C50 236 64 235 78 244 C92 249 104 260 118 271 C132 281 150 290 172 300 Z', haze: 0 },
    { d: 'M292 300 C302 289 318 281 334 279 C350 269 368 267 384 272 C392 275 397 278 400 280 L400 300 Z', haze: 0.05 },
  ],
  mountain: [
    { d: 'M0 206 L0 194 C28 188 54 190 80 184 C104 178 122 186 146 190 C170 194 186 196 210 197 C234 198 252 190 276 186 C300 182 322 186 346 189 C370 192 386 194 400 193 L400 206 Z', haze: 0.6 },
    { d: 'M0 300 L0 220 C40 212 70 206 104 212 C134 218 150 228 180 230 C214 232 236 222 268 216 C300 210 330 220 360 228 C380 233 392 234 400 234 L400 300 Z', haze: 0.3 },
    { d: 'M0 300 L0 262 C30 256 58 250 90 258 C118 265 140 278 168 285 C196 292 228 294 250 300 Z M300 300 C320 286 344 270 368 262 C384 257 394 256 400 256 L400 300 Z', haze: 0 },
  ],
  city: [
    { d: 'M0 210 L0 200 C40 194 80 196 120 198 C160 200 190 193 230 192 C270 191 310 196 350 197 C372 198 388 199 400 199 L400 210 Z', haze: 0.55 },
    { d: 'M0 300 L0 214 L400 214 L400 300 Z', haze: 0.35 },
    { d: skyline(), haze: 0 },
  ],
};

/** 별 자리(씨앗 고정) */
export function starField(n: number, seed = 7): { x: number; y: number; r: number; p: number }[] {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: n }, () => ({ x: rnd() * SCENE_W, y: rnd() * (HORIZON - 30), r: 0.4 + rnd() * 1.1, p: rnd() * Math.PI * 2 }));
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const layerColor = (land: RGB, low: RGB, haze: number) => mix(land, low, haze);

/**
 * 장면 한 장을 SVG로(안내 그림·빈 화면·로고). 글자 없음.
 * crop: 보여 줄 부분 [x, y, w, h]
 */
export function sceneSvg(kind: SpotKind, alt: number, opts: { crop?: [number, number, number, number]; stars?: number; id?: string } = {}): string {
  const id = opts.id ?? `s${kind}${Math.round(alt * 10)}`;
  const c = skyColors(alt);
  const sun = sunColor(alt);
  const [cx, cy, cw, ch] = opts.crop ?? [0, 0, SCENE_W, SCENE_H];
  const sy = HORIZON - alt * DEG_PX;
  const sa = starAlpha(alt);
  const stars = sa > 0 ? starField(opts.stars ?? 40).map((s) => `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${s.r.toFixed(2)}" fill="#fff" opacity="${(sa * 0.8).toFixed(2)}"/>`).join('') : '';
  const sea =
    kind === 'sea'
      ? `<rect x="0" y="${HORIZON}" width="400" height="96" fill="url(#${id}sea)"/>` +
        [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${(200 - (24 - i * 3)).toFixed(1)}" y="${HORIZON + 4 + i * 9}" width="${(48 - i * 6) * 1}" height="2.4" rx="1.2" fill="${hex(sun.edge)}" opacity="${(0.7 - i * 0.09).toFixed(2)}"/>`).join('')
      : `<rect x="0" y="${HORIZON - 0.5}" width="400" height="${SCENE_H - HORIZON + 1}" fill="${hex(layerColor(c.land, c.low, SILHOUETTES[kind][0].haze))}"/>`;
  const layers = SILHOUETTES[kind].map((l) => `<path d="${l.d}" fill="${hex(layerColor(c.land, c.low, l.haze))}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cx} ${cy} ${cw} ${ch}" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hex(c.top)}"/><stop offset="0.6" stop-color="${hex(c.mid)}"/><stop offset="1" stop-color="${hex(c.low)}"/></linearGradient>
<linearGradient id="${id}sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hex(mix(c.sea, c.low, 0.35))}"/><stop offset="1" stop-color="${hex(mix(c.sea, [0, 0, 0], 0.35))}"/></linearGradient>
<radialGradient id="${id}glow"><stop offset="0" stop-color="${rgb(sun.edge, 0.55)}"/><stop offset="1" stop-color="${rgb(sun.edge, 0)}"/></radialGradient>
<radialGradient id="${id}sun" cx="0.45" cy="0.4"><stop offset="0" stop-color="${hex(sun.core)}"/><stop offset="1" stop-color="${hex(sun.edge)}"/></radialGradient>
<clipPath id="${id}clip"><rect x="0" y="0" width="400" height="${HORIZON}"/></clipPath>
</defs>
<rect x="0" y="0" width="400" height="${HORIZON}" fill="url(#${id}sky)"/>${stars}
<g clip-path="url(#${id}clip)"><circle cx="200" cy="${sy}" r="${SUN_R * 5}" fill="url(#${id}glow)"/><circle cx="200" cy="${sy}" r="${SUN_R}" fill="url(#${id}sun)"/></g>
${sea}${layers}
</svg>`;
}

/** 로고(글자 없음): 바다 수평선 위로 반쯤 떠오른 해 + 물결 반사. 1:1 */
export function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<defs>
<linearGradient id="lsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2a6b"/><stop offset="0.5" stop-color="#7a5aa6"/><stop offset="0.86" stop-color="#ff9a62"/><stop offset="1" stop-color="#ffc387"/></linearGradient>
<linearGradient id="lsea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3f78"/><stop offset="1" stop-color="#151a3d"/></linearGradient>
<radialGradient id="lsun" cx="0.45" cy="0.35"><stop offset="0" stop-color="#fff4d6"/><stop offset="0.6" stop-color="#ffc066"/><stop offset="1" stop-color="#ff8a3d"/></radialGradient>
<radialGradient id="lglow"><stop offset="0" stop-color="#ffb070" stop-opacity="0.75"/><stop offset="1" stop-color="#ffb070" stop-opacity="0"/></radialGradient>
<clipPath id="lclip"><rect x="0" y="0" width="100" height="64"/></clipPath>
</defs>
<rect width="100" height="100" fill="url(#lsky)"/>
<circle cx="50" cy="64" r="40" fill="url(#lglow)"/>
<g clip-path="url(#lclip)"><circle cx="50" cy="64" r="19" fill="url(#lsun)"/></g>
<rect x="0" y="64" width="100" height="36" fill="url(#lsea)"/>
<rect x="33" y="67.5" width="34" height="2.6" rx="1.3" fill="#ffb26b"/>
<rect x="37" y="73.5" width="26" height="2.4" rx="1.2" fill="#ffb26b" opacity="0.8"/>
<rect x="41.5" y="79.5" width="17" height="2.2" rx="1.1" fill="#ffb26b" opacity="0.6"/>
<rect x="45" y="85.5" width="10" height="2" rx="1" fill="#ffb26b" opacity="0.42"/>
<circle cx="22" cy="18" r="1" fill="#fff" opacity="0.8"/><circle cx="78" cy="13" r="0.8" fill="#fff" opacity="0.7"/><circle cx="86" cy="30" r="0.7" fill="#fff" opacity="0.5"/><circle cx="12" cy="34" r="0.6" fill="#fff" opacity="0.5"/>
</svg>`;
}

/** 일출 도장(찍힌 칸): 작은 해 + 수평선 */
export function stampSvg(on: boolean): string {
  if (!on) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.6" stroke-dasharray="3 3"/></svg>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36"><defs><linearGradient id="st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb14d"/><stop offset="1" stop-color="#f06a2c"/></linearGradient><clipPath id="stc"><circle cx="18" cy="18" r="17"/></clipPath></defs><circle cx="18" cy="18" r="17" fill="url(#st)"/><g clip-path="url(#stc)"><circle cx="18" cy="22" r="7" fill="#fff6e0"/><rect x="0" y="22" width="36" height="14" fill="#b8431a"/><rect x="11" y="25" width="14" height="1.6" rx="0.8" fill="#ffd9a0"/><rect x="14" y="28.5" width="8" height="1.4" rx="0.7" fill="#ffd9a0" opacity="0.8"/></g></svg>`;
}
