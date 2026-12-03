// 5×3 요정 칸. 끌어다 놓기(같은 요정이면 합치기) 또는 두 칸 차례로 누르기.
import { useEffect, useRef, useState } from 'react';
import { COLS, MAX_TIER } from './lib/balance';
import { unitInfo } from './lib/units';
import { UnitSprite } from './Sprites';

interface Props {
  grid: number[];
  pops: Record<number, number>;
  newCell: number | null;
  /** 가만히 있을 때 살짝 알려 주는 합칠 짝 */
  hint?: readonly [number, number] | null;
  onDrop: (from: number, to: number) => void;
}

interface Drag {
  from: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  moved: boolean;
  over: number | null;
}

function cellAt(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest('[data-cell]');
  if (!el) return null;
  const n = Number(el.getAttribute('data-cell'));
  return Number.isInteger(n) ? n : null;
}

export function Grid({ grid, pops, newCell, hint, onDrop }: Props) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const selRef = useRef<number | null>(null);
  const gridRef = useRef(grid);
  const dropRef = useRef(onDrop);
  useEffect(() => {
    gridRef.current = grid;
    dropRef.current = onDrop;
  });
  // 고른 칸이 비면 선택 풀기
  const selValid = sel !== null && grid[sel] > 0 ? sel : null;

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const moved = d.moved || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8;
      const next = { ...d, x: e.clientX, y: e.clientY, moved, over: moved ? cellAt(e.clientX, e.clientY) : null };
      dragRef.current = next;
      setDrag(next);
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      setDrag(null);
      if (d.moved) {
        const to = cellAt(e.clientX, e.clientY);
        if (to !== null && to !== d.from) dropRef.current(d.from, to);
        selRef.current = null;
        setSel(null);
        return;
      }
      // 누르기: 첫 칸 고르기 → 둘째 칸에 놓기
      const g = gridRef.current;
      const cur = selRef.current;
      const prev = cur !== null && g[cur] > 0 ? cur : null;
      let next: number | null = null;
      if (prev === null) next = g[d.from] > 0 ? d.from : null;
      else if (prev !== d.from) dropRef.current(prev, d.from);
      selRef.current = next;
      setSel(next);
    };
    const cancel = () => {
      dragRef.current = null;
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, []);

  const down = (i: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (grid[i] === 0 && selValid === null) return;
    const d: Drag = { from: i, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, over: null };
    dragRef.current = d;
    setDrag(d);
  };

  const active = drag?.moved ? drag.from : selValid;
  const activeTier = active !== null ? grid[active] : 0;

  return (
    <div className="grid" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)` }} role="grid" aria-label="요정 칸">
      {grid.map((t, i) => {
        const mergeable = activeTier > 0 && i !== active && t === activeTier && t < MAX_TIER;
        const cls = [
          'cell',
          t === 0 ? 'empty' : '',
          i === active ? 'picked' : '',
          mergeable ? 'can-merge' : '',
          drag?.moved && drag.over === i && i !== drag.from ? 'over' : '',
          pops[i] ? 'pop-in' : '',
          newCell === i ? 'new-in' : '',
          hint && !drag && (hint[0] === i || hint[1] === i) ? 'hint-pulse' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={i}
            type="button"
            data-cell={i}
            data-tier={t}
            className={cls}
            aria-label={t ? `${t}단계 ${unitInfo(t).name}${i === active ? ', 골랐어요' : ''}` : '빈 칸'}
            onPointerDown={down(i)}
          >
            {t > 0 && (
              <span key={pops[i] ?? 0} className="cell-unit">
                <UnitSprite tier={t} size={46} />
                <span className="tier">{t}</span>
              </span>
            )}
          </button>
        );
      })}
      {drag?.moved && grid[drag.from] > 0 && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <UnitSprite tier={grid[drag.from]} size={56} />
        </div>
      )}
    </div>
  );
}
