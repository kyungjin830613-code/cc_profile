// 사다리 그림: 위 이름을 누르면 색 줄이 내려가고, 다 내려가면 아래 결과가 열린다.
// 여러 이름을 빠르게 눌러도 각자 따로 내려간다(같은 이름은 한 번만). 움직임 줄이기 설정이면 바로 보여 준다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { trace, type Ladder } from './lib/ladder';
import { josa } from './lib/names';
import { PERSON_COLORS, reducedMotion } from './lib/look';

const ROW_H = 26;
const PAD = 14;
const MIN_COL = 48;

type St = 'run' | 'done';

/** 모두 열리면 적게 나온 결과(당번 등)를 받은 사람부터 보여 준다 */
function rareFirst(order: number[], labelOf: (i: number) => string): number[] {
  const cnt = new Map<string, number>();
  for (const i of order) cnt.set(labelOf(i), (cnt.get(labelOf(i)) ?? 0) + 1);
  return [...order].sort((a, b) => cnt.get(labelOf(a))! - cnt.get(labelOf(b))!);
}

export function LadderView({ ladder, names, labels, onReveal, onAllDone }: { ladder: Ladder; names: string[]; labels: string[]; onReveal: () => void; onAllDone: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(300);
  const [st, setSt] = useState<Record<number, St>>({});
  const [order, setOrder] = useState<number[]>([]); // 결과가 열린 순서
  const [focus, setFocus] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  const n = ladder.n;

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const on = () => setAvail(el.clientWidth);
    on();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(on);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 사다리가 바뀌면(다시 섞기) 진행 중인 줄을 모두 멈춘다
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    },
    [],
  );

  // 모두 열리면 한 번만 알린다
  const told = useRef(false);
  const allDone = order.length >= n;
  useEffect(() => {
    if (allDone && !told.current) {
      told.current = true;
      onAllDone();
    }
  }, [allDone, onAllDone]);

  const colW = Math.max(MIN_COL, Math.floor(avail / n));
  const W = colW * n;
  const H = PAD * 2 + ladder.rows * ROW_H;
  const x = (c: number) => colW * (c + 0.5);
  const y = (r: number) => (r < 0 ? 0 : r >= ladder.rows ? H : PAD + r * ROW_H + ROW_H / 2);
  const routes = names.slice(0, n).map((_, i) => {
    const t = trace(ladder, i);
    const pts = t.path.map(([c, r]) => [x(c), y(r)] as const);
    let len = 0;
    for (let k = 1; k < pts.length; k++) len += Math.abs(pts[k][0] - pts[k - 1][0]) + Math.abs(pts[k][1] - pts[k - 1][1]);
    return { end: t.end, d: pts.map(([a, b], k) => `${k ? 'L' : 'M'}${a} ${b}`).join(' '), ms: Math.round(Math.min(2400, Math.max(900, len * 2.2))) };
  });
  const endOwner = new Map(routes.map((r, i) => [r.end, i]));
  const doneCount = Object.values(st).filter((v) => v === 'done').length;

  const start = (cols: number[]) => {
    const quick = reducedMotion();
    const fresh = cols.filter((c) => !st[c]);
    if (!fresh.length) return;
    onReveal();
    setSt((s) => {
      const next = { ...s };
      for (const c of fresh) if (!next[c]) next[c] = quick ? 'done' : 'run';
      return next;
    });
    if (quick) {
      setOrder((o) => [...o, ...fresh.filter((c) => !o.includes(c))]);
      return;
    }
    for (const c of fresh) {
      const t = window.setTimeout(() => {
        setSt((s) => ({ ...s, [c]: 'done' }));
        setOrder((o) => (o.includes(c) ? o : [...o, c]));
      }, routes[c].ms);
      timers.current.push(t);
    }
  };

  const tap = (c: number) => {
    setFocus(c);
    start([c]);
  };

  return (
    <div className="ladder-box">
      <div className="ladder-scroll" ref={wrap} tabIndex={-1}>
        <div className="ladder" style={{ width: W }}>
          <div className="lad-row lad-names" style={{ gridTemplateColumns: `repeat(${n}, ${colW}px)` }}>
            {names.slice(0, n).map((nm, i) => (
              <button
                key={i}
                type="button"
                className={`lad-name ${st[i] ? 'on' : ''} ${focus === i ? 'focus' : ''}`}
                style={{ ['--pc' as string]: PERSON_COLORS[i % PERSON_COLORS.length] }}
                aria-label={st[i] === 'done' ? `${nm}: ${labels[ladder.bottom[routes[i].end]]}` : `${nm} 사다리 타기`}
                onClick={() => tap(i)}
              >
                <span>{nm}</span>
              </button>
            ))}
          </div>
          <svg className="lad-svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            {Array.from({ length: n }, (_, c) => (
              <line key={`v${c}`} x1={x(c)} y1={0} x2={x(c)} y2={H} className="rail" />
            ))}
            {ladder.rungs.map((row, r) => row.map((on, g) => (on ? <line key={`h${r}-${g}`} x1={x(g)} y1={y(r)} x2={x(g + 1)} y2={y(r)} className="rail" /> : null)))}
            {routes.map((rt, i) =>
              st[i] ? (
                <path
                  key={`p${i}`}
                  d={rt.d}
                  pathLength={1}
                  className={`route ${focus === i ? 'focus' : ''}`}
                  style={{ stroke: PERSON_COLORS[i % PERSON_COLORS.length], animationDuration: `${rt.ms}ms` }}
                />
              ) : null,
            )}
          </svg>
          <div className="lad-row lad-ends" style={{ gridTemplateColumns: `repeat(${n}, ${colW}px)` }}>
            {Array.from({ length: n }, (_, c) => {
              const owner = endOwner.get(c)!;
              const open = st[owner] === 'done';
              return (
                <span key={c} className={`lad-end ${open ? 'open' : ''}`} style={open ? { ['--pc' as string]: PERSON_COLORS[owner % PERSON_COLORS.length] } : undefined}>
                  {open ? labels[ladder.bottom[c]] : '?'}
                </span>
              );
            })}
          </div>
        </div>
      </div>
      {W > avail + 1 && <p className="hint center">옆으로 밀어서 모두 볼 수 있어요</p>}
      <div className="lad-actions">
        <button type="button" className="chip-btn strong" disabled={Object.keys(st).length >= n} onClick={() => start(Array.from({ length: n }, (_, i) => i))}>
          {doneCount >= n ? '모두 열렸어요' : '모두 공개'}
        </button>
      </div>
      {order.length > 0 && (
        <ul className="lad-list" aria-live="polite">
          {(allDone ? rareFirst(order, (i) => labels[ladder.bottom[routes[i].end]]) : order).map((i) => {
            const lb = labels[ladder.bottom[routes[i].end]];
            return (
              <li key={i} style={{ ['--pc' as string]: PERSON_COLORS[i % PERSON_COLORS.length] }}>
                <i aria-hidden="true" />
                <span>
                  <b className="nm">{names[i]}</b>
                  {josa(names[i], '은', '는')} <b className="lb">{lb}</b>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
