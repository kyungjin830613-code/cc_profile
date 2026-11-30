// 공유 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
// 이름은 기본으로 첫 글자만('김○○'). 사용자가 '이름 전체'를 고를 때만 이름을 그대로 넣는다.
import { relUri } from './art';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const CORAL = '#ff6b5c';
const MINT = '#1fae90';

export type CardInfo = {
  nameA: string; // 이미 가린 이름 또는 전체 이름
  nameB: string;
  relId: Parameters<typeof relUri>[0];
  relLabel: string;
  pct: number;
  rev: number;
  rows: number[][];
  reading: string;
  keywords: string[];
  activity: string;
  dateText: string;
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
/** 띄어쓰기 단위로 줄을 나눈다(한 낱말이 너무 길면 글자 단위) */
function wrap(x: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const out: string[] = [];
  let cur = '';
  const push = (line: string) => {
    if (out.length < maxLines) out.push(line);
  };
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (x.measureText(next).width <= width) {
      cur = next;
      continue;
    }
    if (cur) push(cur);
    cur = '';
    for (const ch of Array.from(word)) {
      if (x.measureText(cur + ch).width > width && cur) {
        push(cur);
        cur = ch;
      } else cur += ch;
    }
  }
  if (cur) {
    if (out.length < maxLines) out.push(cur);
    else out[maxLines - 1] = out[maxLines - 1].replace(/.$/u, '…');
  }
  return out;
}

/** 공유 문구 맨 앞: '우리 둘의 친구 궁합은 87%!' (이름 없음) */
export const headline = (relLabel: string, pct: number) => `우리 둘의 ${relLabel} 궁합은 ${pct}%!`;

export async function drawMatchCard(s: CardInfo): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;

  const bg = x.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#fff0e3');
  bg.addColorStop(1, '#ffd0c6');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  x.textAlign = 'left';
  x.fillStyle = CORAL;
  x.font = `800 42px ${FONT}`;
  x.fillText('이름 궁합', 72, 108);
  x.textAlign = 'right';
  x.fillStyle = '#8a6f66';
  x.font = `600 32px ${FONT}`;
  x.fillText(s.dateText, 1008, 108);

  // 관계
  const icon = await loadImg(relUri(s.relId));
  x.font = `800 38px ${FONT}`;
  const relText = `${s.relLabel} 궁합`;
  const rw = x.measureText(relText).width + 140;
  x.fillStyle = '#ffffff';
  round(x, 540 - rw / 2, 150, rw, 76, 38);
  x.fill();
  if (icon) x.drawImage(icon, 540 - rw / 2 + 14, 158, 60, 60);
  x.textAlign = 'left';
  x.fillStyle = '#3b2a2a';
  x.fillText(relText, 540 - rw / 2 + 92, 202);

  // 이름(가린 이름 기본)
  x.textAlign = 'center';
  x.font = `800 60px ${FONT}`;
  const gap = 70;
  x.fillStyle = CORAL;
  x.textAlign = 'right';
  x.fillText(s.nameA, 540 - gap, 310);
  x.fillStyle = MINT;
  x.textAlign = 'left';
  x.fillText(s.nameB, 540 + gap, 310);
  x.textAlign = 'center';
  x.fillStyle = '#c9a89a';
  x.fillText('×', 540, 306);

  // 작은 획수 피라미드
  const cell = 62;
  const rowH = 50;
  const top = 372;
  x.font = `800 30px ${FONT}`;
  x.textBaseline = 'middle';
  s.rows.forEach((row, ri) => {
    const w = row.length * cell;
    row.forEach((n, i) => {
      const cx = 540 - w / 2 + cell / 2 + i * cell;
      const cy = top + ri * rowH;
      const last = ri === s.rows.length - 1;
      x.fillStyle = ri === 0 ? (i % 2 === 0 ? '#ffc9be' : '#bfeee0') : last ? CORAL : '#ffffffcc';
      x.beginPath();
      x.arc(cx, cy, 23, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = last ? '#ffffff' : '#5a4540';
      x.fillText(String(n), cx, cy + 1);
    });
  });
  x.textBaseline = 'alphabetic';

  // 큰 %
  const pctY = 905;
  x.fillStyle = '#3b2a2a';
  x.font = `900 210px ${FONT}`;
  x.fillText(`${s.pct}%`, 540, pctY - 40);
  x.font = `700 34px ${FONT}`;
  const revText = `순서를 바꾸면 ${s.rev}%`;
  const vw = x.measureText(revText).width + 60;
  x.fillStyle = '#ffffffb0';
  round(x, 540 - vw / 2, pctY - 6, vw, 60, 30);
  x.fill();
  x.fillStyle = '#8a6f66';
  x.fillText(revText, 540, pctY + 36);

  // 풀이·키워드·함께 할 일
  const boxTop = 985;
  x.fillStyle = '#ffffff';
  round(x, 72, boxTop, 936, 270, 40);
  x.fill();
  x.textAlign = 'left';
  x.fillStyle = '#191f28';
  x.font = `700 36px ${FONT}`;
  let y = boxTop + 66;
  for (const r of wrap(x, s.reading, 840, 2)) {
    x.fillText(r, 120, y);
    y += 50;
  }
  y += 14;
  x.font = `700 28px ${FONT}`;
  let kx = 120;
  for (const k of s.keywords) {
    const t = `#${k}`;
    const kw = x.measureText(t).width + 32;
    if (kx + kw > 960) break;
    x.fillStyle = '#fff0eb';
    round(x, kx, y - 34, kw, 48, 24);
    x.fill();
    x.fillStyle = CORAL;
    x.fillText(t, kx + 16, y);
    kx += kw + 10;
  }
  y += 62;
  x.fillStyle = '#4e5968';
  x.font = `600 30px ${FONT}`;
  for (const r of wrap(x, `오늘 함께: ${s.activity}`, 840, 1)) x.fillText(r, 120, y);

  x.textAlign = 'center';
  x.fillStyle = '#8a6f66';
  x.font = `500 28px ${FONT}`;
  x.fillText('재미로 보는 놀이입니다 · 토스에서 「이름 궁합」', 540, 1306);
  return c.toDataURL('image/png');
}
