// 공유 카드(1080x1350, 기기 안에서 그림). 화면과 같은 해돋이 장면 + 시각.
// 소원은 사용자가 "카드에 소원 넣기"를 켰을 때만 넣는다(함수 인자 wish가 빈 문자열이면 없음).
import { SkyScene } from './scene';
import type { SpotKind } from './spots';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
export const CARD_W = 1080;
export const CARD_H = 1350;

export type CardInput =
  | { type: 'newyear'; year: number; where: string; time: string; dateLine: string; kind: SpotKind; wish: string }
  | { type: 'daily'; where: string; sunrise: string; sunset: string; dayLength: string; dateLine: string; kind: SpotKind };

export function cardTitle(c: CardInput): [string, string] {
  if (c.type === 'newyear') return [`${c.year} 첫 해,`, `${c.where}에서 ${c.time}`];
  return [`오늘 ${c.where}의 해`, `${c.sunrise} 뜨고 ${c.sunset} 져요`];
}

/** 함께 보낼 글 */
export function cardMessage(c: CardInput): string {
  const [a, b] = cardTitle(c);
  const lines = [`🌅 ${a} ${b}`];
  if (c.type === 'newyear' && c.wish) lines.push(`새해 소원: ${c.wish}`);
  if (c.type === 'daily') lines.push(`낮 길이 ${c.dayLength}`);
  lines.push('토스 「해맞이 알리미」에서 우리 동네 해 뜨는 시각을 확인해요');
  return lines.join('\n');
}

function round(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  x.roundRect(l, t, w, h, r);
}

/** 글을 폭에 맞게 줄바꿈(어절 단위, 너무 길면 글자 단위) */
export function wrapText(measure: (s: string) => number, text: string, maxW: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next) <= maxW) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = w;
      while (measure(cur) > maxW && cur.length > 1) {
        let i = cur.length - 1;
        while (i > 1 && measure(cur.slice(0, i)) > maxW) i--;
        lines.push(cur.slice(0, i));
        cur = cur.slice(i);
      }
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function drawShareCard(c: CardInput): string {
  const canvas = document.createElement('canvas');
  const scene = new SkyScene(canvas, c.kind);
  scene.resize(CARD_W, CARD_H, 1);
  const alt = c.type === 'newyear' ? 2.6 : 3.4;
  scene.draw({ alt, t: 2.2 });
  const x = canvas.getContext('2d') as CanvasRenderingContext2D;
  x.setTransform(1, 0, 0, 1, 0, 0);
  const top = x.createLinearGradient(0, 0, 0, 520);
  top.addColorStop(0, 'rgba(6,10,30,0.5)');
  top.addColorStop(1, 'rgba(6,10,30,0)');
  x.fillStyle = top;
  x.fillRect(0, 0, CARD_W, 520);

  const [t1, t2] = cardTitle(c);
  x.textAlign = 'center';
  x.fillStyle = '#ffd7a8';
  x.font = `700 36px ${FONT}`;
  x.fillText('해맞이 알리미', CARD_W / 2, 118);
  x.fillStyle = '#ffffff';
  x.font = `800 84px ${FONT}`;
  x.fillText(t1, CARD_W / 2, 230);
  x.font = `800 ${x.measureText(t2).width > 940 ? 64 : 76}px ${FONT}`;
  x.fillText(t2, CARD_W / 2, 330);
  x.fillStyle = '#eee6f5';
  x.font = `600 34px ${FONT}`;
  x.fillText(c.dateLine, CARD_W / 2, 396);

  if (c.type === 'newyear' && c.wish) {
    x.font = `700 46px ${FONT}`;
    const lines = wrapText((s) => x.measureText(s).width, `“${c.wish}”`, 760);
    const h = 64 + lines.length * 60;
    const y0 = 470;
    x.fillStyle = 'rgba(12,16,44,0.46)';
    round(x, 120, y0, 840, h, 36);
    x.fill();
    x.strokeStyle = 'rgba(255,220,180,0.5)';
    x.lineWidth = 2;
    x.stroke();
    x.fillStyle = '#fffaf2';
    lines.forEach((ln, i) => x.fillText(ln, CARD_W / 2, y0 + 72 + i * 60));
  }
  if (c.type === 'daily') {
    x.fillStyle = 'rgba(8,12,34,0.42)';
    round(x, 300, 450, 480, 84, 42);
    x.fill();
    x.fillStyle = '#fff5e6';
    x.font = `700 38px ${FONT}`;
    x.fillText(`낮 길이 ${c.dayLength}`, CARD_W / 2, 505);
  }

  x.fillStyle = 'rgba(4,6,18,0.5)';
  x.fillRect(0, CARD_H - 92, CARD_W, 92);
  x.fillStyle = '#f2ecf8';
  x.font = `500 28px ${FONT}`;
  x.fillText('토스 「해맞이 알리미」 · 계산값이며 지형·날씨에 따라 다를 수 있어요', CARD_W / 2, CARD_H - 36);
  return canvas.toDataURL('image/png');
}
