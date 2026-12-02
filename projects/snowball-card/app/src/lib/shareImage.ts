// 공유 카드 이미지(1080x1350): 스노우볼 그림 + 호칭. 메시지 본문은 사용자가 고르면 넣는다(기본은 넣지 않음 — 링크를 열어야 보이게).
import { stillGlobe, type Look } from './globe';
import { SCENES } from './scenes';
import type { CardData } from './codec';

export const CARD_W = 1080;
export const CARD_H = 1350;
const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

/** 너비에 맞춰 줄 나누기(글자 단위, 낱말이 안 잘리게 띄어쓰기 우선) */
export function wrapLines(measure: (s: string) => number, text: string, maxW: number, maxLines: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const cand = line ? `${line} ${word}` : word;
      if (measure(cand) <= maxW) {
        line = cand;
        continue;
      }
      if (line) out.push(line);
      // 낱말 하나가 너무 길면 글자 단위로
      line = '';
      for (const ch of Array.from(word)) {
        if (measure(line + ch) > maxW) {
          out.push(line);
          line = ch;
        } else line += ch;
      }
    }
    out.push(line);
  }
  if (out.length > maxLines) {
    const cut = out.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/.$/u, '') + '…';
    return cut;
  }
  return out;
}

export function drawShareCard(card: CardData, withMessage: boolean, look: Look = 'normal'): HTMLCanvasElement {
  const sc = SCENES[card.scene] ?? SCENES[0];
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const x = c.getContext('2d')!;
  // 바탕
  const g = x.createLinearGradient(0, 0, 0, CARD_H);
  g.addColorStop(0, sc.card[0]);
  g.addColorStop(1, sc.card[1]);
  x.fillStyle = g;
  x.fillRect(0, 0, CARD_W, CARD_H);
  // 바탕 눈송이
  let seed = card.scene * 97 + 13;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 90; i++) {
    x.globalAlpha = 0.25 + rnd() * 0.5;
    x.beginPath();
    x.arc(rnd() * CARD_W, rnd() * CARD_H, 2 + rnd() * 6, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;

  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#ffffff';
  const from = card.from.trim();
  x.font = `800 58px ${FONT}`;
  x.fillText(from ? `${from}님의 스노우볼` : '스노우볼이 도착했어요', CARD_W / 2, 132);
  x.font = `700 40px ${FONT}`;
  x.globalAlpha = 0.92;
  x.fillText(`To. ${card.to}`, CARD_W / 2, 196);
  x.globalAlpha = 1;

  const globeH = withMessage ? 700 : 900;
  const globeW = withMessage ? 680 : 860;
  const img = stillGlobe(sc.id, globeW, globeH, 1, look, 300);
  x.drawImage(img, (CARD_W - globeW) / 2, 230);

  if (withMessage) {
    // 종이 카드
    const top = 950;
    const h = 300;
    x.save();
    x.shadowColor = 'rgba(0,0,0,0.25)';
    x.shadowBlur = 30;
    x.shadowOffsetY = 10;
    x.fillStyle = '#fffaf0';
    x.beginPath();
    if (typeof x.roundRect === 'function') x.roundRect(90, top, CARD_W - 180, h, 28);
    else x.rect(90, top, CARD_W - 180, h);
    x.fill();
    x.restore();
    x.fillStyle = '#3a2a1e';
    x.font = `600 38px ${FONT}`;
    const lines = wrapLines((s) => x.measureText(s).width, card.msg, CARD_W - 260, 5);
    const lh = 50;
    const y0 = top + h / 2 - ((lines.length - 1) * lh) / 2 + 13;
    lines.forEach((l, i) => x.fillText(l, CARD_W / 2, y0 + i * lh));
  } else {
    x.font = `700 42px ${FONT}`;
    x.fillText('흔들어서 열어 보세요', CARD_W / 2, 1200);
  }
  x.font = `600 28px ${FONT}`;
  x.globalAlpha = 0.85;
  x.fillText('흔들면 눈 오는 스노우볼 카드', CARD_W / 2, 1300);
  x.globalAlpha = 1;
  return c;
}
