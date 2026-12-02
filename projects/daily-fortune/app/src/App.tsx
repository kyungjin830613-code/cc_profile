import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, useAppearance } from '@toss/tds-mobile';
import { emptySvg, signSvg, starPath, ttiSvg } from './lib/art';
import { FIELD_IDS, FIELD_NAME, type FieldId } from './lib/content/fields';
import { addDays, dayNum, kstDay, monthDays, parts, prettyBirth, prettyDay, weekdayLabel } from './lib/dates';
import { STAR_MOOD, TAB_NAME, fortuneOf, minutesToPreview, subjectOf, tomorrowOpen, weekFlow, type Fortune, type Tab } from './lib/fortune';
import { NOTICE, cardMessage, drawShareCard, type CardInput } from './lib/shareImage';
import { FRIEND_MAX, NAME_MAX, addFriend, cleanName, emptyData, markChecked, removeFriend, restore, serialize, streak, type Data } from './lib/store';
import { haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { MIN_BIRTH, SIGNS, TTI, birthProblem, lichunDay, signOf, signRange, todaysMatch, ttiName, ttiOf } from './lib/zodiac';
import { popTarget, type Nav, type Screen } from './lib/nav';

const STORE_KEY = 'oneul-unse-han-jang.v1';

/** 생년월일을 다 골랐는데 쓸 수 없을 때 알려 주는 말 */
const BIRTH_HINT = { future: '오늘 이후 날짜는 고를 수 없어요. 태어난 날을 다시 골라 주세요.', 'too-old': '1920년 이후 날짜만 고를 수 있어요.' } as const;
function BirthHint({ birth, today }: { birth: string; today: string }) {
  const p = birthProblem(birth, today);
  return p === 'future' || p === 'too-old' ? (
    <p className="error pad-x" role="alert">
      {BIRTH_HINT[p]}
    </p>
  ) : null;
}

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

function Svg({ svg, className = '' }: { svg: string; className?: string }) {
  return <span className={`svg ${className}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** 별 5개(기분 표시) */
function Stars({ n, size = 22, label = true }: { n: number; size?: number; label?: boolean }) {
  return (
    <span className="stars" role="img" aria-label={`별 다섯 개 가운데 ${n}개, ${STAR_MOOD[n]}`}>
      <svg viewBox="0 0 120 24" width={size * 5} height={size} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={starPath(12 + i * 24, 12.5, 11)} className={i < n ? 'star on' : 'star'} />
        ))}
      </svg>
      {label && <span className="star-mood">{STAR_MOOD[n]}</span>}
    </span>
  );
}

/** 분야 아이콘(글자 없음) */
function FieldIcon({ id }: { id: FieldId }) {
  const paths: Record<FieldId, ReactNode> = {
    mind: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
    money: (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M9 9.5l3 4l3-4M12 13.5V17M9.5 13h5" fill="none" className="cut" />
      </>
    ),
    work: <path d="M4 6.5C6.5 5 9.5 5 12 6.8C14.5 5 17.5 5 20 6.5V18c-2.5-1.4-5.5-1.4-8 .5c-2.5-1.9-5.5-1.9-8-.5Z" />,
    body: <path d="M6 18C6 10 11 5 19 5c0 8-5 13-13 13Zm0 0l7-7" />,
  };
  return (
    <span className={`f-icon f-${id}`} aria-hidden="true">
      <svg viewBox="0 0 24 24">{paths[id]}</svg>
    </span>
  );
}

const firstSentence = (s: string) => {
  const i = s.indexOf('. ');
  return i > 0 ? s.slice(0, i + 1) : s;
};
const restSentence = (s: string) => {
  const i = s.indexOf('. ');
  return i > 0 ? s.slice(i + 2) : '';
};

/** 생년월일 고르기(년·월·일) */
function BirthPicker({ value, onChange, today, idp }: { value: string; onChange: (v: string) => void; today: string; idp: string }) {
  const [y, m, d] = value ? value.split('-').map(Number) : [0, 0, 0];
  const ty = parts(today).y;
  const years = Array.from({ length: ty - 1920 + 1 }, (_, i) => ty - i);
  const dim = y && m ? new Date(Date.UTC(y, m, 0)).getUTCDate() : 31;
  const set = (ny: number, nm: number, nd: number) => {
    if (!ny || !nm || !nd) {
      onChange(`${ny || 0}-${String(nm || 0).padStart(2, '0')}-${String(nd || 0).padStart(2, '0')}`);
      return;
    }
    const max = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
    onChange(`${ny}-${String(nm).padStart(2, '0')}-${String(Math.min(nd, max)).padStart(2, '0')}`);
  };
  return (
    <div className="birth-pick">
      <label className="sel">
        <span>태어난 해</span>
        <select id={`${idp}-y`} value={y || ''} onChange={(e) => set(Number(e.target.value), m, d)}>
          <option value="">년</option>
          {years.map((v) => (
            <option key={v} value={v}>
              {v}년
            </option>
          ))}
        </select>
      </label>
      <label className="sel">
        <span>월</span>
        <select id={`${idp}-m`} value={m || ''} onChange={(e) => set(y, Number(e.target.value), d)}>
          <option value="">월</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((v) => (
            <option key={v} value={v}>
              {v}월
            </option>
          ))}
        </select>
      </label>
      <label className="sel">
        <span>일</span>
        <select id={`${idp}-d`} value={d || ''} onChange={(e) => set(y, m, Number(e.target.value))}>
          <option value="">일</option>
          {Array.from({ length: dim }, (_, i) => i + 1).map((v) => (
            <option key={v} value={v}>
              {v}일
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

const validBirth = (b: string, today: string) => /^\d{4}-\d{2}-\d{2}$/.test(b) && b >= MIN_BIRTH && b <= today && !b.includes('-00') && !b.startsWith('0');

/** 띠·별자리 미리 보기 한 줄 + 입춘 안내 */
function BirthInfo({ birth }: { birth: string }) {
  const t = ttiOf(birth);
  const s = signOf(birth);
  const { y, m, d } = parts(birth);
  const lc = lichunDay(y);
  let note = '';
  if (t.onLichun) note = `입춘(2월 ${lc}일) 당일에 태어났어요. 태어난 시각에 따라 띠가 달라질 수 있어 이 앱은 ${ttiName(t.tti)}로 봐요.`;
  else if (m === 1 || (m === 2 && d < lc)) note = `입춘(2월 ${lc}일) 전에 태어나 지난해 띠인 ${ttiName(t.tti)}로 봐요.`;
  else if (t.nearNewYear) note = `입춘(2월 ${lc}일)이 지나 ${ttiName(t.tti)}로 봐요.`;
  return (
    <div className="birth-info" aria-live="polite">
      <div className="bi-row">
        <Svg svg={ttiSvg(t.tti, 'bi-t')} className="bi-svg" />
        <div>
          <b>{ttiName(t.tti)}</b>
          <small>{String(t.year).slice(2)}년생 띠</small>
        </div>
        <Svg svg={signSvg(s, 'bi-s')} className="bi-svg" />
        <div>
          <b>{SIGNS[s].name}</b>
          <small>{signRange(s)}</small>
        </div>
      </div>
      {note && <p className="bi-note">{note}</p>}
    </div>
  );
}

export default function App() {
  const dark = useDark();
  const [stored, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [screen, setScreen] = useState<Screen>('home');
  const [introStep, setIntroStep] = useState(0);
  const [birthDraft, setBirthDraft] = useState('');
  const [field, setField] = useState<FieldId>('mind');
  const [fName, setFName] = useState('');
  const [fBirth, setFBirth] = useState('');
  const [fError, setFError] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  const today = kstDay(now);
  // 앱을 열면 늘 오늘의 운세(홈)부터 보이므로, 그날 연 것 = 오늘 운세 확인 도장. 자정이 지나면 새 날짜로 다시 찍힌다.
  const data = useMemo(() => (loaded && stored.onboarded ? markChecked(stored, today) : stored), [loaded, stored, today]);

  // 처음: 저장 값 복원 → 첫 화면
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw, kstDay(Date.now()));
      setData(d);
      setBirthDraft(d.birth ?? '');
      const first: Screen = d.onboarded ? 'home' : 'intro';
      setScreen(first);
      try {
        window.history.replaceState({ screen: first } satisfies Nav, '');
      } catch {
        /* 기록 못 해도 화면은 뜬다 */
      }
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  // 시계: 30초마다 + 앱에 돌아오면 바로(자정 넘김·밤 9시 미리보기 열림)
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', tick);
    };
  }, []);


  // 휴대폰 '뒤로'
  const onboardedRef = useRef(false);
  useEffect(() => {
    onboardedRef.current = stored.onboarded;
  }, [stored.onboarded]);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const st = e.state as Nav | null;
      setStatus('');
      setShareImg('');
      if (st?.field) setField(st.field as FieldId);
      const t = popTarget(st, onboardedRef.current);
      setIntroStep(t.step);
      setScreen(t.screen);
      // 생년월일을 넣은 뒤 남아 있는 안내 기록은 건너뛴다(홈에서 뒤로 = 앱 닫기)
      if (t.skip) window.history.back();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const go = (s: Screen, extra: Omit<Nav, 'screen'> = {}, replace = false) => {
    setStatus('');
    setShareImg('');
    if (extra.field) setField(extra.field as FieldId);
    const st: Nav = { screen: s, ...extra };
    try {
      if (replace) window.history.replaceState(st, '');
      else window.history.pushState(st, '');
    } catch {
      /* 기록 못 해도 화면은 바뀐다 */
    }
    setScreen(s);
  };
  const back = () => {
    const st = window.history.state as Nav | null;
    if (st?.screen && st.screen !== 'home' && st.screen !== 'intro' && window.history.length > 1) window.history.back();
    else go(data.onboarded ? 'home' : 'intro', {}, true);
  };

  // ── 계산 ──
  const tab: Tab = data.tab;
  const birth = data.birth ?? '1990-01-01';
  const subject = useMemo(() => subjectOf(birth, tab), [birth, tab]);
  const fortune = useMemo(() => fortuneOf(subject, today), [subject, today]);
  const tomorrow = addDays(today, 1);
  const tFortune = useMemo(() => fortuneOf(subject, tomorrow), [subject, tomorrow]);
  const open = tomorrowOpen(now);
  const week = useMemo(() => weekFlow(subject, today, now), [subject, today, now]);
  const myTti = ttiOf(birth).tti;
  const match = todaysMatch(myTti, dayNum(today));
  const run = streak(data, today);
  const art = (tb: Tab, idx: number, id: string) => (tb === 'tti' ? ttiSvg(idx, id) : signSvg(idx, id));

  const setTab = (t: Tab) => {
    if (t === tab) return;
    haptic('tickWeak');
    setData((d) => ({ ...d, tab: t }));
  };

  const saveBirth = () => {
    if (!validBirth(birthDraft, today)) return;
    haptic('success');
    const first = !data.onboarded;
    setData((d) => ({ ...d, birth: birthDraft, onboarded: true }));
    if (first) go('home', {}, true);
    else {
      setToast('생년월일을 바꿨어요');
      back();
    }
  };

  const doAddFriend = () => {
    const r = addFriend(data, fName, fBirth, today);
    if (r.error) {
      haptic('tickWeak');
      setFError({ full: `친구·가족은 ${FRIEND_MAX}명까지 저장할 수 있어요.`, name: '부를 이름을 적어 주세요.', birth: '생년월일을 모두 골라 주세요.' }[r.error]);
      return;
    }
    haptic('success');
    setData(r.data);
    setFName('');
    setFBirth('');
    setFError('');
    setToast('저장했어요');
    back();
  };

  const cardIn: CardInput = useMemo(() => ({ fortune, index: subject.index }), [fortune, subject.index]);
  useEffect(() => {
    if (screen !== 'share') return;
    let alive = true;
    const t = setTimeout(() => {
      drawShareCard(cardIn)
        .then((url) => alive && setShareImg(url))
        .catch(() => alive && setStatus('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'));
    }, 60);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [screen, cardIn]);

  const doShare = async () => {
    if (!shareImg) return;
    setBusy(true);
    const r = await shareCard(shareImg, `oneul-unse-${today}.png`, cardMessage(cardIn));
    setBusy(false);
    haptic('success');
    setStatus(
      {
        'saved-shared': '카드를 사진첩에 저장하고 공유창을 열었어요',
        saved: '카드를 사진첩에 저장했어요',
        'web-shared': '공유했어요',
        copied: '글을 복사했어요. 카드는 길게 눌러 저장하세요',
        'show-image': '카드를 길게 눌러 저장하세요',
        cancelled: '',
      }[r],
    );
  };

  if (!loaded) return <div className="page boot" aria-busy="true" />;

  const foot = (
    <footer className="foot">
      <p className="notice">{NOTICE}</p>
      <p className="foot-sub">중요한 결정은 스스로 판단하세요. 생년월일은 이 기기에만 저장돼요.</p>
    </footer>
  );
  const backBar = (title: string) => (
    <header className="bar">
      <button className="icon-btn" onClick={back} aria-label="뒤로">
        <span aria-hidden="true" className="chev-l" />
      </button>
      <h1>{title}</h1>
    </header>
  );
  const toastEl = toast ? (
    <p className="toast" role="status">
      {toast}
    </p>
  ) : null;

  const tabs = (
    <div className="tabs" role="tablist" aria-label="운세 종류">
      {(['tti', 'star'] as Tab[]).map((t) => (
        <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
          {TAB_NAME[t]}
        </button>
      ))}
    </div>
  );

  const hero = (f: Fortune, label: string, dayLine: string, id: string) => (
    <section className="hero" aria-label={`${label} 총운`}>
      <div className="hero-top">
        <Svg svg={art(f.tab, subject.index, id)} className="hero-svg" />
        <div className="hero-who">
          <p className="hero-day">{dayLine}</p>
          <h2>{label}</h2>
          <Stars n={f.stars} />
        </div>
      </div>
      <p className="hero-total">{f.total}</p>
    </section>
  );

  const lucky = (f: Fortune) => (
    <section className="card lucky" aria-label="오늘의 행운">
      <h2>오늘의 행운</h2>
      <ul className="lucky-grid">
        <li>
          <span className="swatch" style={{ background: f.color.hex }} aria-hidden="true" />
          <small>행운 색</small>
          <b>{f.color.name}</b>
        </li>
        <li>
          <span className="l-num" aria-hidden="true">
            {f.number}
          </span>
          <small>행운 숫자</small>
          <b>{f.number}</b>
        </li>
        <li>
          <span className="l-dir" aria-hidden="true">
            <span />
          </span>
          <small>행운 방향</small>
          <b>{f.direction}</b>
        </li>
        <li>
          <span className="l-thing" aria-hidden="true" />
          <small>행운 물건</small>
          <b>{f.thing}</b>
        </li>
      </ul>
    </section>
  );

  // ── 첫 사용 안내 ──
  if (screen === 'intro') {
    const steps = [
      { svg: ttiSvg(6, 'i1'), svg2: signSvg(10, 'i1s'), title: '띠와 별자리로 보는\n오늘의 운세 한 장', body: '생년월일만 넣으면 띠와 별자리를 알아서 찾아\n매일 새로운 운세를 보여 드려요.' },
      { svg: ttiSvg(3, 'i2'), svg2: signSvg(4, 'i2s'), title: '하루 한 번,\n가볍게 열어 보세요', body: '마음·관계, 돈, 일·공부, 컨디션 운세와\n행운 색·숫자, 좋은 시간대까지 한눈에.\n밤 9시엔 내일 운세도 미리 볼 수 있어요.' },
    ];
    const s = steps[introStep];
    return (
      <main className="page intro">
        <div className="intro-art" aria-hidden="true">
          <Svg svg={s.svg} className="intro-svg a" />
          <Svg svg={s.svg2} className="intro-svg b" />
        </div>
        <section className="intro-card" aria-live="polite">
          <p className="step-dots" aria-label={`안내 ${introStep + 1}/3`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </p>
          <h1 className="pre">{s.title}</h1>
          <p className="muted pre">{s.body}</p>
        </section>
        <div className="cta">
          {introStep === 0 ? (
            <Button
              display="block"
              size="xlarge"
              onClick={() => {
                // 안내 2장도 기록에 남겨, 뒤로를 누르면 앱을 닫지 않고 1장으로 돌아간다
                try {
                  window.history.pushState({ screen: 'intro', step: 1 } satisfies Nav, '');
                } catch {
                  /* 기록 못 해도 다음 장은 뜬다 */
                }
                setIntroStep(1);
              }}
            >
              다음
            </Button>
          ) : (
            <Button display="block" size="xlarge" onClick={() => go('birth')}>
              생년월일 넣기
            </Button>
          )}
          <p className="intro-notice">{NOTICE}</p>
        </div>
      </main>
    );
  }

  // ── 생년월일 ──
  if (screen === 'birth') {
    const ok = validBirth(birthDraft, today);
    return (
      <main className="page">
        {backBar(data.onboarded ? '생년월일 바꾸기' : '생년월일')}
        <section className="head">
          <p className="step-dots" aria-hidden="true">
            {data.onboarded ? null : [0, 1, 2].map((i) => <span key={i} className={i === 2 ? 'on' : ''} />)}
          </p>
          <h1 className="pre">{'태어난 날을 알려 주세요'}</h1>
          <p className="sub-line">양력 생일이에요. 띠는 입춘(2월 3~5일)을 기준으로, 별자리는 날짜표로 정해요.</p>
        </section>
        <div className="pad-x">
          <BirthPicker value={birthDraft} onChange={setBirthDraft} today={today} idp="me" />
        </div>
        {ok ? (
          <BirthInfo birth={birthDraft} />
        ) : birthProblem(birthDraft, today) !== 'incomplete' ? (
          <BirthHint birth={birthDraft} today={today} />
        ) : (
          <div className="empty small-empty">
            <Svg svg={emptySvg()} className="empty-svg" />
            <p>년·월·일을 고르면 띠와 별자리가 바로 보여요.</p>
          </div>
        )}
        <div className="actions">
          <Button display="block" size="xlarge" disabled={!ok} onClick={saveBirth}>
            {data.onboarded ? '바꾸기' : '오늘의 운세 보기'}
          </Button>
        </div>
        <p className="muted small center pad-x">생년월일은 서버로 보내지 않고 이 기기에만 저장해요.</p>
        {foot}
      </main>
    );
  }

  // ── 분야 상세 ──
  if (screen === 'field') {
    return (
      <main className="page">
        {backBar('분야별 운세')}
        <p className="pad-x sub-line">
          {prettyDay(today)} · {subject.label} · {TAB_NAME[tab]}
        </p>
        <ul className="field-detail">
          {FIELD_IDS.map((id) => (
            <li key={id} className={id === field ? 'on' : ''} id={`fd-${id}`}>
              <div className="fd-head">
                <FieldIcon id={id} />
                <h2>{FIELD_NAME[id]}</h2>
              </div>
              <p className="fd-main">{firstSentence(fortune.fields[id])}</p>
              <p className="fd-act">
                <span className="tag">해 볼 것</span> {restSentence(fortune.fields[id])}
              </p>
            </li>
          ))}
        </ul>
        <section className="card slot-card">
          <h2>오늘의 좋은 시간</h2>
          <p className="slot-time">{fortune.slot}</p>
          <p className="muted">{fortune.slotTip}</p>
        </section>
        {foot}
        {toastEl}
      </main>
    );
  }

  // ── 이번 주 흐름 ──
  if (screen === 'week') {
    return (
      <main className="page">
        {backBar('이번 주 흐름')}
        <p className="pad-x sub-line">
          {subject.label} · {TAB_NAME[tab]} · 별은 그날의 기분을 나타내요
        </p>
        <section className="card week-card" aria-label="요일별 별 수">
          <div className="week-graph">
            {week.map((w) => (
              <div key={w.day} className={`wg-col${w.isToday ? ' today' : ''}`}>
                <div className="wg-bar-wrap">
                  {w.stars !== null ? (
                    <div className="wg-bar" style={{ height: `${(w.stars / 5) * 100}%` }} aria-label={`${weekdayLabel(w.day)}요일 별 ${w.stars}개`} role="img">
                      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                        <path d={starPath(12, 12.5, 11)} />
                      </svg>
                    </div>
                  ) : (
                    <div className="wg-bar hidden-bar" role="img" aria-label={`${weekdayLabel(w.day)}요일 아직 비밀`}>
                      <span>?</span>
                    </div>
                  )}
                </div>
                <span className="wg-day">{w.isToday ? '오늘' : weekdayLabel(w.day)}</span>
              </div>
            ))}
          </div>
          <p className="muted small">내일은 밤 9시부터, 그 뒤의 날은 그날이 되면 열려요.</p>
        </section>
        <h2 className="sec-title">이번 주 지난 운세</h2>
        <ul className="list card-list">
          {week
            .filter((w) => w.day <= today)
            .reverse()
            .map((w) => {
              const f = w.day === today ? fortune : fortuneOf(subject, w.day);
              return (
                <li key={w.day} className="past-row">
                  <div className="past-head">
                    <b>{w.day === today ? `오늘 · ${prettyDay(w.day)}` : prettyDay(w.day)}</b>
                    <Stars n={f.stars} size={14} label={false} />
                  </div>
                  <p>{f.total}</p>
                </li>
              );
            })}
        </ul>
        {foot}
      </main>
    );
  }

  // ── 내일 미리보기 ──
  if (screen === 'tomorrow') {
    return (
      <main className="page">
        {backBar('내일 운세 미리보기')}
        {open ? (
          <>
            {hero(tFortune, subject.label, `내일 · ${prettyDay(tomorrow)}`, 'tm')}
            <ul className="field-list card">
              {FIELD_IDS.map((id) => (
                <li key={id} className="field-row static">
                  <FieldIcon id={id} />
                  <div>
                    <b>{FIELD_NAME[id]}</b>
                    <p>{tFortune.fields[id]}</p>
                  </div>
                </li>
              ))}
            </ul>
            {lucky(tFortune)}
            <p className="muted small center pad-x">내일이 되면 오늘의 운세로 그대로 열려요.</p>
          </>
        ) : (
          <div className="empty">
            <Svg svg={emptySvg()} className="empty-svg" />
            <p>
              내일 운세는 밤 9시에 열려요.
              <br />
              {Math.floor(minutesToPreview(now) / 60)}시간 {minutesToPreview(now) % 60}분 남았어요.
            </p>
          </div>
        )}
        {foot}
      </main>
    );
  }

  // ── 친구·가족 ──
  if (screen === 'friends') {
    const people = [{ id: 'me', name: '나', birth }, ...data.friends];
    return (
      <main className="page">
        {backBar('친구·가족 운세')}
        <section className="match-card">
          <p className="eyebrow">오늘 나와 잘 맞는 띠</p>
          <div className="match-row">
            {match.map((t) => (
              <span key={t} className="match-chip">
                <Svg svg={ttiSvg(t, `m${t}`)} className="match-svg" />
                {ttiName(t)}
              </span>
            ))}
          </div>
          <p className="muted small">전통 띠 궁합(육합·삼합)에서 잘 맞는 띠 가운데 오늘의 두 띠예요.</p>
        </section>
        <h2 className="sec-title">
          오늘의 운세 한눈에 <span className="count">({data.friends.length}/{FRIEND_MAX}명)</span>
        </h2>
        <ul className="people">
          {people.map((p) => {
            const sb = subjectOf(p.birth, tab);
            const f = fortuneOf(sb, today);
            const t = ttiOf(p.birth).tti;
            const good = p.id !== 'me' && match.includes(t);
            return (
              <li key={p.id} className="person">
                <Svg svg={art(tab, sb.index, `p${p.id}`)} className="person-svg" />
                <div className="person-main">
                  <div className="person-head">
                    <b>{p.name}</b>
                    <small>
                      {TTI[t]}띠 · {SIGNS[signOf(p.birth)].name}
                    </small>
                    {good && <span className="tag good">오늘 잘 맞아요</span>}
                  </div>
                  <Stars n={f.stars} size={15} label={false} />
                  <p>{f.total}</p>
                </div>
                {p.id !== 'me' && (
                  <button
                    className="icon-btn del"
                    aria-label={`${p.name} 지우기`}
                    onClick={() => {
                      haptic('tickWeak');
                      setData((d) => removeFriend(d, p.id));
                      setToast(`${p.name}을(를) 지웠어요`);
                    }}
                  >
                    <span className="x" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {data.friends.length === 0 && (
          <div className="empty">
            <Svg svg={emptySvg()} className="empty-svg" />
            <p>
              아직 저장한 사람이 없어요.
              <br />
              가족이나 친구의 생년월일을 넣으면 오늘 서로의 운세를 한눈에 볼 수 있어요.
            </p>
          </div>
        )}
        <div className="actions">
          <Button
            display="block"
            size="xlarge"
            disabled={data.friends.length >= FRIEND_MAX}
            onClick={() => {
              setFError('');
              go('friendAdd');
            }}
          >
            {data.friends.length >= FRIEND_MAX ? `${FRIEND_MAX}명까지 저장할 수 있어요` : '친구·가족 추가하기'}
          </Button>
        </div>
        <p className="muted small center pad-x">이름과 생년월일은 이 기기에만 저장되고, 공유 카드에는 들어가지 않아요.</p>
        {foot}
        {toastEl}
      </main>
    );
  }

  if (screen === 'friendAdd') {
    const ok = validBirth(fBirth, today) && cleanName(fName).trim().length > 0;
    return (
      <main className="page">
        {backBar('친구·가족 추가')}
        <div className="pad-x form">
          <label className="field-label" htmlFor="fname">
            부를 이름 <small>(최대 {NAME_MAX}자)</small>
          </label>
          <input id="fname" className="text-input" value={fName} maxLength={NAME_MAX * 2} placeholder="예: 엄마, 민지" onChange={(e) => setFName(cleanName(e.target.value))} />
          <p className="field-label">생년월일(양력)</p>
          <BirthPicker value={fBirth} onChange={setFBirth} today={today} idp="fr" />
        </div>
        {validBirth(fBirth, today) ? <BirthInfo birth={fBirth} /> : <BirthHint birth={fBirth} today={today} />}
        {fError && (
          <p className="error pad-x" role="alert">
            {fError}
          </p>
        )}
        <div className="actions">
          <Button display="block" size="xlarge" disabled={!ok} onClick={doAddFriend}>
            저장하기
          </Button>
        </div>
        {foot}
      </main>
    );
  }

  // ── 확인 달력 ──
  if (screen === 'record') {
    const days = monthDays(today);
    const lead = parts(days[0]).w;
    const monthCount = days.filter((d) => data.checks.includes(d)).length;
    return (
      <main className="page">
        {backBar('운세 확인 달력')}
        <section className="card rec-head">
          <p className="eyebrow">{parts(today).m}월</p>
          <h2>
            연속 {run}일째 확인했어요 · 이번 달 {monthCount}일
          </h2>
          <p className="muted small">도장은 기념 표시예요. 하루 빠져도 괜찮아요.</p>
        </section>
        <section className="card">
          <div className="cal" role="grid" aria-label={`${parts(today).m}월 운세 확인 달력`}>
            {['일', '월', '화', '수', '목', '금', '토'].map((w) => (
              <span key={w} className="cal-w" aria-hidden="true">
                {w}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {days.map((d) => {
              const on = data.checks.includes(d);
              return (
                <span key={d} role="gridcell" className={`cal-d${on ? ' on' : ''}${d === today ? ' today' : ''}`} aria-label={`${parts(d).d}일${on ? ' 확인함' : ''}`}>
                  {parts(d).d}
                </span>
              );
            })}
          </div>
        </section>
        {foot}
      </main>
    );
  }

  // ── 공유 ──
  if (screen === 'share') {
    return (
      <main className="page">
        {backBar('카드로 나누기')}
        <div className="shot-wrap">{shareImg ? <img className="shot" src={shareImg} alt={`오늘의 운세 카드: ${fortune.total}`} /> : <div className="shot ph" aria-busy="true" />}</div>
        <p className="muted small center pad-x">카드에는 띠·별자리와 오늘의 운세만 들어가요. 생년월일·이름은 넣지 않아요.</p>
        <div className="actions">
          <Button display="block" size="xlarge" disabled={!shareImg || busy} onClick={doShare}>
            {inToss() ? '사진 저장하고 공유하기' : '공유하기'}
          </Button>
        </div>
        <p className="status" role="status">
          {status}
        </p>
        {foot}
      </main>
    );
  }

  // ── 홈 ──
  const lastSeven = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <main className="page home">
      <header className="home-head">
        <div>
          <p className="today-label">{prettyDay(today)}</p>
          <h1 className="home-title">오늘의 운세 한 장</h1>
        </div>
        <button className="me-btn" onClick={() => go('birth')} aria-label={`내 생년월일 ${prettyBirth(birth)}, 바꾸기`}>
          <Svg svg={ttiSvg(myTti, 'me')} className="me-svg" />
          <span>내 정보</span>
        </button>
      </header>
      {tabs}
      {hero(fortune, subject.label, tab === 'tti' ? `${prettyDay(today, false)} · 띠 운세` : `${prettyDay(today, false)} · ${signRange(subject.index)}`, 'h')}

      <section className="card advice-card">
        <p className="eyebrow">오늘의 한 마디</p>
        <p className="advice">{fortune.advice}</p>
      </section>

      <h2 className="sec-title">분야별 운세</h2>
      <ul className="field-list card">
        {FIELD_IDS.map((id) => (
          <li key={id}>
            <button className="field-row" onClick={() => go('field', { field: id })}>
              <FieldIcon id={id} />
              <div>
                <b>{FIELD_NAME[id]}</b>
                <p>{firstSentence(fortune.fields[id])}</p>
              </div>
              <span className="chev" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      {lucky(fortune)}

      <section className="card slot-card">
        <h2>오늘의 좋은 시간</h2>
        <p className="slot-time">{fortune.slot}</p>
        <p className="muted">{fortune.slotTip}</p>
      </section>

      <section className="card week-mini">
        <div className="sec-head">
          <h2>이번 주 흐름</h2>
          <button className="link" onClick={() => go('week')}>
            자세히
          </button>
        </div>
        <div className="mini-graph" role="img" aria-label={week.map((w) => `${weekdayLabel(w.day)} ${w.stars ?? '비밀'}`).join(', ')}>
          {week.map((w) => (
            <span key={w.day} className={`mg${w.isToday ? ' today' : ''}`}>
              <i style={{ height: w.stars !== null ? `${w.stars * 8}px` : '6px' }} className={w.stars === null ? 'q' : ''} />
              <small>{w.isToday ? '오늘' : weekdayLabel(w.day)}</small>
            </span>
          ))}
        </div>
      </section>

      <section className={`card tomorrow-card${open ? ' open' : ''}`}>
        <h2>내일 운세 미리보기</h2>
        {open ? (
          <>
            <p className="muted">밤 9시가 지나 내일 운세가 열렸어요.</p>
            <button className="soft-btn" onClick={() => go('tomorrow')}>
              내일 운세 보기
            </button>
          </>
        ) : (
          <p className="muted">
            밤 9시에 열려요 · {Math.floor(minutesToPreview(now) / 60)}시간 {minutesToPreview(now) % 60}분 남았어요
          </p>
        )}
      </section>

      <section className="card friend-card">
        <div className="sec-head">
          <h2>친구·가족 운세</h2>
          <button className="link" onClick={() => go('friends')}>
            {data.friends.length ? `${data.friends.length}명 보기` : '추가하기'}
          </button>
        </div>
        <p className="muted">
          오늘 잘 맞는 띠: <b className="em">{match.map((t) => ttiName(t)).join('·')}</b>
        </p>
      </section>

      <section className="card stamp-card">
        <div className="sec-head">
          <h2>연속 {run}일째 확인</h2>
          <button className="link" onClick={() => go('record')}>
            달력 보기
          </button>
        </div>
        <ol className="stamps" aria-label="최근 7일 확인 도장">
          {lastSeven.map((d) => {
            const on = data.checks.includes(d);
            return (
              <li key={d} className={on ? 'on' : ''} aria-label={`${prettyDay(d, false)}${on ? ' 확인함' : ''}`}>
                <span className="stamp-dot" aria-hidden="true" />
                <small>{d === today ? '오늘' : weekdayLabel(d)}</small>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="actions">
        <Button display="block" size="xlarge" onClick={() => go('share')}>
          오늘 운세 카드로 나누기
        </Button>
      </div>
      {foot}
      {toastEl}
    </main>
  );
}
