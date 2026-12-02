// 스노우볼 속 눈 물리(화면과 무관한 계산만. 그리기는 globe.ts).
// 좌표: 유리 구 중심 (0,0), 반지름 1, 아래가 +y.
// - 눈송이마다 깊이 z(0 앞 ~ 1 뒤): 앞은 크고 빠르고 또렷, 뒤는 작고 느리고 흐리다.
// - 물(액체)의 소용돌이: 흔들면 에너지 E가 오르고, 소용돌이 + 출렁임 흐름이 눈을 휘감는다. E는 천천히 잦아든다.
// - 눈송이는 흐름을 따라가며(끌림) 크기에 맞는 속도로 가라앉고, 좌우로 하늘하늘 흔들린다.
// - 바닥에 닿으면 쌓인다(칸별 높이). 다시 흔들면 쌓인 눈이 떠오른다.
// - 매 프레임 새 객체를 만들지 않도록 Float32Array에 담는다.

export const FLOOR_TOP = 0.52;
/** 장면 바닥(눈 언덕) 높이: 가운데가 높고 가장자리가 낮다 */
export const floorY = (x: number) => FLOOR_TOP + 0.08 * x * x;
export const BINS = 40;
const LIMIT = 0.955;

export type Rng = () => number;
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

export class SnowSim {
  readonly n: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly z: Float32Array;
  readonly r: Float32Array;
  readonly ph: Float32Array;
  /** 0 떠다님, 1 쌓임 */
  readonly st: Uint8Array;
  /** 칸별 쌓인 눈 수 */
  readonly pile = new Float32Array(BINS);
  /** 흔들림 에너지(0~1.8) */
  energy = 0;
  /** 소용돌이 방향(+1 시계, -1 반시계) */
  swirl = 1;
  time = 0;
  private rnd: Rng;

