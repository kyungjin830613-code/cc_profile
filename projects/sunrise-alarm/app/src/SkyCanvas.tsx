// 하늘 장면 canvas. 'live'는 지금 해 고도로 천천히(30fps 상한) 별·물비늘만 움직이고,
// 'rise'는 해가 수평선 위로 떠오르는 연출(감속 곡선)을 한 번 재생한다.
// 화면이 숨거나(다른 앱) 카드가 화면 밖으로 스크롤되면 rAF를 멈추고, 움직임 줄이기 설정이면 한 장만 그린다.
import { useEffect, useRef } from 'react';
import { SkyScene } from './lib/scene';
import { cssSky, easeOutCubic } from './lib/sky';
import type { SpotKind } from './lib/spots';

type Stats = { frames: number; loops: number; paused: boolean; lastAlt: number };
declare global {
  interface Window {
    __skyStats?: Stats;
  }
}
const stats: Stats = { frames: 0, loops: 0, paused: false, lastAlt: 0 };
if (typeof window !== 'undefined') window.__skyStats = stats;

export type Rise = { from: number; to: number; ms: number; key: number };

type Props = {
  kind: SpotKind;
  /** live: 그릴 때마다 부르는 지금 고도 */
  getAlt?: () => number;
  /** still/첫 장면 고도 */
  alt?: number;
  evening?: boolean;
  rise?: Rise | null;
  reduced: boolean;
  className?: string;
  label: string;
  onRiseFrame?: (p: number, pt: { x: number; y: number }) => void;
  onRiseDone?: () => void;
};

export function SkyCanvas({ kind, getAlt, alt = 0, evening, rise, reduced, className = '', label, onRiseFrame, onRiseDone }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SkyScene | null>(null);
  const props = useRef({ getAlt, alt, evening, rise, reduced, onRiseFrame, onRiseDone });
  useEffect(() => {
    props.current = { getAlt, alt, evening, rise, reduced, onRiseFrame, onRiseDone };
  });
  const kickRef = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const scene = new SkyScene(canvas, kind);
    sceneRef.current = scene;
    let raf = 0;
    let running = false;
    let onScreen = true;
    let last = 0;
    let riseStart = -1;
    let riseKey = -1;
    let riseDone = false;
    const t0 = performance.now();

    const curAlt = (now: number): { a: number; p: number } => {
      const P = props.current;
      if (P.rise) {
        if (P.rise.key !== riseKey) {
          riseKey = P.rise.key;
          riseStart = now;
          riseDone = false;
        }
        const p = P.reduced ? 1 : Math.min(1, (now - riseStart) / P.rise.ms);
        return { a: P.rise.from + (P.rise.to - P.rise.from) * easeOutCubic(p), p };
      }
      return { a: P.getAlt ? P.getAlt() : P.alt, p: 1 };
    };
    const paint = (now: number) => {
      const P = props.current;
      const { a, p } = curAlt(now);
      scene.draw({ alt: a, t: P.reduced ? 0 : (now - t0) / 1000, evening: P.evening });
      stats.frames++;
      stats.lastAlt = a;
      if (P.rise) {
        P.onRiseFrame?.(p, scene.sunPoint(a));
        if (p >= 1 && !riseDone) {
          riseDone = true;
          P.onRiseDone?.();
        }
      }
      return p;
    };
    const wantLoop = () => {
      const P = props.current;
      if (document.visibilityState !== 'visible' || !onScreen) return false;
      if (P.reduced) return false;
      return true;
    };
    const frame = (now: number) => {
      raf = 0;
      if (!wantLoop()) {
        stop();
        return;
      }
      const P = props.current;
      const rising = !!P.rise && !riseDone;
      // 떠오르는 중엔 매 프레임, 평소엔 30fps 상한(배터리)
      if (rising || now - last >= 32) {
        last = now;
        paint(now);
      }
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running || !wantLoop()) return;
      running = true;
      stats.loops++;
      stats.paused = false;
      raf = requestAnimationFrame(frame);
    };
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (running) {
        running = false;
        stats.loops--;
      }
      stats.paused = stats.loops === 0;
    }
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      scene.resize(r.width, r.height, window.devicePixelRatio || 1);
      paint(performance.now());
    };
    kickRef.current = () => {
      if (wantLoop()) start();
      else paint(performance.now());
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver((es) => {
      onScreen = es.some((e) => e.isIntersecting);
      if (onScreen) start();
      else stop();
    });
    io.observe(canvas);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        paint(performance.now());
        start();
      } else stop();
    };
    document.addEventListener('visibilitychange', onVis);
    // 움직임 줄이기: 1분마다 한 장(지금 고도 반영)
    const still = setInterval(() => {
      if (props.current.reduced && document.visibilityState === 'visible') paint(performance.now());
    }, 60_000);
    start();
    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      clearInterval(still);
      document.removeEventListener('visibilitychange', onVis);
      sceneRef.current = null;
    };
  }, [kind]);

  // 새 연출·고도·설정이 오면 다시 그리기/루프 시작
  useEffect(() => {
    kickRef.current();
  }, [rise?.key, alt, reduced, evening]);

  return <canvas ref={ref} className={`sky-canvas ${className}`} style={{ background: cssSky(alt, evening) }} role="img" aria-label={label} />;
}
