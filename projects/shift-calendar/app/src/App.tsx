import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import * as S from './lib/shift';
import { copyText, haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'gyodae-dallyeok.v1';
type Screen = 'home' | 'setup' | 'month' | 'mate';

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

/** 20초마다, 그리고 다시 볼 때마다 날짜와 시각을 새로 읽는다 */
function useNow(): { today: string; min: number } {
  const read = () => {
    const d = new Date();
    return { today: S.dayKey(d), min: d.getHours() * 60 + d.getMinutes() };
  };
  const [now, setNow] = useState(read);
  useEffect(() => {
    const on = () => setNow((o) => (read().today === o.today && read().min === o.min ? o : read()));
    const t = setInterval(on, 20000);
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

const short = (name: string) => S.cut(name, 2);

type P = { today: string; min: number; data: S.Data; setData: (d: S.Data) => void; setToast: (s: string) => void; go: (s: Screen) => void };

function Main() {
  const { today, min } = useNow();
  const [data, setData] = useState<S.Data | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = S.restore(raw, S.dayKey(new Date()));
      setData(r.data);
      if (r.broken) setToast('저장된 내용을 읽지 못해 새로 시작했어요');
    });
  }, []);
  useEffect(() => {
    if (data?.ready) saveItem(STORE_KEY, JSON.stringify(data));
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
  useBackNav(screen !== 'home', () => {
    setScreen('home');
    return false;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;
  const props: P = { today, min, data, setData, setToast, go: setScreen };
  return (
    <>
      {screen === 'home' && (data.ready ? <Home {...props} /> : <Welcome go={setScreen} />)}
      {screen === 'setup' && <SetupScreen {...props} />}
      {screen === 'month' && <MonthScreen {...props} />}
      {screen === 'mate' && <MateScreen {...props} />}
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
          내일 근무,
          <br />
          세어 보지 않아도 돼요
        </h1>
        <p className="now-sub">근무 순서를 고르고 오늘 자리만 눌러 주세요. 다음 달도 내년도 달력이 채워져요.</p>
      </section>
      <section className="card">
        <h2>이런 것도 해요</h2>
        <ul className="lines">
          <li className="line">
            <div>
              <b>같이 쉬는 날</b>
              <span>가족이 쉬는 요일을 넣으면 둘 다 쉬는 날만 골라 드려요</span>
            </div>
          </li>
          <li className="line">
            <div>
              <b>바뀐 날만 고치기</b>
              <span>대근이나 연차가 생기면 달력에서 그날만 바꿔요</span>
            </div>
          </li>
        </ul>
      </section>
      <p className="foot">순서가 없는 근무표도 달력에 직접 칠할 수 있어요. 넣은 내용은 이 휴대폰에만 저장돼요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" onClick={() => go('setup')}>
          근무 순서 고르기
        </Button>
      </div>
    </main>
  );
}

// ───────── 첫 화면 ─────────
function nowLines(d: S.Data, today: string, min: number): { title: string; sub: string } {
  const n = S.nowState(d, today, min);
  switch (n.state) {
    case 'working':
      return { title: `지금 ${d.slots[n.kind].name} 근무 중`, sub: `${n.tomorrow ? '내일 ' : ''}${S.clock(n.end)}에 끝나요 · ${S.leftText(n.left)} 남음` };
    case 'before':
      return { title: `오늘은 ${d.slots[n.kind].name}`, sub: `${S.slotText(d.slots[n.kind])} · 시작까지 ${S.leftText(n.left)}` };
    case 'done':
      return { title: '오늘 근무 끝', sub: `${d.slots[n.kind].name} 근무를 마친 시각이에요` };
    case 'off':
      return { title: `오늘은 ${d.offName}`, sub: '근무가 없는 날이에요' };
    default:
      return { title: '오늘 근무가 비어 있어요', sub: '달력에서 오늘 칸을 칠해 주세요' };
  }
}

function Home({ today, min, data, go }: P) {
  const now = nowLines(data, today, min);
  const tom = S.addDays(today, 1);
  const tk = S.kindAt(data, tom);
  const off = S.nextOff(data, today);
  const offMorning = off && S.morningEnd(data, off.day);
  const shared = S.sharedDays(data, today);
  return (
    <main className="page has-cta">
      <section className="card now">
        <p className="now-date">{S.dateText(today)}</p>
        <h1>{now.title}</h1>
        <p className="now-sub">{now.sub}</p>
        <p className="tomorrow">
          내일은 <b>{S.nameOf(data, tk)}</b>
          {tk && tk !== 'O' && <span> {S.slotText(data.slots[tk])}</span>}
        </p>
      </section>

      <section className="card">
        <h2>앞으로 7일</h2>
        <ol className="week">
          {Array.from({ length: 7 }, (_, i) => S.addDays(today, i)).map((day) => {
            const k = S.kindAt(data, day);
            return (
              <li key={day} className={day === today ? 'today' : ''} aria-label={`${S.dateText(day)} ${S.nameOf(data, k)}`}>
                <span>{day === today ? '오늘' : S.WEEK[S.weekday(day)]}</span>
                <i className={`tile k${k ?? 'X'}`}>{k ? short(S.nameOf(data, k)) : '?'}</i>
                <small>{Number(day.slice(8))}일</small>
              </li>
            );
          })}
        </ol>
        {off ? (
          <p className="answer">
            다음 쉬는 날은 {off.inDays === 1 ? '내일' : `${off.inDays}일 뒤`} {S.WEEK[S.weekday(off.day)]}요일
            <small>
              {off.run >= 2 ? `${off.run}일 이어 쉬어요` : '하루 쉬어요'}
              {offMorning ? ` · 첫날은 아침 ${S.clock(offMorning)}에 퇴근` : ''}
            </small>
          </p>
        ) : (
          <p className="hint">90일 안에 정해 둔 쉬는 날이 없어요.</p>
        )}
      </section>

      <section className="card shared">
        <h2>{data.mate ? `${data.mate.name}, 나와 같이 쉬는 날` : '같이 쉬는 날'}</h2>
        {!data.mate && <p className="hint">가족이나 친구가 쉬는 요일을 넣으면 둘 다 쉬는 날만 골라 드려요.</p>}
        {data.mate && !shared.length && <p className="hint">90일 안에 같이 쉬는 날이 없어요. 쉬는 요일이나 순서를 다시 확인해 주세요.</p>}
        {data.mate && shared.length > 0 && (
          <ul className="lines">
            {shared.map((day) => {
              const e = S.morningEnd(data, day);
              const n = S.dayDiff(today, day);
              return (
                <li key={day} className="line">
                  <div>
                    <b>{S.dateText(day)}</b>
                    {e !== null && <span>아침 {S.clock(e)}에 퇴근하는 날</span>}
                  </div>
                  <strong>{n === 0 ? '오늘' : n === 1 ? '내일' : `${n}일 뒤`}</strong>
                </li>
              );
            })}
          </ul>
        )}
        <button type="button" className="ghost" onClick={() => go('mate')}>
          {data.mate ? '상대 쉬는 날 고치기' : '상대 쉬는 날 넣기'}
        </button>
      </section>

      <div className="actions">
        <button type="button" className="ghost" onClick={() => go('setup')}>
          근무 순서·시각 고치기
        </button>
      </div>
      <p className="foot">회사 사정으로 바뀐 근무는 직접 고쳐야 해요. 넣은 내용은 이 휴대폰에만 저장돼요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" onClick={() => go('month')}>
          달력 보기
        </Button>
      </div>
    </main>
  );
}

// ───────── 순서 고치기(내 근무와 상대 근무가 함께 쓴다) ─────────
function CycleEditor({ cycle, idx, names, kinds, onCycle, onIdx }: { cycle: string; idx: number; names: (k: S.Kind) => string; kinds: S.Kind[]; onCycle: (c: string) => void; onIdx: (i: number) => void }) {
  return (
    <>
      {cycle && (
        <>
          <p className="row-label">오늘은 어느 자리인가요?</p>
          <div className="chips" role="group" aria-label="근무 순서">
            {[...cycle].map((k, i) => (
              <button key={i} type="button" className={`chip ${i === idx ? 'on' : ''}`} aria-pressed={i === idx} aria-label={`${i + 1}째 날 ${names(k as S.Kind)}`} onClick={() => onIdx(i)}>
                <small>{i === idx ? '오늘' : i + 1}</small>
                <i className={`tile k${k}`}>{short(names(k as S.Kind))}</i>
              </button>
            ))}
          </div>
        </>
      )}
      <p className="row-label">순서 끝에 더하기</p>
      <div className="adders">
        {kinds.map((k) => (
          <button key={k} type="button" className="ghost" aria-label={`${names(k)} 더하기`} disabled={cycle.length >= S.CYCLE_MAX} onClick={() => onCycle(cycle + k)}>
            {names(k)}
          </button>
        ))}
      </div>
      <button type="button" className="link-btn" disabled={!cycle} onClick={() => onCycle(cycle.slice(0, -1))}>
        마지막 하나 빼기
      </button>
    </>
  );
}

function SetupScreen({ today, data, setData, setToast, go }: P) {
  const [d, setD] = useState<S.Data>(data);
  const [idx, setIdx] = useState(() => S.indexOf(data.cycle, data.anchor, today));
  const [names, setNames] = useState<Record<S.Kind, string>>({ D: data.slots.D.name, E: data.slots.E.name, N: data.slots.N.name, O: data.offName });
  const [picked, setPicked] = useState<string | null>(() => (data.ready ? null : S.PRESETS[0].id));
  const label = (k: S.Kind) => names[k].trim() || S.nameOf(data, k);
  const pick = (p: S.Preset) => {
    setPicked(p.id);
    setIdx(0);
    setNames({ D: p.slots.D.name, E: p.slots.E.name, N: p.slots.N.name, O: p.offName });
    setD({ ...d, cycle: p.cycle, slots: p.slots, offName: p.offName });
  };
  const setCycle = (cycle: string) => {
    setPicked(null);
    setIdx(Math.min(idx, Math.max(0, cycle.length - 1)));
    setD({ ...d, cycle });
  };
  const setTime = (k: S.WorkKind, key: 'start' | 'end', v: string) => {
    const n = S.parseClock(v);
    if (n !== null) setD({ ...d, slots: { ...d.slots, [k]: { ...d.slots[k], [key]: n } } });
  };
  const save = () => {
    const slots = Object.fromEntries(S.WORK.map((k) => [k, { ...d.slots[k], name: S.cleanText(names[k], S.NAME_LEN, data.slots[k].name) }])) as S.Slots;
    setData({ ...d, ready: true, slots, offName: S.cleanText(names.O, S.NAME_LEN, '휴무'), anchor: S.anchorFor(today, idx) });
    setToast(d.cycle ? '달력을 채웠어요' : '달력에서 근무를 칠해 주세요');
    haptic('success');
    go('home');
  };
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>근무 순서</h1>
        <p className="hint">가장 비슷한 순서를 고르고, 다르면 아래에서 고치세요.</p>
      </div>
      <section className="card">
        <div className="presets" role="group" aria-label="순서 고르기">
          {S.PRESETS.map((p) => (
            <button key={p.id} type="button" className={`preset ${picked === p.id ? 'on' : ''}`} aria-pressed={picked === p.id} onClick={() => pick(p)}>
              <b>{p.title}</b>
              <span>{p.sub}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="card">
        <h2>{d.cycle ? `${d.cycle.length}일마다 되풀이` : '정해진 순서 없음'}</h2>
        {!d.cycle && <p className="hint">순서 없이 시작하면 달력에 직접 칠해요. 순서가 있으면 아래에서 하루씩 더하세요.</p>}
        <CycleEditor cycle={d.cycle} idx={idx} names={label} kinds={S.KINDS} onCycle={setCycle} onIdx={setIdx} />
      </section>
      <section className="card">
        <h2>이름과 시각</h2>
        {S.WORK.filter((k) => !d.cycle || d.cycle.includes(k) || Object.values(d.changes).includes(k)).map((k) => (
          <div key={k} className="slot">
            <Field id={`n-${k}`} variant="box" label={`${label(k)} 이름`} value={names[k]} placeholder="네 글자까지" onChange={(e) => setNames({ ...names, [k]: S.cut(e.target.value, S.NAME_LEN) })} />
            <div className="row2">
              <label className="time">
                <span className="row-label">시작</span>
                <input type="time" id={`s-${k}`} aria-label={`${label(k)} 시작`} value={S.clock(d.slots[k].start)} onChange={(e) => setTime(k, 'start', e.target.value)} />
              </label>
              <label className="time">
                <span className="row-label">{S.overnight(d.slots[k]) ? '끝(다음 날)' : '끝'}</span>
                <input type="time" id={`e-${k}`} aria-label={`${label(k)} 끝`} value={S.clock(d.slots[k].end)} onChange={(e) => setTime(k, 'end', e.target.value)} />
              </label>
            </div>
          </div>
        ))}
        <Field id="n-O" variant="box" label="쉬는 날 이름" value={names.O} placeholder="네 글자까지" onChange={(e) => setNames({ ...names, O: S.cut(e.target.value, S.NAME_LEN) })} />
      </section>
      <p className="foot">시각은 흔한 예시예요. 우리 회사 시각으로 고쳐 주세요. 달력에서 직접 바꾼 날은 그대로 남아요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" onClick={save}>
          이 순서로 달력 채우기
        </Button>
      </div>
    </main>
  );
}

// ───────── 달력 ─────────
function MonthScreen({ today, data, setData, setToast }: P) {
  const [month, setMonth] = useState(S.monthOf(today));
  const [sel, setSel] = useState(today);
  // 'see' 보기만, 'back' 원래 순서로, 나머지는 그 근무로 칠하기
  const [brush, setBrush] = useState<'see' | 'back' | S.Kind>(data.cycle ? 'see' : 'D');
  const days = S.monthDays(month);
  const k = S.kindAt(data, sel);
  const [y, m] = month.split('-').map(Number);
  const tap = (day: string) => {
    setSel(day);
    if (brush === 'see') return;
    setData(S.paint(data, day, brush === 'back' ? null : brush));
    haptic('tickWeak');
  };
  const brushes: { id: 'see' | 'back' | S.Kind; text: string }[] = [
    { id: 'see', text: '보기' },
    ...[...S.usedWork(data), 'O' as const].map((id) => ({ id, text: S.nameOf(data, id) })),
    { id: 'back', text: data.cycle ? '원래대로' : '비우기' },
  ];
  const lastMonth = S.addMonths(S.monthOf(today), 24);
  const firstMonth = S.addMonths(S.monthOf(today), -12);
  return (
    <main className="page has-cta">
      <section className="card cal">
        <div className="row-between">
          <button type="button" className="step" aria-label="이전 달" disabled={month <= firstMonth} onClick={() => setMonth(S.addMonths(month, -1))}>
            ‹
          </button>
          <h1>
            {y}년 {m}월
          </h1>
          <button type="button" className="step" aria-label="다음 달" disabled={month >= lastMonth} onClick={() => setMonth(S.addMonths(month, 1))}>
            ›
          </button>
        </div>
        <div className="grid head" aria-hidden="true">
          {S.WEEK.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="grid">
          {days.map((day, i) => {
            const kind = S.kindAt(data, day);
            const both = S.bothOff(data, day);
            return (
              <button
                key={day}
                type="button"
                className={`day ${day === today ? 'today' : ''} ${day === sel ? 'sel' : ''}`}
                style={i === 0 ? { gridColumnStart: S.weekday(day) + 1 } : undefined}
                aria-label={`${m}월 ${i + 1}일 ${S.nameOf(data, kind)}${data.changes[day] ? ' 바꾼 날' : ''}${both ? ' 같이 쉬는 날' : ''}`}
                onClick={() => tap(day)}
              >
                <b>{i + 1}</b>
                <i className={`tile k${kind ?? 'X'} ${data.changes[day] && data.cycle ? 'changed' : ''}`}>{kind ? short(S.nameOf(data, kind)) : ''}</i>
                <em className={both ? 'both' : ''} />
              </button>
            );
          })}
        </div>
        <p className="legend">
          {data.mate && (
            <span>
              <em className="both" /> 같이 쉬는 날
            </span>
          )}
          {data.cycle && (
            <span>
              <i className="tile kX changed" /> 직접 바꾼 날
            </span>
          )}
        </p>
        <p className="counts" role="status">
          {S.countMonth(data, month).map((c) => (
            <span key={c.kind}>
              {S.nameOf(data, c.kind)} {c.n}일
            </span>
          ))}
        </p>
      </section>
      <section className="card">
        <h2>{S.dateText(sel)}</h2>
        <p className="detail">
          <b>{S.nameOf(data, k)}</b>
          {k && k !== 'O' && <span> {S.slotText(data.slots[k])}</span>}
        </p>
        <p className="row-label">근무 바꾸기</p>
        <div className="brushes" role="group" aria-label="근무 바꾸기">
          {brushes.map((b) => (
            <button key={b.id} type="button" className={`ghost ${brush === b.id ? 'on' : ''}`} aria-pressed={brush === b.id} onClick={() => setBrush(b.id)}>
              {b.text}
            </button>
          ))}
        </div>
        <p className="hint">{brush === 'see' ? '바꿀 근무를 고른 뒤 달력 날짜를 누르세요.' : '이제 달력에서 바꿀 날짜를 누르세요. 여러 날을 이어 눌러도 돼요.'}</p>
      </section>
      <p className="foot">공휴일은 표시하지 않아요. 바꾼 내용은 바로 저장돼요.</p>
      <div className="cta fixed">
        <Button
          display="block"
          size="xlarge"
          disabled={!S.countMonth(data, month).length}
          onClick={async () => {
            const ok = await copyText(S.monthText(data, month));
            setToast(ok ? '복사했어요. 대화방에 붙여 넣어 보세요' : '복사하지 못했어요. 다시 눌러 주세요');
          }}
        >
          {m}월 근무표 복사
        </Button>
      </div>
    </main>
  );
}

// ───────── 같이 쉬는 날 ─────────
const MATE_NAMES: Record<S.Kind, string> = { D: '주간', E: '저녁', N: '야간', O: '쉼' };
function MateScreen({ today, data, setData, setToast, go }: P) {
  const [m, setM] = useState<S.Mate>(() => data.mate ?? { name: '', mode: 'week', off: [0, 6], cycle: '', anchor: today });
  const [idx, setIdx] = useState(() => S.indexOf(m.cycle, m.anchor, today));
  const set = (x: Partial<S.Mate>) => setM((o) => ({ ...o, ...x }));
  const ok = m.mode === 'week' ? m.off.length > 0 : m.cycle.includes('O');
  const save = () => {
    setData({ ...data, mate: { ...m, name: S.cleanText(m.name, S.MATE_LEN, '가족'), anchor: S.anchorFor(today, idx) } });
    setToast('같이 쉬는 날을 찾았어요');
    haptic('success');
    go('home');
  };
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>상대 쉬는 날</h1>
      </div>
      <section className="card">
        <Field id="m-name" variant="box" label="부르는 이름" value={m.name} placeholder="예: 배우자, 엄마" onChange={(e) => set({ name: S.cut(e.target.value, S.MATE_LEN) })} />
        <p className="row-label">상대는 언제 쉬나요?</p>
        <div className="seg">
          <SegmentedControl value={m.mode} onChange={(v: string) => set({ mode: v as S.Mate['mode'] })}>
            <SegmentedControl.Item value="week">요일마다</SegmentedControl.Item>
            <SegmentedControl.Item value="shift">교대근무</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        {m.mode === 'week' ? (
          <div className="weekdays" role="group" aria-label="쉬는 요일">
            {S.WEEK.map((w, i) => {
              const on = m.off.includes(i);
              return (
                <button key={w} type="button" className={`ghost ${on ? 'on' : ''}`} aria-label={`${w}요일 쉼`} aria-pressed={on} onClick={() => set({ off: on ? m.off.filter((x) => x !== i) : [...m.off, i] })}>
                  {w}
                </button>
              );
            })}
          </div>
        ) : (
          <CycleEditor
            cycle={m.cycle}
            idx={idx}
            names={(k) => MATE_NAMES[k]}
            kinds={['D', 'E', 'N', 'O']}
            onCycle={(cycle) => {
              set({ cycle });
              setIdx(Math.min(idx, Math.max(0, cycle.length - 1)));
            }}
            onIdx={setIdx}
          />
        )}
      </section>
      {data.mate && (
        <div className="actions">
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setData({ ...data, mate: null });
              setToast('상대 쉬는 날을 뺐어요');
              go('home');
            }}
          >
            같이 쉬는 날 그만 보기
          </button>
        </div>
      )}
      <p className="foot">상대에게 알림이 가지 않아요. 이름과 쉬는 날은 이 휴대폰에만 저장돼요.</p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" disabled={!ok} onClick={save}>
          같이 쉬는 날 찾기
        </Button>
      </div>
    </main>
  );
}
