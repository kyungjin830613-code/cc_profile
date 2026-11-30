// 화분·물뿌리개 그림을 코드로 직접 그린 SVG(글자 없음). 200x200 판, 굵은 테두리의 납작한 그림체.
const INK = '#2b2f38';
const S = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const LEAF = '#7ccf6a';
const LEAF2 = '#5bb551';
const PETAL = '#ff8fb1';
const PETAL2 = '#ffb3c9';

const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${inner}</svg>`;

function leaf(x: number, y: number, len: number, angle: number, color = LEAF): string {
  const w = len * 0.42;
  return `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 0 Q${len * 0.5} ${-w} ${len} 0 Q${len * 0.5} ${w} 0 0 Z" fill="${color}" ${S}/><path d="M3 0 H${len * 0.75}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" opacity=".45"/></g>`;
}

function flower(x: number, y: number, r: number, petal = PETAL): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const a = (i * 72 - 90) * (Math.PI / 180);
    const px = x + Math.cos(a) * r * 0.62;
    const py = y + Math.sin(a) * r * 0.62;
    out += `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${(r * 0.52).toFixed(1)}" ry="${(r * 0.4).toFixed(1)}" transform="rotate(${i * 72} ${px.toFixed(1)} ${py.toFixed(1)})" fill="${petal}" ${S}/>`;
  }
  return out + `<circle cx="${x}" cy="${y}" r="${(r * 0.36).toFixed(1)}" fill="#ffd25a" ${S}/>`;
}

function sparkle(x: number, y: number, s: number): string {
  return `<path d="M${x} ${y - s} Q${x + s * 0.2} ${y - s * 0.2} ${x + s} ${y} Q${x + s * 0.2} ${y + s * 0.2} ${x} ${y + s} Q${x - s * 0.2} ${y + s * 0.2} ${x - s} ${y} Q${x - s * 0.2} ${y - s * 0.2} ${x} ${y - s} Z" fill="#ffd25a"/>`;
}

const POT = `<rect x="50" y="134" width="100" height="18" rx="6" fill="#e98b5d" ${S}/><path d="M59 152 L141 152 L131 192 L69 192 Z" fill="#d9744a" ${S}/><path d="M72 168 Q100 174 128 168" fill="none" stroke="#f4b48f" stroke-width="3" stroke-linecap="round"/><ellipse cx="100" cy="139" rx="42" ry="4" fill="#6b4a3a"/>`;

const stem = (h: number, bend = 0) => `<path d="M100 140 Q${100 + bend} ${140 - h / 2} 100 ${140 - h}" fill="none" stroke="${LEAF2}" stroke-width="6" stroke-linecap="round"/><path d="M100 140 Q${100 + bend} ${140 - h / 2} 100 ${140 - h}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>`;

const PLANTS: Record<number, () => string> = {
  1: () => stem(16) + leaf(100, 125, 20, -150) + leaf(100, 125, 20, -30),
  2: () => stem(30) + leaf(100, 112, 32, -155) + leaf(100, 112, 32, -25),
  3: () => stem(52, 4) + leaf(100, 116, 30, -165, LEAF2) + leaf(100, 116, 30, -15, LEAF2) + leaf(100, 90, 24, -130) + leaf(100, 90, 24, -50),
  4: () =>
    stem(68, 5) +
    leaf(100, 124, 34, -170, LEAF2) + leaf(100, 124, 34, -10, LEAF2) +
    leaf(101, 104, 32, -160) + leaf(101, 104, 32, -20) +
    leaf(100, 84, 26, -135) + leaf(100, 84, 26, -45) +
    leaf(100, 73, 18, -100),
  5: () =>
    stem(74, 5) +
    leaf(100, 124, 34, -170, LEAF2) + leaf(100, 124, 34, -10, LEAF2) +
    leaf(101, 104, 32, -160) + leaf(101, 104, 32, -20) +
    leaf(100, 86, 24, -140) + leaf(100, 86, 24, -40) +
    `<path d="M100 48 Q113 60 107 70 Q100 76 93 70 Q87 60 100 48 Z" fill="${PETAL}" ${S}/>` +
    `<path d="M90 70 Q100 62 110 70 Q104 78 100 74 Q96 78 90 70 Z" fill="${LEAF}" ${S}/>`,
  6: () =>
    stem(78, 5) +
    leaf(100, 124, 36, -170, LEAF2) + leaf(100, 124, 36, -10, LEAF2) +
    leaf(101, 104, 32, -160) + leaf(101, 104, 32, -20) +
    leaf(100, 86, 26, -140) + leaf(100, 86, 26, -40) +
    flower(100, 56, 30),
  7: () =>
    `<path d="M101 116 Q132 112 144 92" fill="none" stroke="${LEAF2}" stroke-width="5" stroke-linecap="round"/>` +
    stem(84, 5) +
    leaf(100, 126, 38, -170, LEAF2) + leaf(100, 126, 38, -10, LEAF2) +
    leaf(101, 104, 32, -160) +
    leaf(100, 86, 26, -142) + leaf(100, 86, 26, -38) +
    flower(146, 86, 22, PETAL2) +
    flower(100, 50, 40) +
    sparkle(48, 54, 9) + sparkle(160, 44, 7) + sparkle(58, 100, 5),
};

export const PLANT_STAGES = [1, 2, 3, 4, 5, 6, 7];

export function plantSvg(stage: number): string {
  const s = Math.min(7, Math.max(1, Math.round(stage)));
  return svg(POT + PLANTS[s]());
}

export function canSvg(): string {
  return svg(
    `<path d="M128 92 L182 58 L188 68 L138 108 Z" fill="#5aa9f0" ${S}/>` +
      `<ellipse cx="185" cy="62" rx="9" ry="6" transform="rotate(-35 185 62)" fill="#8ccaff" ${S}/>` +
      `<path d="M60 70 Q60 52 96 52 Q132 52 132 70" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M60 70 Q60 52 96 52 Q132 52 132 70" fill="none" stroke="#5aa9f0" stroke-width="5" stroke-linecap="round"/>` +
      `<rect x="44" y="72" width="104" height="80" rx="18" fill="#7cc6ff" ${S}/>` +
      `<path d="M58 92 H134" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".7"/>`,
  );
}

export const svgUri = (s: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
export const plantUri = (stage: number) => svgUri(plantSvg(stage));
export const canUri = () => svgUri(canSvg());
