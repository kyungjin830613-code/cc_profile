// 살아 있는 스노우볼(canvas). 화면 문지르기·톡 누르기·기기 흔들기(DeviceMotion)로 눈보라를 일으킨다.
// - requestAnimationFrame 한 개만 돌리고, 앱이 숨거나(visibilitychange) 스노우볼이 화면 밖으로 스크롤되면(IntersectionObserver) 멈춘다.
//   사라질 때 rAF·리스너를 모두 정리한다.
// - 눈이 다 가라앉은 뒤 특별한 날(반짝이는 불빛)만 계속 그리는데, 이때는 초당 약 20번으로 낮춰 배터리를 아낀다.
// - 움직임 줄이기: 실시간 움직임 없이 정지 그림만(흔들면 눈이 흩어진 그림으로 바뀐다).
// - 1초마다 fps를 재서 canvas의 data-fps에 적고, 느린 기기면 그리는 눈송이 수를 줄인다.
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { GlobeRenderer, type Look } from './lib/globe';
import type { SceneId } from './lib/scenes';

export type GlobeHandle = { shake: (strength?: number) => void };

type Props = {
  scene: SceneId;
  look: Look;
  reduced: boolean;
  /** 처음 모습: settled = 눈이 모두 바닥에, drift = 눈이 떠다님 */
  start?: 'settled' | 'drift';
  /** 기기 흔들기 감지 */
  motion?: boolean;
  onShake?: (strength: number) => void;
  label: string;
  className?: string;
};

const DPR_MAX = 2;
/** 다 가라앉은 특별한 날의 반짝임은 이 간격(ms)으로만 그린다 */
const IDLE_TWINKLE_MS = 40;

