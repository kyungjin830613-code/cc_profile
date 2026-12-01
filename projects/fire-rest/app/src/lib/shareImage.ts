// 공유 카드(1080x1350): 진짜 모닥불 장면을 미리 태워 그리고, "오늘 걱정 n개를 태웠어요" + 오늘의 불씨 문장을 얹는다.
// 걱정 내용은 받지도 않는다(카드에 절대 들어가지 않게 함수 인자에 자리가 없다). 서버 없이 기기 안에서만 만든다.
import { FireScene, seeded } from './fire';
import { prettyDay, hashStr } from './dates';
import type { ThemeId } from './themes';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
export const CARD_W = 1080;
export const CARD_H = 1350;

export type CardInput = { day: string; worries: number; logs: number; spark: string; theme: ThemeId };

/** 카드 제목 */
export function cardTitle(worries: number): string {
  return worries > 0 ? `오늘 걱정 ${worries}개를 태웠어요` : '오늘 모닥불 앞에서 쉬어 갔어요';
}

/** 함께 보낼 글(걱정 내용 없음) */
export function cardMessage(c: Pick<CardInput, 'worries' | 'spark'>): string {
  return [`🔥 ${cardTitle(c.worries)}`, `오늘의 불씨: ${c.spark}`, '토스 「불멍 쉼터」에서 1분 쉬어 가요'].join('\n');
}

/** 글을 폭에 맞게 줄바꿈(한글은 어절 단위, 너무 길면 글자 단위) */
export function wrapText(measure: (s: string) => number, text: string, maxW: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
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

function round(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(l + r, t);
  x.arcTo(l + w, t, l + w, t + h, r);
  x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r);
  x.arcTo(l, t, l + w, t, r);
  x.closePath();
}

export async function drawShareCard(c: CardInput): Promise<string> {
  const canvas = document.createElement('canvas');
  // 장면: 날짜로 씨앗을 정해 같은 날은 같은 불 모양
  const scene = new FireScene(canvas, { theme: c.theme, light: false, reduced: false, rng: seeded(hashStr(c.day) + c.worries), baseY: 0.66, scale: 150 });
  scene.resize(CARD_W, CARD_H, 1);
  if (c.logs > 0) scene.boost = Math.min(0.6, c.logs * 0.15);
  scene.warmUp(4);
  scene.render();
  const x = canvas.getContext('2d')!;
  x.setTransform(1, 0, 0, 1, 0, 0);

  // 위쪽 글을 위해 살짝 어둡게
  const top = x.createLinearGradient(0, 0, 0, 420);
  top.addColorStop(0, 'rgba(4,6,18,0.55)');
  top.addColorStop(1, 'rgba(4,6,18,0)');
  x.fillStyle = top;
  x.fillRect(0, 0, CARD_W, 420);

  x.textAlign = 'center';
  x.fillStyle = '#ffc48a';
  x.font = `700 38px ${FONT}`;
  x.fillText('불멍 쉼터', CARD_W / 2, 112);
  x.fillStyle = '#fff8ee';
  x.font = `800 66px ${FONT}`;
  x.fillText(cardTitle(c.worries), CARD_W / 2, 200);
  x.fillStyle = '#e6dccd';
  x.font = `600 34px ${FONT}`;
  x.fillText(prettyDay(c.day), CARD_W / 2, 258);

  // 아래: 오늘의 불씨
  x.font = `700 44px ${FONT}`;
  const lines = wrapText((s) => x.measureText(s).width, c.spark, 820);
  const boxH = 120 + lines.length * 62;
  const boxY = 1246 - boxH;
  x.fillStyle = 'rgba(10,10,24,0.62)';
  round(x, 80, boxY, 920, boxH, 40);
  x.fill();
  x.strokeStyle = 'rgba(255,190,130,0.28)';
  x.lineWidth = 2;
  x.stroke();
  x.fillStyle = '#ffc48a';
  x.font = `700 30px ${FONT}`;
  x.fillText('오늘의 불씨', CARD_W / 2, boxY + 62);
  x.fillStyle = '#fff8ee';
  x.font = `700 44px ${FONT}`;
  lines.forEach((ln, i) => x.fillText(ln, CARD_W / 2, boxY + 128 + i * 62));

  x.fillStyle = '#d9cfc2';
  x.font = `500 28px ${FONT}`;
  x.fillText('토스에서 「불멍 쉼터」 · 걱정 내용은 담기지 않아요', CARD_W / 2, 1306);
  return canvas.toDataURL('image/png');
}
