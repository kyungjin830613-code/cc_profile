// 스노우볼 그리기: 장면(두 겹) + 깊이별 눈송이 + 쌓인 눈 + 유리 반사광·가장자리 굴절 + 받침 + 바닥 그림자.
// 화면(실시간)과 장면 고르기 그림·공유 카드·로고(정지)에 같은 코드를 쓴다.
// - 장면은 크기가 바뀔 때만 다시 그려 두고(캐시) 매 프레임에는 이미지로 찍는다.
// - 눈송이는 미리 만든 흐림 단계별 스프라이트를 찍는다(매 프레임 그라디언트를 만들지 않는다).
// - 흔들면 유리 구가 스프링처럼 출렁인다.
import { SnowSim, floorY } from './snow';
import { SCENES, drawSceneLayer, type SceneId } from './scenes';

export type Look = 'normal' | 'christmas' | 'newyear';

type Cv = HTMLCanvasElement;
const mk = (w: number, h: number): Cv => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

/** 눈송이 스프라이트(흐림 4단계) */
function flakeSprite(rgb: string, soft: number): Cv {
  const s = 48;
  const c = mk(s, s);
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  const core = 0.5 - soft * 0.35;
  g.addColorStop(0, `rgba(${rgb},1)`);
  g.addColorStop(core, `rgba(${rgb},${0.95 - soft * 0.4})`);
  g.addColorStop(Math.min(0.95, core + 0.25), `rgba(${rgb},${0.35 - soft * 0.1})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, s, s);
  return c;
}

const LOOK_COLORS: Record<Look, string[]> = {
  normal: ['255,255,255', '240,246,255'],
  christmas: ['255,244,214', '255,230,170', '255,255,255'],
  newyear: ['255,214,232', '206,246,232', '226,214,255', '255,238,180', '255,255,255'],
};

export type Layout = { cx: number; cy: number; R: number };
export function layoutFor(w: number, h: number): Layout {
  const R = Math.min(w * 0.4, h / 2.5);
  return { cx: w / 2, cy: h / 2 - R * 0.13, R };
}

export class GlobeRenderer {
  sim: SnowSim;
  scene: SceneId;
  look: Look;
  /** 그릴 눈송이 수(느린 기기면 줄인다) */
  drawCount: number;
  private sprites: Cv[][] = [];
  private cache: { key: string; back: Cv; front: Cv } | null = null;
  // 출렁임(스프링)
  private ox = 0;
  private ovx = 0;
  private oy = 0;
  private ovy = 0;
  time = 0;

  constructor(scene: SceneId, look: Look = 'normal', count = 520, seed = 7) {
    this.scene = scene;
    this.look = look;
    this.sim = new SnowSim(count, seed);
    this.drawCount = count;
    this.makeSprites();
  }

  setLook(look: Look) {
    if (look === this.look) return;
    this.look = look;
    this.makeSprites();
  }
  setScene(scene: SceneId) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.cache = null;
  }

  private makeSprites() {
    this.sprites = LOOK_COLORS[this.look].map((rgb) => [0, 0.35, 0.7, 1].map((s) => flakeSprite(rgb, s)));
  }

  /** 흔들기: 눈보라 + 유리 출렁임 */
  kick(dx: number, dy: number, strength: number) {
    this.sim.shake(dx, dy, strength);
    this.ovx += dx * 5 * strength;
    this.ovy += dy * 3 * strength;
  }

  step(dt: number) {
    const d = Math.min(0.05, dt);
    this.time += d;
    this.sim.step(d);
    // 감쇠 스프링
    const k = 120;
    const c = 11;
    this.ovx += (-k * this.ox - c * this.ovx) * d;
    this.ovy += (-k * this.oy - c * this.ovy) * d;
    this.ox += this.ovx * d;
    this.oy += this.ovy * d;
  }

  /** 출렁임이 멈췄는지 */
  isSteady(): boolean {
    return Math.abs(this.ox) + Math.abs(this.oy) + Math.abs(this.ovx) + Math.abs(this.ovy) < 0.002;
  }

  private sceneLayers(R: number, dpr: number) {
    const size = Math.ceil(R * 2 * dpr);
    const key = `${this.scene}/${size}`;
    if (this.cache?.key === key) return this.cache;
    const make = (layer: 'back' | 'front') => {
      const c = mk(size, size);
      const x = c.getContext('2d')!;
      x.translate(size / 2, size / 2);
      x.scale(size / 2, size / 2);
      x.beginPath();
      x.arc(0, 0, 1, 0, Math.PI * 2);
      x.clip();
      drawSceneLayer(x, this.scene, layer);
      return c;
    };
    this.cache = { key, back: make('back'), front: make('front') };
    return this.cache;
  }

  private flakes(x: CanvasRenderingContext2D, L: Layout, far: boolean) {
    const { sim } = this;
    const { cx, cy, R } = L;
    const n = Math.min(this.drawCount, sim.n);
    const colors = this.sprites.length;
    const twinkle = this.look !== 'normal';
    for (let i = 0; i < n; i++) {
      const z = sim.z[i];
      if (far !== z > 0.55) continue;
      const settled = sim.st[i] === 1;
      let size = R * (0.011 + 0.03 * sim.r[i]) * (1.3 - z * 0.7);
      let a = 0.98 - z * 0.5;
      if (settled) {
        size *= 0.75;
        a *= 0.8;
      }
      if (twinkle) a *= 0.8 + 0.2 * Math.sin(this.time * 3 + sim.ph[i] * 5);
      const lvl = z < 0.2 ? 0 : z < 0.45 ? 1 : z < 0.75 ? 2 : 3;
      const spr = this.sprites[i % colors][lvl];
      const px = cx + sim.x[i] * R;
      const py = cy + sim.y[i] * R;
      x.globalAlpha = a;
      x.drawImage(spr, px - size, py - size, size * 2, size * 2);
      // 빠르게 날릴 때 잔상
      if (!settled) {
        const vx = sim.vx[i];
        const vy = sim.vy[i];
        if (vx * vx + vy * vy > 0.5) {
          x.globalAlpha = a * 0.4;
          x.drawImage(spr, px - vx * R * 0.018 - size, py - vy * R * 0.018 - size, size * 2, size * 2);
        }
      }
    }
    x.globalAlpha = 1;
  }

  /** 쌓인 눈 더미(칸별 높이를 부드럽게 이은 곡선) */
  private pile(x: CanvasRenderingContext2D, L: Layout) {
    const { cx, cy, R } = L;
    const N = 48;
    const hs: number[] = [];
    for (let i = 0; i <= N; i++) {
      const u = -0.96 + (1.92 * i) / N;
      hs.push(this.sim.pileHeight(u));
    }
    const sm = hs.map((_, i) => (hs[Math.max(0, i - 1)] + hs[i] * 2 + hs[Math.min(N, i + 1)]) / 4);
    x.beginPath();
    x.moveTo(cx - 0.96 * R, cy + floorY(-0.96) * R);
    for (let i = 0; i <= N; i++) {
      const u = -0.96 + (1.92 * i) / N;
      x.lineTo(cx + u * R, cy + (floorY(u) - sm[i]) * R);
    }
    for (let i = N; i >= 0; i--) {
      const u = -0.96 + (1.92 * i) / N;
      x.lineTo(cx + u * R, cy + (floorY(u) + 0.012) * R);
    }
    x.closePath();
    const g = x.createLinearGradient(0, cy + (floorY(0) - 0.09) * R, 0, cy + floorY(0) * R);
    const warm = this.look === 'christmas';
    g.addColorStop(0, warm ? '#fffaf0' : '#ffffff');
    g.addColorStop(1, warm ? '#f2e6d0' : '#dfe8f7');
    x.fillStyle = g;
    x.globalAlpha = 0.96;
    x.fill();
    x.globalAlpha = 1;
  }

  /** 특별한 날 장식: 12/25 받침에 꼬마전구, 1/1 하늘에 반짝이 */
  private festive(x: CanvasRenderingContext2D, L: Layout, onBase: boolean) {
    const { cx, cy, R } = L;
    const t = this.time;
    if (this.look === 'christmas' && onBase) {
      const cols = ['255,90,90', '255,214,90', '120,220,140', '110,170,255'];
      for (let i = 0; i < 11; i++) {
        const u = -0.6 + (1.2 * i) / 10;
        const px = cx + u * R;
        const py = cy + R * (0.93 + 0.075 * (1 - (u / 0.72) ** 2));
        const on = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7);
        const g = x.createRadialGradient(px, py, 0, px, py, R * 0.06);
        g.addColorStop(0, `rgba(${cols[i % 4]},${0.55 + on * 0.45})`);
        g.addColorStop(1, `rgba(${cols[i % 4]},0)`);
        x.fillStyle = g;
        x.fillRect(px - R * 0.06, py - R * 0.06, R * 0.12, R * 0.12);
        x.fillStyle = `rgba(255,255,255,${0.5 + on * 0.5})`;
        x.beginPath();
        x.arc(px, py, R * 0.012, 0, Math.PI * 2);
        x.fill();
      }
    }
    if (this.look === 'newyear' && !onBase) {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39;
        const d = 0.35 + ((i * 37) % 50) / 100;
        const px = cx + Math.cos(a) * d * R * 0.9;
        const py = cy + (Math.sin(a) * d * 0.6 - 0.35) * R;
        const s = R * 0.035 * (0.5 + 0.5 * Math.sin(t * 2.4 + i));
        if (s <= 0.5) continue;
        x.fillStyle = 'rgba(255,240,200,0.9)';
        x.beginPath();
        x.moveTo(px, py - s);
        x.quadraticCurveTo(px, py, px + s, py);
        x.quadraticCurveTo(px, py, px, py + s);
        x.quadraticCurveTo(px, py, px - s, py);
        x.quadraticCurveTo(px, py, px, py - s);
        x.fill();
      }
    }
  }

  /** 한 장 그리기. w,h는 CSS 픽셀, ctx는 dpr 배율이 걸려 있어야 한다 */
  draw(x: CanvasRenderingContext2D, w: number, h: number, dpr: number) {
    const L0 = layoutFor(w, h);
    const { R } = L0;
    const base = SCENES.find((s) => s.id === this.scene)!.base;
    x.clearRect(0, 0, w, h);
    // 바닥 그림자(움직이지 않음)
    const sy = L0.cy + R * 1.22;
    const sg = x.createRadialGradient(L0.cx, sy, 0, L0.cx, sy, R * 0.95);
    sg.addColorStop(0, 'rgba(10,20,50,0.28)');
    sg.addColorStop(1, 'rgba(10,20,50,0)');
    x.save();
    x.translate(L0.cx, sy);
    x.scale(1, 0.16);
    x.translate(-L0.cx, -sy);
    x.fillStyle = sg;
    x.fillRect(L0.cx - R, sy - R, R * 2, R * 2);
    x.restore();

    // 출렁임: 받침 아래를 축으로 살짝 기울고 밀린다
    x.save();
    const pivotY = L0.cy + R * 1.2;
    x.translate(L0.cx + this.ox * R * 0.05, pivotY + this.oy * R * 0.03);
    x.rotate(this.ox * 0.07);
    x.translate(-L0.cx, -pivotY);
    const L = L0;
    const { cx, cy } = L;

    // 유리 속
    const layers = this.sceneLayers(R, dpr);
    x.save();
    x.beginPath();
    x.arc(cx, cy, R, 0, Math.PI * 2);
    x.clip();
    x.drawImage(layers.back, cx - R, cy - R, R * 2, R * 2);
    this.festive(x, L, false);
    this.flakes(x, L, true);
    x.drawImage(layers.front, cx - R, cy - R, R * 2, R * 2);
    this.pile(x, L);
    this.flakes(x, L, false);
    // 가장자리 굴절(어둡게) + 물빛
    const eg = x.createRadialGradient(cx - R * 0.15, cy - R * 0.2, R * 0.55, cx, cy, R * 1.02);
    eg.addColorStop(0, 'rgba(20,40,90,0)');
    eg.addColorStop(0.78, 'rgba(20,40,90,0.06)');
    eg.addColorStop(1, 'rgba(15,30,70,0.42)');
    x.fillStyle = eg;
    x.fillRect(cx - R, cy - R, R * 2, R * 2);
    x.restore();

    // 반사광
    x.save();
    x.lineCap = 'round';
    const arc = (r: number, a0: number, a1: number, wdt: number, alpha: number) => {
      x.strokeStyle = `rgba(255,255,255,${alpha})`;
      x.lineWidth = wdt;
      x.beginPath();
      x.arc(cx, cy, r, a0, a1);
      x.stroke();
    };
    arc(R * 0.86, Math.PI * 1.08, Math.PI * 1.42, R * 0.075, 0.2);
    arc(R * 0.86, Math.PI * 1.13, Math.PI * 1.34, R * 0.03, 0.45);
    arc(R * 0.9, Math.PI * 0.08, Math.PI * 0.3, R * 0.02, 0.22);
    const hl = x.createRadialGradient(cx - R * 0.42, cy - R * 0.55, 0, cx - R * 0.42, cy - R * 0.55, R * 0.16);
    hl.addColorStop(0, 'rgba(255,255,255,0.85)');
    hl.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = hl;
    x.fillRect(cx - R * 0.6, cy - R * 0.73, R * 0.36, R * 0.36);
    // 테두리
    x.strokeStyle = 'rgba(255,255,255,0.6)';
    x.lineWidth = Math.max(1, R * 0.012);
    x.beginPath();
    x.arc(cx, cy, R, 0, Math.PI * 2);
    x.stroke();
    x.strokeStyle = 'rgba(30,50,90,0.18)';
    x.lineWidth = Math.max(1, R * 0.006);
    x.beginPath();
    x.arc(cx, cy, R + R * 0.01, 0, Math.PI * 2);
    x.stroke();
    x.restore();

    // 받침
    const top = cy + R * 0.8;
    const bot = cy + R * 1.2;
    const tw = R * 0.66;
    const bw = R * 0.82;
    const ery = R * 0.1;
    x.beginPath();
    x.moveTo(cx - tw, top);
    x.lineTo(cx - bw, bot);
    x.ellipse(cx, bot, bw, ery, 0, Math.PI, 0, true);
    x.lineTo(cx + tw, top);
    x.ellipse(cx, top, tw, ery * 0.8, 0, 0, Math.PI, false);
    x.closePath();
    const pg = x.createLinearGradient(cx - bw, 0, cx + bw, 0);
    pg.addColorStop(0, base[1]);
    pg.addColorStop(0.3, base[0]);
    pg.addColorStop(0.42, lighten(base[0]));
    pg.addColorStop(0.6, base[0]);
    pg.addColorStop(1, base[1]);
    x.fillStyle = pg;
    x.fill();
    // 금빛 띠
    x.beginPath();
    x.ellipse(cx, top + R * 0.005, tw, ery * 0.8, 0, 0, Math.PI, false);
    x.ellipse(cx, top + R * 0.07, tw * 1.03, ery * 0.82, 0, Math.PI, 0, true);
    x.closePath();
    const gg = x.createLinearGradient(cx - tw, 0, cx + tw, 0);
    gg.addColorStop(0, '#a77a2c');
    gg.addColorStop(0.4, '#f6dc8e');
    gg.addColorStop(0.55, '#e2b65a');
    gg.addColorStop(1, '#8f6422');
    x.fillStyle = gg;
    x.fill();
    // 아래 띠
    x.beginPath();
    x.ellipse(cx, bot - R * 0.06, bw * 0.97, ery, 0, 0, Math.PI, false);
    x.ellipse(cx, bot, bw, ery, 0, Math.PI, 0, true);
    x.closePath();
    x.fillStyle = 'rgba(0,0,0,0.18)';
    x.fill();
    this.festive(x, L, true);
    x.restore();
  }
}

function lighten(hex: string): string {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return '#' + v.map((c) => Math.round(c + (255 - c) * 0.35).toString(16).padStart(2, '0')).join('');
}

/** 정지 그림(장면 고르기·선반·공유 카드). 눈을 흩뿌린 모습 */
export function stillGlobe(scene: SceneId, w: number, h: number, dpr = 2, look: Look = 'normal', count = 260): HTMLCanvasElement {
  const r = new GlobeRenderer(scene, look, count, 3);
  r.sim.scatter(0.5);
  const c = mk(w * dpr, h * dpr);
  const x = c.getContext('2d')!;
  x.scale(dpr, dpr);
  r.draw(x, w, h, dpr);
  return c;
}

const thumbs = new Map<string, string>();
/** 장면 그림 data URL(캐시) */
export function thumbUrl(scene: SceneId, size = 140, look: Look = 'normal'): string {
  const key = `${scene}/${size}/${look}`;
  let u = thumbs.get(key);
  if (!u) {
    u = stillGlobe(scene, size, size, 2, look, 140).toDataURL('image/png');
    thumbs.set(key, u);
  }
  return u;
}