export const GlobeCanvas = forwardRef<GlobeHandle, Props>(function GlobeCanvas({ scene, look, reduced, start = 'settled', motion = false, onShake, label, className }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendRef = useRef<GlobeRenderer | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const onShakeRef = useRef(onShake);
  const reducedRef = useRef(reduced);
  const redrawRef = useRef<() => void>(() => {});
  /** 멈춰 있던 그리기 루프를 다시 돌린다(흔들면 부른다) */
  const wakeRef = useRef<() => void>(() => {});
  useEffect(() => {
    onShakeRef.current = onShake;
    reducedRef.current = reduced;
  });

  if (!rendRef.current) {
    const r = new GlobeRenderer(scene, look, 520, 11);
    if (start === 'drift') r.sim.scatter(0.6);
    rendRef.current = r;
  }

  const kick = (dx: number, dy: number, s: number) => {
    const r = rendRef.current!;
    if (reducedRef.current) {
      // 움직임 줄이기: 눈이 흩어진 정지 그림으로 바로
      r.sim.scatter(0.45);
      redrawRef.current();
    } else {
      r.kick(dx, dy, s);
      wakeRef.current();
    }
    onShakeRef.current?.(s);
  };

  useImperativeHandle(ref, () => ({
    shake: (strength = 0.9) => {
      const a = Math.random() * Math.PI * 2;
      kick(Math.cos(a), Math.sin(a) * 0.6, strength);
    },
  }));

  // 장면·연출 바뀜
  useEffect(() => {
    const r = rendRef.current!;
    r.setScene(scene);
    r.setLook(look);
    redrawRef.current();
  }, [scene, look]);

  // 크기 + 그리기 루프
  useEffect(() => {
    const cv = canvasRef.current!;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const r = rendRef.current!;
    let raf = 0;
    let last = 0;
    let frames = 0;
    let winStart = 0;
    let slowSecs = 0;
    let idleDrawn = false;
    let lastPaint = 0;
    /** 스노우볼이 화면 안에 보이는지(스크롤로 벗어나면 그리지 않는다) */
    let onScreen = true;

    const paint = () => {
      const { w, h, dpr } = sizeRef.current;
      if (!w || !h) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      r.draw(ctx, w, h, dpr);
    };
    redrawRef.current = () => {
      idleDrawn = false;
      if (reducedRef.current) paint();
      else startLoop();
    };

    const resize = () => {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1);
      sizeRef.current = { w: rect.width, h: rect.height, dpr };
      cv.width = Math.max(1, Math.round(rect.width * dpr));
      cv.height = Math.max(1, Math.round(rect.height * dpr));
      idleDrawn = false;
      paint();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      // 다 가라앉았는데 반짝이만 남은 특별한 날: 프레임을 건너뛰어 초당 약 20번만 그린다
      if (idleDrawn && t - lastPaint < IDLE_TWINKLE_MS) return;
      const dt = last ? (t - last) / 1000 : 0;
      last = t;
      // fps 재기(1초 창)
      if (!winStart) winStart = t;
      frames++;
      if (t - winStart >= 1000) {
        const fps = (frames * 1000) / (t - winStart);
        cv.dataset.fps = fps.toFixed(1);
        // 일부러 프레임을 건너뛰는 '반짝임만 남은' 상태는 느린 기기로 치지 않는다
        slowSecs = fps < 42 && !idleDrawn ? slowSecs + 1 : 0;
        if (slowSecs >= 3 && r.drawCount > 220) {
          r.drawCount = Math.round(r.drawCount * 0.75);
          cv.dataset.quality = String(r.drawCount);
          slowSecs = 0;
        }
        frames = 0;
        winStart = t;
      }
      r.step(dt);
      // 다 가라앉고 출렁임도 멈췄으면: 평범한 날은 다시 그리지 않고, 특별한 날(반짝임)은 초당 약 20번만 그린다
      const still = r.sim.energy < 0.002 && r.sim.flying() === 0 && r.isSteady();
      if (still && idleDrawn && r.look === 'normal') {
        // 다 멈춘 그림은 이미 그렸다: 루프를 쉬어 배터리를 아낀다(흔들면 wake로 다시 돈다)
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      idleDrawn = still;
      lastPaint = t;
      paint();
    };
    const startLoop = () => {
      if (raf || reducedRef.current || document.hidden || !onScreen) return;
      last = 0;
      winStart = 0;
      frames = 0;
      raf = requestAnimationFrame(frame);
    };
    const stopLoop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    wakeRef.current = () => {
      idleDrawn = false;
      startLoop();
    };
    const onVis = () => (document.hidden ? stopLoop() : startLoop());
    document.addEventListener('visibilitychange', onVis);
    let io: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((entries) => {
        const e = entries[entries.length - 1];
        if (!e) return;
        onScreen = e.isIntersecting;
        if (onScreen) startLoop();
        else stopLoop();
      });
      io.observe(cv);
    }
    if (reduced) {
      stopLoop();
      paint();
    } else startLoop();
    return () => {
      stopLoop();
      ro.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      redrawRef.current = () => {};
      wakeRef.current = () => {};
    };
  }, [reduced]);

  // 손가락: 문지르면 그 방향으로, 톡 누르면 가볍게
  useEffect(() => {
    const cv = canvasRef.current!;
    let down: { x: number; y: number; t: number; moved: number } | null = null;
    let lastKick = 0;
    let px = 0;
    let py = 0;
    let pt = 0;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      px = e.clientX;
      py = e.clientY;
      pt = down.t;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
        /* 괜찮다 */
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const now = performance.now();
      const dx = e.clientX - px;
      const dy = e.clientY - py;
      const dt = Math.max(1, now - pt);
      down.moved += Math.hypot(dx, dy);
      const speed = Math.hypot(dx, dy) / dt; // px/ms
      if (speed > 0.6 && now - lastKick > 110) {
        const d = Math.hypot(dx, dy) || 1;
        kick(dx / d, dy / d, Math.min(1, 0.25 + speed / 3));
        lastKick = now;
      }
      px = e.clientX;
      py = e.clientY;
      pt = now;
    };
    const onUp = () => {
      if (down && down.moved < 12 && performance.now() - down.t < 600) {
        const a = Math.random() * Math.PI * 2;
        kick(Math.cos(a), -Math.abs(Math.sin(a)), 0.6);
      }
      down = null;
    };
    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);
    return () => {
      cv.removeEventListener('pointerdown', onDown);
      cv.removeEventListener('pointermove', onMove);
      cv.removeEventListener('pointerup', onUp);
      cv.removeEventListener('pointercancel', onUp);
    };
    // kick은 ref만 쓰므로 한 번만 단다
  }, []);

  // 기기 흔들기
  useEffect(() => {
    if (!motion || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;
    let prev: { x: number; y: number; z: number } | null = null;
    let lastKick = 0;
    const on = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const cur = { x: a.x, y: a.y, z: a.z };
      if (prev) {
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const dz = cur.z - prev.z;
        const jerk = Math.hypot(dx, dy, dz);
        const now = performance.now();
        if (jerk > 11 && now - lastKick > 160) {
          const d = Math.hypot(dx, dy) || 1;
          // 기기 x는 화면 오른쪽, y는 화면 위쪽
          kick(-dx / d, dy / d, Math.min(1, (jerk - 8) / 16));
          lastKick = now;
        }
      }
      prev = cur;
    };
    window.addEventListener('devicemotion', on);
    return () => window.removeEventListener('devicemotion', on);
  }, [motion]);

  return <canvas ref={canvasRef} className={className} role="img" aria-label={label} />;
});

