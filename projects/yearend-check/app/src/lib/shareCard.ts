// 공유 카드(1080x1350): '나의 연말정산 준비도 7/9' — 진행 고리 + 할 일 목록(체크 표시).
// 금액·이름 같은 개인 정보는 넣지 않는다. 글자는 코드로 그린다. 문구(cardTexts)는 순수 함수로 테스트하고, 그리기는 브라우저에서.
import type { Item } from './checklist';

export const CARD_W = 1080;
export const CARD_H = 1350;
export const LIST_X = 96;
export const LIST_W = CARD_W - LIST_X * 2;
export const LIST_TOP = 610;
export const ROW_H = 64;

export type CardTexts = { kicker: string; title: string; score: string; line: string; rows: { text: string; on: boolean }[]; foot: string };

export function cardTexts(year: number, items: readonly Item[], checked: readonly string[], line: string): CardTexts {
  const set = new Set(checked);
  const done = items.filter((i) => set.has(i.id)).length;
  return {
    kicker: `${year}년 몫 · 12월 체크`,
    title: '나의 연말정산 준비도',
    score: `${done}/${items.length}`,
    line,
    rows: items.map((i) => ({ text: i.short, on: set.has(i.id) })),
    foot: "토스 '연말정산 12월 체크' · 참고용",
  };
}

/** 공유 글(금액 없음). link는 토스 공유 링크(없으면 빈 글) */
export function shareMessage(year: number, done: number, total: number, link: string): string {
  const head = `나의 연말정산 준비도 ${done}/${total} (${year}년 몫 12월 체크)`;
  const body = done >= total ? '12월 31일 전에 할 일을 다 확인했어요.' : '12월 31일 전에 할 일, 같이 확인해 봐요.';
  return [head, body, link].filter(Boolean).join('\n');
}

const FONT = `'Toss Product Sans', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;
const GREEN = '#0d7353';

/** 둥근 사각형. roundRect는 iOS 16부터라 iOS 15를 위해 arcTo로 그린다 */
function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** 가로 글이 폭을 넘으면 끝을 '…'로 */
function fitLine(g: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (g.measureText(text).width <= maxW) return text;
  let t = [...text];
  while (t.length > 1 && g.measureText(`${t.join('')}…`).width > maxW) t = t.slice(0, -1);
  return `${t.join('')}…`;
}

export function drawShareCard(T: CardTexts, ratio: number): string {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas 없음');
  const bg = g.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, '#f1f9f4');
  bg.addColorStop(1, '#d9eee3');
  g.fillStyle = bg;
  g.fillRect(0, 0, CARD_W, CARD_H);

  // 눈송이 대신 작은 점(12월 느낌, 글자 없음)
  g.fillStyle = 'rgba(13,115,83,0.08)';
  for (const [x, y, r] of [[120, 120, 14], [960, 160, 10], [880, 470, 18], [170, 450, 10], [1000, 330, 8], [80, 300, 7]]) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#3f6152';
  g.font = `700 38px ${FONT}`;
  g.fillText(T.kicker, CARD_W / 2, 112);
  g.fillStyle = '#14261e';
  g.font = `800 68px ${FONT}`;
  g.fillText(T.title, CARD_W / 2, 192);

  // 진행 고리
  const cx = CARD_W / 2;
  const cy = 368;
  const R = 118;
  g.lineWidth = 34;
  g.lineCap = 'round';
  g.strokeStyle = '#c4e2d3';
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.stroke();
  if (ratio > 0) {
    g.strokeStyle = GREEN;
    g.beginPath();
    g.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ratio));
    g.stroke();
  }
  g.fillStyle = '#0b5c43';
  g.font = `800 84px ${FONT}`;
  g.textBaseline = 'middle';
  g.fillText(T.score, cx, cy + 4);

  g.textBaseline = 'alphabetic';
  g.fillStyle = '#14261e';
  g.font = `700 38px ${FONT}`;
  g.fillText(fitLine(g, T.line, LIST_W), CARD_W / 2, 564);

  // 할 일 목록
  const boxH = T.rows.length * ROW_H + 40;
  g.fillStyle = '#ffffff';
  rr(g, LIST_X, LIST_TOP, LIST_W, boxH, 32);
  g.fill();
  T.rows.forEach((row, i) => {
    const y = LIST_TOP + 20 + i * ROW_H + ROW_H / 2;
    const x = LIST_X + 54;
    if (row.on) {
      g.fillStyle = GREEN;
      g.beginPath();
      g.arc(x, y, 20, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(x - 9, y + 1);
      g.lineTo(x - 2, y + 8);
      g.lineTo(x + 10, y - 7);
      g.stroke();
    } else {
      g.strokeStyle = '#b9c9c1';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, y, 18, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = row.on ? '#14261e' : '#7b8c84';
    g.font = `${row.on ? 700 : 600} 36px ${FONT}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(fitLine(g, row.text, LIST_W - 130), x + 42, y + 1);
    if (i < T.rows.length - 1) {
      g.fillStyle = '#edf2ef';
      g.fillRect(x + 42, y + ROW_H / 2 - 1, LIST_W - 130, 2);
    }
  });

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#4d6b5e';
  g.font = `600 30px ${FONT}`;
  g.fillText(T.foot, CARD_W / 2, CARD_H - 48);
  return c.toDataURL('image/png');
}
