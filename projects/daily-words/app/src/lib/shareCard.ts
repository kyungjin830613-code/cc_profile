// '오늘의 단어 카드'(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
// 카드에는 내 기록과 단어만 넣는다(다른 사람과 비교하는 말 없음, 개인정보 없음).
import { plantStage, plantSvg, svgUri } from './art';
import { shortDay, weekdayKo } from './dates';
import { BY_ID, type Word } from './words';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const POS: Record<string, string> = { 명: '명사', 동: '동사', 형: '형용사', 부: '부사' };

export interface CardModel {
  title: string;
  date: string;
  words: Word[];
  streakLine: string;
  stage: number;
}

export function cardModel(ids: string[], day: string, streak: number, learned: number): CardModel {
  const words = ids.map((id) => BY_ID[id]).filter(Boolean).slice(0, 5);
  return {
    title: `오늘의 영단어 ${words.length}개`,
    date: `${shortDay(day)}(${weekdayKo(day)})`,
    words,
    streakLine: streak >= 2 ? `${streak}일째 이어서 공부 중 · 배운 단어 ${learned}개` : `배운 단어 ${learned}개`,
    stage: plantStage(learned).id,
  };
}

/** 메시지로 보낼 글(단어 목록 그대로라 받은 사람도 같이 외울 수 있다) */
export function cardMessage(m: CardModel, link: string): string {
  return [`[하루 영단어] ${m.date} ${m.title}`, ...m.words.map((w) => `· ${w.en} — ${w.ko}`), m.streakLine, `같이 외워요: ${link}`].join('\n');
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

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
}

/** 글자가 칸보다 길면 글자 크기를 줄인다 */
function fit(x: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number): number {
  let s = size;
  x.font = `${weight} ${s}px ${FONT}`;
  while (s > 20 && x.measureText(text).width > max) {
    s -= 2;
    x.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

export async function drawWordCard(m: CardModel): Promise<string> {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;
  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#e8f3ff');
  bg.addColorStop(1, '#f3fbf6');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  // 머리글
  x.textAlign = 'left';
  x.fillStyle = '#1b64da';
  x.font = `800 38px ${FONT}`;
  x.fillText('하루 영단어', 72, 112);
  x.fillStyle = '#191f28';
  fit(x, m.title, 800, 70, 700);
  x.fillText(m.title, 72, 196);
  x.fillStyle = '#4e5968';
  x.font = `600 34px ${FONT}`;
  x.fillText(m.date, 72, 252);

  const plant = await loadImg(svgUri(plantSvg(m.stage)));
  if (plant) x.drawImage(plant, 820, 70, 200, 200);

  // 단어 목록
  const top = 300;
  const rowH = 150;
  const n = Math.max(m.words.length, 1);
  x.fillStyle = '#ffffff';
  round(x, 56, top, 968, rowH * n + 24, 40);
  x.fill();
  m.words.forEach((w, i) => {
    const y = top + 12 + i * rowH;
    if (i > 0) {
      x.strokeStyle = '#eef1f4';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(100, y);
      x.lineTo(980, y);
      x.stroke();
    }
    x.textAlign = 'left';
    x.fillStyle = '#191f28';
    fit(x, w.en, 800, 56, 600);
    x.fillText(w.en, 100, y + 70);
    const pos = POS[w.pos] ?? w.pos;
    x.font = `700 26px ${FONT}`;
    const pw = x.measureText(pos).width + 28;
    x.fillStyle = '#e8f3ff';
    round(x, 100, y + 92, pw, 40, 20);
    x.fill();
    x.fillStyle = '#1b64da';
    x.fillText(pos, 114, y + 121);
    x.fillStyle = '#4e5968';
    fit(x, w.ko, 700, 34, 700 - pw);
    x.fillText(w.ko, 100 + pw + 18, y + 123);
  });

  x.textAlign = 'center';
  x.fillStyle = '#333d4b';
  x.font = `700 34px ${FONT}`;
  x.fillText(m.streakLine, 540, top + rowH * n + 100);
  x.fillStyle = '#6b7684';
  x.font = `500 28px ${FONT}`;
  x.fillText('토스에서 「하루 영단어」', 540, 1290);
  return c.toDataURL('image/png');
}
