// 전광판 그림: 미리 보기와 전체 화면이 같이 쓴다. 상자 크기를 재서 글자 크기·흐르기 시간을 정한다.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { bgHex, fitFont, fontPx, hexOf, scrollSec, type Data } from './lib/board';

const reduceMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function Board({ d, turn = false, placeholder = '' }: { d: Pick<Data, 'text' | 'color' | 'bg' | 'mode' | 'speed' | 'size' | 'blink' | 'dots'>; turn?: boolean; placeholder?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const span = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [unitW, setUnitW] = useState(0);
  const text = d.text.trim() ? d.text : placeholder;

  // 상자 크기
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    ro?.observe(el);
    window.addEventListener('resize', read);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', read);
    };
  }, []);

  const w = turn ? box.h : box.w;
  const h = turn ? box.w : box.h;
  // 세로 화면에서 글자가 너무 커지지 않게 폭으로도 제한
  const refH = Math.min(h, w * 0.9);
  const base = fontPx(d.size, refH);
  // 글자 폭은 글자 크기에 비례: 100px일 때의 폭을 재 두고 곱한다
  useLayoutEffect(() => {
    const el = span.current;
    if (!el) return;
    setUnitW(el.getBoundingClientRect().width / 100);
  }, [text]);
  const still = d.mode === 'still' || reduceMotion();
  const textW0 = unitW * base;
  const font = still ? fitFont(base, textW0, w, refH) : base;
  const textW = unitW * font;
  const dur = scrollSec(font, textW, w, d.speed);
  const color = hexOf(d.color);
  const bg = bgHex(d.bg);
  const cell = Math.max(4, Math.round(font / 11));
  const stage: CSSProperties = turn ? { width: box.h, height: box.w, left: (box.w - box.h) / 2, top: (box.h - box.w) / 2, transform: 'rotate(90deg)' } : { inset: 0 };
  const ready = box.w > 0 && unitW > 0;

  return (
    <div ref={wrap} className="board" style={{ background: bg }} role="img" aria-label={`전광판: ${text}`}>
      <span ref={span} className="measure" aria-hidden="true">
        {text}
      </span>
      <div className={`stage ${d.blink && !reduceMotion() ? 'blink' : ''}`} style={stage}>
        {ready && (
          <span
            key={`${text}|${font}|${w}|${d.speed}|${still}`}
            className={`led-text ${still ? 'still' : 'run'}`}
            style={{ color, fontSize: font, textShadow: d.dots ? `0 0 ${Math.round(font / 14)}px ${color}88` : 'none', ...(still ? {} : ({ '--from': `${w}px`, '--to': `${-textW}px`, animationDuration: `${dur}s` } as CSSProperties)) }}
          >
            {text}
          </span>
        )}
        {d.dots && <div className="dot-mask" style={{ backgroundImage: `radial-gradient(circle, transparent 0 42%, ${bg} 58%)`, backgroundSize: `${cell}px ${cell}px` }} />}
      </div>
    </div>
  );
}
