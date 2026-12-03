// 캔버스 그림. 모든 그림은 코드로 그린 도형(그림 파일·글자 없음).
// 세계(360×600)를 화면에 맞게 늘리고, 남는 아래·옆은 마당 바닥으로 채운다.
import { FLIES, LAMP, ROPE } from './lib/skills';
import { H, JAR, W, flyPositions, lampPositions, type Enemy, type Run } from './lib/engine';

export interface View {
  /** CSS 픽셀 크기 */
  cw: number;
  ch: number;
  dpr: number;
  /** 세계 → 화면 배율·위치 */
  s: number;
  ox: number;
  oy: number;
}

export function makeView(cw: number, ch: number, dpr: number): View {
  const s = Math.min(cw / W, ch / H);
  return { cw, ch, dpr, s, ox: (cw - W * s) / 2, oy: 0 };
}

export function toWorld(v: View, x: number, y: number): { x: number; y: number } {
  return { x: (x - v.ox) / v.s, y: (y - v.oy) / v.s };
}

// ───────── 미리 그려 두는 것(빛 번짐) ─────────
const sprites = new Map<string, HTMLCanvasElement>();
function glow(color: string, size: number): HTMLCanvasElement {
  const key = color + size;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(size, size, 0, size, size, size);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, size * 2, size * 2);
  sprites.set(key, c);
  return c;
}

function drawGlow(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number) {
  const sp = glow(color, 64);
  ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
}

// ───────── 배경(마당·지붕·장독대 받침) ─────────
let bgCache: { key: string; canvas: HTMLCanvasElement } | null = null;

function stars(n: number, seed: number) {
  const out: { x: number; y: number; r: number }[] = [];
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) out.push({ x: r(), y: r(), r: 0.6 + r() * 1.2 });
  return out;
}

