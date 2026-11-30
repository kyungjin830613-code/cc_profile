// 공유용 월말 장보기 카드(1080x1350)를 canvas로 그린다. 횟수·합계·많이 산 코너만, 품목 이름은 고를 때만. 기기 안에서만 만든다
import { artUri, type ArtKind } from './art';
import { diffLine, won, type MonthStats } from './store';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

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

/** names: 보여 줄 품목 이름(숨기면 빈 배열) */
export async function drawMonthCard(s: MonthStats, names: string[]): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#dff5e6');
  bg.addColorStop(1, '#f6fbf7');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  const cart = await loadImg(artUri('cart'));
  if (cart) x.drawImage(cart, 790, 40, 230, 230);

  x.textAlign = 'left';
  x.fillStyle = '#1f8a4c';
  x.font = `800 44px ${FONT}`;
  x.fillText('장보기 메모', 72, 118);
  x.fillStyle = '#191f28';
  x.font = `800 64px ${FONT}`;
  x.fillText(`${s.month}월 장보기 돌아보기`, 72, 210);

  // 합계 카드
  x.fillStyle = '#ffffff';
  round(x, 48, 270, 984, 400, 40);
  x.fill();
  x.fillStyle = '#6b7684';
  x.font = `600 36px ${FONT}`;
  x.fillText(`장보기 ${s.count}회 · 품목 ${s.items}개`, 100, 350);
  x.fillStyle = '#191f28';
  x.font = `800 120px ${FONT}`;
  x.fillText(won(s.total), 92, 480);
  x.fillStyle = '#4e5968';
  x.font = `600 36px ${FONT}`;
  x.fillText(s.count ? `한 번에 평균 ${won(s.total / s.count)}` : '이번 달 기록이 아직 없어요', 100, 550);
  x.fillStyle = s.diff !== null && s.diff < 0 ? '#1b64da' : s.diff ? '#e5484d' : '#6b7684';
  x.font = `700 36px ${FONT}`;
  x.fillText(diffLine(s.diff), 100, 616);

  // 많이 산 코너(개수 비율)
  const showNames = names.length > 0;
  x.fillStyle = '#ffffff';
  round(x, 48, 700, 984, showNames ? 330 : 440, 40);
  x.fill();
  x.fillStyle = '#191f28';
  x.font = `800 40px ${FONT}`;
  x.fillText('많이 담은 코너', 100, 770);
  const cs = s.corners.slice(0, showNames ? 3 : 4);
  const icons = await Promise.all(cs.map((ct) => loadImg(artUri(ct.corner as ArtKind))));
  cs.forEach((ct, i) => {
    const y = 810 + i * 72;
    const img = icons[i];
    if (img) x.drawImage(img, 100, y, 52, 52);
    x.fillStyle = '#4e5968';
    x.font = `700 32px ${FONT}`;
    x.fillText(ct.label, 168, y + 38);
    x.fillStyle = '#f2f4f6';
    round(x, 420, y + 12, 460, 28, 14);
    x.fill();
    x.fillStyle = ct.color;
    round(x, 420, y + 12, Math.max(28, 460 * ct.ratio), 28, 14);
    x.fill();
    x.fillStyle = '#191f28';
    x.textAlign = 'right';
    x.font = `800 32px ${FONT}`;
    x.fillText(`${Math.round(ct.ratio * 100)}%`, 980, y + 38);
    x.textAlign = 'left';
  });

  if (showNames) {
    x.font = `700 30px ${FONT}`;
    let px = 72;
    let py = 1080;
    for (const name of names.slice(0, 8)) {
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
  x.fillText('토스에서 「장보기 메모」', 540, 1270);
  return c.toDataURL('image/png');
}
