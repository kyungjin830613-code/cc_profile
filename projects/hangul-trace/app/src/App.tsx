import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import { analyze, drawGlyph, drawGrid, drawInk } from './lib/draw';
import { COLORS, SETS, STROKE_MAX, VERDICT_TEXT, addPoint, doneCount, itemKey, markDone, nextTodo, restore, serialize, setOf, stepIdx, type Data, type SetId, type Stroke, type Verdict } from './lib/trace';
import { haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'hangeul-ttarasseugi.v1';
type Screen = 'pad' | 'all';

function useDark(): boolean {
  const { colorScheme } = useAppearance();
  const [sys, setSys] = useState(() => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const on = () => setSys(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return inToss() ? colorScheme === 'dark' : sys || colorScheme === 'dark';
}

export default function App() {
  const dark = useDark();
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const area = box.current?.firstElementChild as HTMLElement | null;
    if (!area) return;
    const root = document.documentElement.style;
    for (const name of Array.from(area.style)) if (name.startsWith('--')) root.setProperty(name, area.style.getPropertyValue(name));
  }, [dark]);
  return (
    <div ref={box}>
      <ColorSchemeArea theme={dark ? 'dark' : 'light'}>
        <Main dark={dark} />
      </ColorSchemeArea>
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [screen, setScreen] = useState<Screen>('pad');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [wipeAsk, setWipeAsk] = useState(false);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = restore(raw);
      setData(r.data);
      if (r.broken) setToast('저장된 기록을 읽지 못해 처음부터 시작했어요');
    });
  }, []);
  useEffect(() => {
    if (data) saveItem(STORE_KEY, serialize(data));
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  const patch = useCallback((p: Partial<Data>) => setData((d) => (d ? { ...d, ...p } : d)), []);

  useBackNav(screen === 'all', () => {
    setScreen('pad');
    return false;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;
  const set = setOf(data.set);
  const item = set.items[data.idx];
  const go = (setId: SetId, idx: number) => {
    patch({ set: setId, idx });
    setStrokes([]);
    setVerdict(null);
  };
  const check = () => {
    const v = analyze(item.ch, strokes);
    setVerdict(v);
    if (v === 'good') {
      patch({ done: markDone(data.done, itemKey(data.set, data.idx)) });
      haptic('success');
    } else haptic('tickWeak');
  };
  const color = COLORS.find((c) => c.id === data.color)?.hex ?? COLORS[0].hex;

  // ───────── 모아 보기 ─────────
  if (screen === 'all')
    return (
      <main className="page">
        <div className="top">
          <h1>써 본 글자</h1>
        </div>
        {SETS.map((s) => (
          <section key={s.id} className="card">
            <div className="row-between">
              <h2>{s.name}</h2>
              <span className="count">
                {doneCount(data.done, s.id)}/{s.items.length}
              </span>
            </div>
            <div className="all-grid">
              {s.items.map((it, i) => {
                const n = data.done[itemKey(s.id, i)] ?? 0;
                return (
                  <button
                    key={i}
                    type="button"
                    className={`all-cell ${n ? 'done' : ''}`}
                    aria-label={`${it.ch}${it.word ? `(${it.word})` : ''} ${n ? `${n}번 썼어요` : '아직 안 썼어요'}`}
                    onClick={() => {
                      go(s.id, i);
                      setScreen('pad');
                    }}
                  >
                    <b>{it.ch}</b>
                    <small>{n ? `${n}번` : ' '}</small>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        <div className="center">
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              if (!wipeAsk) {
                setWipeAsk(true);
                return;
              }
              patch({ done: {} });
              setWipeAsk(false);
              setToast('써 본 기록을 지웠어요');
            }}
          >
            {wipeAsk ? '한 번 더 누르면 기록이 지워져요' : '써 본 기록 지우기'}
          </button>
        </div>
        <p className="foot">기록은 이 휴대폰에만 저장돼요. 점수나 순위는 없어요.</p>
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </main>
    );

  // ───────── 따라 쓰기 ─────────
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>한글 따라쓰기</h1>
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setWipeAsk(false);
            setScreen('all');
          }}
        >
          써 본 글자
        </button>
      </div>
      <div className="seg pad-x">
        <SegmentedControl value={data.set} onChange={(v: string) => go(v as SetId, 0)}>
          {SETS.map((s) => (
            <SegmentedControl.Item key={s.id} value={s.id}>
              {s.name}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>
      <div className="strip" role="list" aria-label={`${set.name} 글자`}>
        {set.items.map((it, i) => (
          <button key={i} type="button" role="listitem" aria-current={i === data.idx} className={`chip ${i === data.idx ? 'on' : ''} ${data.done[itemKey(data.set, i)] ? 'done' : ''}`} aria-label={`${it.ch}${data.done[itemKey(data.set, i)] ? ' 써 봤어요' : ''}`} onClick={() => go(data.set, i)}>
            {it.ch}
          </button>
        ))}
      </div>
      <p className="progress pad-x">
        {set.name} {set.items.length}개 중 <b>{doneCount(data.done, data.set)}개</b> 써 봤어요
      </p>
      {item.word && (
        <p className="word pad-x" aria-label={`낱말 ${item.word}, ${item.ch} 쓰기`}>
          {[...item.word].map((c, i) => (
            <span key={i} className={i === item.pos ? 'now' : ''}>
              {c}
            </span>
          ))}
        </p>
      )}
      <Pad ch={item.ch} guide={data.guide} color={color} dark={dark} strokes={strokes} onStrokes={(s) => { setStrokes(s); setVerdict(null); }} />
      <div className="pad-tools">
        <button type="button" className="tool icon" aria-label="앞 글자로" onClick={() => go(data.set, stepIdx(data.set, data.idx, -1))}>
          ‹
        </button>
        <button type="button" className="tool" disabled={!strokes.length} onClick={() => { setStrokes((s) => s.slice(0, -1)); setVerdict(null); }}>
          한 획 지우기
        </button>
        <button type="button" className="tool" disabled={!strokes.length} onClick={() => { setStrokes([]); setVerdict(null); }}>
          모두 지우기
        </button>
        <button type="button" className="tool icon" aria-label="뒤 글자로" onClick={() => go(data.set, stepIdx(data.set, data.idx, 1))}>
          ›
        </button>
      </div>
      {verdict && (
        <p className={`verdict ${verdict}`} role="status">
          {VERDICT_TEXT[verdict]}
        </p>
      )}
      <section className="card">
        <p className="row-label">크레용 색</p>
        <div className="swatches" role="radiogroup" aria-label="크레용 색">
          {COLORS.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={data.color === c.id} aria-label={c.name} className={`swatch ${data.color === c.id ? 'on' : ''}`} onClick={() => patch({ color: c.id })}>
              <span style={{ background: c.hex }} />
            </button>
          ))}
        </div>
        <div className="row-between">
          <span className="row-label">
            연한 글자 보이기
            <small>끄면 보지 않고 써 봐요</small>
          </span>
          <Switch on={data.guide} onChange={(guide) => patch({ guide })} label="연한 글자 보이기" />
        </div>
      </section>
      <p className="foot">
        아이와 함께 손가락으로 따라 써 보세요. 쓰는 순서(획순)는 알려 주지 않아요.
        <br />
        기록은 이 휴대폰에만 저장되고, 점수나 순위는 없어요.
      </p>
      <div className="cta fixed">
        {verdict === 'good' ? (
          <Button display="block" size="xlarge" onClick={() => go(data.set, nextTodo(data.done, data.set, data.idx))}>
            다음 글자
          </Button>
        ) : (
          <Button display="block" size="xlarge" disabled={!strokes.length} onClick={check}>
            다 썼어요
          </Button>
        )}
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}

function Pad({ ch, guide, color, dark, strokes, onStrokes }: { ch: string; guide: boolean; color: string; dark: boolean; strokes: Stroke[]; onStrokes: (s: Stroke[]) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const [s, setS] = useState(0);
  const live = useRef<Stroke | null>(null);
  const [, force] = useState(0);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const read = () => setS(Math.round(el.clientWidth));
    read();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  const prep = (c: HTMLCanvasElement | null) => {
    if (!c || !s) return null;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (c.width !== Math.round(s * dpr)) {
      c.width = Math.round(s * dpr);
      c.height = Math.round(s * dpr);
    }
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, s, s);
    return ctx;
  };
  useEffect(() => {
    const ctx = prep(back.current);
    if (!ctx) return;
    drawGrid(ctx, s, dark ? '#5b4a46' : '#e3b3aa');
    if (guide) drawGlyph(ctx, ch, s, dark ? '#4a4642' : '#dedad2');
  });
  useEffect(() => {
    const ctx = prep(front.current);
    if (!ctx) return;
    drawInk(ctx, live.current ? [...strokes, live.current] : strokes, s, color);
  });

  const at = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const end = () => {
    if (!live.current) return;
    const st = live.current;
    live.current = null;
    onStrokes([...strokes, st].slice(-STROKE_MAX));
  };

  return (
    <div ref={wrap} className="pad" style={{ height: s || undefined }}>
      <canvas ref={back} className="pad-c" aria-hidden="true" style={{ width: s, height: s }} />
      <canvas
        ref={front}
        className="pad-c ink"
        role="img"
        aria-label={`'${ch}' 따라 쓰는 칸${strokes.length ? `, ${strokes.length}획 썼어요` : ''}`}
        style={{ width: s, height: s }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          live.current = addPoint([], at(e));
          force((n) => n + 1);
        }}
        onPointerMove={(e) => {
          if (!live.current) return;
          live.current = addPoint(live.current, at(e));
          force((n) => n + 1);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={end}
      />
    </div>
  );
}
