// 스노우볼 속 장면 8종(canvas 직접 그림, 글자 없음).
// 좌표: 유리 구 중심 (0,0), 반지름 1, 아래가 +y. 그리는 쪽이 translate(cx,cy)·scale(R) 해 둔다.
// 장면마다 두 겹: back(하늘·먼 풍경) → [먼 눈송이] → front(주인공·바닥 눈 언덕) → [가까운 눈송이]
// 계절 장식 수준만: 트리 꼭대기는 별 대신 둥근 빛 방울, 사람이나 상징물은 그리지 않는다.
import { FLOOR_TOP, floorY, seeded } from './snow';

export type SceneId = 'snowman' | 'village' | 'tree' | 'lighthouse' | 'cabin' | 'cat' | 'sled' | 'sunrise';
export type Scene = { id: SceneId; name: string; desc: string; /** 받침 색 */ base: [string, string]; /** 공유 카드 바탕 */ card: [string, string] };

export const SCENES: Scene[] = [
  { id: 'snowman', name: '눈사람', desc: '빨간 목도리 두른 눈사람', base: ['#c7463f', '#7d2422'], card: ['#1f3f78', '#5e86c9'] },
  { id: 'village', name: '작은 마을', desc: '불 켜진 지붕 낮은 마을', base: ['#6a4a8c', '#3b2756'], card: ['#1b2350', '#4a4f8f'] },
  { id: 'tree', name: '트리', desc: '빛 방울 달린 커다란 나무', base: ['#2f7a55', '#17452f'], card: ['#0f3b3a', '#2c7a6c'] },
  { id: 'lighthouse', name: '등대와 바다', desc: '노을 바다를 비추는 등대', base: ['#2a5f9e', '#163762'], card: ['#3a2f6b', '#d0787a'] },
  { id: 'cabin', name: '산장', desc: '오로라 아래 따뜻한 산장', base: ['#8a5a36', '#4f311c'], card: ['#0c2433', '#1f6b62'] },
  { id: 'cat', name: '고양이', desc: '목도리 두른 졸린 고양이', base: ['#d07a9a', '#8a3f5c'], card: ['#5b3f8c', '#e3a0b8'] },
  { id: 'sled', name: '썰매', desc: '선물 싣고 언덕 위 썰매', base: ['#c9922f', '#80561a'], card: ['#24518a', '#86b5e0'] },
  { id: 'sunrise', name: '새해 해돋이', desc: '바다 위로 떠오르는 새해 해', base: ['#e08a3c', '#9a4d1c'], card: ['#2b2a6b', '#f0a070'] },
];

export const sceneIndex = (id: SceneId) => SCENES.findIndex((s) => s.id === id);

type C = CanvasRenderingContext2D;

