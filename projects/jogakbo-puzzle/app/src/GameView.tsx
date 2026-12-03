// 게임 화면: 보자기 판 + 조각 3개 + 끌어 놓기/눌러 놓기 + 바느질 효과.
// 손가락 움직임마다 React를 다시 그리지 않도록, 떠 있는 조각은 ref로 직접 옮기고
// 판 미리보기(ghost)는 '목표 칸이 바뀔 때만' 상태를 바꾼다. 판 칸 64개는 memo로 따로 그린다.
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent } from 'react';
import { canPlace, fitsAnywhere, previewLines, SIZE } from './lib/board';
import type { GameState, PlaceResult } from './lib/game';
import { pieceById, type PieceShape } from './lib/pieces';

export type Ghost = { slot: number; r: number; c: number; valid: boolean; rows: number[]; cols: number[] };

const fabricClass = (v: number) => `fab f${v}`;

/** 조각 그림(트레이·떠 있는 조각·안내 그림) */
export function PieceView({ piece, color, cell, gap, style, className }: { piece: PieceShape; color: number; cell: number; gap: number; style?: CSSProperties; className?: string }) {
  return (
    <div
      className={`piece ${className ?? ''}`}
      style={{ ...style, gridTemplateColumns: `repeat(${piece.cols}, ${cell}px)`, gridTemplateRows: `repeat(${piece.rows}, ${cell}px)`, gap }}
      aria-hidden="true"
    >
      {piece.cells.map(([r, c]) => (
        <span key={`${r}-${c}`} className={fabricClass(color)} style={{ gridRow: r + 1, gridColumn: c + 1 }} />
      ))}
    </div>
  );
}

const BoardCells = memo(function BoardCells({ board, fresh }: { board: readonly number[]; fresh: ReadonlySet<number> }) {
  return (
    <>
      {board.map((v, i) => (
        <span key={i} className={v ? `${fabricClass(v)}${fresh.has(i) ? ' pop' : ''}` : 'hole'} data-i={i} />
      ))}
    </>
  );
});

function GhostLayer({ ghost, piece, color }: { ghost: Ghost | null; piece: PieceShape | null; color: number }) {
  if (!ghost || !piece) return null;
  return (
    <div className="layer" aria-hidden="true">
      {ghost.valid &&
        ghost.rows.map((r) => <span key={`r${r}`} className="hint-line" style={{ gridRow: r + 1, gridColumn: '1 / -1' }} />)}
      {ghost.valid &&
        ghost.cols.map((c) => <span key={`c${c}`} className="hint-line" style={{ gridColumn: c + 1, gridRow: '1 / -1' }} />)}
      {piece.cells.map(([dr, dc]) => (
        <span
          key={`${dr}-${dc}`}
          className={ghost.valid ? `drop-ghost ${fabricClass(color)}` : 'drop-ghost bad'}
          style={{ gridRow: ghost.r + dr + 1, gridColumn: ghost.c + dc + 1 }}
        />
      ))}
    </div>
  );
}

export type Fx = { id: number; res: PlaceResult };

function FxLayer({ fx, reduced }: { fx: Fx | null; reduced: boolean }) {
  if (!fx || fx.res.cleared.length === 0) return null;
  const { rows, cols, cleared } = fx.res;
  return (
    <div className="layer fx" key={fx.id} aria-hidden="true">
      {cleared.map(({ i, color }) => {
        const r = Math.floor(i / SIZE);
        const c = i % SIZE;
        const delay = reduced ? 0 : (rows.includes(r) ? c : r) * 28;
        return <span key={i} className={`${fabricClass(color)} unstitch`} style={{ gridRow: r + 1, gridColumn: c + 1, animationDelay: `${delay}ms` }} />;
      })}
      {rows.map((r) => (
        <span key={`r${r}`} className="stitch h" style={{ gridRow: r + 1, gridColumn: '1 / -1' }} />
      ))}
      {cols.map((c) => (
        <span key={`c${c}`} className="stitch v" style={{ gridColumn: c + 1, gridRow: '1 / -1' }} />
      ))}
    </div>
  );
}

interface Props {
  game: GameState;
  size: number;
  disabled: boolean;
  reduced: boolean;
  onPlace: (slot: number, r: number, c: number) => PlaceResult | null;
  onInvalid: (msg: string) => void;
}

interface DragInfo {
  slot: number;
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
  /** 판 첫 칸 왼쪽 위(px)와 칸 간격 */
  ox: number;
  oy: number;
  pitch: number;
  boardRect: DOMRect;
  x: number;
  y: number;
  raf: number;
  key: string;
}

const DRAG_START = 6;

