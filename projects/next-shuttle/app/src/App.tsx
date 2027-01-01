import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import * as S from './lib/shuttle';
import { copyText, haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'daeum-shuttle.v1';
/** table·edit은 어느 차인지(id), edit의 null은 새로 넣기 */
type Screen = { at: 'home' } | { at: 'table'; id: string } | { at: 'edit'; id: string | null };
const HOME: Screen = { at: 'home' };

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

/** 1초마다, 그리고 다시 볼 때마다 시각을 읽는다(분이 바뀔 때만 다시 그린다) */
function useNow(): { day: string; min: number } {
  const [now, setNow] = useState(() => S.serviceNow(new Date()));
  useEffect(() => {
    const on = () =>
      setNow((o) => {
        const n = S.serviceNow(new Date());
        return n.day === o.day && n.min === o.min ? o : n;
      });
    const t = setInterval(on, 1000);
    document.addEventListener('visibilitychange', on);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', on);
    };
  }, []);
  return now;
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

type P = { day: string; min: number; data: S.Data; setData: (d: S.Data) => void; setToast: (s: string) => void; go: (s: Screen) => void };

function Main() {
  const now = useNow();
  const [data, setData] = useState<S.Data | null>(null);
  const [touched, setTouched] = useState(false);
  const [screen, setScreen] = useState<Screen>(HOME);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = S.restore(raw);
      setData(r.data);
      if (r.broken) setToast('저장된 내용 일부를 읽지 못했어요. 시각표를 확인해 주세요');
    });
  }, []);
  useEffect(() => {
    if (data && touched) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data, touched]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  // 중괄호 필수: 새 크로미움의 scrollTo는 Promise를 돌려줘 정리 함수로 잘못 쓰인다
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
  useBackNav(screen.at !== 'home', () => {
    const inner = screen.at === 'edit' && screen.id !== null;
    setScreen(inner ? { at: 'table', id: screen.id! } : HOME);
    return inner;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;
  const props: P = {
    ...now,
    data,
    setData: (d) => {
      setTouched(true);
      setData(d);
    },
    setToast,
    go: setScreen,
  };
  const line = screen.at === 'home' ? undefined : data.lines.find((l) => l.id === screen.id);
  return (
    <>
      {screen.at === 'home' && (data.lines.length ? <Home {...props} /> : <Welcome go={setScreen} />)}
      {screen.at === 'table' && line && <TableScreen {...props} line={line} />}
      {screen.at === 'edit' && <EditScreen {...props} line={line} />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}

// ───────── 처음 ─────────
function Welcome({ go }: { go: (s: Screen) => void }) {
  return (
    <main className="page has-cta">
      <section className="card now">
        <h1>
          셔틀 타러
          <br />
          언제 나갈까요?
        </h1>
        <p className="now-sub">시각표를 한 번만 넣어 주세요. 걷는 시간을 빼고 몇 분 뒤에 나갈지 알려 드려요.</p>
      </section>
      <section className="card">
        <h2>이런 차에 좋아요</h2>
        <p className="hint">회사 통근버스, 학교·아파트 셔틀, 드물게 오는 마을버스처럼 시각표를 보고 타는 차요.</p>
      </section>
      <p className="foot">실시간 위치가 아니라 넣은 시각표로 계산해요. 넣은 내용은 이 휴대폰에만 저장돼요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" onClick={() => go({ at: 'edit', id: null })}>
          시각표 넣기
        </Button>
      </div>
    </main>
  );
}

// ───────── 첫 화면 ─────────
const dayWord = (f: { day: string; inDays: number }) => (f.inDays === 1 ? '내일' : `${S.WEEK[S.weekday(f.day)]}요일`);

function NowCard({ line, n }: { line: S.Line; n: S.Next }) {
  const late = n.missed !== null && <p className="late">{S.clock(n.missed)} 차는 지금 걸어가면 늦어요</p>;
  if (n.state === 'over')
    return (
      <section className="card now">
        <p className="now-line">{line.name}</p>
        <h1>{n.ran ? '오늘 차는 끝났어요' : '오늘은 다니지 않아요'}</h1>
        <p className="now-sub">{n.first ? `다음 첫차는 ${dayWord(n.first)} ${S.clock(n.first.t)}` : '넣은 시각이 없어요. 시각표를 넣어 주세요'}</p>
        {late}
      </section>
    );
  return (
    <section className="card now">
      <p className="now-line">{line.name}</p>
      <h1>{line.walk === 0 ? (n.depart === 0 ? '지금 출발해요' : `${S.leftText(n.depart)} 뒤 출발`) : n.leave === 0 ? '지금 나가세요' : `${S.leftText(n.leave)} 뒤에 나가세요`}</h1>
      <p className="now-sub">
        {S.clock(n.t)} {n.isLast ? '막차' : '차'}
        {line.walk > 0 && ` · 걸어서 ${line.walk}분 · 출발까지 ${S.leftText(n.depart)}`}
      </p>
      {late}
      {!n.isLast && (
        <p className="then">
          <span>
            그다음 <b>{n.then.map(S.clock).join(' · ')}</b>
          </span>
          <span>
            막차 <b>{S.clock(n.last)}</b>
          </span>
        </p>
      )}
    </section>
  );
}

function Home({ day, min, data, setData, go }: P) {
  const [first, ...rest] = S.ordered(data.lines, min);
  return (
    <main className="page has-cta">
      <NowCard line={first} n={S.nextFor(data, first, day, min)} />
      {rest.length > 0 && (
        <section className="card others">
          <h2>다른 차</h2>
          <div className="rows">
            {rest.map((l) => {
              const n = S.nextFor(data, l, day, min);
              return (
                <button key={l.id} type="button" className="row" onClick={() => go({ at: 'table', id: l.id })}>
                  <span>
                    <b>{l.name}</b>
                    <small>{n.state === 'go' ? `${S.clock(n.t)} ${n.isLast ? '막차' : '차'}` : n.first ? `${dayWord(n.first)} 첫차 ${S.clock(n.first.t)}` : '시각 없음'}</small>
                  </span>
                  <strong>{n.state === 'go' ? (n.leave === 0 ? '지금 나가기' : `${S.leftText(n.leave)} 뒤 나가기`) : n.ran ? '끝' : '쉬는 날'}</strong>
                </button>
              );
            })}
          </div>
        </section>
      )}
      <section className="card">
        <h2>{S.dateText(day)} 시각표</h2>
        <TypePick value={S.typeOf(data, day)} onPick={(t) => setData(S.withType(data, day, t))} />
        <p className="hint">공휴일이나 방학이면 여기서 바꿔 주세요. 오늘 하루만 바뀌어요.</p>
      </section>
      {data.lines.length < S.LINES_MAX && (
        <div className="actions">
          <button type="button" className="ghost" onClick={() => go({ at: 'edit', id: null })}>
            다른 차 넣기
          </button>
        </div>
      )}
      <p className="foot">실시간 위치가 아니라 넣은 시각표로 계산해요. 길이 막히면 늦게 올 수 있어요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" onClick={() => go({ at: 'table', id: first.id })}>
          하루 시각표 보기
        </Button>
      </div>
    </main>
  );
}

function TypePick({ value, onPick }: { value: S.DayType; onPick: (t: S.DayType) => void }) {
  return (
    <div className="seg">
      <SegmentedControl value={value} onChange={(v: string) => onPick(v as S.DayType)}>
        {S.DAY_TYPES.map((t) => (
          <SegmentedControl.Item key={t} value={t}>
            {S.TYPE_NAME[t]}
          </SegmentedControl.Item>
        ))}
      </SegmentedControl>
    </div>
  );
}

// ───────── 하루 시각표 ─────────
function TableScreen({ day, min, data, line, setToast, go }: P & { line: S.Line }) {
  const todayType = S.typeOf(data, day);
  const [type, setType] = useState<S.DayType>(todayType);
  const times = line.tables[type];
  const isToday = type === todayType;
  const n = S.nextFor(data, line, day, min);
  const next = isToday && n.state === 'go' ? n.t : null;
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>{line.name}</h1>
        <p className="hint">
          {times.length ? `하루 ${times.length}대 · 첫차 ${S.clock(times[0])} · 막차 ${S.clock(times[times.length - 1])}` : '다니는 차가 없어요'}
        </p>
      </div>
      <section className="card table">
        <TypePick value={type} onPick={setType} />
        {times.length ? (
          <ul className="hours">
            {S.byHour(times).map((r) => (
              <li key={r.hour}>
                <b>{r.hour % 24}시</b>
                <div className="mins">
                  {r.times.map((t) => (
                    <span key={t} className={t === next ? 'next' : isToday && t < min ? 'past' : ''} aria-label={`${S.clock(t)}${t === next ? ' 다음에 탈 차' : ''}`}>
                      {S.clock(t).slice(3)}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">{S.TYPE_NAME[type]} 시각이 비어 있어요. 다니는 차가 있으면 아래에서 넣어 주세요.</p>
        )}
      </section>
      <div className="actions">
        <button type="button" className="ghost" onClick={() => go({ at: 'edit', id: line.id })}>
          시각표·걷는 시간 고치기
        </button>
      </div>
      <p className="foot">복사한 글은 받은 사람이 다음 셔틀에 그대로 붙여 넣을 수 있어요.</p>
      <div className="cta fixed">
        <Button
          display="block"
          size="xlarge"
          disabled={!times.length}
          onClick={async () => {
            const ok = await copyText(S.shareText(line, type));
            setToast(ok ? '복사했어요. 대화방에 붙여 넣어 보세요' : '복사하지 못했어요. 다시 눌러 주세요');
          }}
        >
          {S.TYPE_NAME[type]} 시각표 복사
        </Button>
      </div>
    </main>
  );
}

// ───────── 넣기·고치기 ─────────
const GAPS = [5, 10, 12, 15, 20, 25, 30, 40, 60, 90, 120];

function EditScreen({ data, line, setData, setToast, go }: P & { line?: S.Line }) {
  const [name, setName] = useState(line?.name ?? '');
  const [walk, setWalk] = useState(line?.walk ?? 5);
  const [when, setWhen] = useState<S.When>(line?.when ?? 'any');
  const [type, setType] = useState<S.DayType>('wd');
  const [text, setText] = useState<Record<S.DayType, string>>(() => ({ wd: S.toText(line?.tables.wd ?? []), sat: S.toText(line?.tables.sat ?? []), sun: S.toText(line?.tables.sun ?? []) }));
  const [fill, setFill] = useState(false);
  const [from, setFrom] = useState('07:00');
  const [to, setTo] = useState('22:00');
  const [gap, setGap] = useState(20);
  const [sure, setSure] = useState(false);

  const read = S.parseTimes(text[type]);
  const all = S.DAY_TYPES.map((t) => S.parseTimes(text[t]).times);
  const ok = all.some((t) => t.length > 0);
  const put = (v: string) => setText({ ...text, [type]: v });
  const a = S.parseClock(from);
  const b = S.parseClock(to);
  const made = a !== null && b !== null ? S.everyN(a, b, gap) : [];

  const save = () => {
    const id = line?.id ?? `l${Date.now()}`;
    const next: S.Line = { id, name: S.cut(name.trim(), S.NAME_LEN) || '내 셔틀', walk, when, tables: { wd: all[0], sat: all[1], sun: all[2] } };
    setData({ ...data, lines: line ? data.lines.map((l) => (l.id === id ? next : l)) : [...data.lines, next] });
    setToast('시각표를 저장했어요');
    haptic('success');
    go(HOME);
  };
  const remove = () => {
    if (!sure) return setSure(true);
    setData({ ...data, lines: data.lines.filter((l) => l.id !== line!.id) });
    setToast('차를 지웠어요');
    go(HOME);
  };

  return (
    <main className="page has-cta">
      <div className="top">
        <h1>{line ? '시각표 고치기' : '시각표 넣기'}</h1>
      </div>
      <section className="card">
        <div className="field">
          <label className="row-label" htmlFor="name">
            차 이름
          </label>
          <TextField id="name" variant="box" value={name} placeholder="예: 아파트 셔틀" onChange={(e) => setName(S.cut(e.target.value, S.NAME_LEN))} />
        </div>
        <p className="row-label">정류장까지 걷는 시간</p>
        <div className="walk">
          <button type="button" className="step" aria-label="1분 줄이기" disabled={walk <= 0} onClick={() => setWalk(walk - 1)}>
            −
          </button>
          <b role="status">{walk ? `${walk}분` : '안 걸어요'}</b>
          <button type="button" className="step" aria-label="1분 늘리기" disabled={walk >= S.WALK_MAX} onClick={() => setWalk(walk + 1)}>
            +
          </button>
        </div>
        <p className="row-label">주로 타는 때</p>
        <div className="seg">
          <SegmentedControl value={when} onChange={(v: string) => setWhen(v as S.When)}>
            <SegmentedControl.Item value="any">아무 때나</SegmentedControl.Item>
            <SegmentedControl.Item value="am">오전</SegmentedControl.Item>
            <SegmentedControl.Item value="pm">오후</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        <p className="hint">가는 차는 오전, 오는 차는 오후로 두면 그때 맨 위에 보여요.</p>
      </section>

      <section className="card times">
        <h2>출발 시각</h2>
        <TypePick value={type} onPick={setType} />
        <textarea
          aria-label={`${S.TYPE_NAME[type]} 출발 시각`}
          value={text[type]}
          placeholder={'07:10 07:40 08:10\n또는\n7시 10 40'}
          autoComplete="off"
          onChange={(e) => put(e.target.value)}
        />
        <p className="answer" role="status">
          {read.times.length ? `${read.times.length}대 · 첫차 ${S.clock(read.times[0])} · 막차 ${S.clock(read.times[read.times.length - 1])}` : type === 'wd' ? '받은 시각표 글을 붙여 넣어도 돼요' : `비워 두면 ${S.TYPE_NAME[type]}에는 안 다니는 걸로 봐요`}
        </p>
        {read.bad.length > 0 && <p className="warn">시각으로 읽지 못했어요: {S.cut(read.bad.slice(0, 5).join(', '), 40)}</p>}
        {S.looksLikePm(read.times) && <p className="warn">새벽 1~3시 차가 있어요. 오후 차라면 13:10처럼 적어 주세요.</p>}
        {type !== 'wd' && !text[type].trim() && all[0].length > 0 && (
          <button type="button" className="ghost" onClick={() => put(text.wd)}>
            평일과 똑같이 넣기
          </button>
        )}
        <button type="button" className={`ghost ${fill ? 'on' : ''}`} aria-expanded={fill} onClick={() => setFill(!fill)}>
          몇 분마다 오는 차예요
        </button>
        {fill && (
          <>
            <div className="row2">
              <label className="time">
                <span className="row-label">첫차</span>
                <input type="time" id="from" value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="time">
                <span className="row-label">막차</span>
                <input type="time" id="to" value={to} onChange={(e) => setTo(e.target.value)} />
              </label>
            </div>
            <label className="time">
              <span className="row-label">간격</span>
              <select id="gap" value={gap} onChange={(e) => setGap(Number(e.target.value))}>
                {GAPS.map((g) => (
                  <option key={g} value={g}>
                    {g}분마다
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="ghost"
              disabled={!made.length}
              onClick={() => {
                put(S.toText(S.merge(read.times, made)));
                setFill(false);
                haptic();
              }}
            >
              {made.length ? `${made.length}대 더하기` : '막차가 첫차보다 일러요'}
            </button>
          </>
        )}
      </section>

      {line && (
        <div className="actions">
          <button type="button" className="link-btn danger" onClick={remove}>
            {sure ? '한 번 더 누르면 지워져요' : '이 차 지우기'}
          </button>
        </div>
      )}
      <p className="foot">밤 12시를 넘긴 차는 00:10처럼 적으면 그날 막차로 계산해요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" disabled={!ok} onClick={save}>
          저장하기
        </Button>
      </div>
    </main>
  );
}
