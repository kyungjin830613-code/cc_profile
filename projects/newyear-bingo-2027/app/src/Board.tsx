// 빙고판 화면 조각: 칸 글자 자동 맞춤, 달성 도장, 빙고 줄 빛, 끌어서 자리 바꾸기.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { YEAR } from './lib/dates';
import { cellsInLines, completedLines, isFreeCell, type Board as BoardT, type Line, type Size } from './lib/bingo';
import { fitText, textUnit } from './lib/fit';

/** 칸 글자 크기 범위(px, 기본 글자 크기 16px 기준) */
const FONT: Record<Size, { max: number; min: number }> = { 3: { max: 18, min: 12 }, 4: { max: 15, min: 10 }, 5: { max: 13.5, min: 9 } };
const GAP: Record<Size, number> = { 3: 10, 4: 8, 5: 6 };
const LINE_HEIGHT: Record<Size, number> = { 3: 1.22, 4: 1.18, 5: 1.12 };

export type Mode = 'mark' | 'write' | 'swap';

type Props = {
  board: BoardT;
  mode: Mode;
  /** 자리 바꾸기에서 먼저 고른 칸 */
  picked?: number;
  /** 방금 도장 찍은 칸(찍히는 움직임) */
  popped?: number;
  /** 방금 완성된 줄(빛이 지나간다) */
  fresh?: Line[];
  onTap: (i: number) => void;
  onSwap?: (from: number, to: number) => void;
  label: string;
};

function cellLabel(b: BoardT, i: number): string {
  const n = i + 1;
  if (isFreeCell(b, i)) return `${n}번째 칸, 가운데 자유 칸(늘 달성)`;
  const c = b.cells[i];
  if (!c.text) return `${n}번째 칸, 비어 있음`;
  return `${n}번째 칸, ${c.text}${c.done ? ', 달성' : ''}`;
}