function vgrad(x: C, y0: number, y1: number, stops: string[]) {
  const g = x.createLinearGradient(0, y0, 0, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}
function rgrad(x: C, cx: number, cy: number, r: number, stops: [number, string][]) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  for (const [k, c] of stops) g.addColorStop(k, c);
  return g;
}
function circle(x: C, cx: number, cy: number, r: number, fill: string | CanvasGradient) {
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.fillStyle = fill;
  x.fill();
}
function ellipse(x: C, cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient) {
  x.beginPath();
  x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  x.fillStyle = fill;
  x.fill();
}
function poly(x: C, pts: number[], fill: string | CanvasGradient) {
  x.beginPath();
  x.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
  x.closePath();
  x.fillStyle = fill;
  x.fill();
}
function rect(x: C, l: number, t: number, w: number, h: number, fill: string | CanvasGradient) {
  x.fillStyle = fill;
  x.fillRect(l, t, w, h);
}
function sky(x: C, stops: string[]) {
  rect(x, -1.1, -1.1, 2.2, 2.2, vgrad(x, -1, 0.6, stops));
}
function stars(x: C, n: number, seed: number, maxY = 0.1, color = '#ffffff') {
  const r = seeded(seed);
  x.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * 0.95;
    const sx = Math.cos(a) * d;
    const sy = Math.sin(a) * d;
    if (sy > maxY) continue;
    x.globalAlpha = 0.35 + r() * 0.6;
    x.beginPath();
    x.arc(sx, sy, 0.004 + r() * 0.007, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
}
/** 먼 언덕·산 실루엣 */
function hills(x: C, base: number, amp: number, freq: number, phase: number, fill: string | CanvasGradient) {
  x.beginPath();
  x.moveTo(-1.1, 1.1);
  for (let i = 0; i <= 44; i++) {
    const px = -1.1 + (2.2 * i) / 44;
    const py = base - amp * (0.6 * Math.sin(px * freq + phase) + 0.4 * Math.sin(px * freq * 2.3 + phase * 1.7));
    x.lineTo(px, py);
  }
  x.lineTo(1.1, 1.1);
  x.closePath();
  x.fillStyle = fill;
  x.fill();
}
/** 앞쪽 눈 언덕(눈송이가 쌓이는 바닥과 같은 곡선) */
function ground(x: C, top = '#f4f8ff', bottom = '#c9d6ec') {
  x.beginPath();
  x.moveTo(-1.1, floorY(-1.1));
  for (let i = 0; i <= 40; i++) {
    const px = -1.1 + (2.2 * i) / 40;
    x.lineTo(px, floorY(px));
  }
  x.lineTo(1.1, 1.1);
  x.lineTo(-1.1, 1.1);
  x.closePath();
  x.fillStyle = vgrad(x, FLOOR_TOP, 1, [top, bottom]);
  x.fill();
  // 눈 언덕의 은은한 그림자 줄
  x.strokeStyle = 'rgba(120,150,200,0.25)';
  x.lineWidth = 0.012;
  x.beginPath();
  x.ellipse(-0.35, 0.66, 0.3, 0.03, 0, 0, Math.PI);
  x.stroke();
  x.beginPath();
  x.ellipse(0.4, 0.7, 0.26, 0.025, 0, 0, Math.PI);
  x.stroke();
}
/** 눈 덮인 침엽수 */
function pine(x: C, cx: number, by: number, h: number, w: number, green: string, dark: string, snow = '#f5f9ff') {
  rect(x, cx - w * 0.07, by - h * 0.12, w * 0.14, h * 0.14, '#6b4a33');
  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const tTop = by - h + (i * h) / (tiers + 0.6);
    const tBot = by - h * 0.1 - ((tiers - 1 - i) * h) / (tiers * 1.9);
    const tw = w * (0.55 + i * 0.25);
    poly(x, [cx, tTop, cx + tw / 2, tBot, cx - tw / 2, tBot], i % 2 ? dark : green);
    // 가지 끝 눈
    x.beginPath();
    x.moveTo(cx - tw / 2, tBot);
    x.quadraticCurveTo(cx - tw / 4, tBot - h * 0.06, cx, tBot - h * 0.02);
    x.quadraticCurveTo(cx + tw / 4, tBot - h * 0.07, cx + tw / 2, tBot);
    x.quadraticCurveTo(cx, tBot + h * 0.03, cx - tw / 2, tBot);
    x.fillStyle = snow;
    x.fill();
  }
  // 꼭대기 눈
  poly(x, [cx, by - h, cx + w * 0.09, by - h + h * 0.12, cx - w * 0.09, by - h + h * 0.12], snow);
}
function glowDot(x: C, cx: number, cy: number, r: number, rgb: string, a = 1) {
  x.fillStyle = rgrad(x, cx, cy, r, [
    [0, `rgba(${rgb},${a})`],
    [0.35, `rgba(${rgb},${a * 0.5})`],
    [1, `rgba(${rgb},0)`],
  ]);
  x.fillRect(cx - r, cy - r, r * 2, r * 2);
}
/** 눈 덮인 박공지붕 집 */
function house(x: C, cx: number, by: number, w: number, h: number, wall: string, roof: string, lit = true) {
  const top = by - h;
  rect(x, cx - w / 2, top, w, h, wall);
  // 벽 아래 그늘
  rect(x, cx - w / 2, by - h * 0.12, w, h * 0.12, 'rgba(0,0,0,0.12)');
  // 지붕
  const rh = h * 0.75;
  poly(x, [cx - w / 2 - w * 0.12, top + 0.005, cx, top - rh, cx + w / 2 + w * 0.12, top + 0.005], roof);
  // 지붕 눈
  x.beginPath();
  x.moveTo(cx - w / 2 - w * 0.14, top + 0.01);
  x.lineTo(cx, top - rh - 0.012);
  x.lineTo(cx + w / 2 + w * 0.14, top + 0.01);
  x.quadraticCurveTo(cx + w * 0.3, top - rh * 0.25, cx + w * 0.2, top - rh * 0.3);
  x.quadraticCurveTo(cx, top - rh * 0.55, cx - w * 0.2, top - rh * 0.32);
  x.quadraticCurveTo(cx - w * 0.35, top - rh * 0.2, cx - w / 2 - w * 0.14, top + 0.01);
  x.fillStyle = '#f6f9ff';
  x.fill();
  // 창문
  const ww = w * 0.22;
  const wh = h * 0.3;
  for (const ox of [-w * 0.22, w * 0.22]) {
    if (lit) glowDot(x, cx + ox, top + h * 0.38, ww * 1.6, '255,200,110', 0.55);
    rect(x, cx + ox - ww / 2, top + h * 0.38 - wh / 2, ww, wh, lit ? '#ffd27a' : '#41507a');
    x.strokeStyle = 'rgba(80,50,30,0.65)';
    x.lineWidth = 0.008;
    x.strokeRect(cx + ox - ww / 2, top + h * 0.38 - wh / 2, ww, wh);
    x.beginPath();
    x.moveTo(cx + ox, top + h * 0.38 - wh / 2);
    x.lineTo(cx + ox, top + h * 0.38 + wh / 2);
    x.stroke();
  }
}
function smoke(x: C, cx: number, cy: number, n: number, color = 'rgba(235,240,255,0.35)') {
  for (let i = 0; i < n; i++) circle(x, cx + Math.sin(i * 1.3) * 0.03 + i * 0.025, cy - i * 0.07, 0.03 + i * 0.012, color);
}
function scarf(x: C, cx: number, cy: number, w: number, color: string, stripe: string) {
  x.beginPath();
  x.ellipse(cx, cy, w / 2, w * 0.13, 0, 0, Math.PI * 2);
  x.fillStyle = color;
  x.fill();
  poly(x, [cx + w * 0.18, cy, cx + w * 0.34, cy, cx + w * 0.4, cy + w * 0.5, cx + w * 0.22, cy + w * 0.52], color);
  x.strokeStyle = stripe;
  x.lineWidth = w * 0.05;
  x.beginPath();
  x.moveTo(cx + w * 0.24, cy + w * 0.4);
  x.lineTo(cx + w * 0.39, cy + w * 0.39);
  x.stroke();
}

