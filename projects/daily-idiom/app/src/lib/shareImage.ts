// "오늘의 사자성어" 공유 카드(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
// 바탕(한지·원상·먹 산·매화·낙관)은 글자 없는 SVG이고, 글자는 카드 내용(한자·음·뜻·예문)만 넣는다.
import { cardBgUri } from './art';

const SANS = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const SERIF = '"Noto Serif KR", "Noto Serif CJK KR", "Nanum Myeongjo", "AppleMyungjo", "Batang", serif';
const INK = '#1f1d1a';

export interface CardInfo {
  hanja: string;
  sound: string;
  meaning: string;
  example: string;
  dateText: string;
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
/** 한국어 줄바꿈: 띄어쓰기 단위로 넘기고, 한 단어가 너무 길면 글자 단위로 자른다. 넘치면 마지막 줄 끝을 '…' */
export function wrapText(measure: (s: string) => number, text: string, width: number, maxLines: number): string[] {
  const out: string[] = [];
  let cur = '';
  const words = text.split(' ');
  let cut = false;
  for (let w = 0; w < words.length && !cut; w++) {
    const word = words[w];
    const tryLine = cur ? `${cur} ${word}` : word;
    if (measure(tryLine) <= width) {
      cur = tryLine;
      continue;
    }
    if (cur) {
      out.push(cur);
      cur = '';
      if (out.length === maxLines) {
        cut = true;
        break;
      }
    }
    // 단어 하나가 한 줄보다 길면 글자 단위로
    for (const ch of Array.from(word)) {
      if (measure(cur + ch) > width && cur) {
        out.push(cur);
        cur = '';
        if (out.length === maxLines) {
          cut = true;
          break;
        }
      }
      cur += ch;
    }
  }
  if (!cut && cur) {
    if (out.length < maxLines) out.push(cur);
    else cut = true;
  }
  if (cut) out[maxLines - 1] = out[maxLines - 1].replace(/.$/u, '…');
  return out;
}

/** 공유 문구(카드와 함께 보내는 글) */
export const shareMessage = (sound: string, hanja: string, meaning: string, link: string) => `[하루 사자성어] 오늘의 사자성어: ${sound}(${hanja})\n${meaning}\n나도 하루 3개 익히기: ${link}`;

export async function drawIdiomCard(s: CardInfo): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;
  x.fillStyle = '#f6efe1';
  x.fillRect(0, 0, 1080, 1350);
  const bg = await loadImg(cardBgUri());
  if (bg) x.drawImage(bg, 0, 0, 1080, 1350);

  x.textAlign = 'center';
  x.fillStyle = '#8a3a2a';
  x.font = `800 40px ${SANS}`;
  x.fillText('오늘의 사자성어', 540, 150);
  x.fillStyle = '#6b6257';
  x.font = `600 30px ${SANS}`;
  x.fillText(s.dateText, 540, 200);

  // 한자 크게(원상 안쪽), 글자마다 아래에 음
  const hs = Array.from(s.hanja);
  const ss = Array.from(s.sound);
  const step = 200;
  const left = 540 - step * 1.5;
  x.fillStyle = INK;
  x.font = `700 180px ${SERIF}`;
  hs.forEach((h, i) => x.fillText(h, left + step * i, 540));
  x.fillStyle = '#4a4239';
  x.font = `700 54px ${SANS}`;
  ss.forEach((h, i) => x.fillText(h, left + step * i, 650));

  // 뜻
  x.fillStyle = INK;
  x.font = `800 44px ${SANS}`;
  let y = 800;
  for (const line of wrapText((t) => x.measureText(t).width, s.meaning, 900, 2)) {
    x.fillText(line, 540, y);
    y += 60;
  }

  // 예문 상자
  x.font = `600 36px ${SANS}`;
  const exLines = wrapText((t) => x.measureText(t).width, s.example, 816, 3);
  const boxTop = Math.max(y + 10, 900);
  x.fillStyle = 'rgba(255,255,255,0.72)';
  round(x, 90, boxTop, 900, 110 + exLines.length * 50, 32);
  x.fill();
  x.strokeStyle = 'rgba(31,29,26,0.18)';
  x.lineWidth = 2;
  x.stroke();
  x.textAlign = 'left';
  x.fillStyle = '#a23a2c';
  x.font = `800 30px ${SANS}`;
  x.fillText('오늘 바로 쓰는 예문', 132, boxTop + 62);
  x.fillStyle = '#2b2722';
  x.font = `600 36px ${SANS}`;
  let ey = boxTop + 120;
  for (const line of exLines) {
    x.fillText(line, 132, ey);
    ey += 50;
  }

  x.textAlign = 'left';
  x.fillStyle = '#6b6257';
  x.font = `600 28px ${SANS}`;
  x.fillText('토스에서 「하루 사자성어」', 92, 1252);
  return c.toDataURL('image/png');
}
