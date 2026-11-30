// 공유용 오늘의 옷차림 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
import { artUri, type ArtKind } from './art';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

export type ShareInfo = {
  dayText: string;
  place: string;
  slot: string;
  sky: ArtKind;
  temp: number;
  feel: number;
  max: number | null;
  min: number | null;
  title: string;
  line: string;
  items: { label: string; kind: ArtKind; name: string }[];
  carry: string[];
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

export async function drawShareCard(s: ShareInfo): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#bfe4ff');
  bg.addColorStop(1, '#eaf6ff');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  x.textAlign = 'left';
  x.fillStyle = '#1b64da';
  x.font = `800 44px ${FONT}`;
  x.fillText('오늘 뭐 입지', 72, 118);
  x.fillStyle = '#4e5968';
  x.font = `600 34px ${FONT}`;
  x.fillText(`${s.dayText} · ${s.place} · ${s.slot}`, 72, 172);

  const sky = await loadImg(artUri(s.sky));
  if (sky) x.drawImage(sky, 820, 60, 190, 190);

  x.fillStyle = '#191f28';
  x.font = `800 150px ${FONT}`;
  x.fillText(`${Math.round(s.feel)}°`, 64, 340);
  x.font = `600 36px ${FONT}`;
  x.fillStyle = '#4e5968';
  const mm = s.max !== null && s.min !== null ? ` · 최고 ${Math.round(s.max)}° 최저 ${Math.round(s.min)}°` : '';
  x.fillText(`체감온도 (기온 ${Math.round(s.temp)}°)${mm}`, 72, 400);

  // 옷 네 칸
  x.fillStyle = '#ffffff';
  round(x, 48, 440, 984, 620, 40);
  x.fill();
  x.fillStyle = '#191f28';
  x.font = `800 52px ${FONT}`;
  x.fillText(s.title, 96, 520);
  x.fillStyle = '#4e5968';
  x.font = `500 34px ${FONT}`;
  x.fillText(s.line, 96, 572);
  const imgs = await Promise.all(s.items.map((it) => loadImg(artUri(it.kind))));
  s.items.forEach((it, i) => {
    const cx = 96 + i * 228;
    x.fillStyle = '#f2f7fd';
    round(x, cx, 610, 204, 300, 28);
    x.fill();
    const img = imgs[i];
    if (img) {
      x.globalAlpha = it.kind === 'hanger' ? 0.6 : 1;
      x.drawImage(img, cx + 22, 630, 160, 160);
      x.globalAlpha = 1;
    }
    x.textAlign = 'center';
    x.fillStyle = '#8b95a1';
    x.font = `600 28px ${FONT}`;
    x.fillText(it.label, cx + 102, 836);
    x.fillStyle = '#191f28';
    x.font = `700 30px ${FONT}`;
    x.fillText(it.name, cx + 102, 880);
    x.textAlign = 'left';
  });
  if (s.carry.length) {
    x.fillStyle = '#4e5968';
    x.font = `700 32px ${FONT}`;
    x.fillText('챙길 것', 96, 980);
    let px = 230;
    x.font = `700 32px ${FONT}`;
    for (const label of s.carry.slice(0, 4)) {
      const w = x.measureText(label).width + 48;
      x.fillStyle = '#e8f3ff';
      round(x, px, 942, w, 56, 28);
      x.fill();
      x.fillStyle = '#1b64da';
      x.fillText(label, px + 24, 981);
      px += w + 14;
    }
  }

  x.textAlign = 'center';
  x.fillStyle = '#6b7684';
  x.font = `500 30px ${FONT}`;
  x.fillText('토스에서 「오늘 뭐 입지」', 540, 1180);
  x.font = `500 24px ${FONT}`;
  x.fillText('날씨 정보: Open-Meteo (CC BY 4.0)', 540, 1226);
  return c.toDataURL('image/png');
}