// ───────── 장면 ─────────
const BACK: Record<SceneId, (x: C) => void> = {
  snowman(x) {
    sky(x, ['#163266', '#3a62a8', '#8fb2e4', '#d9e8fb']);
    stars(x, 26, 3, -0.2);
    circle(x, 0.48, -0.5, 0.11, rgrad(x, 0.48, -0.5, 0.11, [[0, '#fffbe8'], [0.8, '#f8eecb'], [1, '#f0e2b0']]));
    glowDot(x, 0.48, -0.5, 0.35, '255,245,210', 0.35);
    hills(x, 0.3, 0.1, 2.2, 0.4, '#a9c2e8');
    hills(x, 0.42, 0.07, 3.1, 1.6, '#c6d7f1');
  },
  village(x) {
    sky(x, ['#0d1238', '#1e2a66', '#3b4a8f', '#6e7bb8']);
    stars(x, 60, 11, 0.05);
    circle(x, -0.5, -0.55, 0.09, '#fff6d8');
    circle(x, -0.47, -0.57, 0.08, '#2a3574');
    hills(x, 0.15, 0.18, 1.8, 2.1, '#2c3878');
    hills(x, 0.3, 0.09, 2.6, 0.3, '#46529a');
  },
  tree(x) {
    sky(x, ['#0a2a33', '#12474d', '#2a6f6a', '#79b3a5']);
    const r = seeded(21);
    for (let i = 0; i < 16; i++) {
      const bx = r() * 1.8 - 0.9;
      const by = r() * 1.2 - 0.9;
      glowDot(x, bx, by, 0.05 + r() * 0.08, i % 3 ? '255,220,150' : '180,240,220', 0.28);
    }
    hills(x, 0.38, 0.06, 2.4, 1.1, '#5f9c90');
  },
  lighthouse(x) {
    sky(x, ['#2c2a66', '#6a4c8f', '#d07c86', '#f6b98a']);
    stars(x, 18, 5, -0.45);
    // 바다
    rect(x, -1.1, 0.12, 2.2, 1, vgrad(x, 0.12, 0.6, ['#3d5f9e', '#1d3a70']));
    x.strokeStyle = 'rgba(255,210,190,0.45)';
    x.lineWidth = 0.01;
    for (let i = 0; i < 7; i++) {
      const wy = 0.18 + i * 0.05;
      x.beginPath();
      x.moveTo(-0.7 + (i % 2) * 0.2, wy);
      x.lineTo(-0.45 + (i % 2) * 0.2, wy);
      x.moveTo(0.1 - (i % 3) * 0.1, wy + 0.02);
      x.lineTo(0.3 - (i % 3) * 0.1, wy + 0.02);
      x.stroke();
    }
    // 불빛 줄기
    poly(x, [0.28, -0.39, -1.1, -0.75, -1.1, -0.05], vgrad(x, -0.75, -0.05, ['rgba(255,240,190,0.0)', 'rgba(255,240,190,0.34)', 'rgba(255,240,190,0.0)']));
  },
  cabin(x) {
    sky(x, ['#061626', '#0d2b3d', '#164556', '#2c6b70']);
    stars(x, 50, 9, 0.0);
    // 오로라
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      x.moveTo(-1.1, -0.35 + k * 0.08);
      for (let i = 0; i <= 30; i++) {
        const px = -1.1 + (2.2 * i) / 30;
        x.lineTo(px, -0.45 + k * 0.08 + Math.sin(px * 2.6 + k) * 0.12);
      }
      for (let i = 30; i >= 0; i--) {
        const px = -1.1 + (2.2 * i) / 30;
        x.lineTo(px, -0.2 + k * 0.08 + Math.sin(px * 2.6 + k + 0.4) * 0.12);
      }
      x.closePath();
      x.fillStyle = vgrad(x, -0.6, -0.05, ['rgba(120,255,200,0)', `rgba(${k === 1 ? '160,140,255' : '110,240,190'},0.33)`, 'rgba(120,255,200,0)']);
      x.fill();
    }
    hills(x, 0.12, 0.22, 2.0, 0.7, '#1c3d4c');
    // 먼 산 눈 꼭대기
    hills(x, 0.3, 0.1, 3.0, 2.2, '#2f5a66');
  },
  cat(x) {
    sky(x, ['#4a3a86', '#8a63ab', '#d595b6', '#f6cfd6']);
    stars(x, 24, 15, -0.3);
    circle(x, -0.42, -0.42, 0.2, rgrad(x, -0.42, -0.42, 0.2, [[0, '#fff8ee'], [1, '#f7e2d0']]));
    glowDot(x, -0.42, -0.42, 0.5, '255,240,230', 0.3);
    hills(x, 0.35, 0.06, 2.0, 0.2, '#e4b9cc');
  },
  sled(x) {
    sky(x, ['#2c5a9a', '#5f8fcc', '#a7c9ec', '#e8f2fc']);
    // 구름
    for (const [cx, cy, s] of [[-0.45, -0.5, 1], [0.35, -0.62, 0.8]]) {
      circle(x, cx, cy, 0.1 * s, 'rgba(255,255,255,0.85)');
      circle(x, cx + 0.1 * s, cy + 0.02, 0.08 * s, 'rgba(255,255,255,0.85)');
      circle(x, cx - 0.1 * s, cy + 0.03, 0.07 * s, 'rgba(255,255,255,0.85)');
    }
    hills(x, 0.1, 0.2, 1.4, 2.6, '#cfe0f4');
    for (const px of [-0.7, -0.55, 0.62, 0.75]) pine(x, px, 0.18 + Math.abs(px) * 0.05, 0.22, 0.16, '#5b8f86', '#4a7a72');
  },
  sunrise(x) {
    sky(x, ['#1e2160', '#5a3f86', '#e0789a', '#ffc58a']);
    stars(x, 20, 31, -0.5);
    // 해
    glowDot(x, 0, 0.08, 0.75, '255,190,120', 0.55);
    x.save();
    x.beginPath();
    x.rect(-1.1, -1.1, 2.2, 1.18);
    x.clip();
    circle(x, 0, 0.08, 0.24, rgrad(x, 0, 0.08, 0.24, [[0, '#fff3c4'], [0.7, '#ffd27a'], [1, '#ffb15c']]));
    x.restore();
    // 바다 + 해 그림자
    rect(x, -1.1, 0.08, 2.2, 1, vgrad(x, 0.08, 0.6, ['#c9708a', '#4b3c7c']));
    x.fillStyle = 'rgba(255,220,150,0.7)';
    for (let i = 0; i < 6; i++) {
      const w = 0.22 - i * 0.03;
      x.fillRect(-w / 2, 0.11 + i * 0.05, w, 0.015);
    }
    // 새
    x.strokeStyle = 'rgba(60,40,90,0.7)';
    x.lineWidth = 0.012;
    for (const [bx, by, s] of [[-0.4, -0.35, 1], [-0.28, -0.42, 0.8], [0.38, -0.3, 0.9]]) {
      x.beginPath();
      x.moveTo(bx - 0.05 * s, by - 0.02 * s);
      x.quadraticCurveTo(bx - 0.02 * s, by - 0.04 * s, bx, by);
      x.quadraticCurveTo(bx + 0.02 * s, by - 0.04 * s, bx + 0.05 * s, by - 0.02 * s);
      x.stroke();
    }
  },
};

