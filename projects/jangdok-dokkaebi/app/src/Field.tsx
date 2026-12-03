// 마당(캔버스): 그리기 + 1/60초 고정 간격 진행 + 손가락 끌기.
// running=false면 진행은 멈추고 그림만 계속 그린다(멈춤·힘 고르기·안내 중).
import { useEffect, useRef } from 'react';
import { setTarget, step, type Run } from './lib/engine';
import { makeView, render, toWorld, type View } from './render';

const STEP = 1 / 60;
/** 손가락에 도깨비불이 가리지 않게 손가락보다 조금 위로(CSS px) */
const FINGER_OFFSET = 34;

export function Field({
  run,
  running,
  onFrame,
  onDrag,
  onTouch,
}: {
  run: Run;
  running: boolean;
  /** 매 프레임 그린 뒤(이벤트 처리·위 막대 갱신) */
  onFrame: () => void;
  /** 도깨비불 목표가 움직인 거리(세계 좌표, 따라 하기용) */
  onDrag?: (dist: number) => void;
  onTouch?: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<View | null>(null);
  const runRef = useRef(run);
  const runningRef = useRef(running);
  const cb = useRef({ onFrame, onDrag, onTouch });
  useEffect(() => {
    runRef.current = run;
    runningRef.current = running;
    cb.current = { onFrame, onDrag, onTouch };
  });

  // 크기 맞추기
  useEffect(() => {
    const el = wrap.current!;
    const c = canvas.current!;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      c.style.width = `${r.width}px`;
      c.style.height = `${r.height}px`;
      view.current = makeView(r.width, r.height, dpr);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 그리기·진행
  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (ts: number) => {
      const dt = Math.min(0.1, Math.max(0, (ts - last) / 1000));
      last = ts;
      const r = runRef.current;
      if (runningRef.current) {
        acc += dt;
        let n = 0;
        while (acc >= STEP && n < 6) {
          step(r, STEP);
          acc -= STEP;
          n++;
        }
        if (n === 6) acc = 0;
      } else acc = 0;
      if (view.current) render(ctx, r, view.current, ts / 1000);
      cb.current.onFrame();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // 손가락
  const down = useRef(false);
  const move = (e: React.PointerEvent, first: boolean) => {
    const v = view.current;
    if (!v) return;
    const rect = canvas.current!.getBoundingClientRect();
    const w = toWorld(v, e.clientX - rect.left, e.clientY - rect.top - (e.pointerType === 'mouse' ? 0 : FINGER_OFFSET));
    const r = runRef.current;
    const ox = r.tx;
    const oy = r.ty;
    setTarget(r, w.x, w.y);
    if (!first) cb.current.onDrag?.(Math.hypot(r.tx - ox, r.ty - oy));
  };

  return (
    <div className="field" ref={wrap} data-tut="field">
      <canvas
        ref={canvas}
        aria-label="장독대 마당. 끌어서 도깨비불을 옮겨요"
        role="img"
        onPointerDown={(e) => {
          down.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          cb.current.onTouch?.();
          move(e, false);
        }}
        onPointerMove={(e) => {
          if (down.current) move(e, false);
        }}
        onPointerUp={() => {
          down.current = false;
        }}
        onPointerCancel={() => {
          down.current = false;
        }}
      />
    </div>
  );
}
