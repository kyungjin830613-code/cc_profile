// '단어 화분' 그림(직접 그린 SVG). 배운 단어 수만큼 자라고, 연속 기록이 끊겨도 줄어들지 않는다.
export interface PlantStage {
  id: number;
  name: string;
  from: number; // 이 단계가 되는 배운 단어 수
}

export const PLANT_STAGES: PlantStage[] = [
  { id: 0, name: '씨앗', from: 0 },
  { id: 1, name: '새싹', from: 1 },
  { id: 2, name: '잎새', from: 15 },
  { id: 3, name: '꽃봉오리', from: 45 },
  { id: 4, name: '활짝 핀 꽃', from: 90 },
];

export function plantStage(learned: number): PlantStage {
  let s = PLANT_STAGES[0];
  for (const p of PLANT_STAGES) if (learned >= p.from) s = p;
  return s;
}

/** 다음 단계까지 남은 단어 수(마지막 단계면 null) */
export function toNextStage(learned: number): { name: string; left: number } | null {
  const next = PLANT_STAGES.find((p) => p.from > learned);
  return next ? { name: next.name, left: next.from - learned } : null;
}

const LEAF = '#3fb67a';
const LEAF_DARK = '#2a9a62';

function leaf(cx: number, cy: number, angle: number, size: number, color = LEAF): string {
  return `<path transform="translate(${cx} ${cy}) rotate(${angle})" d="M0 0 C ${size * 0.35} ${-size * 0.45} ${size * 0.9} ${-size * 0.45} ${size} 0 C ${size * 0.9} ${size * 0.45} ${size * 0.35} ${size * 0.45} 0 0 Z" fill="${color}"/>`;
}

/** 120x120 화분 SVG */
export function plantSvg(stage: number): string {
  const parts: string[] = [];
  // 화분
  parts.push('<ellipse cx="60" cy="111" rx="30" ry="4" fill="#000" opacity="0.08"/>');
  parts.push('<path d="M34 78 H86 L80 108 Q79 111 76 111 H44 Q41 111 40 108 Z" fill="#e8875b"/>');
  parts.push('<rect x="30" y="72" width="60" height="10" rx="4" fill="#f29a6e"/>');
  parts.push('<ellipse cx="60" cy="73" rx="27" ry="3.2" fill="#7a4a32"/>');
  if (stage === 0) {
    parts.push('<ellipse cx="60" cy="70" rx="6" ry="4.5" fill="#b07a4f"/>');
    parts.push('<path d="M57 69 Q60 66 63 69" stroke="#8a5a36" stroke-width="1.4" fill="none"/>');
  } else {
    const top = [0, 56, 44, 34, 30][stage];
    parts.push(`<path d="M60 72 C 60 ${top + 18} 61 ${top + 8} 60 ${top}" stroke="${LEAF_DARK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`);
    if (stage === 1) {
      parts.push(leaf(60, 58, -150, 15), leaf(60, 58, -30, 15));
    } else {
      parts.push(leaf(60, 62, -160, 20), leaf(60, 62, -20, 20, LEAF_DARK));
      parts.push(leaf(60, 50, -145, 17, LEAF_DARK), leaf(60, 50, -35, 17));
      if (stage >= 3) parts.push(leaf(60, 42, -150, 13), leaf(60, 42, -30, 13, LEAF_DARK));
    }
    if (stage === 3) {
      parts.push(`<path d="M60 ${top - 14} C 52 ${top - 8} 53 ${top + 2} 60 ${top + 2} C 67 ${top + 2} 68 ${top - 8} 60 ${top - 14} Z" fill="#ff8fb1"/>`);
      parts.push(`<path d="M54 ${top} Q60 ${top + 5} 66 ${top}" stroke="${LEAF_DARK}" stroke-width="2.4" fill="none"/>`);
    }
    if (stage === 4) {
      const cy = top - 6;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        parts.push(`<circle cx="${(60 + Math.cos(a) * 9).toFixed(1)}" cy="${(cy + Math.sin(a) * 9).toFixed(1)}" r="7" fill="#ffb3c8"/>`);
      }
      parts.push(`<circle cx="60" cy="${cy}" r="6" fill="#ffd25a"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${parts.join('')}</svg>`;
}

export const svgUri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
