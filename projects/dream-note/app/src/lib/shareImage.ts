// 공유 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
// 기본은 꿈 내용 '숨김': 키워드·풀이·행동 팁만. '공개'를 골랐을 때만 오늘 적은 꿈 한 줄을 넣는다.
import { artUri } from './art';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

export type CardInfo = {
  title: string; // '돼지 꿈'
  artKey: string;
  toneLabel: string; // '길몽'
  toneColor: string;
  summary: string;
  tip: string;
  dateText: string;
  dreamText: string | null; // 공개일 때만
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

/** 카드 맨 위 큰 문장: '오늘 내 꿈은 돼지 꿈 — 길몽!' */
export const headline = (title: string, toneLabel: string) => `오늘 내 꿈은 ${title} — ${toneLabel}!`;

export async function drawDreamCard(s: CardInfo): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#24266a');
  bg.addColorStop(1, '#6a56b8');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);
  // 별
  const stars: [number, number, number][] = [[560, 70, 4], [470, 150, 3], [880, 120, 5], [980, 300, 3], [70, 420, 3], [1000, 620, 4], [160, 700, 3], [940, 900, 3]];
  x.fillStyle = '#fff3c4';
  for (const [sx, sy, r] of stars) {
    x.globalAlpha = 0.8;
    x.beginPath();
    x.arc(sx, sy, r, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;

  x.textAlign = 'left';
  x.fillStyle = '#ffd25a';
  x.font = `800 42px ${FONT}`;
  x.fillText('꿈 해몽 노트', 72, 112);
  x.fillStyle = '#d9d2ff';
  x.font = `600 34px ${FONT}`;
  x.fillText(s.dateText, 72, 164);

  const art = await loadImg(artUri(s.artKey));
  if (art) x.drawImage(art, 390, 210, 300, 300);

  x.textAlign = 'center';
  x.fillStyle = '#d9d2ff';
  x.font = `700 44px ${FONT}`;
  x.fillText('오늘 내 꿈은', 540, 592);
  x.fillStyle = '#ffffff';
  x.font = `800 92px ${FONT}`;
  x.fillText(s.title, 540, 696);

  // 풀이 표시(길몽·주의·평범)
  x.font = `800 46px ${FONT}`;
  const label = `${s.toneLabel}!`;
  const lw = x.measureText(label).width + 80;
  x.fillStyle = s.toneColor;
  round(x, 540 - lw / 2, 726, lw, 84, 42);
  x.fill();
  x.fillStyle = '#1d1f45';
  x.fillText(label, 540, 784);

  // 풀이·팁 카드
  const boxTop = s.dreamText ? 846 : 862;
  const boxH = s.dreamText ? 380 : 340;
  x.fillStyle = '#ffffff';
  round(x, 72, boxTop, 936, boxH, 40);
  x.fill();
  x.textAlign = 'left';
  x.fillStyle = '#191f28';
  x.font = `700 38px ${FONT}`;
  let y = boxTop + 76;
  for (const r of wrap(x, s.summary, 840, 2)) {
    x.fillText(r, 120, y);
    y += 54;
  }
  y += 16;
  x.fillStyle = '#6a56b8';
  x.font = `800 30px ${FONT}`;
  x.fillText('오늘의 행동 팁', 120, y);
  y += 48;
  x.fillStyle = '#4e5968';
  x.font = `600 34px ${FONT}`;
  for (const r of wrap(x, s.tip, 840, 2)) {
    x.fillText(r, 120, y);
    y += 48;
  }
  if (s.dreamText) {
    y += 8;
    x.fillStyle = '#8b95a1';
    x.font = `500 30px ${FONT}`;
    for (const r of wrap(x, `“${s.dreamText}”`, 840, 1)) x.fillText(r, 120, y);
  }

  x.textAlign = 'center';
  x.fillStyle = '#d9d2ff';
  x.font = `500 28px ${FONT}`;
  x.fillText('재미로 보는 꿈 풀이 · 토스에서 「꿈 해몽 노트」', 540, 1290);
  return c.toDataURL('image/png');
}
