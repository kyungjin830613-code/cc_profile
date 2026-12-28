import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import * as K from './lib/knit';
import { copyText, haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'tteugae-dansu.v1';
type Screen = { name: 'home' } | { name: 'list' } | { name: 'edit'; id: string | null } | { name: 'chart'; id: string };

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

/** 1분마다, 그리고 다시 볼 때마다 날짜를 새로 읽는다(자정이 지나면 오늘이 바뀌게) */
function useToday(): string {
  const [day, setDay] = useState(() => K.dayKey(new Date()));
  useEffect(() => {
    const read = () => setDay(K.dayKey(new Date()));
    const t = setInterval(read, 60000);
    document.addEventListener('visibilitychange', read);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', read);
    };
  }, []);
  return day;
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

/** 입력 칸 + 우리 글자 이름표(TDS 이름표는 초점일 때 파란 글자 대비가 4.5:1에 조금 못 미쳐 직접 붙인다) */
function Field({ label, id, ...rest }: { label: string; id: string } & Parameters<typeof TextField>[0]) {
  return (
    <div className="field">
      <label className="row-label" htmlFor={id}>
        {label}
      </label>
      <TextField id={id} {...rest} />
    </div>
  );
}
function NumField({ value, onNum, ...rest }: { label: string; id: string; placeholder?: string; value: number; onNum: (n: number) => void }) {
  return <Field variant="box" inputMode="numeric" value={value ? String(value) : ''} onChange={(e) => onNum(K.parseNum(e.target.value))} {...rest} />;
}

/** 두 번 눌러야 지워지는 버튼 */
function RemoveButton({ name, label = '지우기', onRemove }: { name: string; label?: string; onRemove: () => void }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!ask) return;
    const t = setTimeout(() => setAsk(false), 3000);
    return () => clearTimeout(t);
  }, [ask]);
  return (
    <button type="button" className="link-btn danger" aria-label={ask ? `${name} 한 번 더 누르면 지워요` : `${name} 지우기`} onClick={() => (ask ? onRemove() : setAsk(true))}>
      {ask ? '정말 지우기' : label}
    </button>
  );
}

