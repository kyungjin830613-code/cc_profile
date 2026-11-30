// 주간 돌아보기 공유 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
import { pawSvg, petSvg, svgUri } from './art';
import type { Kind, Size } from './age';
import type { DayStamp } from './store';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

export type WeekCard = {
  weekText: string; // 예: 11월 30일 주
  name: string | null; // null이면 이름을 숨긴다
  kind: Kind;
  size?: Size;
  color: string;
  days: DayStamp[];
  doneDays: number;
  walkMin: number;
  walkLabel: string;
  total: number;
  together: number;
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

const ACCENT = '#e8743b';
const fmt = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}시간 ${min % 60}분` : `${min}분`);

export async function drawWeekCard(s: WeekCard): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#fff3e3');
  bg.addColorStop(1, '#ffe7dc');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  // 머리글
  x.textAlign = 'left';
  x.fillStyle = ACCENT;
  x.font = `800 42px ${FONT}`;
  x.fillText('우리 집 반려 기록장', 72, 112);
  x.fillStyle = '#6b5a4e';
  x.font = `600 34px ${FONT}`;
  x.fillText(`${s.weekText} 돌아보기`, 72, 166);

  // 아이 그림 + 이름
  const pet = await loadImg(svgUri(petSvg({ kind: s.kind, size: s.size, color: s.color, mood: 'happy', bg: '#ffffff' })));
  if (pet) x.drawImage(pet, 72, 214, 330, 330);
  x.fillStyle = '#2b2320';
  x.font = `800 72px ${FONT}`;
  x.fillText(s.name ?? '우리 아이', 440, 330);
  x.fillStyle = '#6b5a4e';
  x.font = `600 36px ${FONT}`;
  x.fillText(`함께한 지 ${s.together.toLocaleString('ko-KR')}일째`, 444, 396);
  x.fillStyle = ACCENT;
  x.font = `700 34px ${FONT}`;
  x.fillText(`이번 주 도장 ${s.doneDays}개`, 444, 456);

  // 숫자 3칸
  x.fillStyle = '#ffffff';
  round(x, 72, 590, 936, 220, 44);
  x.fill();
  const stats: [string, string][] = [
    [`${s.walkLabel} 시간`, fmt(s.walkMin)],
    ['챙긴 날', `${s.doneDays}일`],
    ['체크', `${s.total}번`],
  ];
  stats.forEach(([label, v], i) => {
    const cx = 72 + 156 + i * 312;
    x.textAlign = 'center';
    x.fillStyle = '#8b7b70';
    x.font = `600 32px ${FONT}`;
    x.fillText(label, cx, 668);
    x.fillStyle = '#2b2320';
    x.font = `800 ${v.length > 6 ? 48 : 62}px ${FONT}`;
    x.fillText(v, cx, 760);
  });

  // 도장 7칸
  x.fillStyle = '#ffffff';
  round(x, 72, 850, 936, 330, 44);
  x.fill();
  const paw = await loadImg(svgUri(pawSvg(ACCENT)));
  s.days.forEach((d, i) => {
    const cx = 72 + 66 + i * 134;
    const cy = 1030;
    x.textAlign = 'center';
    x.fillStyle = d.isToday ? ACCENT : '#8b7b70';
    x.font = `700 32px ${FONT}`;
    x.fillText(d.label, cx, 930);
    if (d.done) {
      x.fillStyle = '#ffe3cf';
      x.beginPath();
      x.arc(cx, cy, 54, 0, Math.PI * 2);
      x.fill();
      if (paw) x.drawImage(paw, cx - 38, cy - 38, 76, 76);
    } else {
      x.setLineDash([10, 10]);
      x.strokeStyle = '#e3d6cc';
      x.lineWidth = 5;
      x.beginPath();
      x.arc(cx, cy, 50, 0, Math.PI * 2);
      x.stroke();
      x.setLineDash([]);
    }
    if (d.walkMin) {
      x.fillStyle = '#8b7b70';
      x.font = `600 26px ${FONT}`;
      x.fillText(`${d.walkMin}분`, cx, 1130);
    }
  });

  x.textAlign = 'center';
  x.fillStyle = '#9a8a7f';
  x.font = `500 30px ${FONT}`;
  x.fillText('토스에서 「우리 집 반려 기록장」', 540, 1262);
  return c.toDataURL('image/png');
}
