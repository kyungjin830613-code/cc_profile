// 공유 카드(1080x1350): '2027 나의 책장' — 그 해에 다 읽은 책을 책등으로 꽂은 책장 + 읽은 권·쪽·날.
// 이름·연락처 같은 개인정보는 넣지 않는다. 배치 계산(shelfLayout)은 순수 함수로 테스트하고, 그리기는 브라우저에서.
import { spineHeight, spineWidth, type Book, type YearStats } from './reading';

export const CARD_W = 1080;
export const CARD_H = 1350;
export const SHELF_X = 96;
export const SHELF_W = CARD_W - SHELF_X * 2;
export const SHELF_TOP = 290;
/** 책장 전체 높이(선반 포함) */
export const SHELF_AREA_H = 720;
export const SPINE_GAP = 6;
/** 넘친 책 수를 적는 자리 폭 */
export const MORE_W = 120;
/** 책이 적으면 큰 책등 2칸, 많으면 작은 책등 3~4칸 */
export const SHELF_MODES = [
  { rows: 2, scale: 1.45 },
  { rows: 3, scale: 1.0 },
  { rows: 4, scale: 0.78 },
] as const;
const BASE_H = 196;
const BASE_W = 48;

/** 책등 색(앱 화면과 같은 순서) */
export const SPINES = ['#9a3b2e', '#2f5d62', '#d4943f', '#3d4f7c', '#6b8f5e', '#c4675a', '#5b4a7a', '#a8865a'];

export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return L > 0.28 ? '#2a1f16' : '#fffaf2';
}

export type Spine = { id: string; title: string; hue: number; x: number; y: number; w: number; h: number; row: number };
export type Shelf = { spines: Spine[]; more: number; boards: number[]; rows: number; rowH: number; plant: { x: number; y: number } | null };

type ShelfBook = Pick<Book, 'id' | 'title' | 'hue' | 'pages'>;

function place(books: ShelfBook[], rows: number, scale: number): Shelf {
  const rowH = SHELF_AREA_H / rows;
  const spines: Spine[] = [];
  const boards = Array.from({ length: rows }, (_, r) => SHELF_TOP + (r + 1) * rowH - 26);
  const maxH = Math.min(BASE_H * scale, rowH - 44);
  let row = 0;
  let x = SHELF_X + 16;
  for (let i = 0; i < books.length; ) {
    const b = books[i];
    const w = Math.round(BASE_W * scale * spineWidth(b.pages));
    const h = Math.round(maxH * spineHeight(b.pages));
    const lastRow = row === rows - 1;
    const remaining = books.length - i - 1;
    const limit = SHELF_X + SHELF_W - 16 - (lastRow && remaining > 0 ? MORE_W : 0);
    if (x + w > limit) {
      if (lastRow) break;
      row++;
      x = SHELF_X + 16;
      continue;
    }
    spines.push({ id: b.id, title: b.title, hue: b.hue, x, y: boards[row] - h, w, h, row });
    x += w + SPINE_GAP;
    i++;
  }
  const more = books.length - spines.length;
  const lastRowUsed = spines.length ? spines[spines.length - 1].row : 0;
  const endX = spines.length ? x : SHELF_X + 16;
  const plant = more === 0 && endX + 110 <= SHELF_X + SHELF_W - 10 ? { x: SHELF_X + SHELF_W - 110, y: boards[lastRowUsed] } : null;
  return { spines, more, boards, rows, rowH, plant };
}

/** 책등을 왼쪽부터 꽂는다. 다 들어가는 가장 큰 책등을 고르고, 그래도 넘치면 마지막 칸 끝에 '+n권' */
export function shelfLayout(books: ShelfBook[]): Shelf {
  let last: Shelf | null = null;
  for (const m of SHELF_MODES) {
    last = place(books, m.rows, m.scale);
    if (last.more === 0) return last;
  }
  return last!;
}

/** 세로 책등에 들어갈 글자(넘치면 잘라서 끝에 '…') */
export function spineChars(title: string, h: number, size: number): string[] {
  const chars = [...title.replace(/\s+/g, ' ').trim()].filter((c, i, a) => !(c === ' ' && a[i - 1] === ' '));
  const max = Math.max(1, Math.floor((h - 44) / (size * 1.06)));
  if (chars.length <= max) return chars;
  return [...chars.slice(0, Math.max(1, max - 1)), '…'];
}

export type CardTexts = { title: string; sub: string; stats: [string, string][]; best: string; foot: string };

export function cardTexts(s: YearStats): CardTexts {
  const sub = s.goal ? (s.count >= s.goal ? `목표 ${s.goal}권을 이뤘어요` : `목표 ${s.goal}권 중 ${s.count}권 읽었어요`) : `${s.count}권을 끝까지 읽었어요`;
  return {
    title: `${s.year} 나의 책장`,
    sub,
    stats: [
      ['읽은 책', `${s.count.toLocaleString('ko-KR')}권`],
      ['기록한 쪽', `${s.pages.toLocaleString('ko-KR')}쪽`],
      ['읽은 날', `${s.days.toLocaleString('ko-KR')}일`],
    ],
    best: s.best ? `올해의 한 권 · ${s.best.title}` : '',
    foot: "토스 '독서 기록장'으로 기록했어요",
  };
}

