// 모닥불 장면(canvas). 화면 밖 의존 없이 step(dt) → render() 로만 움직여서, 화면에서도 공유 카드에서도 같은 불을 쓴다.
// - 여러 겹 화염(몸통 빛 · 화염 입자 · 속불) + 불티 + 연기 + 바닥 장작 빛 일렁임 + 별 반짝이는 밤하늘
// - 입자는 미리 잡아 둔 Float32Array 칸(pool)에 담아 매 프레임 새 객체를 만들지 않는다(쓰레기 수거로 끊기지 않게)
// - 입자 수 상한(LIMITS)을 넘지 않는다. 느린 기기에서는 화질 단계를 스스로 낮춘다
import type { ThemeId } from './themes';

export type Rng = () => number;
/** 같은 씨앗이면 같은 수열(공유 카드를 늘 같은 모양으로) */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 입자 수 상한(종류별). 합계 MAX_PARTICLES */
export const LIMITS = { flame: 340, core: 90, spark: 110, smoke: 46, ash: 140, weather: 100 } as const;
export const MAX_PARTICLES = Object.values(LIMITS).reduce((a, b) => a + b, 0);

class Pool {
  n = 0;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  readonly size: Float32Array;
  readonly seed: Float32Array;
  readonly cap: number;
  constructor(cap: number) {
    this.cap = cap;
    this.x = new Float32Array(cap);
    this.y = new Float32Array(cap);
    this.vx = new Float32Array(cap);
    this.vy = new Float32Array(cap);
    this.age = new Float32Array(cap);
    this.life = new Float32Array(cap);
    this.size = new Float32Array(cap);
    this.seed = new Float32Array(cap);
  }
  /** 빈 칸 번호(꽉 찼으면 -1) */
  add(x: number, y: number, vx: number, vy: number, life: number, size: number, seed: number): number {
    if (this.n >= this.cap) return -1;
    const i = this.n++;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.age[i] = 0;
    this.life[i] = life;
    this.size[i] = size;
    this.seed[i] = seed;
    return i;
  }
  /** 마지막 칸을 이 자리로 옮겨 지운다 */
  kill(i: number) {
    const j = --this.n;
    if (i === j) return;
    this.x[i] = this.x[j];
    this.y[i] = this.y[j];
    this.vx[i] = this.vx[j];
    this.vy[i] = this.vy[j];
    this.age[i] = this.age[j];
    this.life[i] = this.life[j];
    this.size[i] = this.size[j];
    this.seed[i] = this.seed[j];
  }
}

type Canvas = HTMLCanvasElement;
const makeCanvas = (w: number, h: number): Canvas => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

/** 둥근 사각형 경로(roundRect가 없는 오래된 웹뷰는 각진 사각형으로) */
function rrect(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  if (typeof x.roundRect === 'function') x.roundRect(l, t, w, h, r);
  else x.rect(l, t, w, h);
}

