// 이번 주 도장판 공유 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
import { STAMP_POSE, poseSvg, svgUri } from './art';
import type { Stamp } from './store';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const STAMP_COLORS = ['#dcefff', '#e2f5e6', '#fff0d6', '#efe6ff', '#ffe4ea', '#fff7cf', '#d9f3f1'];

export type WeekCard = { weekText: string; stamps: Stamp[]; doneCount: number; weekMinutes: number; streak: number };

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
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

export async function drawWeekCard(s: WeekCard): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#e9f1ff');
  bg.addColorStop(1, '#f7f4ff');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  x.textAlign = 'left';
  x.fillStyle = '#5b7fe6';
  x.font = `800 44px ${FONT}`;
  x.fillText('5분 스트레칭', 72, 118);
  x.fillStyle = '#4e5968';
  x.font = `600 36px ${FONT}`;
  x.fillText(`${s.weekText} 도장판`, 72, 174);

  // 큰 숫자
  x.fillStyle = '#ffffff';
  round(x, 72, 230, 936, 250, 44);
  x.fill();
  x.fillStyle = '#191f28';
  x.font = `800 92px ${FONT}`;
  x.fillText(`${s.doneCount}일`, 120, 370);
  x.fillStyle = '#6b7684';
  x.font = `600 34px ${FONT}`;
  x.fillText('이번 주에 몸을 풀었어요', 122, 430);
  x.textAlign = 'right';
  x.fillStyle = '#5b7fe6';
  x.font = `800 60px ${FONT}`;
  x.fillText(`${s.weekMinutes}분`, 960, 350);
  x.fillStyle = '#6b7684';
  x.font = `600 30px ${FONT}`;
  x.fillText(`연속 ${s.streak}일`, 960, 410);

  // 도장 7칸: 4 + 3
  x.fillStyle = '#ffffff';
  round(x, 72, 510, 936, 590, 44);
  x.fill();
  const stampImg = await loadImg(svgUri(poseSvg(STAMP_POSE, { animate: false })));
  const pos = (i: number): [number, number] => (i < 4 ? [72 + 117 + i * 234, 680] : [72 + 234 + (i - 4) * 234, 960]);
  s.stamps.forEach((st, i) => {
    const [cx, cy] = pos(i);
    x.textAlign = 'center';
    x.fillStyle = st.isToday ? '#5b7fe6' : '#8b95a1';
    x.font = `700 32px ${FONT}`;
    x.fillText(st.label, cx, cy - 112);
    if (st.done) {
      x.fillStyle = STAMP_COLORS[i];
      x.beginPath();
      x.arc(cx, cy, 86, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = '#7f9ff2';
      x.lineWidth = 6;
      x.stroke();
      if (stampImg) x.drawImage(stampImg, cx - 74, cy - 78, 148, 148);
    } else {
      x.setLineDash([12, 12]);
      x.strokeStyle = '#d1d6db';
      x.lineWidth = 5;
      x.beginPath();
      x.arc(cx, cy, 82, 0, Math.PI * 2);
      x.stroke();
      x.setLineDash([]);
    }
  });

  x.textAlign = 'center';
  x.fillStyle = '#8b95a1';
  x.font = `500 30px ${FONT}`;
  x.fillText('토스에서 「5분 스트레칭」', 540, 1210);
  return c.toDataURL('image/png');
}