const FRONT: Record<SceneId, (x: C) => void> = {
  snowman(x) {
    pine(x, -0.66, 0.58, 0.42, 0.3, '#2f7a5c', '#28674e');
    pine(x, 0.7, 0.6, 0.34, 0.25, '#2f7a5c', '#28674e');
    ground(x);
    const body = (cx: number, cy: number, r: number) =>
      circle(x, cx, cy, r, rgrad(x, cx - r * 0.35, cy - r * 0.4, r * 1.3, [[0, '#ffffff'], [0.6, '#eef3fb'], [1, '#c6d3ea']]));
    ellipse(x, 0.02, 0.56, 0.3, 0.05, 'rgba(90,120,170,0.25)');
    body(0, 0.34, 0.25);
    body(0, 0.03, 0.18);
    body(0, -0.24, 0.135);
    // 팔
    x.strokeStyle = '#6b4a33';
    x.lineWidth = 0.022;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-0.16, 0.0);
    x.lineTo(-0.38, -0.12);
    x.moveTo(-0.32, -0.09);
    x.lineTo(-0.36, -0.18);
    x.moveTo(0.16, 0.0);
    x.lineTo(0.37, -0.14);
    x.moveTo(0.31, -0.1);
    x.lineTo(0.4, -0.08);
    x.stroke();
    // 단추
    for (const by of [-0.02, 0.06, 0.25, 0.37]) circle(x, 0, by, 0.017, '#33394a');
    // 목도리
    scarf(x, 0, -0.12, 0.27, '#d8443c', '#f6c94c');
    // 얼굴
    circle(x, -0.045, -0.27, 0.016, '#262b38');
    circle(x, 0.045, -0.27, 0.016, '#262b38');
    poly(x, [0, -0.235, 0.14, -0.21, 0, -0.205], '#f08a2c');
    x.strokeStyle = '#3b3f4c';
    x.lineWidth = 0.01;
    x.beginPath();
    x.arc(0, -0.2, 0.05, 0.25 * Math.PI, 0.75 * Math.PI);
    x.stroke();
    circle(x, -0.08, -0.22, 0.02, 'rgba(255,140,150,0.45)');
    circle(x, 0.08, -0.22, 0.02, 'rgba(255,140,150,0.45)');
    // 털모자
    x.beginPath();
    x.moveTo(-0.13, -0.31);
    x.quadraticCurveTo(-0.12, -0.47, 0, -0.48);
    x.quadraticCurveTo(0.12, -0.47, 0.13, -0.31);
    x.closePath();
    x.fillStyle = '#d8443c';
    x.fill();
    rect(x, -0.14, -0.33, 0.28, 0.045, '#f6c94c');
    circle(x, 0, -0.49, 0.04, '#ffffff');
  },
  village(x) {
    house(x, -0.52, 0.47, 0.3, 0.24, '#e0a47a', '#8f3b46');
    house(x, 0.02, 0.44, 0.36, 0.32, '#f2d1a5', '#3f5aa8');
    house(x, 0.53, 0.48, 0.28, 0.22, '#b9c6e6', '#6a3f86');
    // 굴뚝·연기
    rect(x, 0.1, -0.11, 0.05, 0.12, '#7a4a3a');
    rect(x, 0.095, -0.12, 0.06, 0.02, '#f6f9ff');
    smoke(x, 0.13, -0.18, 4);
    // 가로등
    rect(x, -0.21, 0.2, 0.018, 0.3, '#2a2f4a');
    glowDot(x, -0.2, 0.18, 0.16, '255,210,130', 0.7);
    circle(x, -0.2, 0.18, 0.035, '#ffe6a8');
    ground(x);
    // 발자국
    x.fillStyle = 'rgba(140,160,200,0.45)';
    for (let i = 0; i < 6; i++) ellipse(x, -0.3 + i * 0.1, 0.62 + (i % 2) * 0.03, 0.018, 0.01, 'rgba(140,160,200,0.45)');
  },
  tree(x) {
    ground(x);
    ellipse(x, 0, 0.55, 0.42, 0.05, 'rgba(40,80,90,0.25)');
    rect(x, -0.045, 0.42, 0.09, 0.12, '#6b4a33');
    const tiers = [
      [-0.6, 0.12, 0.2],
      [-0.4, 0.28, 0.3],
      [-0.18, 0.46, 0.43],
    ];
    tiers.forEach(([top, bot, half], i) => {
      poly(x, [0, top, half, bot, -half, bot], i % 2 ? '#256b4c' : '#2f8059');
      x.beginPath();
      x.moveTo(-half, bot);
      x.quadraticCurveTo(-half / 2, bot - 0.05, 0, bot - 0.015);
      x.quadraticCurveTo(half / 2, bot - 0.06, half, bot);
      x.quadraticCurveTo(0, bot + 0.025, -half, bot);
      x.fillStyle = '#f4f9ff';
      x.fill();
    });
    // 줄 장식
    x.strokeStyle = '#f4c95a';
    x.lineWidth = 0.012;
    for (const [y0, w] of [[-0.05, 0.16], [0.17, 0.26], [0.36, 0.36]]) {
      x.beginPath();
      x.moveTo(-w, y0);
      x.quadraticCurveTo(0, y0 + 0.08, w, y0 - 0.02);
      x.stroke();
    }
    // 방울
    const balls: [number, number, string][] = [
      [-0.08, -0.12, '#e2504a'], [0.1, -0.02, '#4aa3e2'], [-0.15, 0.1, '#f4c95a'], [0.18, 0.2, '#e2504a'],
      [-0.22, 0.3, '#4aa3e2'], [0.05, 0.31, '#f4c95a'], [0.27, 0.4, '#d66ad0'], [-0.3, 0.42, '#e2504a'],
    ];
    for (const [bx, by, c] of balls) {
      circle(x, bx, by, 0.032, c);
      circle(x, bx - 0.01, by - 0.012, 0.009, 'rgba(255,255,255,0.8)');
    }
    // 꼭대기 빛 방울
    glowDot(x, 0, -0.63, 0.18, '255,226,140', 0.9);
    circle(x, 0, -0.63, 0.045, '#fff2c2');
    // 선물 상자
    const gift = (gx: number, w: number, h: number, c: string, rib: string) => {
      rect(x, gx - w / 2, 0.56 - h, w, h, c);
      rect(x, gx - 0.01, 0.56 - h, 0.02, h, rib);
      rect(x, gx - w / 2, 0.56 - h * 0.6, w, 0.018, rib);
      circle(x, gx - 0.025, 0.56 - h - 0.01, 0.022, rib);
      circle(x, gx + 0.025, 0.56 - h - 0.01, 0.022, rib);
    };
    gift(-0.38, 0.15, 0.12, '#e2504a', '#f6e27a');
    gift(0.36, 0.13, 0.16, '#4a7ee2', '#ffffff');
    gift(0.52, 0.1, 0.09, '#f4c95a', '#d8443c');
  },
  lighthouse(x) {
    // 바위섬
    x.beginPath();
    x.moveTo(0.0, 0.5);
    x.quadraticCurveTo(0.1, 0.12, 0.3, 0.1);
    x.quadraticCurveTo(0.55, 0.1, 0.68, 0.5);
    x.closePath();
    x.fillStyle = '#4b4a6e';
    x.fill();
    // 등대
    const top = -0.38;
    poly(x, [0.24, 0.2, 0.32, 0.2 - 0.001, 0.3, top + 0.06, 0.26, top + 0.06], '#f6f3f0');
    // 빨간 띠
    for (const [a, b] of [[0.13, 0.05], [-0.03, -0.11], [-0.19, -0.26]]) {
      const w0 = 0.04 + ((a - top) / (0.2 - top)) * 0.04;
      const w1 = 0.04 + ((b - top) / (0.2 - top)) * 0.04;
      poly(x, [0.28 - w0, a, 0.28 + w0, a, 0.28 + w1, b, 0.28 - w1, b], '#d8443c');
    }
    rect(x, 0.23, top + 0.04, 0.1, 0.025, '#3a3d5c');
    glowDot(x, 0.28, top - 0.01, 0.28, '255,238,170', 0.95);
    rect(x, 0.245, top - 0.05, 0.07, 0.08, '#fff1b8');
    poly(x, [0.225, top - 0.05, 0.335, top - 0.05, 0.28, top - 0.12], '#d8443c');
    // 작은 집
    rect(x, 0.42, 0.06, 0.13, 0.12, '#f2e6da');
    poly(x, [0.4, 0.065, 0.485, -0.01, 0.57, 0.065], '#3f5aa8');
    rect(x, 0.47, 0.1, 0.035, 0.04, '#ffd27a');
    // 앞 눈 언덕 + 작은 배
    ground(x, '#f4f6ff', '#cdd3ec');
    poly(x, [-0.62, 0.3, -0.32, 0.3, -0.37, 0.36, -0.58, 0.36], '#8a4b3a');
    rect(x, -0.475, 0.12, 0.012, 0.18, '#6b4a33');
    poly(x, [-0.465, 0.13, -0.465, 0.28, -0.34, 0.28], '#fff6e8');
  },
  cabin(x) {
    pine(x, -0.72, 0.6, 0.5, 0.3, '#215a4a', '#1b4a3d');
    pine(x, 0.74, 0.62, 0.46, 0.28, '#215a4a', '#1b4a3d');
    pine(x, 0.56, 0.52, 0.34, 0.2, '#2a6a57', '#215a4a');
    // 통나무 집
    const l = -0.36;
    const w = 0.66;
    const bt = 0.48;
    const h = 0.32;
    rect(x, l, bt - h, w, h, '#8a5a36');
    x.strokeStyle = '#5e3a20';
    x.lineWidth = 0.01;
    for (let i = 1; i < 6; i++) {
      x.beginPath();
      x.moveTo(l, bt - h + (i * h) / 6);
      x.lineTo(l + w, bt - h + (i * h) / 6);
      x.stroke();
    }
    for (let i = 0; i < 6; i++) {
      circle(x, l - 0.005, bt - h + ((i + 0.5) * h) / 6, 0.022, '#a87448');
      circle(x, l + w + 0.005, bt - h + ((i + 0.5) * h) / 6, 0.022, '#a87448');
    }
    // 지붕(눈)
    poly(x, [l - 0.09, bt - h + 0.01, -0.03, bt - h - 0.3, l + w + 0.09, bt - h + 0.01], '#6b3d26');
    x.beginPath();
    x.moveTo(l - 0.11, bt - h + 0.02);
    x.lineTo(-0.03, bt - h - 0.33);
    x.lineTo(l + w + 0.11, bt - h + 0.02);
    x.quadraticCurveTo(0.2, bt - h - 0.02, 0.05, bt - h - 0.06);
    x.quadraticCurveTo(-0.15, bt - h - 0.01, l - 0.11, bt - h + 0.02);
    x.fillStyle = '#f4f9ff';
    x.fill();
    // 굴뚝·연기
    rect(x, 0.12, bt - h - 0.26, 0.06, 0.14, '#7a4a3a');
    rect(x, 0.112, bt - h - 0.275, 0.076, 0.025, '#f6f9ff');
    smoke(x, 0.15, bt - h - 0.34, 5, 'rgba(220,235,245,0.3)');
    // 창(따뜻한 빛)
    glowDot(x, -0.16, bt - 0.17, 0.25, '255,190,100', 0.6);
    rect(x, -0.23, bt - 0.23, 0.14, 0.12, '#ffcf6e');
    x.strokeStyle = '#5e3a20';
    x.lineWidth = 0.012;
    x.strokeRect(-0.23, bt - 0.23, 0.14, 0.12);
    x.beginPath();
    x.moveTo(-0.16, bt - 0.23);
    x.lineTo(-0.16, bt - 0.11);
    x.moveTo(-0.23, bt - 0.17);
    x.lineTo(-0.09, bt - 0.17);
    x.stroke();
    // 문
    rect(x, 0.07, bt - 0.2, 0.11, 0.2, '#5e3a20');
    circle(x, 0.155, bt - 0.1, 0.01, '#f4c95a');
    // 장작 더미
    for (let i = 0; i < 3; i++) circle(x, 0.36 + i * 0.045, bt - 0.02, 0.022, '#a87448');
    circle(x, 0.38, bt - 0.06, 0.022, '#a87448');
    ground(x);
  },
  cat(x) {
    ground(x, '#fbf6ff', '#e2d2ec');
    ellipse(x, 0.02, 0.55, 0.32, 0.045, 'rgba(140,90,140,0.22)');
    const fur = '#f0a560';
    const furDark = '#d98443';
    // 꼬리
    x.strokeStyle = fur;
    x.lineWidth = 0.07;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(0.2, 0.48);
    x.quadraticCurveTo(0.48, 0.5, 0.42, 0.28);
    x.stroke();
    // 몸
    ellipse(x, 0, 0.3, 0.26, 0.25, rgrad(x, -0.08, 0.2, 0.4, [[0, '#f6bb7c'], [1, furDark]]));
    ellipse(x, 0, 0.36, 0.14, 0.16, '#fff1e2');
    // 앞발
    ellipse(x, -0.09, 0.52, 0.065, 0.04, '#fff1e2');
    ellipse(x, 0.09, 0.52, 0.065, 0.04, '#fff1e2');
    // 머리
    const hy = -0.08;
    poly(x, [-0.21, hy - 0.06, -0.19, hy - 0.27, -0.06, hy - 0.16], fur);
    poly(x, [0.21, hy - 0.06, 0.19, hy - 0.27, 0.06, hy - 0.16], fur);
    poly(x, [-0.18, hy - 0.09, -0.175, hy - 0.21, -0.1, hy - 0.15], '#f7b7c4');
    poly(x, [0.18, hy - 0.09, 0.175, hy - 0.21, 0.1, hy - 0.15], '#f7b7c4');
    ellipse(x, 0, hy, 0.23, 0.19, rgrad(x, -0.06, hy - 0.06, 0.3, [[0, '#f8c48c'], [1, fur]]));
    // 줄무늬
    x.strokeStyle = furDark;
    x.lineWidth = 0.02;
    for (const dx of [-0.05, 0, 0.05]) {
      x.beginPath();
      x.moveTo(dx, hy - 0.18);
      x.lineTo(dx * 0.8, hy - 0.12);
      x.stroke();
    }
    ellipse(x, 0, hy + 0.08, 0.1, 0.07, '#fff1e2');
    // 감은 눈
    x.strokeStyle = '#4a3226';
    x.lineWidth = 0.014;
    for (const ex of [-0.09, 0.09]) {
      x.beginPath();
      x.arc(ex, hy - 0.01, 0.035, 0.15 * Math.PI, 0.85 * Math.PI);
      x.stroke();
    }
    poly(x, [-0.02, hy + 0.05, 0.02, hy + 0.05, 0, hy + 0.075], '#e2707e');
    x.beginPath();
    x.moveTo(0, hy + 0.075);
    x.quadraticCurveTo(-0.02, hy + 0.1, -0.04, hy + 0.09);
    x.moveTo(0, hy + 0.075);
    x.quadraticCurveTo(0.02, hy + 0.1, 0.04, hy + 0.09);
    x.stroke();
    // 수염
    x.strokeStyle = 'rgba(90,60,50,0.55)';
    x.lineWidth = 0.007;
    for (const s of [-1, 1])
      for (const dy of [0.05, 0.08]) {
        x.beginPath();
        x.moveTo(s * 0.11, hy + dy);
        x.lineTo(s * 0.26, hy + dy - 0.02 + (dy - 0.05));
        x.stroke();
      }
    circle(x, -0.14, hy + 0.05, 0.028, 'rgba(255,130,150,0.45)');
    circle(x, 0.14, hy + 0.05, 0.028, 'rgba(255,130,150,0.45)');
    // 목도리
    scarf(x, 0, 0.1, 0.36, '#4a7ee2', '#ffffff');
    // 털실 뭉치
    circle(x, -0.42, 0.5, 0.075, '#e2504a');
    x.strokeStyle = 'rgba(255,255,255,0.45)';
    x.lineWidth = 0.008;
    for (let i = 0; i < 3; i++) {
      x.beginPath();
      x.arc(-0.42, 0.5, 0.075, (0.2 + i * 0.6) * Math.PI, (0.7 + i * 0.6) * Math.PI);
      x.stroke();
    }
  },
  sled(x) {
    // 비탈 언덕
    x.beginPath();
    x.moveTo(-1.1, 0.05);
    x.quadraticCurveTo(-0.2, 0.08, 0.3, 0.38);
    x.lineTo(1.1, 0.5);
    x.lineTo(1.1, 1.1);
    x.lineTo(-1.1, 1.1);
    x.closePath();
    x.fillStyle = vgrad(x, 0, 0.6, ['#f7fbff', '#d6e3f4']);
    x.fill();
    // 썰매 자국
    x.strokeStyle = 'rgba(150,175,210,0.6)';
    x.lineWidth = 0.008;
    for (const o of [0, 0.03]) {
      x.beginPath();
      x.moveTo(-1.0, 0.1 + o);
      x.quadraticCurveTo(-0.5, 0.11 + o, -0.25, 0.2 + o);
      x.stroke();
    }
    pine(x, -0.62, 0.12, 0.4, 0.26, '#2f7a5c', '#28674e');
    ground(x);
    // 썰매(기울어짐)
    x.save();
    x.translate(0.05, 0.35);
    x.rotate(0.32);
    x.strokeStyle = '#8a5a36';
    x.lineWidth = 0.022;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-0.26, 0.06);
    x.lineTo(0.2, 0.06);
    x.quadraticCurveTo(0.3, 0.06, 0.3, -0.03);
    x.stroke();
    for (const sx of [-0.18, 0.12]) {
      x.beginPath();
      x.moveTo(sx, 0.06);
      x.lineTo(sx, 0.0);
      x.stroke();
    }
    rect(x, -0.27, -0.03, 0.47, 0.04, '#c7463f');
    rect(x, -0.27, -0.03, 0.47, 0.012, '#e26a5f');
    // 선물
    rect(x, -0.2, -0.17, 0.14, 0.14, '#4a7ee2');
    rect(x, -0.14, -0.17, 0.02, 0.14, '#f6e27a');
    rect(x, -0.2, -0.11, 0.14, 0.02, '#f6e27a');
    circle(x, -0.15, -0.18, 0.02, '#f6e27a');
    circle(x, -0.11, -0.18, 0.02, '#f6e27a');
    rect(x, -0.03, -0.12, 0.12, 0.09, '#f4c95a');
    rect(x, 0.02, -0.12, 0.018, 0.09, '#d8443c');
    // 목도리 걸쳐 둠
    x.strokeStyle = '#2f9a6a';
    x.lineWidth = 0.03;
    x.beginPath();
    x.moveTo(0.1, -0.04);
    x.quadraticCurveTo(0.16, -0.1, 0.2, -0.02);
    x.stroke();
    x.restore();
    pine(x, 0.68, 0.6, 0.36, 0.24, '#2f7a5c', '#28674e');
  },
  sunrise(x) {
    // 앞 언덕 + 소나무 실루엣
    ground(x, '#fde9e2', '#e5bfc4');
    for (const [px, h] of [[-0.62, 0.36], [-0.48, 0.26], [0.58, 0.32], [0.7, 0.22]]) pine(x, px, floorY(px) + 0.02, h, h * 0.62, '#3d3466', '#332b58', '#fbe6e6');
    // 눈 위 햇살
    x.fillStyle = 'rgba(255,214,150,0.35)';
    x.beginPath();
    x.ellipse(0, 0.6, 0.3, 0.04, 0, 0, Math.PI * 2);
    x.fill();
  },
};

/** 장면 한 겹 그리기. 그리는 쪽이 구 좌표로 변환해 둔 상태여야 한다 */
export function drawSceneLayer(x: C, id: SceneId, layer: 'back' | 'front') {
  x.save();
  (layer === 'back' ? BACK : FRONT)[id](x);
  x.restore();
}
