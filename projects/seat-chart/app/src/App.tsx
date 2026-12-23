import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import {
  COLS,
  NAMES_MAX,
  PLANS_MAX,
  PLAN_NAME_LEN,
  ROUND,
  ROWS,
  SAMPLE_NAMES,
  clearSeat,
  fillInOrder,
  keepKnown,
  layoutOf,
  namesToText,
  parseNames,
  place,
  removePlan,
  resizeGrid,
  resizeList,
  restore,
  roundPos,
  roundSeatPx,
  savePlan,
  seatCount,
  seatLabel,
  serialize,
  swap,
  toText,
  unseated,
  type Data,
  type Shape,
} from './lib/seats';
import { copyText, haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'jari-baechipyo.v1';
type Screen = 'board' | 'names' | 'plans';
type Sel = { t: 'name'; name: string } | { t: 'seat'; i: number } | null;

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
        <Main />
      </ColorSchemeArea>
    </div>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="row-between">
      <span className="row-label">{label}</span>
      <div className="stepper">
        <button type="button" className="step" aria-label={`${label} 줄이기`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <b aria-live="polite">{value}</b>
        <button type="button" className="step" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

/** 둥근 테이블 판: 폭을 재서 자리 크기를 정한다 */
function RoundWrap({ n, children }: { n: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW(el.clientWidth);
    read();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  return (
    <div ref={ref} className="round-wrap" style={{ '--seat': `${w ? roundSeatPx(w, n) : 48}px` } as CSSProperties}>
      {children}
    </div>
  );
}

function Main() {
  const [data, setData] = useState<Data | null>(null);
  const [screen, setScreen] = useState<Screen>('board');
  const [sel, setSel] = useState<Sel>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [title, setTitle] = useState('');
  const [askClear, setAskClear] = useState(false);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = restore(raw);
      setData(r.data);
      if (r.broken) setToast('저장된 배치를 읽지 못해 새로 시작했어요');
    });
  }, []);
  useEffect(() => {
    if (data) saveItem(STORE_KEY, serialize(data));
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);
  const patch = useCallback((p: Partial<Data>) => setData((d) => (d ? { ...d, ...p } : d)), []);

  useBackNav(screen !== 'board', () => {
    setScreen('board');
    return false;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;
  const toastEl = toast && (
    <div className="toast" role="status">
      {toast}
    </div>
  );

  // ───────── 이름 넣기 ─────────
  if (screen === 'names') {
    const parsed = parseNames(draft);
    return (
      <main className="page has-cta">
        <div className="top">
          <h1>이름 넣기</h1>
        </div>
        <section className="card">
          <label className="row-label" htmlFor="names">
            한 줄에 한 명씩, 또는 쉼표로 나눠 써 주세요
          </label>
          <textarea id="names" className="names-box" rows={9} value={draft} placeholder={'예:\n민준\n서연\n도윤'} onChange={(e) => setDraft(e.target.value)} />
          <div className="row-between">
            <span className="count">
              {parsed.length}명 / 최대 {NAMES_MAX}명
            </span>
            {!draft.trim() && (
              <button type="button" className="link-btn" onClick={() => setDraft(namesToText(SAMPLE_NAMES))}>
                예시 이름 넣기
              </button>
            )}
          </div>
          <p className="hint">이름은 10자까지예요. 같은 이름은 '민준(2)'처럼 구분해요. 목록에서 지운 이름은 자리에서도 빠져요.</p>
        </section>
        <div className="center">
          <button type="button" className="link-btn" onClick={() => setScreen('board')}>
            그만두기
          </button>
        </div>
        <div className="cta fixed">
          <Button
            display="block"
            size="xlarge"
            onClick={() => {
              patch({ names: parsed, seats: keepKnown(data.seats, parsed) });
              setSel(null);
              setScreen('board');
              setToast(`${parsed.length}명을 넣었어요`);
            }}
          >
            저장하기
          </Button>
        </div>
        {toastEl}
      </main>
    );
  }

  // ───────── 저장한 배치 ─────────
  if (screen === 'plans')
    return (
      <main className="page">
        <div className="top">
          <h1>저장한 배치</h1>
        </div>
        <section className="card">
          <label className="row-label" htmlFor="plan-title">
            지금 배치를 이름 붙여 저장
          </label>
          <TextField id="plan-title" variant="box" value={title} placeholder="예: 3월 1주 자리" onChange={(e) => setTitle([...e.target.value].slice(0, PLAN_NAME_LEN).join(''))} />
          <Button
            display="block"
            size="large"
            onClick={() => {
              const t = title.trim() || `배치 ${data.plans.length + 1}`;
              patch({ plans: savePlan(data.plans, t, data) });
              setTitle('');
              setToast(`'${t}'을(를) 저장했어요`);
              haptic('success');
            }}
          >
            저장하기
          </Button>
          <p className="hint">최대 {PLANS_MAX}개까지 저장돼요. 같은 이름으로 저장하면 덮어써요.</p>
        </section>
        {data.plans.length === 0 ? (
          <p className="empty">아직 저장한 배치가 없어요</p>
        ) : (
          data.plans.map((p) => (
            <section key={p.title} className="card plan">
              <div className="plan-head">
                <b>{p.title}</b>
                <small>
                  {p.shape === 'grid' ? `${p.rows}줄 × ${p.cols}칸` : `둥근 테이블 ${p.round}자리`} · {p.seats.filter(Boolean).length}명 앉음
                </small>
              </div>
              <div className="row2">
                <Button
                  size="large"
                  variant="weak"
                  className="weak-btn"
                  onClick={() => {
                    patch(layoutOf(p));
                    setSel(null);
                    setScreen('board');
                    setToast(`'${p.title}'을(를) 불러왔어요`);
                  }}
                >
                  불러오기
                </Button>
                <button type="button" className="ghost" aria-label={`${p.title} 지우기`} onClick={() => patch({ plans: removePlan(data.plans, p.title) })}>
                  지우기
                </button>
              </div>
            </section>
          ))
        )}
        <p className="foot">배치는 이 휴대폰에만 저장돼요.</p>
        {toastEl}
      </main>
    );

  // ───────── 배치판 ─────────
  const rest = unseated(data.names, data.seats);
  const setShape = (shape: Shape) => {
    if (shape === data.shape) return;
    const n = seatCount({ ...data, shape });
    patch({ shape, seats: resizeList(data.seats, n) });
    setSel(null);
  };
  const setGrid = (rows: number, cols: number) => {
    patch({ rows, cols, seats: resizeGrid(data.seats, data.rows, data.cols, rows, cols) });
    setSel(null);
  };
  const tapSeat = (i: number) => {
    haptic('tickWeak');
    if (sel?.t === 'name') {
      patch({ seats: place(data.seats, i, sel.name) });
      setSel(null);
      return;
    }
    if (sel?.t === 'seat') {
      if (sel.i !== i) patch({ seats: swap(data.seats, sel.i, i) });
      setSel(null);
      return;
    }
    setSel({ t: 'seat', i });
  };
  const tapName = (name: string) => {
    haptic('tickWeak');
    if (sel?.t === 'seat') {
      patch({ seats: place(data.seats, sel.i, name) });
      setSel(null);
      return;
    }
    setSel(sel?.t === 'name' && sel.name === name ? null : { t: 'name', name });
  };
  const hint =
    sel?.t === 'name'
      ? `'${sel.name}'의 자리를 눌러 주세요`
      : sel?.t === 'seat'
        ? data.seats[sel.i]
          ? '바꿀 자리를 누르거나, 아래에서 비울 수 있어요'
          : '이 자리에 앉을 사람을 아래에서 눌러 주세요'
        : data.names.length
          ? '사람을 고른 뒤 자리를 누르세요. 자리끼리 누르면 서로 바뀌어요'
          : '먼저 이름을 넣어 주세요';

  const seatBtn = (i: number, extra?: { style?: CSSProperties }) => {
    const who = data.seats[i];
    const on = sel?.t === 'seat' && sel.i === i;
    return (
      <button key={i} type="button" className={`seat ${who ? 'full' : ''} ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`${seatLabel(data, i)} ${who ?? '빈자리'}`} style={extra?.style} onClick={() => tapSeat(i)}>
        {who ?? <small>{data.shape === 'round' ? i + 1 : (i % data.cols) + 1}</small>}
      </button>
    );
  };

  let board: ReactNode;
  if (data.shape === 'grid')
    board = (
      <div className="grid-scroll">
        <div className="grid-inner" style={{ gridTemplateColumns: `repeat(${data.cols}, minmax(52px, 1fr))` }}>
          {data.front.trim() && (
            <div className="front" style={{ gridColumn: `1 / span ${data.cols}` }}>
              {data.front.trim()}
            </div>
          )}
          {data.seats.map((_, i) => seatBtn(i))}
        </div>
      </div>
    );
  else
    board = (
      <RoundWrap n={data.round}>
        <div className="table" aria-hidden="true">
          {data.front.trim() ? <span>{data.front.trim()} 쪽 ↑</span> : null}
        </div>
        {data.seats.map((_, i) => {
          const [x, y] = roundPos(i, data.round);
          return seatBtn(i, { style: { left: `${x * 100}%`, top: `${y * 100}%` } });
        })}
      </RoundWrap>
    );

  return (
    <main className="page has-cta">
      <div className="top">
        <h1>자리 배치표</h1>
        <button type="button" className="link-btn" onClick={() => setScreen('plans')}>
          저장한 배치{data.plans.length ? ` ${data.plans.length}` : ''}
        </button>
      </div>

      <section className="card board-card">
        <p className={`mode ${sel ? 'active' : ''}`} role="status">
          {hint}
        </p>
        {board}
        {sel?.t === 'seat' && (
          <div className="seat-actions">
            <span>
              {seatLabel(data, sel.i)}: <b>{data.seats[sel.i] ?? '빈자리'}</b>
            </span>
            <div>
              {data.seats[sel.i] && (
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    patch({ seats: clearSeat(data.seats, sel.i) });
                    setSel(null);
                  }}
                >
                  자리 비우기
                </button>
              )}
              <button type="button" className="ghost" onClick={() => setSel(null)}>
                취소
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <div className="row-between">
          <h2>자리 없는 사람 {rest.length}명</h2>
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setDraft(namesToText(data.names));
              setScreen('names');
            }}
          >
            {data.names.length ? '이름 고치기' : '이름 넣기'}
          </button>
        </div>
        {data.names.length === 0 ? (
          <p className="hint">이름 목록을 넣으면 여기에 나와요. 단톡방 명단을 그대로 붙여 넣어도 돼요.</p>
        ) : rest.length === 0 ? (
          <p className="hint">모두 자리에 앉았어요.</p>
        ) : (
          <div className="chips">
            {rest.map((n) => (
              <button key={n} type="button" className={`name ${sel?.t === 'name' && sel.name === n ? 'on' : ''}`} aria-pressed={sel?.t === 'name' && sel.name === n} onClick={() => tapName(n)}>
                {n}
              </button>
            ))}
          </div>
        )}
        <div className="row2">
          <Button
            size="large"
            variant="weak"
            className="weak-btn"
            disabled={rest.length === 0 || data.seats.every(Boolean)}
            onClick={() => {
              patch({ seats: fillInOrder(data.names, data.seats) });
              setSel(null);
              setToast('빈자리를 이름 순서대로 채웠어요');
            }}
          >
            빈자리 채우기
          </Button>
          <button
            type="button"
            className="ghost"
            disabled={data.seats.every((s) => !s)}
            onClick={() => {
              if (!askClear) {
                setAskClear(true);
                setTimeout(() => setAskClear(false), 3000);
                return;
              }
              patch({ seats: data.seats.map(() => null) });
              setAskClear(false);
              setSel(null);
            }}
          >
            {askClear ? '한 번 더 누르기' : '모두 비우기'}
          </button>
        </div>
      </section>

      <section className="card">
        <div className="seg">
          <SegmentedControl value={data.shape} onChange={(v: string) => setShape(v as Shape)}>
            <SegmentedControl.Item value="grid">줄·칸</SegmentedControl.Item>
            <SegmentedControl.Item value="round">둥근 테이블</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        {data.shape === 'grid' ? (
          <>
            <Stepper label="줄" value={data.rows} min={ROWS.min} max={ROWS.max} onChange={(v) => setGrid(v, data.cols)} />
            <Stepper label="칸" value={data.cols} min={COLS.min} max={COLS.max} onChange={(v) => setGrid(data.rows, v)} />
          </>
        ) : (
          <Stepper
            label="자리"
            value={data.round}
            min={ROUND.min}
            max={ROUND.max}
            onChange={(v) => {
              patch({ round: v, seats: resizeList(data.seats, v) });
              setSel(null);
            }}
          />
        )}
        <label className="row-label" htmlFor="front">
          {data.shape === 'grid' ? '앞에 있는 것' : '1번 자리 쪽에 있는 것'}
        </label>
        <TextField id="front" variant="box" value={data.front} placeholder="예: 칠판, 무대, 신랑·신부" onChange={(e) => patch({ front: [...e.target.value].slice(0, 12).join('') })} />
      </section>

      <p className="foot">
        섞기·뽑기 없이 직접 정하는 자리표예요.
        <br />
        이름과 배치는 이 휴대폰에만 저장되고, 어디에도 올라가지 않아요.
      </p>
      <div className="cta fixed">
        <Button
          display="block"
          size="xlarge"
          onClick={async () => {
            const ok = await copyText(toText(data));
            setToast(ok ? '배치표를 글로 복사했어요. 단톡방에 붙여 넣어 보세요' : '복사하지 못했어요. 다시 눌러 주세요');
            if (ok) haptic('success');
          }}
        >
          글로 복사하기
        </Button>
      </div>
      {toastEl}
    </main>
  );
}
