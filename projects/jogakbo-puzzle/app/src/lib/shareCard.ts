// 공유 카드 그리기(브라우저 canvas). 배치·문구는 shareLayout.ts(순수 함수, 테스트됨).
import type { GameState } from './game';
import type { Palette } from './palettes';
import { cardLayout, cardTexts } from './shareLayout';

const FONT = `'Toss Product Sans', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif`;

/** 천 무늬(색 번호마다 다름): 0 민무늬, 1 빗금, 2 점, 3 격자, 4 가로 줄, 5 잔꽃 */
export function drawFabric(g: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, kind: number) {
  const r = s * 0.16;
  g.save();
  g.beginPath();
  g.roundRect(x, y, s, s, r);
  g.fillStyle = color;
  g.fill();
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.28)';
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.lineWidth = s * 0.06;
  const k = kind % 6;
  if (k === 1) for (let t = -s; t < s * 2; t += s * 0.25) { g.beginPath(); g.moveTo(x + t, y); g.lineTo(x + t + s, y + s); g.stroke(); }
  if (k === 2) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x + s * (0.2 + 0.3 * i), y + s * (0.2 + 0.3 * j), s * 0.06, 0, Math.PI * 2); g.fill(); }
  if (k === 3) for (let t = s * 0.33; t < s; t += s * 0.33) { g.beginPath(); g.moveTo(x + t, y); g.lineTo(x + t, y + s); g.moveTo(x, y + t); g.lineTo(x + s, y + t); g.stroke(); }
  if (k === 4) for (let t = s * 0.2; t < s; t += s * 0.3) g.fillRect(x, y + t, s, s * 0.08);
  if (k === 5) { g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.14, 0, Math.PI * 2); g.fill(); for (let a = 0; a < 4; a++) { g.beginPath(); g.arc(x + s / 2 + Math.cos(a * Math.PI / 2) * s * 0.24, y + s / 2 + Math.sin(a * Math.PI / 2) * s * 0.24, s * 0.08, 0, Math.PI * 2); g.fill(); } }
  g.restore();
  // 바느질 땀(점선 테두리)
  g.save();
  g.setLineDash([s * 0.08, s * 0.07]);
  g.strokeStyle = 'rgba(255,255,255,0.75)';
  g.lineWidth = Math.max(2, s * 0.035);
  g.beginPath();
  g.roundRect(x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.8, r * 0.6);
  g.stroke();
  g.restore();
}

export async function drawShareCard(game: GameState, streak: number, palette: Palette): Promise<string> {
  const L = cardLayout();
  const T = cardTexts(game, streak);
  const c = document.createElement('canvas');
  c.width = L.w;
  c.height = L.h;
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas 없음');
  // 한지 바탕
  const bg = g.createLinearGradient(0, 0, 0, L.h);
  bg.addColorStop(0, '#fbf3e4');
  bg.addColorStop(1, '#f1e0c4');
  g.fillStyle = bg;
  g.fillRect(0, 0, L.w, L.h);
  // 한지 결(늘 같은 자리)
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  g.strokeStyle = 'rgba(150, 110, 60, 0.08)';
  g.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const x = rnd() * L.w;
    const y = rnd() * L.h;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 20, y + rnd() * 20 - 10, x + 40 + rnd() * 40, y + rnd() * 10 - 5);
    g.stroke();
  }
  // 위아래 색동 띠
  palette.colors.forEach((col, i) => {
    const w = L.w / 6;
    g.fillStyle = col;
    g.fillRect(i * w, 0, w + 1, 22);
    g.fillRect(i * w, L.h - 22, w + 1, 22);
  });

  g.textAlign = 'center';
  g.fillStyle = '#8a3b2a';
  g.font = `700 40px ${FONT}`;
  g.fillText(T.kicker, L.w / 2, L.kickerY);
  g.fillStyle = '#2b2118';
  g.font = `800 64px ${FONT}`;
  g.fillText(T.title, L.w / 2, L.titleY);
  g.font = `900 120px ${FONT}`;
  g.fillStyle = '#2b2118';
  g.fillText(T.score, L.w / 2, L.scoreY);
  g.font = `600 40px ${FONT}`;
  g.fillStyle = '#5b4636';
  g.fillText(T.meta, L.w / 2, L.metaY);

  // 보자기 판
  const { x, y, size } = L.board;
  g.save();
  g.shadowColor = 'rgba(90, 60, 20, 0.18)';
  g.shadowBlur = 30;
  g.shadowOffsetY = 10;
  g.fillStyle = '#e6d2b0';
  g.beginPath();
  g.roundRect(x, y, size, size, 36);
  g.fill();
  g.restore();
  g.save();
  g.setLineDash([16, 12]);
  g.strokeStyle = 'rgba(120, 80, 40, 0.45)';
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(x + 12, y + 12, size - 24, size - 24, 28);
  g.stroke();
  g.restore();
  for (let r = 0; r < 8; r++)
    for (let col = 0; col < 8; col++) {
      const v = game.board[r * 8 + col];
      const cx = x + L.pad + col * (L.cell + L.gap);
      const cy = y + L.pad + r * (L.cell + L.gap);
      if (v) drawFabric(g, cx, cy, L.cell, palette.colors[v - 1], v - 1);
      else {
        g.fillStyle = '#f5ead6';
        g.beginPath();
        g.roundRect(cx, cy, L.cell, L.cell, L.cell * 0.16);
        g.fill();
      }
    }
  g.font = `600 36px ${FONT}`;
  g.fillStyle = '#5b4636';
  g.fillText(T.foot, L.w / 2, L.footY);
  return c.toDataURL('image/png');
}
