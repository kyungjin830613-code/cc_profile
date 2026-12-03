// 칸 안 글자 맞추기: 긴 목표는 글자를 줄여서라도 칸 안에 다 보이게. 한국어는 띄어쓰기 단위로 줄을 바꾼다(keep-all).
// 화면과 공유 카드가 같은 계산을 쓴다. measure는 '1px 글자 크기일 때 폭'을 돌려준다(크기에 비례한다고 본다).

export type Measure = (s: string) => number;

/** 띄어쓰기 단위로 줄바꿈. 한 낱말이 너무 길면 글자 단위로 자른다 */
export function wrapWords(measure: (s: string) => number, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ').filter(Boolean)) {
    const tryLine = line ? `${line} ${word}` : word;
    if (measure(tryLine) <= maxW) {
      line = tryLine;
      continue;
    }
    if (line) out.push(line);
    line = '';
    if (measure(word) <= maxW) {
      line = word;
      continue;
    }
    for (const ch of word) {
      if (line && measure(line + ch) > maxW) {
        out.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) out.push(line);
  return out;
}

export type FitOptions = { max: number; min: number; lineHeight: number; step?: number };
export type Fit = { size: number; lines: string[]; clipped: boolean };

/**
 * 상자(w×h)에 들어가는 가장 큰 글자 크기와 줄. 가장 작은 크기로도 안 들어가면
 * 들어가는 줄까지만 남기고 마지막 줄 끝을 '…'로 줄인다(clipped).
 */
export function fitText(unit: Measure, text: string, w: number, h: number, o: FitOptions): Fit {
  const step = o.step ?? 0.5;
  const t = text.trim();
  if (!t || w <= 0 || h <= 0) return { size: o.max, lines: t ? [t] : [], clipped: false };
  for (let size = o.max; size >= o.min - 1e-9; size -= step) {
    const m = (s: string) => unit(s) * size;
    const lines = wrapWords(m, t, w);
    if (lines.length * size * o.lineHeight <= h + 0.01) return { size, lines, clipped: false };
  }
  const size = o.min;
  const m = (s: string) => unit(s) * size;
  const all = wrapWords(m, t, w);
  const maxLines = Math.max(1, Math.floor((h + 0.01) / (size * o.lineHeight)));
  const lines = all.slice(0, maxLines);
  let last = lines[lines.length - 1];
  while (last.length > 1 && m(`${last}…`) > w) last = [...last].slice(0, -1).join('');
  lines[lines.length - 1] = `${last}…`;
  return { size, lines, clipped: true };
}

/** 글자 폭 어림(canvas가 없는 곳·테스트용): 한글·한자 1, 영문·숫자 0.56, 띄어쓰기 0.28, 그 밖 0.6 (1px 기준) */
export function roughUnit(s: string): number {
  let w = 0;
  for (const ch of s) {
    if (ch === ' ') w += 0.28;
    else if (/[ᄀ-ᇿ㄰-㆏가-힣一-鿿]/.test(ch)) w += 1;
    else if (/[0-9A-Za-z]/.test(ch)) w += 0.56;
    else if (/\p{Extended_Pictographic}/u.test(ch)) w += 1.1;
    else w += 0.6;
  }
  return w;
}

/** canvas로 실제 글꼴 폭을 재는 함수(브라우저). 100px로 재서 1px 기준으로 나눈다 */
export function canvasUnit(fontFamily: string, weight = 700): Measure {
  const g = document.createElement('canvas').getContext('2d');
  if (!g) return roughUnit;
  g.font = `${weight} 100px ${fontFamily}`;
  const cache = new Map<string, number>();
  return (s: string) => {
    let v = cache.get(s);
    if (v === undefined) {
      v = g.measureText(s).width / 100;
      if (cache.size > 4000) cache.clear();
      cache.set(s, v);
    }
    return v;
  };
}

export const FONT_FAMILY = `'Toss Product Sans', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;

let unitCache: Measure | null = null;
/** 화면 칸 글자(굵기 700)를 재는 함수. 한 번 만들어 같이 쓴다 */
export function textUnit(): Measure {
  if (!unitCache) {
    try {
      unitCache = canvasUnit(FONT_FAMILY, 700);
    } catch {
      unitCache = roughUnit;
    }
  }
  return unitCache;
}