export function Stamp({ className = '' }: { className?: string }) {
  return (
    <svg className={`stamp ${className}`} viewBox="-50 -50 100 100" aria-hidden="true">
      <g transform="rotate(-10)">
        <circle r="42" fill="none" strokeWidth="6" />
        <circle r="34" fill="none" strokeWidth="2.5" />
        <path d="M-19 1 L-5 15 L21 -13" fill="none" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

export function BingoBoard({ board, mode, picked = -1, popped = -1, fresh = [], onTap, onSwap, label }: Props) {
  const n = board.size;
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [rem, setRem] = useState(16);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      setW(el.clientWidth);
      setRem(parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const gap = GAP[n];
  const cellPx = w > 0 ? (w - gap * (n - 1)) / n : 0;
  const pad = Math.max(3, Math.round(cellPx * (n === 5 ? 0.05 : n === 4 ? 0.06 : 0.08)));
  const LINE_H = LINE_HEIGHT[n];
  const fits = useMemo(() => {
    if (!cellPx) return board.cells.map(() => null);
    const scale = Math.min(1.35, rem / 16);
    const f = FONT[n];
    const max = f.max * scale;
    const min = Math.min(max, f.min * Math.min(scale, 1.1));
    const unit = textUnit();
    const inner = cellPx - pad * 2;
    return board.cells.map((c) => (c.text ? fitText(unit, c.text, inner, inner, { max, min, lineHeight: LINE_H }) : null));
  }, [board.cells, cellPx, pad, rem, n, LINE_H]);

  const lines = completedLines(board);
  const glow = cellsInLines(lines);
  const freshIds = new Set(fresh.map((l) => l.id));

  // 끌어서 자리 바꾸기(자리 바꾸기 모드에서만)
  const drag = useRef<{ from: number; x: number; y: number; on: boolean; id: number } | null>(null);
  const [ghost, setGhost] = useState<{ from: number; x: number; y: number; over: number } | null>(null);
  const suppressClick = useRef(false);
  const idxAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest('[data-idx]') as HTMLElement | null;
    return el && ref.current?.contains(el) ? Number(el.dataset.idx) : -1;
  };
  const onDown = (e: RPointerEvent, i: number) => {
    if (mode !== 'swap' || isFreeCell(board, i)) return;
    drag.current = { from: i, x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
  };
  useEffect(() => {
    if (mode !== 'swap') return;
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      if (!d.on && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) d.on = true;
      if (d.on) setGhost({ from: d.from, x: e.clientX, y: e.clientY, over: idxAt(e.clientX, e.clientY) });
    };
    const up = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.id) return;
      drag.current = null;
      setGhost(null);
      if (!d.on) return;
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      const to = idxAt(e.clientX, e.clientY);
      if (to >= 0 && to !== d.from) onSwap?.(d.from, to);
    };
    const cancel = () => {
      drag.current = null;
      setGhost(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  });

  const pos = (i: number) => {
    const r = Math.floor(i / n);
    const c = i % n;
    return { x: ((c + 0.5) / n) * 100, y: ((r + 0.5) / n) * 100 };
  };

  return (
    <div className={`board-wrap size-${n} mode-${mode}`}>
      <div ref={ref} className="board" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, gap }}>
        {board.cells.map((c, i) => {
          const free = isFreeCell(board, i);
          const f = fits[i];
          const cls = ['cell', free ? 'free' : c.text ? 'filled' : 'empty', c.done && !free ? 'done' : '', glow.has(i) && mode === 'mark' ? 'glow' : '', picked === i ? 'picked' : '', ghost && ghost.over === i && ghost.from !== i ? 'drop' : '', ghost && ghost.from === i ? 'lifted' : ''].filter(Boolean).join(' ');
          return (
            <button
              key={i}
              type="button"
              data-idx={i}
              className={cls}
              aria-label={cellLabel(board, i)}
              aria-pressed={mode === 'mark' && !free && c.text ? c.done : undefined}
              disabled={free}
              onPointerDown={(e) => onDown(e, i)}
              onClick={() => {
                if (suppressClick.current) return;
                if (!free) onTap(i);
              }}
              style={{ padding: pad }}
            >
              {free ? (
                <span className="free-in" aria-hidden="true">
                  <b>{YEAR}</b>
                  <small>자유 칸</small>
                </span>
              ) : f ? (
                <span className="cell-text" aria-hidden="true" style={{ fontSize: `${f.size}px`, lineHeight: LINE_H }}>
                  {f.lines.map((l, k) => (
                    <span key={k} className="ln">
                      {l}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="plus" aria-hidden="true" />
              )}
              {c.done && !free && mode !== 'swap' && <Stamp className={popped === i ? 'pop' : ''} />}
            </button>
          );
        })}
      </div>
      {mode === 'mark' && lines.length > 0 && (
        <svg className="lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {lines.map((l) => {
            const a = pos(l.cells[0]);
            const z = pos(l.cells[l.cells.length - 1]);
            const ext = 0.32 / n;
            const dx = (z.x - a.x) * ext;
            const dy = (z.y - a.y) * ext;
            return <line key={l.id} className={freshIds.has(l.id) ? 'fresh' : ''} x1={a.x - dx} y1={a.y - dy} x2={z.x + dx} y2={z.y + dy} pathLength={1} />;
          })}
        </svg>
      )}
      {ghost && board.cells[ghost.from] && (
        <div className="drag-ghost" style={{ left: ghost.x, top: ghost.y, width: cellPx, height: cellPx }} aria-hidden="true">
          {board.cells[ghost.from].text || ''}
        </div>
      )}
    </div>
  );
}

/** 안내·처음 화면용 작은 예시 판(글자 크기 고정) */
export function SampleBoard({ stamps = [], line = false }: { stamps?: number[]; line?: boolean }) {
  const texts = ['책 12권 읽기', '일출 보러 가기', '비상금 통장 만들기', '수영 배우기', '감사 일기 100일', '부모님과 단둘이 식사', '옷장 정리하기', '혼자 여행 떠나기', '자격증 하나 따기'];
  return (
    <div className="sample" aria-hidden="true">
      {texts.map((t, i) => (
        <span key={i} className={`s-cell${stamps.includes(i) ? ' done' : ''}`}>
          <span>{t}</span>
          {stamps.includes(i) && <Stamp />}
        </span>
      ))}
      {line && (
        <svg className="lines" viewBox="0 0 100 100" preserveAspectRatio="none">
          <line x1="8" y1="8" x2="92" y2="92" />
        </svg>
      )}
    </div>
  );
}
