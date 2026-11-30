// 월말 돌아보기 공유 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
// 기본은 '숨김': 개수와 화분 그림만. '공개'를 골랐을 때만 한 줄 내용과 가장 많은 기분을 넣는다.
import { plantUri } from './art';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

export type CardInfo = {
  monthText: string;
  count: number;
  stage: number;
  stageName: string;
  showText: boolean;
  topMood: { label: string; color: string } | null;
  lines: { dayText: string; text: string; color: string | null }[];
};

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

/** 너비에 맞게 글자 단위로 줄을 나눈다(최대 maxLines줄, 넘치면 …) */
function wrap(x: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const ch of Array.from(text)) {
    if (x.measureText(cur + ch).width > width && cur) {
      out.push(cur);
      cur = ch.trimStart();
      if (out.length === maxLines) break;
    } else cur += ch;
  }
  if (out.length < maxLines && cur) out.push(cur);
  else if (out.length === maxLines && cur) out[maxLines - 1] = out[maxLines - 1].replace(/.$/u, '…');
  return out;
}

export async function drawReviewCard(s: CardInfo): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#fff1e6');
  bg.addColorStop(1, '#fdf8f2');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  x.textAlign = 'left';
  x.fillStyle = '#e0703f';
  x.font = `800 44px ${FONT}`;
  x.fillText('한 줄 감사일기', 72, 118);
  x.fillStyle = '#4e5968';
  x.font = `600 36px ${FONT}`;
  x.fillText(`${s.monthText} 돌아보기`, 72, 174);

  const plant = await loadImg(plantUri(s.stage));

  if (!s.showText) {
    // 숨김: 화분 크게 + 개수
    x.fillStyle = '#ffffff';
    round(x, 72, 230, 936, 900, 48);
    x.fill();
    x.fillStyle = '#fff4ea';
    x.beginPath();
    x.arc(540, 560, 290, 0, Math.PI * 2);
    x.fill();
    if (plant) x.drawImage(plant, 290, 300, 500, 500);
    x.textAlign = 'center';
    x.fillStyle = '#191f28';
    x.font = `800 96px ${FONT}`;
    x.fillText(`한 줄 ${s.count}개`, 540, 960);
    x.fillStyle = '#6b7684';
    x.font = `600 38px ${FONT}`;
    x.fillText(`이번 달 고마운 순간을 모았어요 · 화분 '${s.stageName}'`, 540, 1036);
  } else {
    // 공개: 위에 화분·개수·기분, 아래에 한 줄 모음
    x.fillStyle = '#ffffff';
    round(x, 72, 220, 936, 260, 40);
    x.fill();
    if (plant) x.drawImage(plant, 96, 236, 228, 228);
    x.fillStyle = '#191f28';
    x.font = `800 72px ${FONT}`;
    x.fillText(`한 줄 ${s.count}개`, 352, 330);
    x.fillStyle = '#6b7684';
    x.font = `600 34px ${FONT}`;
    x.fillText(`화분 '${s.stageName}'`, 356, 390);
    if (s.topMood) {
      x.fillStyle = s.topMood.color;
      x.beginPath();
      x.arc(372, 432, 14, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#4e5968';
      x.fillText(`가장 많은 기분: ${s.topMood.label}`, 398, 444);
    }

    x.fillStyle = '#ffffff';
    round(x, 72, 510, 936, 640, 40);
    x.fill();
    x.font = `500 32px ${FONT}`;
    let y = 580;
    const shown = s.lines.slice(-7);
    for (const l of shown) {
      const rows = wrap(x, l.text, 690, 2);
      if (y + rows.length * 44 > 1120) break;
      x.fillStyle = l.color ?? '#d1d6db';
      x.beginPath();
      x.arc(112, y - 11, 10, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#8b95a1';
      x.font = `700 28px ${FONT}`;
      x.fillText(l.dayText, 136, y);
      x.fillStyle = '#191f28';
      x.font = `500 32px ${FONT}`;
      rows.forEach((r, i) => x.fillText(r, 280, y + i * 44));
      y += rows.length * 44 + 26;
    }
    if (s.lines.length > shown.length) {
      x.fillStyle = '#8b95a1';
      x.font = `600 28px ${FONT}`;
      x.fillText(`외 ${s.lines.length - shown.length}개 더`, 136, Math.min(y, 1120));
    }
  }

  x.textAlign = 'center';
  x.fillStyle = '#8b95a1';
  x.font = `500 30px ${FONT}`;
  x.fillText('토스에서 「한 줄 감사일기」', 540, 1240);
  return c.toDataURL('image/png');
}
