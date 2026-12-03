// 손으로 따라 하는 첫 안내. 화면을 어둡게 하고 할 곳만 밝게 뚫어(스포트라이트) 손가락으로 가리킨다.
// 직접 해 보는 차례(부르기·합치기)는 뚫린 곳만 눌리고, 보는 차례는 화면 아무 데나 누르면 넘어간다.
import { useEffect, useState } from 'react';
import { findPair, tutBlocked, tutIsAction, tutSummoned, TUT_STEPS, TUT_SUMMONS, type Tut } from './lib/tutorial';
import type { GameState } from './lib/game';

interface Props {
  tut: Tut;
  s: GameState;
  onNext: () => void;
  onSkip: () => void;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PAD = 6;
const R = 16;

function targetsOf(tut: Tut, s: GameState): string[] {
  switch (tut.step) {
    case 'summon':
      return ['[data-testid=summon]'];
    case 'merge': {
      const p = findPair(s.grid);
      return p ? [`[data-cell="${p[0]}"]`, `[data-cell="${p[1]}"]`] : ['.grid'];
    }
    case 'battle':
      return ['.enemy'];
    case 'mergeAll':
      return ['.merge-all'];
    case 'upgrade':
      return ['[data-tab=upgrade]'];
    case 'boss':
      return ['.stage-badge'];
  }
}

/** 가리킬 요소들의 위치를 매 프레임 잰다(글자·배치가 바뀌어도 따라가게) */
function useBoxes(selectors: string[]): { boxes: Box[]; vw: number; vh: number } {
  const key = selectors.join('|');
  const [st, setSt] = useState<{ boxes: Box[]; vw: number; vh: number; sig: string }>({ boxes: [], vw: 0, vh: 0, sig: '' });
  useEffect(() => {
    let raf = 0;
    const sels = key.split('|');
    const loop = () => {
      const boxes: Box[] = [];
      for (const q of sels) {
        const el = document.querySelector(q);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        boxes.push({ x: Math.round(r.left - PAD), y: Math.round(r.top - PAD), w: Math.round(r.width + PAD * 2), h: Math.round(r.height + PAD * 2) });
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const sig = `${vw}x${vh}:${boxes.map((b) => `${b.x},${b.y},${b.w},${b.h}`).join(';')}`;
      setSt((prev) => (prev.sig === sig ? prev : { boxes, vw, vh, sig }));
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [key]);
  return st;
}

function holePath({ x, y, w, h }: Box): string {
  const r = Math.min(R, w / 2, h / 2);
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

const center = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** 직접 그린 손가락(끝이 (14,3)) */
function Finger() {
  return (
    <svg className="tut-finger-svg" width="46" height="58" viewBox="0 0 46 58" aria-hidden="true">
      <path
        d="M14 3c3 0 5 2 5 5v16l3-.6c2.6-.5 4.4.6 5 2.6l.4 1.3 1.6-.4c2.6-.5 4.4.7 5 2.7l.4 1.2 1.5-.3c2.8-.4 4.7 1.2 5 3.6l.6 6.8c.4 5-1.2 9-4.6 12.2L35 56H17l-6.4-9.4c-1.6-2.4-4-5.4-6.2-7.6-2-2-1.8-5 .6-6.4 1.9-1.1 4.1-.6 5.6 1L9 33V8c0-3 2-5 5-5z"
        fill="#ffffff"
        stroke="#2a2160"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M19 24v8M27.4 27v6M34.4 30.5v4.5" stroke="#2a2160" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.55" />
    </svg>
  );
}

const TEXT: Record<Tut['step'], { title: string; sub: string; blocked?: string }> = {
  summon: { title: '눌러서 별 요정을 불러요', sub: '두 번 불러 봐요', blocked: '지금은 더 부를 수 없어요' },
  merge: { title: '같은 요정끼리 겹치면 커져요', sub: '한 요정을 끌어서 다른 요정 위에 놓아요', blocked: '지금은 합칠 짝이 없어요' },
  battle: { title: '요정들이 알아서 먹구름과 싸워요', sub: '이기면 별사탕!' },
  mergeAll: { title: '같은 요정을 한 번에 다 합쳐요', sub: '짝이 많을 때 눌러 봐요' },
  upgrade: { title: '강화에서 원정대를 더 세게 키워요', sub: '별사탕으로 힘과 벌이를 올려요' },
  boss: { title: '스테이지 10마다 보스가 나와요', sub: '30초 안에 큰 먹구름을 걷어 내요' },
};

export function Tutorial({ tut, s, onNext, onSkip }: Props) {
  const { boxes, vw, vh } = useBoxes(targetsOf(tut, s));
  const action = tutIsAction(tut.step);
  const blocked = tutBlocked(tut, s);
  const last = tut.step === 'boss';
  const idx = TUT_STEPS.indexOf(tut.step);
  const text = TEXT[tut.step];

  // 밝힐 곳 전체를 감싸는 상자(말풍선 위치 기준)
  const u = boxes.length
    ? boxes.reduce((a, b) => {
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
      })
    : null;
  const above = u ? u.y + u.h / 2 > vh * 0.5 : false;
  // 화면 맨 아래(탭)를 가리킬 땐 손가락을 뒤집어 위에서 내려 가리키고, 말풍선을 그만큼 더 띄운다
  const flip = u ? u.y + u.h / 2 > vh - 70 : false;
  const bubbleW = Math.min(340, vw - 32);
  const tailX = u ? Math.min(bubbleW - 28, Math.max(28, u.x + u.w / 2 - (vw - bubbleW) / 2)) : bubbleW / 2;
  const bubblePos: React.CSSProperties = u
    ? above
      ? { bottom: vh - u.y + (flip ? 56 : 18), width: bubbleW }
      : { top: u.y + u.h + 18, width: bubbleW }
    : { top: vh * 0.35, width: bubbleW };

  // 손가락: 합치기는 한 요정에서 다른 요정으로 끌고, 나머지는 가운데를 톡톡
  let finger: React.ReactNode = null;
  if (u && !(action && blocked)) {
    if (tut.step === 'merge' && boxes.length === 2) {
      const a = center(boxes[1]);
      const b = center(boxes[0]);
      finger = (
        <div className="tut-finger drag" style={{ left: a.x - 14, top: a.y - 3, ['--dx' as string]: `${b.x - a.x}px`, ['--dy' as string]: `${b.y - a.y}px` }}>
          <Finger />
        </div>
      );
    } else {
      const c = tut.step === 'battle' ? { x: u.x + u.w / 2, y: u.y + 18 } : center(u);
      finger = (
        <>
          <span className="tut-ripple" style={{ left: c.x, top: c.y }} />
          <div className={`tut-finger tap${flip ? ' flip' : ''}`} style={{ left: c.x - 14, top: c.y - 3 }}>
            <Finger />
          </div>
        </>
      );
    }
  }

  const fullPath = `M0 0H${vw}V${vh}H0Z`;
  return (
    <div className="tut" data-step={tut.step}>
      {vw > 0 && (
        <svg className="tut-dim" width={vw} height={vh} viewBox={`0 0 ${vw} ${vh}`} aria-hidden="true">
          <path d={fullPath + boxes.map(holePath).join('')} fillRule="evenodd" />
          {boxes.map((b, i) => (
            <path key={i} className="tut-ring" d={holePath(b)} />
          ))}
        </svg>
      )}
      {/* 보는 차례: 화면 아무 데나 누르면 다음(마지막은 '시작!' 버튼으로만) */}
      {!action && <div className="tut-catch" onClick={last ? undefined : onNext} />}
      {finger}
      <div className={`tut-bubble${above ? ' above' : ' below'}`} style={bubblePos} role="dialog" aria-live="polite" aria-label="게임 방법 안내" onClick={!action && !last ? onNext : undefined}>
        <span className="tut-tail" style={{ left: tailX }} aria-hidden="true" />
        <div className="tut-dots" aria-label={`${idx + 1}/${TUT_STEPS.length}`}>
          {TUT_STEPS.map((k, i) => (
            <i key={k} className={i < idx ? 'done' : i === idx ? 'on' : ''} />
          ))}
        </div>
        <p className="tut-title">{text.title}</p>
        <p className="tut-sub">
          {action && blocked
            ? text.blocked
            : tut.step === 'summon'
              ? `${text.sub} (${tutSummoned(tut, s)}/${TUT_SUMMONS})`
              : text.sub}
        </p>
        {last ? (
          <button type="button" className="primary tut-btn" onClick={onNext}>
            시작!
          </button>
        ) : (
          (!action || blocked) && (
            <button
              type="button"
              className="primary tut-btn"
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
            >
              다음
            </button>
          )
        )}
      </div>
      <button type="button" className="tut-skip" onClick={onSkip}>
        건너뛰기
      </button>
    </div>
  );
}
