// '한 해 정리 카드'(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
// 카드에는 다른 사람 이름을 넣지 않는다. 금액은 사용자가 켰을 때만 넣는다(기본은 횟수만).
import { EVENTS, EVENT_NAME, won, type YearSummary } from './ledger';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';

export interface CardModel {
  title: string;
  headline: string;
  rows: { label: string; value: string }[];
  amountLine: string | null;
}

export function cardModel(s: YearSummary, withAmounts: boolean): CardModel {
  const rows = EVENTS.filter((ev) => s.byEvent[ev].count > 0).map((ev) => {
    const b = s.byEvent[ev];
    return { label: EVENT_NAME[ev], value: withAmounts ? `${b.count}번 · ${won(b.gave + b.received)}` : `${b.count}번` };
  });
  return {
    title: `나의 ${s.year} 경조사 기록`,
    headline: s.count ? `마음을 주고받은 날 ${s.count}번` : '아직 기록이 없어요',
    rows,
    amountLine: withAmounts && s.count ? `드린 마음 ${won(s.gave)} · 받은 마음 ${won(s.received)}` : null,
  };
}

export function cardMessage(m: CardModel, link: string): string {
  return [`[경조사비 장부] ${m.title}`, m.headline, ...m.rows.map((r) => `· ${r.label} ${r.value}`), ...(m.amountLine ? [m.amountLine] : []), `나도 장부 쓰기: ${link}`].join('\n');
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

function fit(x: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number) {
  let s = size;
  x.font = `${weight} ${s}px ${FONT}`;
  while (s > 20 && x.measureText(text).width > max) {
    s -= 2;
    x.font = `${weight} ${s}px ${FONT}`;
  }
}

export function drawYearCard(m: CardModel): string {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f4f6f9';
  x.fillRect(0, 0, 1080, 1350);

  // 봉투 모양 머리(차분한 남색 띠)
  x.fillStyle = '#2b3a55';
  round(x, 56, 64, 968, 300, 40);
  x.fill();
  x.fillStyle = '#ffffff';
  x.textAlign = 'left';
  x.font = `700 36px ${FONT}`;
  x.fillText('경조사비 장부', 112, 150);
  fit(x, m.title, 800, 64, 860);
  x.fillText(m.title, 112, 236);
  x.fillStyle = '#c9d3e3';
  fit(x, m.headline, 700, 40, 860);
  x.fillText(m.headline, 112, 306);

  // 종류별 줄
  const top = 404;
  const rowH = 120;
  const n = Math.max(m.rows.length, 1);
  x.fillStyle = '#ffffff';
  round(x, 56, top, 968, rowH * n + 32, 40);
  x.fill();
  m.rows.forEach((r, i) => {
    const y = top + 16 + i * rowH;
    if (i > 0) {
      x.strokeStyle = '#eceff3';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(104, y);
      x.lineTo(976, y);
      x.stroke();
    }
    x.textAlign = 'left';
    x.fillStyle = '#333d4b';
    x.font = `700 44px ${FONT}`;
    x.fillText(r.label, 112, y + 74);
    x.textAlign = 'right';
    x.fillStyle = '#191f28';
    fit(x, r.value, 800, 48, 560);
    x.fillText(r.value, 968, y + 76);
  });
  if (!m.rows.length) {
    x.textAlign = 'center';
    x.fillStyle = '#6b7684';
    x.font = `600 40px ${FONT}`;
    x.fillText('올해 기록을 남기면 여기에 정리돼요', 540, top + 92);
  }

  x.textAlign = 'center';
  if (m.amountLine) {
    x.fillStyle = '#333d4b';
    fit(x, m.amountLine, 700, 38, 940);
    x.fillText(m.amountLine, 540, top + rowH * n + 124);
  }
  x.fillStyle = '#6b7684';
  x.font = `500 28px ${FONT}`;
  x.fillText('이름은 넣지 않았어요 · 토스에서 「경조사비 장부」', 540, 1290);
  return c.toDataURL('image/png');
}
