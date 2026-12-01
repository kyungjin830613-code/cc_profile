// 해돋이 장면(canvas). 화면 밖 의존 없이 draw(state)로만 그려서 화면 카드·떠오르는 연출·공유 카드가 같은 그림을 쓴다.
// 하늘 그라데이션(고도별) + 사라지는 별 + 빛무리 + 해 원반(수평선 아래는 가림) + 바다 물비늘 반사 + 실루엣(art.ts의 SVG path).
import { DEG_PX, HORIZON, SCENE_H, SCENE_W, SILHOUETTES, SUN_R, layerColor, starField } from './art';
import { clamp, rgb, skyColors, starAlpha, sunColor } from './sky';
import type { SpotKind } from './spots';

export type SceneState = {
  /** 해 중심 고도(도) */
  alt: number;
  /** 흐른 시간(초): 별 반짝임·물비늘 */
  t: number;
  evening?: boolean;
  /** 해의 가로 위치(0~1). 기본 가운데 */
  sunX?: number;
};

const STARS = starField(90, 11);

export class SkyScene {
  private ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private layers: Path2D[];
  private kind: SpotKind;

  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, kind: SpotKind) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    this.kind = kind;
    this.layers = SILHOUETTES[kind].map((l) => new Path2D(l.d));
  }

  setKind(kind: SpotKind) {
    if (kind === this.kind) return;
    this.kind = kind;
    this.layers = SILHOUETTES[kind].map((l) => new Path2D(l.d));
  }

  /** css 크기 w×h, 배율 dpr(최대 2) */
  resize(w: number, h: number, dpr: number) {
    const d = Math.min(2, Math.max(1, dpr));
    this.w = Math.max(1, Math.round(w * d));
    this.h = Math.max(1, Math.round(h * d));
    if (this.canvas.width !== this.w) this.canvas.width = this.w;
    if (this.canvas.height !== this.h) this.canvas.height = this.h;
  }

  /** 장면(400x300)을 캔버스에 '꽉 채우기'로 맞춘다. 세로가 길면 위(하늘)를 늘린다 */
  private fit() {
    const s = Math.max(this.w / SCENE_W, this.h / SCENE_H);
    const ox = (this.w - SCENE_W * s) / 2;
    // 아래(땅)를 맞추고 남는 위쪽은 하늘
    const oy = this.h - SCENE_H * s;
    return { s, ox, oy };
  }

  draw(st: SceneState) {
    const { ctx } = this;
    const { s, ox, oy } = this.fit();
    const c = skyColors(st.alt, st.evening);
    const sun = sunColor(st.alt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 하늘(캔버스 위끝 ~ 수평선)
    const hy = oy + HORIZON * s;
    const g = ctx.createLinearGradient(0, 0, 0, hy);
    g.addColorStop(0, rgb(c.top));
    g.addColorStop(0.62, rgb(c.mid));
    g.addColorStop(1, rgb(c.low));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, hy + 1);

    ctx.setTransform(s, 0, 0, s, ox, oy);
    const top = -oy / s; // 장면 좌표로 본 캔버스 위끝(음수일 수 있음)
    // 별
    const sa = starAlpha(st.alt);
    if (sa > 0.01) {
      ctx.fillStyle = '#fff';
      for (const p of STARS) {
        const y = top + ((p.y / HORIZON) * (HORIZON - top) * 0.92);
        const tw = 0.55 + 0.45 * Math.sin(st.t * (0.8 + p.r) + p.p);
        ctx.globalAlpha = sa * tw * 0.85;
        ctx.beginPath();
        ctx.arc(p.x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // 해 + 빛무리(수평선 아래는 가림)
    const sx = (st.sunX ?? 0.5) * SCENE_W;
    const sy = HORIZON - st.alt * DEG_PX;
    ctx.save();
    ctx.beginPath();
    ctx.rect(top < 0 ? -SCENE_W : 0, top - 10, SCENE_W * 3, HORIZON - top + 10);
    ctx.clip();
    const glowA = clamp(0.62 - st.alt * 0.025, 0.18, 0.62) * clamp((st.alt + 7) / 4, 0, 1);
    if (glowA > 0.01) {
      const gl = ctx.createRadialGradient(sx, sy, SUN_R * 0.6, sx, sy, SUN_R * 7);
      gl.addColorStop(0, rgb(sun.edge, glowA));
      gl.addColorStop(0.4, rgb(sun.edge, glowA * 0.35));
      gl.addColorStop(1, rgb(sun.edge, 0));
      ctx.fillStyle = gl;
      ctx.fillRect(sx - SUN_R * 7, sy - SUN_R * 7, SUN_R * 14, SUN_R * 14);
    }
    if (sy - SUN_R < HORIZON) {
      const sg = ctx.createRadialGradient(sx - SUN_R * 0.25, sy - SUN_R * 0.3, 1, sx, sy, SUN_R);
      sg.addColorStop(0, rgb(sun.core));
      sg.addColorStop(1, rgb(sun.edge));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, SUN_R, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 바다 + 물비늘
    if (this.kind === 'sea') {
      const sg = ctx.createLinearGradient(0, HORIZON, 0, SCENE_H);
      sg.addColorStop(0, rgb([c.sea[0] * 0.65 + c.low[0] * 0.35, c.sea[1] * 0.65 + c.low[1] * 0.35, c.sea[2] * 0.65 + c.low[2] * 0.35]));
      sg.addColorStop(1, rgb([c.sea[0] * 0.65, c.sea[1] * 0.65, c.sea[2] * 0.65]));
      ctx.fillStyle = sg;
      ctx.fillRect(-SCENE_W, HORIZON, SCENE_W * 3, SCENE_H - HORIZON + 1);
      // 해가 낮을수록 길고 진한 빛길
      const refl = clamp((st.alt + 3) / 4, 0, 1) * clamp(1.2 - st.alt / 30, 0.35, 1);
      if (refl > 0.01) {
        ctx.fillStyle = rgb(sun.edge);
        for (let i = 0; i < 14; i++) {
          const y = HORIZON + 3 + i * 6.2;
          const width = (34 - i * 1.6) * (0.75 + 0.25 * Math.sin(st.t * 1.3 + i * 1.7));
          const dx = Math.sin(st.t * 0.9 + i * 2.3) * 3;
          ctx.globalAlpha = refl * (0.75 - i * 0.045);
          ctx.beginPath();
          ctx.roundRect(sx - width / 2 + dx, y, Math.max(2, width), 1.8, 0.9);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      // 먼 물결
      ctx.strokeStyle = rgb(c.low, 0.12);
      ctx.lineWidth = 0.6;
      for (let i = 0; i < 6; i++) {
        const y = HORIZON + 10 + i * 14 + Math.sin(st.t * 0.5 + i) * 1.2;
        ctx.beginPath();
        ctx.moveTo(-SCENE_W, y);
        ctx.lineTo(SCENE_W * 2, y);
        ctx.stroke();
      }
    } else {
      // 바다가 없는 장면은 수평선 아래를 먼 땅색으로 먼저 깐다(실루엣 사이 빈틈 없게)
      ctx.fillStyle = rgb(layerColor(c.land, c.low, SILHOUETTES[this.kind][0].haze));
      ctx.fillRect(-SCENE_W, HORIZON - 0.5, SCENE_W * 3, SCENE_H - HORIZON + 1);
    }
    // 실루엣(멀수록 하늘빛이 섞여 흐릿)
    SILHOUETTES[this.kind].forEach((l, i) => {
      ctx.fillStyle = rgb(layerColor(c.land, c.low, l.haze));
      ctx.fill(this.layers[i]);
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** 해의 화면 좌표(css px 비율, 0~1) — 소원 글을 해 위에 띄울 때 */
  sunPoint(alt: number, sunX = 0.5): { x: number; y: number } {
    const { s, ox, oy } = this.fit();
    return { x: (ox + sunX * SCENE_W * s) / this.w, y: (oy + (HORIZON - alt * DEG_PX) * s) / this.h };
  }
}
