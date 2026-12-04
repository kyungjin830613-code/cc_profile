// '정산표 카드'(1080x1350)를 canvas로 그린다. 서버 없이 기기 안에서만 만든다.
// 카드에는 모임 이름·금액·이름(사용자가 넣은 것)만 넣는다. 계좌·전화 정보 칸은 없다.
import { roundingNote, won, type Absorb, type RoundSum, type Settlement } from './settle';

const FONT = '"Toss Product Sans", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const WD = ['일', '월', '화', '수', '목', '금', '토'];

export interface CardRow {
  left: string;
  right: string;
}
export interface CardModel {
  title: string;
  date: string;
  /** 큰 글씨 한 줄(총액 또는 1인당) */
  big: string;
  bigLabel: string;
  sub: string;
  /** 보낼 돈 */
  transfers: CardRow[];
  /** 사람별 부담 */
  people: CardRow[];
  note: string;
}

export function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return '';
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${m}월 ${d}일(${WD[w]})`;
}

export function detailCard(title: string, names: string[], s: Settlement, rounds: RoundSum[], unit: number, absorb: Absorb, day: string): CardModel {
  return {
    title: `${title.trim() || '모임'} 정산`,
    date: dayLabel(day),
    bigLabel: '모두 쓴 돈',
    big: won(s.total),
    sub: rounds.length > 1 ? rounds.map((r) => `${r.round}차 ${won(r.total)}`).join(' · ') : `${names.length}명`,
    transfers: s.transfers.map((t) => ({ left: `${names[t.from]} → ${names[t.to]}`, right: won(t.amount) })),
    people: names.map((n, i) => ({ left: n, right: won(s.owe[i]) })),
    note: s.transfers.length ? roundingNote(s, names, unit, absorb) : '주고받을 돈이 없어요',
  };
}

export function simpleCard(total: number, people: number, each: number, diff: number, day: string): CardModel {
  return {
    title: 'N빵 정산',
    date: dayLabel(day),
    bigLabel: '1인당',
    big: won(each),
    sub: `총 ${won(total)} ÷ ${people}명`,
    transfers: [],
    people: [],
    note: diff > 0 ? `총무가 ${won(diff)} 더 걷어요` : diff < 0 ? `총무가 ${won(-diff)} 더 내요` : '딱 맞게 나눠져요',
  };
}

/** 카드와 함께 보낼 글 */
export function cardMessage(text: string, link: string): string {
  return `${text}\n\n정산기: ${link}`;
}

/** 카드 칸에 들어갈 줄 수(보낼 돈 최대 6줄, 사람은 남은 높이만큼 두 줄씩) */
export function cardLayout(m: CardModel): { transfers: number; people: number } {
  const transfers = Math.min(m.transfers.length, 6);
  const used = transfers ? 90 + transfers * 84 + 40 : 0;
  const room = 900 - used - (m.people.length ? 90 : 0);
  const people = Math.max(0, Math.min(m.people.length, Math.floor(room / 64) * 2));
  return { transfers, people };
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

/** 글자가 칸보다 길면 글자 크기를 줄인다 */
function fit(x: CanvasRenderingContext2D, text: string, weight: number, size: number, max: number): number {
  let s = size;
  x.font = `${weight} ${s}px ${FONT}`;
  while (s > 18 && x.measureText(text).width > max) {
    s -= 2;
    x.font = `${weight} ${s}px ${FONT}`;
  }
  return s;
}

export function drawCard(m: CardModel): string {
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const x = c.getContext('2d')!;
  const bg = x.createLinearGradient(0, 0, 0, 1350);
  bg.addColorStop(0, '#e8f3ff');
  bg.addColorStop(1, '#fff6e5');
  x.fillStyle = bg;
  x.fillRect(0, 0, 1080, 1350);

  // 머리글: 앱 이름, 모임 이름, 날짜
  x.textAlign = 'left';
  x.fillStyle = '#1b64da';
  x.font = `800 36px ${FONT}`;
  x.fillText('N빵 정산기', 72, 104);
  x.fillStyle = '#191f28';
  fit(x, m.title, 800, 64, 560);
  x.fillText(m.title, 72, 184);
  x.fillStyle = '#4e5968';
  x.font = `600 32px ${FONT}`;
  if (m.date) x.fillText(m.date, 72, 236);

  // 오른쪽 위: 큰 금액
  x.textAlign = 'right';
  x.fillStyle = '#6b7684';
  x.font = `700 30px ${FONT}`;
  x.fillText(m.bigLabel, 1008, 104);
  x.fillStyle = '#1b64da';
  fit(x, m.big, 800, 60, 330);
  x.fillText(m.big, 1008, 176);
  x.fillStyle = '#4e5968';
  fit(x, m.sub, 600, 28, 520);
  x.fillText(m.sub, 1008, 228);

  const lay = cardLayout(m);
  let y = 290;
  if (lay.transfers) {
    const h = 90 + lay.transfers * 84 + 20;
    x.fillStyle = '#ffffff';
    round(x, 56, y, 968, h, 40);
    x.fill();
    x.textAlign = 'left';
    x.fillStyle = '#333d4b';
    x.font = `800 34px ${FONT}`;
    x.fillText('이렇게 보내면 끝', 100, y + 64);
    m.transfers.slice(0, lay.transfers).forEach((r, i) => {
      const ry = y + 90 + i * 84;
      if (i > 0) {
        x.strokeStyle = '#eef1f4';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(100, ry);
        x.lineTo(980, ry);
        x.stroke();
      }
      x.textAlign = 'right';
      x.fillStyle = '#1b64da';
      x.font = `800 44px ${FONT}`;
      const aw = x.measureText(r.right).width;
      x.fillText(r.right, 980, ry + 58);
      x.textAlign = 'left';
      x.fillStyle = '#191f28';
      fit(x, r.left, 700, 40, 880 - aw - 40);
      x.fillText(r.left, 100, ry + 56);
    });
    y += h + 20;
  }
  if (m.transfers.length > lay.transfers) {
    x.textAlign = 'center';
    x.fillStyle = '#4e5968';
    x.font = `600 28px ${FONT}`;
    x.fillText(`보낼 돈 ${m.transfers.length - lay.transfers}건 더 있어요(글로 함께 보냈어요)`, 540, y + 10);
    y += 40;
  }
  if (lay.people) {
    const rows = Math.ceil(lay.people / 2);
    const h = 90 + rows * 64 + 16;
    x.fillStyle = '#ffffffcc';
    round(x, 56, y, 968, h, 40);
    x.fill();
    x.textAlign = 'left';
    x.fillStyle = '#333d4b';
    x.font = `800 30px ${FONT}`;
    x.fillText('사람별로 낼 몫', 100, y + 60);
    m.people.slice(0, lay.people).forEach((r, i) => {
      const cx = i % 2 === 0 ? 100 : 560;
      const ry = y + 90 + Math.floor(i / 2) * 64 + 44;
      x.textAlign = 'right';
      x.fillStyle = '#191f28';
      x.font = `700 32px ${FONT}`;
      const aw = x.measureText(r.right).width;
      x.fillText(r.right, cx + 420, ry);
      x.textAlign = 'left';
      x.fillStyle = '#4e5968';
      fit(x, r.left, 600, 32, 420 - aw - 24);
      x.fillText(r.left, cx, ry);
    });
    y += h + 16;
    if (m.people.length > lay.people) {
      x.textAlign = 'center';
      x.fillStyle = '#4e5968';
      x.font = `600 28px ${FONT}`;
      x.fillText(`외 ${m.people.length - lay.people}명은 글에 있어요`, 540, y + 10);
    }
  }
  if (!lay.transfers && !lay.people) {
    // 간단 N빵: 가운데 큰 숫자
    x.textAlign = 'center';
    x.fillStyle = '#ffffff';
    round(x, 56, 330, 968, 600, 48);
    x.fill();
    x.fillStyle = '#4e5968';
    x.font = `700 44px ${FONT}`;
    x.fillText(m.bigLabel, 540, 520);
    x.fillStyle = '#1b64da';
    fit(x, m.big, 800, 140, 860);
    x.fillText(m.big, 540, 690);
    x.fillStyle = '#4e5968';
    fit(x, m.sub, 600, 40, 860);
    x.fillText(m.sub, 540, 790);
  }

  x.textAlign = 'center';
  if (m.note) {
    x.fillStyle = '#333d4b';
    fit(x, m.note, 700, 30, 940);
    // 내용 바로 아래(간단 카드는 큰 숫자 칸 아래)
    x.fillText(m.note, 540, !lay.transfers && !lay.people ? 1010 : Math.min(1236, y + 50));
  }
  x.fillStyle = '#6b7684';
  x.font = `500 26px ${FONT}`;
  x.fillText('토스에서 「N빵 정산기」 · 계산만 해요, 송금은 각자', 540, 1296);
  return c.toDataURL('image/png');
}
