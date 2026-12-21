// 캔버스 그리기: 공책 칸(점선 십자), 연한 글자, 손으로 쓴 선. 살펴보기용 칸판도 같은 그리기로 만든다.
import { compare, judge, toGrid, type Stroke, type Verdict } from './trace';

export const FONT = '"Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
export const inkWidth = (s: number) => Math.max(6, s * 0.075);

export function drawGrid(ctx: CanvasRenderingContext2D, s: number, line: string) {
  ctx.save();
  ctx.strokeStyle = line;
  ctx.lineWidth = Math.max(1, s / 220);
  ctx.setLineDash([s / 40, s / 40]);
  ctx.beginPath();
  ctx.moveTo(s / 2, 0);
  ctx.lineTo(s / 2, s);
  ctx.moveTo(0, s / 2);
  ctx.lineTo(s, s / 2);
  ctx.stroke();
  ctx.restore();
}

export function drawGlyph(ctx: CanvasRenderingContext2D, ch: string, s: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `700 ${Math.round(s * 0.74)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(ch);
  const up = m.actualBoundingBoxAscent || s * 0.55;
  const down = m.actualBoundingBoxDescent || 0;
  const left = m.actualBoundingBoxLeft || 0;
  const right = m.actualBoundingBoxRight || 0;
  // 글자 모양의 실제 상자를 칸 가운데에 둔다
  const x = s / 2 + (left - right) / 2;
  const y = s / 2 + (up - down) / 2;
  ctx.fillText(ch, x, y);
  ctx.restore();
}

export function drawInk(ctx: CanvasRenderingContext2D, strokes: Stroke[], s: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = inkWidth(s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const st of strokes) {
    if (!st.length) continue;
    if (st.length === 1) {
      ctx.beginPath();
      ctx.arc(st[0][0] * s, st[0][1] * s, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(st[0][0] * s, st[0][1] * s);
    for (let i = 1; i < st.length; i++) ctx.lineTo(st[i][0] * s, st[i][1] * s);
    ctx.stroke();
  }
  ctx.restore();
}

const GRID_N = 32;
const WORK = 192;
function offscreen(): CanvasRenderingContext2D | null {
  const c = document.createElement('canvas');
  c.width = WORK;
  c.height = WORK;
  return c.getContext('2d', { willReadFrequently: true });
}

/** 글자 칸판(살펴보기·QA용) */
export function glyphGrid(ch: string): Uint8Array | null {
  const g = offscreen();
  if (!g) return null;
  drawGlyph(g, ch, WORK, '#000');
  return toGrid(g.getImageData(0, 0, WORK, WORK).data, WORK, WORK, GRID_N, 0.2);
}

/** 손으로 쓴 선을 글자와 비교해 '잘 썼어요 / 조금 더 / 선 밖'을 정한다 */
export function analyze(ch: string, strokes: Stroke[]): Verdict {
  const glyph = glyphGrid(ch);
  const k = offscreen();
  if (!glyph || !k) return strokes.length ? 'good' : 'empty';
  drawInk(k, strokes, WORK, '#000');
  const ink = toGrid(k.getImageData(0, 0, WORK, WORK).data, WORK, WORK, GRID_N, 0.05);
  return judge(compare(glyph, ink, GRID_N, 1));
}
export const GRID = GRID_N;
