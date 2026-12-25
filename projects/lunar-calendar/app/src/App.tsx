import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import * as L from './lib/lunar';
import { copyText, haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'keun-eumnyeok-dallyeok.v1';
type Screen = 'home' | 'family' | 'market' | 'find';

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
function useToday(): L.Ymd {
  const [n, setN] = useState(() => L.num(L.today(new Date())));
  useEffect(() => {
    const read = () => setN(L.num(L.today(new Date())));
    const t = setInterval(read, 60000);
    document.addEventListener('visibilitychange', read);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', read);
    };
  }, []);
  return L.fromNum(n);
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

function Moon({ l }: { l: L.Lunar }) {
  const m = L.moon(l);
  return (
    <svg className="moon" viewBox="-54 -54 108 108" role="img" aria-label={m.name}>
      <circle r="50" className="moon-dark" />
      {m.lit > 0.005 && <path d={L.moonPath(m.lit, m.right, 50)} className="moon-lit" />}
    </svg>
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

function Pick({ id, label, value, unit, options, onChange }: { id: string; label: string; value: number; unit: string; options: number[]; onChange: (v: number) => void }) {
  return (
    <div className="field">
      <label className="row-label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="pick" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
            {unit}
          </option>
        ))}
      </select>
    </div>
  );
}
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** 두 번 눌러야 지워지는 버튼 */
function RemoveButton({ name, onRemove }: { name: string; onRemove: () => void }) {
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!ask) return;
    const t = setTimeout(() => setAsk(false), 3000);
    return () => clearTimeout(t);
  }, [ask]);
  return (
    <button type="button" className="link-btn danger" aria-label={ask ? `${name} 한 번 더 누르면 지워요` : `${name} 지우기`} onClick={() => (ask ? onRemove() : setAsk(true))}>
      {ask ? '정말 지우기' : '지우기'}
    </button>
  );
}