/** 부드러운 빛 덩이 스프라이트 */
function glowSprite(r: number, g: number, b: number, size = 64, hard = 0.32): Canvas {
  const c = makeCanvas(size, size);
  const x = c.getContext('2d')!;
  const gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(hard, `rgba(${r},${g},${b},0.55)`);
  gr.addColorStop(0.7, `rgba(${r},${g},${b},0.14)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, size, size);
  return c;
}

/** 불꽃 색 띠: 흰노랑 → 노랑 → 주황 → 빨강 → 검붉음 */
const RAMP: [number, number, number][] = [
  [255, 248, 222],
  [255, 226, 140],
  [255, 190, 80],
  [255, 150, 44],
  [248, 112, 28],
  [226, 78, 20],
  [190, 50, 14],
  [140, 30, 10],
  [90, 18, 8],
  [50, 10, 6],
];
const RAMP_N = 16;
function rampColor(t: number): [number, number, number] {
  const f = Math.min(0.9999, Math.max(0, t)) * (RAMP.length - 1);
  const i = Math.floor(f);
  const k = f - i;
  const a = RAMP[i];
  const b = RAMP[i + 1];
  return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)];
}

type Palette = { sky: string[]; hill: [string, string]; ground: [string, string]; moon: boolean };
function palette(theme: ThemeId, light: boolean): Palette {
  // light = 라이트 모드 사용자: 푸른 저녁(해 진 직후) 하늘로 조금 밝게. 불은 그대로 또렷하다
  switch (theme) {
    case 'sea':
      return light
        ? { sky: ['#1b2d5c', '#36508a', '#7d7fa6', '#c08a7e'], hill: ['#1d2c50', '#16223f'], ground: ['#2a2620', '#17130f'], moon: true }
        : { sky: ['#030914', '#0a1a38', '#163056', '#2c3e64'], hill: ['#0b1730', '#081226'], ground: ['#1b1712', '#0d0a08'], moon: true };
    case 'snow':
      return light
        ? { sky: ['#2b3a5e', '#4f6390', '#8792b4', '#b9b7c9'], hill: ['#24304f', '#1b2541'], ground: ['#5d6884', '#3b445e'], moon: false }
        : { sky: ['#080d1a', '#141f36', '#26334f', '#3d4863'], hill: ['#0e1424', '#0a0f1c'], ground: ['#2a3246', '#171c2a'], moon: false };
    case 'forest':
      return light
        ? { sky: ['#15283a', '#2c4a5a', '#557269', '#9a8f72'], hill: ['#10221f', '#0b1916'], ground: ['#13201a', '#0b130f'], moon: true }
        : { sky: ['#03080a', '#071614', '#0f2522', '#1b3530'], hill: ['#061210', '#040c0b'], ground: ['#0b130f', '#060a08'], moon: true };
    default:
      return light
        ? { sky: ['#1a2650', '#33447e', '#6e6c9c', '#b97c78'], hill: ['#1b2244', '#131833'], ground: ['#15161f', '#0c0d14'], moon: true }
        : { sky: ['#04071a', '#0b1233', '#191f48', '#2d2650'], hill: ['#0b0f24', '#070916'], ground: ['#0b0c14', '#06070c'], moon: true };
  }
}

export type SceneOptions = {
  theme?: ThemeId;
  light?: boolean;
  reduced?: boolean;
  rng?: Rng;
  /** 불 바닥 높이(화면 높이 비율) */
  baseY?: number;
  /** 불 크기(px). 없으면 화면 크기로 정한다 */
  scale?: number;
};

type Star = { x: number; y: number; r: number; a: number; sp: number; ph: number };
type ExtraLog = { off: number; ang: number; born: number; flip: boolean };
type Flying = { sx: number; sy: number; ex: number; ey: number; t: number; dur: number; spin: number; onLand?: () => void };
type Paper = { sx: number; sy: number; ex: number; ey: number; w: number; h: number; t: number; fly: number; burn: number; ang: number; done: boolean; onBurnt?: () => void };

export class FireScene {
  readonly canvas: Canvas;
  private ctx: CanvasRenderingContext2D;
  private rnd: Rng;
  w = 1;
  h = 1;
  dpr = 1;
  S = 70;
  bx = 0;
  by = 0;
  theme: ThemeId;
  light: boolean;
  reduced: boolean;
  private baseYRatio: number;
  private baseTarget: number;
  private scaleOpt?: number;

  // 상태
  t = 0;
  boost = 0;
  wind = 0;
  dim = 1;
  dimTarget = 1;
  /** 화질 단계 0(최고)~2. 느리면 올라간다 */
  quality = 0;

  private flame = new Pool(LIMITS.flame);
  private core = new Pool(LIMITS.core);
  private spark = new Pool(LIMITS.spark);
  private smoke = new Pool(LIMITS.smoke);
  private ash = new Pool(LIMITS.ash);
  private weather = new Pool(LIMITS.weather);
  private acc = { flame: 0, core: 0, spark: 0, smoke: 0, weather: 0 };

  private stars: Star[] = [];
  private shoot: { x: number; y: number; vx: number; vy: number; t: number } | null = null;
  private nextShoot = 12;
  private extra: ExtraLog[] = [];
  private flying: Flying[] = [];
  private papers: Paper[] = [];
  /** 불꽃 혀: 높이가 저마다 다르게 일렁이는 곡선 모양(입자 아래 바탕 불꽃) */
  private tongues: { off: number; w: number; h: number; f1: number; f2: number; ph: number }[] = [];

  // 미리 그려 둔 그림
  private sprites: Canvas[] = [];
  private sparkSprite!: Canvas;
  private smokeSprite!: Canvas;
  private emberSprite!: Canvas;
  private bodySprite!: Canvas;
  private sky!: Canvas;
  private fg!: Canvas;
  private baseDpr = 1;
  private hearth!: Canvas;
  private logSprite!: Canvas;
  private hearthBox = { x: 0, y: 0, w: 0, h: 0 };

  // 프레임 측정
  frames = 0;
  private frameTimes: number[] = [];

  constructor(canvas: Canvas, opt: SceneOptions = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.rnd = opt.rng ?? Math.random;
    this.theme = opt.theme ?? 'night';
    this.light = !!opt.light;
    this.reduced = !!opt.reduced;
    this.baseYRatio = opt.baseY ?? 0.64;
    this.baseTarget = this.baseYRatio;
    this.scaleOpt = opt.scale;
    for (let i = 0; i < RAMP_N; i++) {
      const [r, g, b] = rampColor(i / (RAMP_N - 1));
      this.sprites.push(glowSprite(r, g, b, 64, 0.28));
    }
    this.sparkSprite = glowSprite(255, 214, 140, 32, 0.18);
    this.smokeSprite = glowSprite(70, 68, 78, 64, 0.08);
    this.emberSprite = glowSprite(255, 120, 40, 64, 0.2);
    this.bodySprite = glowSprite(255, 150, 60, 128, 0.15);
    for (let i = 0; i < 7; i++) {
      const off = (i / 6 - 0.5) * 1.05 + (this.rnd() - 0.5) * 0.12;
      const mid = 1 - Math.abs(off) * 1.25;
      this.tongues.push({ off, w: 0.34 + this.rnd() * 0.22, h: (1.05 + this.rnd() * 0.5) * (0.45 + 0.75 * mid), f1: 1.3 + this.rnd() * 1.6, f2: 3.1 + this.rnd() * 2.4, ph: this.rnd() * 6.28 });
    }
  }

  get particleCount(): number {
    return this.flame.n + this.core.n + this.spark.n + this.smoke.n + this.ash.n + this.weather.n;
  }

  /** 화면 크기가 바뀌면 배경을 다시 그린다 */
  resize(w: number, h: number, dpr: number) {
    this.baseDpr = dpr;
    this.applySize(w, h);
  }

  /** 화질 단계에 맞춘 해상도로 다시 그린다(1단계 75%, 2단계 55%, 1배 밑으로는 안 내린다) */
  private applySize(w: number, h: number) {
    const dpr = Math.max(Math.min(1, this.baseDpr), this.baseDpr * (this.quality === 0 ? 1 : this.quality === 1 ? 0.75 : 0.55));
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.S = this.scaleOpt ?? Math.max(36, Math.min(this.w * 0.19, this.h * 0.105, 120));
    this.bx = this.w / 2;
    this.by = this.h * this.baseYRatio;
    this.buildBackground();
    this.buildHearth();
    this.buildStars();
    this.weather.n = 0;
  }

  setTheme(theme: ThemeId, light: boolean) {
    if (theme === this.theme && light === this.light) return;
    this.theme = theme;
    this.light = light;
    this.weather.n = 0;
    this.buildBackground();
  }

  setReduced(reduced: boolean) {
    this.reduced = reduced;
  }

  /** 불 바닥 높이를 천천히 옮긴다(화면 높이 비율) */
  setBaseY(ratio: number, now = false) {
    this.baseTarget = ratio;
    if (now) {
      this.baseYRatio = ratio;
      this.by = this.h * ratio;
      this.hearthBox.y = this.by - this.hearthBox.h * 0.62;
    }
  }

  setDim(target: number) {
    this.dimTarget = Math.max(0.05, Math.min(1, target));
  }

  /** 지금 불 세기 */
  get intensity(): number {
    return (1 + this.boost) * this.dim;
  }

  // ───────────── 배경 ─────────────
  private buildBackground() {
    const { w, h, dpr } = this;
    const pal = palette(this.theme, this.light);
    const horizon = h * 0.56;

    // 하늘(별 아래 칸)
    this.sky = makeCanvas(w * dpr, h * dpr);
    let x = this.sky.getContext('2d')!;
    x.scale(dpr, dpr);
    const g = x.createLinearGradient(0, 0, 0, horizon + 20);
    pal.sky.forEach((c, i) => g.addColorStop(i / (pal.sky.length - 1), c));
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    // 은하수처럼 옅은 띠
    const band = x.createLinearGradient(0, h * 0.05, w, h * 0.35);
    band.addColorStop(0, 'rgba(160,170,255,0)');
    band.addColorStop(0.5, this.theme === 'forest' ? 'rgba(150,220,200,0.05)' : 'rgba(170,175,255,0.06)');
    band.addColorStop(1, 'rgba(160,170,255,0)');
    x.fillStyle = band;
    x.fillRect(0, 0, w, horizon);
    if (pal.moon) {
      const mx = this.theme === 'sea' ? w * 0.72 : w * 0.8;
      const my = h * (this.theme === 'sea' ? 0.27 : 0.25);
      const mr = Math.max(10, Math.min(w, h) * 0.045);
      const halo = x.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 5);
      halo.addColorStop(0, 'rgba(255,244,220,0.22)');
      halo.addColorStop(1, 'rgba(255,244,220,0)');
      x.fillStyle = halo;
      x.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      // 달(초승달은 따로 그린 뒤 한쪽을 지워 하늘이 비치게)
      const moon = makeCanvas(mr * 2 * dpr + 4, mr * 2 * dpr + 4);
      const mc = moon.getContext('2d')!;
      mc.scale(dpr, dpr);
      mc.fillStyle = '#f6eedb';
      mc.beginPath();
      mc.arc(mr + 1, mr + 1, mr, 0, Math.PI * 2);
      mc.fill();
      if (this.theme !== 'sea') {
        mc.globalCompositeOperation = 'destination-out';
        mc.beginPath();
        mc.arc(mr + 1 + mr * 0.45, mr + 1 - mr * 0.2, mr * 0.92, 0, Math.PI * 2);
        mc.fill();
      }
      x.drawImage(moon, mx - mr - 1, my - mr - 1, mr * 2 + 2, mr * 2 + 2);

    }

    // 앞 배경(언덕·나무·땅). 하늘 칸은 비워 둔다
    this.fg = makeCanvas(w * dpr, h * dpr);
    x = this.fg.getContext('2d')!;
    x.scale(dpr, dpr);
    const r = seeded(this.theme.length * 97 + 11);
    const hills = (base: number, amp: number, color: string, freq: number, ph: number) => {
      x.fillStyle = color;
      x.beginPath();
      x.moveTo(0, h);
      for (let px = 0; px <= w + 8; px += 8) {
        const y = base - amp * (0.55 * Math.sin(px * freq + ph) + 0.3 * Math.sin(px * freq * 2.3 + ph * 1.7) + 0.15 * Math.sin(px * freq * 5.1 + ph));
        x.lineTo(px, y);
      }
      x.lineTo(w, h);
      x.closePath();
      x.fill();
    };
    const pine = (px: number, base: number, ht: number, color: string, snow: boolean) => {
      x.fillStyle = color;
      x.beginPath();
      const layers = 4;
      for (let i = 0; i < layers; i++) {
        const top = base - ht + (ht * i) / layers - ht * 0.05;
        const bw = ht * (0.18 + 0.1 * i);
        x.moveTo(px, top);
        x.lineTo(px + bw, top + ht / layers + ht * 0.12);
        x.lineTo(px - bw, top + ht / layers + ht * 0.12);
        x.closePath();
      }
      x.rect(px - ht * 0.03, base - ht * 0.08, ht * 0.06, ht * 0.1);
      x.fill();
      if (snow) {
        x.fillStyle = this.light ? 'rgba(220,228,245,0.55)' : 'rgba(190,200,225,0.35)';
        for (let i = 0; i < layers; i++) {
          const top = base - ht + (ht * i) / layers - ht * 0.05;
          const bw = ht * (0.18 + 0.1 * i) * 0.55;
          x.beginPath();
          x.moveTo(px, top);
          x.lineTo(px + bw, top + ht * 0.12);
          x.lineTo(px - bw, top + ht * 0.12);
          x.closePath();
          x.fill();
        }
      }
    };

    if (this.theme === 'sea') {
      // 바다 띠 + 모래밭
      const seaTop = horizon - h * 0.02;
      const sea = x.createLinearGradient(0, seaTop, 0, h * 0.68);
      sea.addColorStop(0, this.light ? '#2d4470' : '#0d1f3d');
      sea.addColorStop(1, this.light ? '#16233f' : '#050b18');
      x.fillStyle = sea;
      x.fillRect(0, seaTop, w, h);
      x.strokeStyle = this.light ? 'rgba(200,215,255,0.10)' : 'rgba(150,180,255,0.07)';
      x.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        const yy = seaTop + 6 + i * i * 0.6 + i * 4;
        x.beginPath();
        x.moveTo(r() * w * 0.3, yy);
        x.lineTo(w * (0.6 + r() * 0.4), yy);
        x.stroke();
      }
      hills(h * 0.68, h * 0.012, pal.ground[0], 0.006, 1.2);
    } else if (this.theme === 'forest') {
      hills(horizon, h * 0.04, pal.hill[0], 0.01, 0.4);
      // 양옆 큰 나무
      for (let i = 0; i < 9; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const px = side < 0 ? r() * w * 0.32 : w - r() * w * 0.32;
        pine(px, h * (0.6 + r() * 0.08), h * (0.32 + r() * 0.2), i < 5 ? pal.hill[1] : '#030807', false);
      }
      hills(h * 0.63, h * 0.015, pal.ground[0], 0.008, 2.1);
    } else if (this.theme === 'snow') {
      hills(horizon, h * 0.05, pal.hill[0], 0.009, 0.8);
      for (let i = 0; i < 12; i++) {
        const px = r() * w;
        if (Math.abs(px - w / 2) < w * 0.16) continue;
        pine(px, horizon + h * (0.02 + r() * 0.05), h * (0.1 + r() * 0.1), pal.hill[1], true);
      }
      hills(h * 0.62, h * 0.018, pal.ground[0], 0.007, 2.6);
    } else {
      hills(horizon, h * 0.05, pal.hill[0], 0.008, 0.6);
      hills(horizon + h * 0.03, h * 0.04, pal.hill[1], 0.013, 2.2);
      for (let i = 0; i < 6; i++) {
        const px = i < 3 ? r() * w * 0.25 : w - r() * w * 0.25;
        pine(px, horizon + h * 0.04, h * (0.06 + r() * 0.05), pal.hill[1], false);
      }
      hills(h * 0.62, h * 0.014, pal.ground[0], 0.007, 1.4);
    }
    // 땅
    const gy = h * 0.6;
    const gg = x.createLinearGradient(0, gy, 0, h);
    gg.addColorStop(0, 'rgba(0,0,0,0)');
    gg.addColorStop(0.25, pal.ground[0]);
    gg.addColorStop(1, pal.ground[1]);
    x.fillStyle = gg;
    x.fillRect(0, gy, w, h - gy);

    // 가장자리를 어둡게(영화처럼). 매 프레임 덮지 않고 하늘·앞 배경 그림에 미리 구워 둔다
    const vig = (c: CanvasRenderingContext2D, atop: boolean) => {
      const vg = c.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.35, w / 2, h * 0.55, Math.max(w, h) * 0.8);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, this.light ? 'rgba(5,8,20,0.35)' : 'rgba(0,0,0,0.55)');
      c.globalCompositeOperation = atop ? 'source-atop' : 'source-over';
      c.fillStyle = vg;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-over';
    };
    vig(this.sky.getContext('2d')!, false);
    vig(x, true);
  }

  private buildStars() {
    const { w, h } = this;
    const n = Math.min(170, Math.round((w * h) / 2400));
    this.stars = [];
    for (let i = 0; i < n; i++) {
      const y = Math.pow(this.rnd(), 1.4) * h * 0.55;
      this.stars.push({ x: this.rnd() * w, y, r: 0.4 + Math.pow(this.rnd(), 3) * 1.3, a: 0.35 + this.rnd() * 0.6, sp: 0.6 + this.rnd() * 2.2, ph: this.rnd() * 6.28 });
    }
  }

  /** 돌 화덕 + 엇갈린 장작 3개 */
  private buildHearth() {
    const S = this.S;
    const dpr = this.dpr;
    const W = S * 3.6;
    const H = S * 1.5;
    this.hearthBox = { x: this.bx - W / 2, y: this.by - H * 0.62, w: W, h: H };
    // 장작 한 개
    const lw = S * 1.9;
    const lh = S * 0.34;
    this.logSprite = makeCanvas((lw + 4) * dpr, (lh + 4) * dpr);
    let x = this.logSprite.getContext('2d')!;
    x.scale(dpr, dpr);
    x.translate(2, 2);
    const bark = x.createLinearGradient(0, 0, 0, lh);
    bark.addColorStop(0, '#7a5232');
    bark.addColorStop(0.45, '#4f321d');
    bark.addColorStop(1, '#24160c');
    x.fillStyle = bark;
    x.beginPath();
    rrect(x, 0, 0, lw, lh, lh / 2);
    x.fill();
    x.strokeStyle = 'rgba(20,10,4,0.55)';
    x.lineWidth = Math.max(1, S * 0.018);
    const rr = seeded(5);
    for (let i = 0; i < 7; i++) {
      const yy = lh * (0.2 + rr() * 0.6);
      const x0 = lw * (0.08 + rr() * 0.5);
      x.beginPath();
      x.moveTo(x0, yy);
      x.quadraticCurveTo(x0 + lw * 0.12, yy + (rr() - 0.5) * lh * 0.3, x0 + lw * (0.2 + rr() * 0.25), yy);
      x.stroke();
    }
    // 잘린 면(나이테)
    x.fillStyle = '#c89a64';
    x.beginPath();
    x.ellipse(lw - lh * 0.3, lh / 2, lh * 0.28, lh * 0.46, 0, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = 'rgba(110,70,35,0.8)';
    x.lineWidth = Math.max(1, S * 0.012);
    for (let k = 1; k <= 2; k++) {
      x.beginPath();
      x.ellipse(lw - lh * 0.3, lh / 2, lh * 0.09 * k, lh * 0.15 * k, 0, 0, Math.PI * 2);
      x.stroke();
    }
    // 그을린 가운데
    const char = x.createLinearGradient(0, 0, lw, 0);
    char.addColorStop(0, 'rgba(10,5,2,0)');
    char.addColorStop(0.35, 'rgba(10,5,2,0.65)');
    char.addColorStop(0.65, 'rgba(10,5,2,0.65)');
    char.addColorStop(1, 'rgba(10,5,2,0)');
    x.fillStyle = char;
    x.beginPath();
    rrect(x, 0, 0, lw, lh, lh / 2);
    x.fill();

    // 화덕
    this.hearth = makeCanvas(W * dpr, H * dpr);
    x = this.hearth.getContext('2d')!;
    x.scale(dpr, dpr);
    const cx = W / 2;
    const cy = H * 0.62;
    // 재 바닥
    const ashG = x.createRadialGradient(cx, cy, 0, cx, cy, S * 1.2);
    ashG.addColorStop(0, '#3a2418');
    ashG.addColorStop(0.6, '#1d1410');
    ashG.addColorStop(1, 'rgba(20,14,10,0)');
    x.fillStyle = ashG;
    x.beginPath();
    x.ellipse(cx, cy, S * 1.25, S * 0.34, 0, 0, Math.PI * 2);
    x.fill();
    // 뒤쪽 돌
    const stone = (sx: number, sy: number, sw: number, sh: number, front: boolean) => {
      const sg = x.createLinearGradient(sx, sy - sh, sx, sy + sh);
      sg.addColorStop(0, front ? '#6d625a' : '#8a6a54');
      sg.addColorStop(0.5, front ? '#3d3632' : '#4d3a2e');
      sg.addColorStop(1, '#1a1614');
      x.fillStyle = sg;
      x.beginPath();
      x.ellipse(sx, sy, sw, sh, 0, 0, Math.PI * 2);
      x.fill();
    };
    const ring = 11;
    const order: { a: number; front: boolean }[] = [];
    for (let i = 0; i < ring; i++) order.push({ a: (i / ring) * Math.PI * 2 + 0.2, front: false });
    order.sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    const rs = seeded(17);
    const drawn: { sx: number; sy: number; sw: number; sh: number; front: boolean }[] = order.map((o) => {
      const sx = cx + Math.cos(o.a) * S * 1.3;
      const sy = cy + Math.sin(o.a) * S * 0.36;
      const front = Math.sin(o.a) > 0.05;
      return { sx, sy, sw: S * (0.24 + rs() * 0.08), sh: S * (0.15 + rs() * 0.05), front };
    });
    for (const d of drawn.filter((d) => !d.front)) stone(d.sx, d.sy, d.sw, d.sh, false);
    // 장작 3개(엇갈림)
    const putLog = (ang: number, ox: number, oy: number, flip: boolean) => {
      x.save();
      x.translate(cx + ox, cy + oy);
      x.rotate(ang);
      if (flip) x.scale(-1, 1);
      x.drawImage(this.logSprite, -lw / 2 - 2, -lh / 2 - 2, lw + 4, lh + 4);
      x.restore();
    };
    putLog(-0.32, -S * 0.12, -S * 0.08, false);
    putLog(0.34, S * 0.12, -S * 0.08, true);
    putLog(0.04, 0, S * 0.08, false);
    for (const d of drawn.filter((d) => d.front)) stone(d.sx, d.sy, d.sw, d.sh, true);
  }

  // ───────────── 손길 ─────────────
  /** 장작 넣기: (sx,sy)에서 날아와 불 속으로. 닿으면 onLand */
  addLog(sx: number, sy: number, onLand?: () => void) {
    if (this.flying.length >= 4) this.flying.shift();
    const S = this.S;
    this.flying.push({ sx, sy, ex: this.bx + (this.rnd() - 0.5) * S * 0.5, ey: this.by - S * 0.12, t: 0, dur: this.reduced ? 0.9 : 0.72, spin: (this.rnd() < 0.5 ? -1 : 1) * (2.4 + this.rnd() * 1.6), onLand });
  }

  private landLog(f: Flying) {
    this.extra.push({ off: (f.ex - this.bx) / this.S, ang: (this.rnd() - 0.5) * 0.9, born: this.t, flip: this.rnd() < 0.5 });
    if (this.extra.length > 3) this.extra.shift();
    this.boost = Math.min(1.5, this.boost + 0.85);
    const S = this.S;
    const burst = this.reduced ? 10 : 34;
    for (let i = 0; i < burst; i++) {
      this.spark.add(f.ex + (this.rnd() - 0.5) * S * 0.6, f.ey - S * 0.1, (this.rnd() - 0.5) * S * 2.4, -S * (1.4 + this.rnd() * 3.2), 0.8 + this.rnd() * 1.4, 1 + this.rnd() * 1.6, this.rnd() * 1000);
    }
    for (let i = 0; i < (this.reduced ? 6 : 14); i++) this.addAsh(f.ex + (this.rnd() - 0.5) * S, f.ey, false);
    // 확 붙는 불: 화염 입자를 한 번에 조금 더
    for (let i = 0; i < 40; i++) this.spawnFlame(1.6);
    f.onLand?.();
  }

  /** 걱정 쪽지: (x,y) 크기 w×h에서 불 속으로 떨어져 타고, 다 타면 onBurnt */
  dropPaper(x: number, y: number, w: number, h: number, onBurnt?: () => void) {
    const S = this.S;
    this.papers.push({ sx: x, sy: y, ex: this.bx + (this.rnd() - 0.5) * S * 0.2, ey: this.by - S * 0.2, w, h, t: 0, fly: this.reduced ? 0.8 : 0.6, burn: this.reduced ? 3.2 : 2.8, ang: (this.rnd() - 0.5) * 0.5, done: false, onBurnt });
  }

  get burning(): boolean {
    return this.papers.length > 0;
  }

  /** 화면 문지르기: 바람이 불듯 불꽃이 살짝 기울고 일렁인다 */
  rub(x: number, y: number, dx: number, dy: number) {
    const S = this.S;
    const k = this.reduced ? 0.4 : 1;
    this.wind = Math.max(-S * 3.2, Math.min(S * 3.2, this.wind + dx * 1.4 * k));
    this.boost = Math.min(1.5, this.boost + Math.min(0.03, Math.hypot(dx, dy) * 0.0012));
    const near = Math.hypot(x - this.bx, y - (this.by - S)) < S * 2.6;
    if (near && !this.reduced && this.rnd() < 0.5) {
      this.spark.add(this.bx + (this.rnd() - 0.5) * S * 0.6, this.by - S * 0.6, dx * 2 + (this.rnd() - 0.5) * S, -S * (1.2 + this.rnd() * 1.8), 0.7 + this.rnd(), 0.8 + this.rnd() * 1.2, this.rnd() * 1000);
    }
  }

  // ───────────── 움직임 ─────────────
  private gauss(): number {
    return (this.rnd() + this.rnd() + this.rnd() - 1.5) / 1.5;
  }

  private spawnFlame(extra = 1) {
    const S = this.S;
    const I = this.intensity;
    const spread = S * 0.46 * (0.75 + 0.3 * Math.min(2, I)) * extra ** 0.3;
    const off = this.gauss() * spread;
    const center = 1 - Math.min(0.6, Math.abs(off) / (S * 1.1));
    const vy = -S * (1.9 + this.rnd() * 1.3) * (0.6 + 0.4 * Math.min(2.2, I)) * (this.reduced ? 0.7 : 1);
    const life = (0.6 + this.rnd() * 0.6) * center * (0.8 + 0.25 * Math.min(2, I));
    const size = S * (0.55 + this.rnd() * 0.45) * (0.7 + 0.3 * Math.min(2, I));
    this.flame.add(this.bx + off, this.by - S * 0.08 + this.rnd() * S * 0.08, (this.rnd() - 0.5) * S * 0.3, vy, life, size, this.rnd() * 1000);
  }

  private addAsh(x: number, y: number, glow: boolean) {
    const S = this.S;
    this.ash.add(x, y, (this.rnd() - 0.5) * S * 0.6, -S * (0.5 + this.rnd() * 0.9), 2.2 + this.rnd() * 2.2, (1.6 + this.rnd() * 3) * (S / 80) * (glow ? 1.2 : 1), this.rnd() * 1000);
  }

  step(dtIn: number) {
    const dt = Math.min(0.05, Math.max(0, dtIn));
    if (!dt) return;
    this.t += dt;
    const S = this.S;
    const rnd = this.rnd;
    const qScale = this.quality === 0 ? 1 : this.quality === 1 ? 0.72 : 0.5;
    const motion = this.reduced ? 0.55 : 1;

    // 세기·바람·밝기
    this.boost *= Math.exp(-dt / 3.4);
    this.wind *= Math.exp(-dt / 0.7);
    const tau = this.dimTarget < this.dim ? 2.6 : 1.4;
    this.dim += (this.dimTarget - this.dim) * (1 - Math.exp(-dt / tau));
    // 불 자리 옮기기(안내 화면 → 모닥불 화면에서 불이 천천히 내려앉는다)
    if (Math.abs(this.baseTarget - this.baseYRatio) > 0.0005) {
      this.baseYRatio += (this.baseTarget - this.baseYRatio) * (1 - Math.exp(-dt / 0.45));
      this.by = this.h * this.baseYRatio;
      this.hearthBox.y = this.by - this.hearthBox.h * 0.62;
    }
    const I = this.intensity;

    // 생성
    const flameRate = 220 * (0.55 + 0.45 * Math.min(2.2, I)) * qScale * (this.reduced ? 0.6 : 1);
    this.acc.flame += flameRate * dt;
    while (this.acc.flame >= 1) {
      this.acc.flame -= 1;
      this.spawnFlame();
    }
    this.acc.core += 55 * Math.min(2, I) * qScale * dt;
    while (this.acc.core >= 1) {
      this.acc.core -= 1;
      this.core.add(this.bx + this.gauss() * S * 0.22, this.by - S * 0.06, (rnd() - 0.5) * S * 0.2, -S * (0.8 + rnd() * 0.6) * (0.7 + 0.3 * I), 0.28 + rnd() * 0.22, S * (0.32 + rnd() * 0.2) * (0.8 + 0.2 * Math.min(2, I)), rnd() * 1000);
    }
    this.acc.spark += (this.reduced ? 1.5 : 5) * Math.min(2.5, I * I) * dt;
    while (this.acc.spark >= 1) {
      this.acc.spark -= 1;
      this.spark.add(this.bx + this.gauss() * S * 0.3, this.by - S * (0.3 + rnd() * 0.5), (rnd() - 0.5) * S * 0.7, -S * (1.6 + rnd() * 2.2) * motion, 1 + rnd() * 1.6, 0.9 + rnd() * 1.5, rnd() * 1000);
    }
    this.acc.smoke += 3.2 * Math.min(1.4, 0.4 + this.dim) * dt;
    while (this.acc.smoke >= 1) {
      this.acc.smoke -= 1;
      this.smoke.add(this.bx + this.gauss() * S * 0.25, this.by - S * (1.5 + rnd() * 0.5) * Math.max(0.4, Math.min(1.3, I)), (rnd() - 0.5) * S * 0.2, -S * (0.45 + rnd() * 0.25), 3.6 + rnd() * 2, S * (0.55 + rnd() * 0.3), rnd() * 1000);
    }

    // 화염 입자
    const t = this.t;
    const W = this.wind;
    let p = this.flame;
    for (let i = p.n - 1; i >= 0; i--) {
      p.age[i] += dt;
      const k = p.age[i] / p.life[i];
      if (k >= 1) {
        p.kill(i);
        continue;
      }
      // 가운데로 모여 끝이 뾰족해지고, 위로 갈수록 바람·흔들림을 더 탄다
      p.vx[i] += (this.bx - p.x[i]) * 3.4 * dt;
      p.vx[i] *= 1 - 1.5 * dt;
      p.x[i] += (p.vx[i] + W * k * 1.1 + Math.sin(p.seed[i] + t * 7 * motion + p.y[i] * 0.035) * S * 0.55 * k) * dt;
      p.vy[i] *= 1 - 0.25 * dt;
      p.y[i] += p.vy[i] * dt;
    }
    p = this.core;
    for (let i = p.n - 1; i >= 0; i--) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        p.kill(i);
        continue;
      }
      p.vx[i] += (this.bx - p.x[i]) * 3 * dt;
      p.x[i] += (p.vx[i] + W * 0.3) * dt;
      p.y[i] += p.vy[i] * dt;
    }
    p = this.spark;
    for (let i = p.n - 1; i >= 0; i--) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        p.kill(i);
        continue;
      }
      p.vx[i] += (rnd() - 0.5) * S * 7 * dt * motion;
      p.vx[i] *= 1 - 0.8 * dt;
      p.vy[i] *= 1 - 0.7 * dt;
      p.vy[i] += S * 0.15 * dt;
      p.x[i] += (p.vx[i] + W * 0.6) * dt;
      p.y[i] += p.vy[i] * dt;
    }
    p = this.smoke;
    for (let i = p.n - 1; i >= 0; i--) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        p.kill(i);
        continue;
      }
      p.x[i] += (p.vx[i] + W * 0.35 + Math.sin(p.seed[i] + t * 0.8) * S * 0.12) * dt;
      p.y[i] += p.vy[i] * dt;
    }
    p = this.ash;
    for (let i = p.n - 1; i >= 0; i--) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        p.kill(i);
        continue;
      }
      p.vx[i] += Math.sin(p.seed[i] + t * 2.2) * S * 0.9 * dt;
      p.vx[i] *= 1 - 0.6 * dt;
      p.vy[i] *= 1 - 0.25 * dt;
      p.x[i] += (p.vx[i] + W * 0.5) * dt;
      p.y[i] += p.vy[i] * dt * motion;
    }
    this.stepWeather(dt);

    // 날아가는 장작
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt;
      if (f.t >= f.dur) {
        this.flying.splice(i, 1);
        this.landLog(f);
      }
    }
    // 오래된 장작은 타서 사라진다
    this.extra = this.extra.filter((e) => this.t - e.born < 50);

    // 타는 쪽지
    for (let i = this.papers.length - 1; i >= 0; i--) {
      const pp = this.papers[i];
      pp.t += dt;
      if (pp.t > pp.fly) {
        const b = (pp.t - pp.fly) / pp.burn;
        if (b < 1) {
          // 타는 경계에서 재와 작은 불이 오른다
          const front = this.paperFront(pp, b);
          const n = (this.reduced ? 14 : 40) * dt;
          const cnt = Math.floor(n) + (rnd() < n - Math.floor(n) ? 1 : 0);
          for (let j = 0; j < cnt; j++) this.addAsh(front.x + (rnd() - 0.5) * front.w, front.y, true);
          if (rnd() < 18 * dt) this.spawnFlame(1.2);
          this.boost = Math.min(1.5, this.boost + 0.12 * dt);
        } else if (!pp.done) {
          pp.done = true;
          for (let j = 0; j < (this.reduced ? 8 : 24); j++) this.addAsh(this.bx + (rnd() - 0.5) * S * 0.6, this.by - S * 0.4, true);
          pp.onBurnt?.();
        }
        if (b > 1.05) this.papers.splice(i, 1);
      }
    }

    // 별똥별(가끔)
    if (!this.reduced) {
      this.nextShoot -= dt;
      if (this.nextShoot <= 0 && !this.shoot) {
        this.shoot = { x: this.w * (0.1 + rnd() * 0.5), y: this.h * (0.05 + rnd() * 0.18), vx: this.w * (0.7 + rnd() * 0.4), vy: this.h * 0.18, t: 0 };
        this.nextShoot = 22 + rnd() * 30;
      }
    }
    if (this.shoot) {
      this.shoot.t += dt;
      this.shoot.x += this.shoot.vx * dt;
      this.shoot.y += this.shoot.vy * dt;
      if (this.shoot.t > 0.9) this.shoot = null;
    }
  }

  private stepWeather(dt: number) {
    const { w, h } = this;
    const p = this.weather;
    const rnd = this.rnd;
    if (this.theme === 'snow') {
      const target = this.reduced ? 45 : 95;
      this.acc.weather += target * 0.12 * dt;
      while (this.acc.weather >= 1 && p.n < target) {
        this.acc.weather -= 1;
        p.add(rnd() * w, -10, 0, h * (0.04 + rnd() * 0.05), 12 + rnd() * 10, 0.8 + rnd() * 2, rnd() * 1000);
      }
      for (let i = p.n - 1; i >= 0; i--) {
        p.age[i] += dt;
        p.y[i] += p.vy[i] * dt;
        p.x[i] += (Math.sin(p.seed[i] + this.t * 0.7) * 12 + this.wind * 0.15) * dt;
        if (p.y[i] > h + 10 || p.age[i] > p.life[i]) p.kill(i);
      }
    } else if (this.theme === 'forest') {
      // 반딧불이
      const target = this.reduced ? 6 : 14;
      while (p.n < target) p.add(rnd() * w, h * (0.38 + rnd() * 0.28), 0, 0, 6 + rnd() * 8, 1.4 + rnd(), rnd() * 1000);
      for (let i = p.n - 1; i >= 0; i--) {
        p.age[i] += dt;
        p.x[i] += Math.sin(p.seed[i] + this.t * 0.5) * 14 * dt;
        p.y[i] += Math.cos(p.seed[i] * 1.3 + this.t * 0.4) * 9 * dt;
        if (p.age[i] > p.life[i]) p.kill(i);
      }
    } else p.n = 0;
  }

  private paperFront(pp: Paper, b: number) {
    const e = 1 - Math.pow(1 - Math.min(1, b), 1.4);
    const pw = Math.min(pp.w, this.S * 1.1);
    const ph = pw * (pp.h / pp.w);
    return { x: pp.ex, y: pp.ey + ph / 2 - ph * e, w: pw };
  }

  // ───────────── 그리기 ─────────────
  render() {
    const x = this.ctx;
    const { S, bx, by, dpr, t } = this;
    const I = this.intensity;
    // 화로 빛 깜빡임(여러 사인의 합 = 자연스러운 잡음)
    const flick = 0.86 + 0.07 * Math.sin(t * 7.3) + 0.05 * Math.sin(t * 13.1 + 1.3) + 0.04 * Math.sin(t * 23.7 + 0.4);

    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    x.drawImage(this.sky, 0, 0);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 별
    x.fillStyle = '#fffaf0';
    const tw = this.reduced ? 0.4 : 1;
    for (const s of this.stars) {
      x.globalAlpha = s.a * (0.65 + 0.35 * Math.sin(t * s.sp * tw + s.ph));
      x.fillRect(s.x, s.y, s.r * 2, s.r * 2);
    }
    if (this.shoot) {
      const sh = this.shoot;
      const g = x.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * 0.12, sh.y - sh.vy * 0.12);
      g.addColorStop(0, 'rgba(255,250,235,0.9)');
      g.addColorStop(1, 'rgba(255,250,235,0)');
      x.globalAlpha = Math.sin((sh.t / 0.9) * Math.PI);
      x.strokeStyle = g;
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(sh.x, sh.y);
      x.lineTo(sh.x - sh.vx * 0.12, sh.y - sh.vy * 0.12);
      x.stroke();
    }
    x.globalAlpha = 1;
    if (this.theme === 'sea') this.drawMoonPath();

    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(this.fg, 0, 0);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 주변을 비추는 큰 불빛
    x.globalCompositeOperation = 'lighter';
    const amb = x.createRadialGradient(bx, by - S * 0.6, S * 0.3, bx, by - S * 0.6, S * 4.6);
    amb.addColorStop(0, `rgba(255,140,50,${0.2 * flick * Math.min(1.6, I)})`);
    amb.addColorStop(0.4, `rgba(220,90,30,${0.07 * flick * Math.min(1.6, I)})`);
    amb.addColorStop(1, 'rgba(200,80,20,0)');
    x.fillStyle = amb;
    x.fillRect(bx - S * 4.6, by - S * 5.2, S * 9.2, S * 9.2);

    // 연기(불 뒤)
    x.globalCompositeOperation = 'source-over';
    let p = this.smoke;
    for (let i = 0; i < p.n; i++) {
      const k = p.age[i] / p.life[i];
      const s = p.size[i] * (1 + k * 2.6);
      x.globalAlpha = (this.light ? 0.06 : 0.08) * Math.sin(Math.PI * k);
      x.drawImage(this.smokeSprite, p.x[i] - s / 2, p.y[i] - s / 2, s, s);
    }
    x.globalAlpha = 1;

    // 땅을 비추는 빛(타원)
    x.globalCompositeOperation = 'lighter';
    x.save();
    x.translate(bx, by + S * 0.05);
    x.scale(1, 0.28);
    const gl = x.createRadialGradient(0, 0, 0, 0, 0, S * 3.4);
    gl.addColorStop(0, `rgba(255,150,60,${0.42 * flick * Math.min(1.5, I)})`);
    gl.addColorStop(0.5, `rgba(255,110,40,${0.14 * flick * Math.min(1.5, I)})`);
    gl.addColorStop(1, 'rgba(255,100,30,0)');
    x.fillStyle = gl;
    x.beginPath();
    x.arc(0, 0, S * 3.4, 0, Math.PI * 2);
    x.fill();
    x.restore();

    // 화덕과 장작
    x.globalCompositeOperation = 'source-over';
    const hb = this.hearthBox;
    x.drawImage(this.hearth, hb.x, hb.y, hb.w, hb.h);
    const lw = S * 1.9;
    const lh = S * 0.34;
    for (const e of this.extra) {
      const age = (t - e.born) / 50;
      x.save();
      x.translate(bx + e.off * S, by - S * 0.16);
      x.rotate(e.ang);
      if (e.flip) x.scale(-1, 1);
      x.globalAlpha = 1 - Math.max(0, age - 0.75) * 4;
      x.drawImage(this.logSprite, -lw / 2, -lh / 2, lw + 4, lh + 4);
      // 타 들어가며 검게
      x.globalAlpha = Math.min(0.75, age * 1.4) * (1 - Math.max(0, age - 0.75) * 4);
      x.fillStyle = '#140a05';
      x.beginPath();
      rrect(x, -lw / 2 + 2, -lh / 2 + 2, lw, lh, lh / 2);
      x.fill();
      x.restore();
    }
    x.globalAlpha = 1;


    // 장작 속 숯불(일렁이는 빨간 빛)
    x.globalCompositeOperation = 'lighter';
    const ember = 0.55 + 0.25 * Math.sin(t * 2.1) + 0.2 * Math.sin(t * 5.3 + 2);
    x.globalAlpha = Math.min(1, 0.55 * ember * (0.6 + 0.4 * this.dim) + 0.25);
    x.drawImage(this.emberSprite, bx - S * 1.2, by - S * 0.42, S * 2.4, S * 0.75);
    for (let k = 0; k < 5; k++) {
      const ex = bx + Math.sin(k * 2.3) * S * 0.7;
      const ey = by - S * 0.04 + Math.cos(k * 1.7) * S * 0.08;
      x.globalAlpha = 0.35 + 0.3 * Math.sin(t * (1.5 + k * 0.7) + k);
      x.drawImage(this.emberSprite, ex - S * 0.18, ey - S * 0.08, S * 0.36, S * 0.16);
    }

    // 화염 몸통 빛
    x.globalAlpha = Math.min(1, 0.2 * flick * Math.min(1.8, I));
    const bw = S * 2.4 * (0.7 + 0.3 * Math.min(1.8, I));
    const bh = S * 3.0 * (0.6 + 0.4 * Math.min(1.8, I));
    x.drawImage(this.bodySprite, bx - bw / 2 + this.wind * 0.12, by - bh * 0.62, bw, bh);

    this.drawTongues();

    // 타는 쪽지: 장작 위에 얹혀 불꽃 사이로 보이게(입자 불빛이 그 위를 덮는다)
    if (this.papers.length) {
      x.globalCompositeOperation = 'source-over';
      for (const pp of this.papers) this.drawPaper(pp);
      x.globalCompositeOperation = 'lighter';
    }

    // 화염 입자: 길쭉하게 그려 혀 모양을 만든다
    p = this.flame;
    const n = RAMP_N - 1;
    for (let i = 0; i < p.n; i++) {
      const k = p.age[i] / p.life[i];
      const s = p.size[i] * Math.pow(1 - k, 0.75);
      if (s < 0.5) continue;
      const ci = Math.min(n, Math.floor(Math.pow(k, 0.6) * n * 0.85 + 3));
      x.globalAlpha = (Math.min(1, k * 9) * Math.pow(1 - k, 0.9) * 0.22) / (0.8 + 0.2 * Math.min(2, I));
      x.drawImage(this.sprites[ci], p.x[i] - s / 2, p.y[i] - s, s, s * 1.9);
    }
    p = this.core;
    for (let i = 0; i < p.n; i++) {
      const k = p.age[i] / p.life[i];
      const s = p.size[i] * (1 - k * 0.6);
      x.globalAlpha = Math.min(1, k * 8) * (1 - k) * 0.38;
      x.drawImage(this.sprites[k < 0.5 ? 0 : 1], p.x[i] - s / 2, p.y[i] - s * 0.7, s, s * 1.35);
    }

    // 불티
    p = this.spark;
    for (let i = 0; i < p.n; i++) {
      const k = p.age[i] / p.life[i];
      const s = p.size[i] * (S / 70);
      const a = Math.pow(1 - k, 1.2) * (0.75 + 0.25 * Math.sin(p.seed[i] + t * 30));
      x.globalAlpha = a * 0.9;
      x.drawImage(this.sparkSprite, p.x[i] - s * 3, p.y[i] - s * 3, s * 6, s * 6);
      x.globalAlpha = a;
      x.fillStyle = k < 0.4 ? '#fff3c8' : '#ffb35a';
      x.fillRect(p.x[i] - s * 0.5, p.y[i] - s * 0.5, s, s);
    }

    // 재(타는 쪽지에서 오른다): 처음엔 빨갛게 빛나다 회색으로
    p = this.ash;
    for (let i = 0; i < p.n; i++) {
      const k = p.age[i] / p.life[i];
      const s = p.size[i];
      const rot = p.seed[i] + t * (1.5 + (p.seed[i] % 2));
      const cw = Math.abs(Math.cos(rot)) * s + 0.6;
      if (k < 0.3) {
        x.globalCompositeOperation = 'lighter';
        x.globalAlpha = (1 - k / 0.3) * 0.9;
        x.fillStyle = '#ff9a4a';
        x.fillRect(p.x[i] - cw / 2, p.y[i] - s / 2, cw, s * 0.7);
      }
      x.globalCompositeOperation = 'source-over';
      const inFlame = Math.min(1, Math.max(0, (this.by - S * 1.4 - p.y[i]) / S));
      x.globalAlpha = Math.min(1, k * 3) * (1 - k) * 0.75 * inFlame;
      x.fillStyle = this.light ? '#a59f99' : '#7d7772';
      x.fillRect(p.x[i] - cw / 2, p.y[i] - s / 2, cw, s * 0.7);
    }

    // 날씨(눈·반딧불이)
    p = this.weather;
    if (this.theme === 'snow') {
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#f2f5ff';
      for (let i = 0; i < p.n; i++) {
        x.globalAlpha = 0.75;
        x.beginPath();
        x.arc(p.x[i], p.y[i], p.size[i], 0, Math.PI * 2);
        x.fill();
      }
    } else if (this.theme === 'forest') {
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < p.n; i++) {
        const k = p.age[i] / p.life[i];
        x.globalAlpha = Math.sin(Math.PI * k) * (0.5 + 0.5 * Math.sin(p.seed[i] + t * 3));
        x.drawImage(this.sparkSprite, p.x[i] - 7, p.y[i] - 7, 14, 14);
        x.fillStyle = '#e6ff9a';
        x.fillRect(p.x[i] - 1, p.y[i] - 1, 2, 2);
      }
    }

    // 날아가는 장작(가장 위)
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    for (const f of this.flying) {
      const k = f.t / f.dur;
      const e = k * k * (3 - 2 * k);
      const px = f.sx + (f.ex - f.sx) * e;
      const arc = Math.max(S * 1.6, (f.sy - f.ey) * 0.5 + S);
      const py = f.sy + (f.ey - f.sy) * k - arc * 4 * k * (1 - k);
      const sc = 0.55 + 0.45 * k;
      x.save();
      x.translate(px, py);
      x.rotate(f.spin * k);
      x.scale(sc, sc);
      x.drawImage(this.logSprite, -lw / 2, -lh / 2, lw + 4, lh + 4);
      x.restore();
    }

    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    this.frames++;
  }

  private drawTongues() {
    const x = this.ctx;
    const { S, bx, by, t } = this;
    const I = Math.min(2, this.intensity);
    const sp = this.reduced ? 0.5 : 1;
    const base = by - S * 0.02;
    for (const g of this.tongues) {
      // 여러 사인을 겹친 높이 일렁임(0.55~1.15배)
      const n = 0.82 + 0.2 * Math.sin(t * g.f1 * sp + g.ph) + 0.13 * Math.sin(t * g.f2 * sp + g.ph * 2.1) + 0.08 * Math.sin(t * 7.7 * sp + g.ph * 3);
      const h = S * g.h * n * (0.35 + 0.65 * I);
      if (h < 2) continue;
      const w = S * g.w * (0.75 + 0.25 * I);
      const cx = bx + g.off * S * (0.8 + 0.2 * I);
      const sway = Math.sin(t * g.f1 * 0.7 * sp + g.ph) * S * 0.22 + this.wind * 0.32 * (h / S);
      const tipX = cx * 0.85 + bx * 0.15 + sway;
      const tipY = base - h;
      const l = cx - w / 2;
      const r = cx + w / 2;
      const wob = Math.sin(t * g.f2 * sp + g.ph) * w * 0.25;
      const gr = x.createLinearGradient(0, base, 0, tipY);
      gr.addColorStop(0, 'rgba(255,236,196,0.75)');
      gr.addColorStop(0.22, 'rgba(255,196,92,0.85)');
      gr.addColorStop(0.55, 'rgba(255,118,34,0.6)');
      gr.addColorStop(0.85, 'rgba(214,62,18,0.25)');
      gr.addColorStop(1, 'rgba(180,40,10,0)');
      x.fillStyle = gr;
      x.globalAlpha = 0.4 / (0.75 + 0.25 * I);
      x.beginPath();
      x.moveTo(l, base);
      x.bezierCurveTo(l - w * 0.2, base - h * 0.38, tipX - w * 0.32 + wob, tipY + h * 0.42, tipX, tipY);
      x.bezierCurveTo(tipX + w * 0.32 + wob, tipY + h * 0.42, r + w * 0.2, base - h * 0.38, r, base);
      x.quadraticCurveTo(cx, base + w * 0.35, l, base);
      x.closePath();
      x.fill();
    }
    x.globalAlpha = 1;
  }

  private drawMoonPath() {
    const x = this.ctx;
    const { w, h, t } = this;
    const mx = w * 0.72;
    const top = h * 0.55;
    x.globalCompositeOperation = 'lighter';
    x.fillStyle = '#f6e9c8';
    for (let i = 0; i < 18; i++) {
      const yy = top + i * i * 0.35 + i * 3;
      const wv = (10 + i * 3.5) * (0.6 + 0.4 * Math.sin(t * 1.3 + i * 1.7));
      x.globalAlpha = 0.22 * (1 - i / 18) * (0.6 + 0.4 * Math.sin(t * 2 + i));
      x.fillRect(mx - wv / 2 + Math.sin(t * 0.9 + i) * 4, yy, wv, 1.6);
    }
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
  }

  private drawPaper(pp: Paper) {
    const x = this.ctx;
    const S = this.S;
    if (pp.t <= pp.fly) {
      // 쪽지가 불 속으로 떨어진다
      const k = pp.t / pp.fly;
      const e = k * k;
      const px = pp.sx + (pp.ex - pp.sx) * e;
      const py = pp.sy + (pp.ey - pp.sy) * e - S * 0.6 * Math.sin(Math.PI * k);
      const pw = pp.w + (Math.min(pp.w, S * 1.1) - pp.w) * k;
      const ph = pw * (pp.h / pp.w);
      x.save();
      x.translate(px, py);
      x.rotate(pp.ang * k);
      this.paperShape(pw, ph, 1);
      x.restore();
      return;
    }
    const b = Math.min(1, (pp.t - pp.fly) / pp.burn);
    const pw = Math.min(pp.w, S * 1.1);
    const ph = pw * (pp.h / pp.w);
    const e = 1 - Math.pow(1 - b, 1.4);
    const remain = 1 - e;
    if (remain <= 0.001) return;
    x.save();
    x.translate(pp.ex, pp.ey);
    x.rotate(pp.ang);
    // 아래(불에 닿은 쪽)부터 타 올라간다: 남은 윗부분만 그린다
    x.beginPath();
    x.rect(-pw / 2 - 2, -ph / 2 - 2, pw + 4, ph * remain + 2);
    x.clip();
    this.paperShape(pw, ph, 1);
    const fy = -ph / 2 + ph * remain;
    const ch = x.createLinearGradient(0, fy - ph * 0.35, 0, fy);
    ch.addColorStop(0, 'rgba(60,30,10,0)');
    ch.addColorStop(0.7, 'rgba(40,18,6,0.75)');
    ch.addColorStop(1, 'rgba(15,6,2,1)');
    x.fillStyle = ch;
    x.fillRect(-pw / 2 - 2, fy - ph * 0.35, pw + 4, ph * 0.35 + 2);
    x.restore();
    // 타는 경계: 너울지는 빛 줄
    x.save();
    x.translate(pp.ex, pp.ey);
    x.rotate(pp.ang);
    x.globalCompositeOperation = 'lighter';
    x.strokeStyle = '#ffb347';
    x.lineWidth = Math.max(1.5, S * 0.035);
    x.globalAlpha = 0.95;
    x.beginPath();
    for (let i = 0; i <= 10; i++) {
      const xx = -pw / 2 + (pw * i) / 10;
      const yy = fy + Math.sin(i * 1.9 + this.t * 9) * ph * 0.05;
      if (i === 0) x.moveTo(xx, yy);
      else x.lineTo(xx, yy);
    }
    x.stroke();
    x.globalAlpha = 0.6;
    x.drawImage(this.emberSprite, -pw * 0.7, fy - ph * 0.25, pw * 1.4, ph * 0.5);
    x.restore();
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
  }

  /** 접힌 종이 쪽지(글씨는 그리지 않는다: 걱정 글은 화면에도 남기지 않는다) */
  private paperShape(pw: number, ph: number, a: number) {
    const x = this.ctx;
    x.globalAlpha = a;
    x.fillStyle = '#efe4cc';
    x.beginPath();
    rrect(x, -pw / 2, -ph / 2, pw, ph, Math.min(4, pw * 0.05));
    x.fill();
    x.fillStyle = 'rgba(120,95,60,0.18)';
    x.fillRect(-pw / 2, -0.5, pw, 1);
    x.fillRect(-0.5, -ph / 2, 1, ph);
    const sh = x.createLinearGradient(-pw / 2, 0, pw / 2, 0);
    sh.addColorStop(0, 'rgba(0,0,0,0.12)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    sh.addColorStop(1, 'rgba(0,0,0,0.18)');
    x.fillStyle = sh;
    x.fillRect(-pw / 2, -ph / 2, pw, ph);
    // 불빛을 받은 아랫부분
    const warm = x.createLinearGradient(0, -ph / 2, 0, ph / 2);
    warm.addColorStop(0, 'rgba(255,150,60,0)');
    warm.addColorStop(1, 'rgba(255,150,60,0.35)');
    x.fillStyle = warm;
    x.fillRect(-pw / 2, -ph / 2, pw, ph);
    x.globalAlpha = 1;
  }

  /** 프레임 사이 간격(ms)을 넣으면, 90프레임 평균이 느릴 때(45fps 밑) 화질 단계를 한 칸 낮춘다 */
  noteFrame(ms: number) {
    this.frameTimes.push(Math.min(100, ms));
    if (this.frameTimes.length < 90) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes.length = 0;
    if (avg > (this.reduced ? 44 : 22) && this.quality < 2) {
      this.quality++;
      this.applySize(this.w, this.h);
    }
  }

  /** 공유 카드용: 화면 없이 seconds만큼 미리 태운다 */
  warmUp(seconds: number, fps = 60) {
    const steps = Math.round(seconds * fps);
    for (let i = 0; i < steps; i++) this.step(1 / fps);
  }
}

/**
 * requestAnimationFrame 돌리기. 화면이 안 보이면(다른 앱·화면 꺼짐) 멈춰서 배터리를 아낀다.
 * reduced(움직임 줄이기)면 30fps로 그린다. stop()을 부르면 예약한 프레임·이벤트를 모두 정리한다.
 */
export class FireLoop {
  private raf = 0;
  private last = 0;
  private running = false;
  private skip = false;
  private readonly scene: FireScene;
  private readonly onVis = () => {
    if (document.visibilityState === 'hidden') this.pause();
    else if (this.running) this.resume();
  };
  constructor(scene: FireScene) {
    this.scene = scene;
  }
  start() {
    if (this.running) return;
    this.running = true;
    document.addEventListener('visibilitychange', this.onVis);
    if (document.visibilityState !== 'hidden') this.resume();
  }
  private resume() {
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }
  private pause() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  get paused() {
    return this.raf === 0;
  }
  stop() {
    this.running = false;
    this.pause();
    document.removeEventListener('visibilitychange', this.onVis);
  }
  private frame = (now: number) => {
    if (!this.running) return;
    const dt = (now - this.last) / 1000;
    this.raf = requestAnimationFrame(this.frame);
    if (this.scene.reduced) {
      // 움직임 줄이기: 두 번에 한 번만 그린다(약 30fps)
      this.skip = !this.skip;
      if (this.skip) return;
    }
    this.last = now;
    this.scene.step(dt);
    this.scene.render();
    this.scene.noteFrame(dt * 1000);
  };
}