  constructor(n: number, seed = 7) {
    this.n = n;
    this.rnd = seeded(seed);
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vy = new Float32Array(n);
    this.z = new Float32Array(n);
    this.r = new Float32Array(n);
    this.ph = new Float32Array(n);
    this.st = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      this.z[i] = this.rnd();
      // 작은 눈이 많고 큰 눈은 드물게
      this.r[i] = Math.pow(this.rnd(), 1.8);
      this.ph[i] = this.rnd() * Math.PI * 2;
    }
    this.settleAll();
  }

  private bin(x: number): number {
    return Math.max(0, Math.min(BINS - 1, Math.floor(((x + 1) / 2) * BINS)));
  }

  /** 쌓인 눈 높이(구 단위). 칸당 눈 수에 비례, 너무 높아지지 않게 */
  pileHeight(x: number): number {
    const c = this.pile[this.bin(x)];
    return Math.min(0.09, c * (0.9 / this.n) * 2.2);
  }

  /** 모든 눈을 바닥에 쌓인 상태로(처음·움직임 줄이기) */
  settleAll() {
    this.pile.fill(0);
    for (let i = 0; i < this.n; i++) {
      // 바닥 폭 안에서 고르게
      const x = (this.rnd() * 2 - 1) * 0.82;
      this.x[i] = x;
      this.st[i] = 1;
      this.vx[i] = 0;
      this.vy[i] = 0;
      this.pile[this.bin(x)]++;
    }
    for (let i = 0; i < this.n; i++) this.y[i] = floorY(this.x[i]) - this.rnd() * this.pileHeight(this.x[i]);
    this.energy = 0;
  }

  /** 눈을 구 안에 고르게 흩뿌린다(정지 그림·공유 카드용) */
  scatter(fraction = 0.55) {
    this.settleAll();
    for (let i = 0; i < this.n; i++) {
      if (this.rnd() > fraction) continue;
      this.liftOne(i);
      for (let k = 0; k < 50; k++) {
        const a = this.rnd() * Math.PI * 2;
        const d = Math.sqrt(this.rnd()) * 0.92;
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        if (y < floorY(x) - 0.04) {
          this.x[i] = x;
          this.y[i] = y;
          break;
        }
      }
      this.vx[i] = 0;
      this.vy[i] = 0;
    }
  }

  private liftOne(i: number) {
    if (this.st[i] !== 1) return;
    this.st[i] = 0;
    this.pile[this.bin(this.x[i])] = Math.max(0, this.pile[this.bin(this.x[i])] - 1);
  }

  /**
   * 흔들기. (dx, dy)는 흔든 방향(화면 기준, 대략 -1~1), strength 0~1.
   * 쌓인 눈 일부가 떠오르고, 떠 있는 눈은 흔든 방향 반대로 쏠린다(유리가 움직이면 물은 늦게 따라온다).
   */
  shake(dx: number, dy: number, strength: number) {
    const s = Math.max(0, Math.min(1, strength));
    if (s <= 0) return;
    this.energy = Math.min(1.8, this.energy + s * 0.9);
    if (Math.abs(dx) > 0.05) this.swirl = dx > 0 ? 1 : -1;
    const lift = Math.min(1, 0.35 + s * 0.75);
    const rnd = this.rnd;
    for (let i = 0; i < this.n; i++) {
      if (this.st[i] === 1) {
        if (rnd() > lift) continue;
        this.liftOne(i);
        this.vy[i] = -(0.45 + rnd() * 1.15) * (0.5 + s);
        this.vx[i] = (rnd() * 2 - 1) * 1.1 * (0.4 + s) - dx * 0.6 * s;
      } else {
        this.vx[i] += (-dx * 0.9 + (rnd() * 2 - 1) * 0.7) * s;
        this.vy[i] += (-dy * 0.9 + (rnd() * 2 - 1) * 0.7 - 0.25) * s;
      }
    }
  }

  /** 떠 있는 눈 수 */
  flying(): number {
    let c = 0;
    for (let i = 0; i < this.n; i++) if (this.st[i] === 0) c++;
    return c;
  }

  step(dtIn: number) {
    // 큰 끊김(탭 전환 등) 뒤 튀지 않게 한 번에 최대 1/20초
    const dt = Math.min(0.05, Math.max(0, dtIn));
    if (dt === 0) return;
    this.time += dt;
    const t = this.time;
    const E = this.energy;
    this.energy = E * Math.exp(-dt / 1.25);
    const sw = this.swirl;
    const { x, y, vx, vy, z, r, ph, st } = this;
    for (let i = 0; i < this.n; i++) {
      if (st[i] === 1) continue;
      const px = x[i];
      const py = y[i];
      // 물 흐름: 소용돌이 + 느린 출렁임(사인 흐름장)
      const swirlK = E * 1.15 * sw;
      let fx = -py * swirlK + Math.sin(py * 3.1 + t * 1.7 + ph[i] * 0.3) * E * 0.55;
      let fy = px * swirlK + Math.cos(px * 2.7 - t * 1.3) * E * 0.45;
      // 잔잔할 때도 아주 약한 흐름(살아 있는 느낌)
      fx += Math.sin(t * 0.35 + py * 2.0) * 0.012;
      // 가라앉는 속도: 큰 눈이 빠르다. 앞(z=0)이 조금 더 빠르게 보인다
      const fall = (0.09 + 0.15 * r[i]) * (1.15 - z[i] * 0.3);
      const drag = 2.4 + (1 - r[i]) * 1.6;
      const k = Math.min(1, dt * drag);
      vx[i] += (fx - vx[i]) * k;
      vy[i] += (fy + fall - vy[i]) * k;
      // 하늘하늘 흔들림
      const flutter = Math.sin(t * (1.6 + r[i] * 1.3) + ph[i]) * (0.05 + 0.04 * (1 - r[i]));
      let nx = px + (vx[i] + flutter) * dt;
      let ny = py + vy[i] * dt;
      // 유리 벽
      const d = Math.hypot(nx, ny);
      let wall = false;
      if (d > LIMIT) {
        wall = true;
        const ux = nx / d;
        const uy = ny / d;
        nx = ux * LIMIT;
        ny = uy * LIMIT;
        const vn = vx[i] * ux + vy[i] * uy;
        if (vn > 0) {
          vx[i] -= 1.35 * vn * ux;
          vy[i] -= 1.35 * vn * uy;
        }
      }
      // 바닥: 잔잔하면 쌓이고, 아직 물이 세게 돌면 다시 튄다
      const fl = floorY(nx) - this.pileHeight(nx);
      // 유리 아래쪽 모서리(바닥과 벽이 만나는 곳)에 닿아도 쌓인다
      if (ny >= fl || (wall && ny > 0.4 && this.energy < 0.55)) {
        if (this.energy > 0.55 && vy[i] > 0) {
          ny = fl;
          vy[i] = -Math.abs(vy[i]) * 0.5;
        } else {
          ny = Math.min(ny, fl);
          st[i] = 1;
          vx[i] = 0;
          vy[i] = 0;
          this.pile[this.bin(nx)]++;
        }
      }
      x[i] = nx;
      y[i] = ny;
    }
  }
}