function Main() {
  const now = useToday();
  const [data, setData] = useState<L.Data | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = L.restore(raw);
      setData(r.data);
      if (r.broken) setToast('저장된 내용을 읽지 못해 새로 시작했어요');
    });
  }, []);
  useEffect(() => {
    if (data) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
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
  const addFamily = (e: Omit<L.Family, 'id'>) => {
    if (data.family.length >= L.FAMILY_MAX) {
      setToast(`집안 날은 ${L.FAMILY_MAX}개까지 넣을 수 있어요`);
      return false;
    }
    const ev = { ...e, id: L.newId(data.family.map((x) => x.id)), name: L.cleanName(e.name, L.KIND_NAME[e.kind]) };
    setData({ ...data, family: [...data.family, ev] });
    const c = L.nextFamily(ev, now);
    setToast(c ? `${ev.name}, 양력 ${c.date.y}년 ${c.date.m}월 ${c.date.d}일이에요` : `${ev.name}, 넣었어요`);
    haptic('success');
    return true;
  };
  const props = { now, data, setData, setToast, go: setScreen, addFamily };
  return (
    <>
      {screen === 'home' && <Home {...props} />}
      {screen === 'family' && <FamilyScreen {...props} />}
      {screen === 'market' && <MarketScreen {...props} />}
      {screen === 'find' && <FindScreen {...props} />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
type P = { now: L.Ymd; data: L.Data; setData: (d: L.Data) => void; setToast: (s: string) => void; go: (s: Screen) => void; addFamily: (e: Omit<L.Family, 'id'>) => boolean };

function Line({ title, children, right, hot }: { title: string; children?: ReactNode; right: string; hot?: boolean }) {
  return (
    <li className={`line ${hot ? 'hot' : ''}`}>
      <div>
        <b>{title}</b>
        {children && <span>{children}</span>}
      </div>
      <strong>{right}</strong>
    </li>
  );
}

// ───────── 첫 화면 ─────────
function Home({ now, data, setToast, go }: P) {
  const l = L.toLunar(now);
  const todayMarks = L.marks(now);
  const term = L.nextTerm(now);
  const coming = L.comingAll(data.family, now);
  const noted = todayMarks.find((x) => x.note);
  return (
    <main className="page has-cta">
      <section className="card today">
        <p className="solar">{L.dateText(now)}</p>
        {l && (
          <div className="today-row">
            <div>
              <p className="small">오늘은 음력{l.leap ? ' 윤달' : ''}</p>
              <p className="lunar">
                <span>{l.m}월</span> <span>{l.d}일</span>
              </p>
            </div>
            <Moon l={l} />
          </div>
        )}
        {l && <p className="moon-name">{L.moon(l).name}</p>}
        {todayMarks.length > 0 && (
          <div className="chips">
            {todayMarks.map((x) => (
              <span key={x.name} className="chip">
                {x.name}
              </span>
            ))}
          </div>
        )}
        {noted && <p className="hint">{noted.note}</p>}
      </section>

      <section className="card">
        <div className="row-between">
          <h2>장날</h2>
          <button type="button" className="link-btn" onClick={() => go('market')}>
            {data.markets.length ? '장날 고치기' : '우리 동네 장날 넣기'}
          </button>
        </div>
        {data.markets.length === 0 ? (
          <p className="hint">2·7장, 5·10장처럼 닷새마다 서는 장을 골라 두면 오늘 장이 서는지 바로 보여요.</p>
        ) : (
          <ul className="lines">
            {data.markets.map((k) => {
              const n = L.nextMarket(k, now);
              return (
                <Line key={k.id} title={k.name} right={n.left === 0 ? '오늘 장날' : L.leftText(n.left)} hot={n.left === 0}>
                  {L.endLabel(k.end)}장 · {L.dateText(n.date)}
                </Line>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card">
        <div className="row-between">
          <h2>집안 날</h2>
          <button type="button" className="link-btn" onClick={() => go('family')}>
            {data.family.length ? '더하기·고치기' : '제사·생일 넣기'}
          </button>
        </div>
        {coming.length === 0 ? (
          <p className="hint">음력 제사와 생일을 한 번 넣어 두면 해마다 양력 며칠인지, 며칠 남았는지 알려 드려요.</p>
        ) : (
          <ul className="lines">
            {coming.slice(0, 4).map((c) => (
              <Line key={c.ev.id} title={c.ev.name} right={L.leftText(c.left)} hot={c.left <= 7}>
                음력 {c.ev.m}월 {c.ev.d}일 · {c.date.y !== now.y ? `${c.date.y}년 ` : ''}
                {L.dateText(c.date)}
              </Line>
            ))}
          </ul>
        )}
        {coming.length > 4 && <p className="hint">이 밖에 {coming.length - 4}개가 더 있어요.</p>}
      </section>

      {term && (
        <section className="card">
          <ul className="lines">
            <Line title={`다음 절기 ${L.TERM_NAMES[term.index]}`} right={L.leftText(term.left)}>
              {L.dateText(term.date)}
            </Line>
          </ul>
          <p className="hint">{L.TERM_NOTES[term.index]}</p>
        </section>
      )}

      <Calendar now={now} data={data} />

      <div className="actions">
        <button type="button" className="ghost" onClick={() => go('find')}>
          음력·양력 바꿔 보기
        </button>
      </div>
      <p className="foot">
        달 모양은 음력 날짜로 그린 어림이에요.
        <br />
        대체공휴일과 임시공휴일은 나오지 않아요.
        <br />
        넣은 내용은 이 휴대폰에만 저장돼요.
      </p>
      <div className="cta fixed">
        {data.family.length === 0 ? (
          <Button display="block" size="xlarge" onClick={() => go('family')}>
            음력 제사·생일 넣기
          </Button>
        ) : (
          <Button
            display="block"
            size="xlarge"
            onClick={async () => {
              const ok = await copyText(L.familyText(data.family, now));
              setToast(ok ? '복사했어요. 가족 대화방에 붙여 넣어 보세요' : '복사하지 못했어요. 다시 눌러 주세요');
              if (ok) haptic('success');
            }}
          >
            가족에게 보낼 글 복사
          </Button>
        )}
      </div>
    </main>
  );
}

function Calendar({ now, data }: { now: L.Ymd; data: L.Data }) {
  const [ym, setYm] = useState(() => L.clampMonth(now.y, now.m));
  const [sel, setSel] = useState<L.Ymd>(now);
  const cells = L.monthCells(ym.y, ym.m);
  const move = (k: number) => {
    const next = L.clampMonth(ym.y, ym.m + k);
    setYm(next);
    setSel(next.y === now.y && next.m === now.m ? now : { ...next, d: 1 });
    haptic('tickWeak');
  };
  const first = ym.y === L.CAL_FIRST.y && ym.m === L.CAL_FIRST.m;
  const last = ym.y === L.CAL_LAST.y && ym.m === L.CAL_LAST.m;
  const n = L.num(now);
  const sl = L.toLunar(sel);
  const selMarks = L.marks(sel);
  const selFamily = L.familyOn(data.family, sel);
  const selMarkets = data.markets.filter((k) => L.isMarket(k, sel));
  return (
    <section className="card cal">
      <div className="cal-head">
        <button type="button" className="step" aria-label="지난달" disabled={first} onClick={() => move(-1)}>
          ‹
        </button>
        <h2 aria-live="polite">
          {ym.y}년 {ym.m}월
        </h2>
        <button type="button" className="step" aria-label="다음 달" disabled={last} onClick={() => move(1)}>
          ›
        </button>
      </div>
      <div className="grid">
        {L.WEEK.map((w, i) => (
          <span key={w} className={`wd d${i}`}>
            {w}
          </span>
        ))}
        {cells.map((c, i) => {
          if (!c) return <span key={`b${i}`} />;
          const l = L.toLunar(c)!;
          const mark = L.marks(c).find((x) => x.short);
          const market = data.markets.some((k) => L.isMarket(k, c));
          const fam = L.familyOn(data.family, c);
          const on = L.num(c) === L.num(sel);
          const label = [`${c.m}월 ${c.d}일`, `음력 ${L.lunarText(l)}`, mark?.name, market && '장날', ...fam.map((f) => f.name)].filter(Boolean).join(', ');
          return (
            <button key={c.d} type="button" className={`cell d${i % 7} ${L.num(c) === n ? 'now' : ''} ${on ? 'on' : ''}`} aria-pressed={on} aria-label={label} onClick={() => setSel(c)}>
              <b>{c.d}</b>
              <span className="lu">
                {l.m}.{l.d}
              </span>
              <span className="mk">{mark?.short ?? ''}</span>
              <span className="dots" aria-hidden="true">
                {market && <i className="dot-m" />}
                {fam.length > 0 && <i className="dot-f" />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="legend">
        <span>
          <i className="dot-m" /> 장날
        </span>
        <span>
          <i className="dot-f" /> 집안 날
        </span>
        <span>작은 숫자는 음력</span>
      </div>
      <div className="detail" role="status">
        <b>{L.dateText(sel)}</b>
        {sl && <span>음력 {L.lunarText(sl)}</span>}
        {[...selMarks.map((x) => x.name), ...selMarkets.map((k) => `${k.name} 서는 날`), ...selFamily.map((f) => f.name)].map((t, i) => (
          <span key={i} className="strong">
            {t}
          </span>
        ))}
      </div>
    </section>
  );
}

// ───────── 집안 날 ─────────
function FamilyScreen({ now, data, setData, setToast, go, addFamily }: P) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<L.Kind>('jesa');
  const [m, setM] = useState(1);
  const [d, setD] = useState(1);
  const list = L.comingAll(data.family, now);
  const preview = L.nextFamily({ id: '', name: '', kind, m, d }, now);
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>집안 날</h1>
      </div>
      <section className="card">
        <h2>새로 넣기</h2>
        <div className="seg">
          <SegmentedControl value={kind} onChange={(v: string) => setKind(v as L.Kind)}>
            <SegmentedControl.Item value="jesa">제사</SegmentedControl.Item>
            <SegmentedControl.Item value="birth">생일</SegmentedControl.Item>
            <SegmentedControl.Item value="etc">그 밖</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        <Field id="fam-name" variant="box" label="이름" value={name} placeholder={kind === 'birth' ? '예: 어머니 생신' : kind === 'jesa' ? '예: 할아버지 제사' : '예: 가족 모임'} onChange={(e) => setName([...e.target.value].slice(0, L.NAME_LEN).join(''))} />
        <div className="row2">
          <Pick id="fam-m" label="음력 달" unit="월" value={m} options={range(1, 12)} onChange={setM} />
          <Pick id="fam-d" label="음력 날" unit="일" value={d} options={range(1, 30)} onChange={setD} />
        </div>
        {preview && (
          <p className="answer" role="status">
            다가오는 날은 {preview.date.y}년 {L.dateText(preview.date)}
            {preview.short && <small>그달은 29일까지라 29일로 보여 드려요</small>}
          </p>
        )}
        <Button display="block" size="xlarge" variant="weak" className="weak-btn" onClick={() => addFamily({ name, kind, m, d }) && setName('')}>
          넣기
        </Button>
        <div className="center">
          <button type="button" className="link-btn" onClick={() => go('find')}>
            양력 날짜만 알아요
          </button>
        </div>
      </section>
      {list.length > 0 && (
        <section className="card">
          <h2>넣은 날 {list.length}개</h2>
          <ul className="lines">
            {list.map((c) => (
              <li key={c.ev.id} className="line">
                <div>
                  <b>{c.ev.name}</b>
                  <span>
                    음력 {c.ev.m}월 {c.ev.d}일
                    {c.short ? ' (29일까지인 달)' : ''}
                  </span>
                  <span>
                    {c.date.y}년 {L.dateText(c.date)}
                  </span>
                </div>
                <RemoveButton
                  name={c.ev.name}
                  onRemove={() => {
                    setData({ ...data, family: data.family.filter((x) => x.id !== c.ev.id) });
                    setToast(`${c.ev.name}, 지웠어요`);
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="foot">
        윤달에 든 날은 평달 날짜로 넣어 주세요. 윤달은 해마다 오지 않아요.
        <br />
        제사를 전날 밤에 지내는 집은 하루 앞을 함께 봐 주세요.
      </p>
      <Done go={go} />
    </main>
  );
}

function Done({ go }: { go: (s: Screen) => void }) {
  return (
    <div className="cta fixed">
      <Button display="block" size="xlarge" onClick={() => go('home')}>
        다 했어요
      </Button>
    </div>
  );
}

// ───────── 장날 ─────────
function MarketScreen({ now, data, setData, setToast, go }: P) {
  const [name, setName] = useState('');
  const [end, setEnd] = useState<number | null>(null);
  const full = data.markets.length >= L.MARKETS_MAX;
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>우리 동네 장날</h1>
      </div>
      {data.markets.length > 0 && (
        <section className="card">
          <h2>넣은 장</h2>
          <ul className="lines">
            {data.markets.map((k) => (
              <li key={k.id} className="line">
                <div>
                  <b>{k.name}</b>
                  <span>
                    {L.endLabel(k.end)}장 · {L.leftText(L.nextMarket(k, now).left)}
                  </span>
                </div>
                <RemoveButton
                  name={k.name}
                  onRemove={() => {
                    setData({ ...data, markets: data.markets.filter((x) => x.id !== k.id) });
                    setToast(`${k.name}, 지웠어요`);
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {full ? (
        <p className="foot">장은 {L.MARKETS_MAX}곳까지 넣을 수 있어요. 바꾸려면 하나를 지워 주세요.</p>
      ) : (
        <section className="card">
          <h2>며칠에 서는 장인가요?</h2>
          <div className="ends" role="group" aria-label="장날 고르기">
            {L.MARKET_ENDS.map((e) => (
              <button key={e} type="button" className={`end ${end === e ? 'on' : ''}`} aria-pressed={end === e} onClick={() => setEnd(e)}>
                {L.endLabel(e)}
              </button>
            ))}
          </div>
          <p className={end === null ? 'hint' : 'answer'} role="status">
            {end === null ? '날짜 끝자리로 고르세요. 2·7장은 2일, 7일, 12일, 17일, 22일, 27일에 서요.' : `${L.marketDays(end).join('일, ')}일에 서는 장이에요`}
          </p>
          <Field id="mk-name" variant="box" label="장 이름(안 써도 돼요)" value={name} placeholder="예: 우리 동네 장" onChange={(e) => setName([...e.target.value].slice(0, L.NAME_LEN).join(''))} />
          <Button
            display="block"
            size="xlarge"
            variant="weak"
            className="weak-btn"
            disabled={end === null}
            onClick={() => {
              if (end === null) return;
              const k = { id: L.newId(data.markets.map((x) => x.id)), name: L.cleanName(name, '우리 동네 장'), end };
              setData({ ...data, markets: [...data.markets, k] });
              setToast(`${k.name}, 넣었어요`);
              setName('');
              setEnd(null);
              haptic('success');
            }}
          >
            넣기
          </Button>
        </section>
      )}
      <p className="foot">31일과 명절에는 장마다 달라요. 멀리 가실 때는 장터에 한 번 물어봐 주세요.</p>
      <Done go={go} />
    </main>
  );
}

// ───────── 음력·양력 바꿔 보기 ─────────
function FindScreen({ go, addFamily }: P) {
  const [dir, setDir] = useState<'toLunar' | 'toSolar'>('toLunar');
  const [y, setY] = useState(1965);
  const [m, setM] = useState(1);
  const [d, setD] = useState(1);
  const [leap, setLeap] = useState(false);
  const solarIn = dir === 'toLunar';
  const hasLeap = !solarIn && L.leapMonth(y) === m;
  const useLeap = hasLeap && leap;
  const maxD = solarIn ? L.daysInMonth(y, m) : (L.lunarMonths(y).find((x) => x.m === m && x.leap === useLeap)?.len ?? 30);
  const day = Math.min(d, maxD);
  const l = solarIn ? L.toLunar({ y, m, d: day }) : null;
  const s = solarIn ? null : L.toSolar(y, m, day, useLeap);
  const lm = solarIn ? l : { m, d: day, leap: useLeap };
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>음력·양력 바꿔 보기</h1>
      </div>
      <section className="card">
        <div className="seg">
          <SegmentedControl value={dir} onChange={(v: string) => setDir(v as 'toLunar' | 'toSolar')}>
            <SegmentedControl.Item value="toLunar">양력 → 음력</SegmentedControl.Item>
            <SegmentedControl.Item value="toSolar">음력 → 양력</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        <Pick id="fd-y" label={solarIn ? '양력 해' : '음력 해'} unit="년" value={y} options={range(1931, L.LUNAR_LAST)} onChange={setY} />
        <div className="row2">
          <Pick id="fd-m" label="달" unit="월" value={m} options={range(1, 12)} onChange={setM} />
          <Pick id="fd-d" label="날" unit="일" value={day} options={range(1, maxD)} onChange={setD} />
        </div>
        {hasLeap && (
          <button type="button" role="checkbox" aria-checked={leap} className={`ghost ${leap ? 'on' : ''}`} onClick={() => setLeap(!leap)}>
            {leap ? '✓ ' : ''}윤{m}월이에요
          </button>
        )}
        <div className="answer big" role="status">
          <small>{solarIn ? '음력으로는' : '양력으로는'}</small>
          {l && `${l.y}년 ${L.lunarText(l)}`}
          {s && `${s.date.y}년 ${L.dateText(s.date)}`}
        </div>
        {lm && (
          <Button display="block" size="xlarge" variant="weak" className="weak-btn" onClick={() => addFamily({ name: '음력 생일', kind: 'birth', m: lm.m, d: lm.d })}>
            이 음력 날을 생일로 넣기
          </Button>
        )}
        {lm?.leap && <p className="hint">윤달은 해마다 오지 않아서 평달 {lm.m}월 날짜로 넣어요.</p>}
      </section>
      <p className="foot">
        1931년부터 {L.LUNAR_LAST}년까지 볼 수 있어요. 한국 음력 기준이에요.
      </p>
      <Done go={go} />
    </main>
  );
}