function drawBackground(v: View): HTMLCanvasElement {
  const key = `${v.cw}x${v.ch}@${v.dpr}`;
  if (bgCache?.key === key) return bgCache.canvas;
  const c = document.createElement('canvas');
  c.width = Math.round(v.cw * v.dpr);
  c.height = Math.round(v.ch * v.dpr);
  const ctx = c.getContext('2d')!;
  ctx.scale(v.dpr, v.dpr);
  // 마당 바닥(밤): 위는 조금 어둡고 아래로 갈수록 달빛에 밝아진다
  const g = ctx.createLinearGradient(0, 0, 0, v.ch);
  g.addColorStop(0, '#2a2850');
  g.addColorStop(0.55, '#3a3762');
  g.addColorStop(1, '#4a4470');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, v.cw, v.ch);

  ctx.save();
  ctx.translate(v.ox, v.oy);
  ctx.scale(v.s, v.s);
  const extraW = v.ox / v.s;
  const extraH = (v.ch - v.oy) / v.s;

  // 달빛 웅덩이
  const mg = ctx.createRadialGradient(JAR.x, JAR.y - 40, 10, JAR.x, JAR.y - 40, 300);
  mg.addColorStop(0, 'rgba(255,243,196,0.16)');
  mg.addColorStop(1, 'rgba(255,243,196,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(-extraW, 0, W + extraW * 2, extraH);

  // 마당 흙 무늬(작은 점)
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const st of stars(90, 7)) {
    ctx.beginPath();
    ctx.ellipse(-extraW + st.x * (W + extraW * 2), 80 + st.y * (extraH - 80), st.r * 2.2, st.r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 디딤돌 길(장독대로 가는 길)
  ctx.fillStyle = 'rgba(160,160,200,0.18)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(JAR.x + (i % 2 ? 14 : -14), 150 + i * 70, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 풀 몇 포기
  ctx.strokeStyle = 'rgba(120,200,140,0.35)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const st of stars(14, 99)) {
    const x = -extraW + st.x * (W + extraW * 2);
    const y = 120 + st.y * 380;
    if (Math.abs(x - JAR.x) < 120 && y > 420) continue;
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + k * 3, y - 6, x + k * 6, y - 11 + Math.abs(k) * 2);
      ctx.stroke();
    }
  }

  // 옆 돌담
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -extraW : W + extraW;
    ctx.fillStyle = '#2f2d52';
    ctx.fillRect(side < 0 ? x0 : x0 - 14 - extraW, 60, 14 + extraW, extraH);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 70; y < extraH; y += 22) {
      ctx.beginPath();
      ctx.ellipse(side < 0 ? x0 + extraW + 6 : x0 - extraW - 6, y + ((y / 22) % 2) * 6, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 지붕(기와): 위쪽 끝을 가로지르고 양 끝이 살짝 들린 처마
  const L = -extraW - 10;
  const R = W + extraW + 10;
  ctx.fillStyle = '#1a1838';
  ctx.beginPath();
  ctx.moveTo(L, -200);
  ctx.lineTo(R, -200);
  ctx.lineTo(R, 30);
  ctx.quadraticCurveTo(W / 2, 74, L, 30);
  ctx.closePath();
  ctx.fill();
  // 기와 골
  ctx.save();
  ctx.clip();
  // 암키와 줄(세로)과 기와 단(가로 물결)
  ctx.strokeStyle = 'rgba(140,150,220,0.13)';
  ctx.lineWidth = 2;
  for (let x = L; x < R; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, -10);
    ctx.lineTo(x, 80);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(140,150,220,0.16)';
  for (let y = 6; y < 70; y += 12) {
    ctx.beginPath();
    for (let x = L; x < R; x += 20) ctx.arc(x + 10, y + Math.abs(x - W / 2) * -0.03, 10, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
  // 처마 끝선(수막새 줄)
  ctx.strokeStyle = '#8f93c9';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(L, 30);
  ctx.quadraticCurveTo(W / 2, 74, R, 30);
  ctx.stroke();
  ctx.fillStyle = '#8f93c9';
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const x = (1 - t) * (1 - t) * L + 2 * (1 - t) * t * (W / 2) + t * t * R;
    const y = (1 - t) * (1 - t) * 30 + 2 * (1 - t) * t * 74 + t * t * 30;
    ctx.beginPath();
    ctx.arc(x, y + 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 장독대 받침(돌)
  const px = JAR.x - 104;
  const py = JAR.y + 6;
  ctx.fillStyle = '#5d5a82';
  roundRect(ctx, px, py, 208, 50, 16);
  ctx.fill();
  ctx.fillStyle = '#77749e';
  roundRect(ctx, px, py, 208, 18, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(px + i * 42, py + 20);
    ctx.lineTo(px + i * 42 - 6, py + 48);
    ctx.stroke();
  }
  ctx.restore();
  bgCache = { key, canvas: c };
  return c;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ───────── 장독 ─────────
export function drawJar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, soot: number) {
  // 몸통: 어깨가 넓고 아래가 좁은 옹기
  ctx.fillStyle = '#6e3d24';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.55, y - r * 0.95);
  ctx.bezierCurveTo(x - r * 1.25, y - r * 0.7, x - r * 1.05, y + r * 0.75, x - r * 0.55, y + r * 0.9);
  ctx.lineTo(x + r * 0.55, y + r * 0.9);
  ctx.bezierCurveTo(x + r * 1.05, y + r * 0.75, x + r * 1.25, y - r * 0.7, x + r * 0.55, y - r * 0.95);
  ctx.closePath();
  ctx.fill();
  // 윤기
  ctx.fillStyle = 'rgba(255,214,170,0.28)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.45, y - r * 0.25, r * 0.16, r * 0.45, -0.25, 0, Math.PI * 2);
  ctx.fill();
  // 띠 무늬
  ctx.strokeStyle = 'rgba(40,18,8,0.45)';
  ctx.lineWidth = Math.max(1.5, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.95, y - r * 0.2);
  ctx.quadraticCurveTo(x, y + r * 0.05, x + r * 0.95, y - r * 0.2);
  ctx.stroke();
  // 뚜껑
  ctx.fillStyle = '#4e2a18';
  ctx.beginPath();
  ctx.ellipse(x, y - r * 0.98, r * 0.66, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5e341f';
  ctx.beginPath();
  ctx.ellipse(x, y - r * 1.12, r * 0.42, r * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a2c';
  ctx.beginPath();
  ctx.ellipse(x, y - r * 1.2, r * 0.12, r * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  // 검댕 얼룩(체력이 줄수록 늘어난다)
  if (soot > 0.05) {
    ctx.fillStyle = `rgba(20,18,30,${Math.min(0.75, soot * 0.85)})`;
    const spots = [
      [-0.4, 0.2, 0.32],
      [0.35, -0.3, 0.26],
      [0.1, 0.5, 0.3],
      [-0.55, -0.45, 0.2],
      [0.6, 0.35, 0.22],
    ];
    const n = Math.ceil(soot * spots.length);
    for (let i = 0; i < n; i++) {
      const [dx, dy, rr] = spots[i];
      ctx.beginPath();
      ctx.arc(x + dx * r, y + dy * r, rr * r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ───────── 도깨비불 ─────────
export function drawWisp(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number, lookX = 0) {
  drawGlow(ctx, 'rgba(120,220,255,0.55)', x, y, size * 3.2);
  const f = Math.sin(t * 9) * 0.12;
  const bob = Math.sin(t * 3) * size * 0.08;
  y += bob;
  // 불꽃 몸
  const gr = ctx.createRadialGradient(x, y + size * 0.3, size * 0.1, x, y, size * 1.4);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.45, '#9ff0ff');
  gr.addColorStop(1, '#3d8bff');
  ctx.fillStyle = gr;
  ctx.beginPath();
  ctx.moveTo(x, y - size * (1.55 + f));
  ctx.bezierCurveTo(x + size * (0.55 + f), y - size * 0.9, x + size * 1.05, y - size * 0.1, x + size * 0.95, y + size * 0.35);
  ctx.arc(x, y + size * 0.35, size * 0.95, 0, Math.PI);
  ctx.bezierCurveTo(x - size * 1.05, y - size * 0.1, x - size * (0.45 - f), y - size * 0.7, x - size * 0.15, y - size * 1.0);
  ctx.quadraticCurveTo(x - size * 0.05, y - size * 1.25, x, y - size * (1.55 + f));
  ctx.fill();
  // 눈·볼
  const ex = Math.max(-1, Math.min(1, lookX)) * size * 0.12;
  ctx.fillStyle = '#183057';
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + k * size * 0.34 + ex, y + size * 0.3, size * 0.1, size * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,140,190,0.6)';
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + k * size * 0.6, y + size * 0.55, size * 0.14, size * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#183057';
  ctx.lineWidth = Math.max(1.2, size * 0.07);
  ctx.beginPath();
  ctx.arc(x + ex, y + size * 0.5, size * 0.13, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

// ───────── 검댕이 ─────────
export function drawSoot(ctx: CanvasRenderingContext2D, e: Pick<Enemy, 'x' | 'y' | 'r' | 'kind' | 'wob' | 'flash'>, lookX: number, lookY: number) {
  const { x, r } = e;
  const y = e.y + Math.sin(e.wob) * r * 0.08;
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.95, r * 0.8, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  // 복슬복슬 몸
  const spikes = e.kind === 'boss' ? 22 : 14;
  ctx.fillStyle = e.flash > 0 ? '#77739f' : e.kind === 'boss' ? '#241a2e' : '#1c1a28';
  ctx.beginPath();
  for (let i = 0; i <= spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const rr = i % 2 ? r * (1.16 + 0.05 * Math.sin(e.wob * 2 + i)) : r * 0.96;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.fill();
  // 모자: 솥검댕이는 솥뚜껑, 대장은 굴뚝
  if (e.kind === 'pot') {
    ctx.fillStyle = '#6d6f86';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.9, r * 0.75, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8c8ea6';
    ctx.beginPath();
    ctx.ellipse(x, y - r * 1.05, r * 0.18, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'boss') {
    ctx.fillStyle = '#9c4a3a';
    ctx.fillRect(x - r * 0.32, y - r * 1.55, r * 0.64, r * 0.7);
    ctx.fillStyle = '#7d3a2e';
    ctx.fillRect(x - r * 0.4, y - r * 1.62, r * 0.8, r * 0.16);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    for (let k = 1; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.32, y - r * 1.55 + k * r * 0.22);
      ctx.lineTo(x + r * 0.32, y - r * 1.55 + k * r * 0.22);
      ctx.stroke();
    }
    // 굴뚝 연기
    ctx.fillStyle = 'rgba(200,200,230,0.35)';
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(x + Math.sin(e.wob + k) * 6, y - r * 1.8 - k * 10, 5 + k * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 눈(장독 쪽을 본다)
  const d = Math.hypot(lookX, lookY) || 1;
  const lx = (lookX / d) * r * 0.1;
  const ly = (lookY / d) * r * 0.1;
  const er = r * (e.kind === 'bean' ? 0.32 : 0.27);
  for (const k of [-1, 1]) {
    const cx = x + k * r * 0.36;
    const cy = y - r * 0.08;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1a28';
    ctx.beginPath();
    ctx.arc(cx + lx, cy + ly, er * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.kind === 'boss') {
    // 심술 눈썹
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + k * r * 0.58, y - r * 0.42);
      ctx.lineTo(x + k * r * 0.18, y - r * 0.32);
      ctx.stroke();
    }
  }
}

function hpBar(ctx: CanvasRenderingContext2D, e: Enemy) {
  const w = e.r * 1.8;
  const y = e.y + e.r * 1.25;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, e.x - w / 2, y, w, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = e.kind === 'boss' ? '#ff9f6b' : '#ffe066';
  roundRect(ctx, e.x - w / 2, y, Math.max(2, w * Math.max(0, e.hp / e.maxHp)), 5, 2.5);
  ctx.fill();
}

// ───────── 청사초롱·금줄 ─────────
export function drawLantern(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  drawGlow(ctx, 'rgba(255,190,110,0.5)', x, y, 30);
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 22);
  ctx.lineTo(x, y - 12);
  ctx.stroke();
  const sw = Math.sin(t * 2) * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sw);
  ctx.fillStyle = '#3d6fd8';
  roundRect(ctx, -9, -12, 18, 11, 4);
  ctx.fill();
  ctx.fillStyle = '#e0453f';
  roundRect(ctx, -9, -2, 18, 12, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,240,180,0.85)';
  ctx.fillRect(-2, -10, 4, 18);
  ctx.fillStyle = '#3a2a20';
  ctx.fillRect(-10, -14, 20, 3);
  ctx.fillRect(-10, 9, 20, 3);
  ctx.fillStyle = '#e0453f';
  ctx.fillRect(-1, 12, 2, 7);
  ctx.restore();
}

function drawRope(ctx: CanvasRenderingContext2D, radius: number, level: number) {
  ctx.strokeStyle = 'rgba(232,210,140,0.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.arc(JAR.x, JAR.y, radius, Math.PI * 1.02, Math.PI * 1.98);
  ctx.stroke();
  ctx.setLineDash([]);
  // 줄 안쪽 은은한 빛
  ctx.fillStyle = 'rgba(255,120,80,0.06)';
  ctx.beginPath();
  ctx.arc(JAR.x, JAR.y, radius, 0, Math.PI * 2);
  ctx.fill();
  // 고추·숯
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * 1.04 + (i / n) * Math.PI * 0.92;
    const x = JAR.x + Math.cos(a) * radius;
    const y = JAR.y + Math.sin(a) * radius;
    if (i % 2 === 0) {
      ctx.fillStyle = '#e8402f';
      ctx.beginPath();
      ctx.ellipse(x, y + 6, 3, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4caf50';
      ctx.fillRect(x - 1.5, y - 2, 3, 3);
    } else if (level >= 3 || i % 4 === 1) {
      ctx.fillStyle = '#26232f';
      ctx.fillRect(x - 3.5, y + 1, 7, 6);
    }
  }
}

// ───────── 한 장면 ─────────
export function render(ctx: CanvasRenderingContext2D, run: Run, v: View, now: number): void {
  ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  ctx.drawImage(drawBackground(v), 0, 0, v.cw, v.ch);
  ctx.save();
  ctx.translate(v.ox, v.oy);
  ctx.scale(v.s, v.s);

  const lv = run.levels;
  if (lv.rope) drawRope(ctx, ROPE[lv.rope]!.radius, lv.rope);

  // 장독 3개(뒤 → 앞)
  const soot = 1 - run.hp / run.maxHp;
  drawJar(ctx, JAR.x, JAR.y - 4, 32, soot);
  drawJar(ctx, JAR.x - 56, JAR.y + 16, 22, soot);
  drawJar(ctx, JAR.x + 56, JAR.y + 16, 22, soot);

  if (lv.lamp) for (const p of lampPositions(LAMP[lv.lamp]!.count)) drawLantern(ctx, p.x, p.y, now);

  // 검댕이
  for (const e of run.enemies) drawSoot(ctx, e, JAR.x - e.x, JAR.y - e.y);
  for (const e of run.enemies) if ((e.kind === 'pot' || e.kind === 'boss') && e.hp < e.maxHp) hpBar(ctx, e);

  // 날아가는 것들
  for (const s of run.shots) {
    if (s.kind === 'needle') {
      const a = Math.atan2(s.vy, s.vx);
      ctx.strokeStyle = '#7be0a8';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x - Math.cos(a) * 7, s.y - Math.sin(a) * 7);
      ctx.lineTo(s.x + Math.cos(a) * 5, s.y + Math.sin(a) * 5);
      ctx.stroke();
    } else {
      const col = s.kind === 'orb' ? 'rgba(130,230,255,0.7)' : 'rgba(255,180,90,0.7)';
      drawGlow(ctx, col, s.x, s.y, s.r * 3);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 효과
  for (const f of run.fx) {
    const k = f.t / f.dur;
    if (f.kind === 'puff') {
      ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - k)})`;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + f.x;
        const d = f.size * (0.3 + k * 0.8);
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, f.size * 0.28 * (1 - k * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      // 반짝 별
      ctx.strokeStyle = `rgba(255,240,170,${1 - k})`;
      ctx.lineWidth = 2;
      const r = 4 + k * 8;
      ctx.beginPath();
      ctx.moveTo(f.x - r, f.y);
      ctx.lineTo(f.x + r, f.y);
      ctx.moveTo(f.x, f.y - r);
      ctx.lineTo(f.x, f.y + r);
      ctx.stroke();
    } else if (f.kind === 'ring') {
      ctx.strokeStyle = `rgba(190,255,160,${0.7 * (1 - k)})`;
      ctx.lineWidth = 6 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size * (0.4 + 0.6 * k), 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.kind === 'beam') {
      const g = ctx.createLinearGradient(0, 0, 0, f.y);
      g.addColorStop(0, 'rgba(255,248,210,0)');
      g.addColorStop(1, `rgba(255,248,210,${0.6 * (1 - k)})`);
      ctx.fillStyle = g;
      ctx.fillRect(f.x - f.size * 0.5, 0, f.size, f.y);
      drawGlow(ctx, `rgba(255,248,210,${0.8 * (1 - k)})`, f.x, f.y, f.size * 1.4);
    } else if (f.kind === 'mote') {
      for (let i = 0; i < Math.min(5, f.size + 1); i++) {
        const x = f.x + Math.sin(i * 2.1 + k * 4) * 10;
        const y = f.y - k * 60 - i * 5;
        drawGlow(ctx, `rgba(255,230,90,${1 - k})`, x, y, 7);
      }
    } else if (f.kind === 'jarhit') {
      ctx.strokeStyle = `rgba(255,120,120,${0.6 * (1 - k)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size + k * 20, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 반딧불 친구
  if (lv.flies) {
    const big = FLIES[lv.flies]!.count >= 5;
    for (const p of flyPositions(run)) {
      drawGlow(ctx, 'rgba(255,230,90,0.8)', p.x, p.y, big ? 15 : 12);
      ctx.fillStyle = '#fff6b0';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 도깨비불
  let near: Enemy | null = null;
  let nd = Infinity;
  for (const e of run.enemies) {
    const d = (e.x - run.px) ** 2 + (e.y - run.py) ** 2;
    if (d < nd) {
      nd = d;
      near = e;
    }
  }
  drawWisp(ctx, run.px, run.py, 15, now, near ? (near.x - run.px) / 60 : 0);

  ctx.restore();
}
