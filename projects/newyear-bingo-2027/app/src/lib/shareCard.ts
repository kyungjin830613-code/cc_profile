// 공유 카드(1080x1350): 빙고판 + '2027 나의 빙고' + 달성 수. 이름·날짜 같은 개인정보는 넣지 않는다.
// 배치 계산(cardLayout·cardTexts)은 순수 함수로 테스트하고, 그리기(drawShareCard)는 브라우저에서.
import { YEAR } from './dates';
import { bingoCount, cellsInLines, completedLines, doneCount, filledCount, isAllDone, isFreeCell, slotCount, type Board, type Size } from './bingo';
import { fitText, type Measure } from './fit';

export const CARD_W = 1080;
export const CARD_H = 1350;
/** plan: 아직 하나도 안 지운 계획판(도장 없이) / progress: 지금까지 달성한 도장과 빙고 줄 */
export type Variant = 'plan' | 'progress';

export type Rect = { x: number; y: number; w: number; h: number };
export type CardLayout = { board: Rect; gap: number; cell: number; cells: Rect[]; titleY: number; subY: number; footY: number; pad: number };

const GAP: Record<Size, number> = { 3: 20, 4: 16, 5: 12 };
export const BOARD_SIDE = 900;
export const BOARD_TOP = 300;

export function cardLayout(size: Size): CardLayout {
  const gap = GAP[size];
  const x = (CARD_W - BOARD_SIDE) / 2;
  const cell = (BOARD_SIDE - gap * (size - 1)) / size;
  const cells: Rect[] = [];
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++) cells.push({ x: x + c * (cell + gap), y: BOARD_TOP + r * (cell + gap), w: cell, h: cell });
  return { board: { x, y: BOARD_TOP, w: BOARD_SIDE, h: BOARD_SIDE }, gap, cell, cells, titleY: 150, subY: 222, footY: CARD_H - 72, pad: Math.round(cell * 0.1) };
}

/** 칸 안 글자 상자(도장 자리와 여백을 뺀 곳) */
export function textBox(r: Rect, pad: number): Rect {
  return { x: r.x + pad, y: r.y + pad, w: r.w - pad * 2, h: r.h - pad * 2 };
}

/** 카드 글자 크기 범위(칸 크기에 맞춤) */
export const cardFont = (size: Size) => ({ 3: { max: 52, min: 30 }, 4: { max: 40, min: 24 }, 5: { max: 32, min: 20 } })[size];

export type CardTexts = { title: string; sub: string; foot: string };

export function cardTexts(b: Board, v: Variant): CardTexts {
  const title = `${YEAR} 나의 빙고`;
  const foot = `토스 '${YEAR} 새해 목표 빙고'로 만들었어요`;
  const filled = filledCount(b);
  if (v === 'plan') {
    const empty = slotCount(b) - filled;
    return { title, sub: empty > 0 ? `목표 ${filled}개 · 빈칸 ${empty}개는 채워 갈게요` : `아직 비어 있는 빙고판 · 목표 ${filled}개`, foot };
  }
  if (isAllDone(b)) return { title, sub: '올빙고! 한 해를 다 채웠어요', foot };
  const k = bingoCount(b);
  return { title, sub: `${doneCount(b)}/${slotCount(b)}칸 달성 · ${k > 0 ? `빙고 ${k}줄` : '첫 빙고를 향해'}`, foot };
}

/** 공유창에 같이 보낼 글 */
export function cardMessage(b: Board, v: Variant): string {
  const t = cardTexts(b, v);
  return `${t.title}\n${t.sub}\n나도 ${YEAR} 빙고판 만들기 👉`;
}

