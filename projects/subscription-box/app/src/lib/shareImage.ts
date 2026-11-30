// 공유용 월말 돌아보기 카드(1080x1350)를 canvas로 그린다. 개별 금액은 넣지 않고 합계·개수만. 서버 없이 기기 안에서만 만든다
import { artUri, type ArtKind } from './art';
import { won } from './subs';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

export type ReviewCard = {
  month: number;
  count: number;
  total: number;
  yearly: number;
  diff: number | null;
  cats: { label: string; color: string; ratio: number; icon: ArtKind }[];
  /** 서비스 이름(숨김이면 빈 배열) */
  names: string[];
};

export function diffLine(diff: number | null): string {
  if (diff === null) return '지난달 기록이 없어요';
  if (diff === 0) return '지난달과 같아요';
  return `지난달보다 ${won(Math.abs(diff))} ${diff < 0 ? '줄었어요' : '늘었어요'}`;
}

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

export async function drawReviewCard(s: ReviewCard): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#ffe7c2');
  bg.addColorStop(1, '#fff6ea');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  const box = await loadImg(artUri('box'));
  if (box) x.drawImage(box, 800, 50, 210, 210);

  x.textAlign = 'left';
  x.fillStyle = '#c2410c';
  x.font = `800 44px ${FONT}`;
  x.fillText('구독료 정리함', 72, 118);
  x.fillStyle = '#191f28';
  x.font = `800 64px ${FONT}`;
  x.fillText(`${s.month}월 구독 돌아보기`, 72, 210);

  // 합계 카드
  x.fillStyle = '#ffffff';
  round(x, 48, 270, 984, 400, 40);
  x.fill();
  x.fillStyle = '#6b7684';
  x.font = `600 36px ${FONT}`;
  x.fillText(`구독 ${s.count}개 · 한 달에`, 100, 350);
  x.fillStyle = '#191f28';
  x.font = `800 120px ${FONT}`;
  x.fillText(won(s.total), 92, 480);
  x.fillStyle = '#4e5968';
  x.font = `600 36px ${FONT}`;
  x.fillText(`1년이면 ${won(s.yearly)}`, 100, 550);
  x.fillStyle = s.diff !== null && s.diff < 0 ? '#1b64da' : s.diff ? '#e5484d' : '#6b7684';
  x.font = `700 36px ${FONT}`;
  x.fillText(diffLine(s.diff), 100, 616);

  // 카테고리 비율(금액 없이 비율만)
  x.fillStyle = '#ffffff';
  round(x, 48, 700, 984, s.names.length ? 330 : 440, 40);
  x.fill();
  x.fillStyle = '#191f28';
  x.font = `800 40px ${FONT}`;
  x.fillText('어디에 많이 쓸까', 100, 770);
  const cats = s.cats.slice(0, s.names.length ? 3 : 4);
  const icons = await Promise.all(cats.map((ct) => loadImg(artUri(ct.icon))));
  cats.forEach((ct, i) => {
    const y = 810 + i * 72;
    const img = icons[i];
    if (img) x.drawImage(img, 100, y, 52, 52);
    x.fillStyle = '#4e5968';
    x.font = `700 32px ${FONT}`;
    x.fillText(ct.label, 168, y + 38);
    x.fillStyle = '#f2f4f6';
    round(x, 400, y + 12, 480, 28, 14);
    x.fill();
    x.fillStyle = ct.color;
    round(x, 400, y + 12, Math.max(28, 480 * ct.ratio), 28, 14);
    x.fill();
    x.fillStyle = '#191f28';
    x.textAlign = 'right';
    x.font = `800 32px ${FONT}`;
    x.fillText(`${Math.round(ct.ratio * 100)}%`, 980, y + 38);
    x.textAlign = 'left';
  });

  if (s.names.length) {
    x.fillStyle = '#4e5968';
    x.font = `700 30px ${FONT}`;
    let px = 72;
    let py = 1080;
    for (const name of s.names.slice(0, 8)) {
      const w = x.measureText(name).width + 48;
      if (px + w > 1008) {
        px = 72;
        py += 72;
        if (py > 1160) break;
      }
      x.fillStyle = '#ffffff';
      round(x, px, py, w, 56, 28);
      x.fill();
      x.fillStyle = '#4e5968';
      x.fillText(name, px + 24, py + 39);
      px += w + 12;
    }
  }

  x.textAlign = 'center';
  x.fillStyle = '#8b95a1';
  x.font = `500 30px ${FONT}`;
  x.fillText('토스에서 「구독료 정리함」', 540, 1270);
  return c.toDataURL('image/png');
}
