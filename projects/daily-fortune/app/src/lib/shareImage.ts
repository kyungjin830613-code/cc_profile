// 공유 카드(1080x1350): 띠·별자리 그림 + 날짜 + 별 + 오늘의 총운 + 행운 색. 생년월일·이름은 넣지 않는다.
import { signSvg, starPath, ttiSvg } from './art';
import { prettyDay } from './dates';
import { STAR_MOOD, type Fortune } from './fortune';
import { SIGNS, TTI } from './zodiac';

export const CARD_W = 1080;
export const CARD_H = 1350;
export const NOTICE = '재미로 보는 운세입니다';

export type CardInput = { fortune: Fortune; index: number };

/** 카드에 쓰는 이름(띠 이름 또는 별자리 이름만, 태어난 해 없음) */
export const cardWho = ({ fortune, index }: CardInput) => (fortune.tab === 'tti' ? `${TTI[index]}띠` : SIGNS[index].name);

/** 공유창에 같이 보낼 글 */
export function cardMessage(input: CardInput): string {
  const f = input.fortune;
  return `${prettyDay(f.day)} ${cardWho(input)} 오늘의 운세\n${f.total}\n행운 색: ${f.color.name}\n(${NOTICE})`;
}

/** 한국어 줄바꿈: 띄어쓰기 단위로, 너무 긴 낱말은 글자 단위로 */
export function wrapText(measure: (s: string) => number, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tryLine = line ? `${line} ${word}` : word;
    if (measure(tryLine) <= maxW) {
      line = tryLine;
      continue;
    }
    if (line) out.push(line);
    line = '';
    for (const ch of word) {
      if (measure(line + ch) > maxW && line) {
        out.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) out.push(line);
  return out;
}

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('그림을 불러오지 못했어요'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', '<svg width="600" height="600" '))}`;
  });
}

const FONT = `'Toss Product Sans', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;

export async function drawShareCard(input: CardInput): Promise<string> {
  const { fortune: f, index } = input;
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas 없음');
  // 바탕: 밤하늘
  const bg = g.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, '#242c6a');
  bg.addColorStop(1, '#0f1233');
  g.fillStyle = bg;
  g.fillRect(0, 0, CARD_W, CARD_H);
  // 작은 별(날짜마다 같은 자리)
  let seed = f.day.split('-').reduce((a, b) => a * 31 + Number(b), 7);
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  g.fillStyle = '#f6dc96';
  for (let i = 0; i < 70; i++) {
    g.globalAlpha = 0.25 + rnd() * 0.5;
    g.beginPath();
    g.arc(rnd() * CARD_W, rnd() * CARD_H * 0.55, 1.5 + rnd() * 2.5, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // 테두리
  g.strokeStyle = 'rgba(233,196,106,0.55)';
  g.lineWidth = 4;
  g.strokeRect(36, 36, CARD_W - 72, CARD_H - 72);

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#e9c46a';
  g.font = `700 40px ${FONT}`;
  g.fillText('오늘의 운세 한 장', CARD_W / 2, 120);
  g.fillStyle = '#ffffff';
  g.font = `600 36px ${FONT}`;
  g.fillText(prettyDay(f.day), CARD_W / 2, 172);

  const img = await loadSvg(f.tab === 'tti' ? ttiSvg(index, 'card') : signSvg(index, 'card'));
  g.drawImage(img, CARD_W / 2 - 200, 210, 400, 400);

  g.fillStyle = '#ffffff';
  g.font = `800 60px ${FONT}`;
  g.fillText(cardWho(input), CARD_W / 2, 690);

  // 별
  const sx = CARD_W / 2 - 2 * 70;
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i < f.stars ? '#f2c94c' : 'rgba(255,255,255,0.18)';
    g.fill(new Path2D(starPath(sx + i * 70, 760, 30)));
  }
  g.fillStyle = '#f6dc96';
  g.font = `700 34px ${FONT}`;
  g.fillText(STAR_MOOD[f.stars], CARD_W / 2, 830);

  // 총운
  g.fillStyle = '#ffffff';
  g.font = `700 50px ${FONT}`;
  // 문장마다 새 줄에서 시작(흐름 한 문장 + 해 볼 행동 한 문장)
  const lines = f.total
    // 뒤돌아보기 정규식((?<=…))은 iOS 16.3 이하에서 앱 전체를 멈추게 해서 쓰지 않는다
    .replace(/\. /g, '.\n')
    .split('\n')
    .flatMap((sentence) => wrapText((s) => g.measureText(s).width, sentence, CARD_W - 200))
    .slice(0, 4);
  lines.forEach((l, i) => g.fillText(l, CARD_W / 2, 920 + i * 70));

  // 행운 색
  const y = 920 + lines.length * 70 + 60;
  g.font = `700 38px ${FONT}`;
  const label = `행운 색  ${f.color.name}   ·   행운 숫자  ${f.number}`;
  const w = g.measureText(label).width;
  const x0 = CARD_W / 2 - (w + 64) / 2;
  g.fillStyle = f.color.hex;
  g.beginPath();
  g.arc(x0 + 22, y - 13, 22, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.7)';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#ffffff';
  g.textAlign = 'left';
  g.fillText(label, x0 + 64, y);

  g.textAlign = 'center';
  g.fillStyle = 'rgba(255,255,255,0.72)';
  g.font = `500 30px ${FONT}`;
  g.fillText(`${NOTICE} · 토스 '오늘의 운세 한 장'`, CARD_W / 2, CARD_H - 80);
  return c.toDataURL('image/png');
}