const FONT = `'Toss Product Sans', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;

export const CARD_COLORS = {
  bg0: '#fff7ec',
  bg1: '#fde9d4',
  ink: '#1d2433',
  sub: '#5b4636',
  cell: '#ffffff',
  cellEmpty: '#f6ece0',
  emptyInk: '#8a6f5a',
  line: '#ead8c3',
  stamp: '#c8372d',
  band: 'rgba(242, 182, 50, 0.38)',
  doneBg: '#fff4ef',
  gold: '#f2b632',
  free: '#1d3a7a',
};

function round(g: CanvasRenderingContext2D, r: Rect, rad: number) {
  g.beginPath();
  g.roundRect(r.x, r.y, r.w, r.h, rad);
}

/** 도장(빨간 동그라미 + 체크) */
export function drawStamp(g: CanvasRenderingContext2D, cx: number, cy: number, rad: number) {
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.18);
  g.strokeStyle = CARD_COLORS.stamp;
  g.globalAlpha = 0.42;
  g.lineWidth = rad * 0.13;
  g.beginPath();
  g.arc(0, 0, rad, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = rad * 0.06;
  g.beginPath();
  g.arc(0, 0, rad * 0.8, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = rad * 0.16;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-rad * 0.42, rad * 0.02);
  g.lineTo(-rad * 0.1, rad * 0.32);
  g.lineTo(rad * 0.45, -rad * 0.3);
  g.stroke();
  g.restore();
}

export async function drawShareCard(b: Board, v: Variant, unit: Measure): Promise<string> {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas 없음');
  const L = cardLayout(b.size);
  const T = cardTexts(b, v);
  const K = CARD_COLORS;
  const bg = g.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, K.bg0);
  bg.addColorStop(1, K.bg1);
  g.fillStyle = bg;
  g.fillRect(0, 0, CARD_W, CARD_H);
  // 새해 색종이(늘 같은 자리)
  let seed = 2027;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const confetti = ['#c8372d', '#f2b632', '#2f7d6d', '#1d3a7a', '#e98a8a'];
  for (let i = 0; i < 46; i++) {
    const x = rnd() * CARD_W;
    const y = rnd() < 0.5 ? 12 + rnd() * 44 : 1300 + rnd() * 40;
    g.save();
    g.translate(x, y);
    g.rotate(rnd() * Math.PI);
    g.globalAlpha = 0.55;
    g.fillStyle = confetti[i % confetti.length];
    g.fillRect(-9, -4, 18, 8);
    g.restore();
  }
  g.globalAlpha = 1;

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = K.ink;
  g.font = `800 84px ${FONT}`;
  g.fillText(T.title, CARD_W / 2, L.titleY);
  g.fillStyle = K.sub;
  g.font = `700 40px ${FONT}`;
  g.fillText(T.sub, CARD_W / 2, L.subY);

  // 판 바탕
  g.fillStyle = K.line;
  round(g, { x: L.board.x - 18, y: L.board.y - 18, w: L.board.w + 36, h: L.board.h + 36 }, 36);
  g.fill();

  const progress = v === 'progress';
  const glow = progress ? cellsInLines(completedLines(b)) : new Set<number>();
  const font = cardFont(b.size);
  const rad = Math.max(14, L.cell * 0.12);
  // 글자는 빙고 줄 위에 쓰려고 나중에 그린다
  const texts: (() => void)[] = [];
  b.cells.forEach((cell, i) => {
    const r = L.cells[i];
    const free = isFreeCell(b, i);
    g.fillStyle = free ? K.free : cell.text ? K.cell : K.cellEmpty;
    round(g, r, rad);
    g.fill();
    if (progress && cell.done && !free) {
      g.fillStyle = K.doneBg;
      round(g, r, rad);
      g.fill();
    }
    if (glow.has(i) && !free) {
      g.fillStyle = K.band;
      round(g, r, rad);
      g.fill();
    }
    if (free) {
      texts.push(() => {
        g.fillStyle = '#ffffff';
        g.font = `800 ${Math.round(font.max * 1.05)}px ${FONT}`;
        g.fillText(String(YEAR), r.x + r.w / 2, r.y + r.h / 2 - font.max * 0.35);
        g.font = `700 ${Math.round(font.min)}px ${FONT}`;
        g.fillText('자유 칸', r.x + r.w / 2, r.y + r.h / 2 + font.max * 0.6);
      });
      return;
    }
    if (!cell.text) {
      g.strokeStyle = K.emptyInk;
      g.globalAlpha = 0.5;
      g.setLineDash([10, 10]);
      g.lineWidth = 3;
      round(g, { x: r.x + 10, y: r.y + 10, w: r.w - 20, h: r.h - 20 }, rad * 0.7);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = 1;
      return;
    }
    if (progress && cell.done) drawStamp(g, r.x + r.w / 2, r.y + r.h / 2, r.w * 0.36);
    const box = textBox(r, L.pad);
    const f = fitText(unit, cell.text, box.w, box.h, { max: font.max, min: font.min, lineHeight: 1.22 });
    texts.push(() => {
      g.font = `700 ${f.size}px ${FONT}`;
      g.fillStyle = K.ink;
      const lh = f.size * 1.22;
      const y0 = r.y + r.h / 2 - ((f.lines.length - 1) * lh) / 2;
      f.lines.forEach((ln, k) => g.fillText(ln, r.x + r.w / 2, y0 + k * lh));
    });
  });

  // 빙고 줄(금빛 선)
  if (progress) {
    const center = (i: number) => ({ x: L.cells[i].x + L.cell / 2, y: L.cells[i].y + L.cell / 2 });
    g.save();
    g.strokeStyle = K.gold;
    g.globalAlpha = 0.6;
    g.lineWidth = Math.max(12, L.cell * 0.075);
    g.lineCap = 'round';
    for (const l of completedLines(b)) {
      const a = center(l.cells[0]);
      const z = center(l.cells[l.cells.length - 1]);
      const ext = 0.3 / b.size;
      g.beginPath();
      g.moveTo(a.x - (z.x - a.x) * ext, a.y - (z.y - a.y) * ext);
      g.lineTo(z.x + (z.x - a.x) * ext, z.y + (z.y - a.y) * ext);
      g.stroke();
    }
    g.restore();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const draw of texts) draw();

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = K.sub;
  g.font = `600 32px ${FONT}`;
  g.fillText(T.foot, CARD_W / 2, L.footY);
  return c.toDataURL('image/png');
}