const FONT = `'Toss Product Sans', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** 가로 글이 폭을 넘으면 끝을 '…'로 */
function fitLine(g: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (g.measureText(text).width <= maxW) return text;
  let t = [...text];
  while (t.length > 1 && g.measureText(`${t.join('')}…`).width > maxW) t = t.slice(0, -1);
  return `${t.join('')}…`;
}

export function drawShareCard(books: Book[], s: YearStats): string {
  const c = document.createElement('canvas');
  c.width = CARD_W;
  c.height = CARD_H;
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas 없음');
  const T = cardTexts(s);
  const bg = g.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, '#fbf6ee');
  bg.addColorStop(1, '#f1e4cf');
  g.fillStyle = bg;
  g.fillRect(0, 0, CARD_W, CARD_H);

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#2a1f16';
  g.font = `800 80px ${FONT}`;
  g.fillText(T.title, CARD_W / 2, 150);
  g.fillStyle = '#7a5b40';
  g.font = `700 40px ${FONT}`;
  g.fillText(T.sub, CARD_W / 2, 220);

  // 책장 틀
  const L = shelfLayout(books);
  g.fillStyle = '#e6d3b6';
  rr(g, SHELF_X - 14, SHELF_TOP - 12, SHELF_W + 28, SHELF_AREA_H + 8, 28);
  g.fill();
  g.fillStyle = '#f7eddd';
  rr(g, SHELF_X, SHELF_TOP, SHELF_W, SHELF_AREA_H - 18, 18);
  g.fill();

  for (const sp of L.spines) {
    const col = SPINES[sp.hue % SPINES.length];
    const ink = inkOn(col);
    g.fillStyle = 'rgba(60,40,20,0.10)';
    rr(g, sp.x + 3, sp.y + 4, sp.w, sp.h, 7);
    g.fill();
    g.fillStyle = col;
    rr(g, sp.x, sp.y, sp.w, sp.h, 7);
    g.fill();
    g.globalAlpha = 0.28;
    g.fillStyle = ink;
    g.fillRect(sp.x, sp.y + 14, sp.w, 4);
    g.fillRect(sp.x, sp.y + sp.h - 18, sp.w, 4);
    g.globalAlpha = 1;
    const size = Math.max(16, Math.min(34, Math.floor(sp.w * 0.5)));
    const chars = spineChars(sp.title, sp.h, size);
    g.fillStyle = ink;
    g.font = `700 ${size}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lh = size * 1.06;
    let y = sp.y + 30 + lh / 2;
    for (const ch of chars) {
      g.save();
      g.translate(sp.x + sp.w / 2, y);
      // 영문·숫자는 눕혀 쓰지 않고 세로로 한 글자씩(책등 느낌)
      g.fillText(ch, 0, 0);
      g.restore();
      y += lh;
    }
  }
  // 선반
  for (const by of L.boards) {
    g.fillStyle = '#b98a5a';
    rr(g, SHELF_X - 14, by, SHELF_W + 28, 20, 6);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,0.08)';
    g.fillRect(SHELF_X, by + 20, SHELF_W, 8);
  }
  if (L.more > 0) {
    const by = L.boards[L.rows - 1];
    g.fillStyle = '#7a5b40';
    rr(g, SHELF_X + SHELF_W - MORE_W - 4, by - 76, MORE_W - 8, 60, 30);
    g.fill();
    g.fillStyle = '#fffaf2';
    g.font = `800 32px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`+${L.more}권`, SHELF_X + SHELF_W - MORE_W / 2 - 8, by - 46);
  }
  if (L.plant) {
    const { x, y } = L.plant;
    g.fillStyle = '#6b8f5e';
    for (const [dx, dy, r] of [[0, -96, 26], [-22, -74, 22], [22, -72, 22], [0, -64, 18]]) {
      g.beginPath();
      g.ellipse(x + 40 + dx, y + dy, r, r * 1.25, dx / 60, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#c4675a';
    g.beginPath();
    g.moveTo(x + 12, y - 52);
    g.lineTo(x + 68, y - 52);
    g.lineTo(x + 60, y);
    g.lineTo(x + 20, y);
    g.closePath();
    g.fill();
  }
  if (!L.spines.length) {
    g.fillStyle = '#a58a70';
    g.font = `700 36px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('첫 책을 꽂을 자리예요', CARD_W / 2, L.boards[0] - 100);
  }

  // 숫자 세 칸
  const boxY = SHELF_TOP + SHELF_AREA_H + 30;
  const boxW = (SHELF_W + 28 - 24) / 3;
  T.stats.forEach(([k, v], i) => {
    const x = SHELF_X - 14 + i * (boxW + 12);
    g.fillStyle = '#fffaf2';
    rr(g, x, boxY, boxW, 132, 24);
    g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#8a6f5a';
    g.font = `700 30px ${FONT}`;
    g.fillText(k, x + boxW / 2, boxY + 50);
    g.fillStyle = '#9a3b2e';
    g.font = `800 48px ${FONT}`;
    g.fillText(fitLine(g, v, boxW - 24), x + boxW / 2, boxY + 108);
  });

  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if (T.best) {
    g.fillStyle = '#2a1f16';
    g.font = `700 34px ${FONT}`;
    g.fillText(fitLine(g, T.best, SHELF_W), CARD_W / 2, boxY + 196);
  }
  g.fillStyle = '#8a6f5a';
  g.font = `600 30px ${FONT}`;
  g.fillText(T.foot, CARD_W / 2, CARD_H - 44);
  return c.toDataURL('image/png');
}
