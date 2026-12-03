// 처음 안내 화면: 주변을 어둡게 하고 할 일만 밝게 비춘 뒤, 손가락으로 가리킨다.
// 밝은 구멍 안은 그대로 누르고 끌 수 있고, 어두운 부분은 눌러도 아무 일도 없다. (찰떡 떡집 Coach와 같은 방식)
import { useEffect, useLayoutEffect, useState } from 'react';
import { TUT_ENEMIES, TUT_STEPS, type TutProgress } from './lib/tutorial';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 6;

function measure(target: string): Rect | null {
  const el = document.querySelector(`[data-tut="${target}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
}

const same = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5);

export function Coach({ progress, onNext, onSkip }: { progress: TutProgress; onNext: () => void; onSkip: () => void }) {
  const step = TUT_STEPS[progress.step];
  const [rect, setRect] = useState<Rect | null>(null);
  const [vh, setVh] = useState(() => window.innerHeight);

  useLayoutEffect(() => {
    if (!step) return;
    let raf = 0;
    let last: Rect | null = null;
    const loop = () => {
      const r = measure(step.target);
      if (!same(r, last)) {
        last = r;
        setRect(r);
      }
      setVh(window.innerHeight);
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [step]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  if (!step) return null;
  const r = rect ?? { top: vh / 2, left: 0, width: 0, height: 0 };
  const field = step.target === 'field';
  // 마당을 비출 때는 아래쪽 장독대가 가려지지 않게 안내 카드를 위에 띄운다
  const cardTop = field ? r.top + 8 : r.top + r.height / 2 < vh * 0.45 ? Math.min(vh - 230, r.top + r.height + 12) : null;
  const counter = step.id === 'clean' ? `${progress.count}/${TUT_ENEMIES}` : '';

  return (
    <div className={`coach${field ? ' coach-field' : ''}`} role="dialog" aria-modal="false" aria-labelledby="coach-title">
      {!field && (
        <>
          <div className="dim" style={{ top: 0, left: 0, right: 0, height: Math.max(0, r.top) }} />
          <div className="dim" style={{ top: r.top + r.height, left: 0, right: 0, bottom: 0 }} />
          <div className="dim" style={{ top: r.top, left: 0, width: Math.max(0, r.left), height: r.height }} />
          <div className="dim" style={{ top: r.top, left: r.left + r.width, right: 0, height: r.height }} />
          {rect && <div className="spot" style={{ top: r.top, left: r.left, width: r.width, height: r.height }} />}
        </>
      )}
      {field && rect && <div className="dim" style={{ top: 0, left: 0, right: 0, height: Math.max(0, r.top) }} />}
      {rect && step.id === 'drag' && (
        <div className="finger swipe" style={{ left: r.left + r.width / 2, top: r.top + r.height * 0.55 }} aria-hidden>
          <svg width="44" height="44" viewBox="0 0 24 24">
            <path d="M9 11V5a1.5 1.5 0 0 1 3 0v5h.5V8.5a1.5 1.5 0 0 1 3 0V10h.5V9.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L4.6 14a1.5 1.5 0 0 1 2.5-1.6L9 14z" fill="#fff" stroke="#1d1b3a" strokeWidth="1.2" />
          </svg>
        </div>
      )}
      <div className={`coach-card${field ? ' compact' : ''}`} style={cardTop !== null ? { top: cardTop } : { bottom: Math.max(12, vh - r.top + 12) }}>
        <p className="coach-step">
          따라 하기 {progress.step + 1}/{TUT_STEPS.length}
          {counter && <span className="coach-count"> · {counter}</span>}
        </p>
        <h2 id="coach-title">{step.title}</h2>
        <p>{step.body}</p>
        <div className="coach-actions">
          <button className="coach-skip" type="button" onClick={onSkip}>
            건너뛰기
          </button>
          {step.button && (
            <button className="primary coach-next" type="button" onClick={onNext} autoFocus>
              {step.button}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