function Main() {
  const today = useToday();
  const [data, setData] = useState<K.Data | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = K.restore(raw);
      setData(r.data);
      if (r.broken) setToast('저장된 내용을 읽지 못해 새로 시작했어요');
    });
  }, []);
  useEffect(() => {
    if (data) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  // 중괄호 필수: 새 크로미움의 scrollTo는 Promise를 돌려줘 정리 함수로 잘못 쓰인다
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
  useBackNav(screen.name !== 'home', () => {
    setScreen({ name: 'home' });
    return false;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;
  const put = (p: K.Project) => setData((d) => d && { ...d, projects: d.projects.map((x) => (x.id === p.id ? p : x)) });
  const props: P = { today, data, setData, put, setToast, go: setScreen };
  const byId = (id: string | null) => data.projects.find((p) => p.id === id);
  const cur = byId(data.current);
  const target = screen.name === 'chart' || screen.name === 'edit' ? byId(screen.id) : undefined;
  return (
    <>
      {screen.name === 'home' && (cur ? <Home {...props} p={cur} /> : <Welcome go={setScreen} />)}
      {screen.name === 'list' && <ListScreen {...props} />}
      {screen.name === 'edit' && <EditScreen key={screen.id ?? 'new'} {...props} p={target} />}
      {screen.name === 'chart' && target && <ChartScreen {...props} p={target} />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
type P = { today: string; data: K.Data; setData: (d: K.Data) => void; put: (p: K.Project) => void; setToast: (s: string) => void; go: (s: Screen) => void };

function Yarn({ on = true }: { on?: boolean }) {
  return (
    <svg className={`yarn ${on ? 'on' : ''}`} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="17" />
      {on && <path d="M7 15c9-6 19-5 27 1M5 23c10-7 21-6 30 1M10 31c6-6 14-7 21-3" />}
    </svg>
  );
}

// ───────── 처음 ─────────
function Welcome({ go }: { go: (s: Screen) => void }) {
  return (
    <main className="page has-cta">
      <section className="card now">
        <Yarn />
        <h1>
          몇 단까지 떴는지
          <br />
          대신 기억할게요
        </h1>
        <p className="now-sub">한 단 뜰 때마다 큰 버튼을 한 번 눌러 주세요. 며칠 쉬었다 열어도 멈춘 단에서 이어 떠요.</p>
      </section>
      <section className="card">
        <h2>이런 것도 해요</h2>
        <ul className="lines">
          <li className="line">
            <div>
              <b>할 일 알림 글</b>
              <span>‘8단마다 코 늘리기’를 적어 두면 그 단에서 크게 보여 드려요</span>
            </div>
          </li>
          <li className="line">
            <div>
              <b>배색 도안</b>
              <span>작은 도안을 칠해 두면 이번 단에 뜰 색을 차례대로 읽어 드려요</span>
            </div>
          </li>
        </ul>
      </section>
      <p className="foot">대바늘과 코바늘 모두 쓸 수 있어요. 넣은 내용은 이 휴대폰에만 저장돼요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" onClick={() => go({ name: 'edit', id: null })}>
          첫 작품 만들기
        </Button>
      </div>
    </main>
  );
}

// ───────── 첫 화면(이어 뜨기) ─────────
function Home({ today, data, put, setToast, go, p }: P & { p: K.Project }) {
  const next = p.row + 1;
  const done = K.isDone(p);
  const due = done ? [] : K.dueMemos(p, next);
  const soon = done ? null : K.upcoming(p, next);
  const pat = done ? null : K.patternPos(p, next);
  const est = K.estimate(p, today);
  const prog = K.progress(p);
  const front = K.isFront(p, next);
  const week = K.weekRows(data.projects, today);
  const knitted = week.filter((w) => w.rows > 0).length;
  const last = K.lastText(p, today);

  const knit = () => {
    const n = K.knitOne(p, today);
    put(n);
    const finished = !done && K.isDone(n);
    if (finished) setToast(`목표한 ${n.target}단을 다 떴어요`);
    haptic(finished || K.dueMemos(n, n.row + 1).length ? 'success' : 'tickWeak');
  };
  return (
    <main className="page has-cta">
      <section className="card now">
        <div className="row-between">
          <h1 className="name">{p.name}</h1>
          <button type="button" className="link-btn on-now" onClick={() => go({ name: 'list' })}>
            작품 목록
          </button>
        </div>
        <p className="count" role="status">
          <strong>{p.row}</strong>
          <span>단 떴어요</span>
        </p>
        {prog !== null && (
          <>
            <div className="bar" role="progressbar" aria-label="목표까지" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(prog * 100)}>
              <i style={{ width: `${prog * 100}%` }} />
            </div>
            <p className="now-sub">{done ? `목표한 ${p.target}단을 다 떴어요` : `목표 ${p.target}단까지 ${p.target - p.row}단 남았어요`}</p>
          </>
        )}
        {last && <p className="now-sub">{last}</p>}
      </section>

      {!done && (
        <section className={`card next ${due.length ? 'due' : ''}`}>
          <h2>이제 {next}단</h2>
          {due.map((m) => (
            <p key={m.id} className="todo">
              {m.text}
            </p>
          ))}
          {(pat || p.shape === 'flat') && (
            <p className="facts">
              {pat && <span>무늬 {pat.len}단 중 {pat.pos}째</span>}
              {p.shape === 'flat' && <span>{front ? '겉면' : '안면'}</span>}
            </p>
          )}
          {p.chart && pat && (
            <>
              <ChartView chart={p.chart} now={pat.pos} />
              <p className="read">
                <small>{front ? '도안 오른쪽부터' : '도안 왼쪽부터'}</small>
                {K.runsText(K.runs(p.chart, pat.pos, front))}
              </p>
            </>
          )}
          {soon && (
            <p className="hint">
              {soon.row - next}단 뒤 {soon.row}단에서 {soon.memos.map((m) => m.text).join(', ')}
            </p>
          )}
          {!due.length && !soon && !p.chart && <p className="hint">코를 늘리거나 색을 바꾸는 단은 ‘작품 고치기’에서 미리 적어 두세요.</p>}
        </section>
      )}

      <section className="card">
        <div className="row-between">
          <h2>이번 주 뜨개</h2>
          <span className="side">{knitted ? `${knitted}일 떴어요` : '아직이에요'}</span>
        </div>
        <ol className="week">
          {week.map((w, i) => (
            <li key={w.day} className={w.day === today ? 'today' : ''} aria-label={`${K.WEEK[i]}요일 ${w.rows}단`}>
              <span>{K.WEEK[i]}</span>
              <Yarn on={w.rows > 0} />
              <b>{w.rows || ''}</b>
            </li>
          ))}
        </ol>
        {est && (
          <p className="answer">
            {est.days}일 더 뜨면 끝나요
            <small>뜬 날 하루 평균 {est.avg}단으로 어림했어요</small>
          </p>
        )}
      </section>

      <div className="actions">
        <button type="button" className="ghost" onClick={() => go({ name: 'edit', id: p.id })}>
          작품 고치기
        </button>
        <button type="button" className="ghost" onClick={() => go({ name: 'chart', id: p.id })}>
          {p.chart ? '배색 도안 고치기' : '배색 도안 칠하기'}
        </button>
        <button
          type="button"
          className="ghost"
          onClick={async () => {
            const ok = await copyText(K.shareText(p, today));
            setToast(ok ? '복사했어요. 대화방에 붙여 넣어 보세요' : '복사하지 못했어요. 다시 눌러 주세요');
          }}
        >
          진행 글 복사
        </button>
      </div>
      <p className="foot">넣은 내용은 이 휴대폰에만 저장돼요.</p>
      <div className="cta fixed pair">
        <button type="button" className="rip" disabled={p.row === 0} onClick={() => put(K.ripOne(p, today))}>
          한 단 풀기
        </button>
        <Button display="block" size="xlarge" className="knit-btn" onClick={knit}>
          한 단 떴어요
        </Button>
      </div>
    </main>
  );
}

/** 도안 그림. now가 있으면 그 단만 밝게, onPaint가 있으면 손가락으로 칠한다 */
function ChartView({ chart, now, onPaint }: { chart: K.Chart; now?: number; onPaint?: (x: number, pos: number, first: boolean) => void }) {
  const { w, h } = chart;
  const down = useRef(false);
  const hit = (e: PointerEvent<SVGSVGElement>, first: boolean) => {
    const r = e.currentTarget.getBoundingClientRect();
    onPaint?.(Math.floor(((e.clientX - r.left) / r.width) * w), h - Math.floor(((e.clientY - r.top) / r.height) * h), first);
  };
  const cells = [];
  for (let pos = 1; pos <= h; pos++)
    for (let x = 0; x < w; x++) cells.push(<rect key={`${x}-${pos}`} x={x * 10 + 0.4} y={(h - pos) * 10 + 0.4} width="9.2" height="9.2" rx="1.6" className={`${K.cellAt(chart, x, pos) === '1' ? 'c1' : 'c0'} ${now && now !== pos ? 'far' : ''}`} />);
  return (
    <svg
      className={`chart ${onPaint ? 'paint' : ''}`}
      style={{ aspectRatio: `${w} / ${h}`, maxWidth: onPaint ? w * 44 : w * 22 }}
      viewBox={`0 0 ${w * 10} ${h * 10}`}
      role="img"
      aria-label={now ? `배색 도안, 아래에서 ${now}째 줄` : `배색 도안 ${w}코 ${h}단`}
      onPointerDown={
        onPaint &&
        ((e) => {
          down.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          hit(e, true);
        })
      }
      onPointerMove={onPaint && ((e) => down.current && hit(e, false))}
      onPointerUp={onPaint && (() => (down.current = false))}
      onPointerCancel={onPaint && (() => (down.current = false))}
    >
      {cells}
      {now && <rect x="0.5" y={(h - now) * 10 + 0.5} width={w * 10 - 1} height="9" rx="2" className="ring" />}
    </svg>
  );
}

// ───────── 작품 목록 ─────────
function ListScreen({ today, data, setData, setToast, go }: P) {
  const full = data.projects.length >= K.PROJECT_MAX;
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>작품 목록</h1>
      </div>
      <section className="card">
        <ul className="lines">
          {data.projects.map((p) => (
            <li key={p.id} className="line">
              <button
                type="button"
                className="open"
                aria-label={`${p.name} 이어 뜨기`}
                onClick={() => {
                  setData({ ...data, current: p.id });
                  go({ name: 'home' });
                }}
              >
                <b>{p.name}</b>
                <span>
                  {p.row}단{p.target > 0 ? ` / ${p.target}단` : ''}
                  {K.isDone(p) ? ' · 다 떴어요' : K.lastText(p, today) && ` · ${K.lastText(p, today)}`}
                </span>
              </button>
              <RemoveButton
                name={p.name}
                onRemove={() => {
                  const projects = data.projects.filter((x) => x.id !== p.id);
                  setData({ ...data, projects, current: data.current === p.id ? (projects[0]?.id ?? null) : data.current });
                  setToast(`${p.name}, 지웠어요`);
                  if (!projects.length) go({ name: 'home' });
                }}
              />
            </li>
          ))}
        </ul>
      </section>
      <p className="foot">{full ? `작품은 ${K.PROJECT_MAX}개까지 넣을 수 있어요. 다 뜬 작품을 지우면 새로 넣을 수 있어요.` : '작품을 누르면 멈춘 단에서 이어 떠요.'}</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" disabled={full} onClick={() => go({ name: 'edit', id: null })}>
          새 작품 만들기
        </Button>
      </div>
    </main>
  );
}

// ───────── 작품 만들기·고치기 ─────────
function EditScreen({ data, setData, setToast, go, p }: P & { p?: K.Project }) {
  const [d, setD] = useState<K.Project>(() => p ?? { id: K.newId(data.projects.map((x) => x.id)), name: '', shape: 'flat', row: 0, target: 0, repeat: 0, memos: [], chart: null, log: {} });
  const [text, setText] = useState('');
  const [start, setStart] = useState(0);
  const [every, setEvery] = useState(0);
  const set = (x: Partial<K.Project>) => setD((o) => ({ ...o, ...x }));
  const save = () => {
    const n = { ...d, name: K.cleanText(d.name, K.NAME_LEN, `작품 ${data.projects.length + (p ? 0 : 1)}`) };
    setData({ ...data, current: n.id, projects: p ? data.projects.map((x) => (x.id === n.id ? n : x)) : [...data.projects, n] });
    setToast(p ? '고쳤어요' : `${n.name}, 시작해요`);
    haptic('success');
    go({ name: 'home' });
  };
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>{p ? '작품 고치기' : '새 작품'}</h1>
      </div>
      <section className="card">
        <Field id="p-name" variant="box" label="작품 이름" value={d.name} placeholder="예: 겨울 목도리" onChange={(e) => set({ name: K.cut(e.target.value, K.NAME_LEN) })} />
        <div className="row2">
          <NumField id="p-row" label="지금까지 뜬 단" value={d.row} placeholder="0" onNum={(row) => set({ row })} />
          <NumField id="p-target" label="목표 단" value={d.target} placeholder="몰라도 돼요" onNum={(target) => set({ target })} />
        </div>
        <p className="row-label">뜨는 방법</p>
        <div className="seg">
          <SegmentedControl value={d.shape} onChange={(v: string) => set({ shape: v as K.Shape })}>
            <SegmentedControl.Item value="flat">뒤집어 가며</SegmentedControl.Item>
            <SegmentedControl.Item value="round">둥글게</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        {d.chart ? (
          <p className="hint">무늬는 배색 도안 높이({d.chart.h}단)대로 되풀이해요.</p>
        ) : (
          <NumField id="p-repeat" label="무늬가 몇 단마다 되풀이되나요?" value={d.repeat} placeholder="없으면 비워 두세요" onNum={(n) => set({ repeat: Math.min(999, n) })} />
        )}
      </section>

      <section className="card">
        <h2>잊으면 안 되는 단</h2>
        {d.memos.length > 0 && (
          <ul className="lines">
            {d.memos.map((m) => (
              <li key={m.id} className="line">
                <div>
                  <b>{m.text}</b>
                  <span>{K.memoText(m)}</span>
                </div>
                <RemoveButton name={m.text} onRemove={() => set({ memos: d.memos.filter((x) => x.id !== m.id) })} />
              </li>
            ))}
          </ul>
        )}
        {d.memos.length >= K.MEMO_MAX ? (
          <p className="hint">할 일은 {K.MEMO_MAX}개까지 적을 수 있어요.</p>
        ) : (
          <>
            <Field id="m-text" variant="box" label="할 일" value={text} placeholder="예: 양쪽 코 늘리기" onChange={(e) => setText(K.cut(e.target.value, K.MEMO_LEN))} />
            <div className="row2">
              <NumField id="m-start" label="처음 하는 단" value={start} placeholder="예: 8" onNum={setStart} />
              <NumField id="m-every" label="몇 단마다" value={every} placeholder="한 번이면 비움" onNum={setEvery} />
            </div>
            <Button
              display="block"
              size="xlarge"
              variant="weak"
              className="weak-btn"
              disabled={!text.trim() || start < 1}
              onClick={() => {
                set({ memos: [...d.memos, { id: K.newId(d.memos.map((x) => x.id)), text: K.cleanText(text, K.MEMO_LEN, '할 일'), start, every }] });
                setText('');
                setStart(0);
                setEvery(0);
              }}
            >
              할 일 더하기
            </Button>
          </>
        )}
      </section>
      <p className="foot">아래 버튼을 눌러야 바뀐 내용이 저장돼요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" onClick={save}>
          {p ? '고친 내용 저장' : '이 작품 시작하기'}
        </Button>
      </div>
    </main>
  );
}

// ───────── 배색 도안 ─────────
function Stepper({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: string; onChange: (n: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span className="row-label">{label}</span>
      <div>
        <button type="button" className="step" aria-label={`${label} 줄이기`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <b aria-live="polite">
          {value}
          {unit}
        </b>
        <button type="button" className="step" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

function ChartScreen({ put, setToast, go, p }: P & { p: K.Project }) {
  const [c, setC] = useState<K.Chart>(() => p.chart ?? K.blankChart(8, 8));
  const brush = useRef<'0' | '1'>('1');
  // 처음 누른 칸을 뒤집고, 끌면 같은 색으로 이어 칠한다
  const onPaint = (x: number, pos: number, first: boolean) => {
    if (x < 0 || x >= c.w || pos < 1 || pos > c.h) return;
    if (first) brush.current = K.cellAt(c, x, pos) === '1' ? '0' : '1';
    const v = brush.current;
    setC((o) => K.paint(o, x, pos, v));
  };
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>배색 도안</h1>
        <p className="hint">칸을 누르거나 끌어서 배색 실 자리를 칠하세요. 맨 아래 줄이 1단이에요.</p>
      </div>
      <section className="card">
        <ChartView chart={c} onPaint={onPaint} />
        <div className="legend">
          <span>
            <i className="k0" /> 바탕
          </span>
          <span>
            <i className="k1" /> 배색
          </span>
        </div>
        <div className="row2">
          <Stepper label="너비" unit="코" value={c.w} {...K.CHART_W} onChange={(w) => setC(K.resize(c, w, c.h))} />
          <Stepper label="높이" unit="단" value={c.h} {...K.CHART_H} onChange={(h) => setC(K.resize(c, c.w, h))} />
        </div>
      </section>
      <section className="card">
        <h2>견본으로 시작하기</h2>
        <div className="samples">
          {K.SAMPLES.map((s) => (
            <button key={s.name} type="button" className="sample" onClick={() => setC(s.chart)}>
              <ChartView chart={s.chart} />
              {s.name}
            </button>
          ))}
        </div>
        <button type="button" className="ghost" onClick={() => setC(K.blankChart(c.w, c.h))}>
          모두 비우기
        </button>
        {p.chart && (
          <div className="center">
            <RemoveButton
              name="배색 도안"
              label="이 작품에서 도안 빼기"
              onRemove={() => {
                put({ ...p, chart: null });
                setToast('도안을 뺐어요');
                go({ name: 'home' });
              }}
            />
          </div>
        )}
      </section>
      <p className="foot">도안은 옆으로도 위로도 되풀이해요. 겉면 단은 오른쪽부터, 안면 단은 왼쪽부터 읽어 드려요.</p>
      <div className="cta fixed">
        <Button
          display="block"
          size="xlarge"
          disabled={!c.cells.includes('1')}
          onClick={() => {
            put({ ...p, chart: c });
            setToast('도안을 저장했어요');
            haptic('success');
            go({ name: 'home' });
          }}
        >
          이 도안으로 뜨기
        </Button>
      </div>
    </main>
  );
}