export function GameView({ game, size, disabled, reduced, onPlace, onInvalid }: Props) {
  const gap = Math.max(2, Math.round(size / 110));
  const pad = Math.round(size * 0.03);
  const cell = (size - pad * 2 - gap * 7) / 8;
  const trayCell = Math.floor(Math.min(cell * 0.55, (size / 3 - 12) / 5.2));
  const lift = Math.max(44, Math.round(cell * 1.1));

  const boardRef = useRef<HTMLDivElement>(null);
  const floatRef = useRef<HTMLDivElement>(null);
  const drag = useRef<DragInfo | null>(null);
  const [dragSlot, setDragSlot] = useState<number | null>(null);
  const [picked, setSelected] = useState<number | null>(null);
  // 고른 조각이 사라졌거나(놓음·새 판) 멈춤 중이면 고른 것 없음으로 본다
  const selected = picked !== null && game.tray[picked] && !disabled ? picked : null;
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [fx, setFx] = useState<Fx | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<number>>(new Set());
  const fxId = useRef(0);


  const setFloat = (d: DragInfo) => {
    const el = floatRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    el.style.transform = `translate3d(${d.x - w / 2}px, ${d.y - lift - h}px, 0)`;
  };

  const computeGhost = useCallback(
    (d: DragInfo): Ghost | null => {
      const t = game.tray[d.slot];
      if (!t) return null;
      const p = pieceById(t.id)!;
      const w = p.cols * d.pitch - gap;
      const h = p.rows * d.pitch - gap;
      const left = d.x - w / 2;
      const top = d.y - lift - h;
      const cx = left + w / 2;
      const cy = top + h / 2;
      const m = d.pitch * 0.6;
      const br = d.boardRect;
      if (cx < br.left - m || cx > br.right + m || cy < br.top - m || cy > br.bottom + m) return null;
      const c = Math.min(SIZE - p.cols, Math.max(0, Math.round((left - d.ox) / d.pitch)));
      const r = Math.min(SIZE - p.rows, Math.max(0, Math.round((top - d.oy) / d.pitch)));
      const valid = canPlace(game.board, p, r, c);
      const lines = valid ? previewLines(game.board, p, r, c) : { rows: [], cols: [] };
      return { slot: d.slot, r, c, valid, ...lines };
    },
    [game.board, game.tray, gap, lift],
  );

  const doPlace = (slot: number, r: number, c: number): boolean => {
    const res = onPlace(slot, r, c);
    if (!res) return false;
    setFresh(new Set(res.cells.filter((i) => !res.cleared.some((x) => x.i === i))));
    if (res.cleared.length > 0 || res.score.total > 0) {
      fxId.current += 1;
      setFx({ id: fxId.current, res });
    }
    setSelected(null);
    return true;
  };

  // 효과 지우기
  useEffect(() => {
    if (!fx) return;
    const t = setTimeout(() => setFx((f) => (f && f.id === fx.id ? null : f)), reduced ? 500 : 1100);
    return () => clearTimeout(t);
  }, [fx, reduced]);

  const measure = (): Pick<DragInfo, 'ox' | 'oy' | 'pitch' | 'boardRect'> | null => {
    const b = boardRef.current;
    if (!b) return null;
    const c0 = b.querySelector<HTMLElement>('[data-i="0"]');
    const c1 = b.querySelector<HTMLElement>('[data-i="1"]');
    if (!c0 || !c1) return null;
    const r0 = c0.getBoundingClientRect();
    const r1 = c1.getBoundingClientRect();
    return { ox: r0.left, oy: r0.top, pitch: r1.left - r0.left, boardRect: b.getBoundingClientRect() };
  };

  const onPointerDown = (slot: number) => (e: RPointerEvent<HTMLButtonElement>) => {
    if (disabled || !game.tray[slot] || game.over) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const m = measure();
    if (!m) return;
    drag.current = { slot, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, dragging: false, x: e.clientX, y: e.clientY, raf: 0, key: '', ...m };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* 일부 브라우저 */
    }
  };

  const onPointerMove = (e: RPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.dragging) {
      if (Math.hypot(d.x - d.startX, d.y - d.startY) < DRAG_START) return;
      d.dragging = true;
      setSelected(null);
      setDragSlot(d.slot);
    }
    if (d.raf) return;
    d.raf = requestAnimationFrame(() => {
      d.raf = 0;
      setFloat(d);
      const g = computeGhost(d);
      const key = g ? `${g.r},${g.c},${g.valid}` : '';
      if (key !== d.key) {
        d.key = key;
        setGhost(g);
      }
    });
  };

  const endDrag = (e: RPointerEvent<HTMLButtonElement>, cancel: boolean) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    if (d.raf) cancelAnimationFrame(d.raf);
    if (!d.dragging) {
      if (!cancel) setSelected((s) => (s === d.slot ? null : d.slot));
      return;
    }
    d.x = e.clientX;
    d.y = e.clientY;
    const g = cancel ? null : computeGhost(d);
    setDragSlot(null);
    setGhost(null);
    if (g && g.valid) doPlace(d.slot, g.r, g.c);
    else if (g && !cancel) onInvalid('여기엔 안 들어가요');
  };

  // 떠 있는 조각이 처음 그려질 때 자리 잡기
  useEffect(() => {
    if (dragSlot !== null && drag.current) setFloat(drag.current);
  });

  // 눌러서 놓기: 고른 조각의 첫 천 조각이 누른 칸에 오도록
  const onBoardClick = (e: RMouseEvent<HTMLDivElement>) => {
    if (disabled || selected === null) return;
    const t = game.tray[selected];
    if (!t) return;
    const m = measure();
    if (!m) return;
    const col = Math.floor((e.clientX - m.ox + gap / 2) / m.pitch);
    const row = Math.floor((e.clientY - m.oy + gap / 2) / m.pitch);
    if (row < 0 || col < 0 || row >= SIZE || col >= SIZE) return;
    const p = pieceById(t.id)!;
    const [ar, ac] = p.cells[0];
    if (!doPlace(selected, row - ar, col - ac)) onInvalid('여기엔 안 들어가요');
  };

  const dragPiece = dragSlot !== null && game.tray[dragSlot] ? game.tray[dragSlot] : null;
  const ghostPiece = ghost && game.tray[ghost.slot] ? pieceById(game.tray[ghost.slot]!.id)! : null;
  const boardStyle = useMemo(
    () => ({ width: size, height: size, padding: pad, gap, gridTemplateColumns: `repeat(8, ${cell}px)`, gridTemplateRows: `repeat(8, ${cell}px)` }) as CSSProperties,
    [size, pad, gap, cell],
  );
  const selPiece = selected !== null && game.tray[selected] ? pieceById(game.tray[selected]!.id) : null;

  return (
    <div className="play-area">
      <div className="board-wrap" style={{ width: size, height: size }}>
        <div
          ref={boardRef}
          className={`board${selected !== null ? ' selecting' : ''}`}
          style={boardStyle}
          onClick={onBoardClick}
          role="grid"
          aria-label={`보자기 판 8×8, 찬 칸 ${game.board.filter(Boolean).length}개${selPiece ? `. ${selPiece.name}을(를) 놓을 칸을 누르세요` : ''}`}
          data-testid="board"
        >
          <BoardCells board={game.board} fresh={fresh} />
        </div>
        <div className="board overlay" style={boardStyle}>
          <FxLayer fx={fx} reduced={reduced} />
          <GhostLayer ghost={ghost} piece={ghostPiece} color={ghost ? game.tray[ghost.slot]?.color ?? 1 : 1} />
        </div>
        {fx && fx.res.score.total > 0 && (
          <div className="gain" key={`g${fx.id}`} aria-hidden="true">
            +{fx.res.score.total}
            {fx.res.combo >= 2 && fx.res.cleared.length > 0 && <small>바느질 {fx.res.combo}연속!</small>}
            {fx.res.emptied && <small>빈 보자기 +100</small>}
          </div>
        )}
      </div>
      <p className="tray-hint" aria-live="polite">
        {selPiece ? '놓을 칸을 누르세요 · 조각의 맨 윗줄 첫 천이 그 칸에 놓여요' : '조각을 끌어다 놓거나, 눌러서 고른 뒤 칸을 누르세요'}
      </p>
      <div className="tray" style={{ height: trayCell * 5 + 16 }} data-testid="tray">
        {game.tray.map((t, slot) => {
          const p = t ? pieceById(t.id)! : null;
          const fits = p ? fitsAnywhere(game.board, p) : false;
          return (
            <button
              key={slot}
              type="button"
              className={`slot${selected === slot ? ' sel' : ''}${dragSlot === slot ? ' lifted' : ''}${p && !fits ? ' nofit' : ''}`}
              disabled={!p || disabled}
              aria-pressed={selected === slot}
              aria-label={p ? `${p.name}${fits ? '' : ', 놓을 곳 없음'}` : '빈 자리'}
              data-slot={slot}
              data-piece={t?.id ?? ''}
              onPointerDown={onPointerDown(slot)}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => endDrag(e, false)}
              onPointerCancel={(e) => endDrag(e, true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (p) setSelected((s) => (s === slot ? null : slot));
                }
              }}
            >
              {p && t && <PieceView piece={p} color={t.color} cell={trayCell} gap={Math.max(1, Math.round(gap / 2))} />}
            </button>
          );
        })}
      </div>
      {dragPiece && (
        <div ref={floatRef} className="float">
          <PieceView piece={pieceById(dragPiece.id)!} color={dragPiece.color} cell={cell} gap={gap} />
        </div>
      )}
    </div>
  );
}

