// 공유용 결과 카드 이미지(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
import { KEYWORDS } from './keywords';
import { artSvg, svgUri } from './art';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
}

/** 너비에 맞춰 줄 나누기(띄어쓰기 단위) */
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

function roundRect(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(l + r, t);
  x.arcTo(l + w, t, l + w, t + h, r);
  x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r);
  x.arcTo(l, t, l + w, t, r);
  x.closePath();
}

export async function drawShareCard(keywordId: number, code: string): Promise<string> {
  const k = KEYWORDS[keywordId];
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  // 배경: 남색 밤하늘 + 꽃가루
  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#22306a');
  bg.addColorStop(1, '#121a3d');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);
  const confetti = ['#ff6a4d', '#ffd23f', '#7cc84a', '#4aa3ff', '#ff8fb0', '#b9a6ff'];
  let s = keywordId * 13 + 7;
  for (let i = 0; i < 46; i++) {
    s = (s * 9301 + 49297) % 233280;
    const px = (s / 233280) * 1080;
    s = (s * 9301 + 49297) % 233280;
    const py = (s / 233280) * 1350;
    x.save();
    x.translate(px, py);
    x.rotate(i);
    x.globalAlpha = 0.55;
    x.fillStyle = confetti[i % confetti.length];
    x.fillRect(-9, -4, 18, 8);
    x.restore();
  }

  // 흰 카드
  x.fillStyle = '#ffffff';
  roundRect(x, 60, 60, 960, 1230, 56);
  x.fill();

  x.textAlign = 'center';
  x.fillStyle = '#ff6a4d';
  x.font = `800 44px ${FONT}`;
  x.fillText('2026 나의 키워드', 540, 150);

  const img = await loadImg(svgUri(artSvg(keywordId)));
  if (img) x.drawImage(img, 330, 190, 420, 420);

  x.fillStyle = '#191f28';
  x.font = `900 120px ${FONT}`;
  x.fillText(k.name, 540, 760);

  x.fillStyle = '#4e5968';
  x.font = `600 40px ${FONT}`;
  wrap(x, k.summary, 840)
    .slice(0, 2)
    .forEach((l, i) => x.fillText(l, 540, 836 + i * 56));

  // 강점 3개(알약 모양)
  x.font = `700 34px ${FONT}`;
  const pills = k.strengths.map((t) => ({ t, w: x.measureText(t).width + 56 }));
  const total = pills.reduce((a, p) => a + p.w, 0) + 20 * (pills.length - 1);
  let px = 540 - total / 2;
  for (const p of pills) {
    x.fillStyle = '#fff0eb';
    roundRect(x, px, 948, p.w, 64, 32);
    x.fill();
    x.fillStyle = '#e8492b';
    x.fillText(p.t, px + p.w / 2, 992);
    px += p.w + 20;
  }

  // 다짐
  x.fillStyle = '#191f28';
  x.font = `700 36px ${FONT}`;
  wrap(x, `“${k.resolve}”`, 860)
    .slice(0, 2)
    .forEach((l, i) => x.fillText(l, 540, 1086 + i * 50));

  // 친구 코드
  x.fillStyle = '#f2f4f6';
  roundRect(x, 270, 1160, 540, 76, 38);
  x.fill();
  x.fillStyle = '#4e5968';
  x.font = `600 32px ${FONT}`;
  x.fillText(`궁합 코드  ${code}`, 540, 1210);

  x.fillStyle = '#c8cfe8';
  x.font = `500 28px ${FONT}`;
  x.fillText('토스에서 「2026 나의 키워드」 · 재미로 보는 테스트', 540, 1328);
  return c.toDataURL('image/png');
}
