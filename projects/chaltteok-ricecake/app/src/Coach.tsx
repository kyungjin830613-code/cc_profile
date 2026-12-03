// 처음 안내 화면: 주변을 어둡게 하고 할 일만 밝게 비춘 뒤, 손가락으로 가리킨다.
// 밝은 구멍 안은 그대로 누를 수 있고, 어두운 부분은 눌러도 아무 일도 없다.
import { useEffect, useLayoutEffect, useState } from 'react';
import { TUT_AUTO_NEED, TUT_STEPS, TUT_TAPS, type TutProgress } from './lib/tutorial';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;

function measure(target: string): Rect | null {
  const el = document.querySelector(`[data-tut="${target}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
}

const same = (a: Rect | null, b: Rect | null) =>
  a === b || (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5);

export function Coach({ progress, showNext, onNext, onSkip }: { progress: TutProgress; showNext: boolean; onNext: () => void; onSkip: () => void }) {
  const step = TUT_STEPS[progress.step];
  const [rect, setRect] = useState<Rect | null>(null);
  const [vh, setVh] = useState(() => window.innerHeight);

  // 비출 곳을 화면에 보이게 굴리고, 위치를 계속 따라간다(목록이 늘거나 화면이 돌아도)
  useLayoutEffect(() => {
    if (!step) return;
    document.querySelector(`[data-tut="${step.target}"]`)?.scrollIntoView({ block: 'nearest' });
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
  const below = r.top + r.height / 2 < vh * 0.45;
  const counter = step.id === 'tap' ? `${progress.count}/${TUT_TAPS}` : step.id === 'auto' && !showNext ? `자동 판매 ${Math.min(progress.count, TUT_AUTO_NEED)}/${TUT_AUTO_NEED}` : '';
  const pointerX = r.left + r.width / 2;
  const pointerY = r.top + r.height * (step.id === 'order' ? 0.6 : 0.62);

  return (
    <div className="coach" role="dialog" aria-modal="false" aria-labelledby="coach-title">
      {/* 어두운 네 조각(구멍 바깥만 막는다) */}
      <div className="dim" style={{ top: 0, left: 0, right: 0, height: Math.max(0, r.top) }} />
      <div className="dim" style={{ top: r.top + r.height, left: 0, right: 0, bottom: 0 }} />
      <div className="dim" style={{ top: r.top, left: 0, width: Math.max(0, r.left), height: r.height }} />
      <div className="dim" style={{ top: r.top, left: r.left + r.width, right: 0, height: r.height }} />
      {rect && <div className="spot" style={{ top: r.top, left: r.left, width: r.width, height: r.height }} />}
      {rect && !showNext && step.id !== 'goal' && (
        <div className={`finger${step.id === 'auto' ? ' still' : ''}`} style={{ left: step.id === 'order' ? r.left + r.width * 0.68 : pointerX, top: pointerY }} aria-hidden>
          👆
        </div>
      )}
      <div className={`coach-card ${below ? 'below' : 'above'}`} style={below ? { top: Math.min(vh - 220, r.top + r.height + 14) } : { bottom: Math.max(12, vh - r.top + 14) }}>
        <p className="coach-step">
          따라 하기 {progress.step + 1}/{TUT_STEPS.length}
          {counter && <span className="coach-count"> · {counter}</span>}
        </p>
        <h2 id="coach-title">{step.title}</h2>
        <p>{step.body}</p>
        <div className="coach-actions">
          <button className="coach-skip" type="button" onClick={onSkip}>
            {progress.replay ? '그만 보기' : '건너뛰기'}
          </button>
          {showNext && (
            <button className="primary coach-next" type="button" onClick={onNext} autoFocus>
              {step.button ?? '다음'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
