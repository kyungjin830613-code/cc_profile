// 공유용 결과 카드 이미지(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
import { CARDS, TOPIC_LABEL, type Topic } from './cards';
import { cardSvg, svgUri } from './art';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
}

/** 너비에 맞춰 줄을 나눈다(한글은 글자 단위로) */
function wrap(x: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (x.measureText(next).width <= max) cur = next;
    else {
      if (cur) lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export async function drawShareCard(cardId: number, topic: Topic, day: string): Promise<string> {
  const card = CARDS[cardId];
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#2c2170');
  bg.addColorStop(1, '#0e0a2b');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);
  // 배경 별
  let s = cardId * 7 + 11;
  for (let i = 0; i < 70; i++) {
    s = (s * 9301 + 49297) % 233280;
    const px = (s / 233280) * 1080;
    s = (s * 9301 + 49297) % 233280;
    const py = (s / 233280) * 1350;
    x.globalAlpha = 0.25 + (i % 5) * 0.1;
    x.fillStyle = '#fff4d6';
    x.beginPath();
    x.arc(px, py, 1.5 + (i % 3), 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  // 테두리
  x.strokeStyle = '#f2c14e';
  x.lineWidth = 4;
  x.strokeRect(40, 40, 1000, 1270);

  x.textAlign = 'center';
  x.fillStyle = '#f2c14e';
  x.font = `700 40px ${FONT}`;
  x.fillText('오늘의 타로 한 장', 540, 120);
  const [y, m, d] = day.split('-').map(Number);
  x.fillStyle = '#c8c2e0';
  x.font = `500 34px ${FONT}`;
  x.fillText(`${y}년 ${m}월 ${d}일 · ${TOPIC_LABEL[topic]} 고민`, 540, 172);

  // 카드 뒤 빛
  const glow = x.createRadialGradient(540, 520, 40, 540, 520, 420);
  glow.addColorStop(0, 'rgba(242,193,78,0.35)');
  glow.addColorStop(1, 'rgba(242,193,78,0)');
  x.fillStyle = glow;
  x.fillRect(0, 150, 1080, 760);
  const img = await loadImg(svgUri(cardSvg(cardId)));
  if (img) x.drawImage(img, 340, 220, 400, 600);

  x.fillStyle = '#fff4d6';
  x.font = `800 76px ${FONT}`;
  x.fillText(card.name, 540, 920);
  x.fillStyle = '#b9a6ff';
  x.font = `600 38px ${FONT}`;
  x.fillText(card.keyword, 540, 978);

  x.fillStyle = '#ffffff';
  x.font = `600 46px ${FONT}`;
  const lines = wrap(x, `“${card.line}”`, 880).slice(0, 3);
  lines.forEach((l, i) => x.fillText(l, 540, 1070 + i * 64));

  x.fillStyle = '#9a94b8';
  x.font = `500 30px ${FONT}`;
  x.fillText('토스에서 「오늘의 타로 한 장」 · 재미로 보는 운세', 540, 1262);
  return c.toDataURL('image/png');
}
