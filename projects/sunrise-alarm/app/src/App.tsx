import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, useAppearance } from '@toss/tds-mobile';
import { SkyCanvas, type Rise } from './SkyCanvas';
import { sceneSvg, stampSvg } from './lib/art';
import { addDays, kstDay, monthDays, parts, prettyDay, shortDay } from './lib/dates';
import { PLACES, REGIONS, placeById, searchPlaces, shortName, type Region } from './lib/places';
import { countdown, newYearDay, newYearTarget, pad2, phaseOf } from './lib/season';
import { cardMessage, drawShareCard, type CardInput } from './lib/shareImage';
import { cssSky, skyColors, skyPhase, rgb, type SkyPhase } from './lib/sky';
import { AREAS, SAFETY, SPOTS, SPOT_NOTICE, firstOnLand, spotById, spotTimes, type Spot, type SpotArea } from './lib/spots';
import { emptyData, cleanWish, lastWeek, restore, seenInMonth, serialize, toggleNewYear, toggleSeen, WISH_MAX, type Data } from './lib/store';
import { dayTimes, durationText, hhmm, kstMidnight, sunAltitude, type DayTimes } from './lib/sun';
import { NOTICE, dayDiffText, eunNeun, euroRo, untilText } from './lib/copy';
import { haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';

const STORE_KEY = 'haemaji-alimi.v1';
type Screen = 'intro' | 'pick' | 'home' | 'spots' | 'spot' | 'order' | 'wish' | 'rise' | 'week' | 'record' | 'share';
type Tab = 'newyear' | 'daily';
/** 화면 이동 기록. depth = 첫 화면(홈)에서 몇 칸 들어왔는지, step = 안내 몇 번째 장 */
type Nav = { screen: Screen; spot?: string; share?: Tab; step?: number; depth?: number };
const navState = (): Nav | null => {
  try {
    return window.history.state as Nav | null;
  } catch {
    return null;
  }
};

const PHASE_LABEL: Record<SkyPhase, string> = { night: '밤', twilight: '새벽빛이 도는 시간', blue: '블루아워', golden: '골든아워', day: '낮' };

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

function useReducedMotion(): boolean {
  const [r, setR] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setR(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return r;
}

function Svg({ svg, className = '' }: { svg: string; className?: string }) {
  return <span className={`svg ${className}`} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** 다음에 올 해 시각 하나 */
function nextEvent(t: DayTimes, now: number): { label: string; at: number } | null {
  const list: [string, number | null][] = [
    ['새벽빛이 돌기', t.civilDawn],
    ['해 뜨기', t.sunrise],
    ['아침 골든아워 끝', t.goldenEnd],
    ['저녁 골든아워', t.goldenStart],
    ['해 지기', t.sunset],
    ['완전히 어두워지기', t.civilDusk],
  ];
  for (const [label, at] of list) if (at !== null && at > now) return { label, at };
  return null;
}

/** 하루(0~24시) 하늘 띠: 시각마다 해 고도 → 하늘색 */
function dayStrip(day: string, lat: number, lon: number): string {
  const m0 = kstMidnight(day);
  const stops: string[] = [];
  for (let i = 0; i <= 48; i++) {
    const alt = sunAltitude(m0 + i * 30 * 60_000, lat, lon);
    const c = skyColors(alt, i > 24);
    stops.push(`${rgb(alt > -4 && alt < 6 ? c.low : c.mid)} ${((i / 48) * 100).toFixed(1)}%`);
  }
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

const pct = (ms: number | null, day: string) => (ms === null ? 0 : ((ms - kstMidnight(day)) / 86_400_000) * 100);

export default function App() {
  const dark = useDark();
  const reduced = useReducedMotion();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [screen, setScreen] = useState<Screen>('home');
  const [tab, setTab] = useState<Tab>('newyear');
  const [introStep, setIntroStep] = useState(0);
  const [region, setRegion] = useState<Region | 'all'>('all');
  const [placeQuery, setPlaceQuery] = useState('');
  const [area, setArea] = useState<SpotArea | 'all'>('all');
  const [detail, setDetail] = useState<string>('ganjeolgot');
  const [wishDraft, setWishDraft] = useState('');
  const [rise, setRise] = useState<Rise | null>(null);
  const [riseDone, setRiseDone] = useState(false);
  const [wishPt, setWishPt] = useState<{ x: number; y: number; p: number }>({ x: 0.5, y: 0.6, p: 0 });
  const [shareKind, setShareKind] = useState<Tab>('newyear');
  const [shareImg, setShareImg] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');

  // 처음: 저장 값 복원 → 첫 화면
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      setWishDraft(d.wish);
      const first: Screen = d.onboarded ? 'home' : 'intro';
      setScreen(first);
      setTab(newYearTarget(Date.now()) ? 'newyear' : 'daily');
      try {
        window.history.replaceState({ screen: first, depth: 0 } satisfies Nav, '');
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

  // 시계: 해맞이 카운트다운이 보일 땐 1초, 아니면 20초. 다른 앱에 갔다 오면 바로 갱신(자정·연도 넘김 포함)
  const fast = screen === 'home' && tab === 'newyear';
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, fast ? 1000 : 20_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', tick);
    tick();
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', tick);
    };
  }, [fast]);

  // 휴대폰 '뒤로'
  // toHome: 여러 칸을 한 번에 거슬러 홈으로 돌아가는 중(첫 안내를 마쳤을 때·명소를 골랐을 때).
  // 돌아간 맨 앞 칸을 홈으로 바꿔 두어, 홈에서 '뒤로'를 누르면 안내·명소 화면이 다시 나오지 않고 앱을 닫는다.
  const toHome = useRef(false);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const st = e.state as Nav | null;
      setStatus('');
      setShareImg('');
      if (toHome.current) {
        toHome.current = false;
        try {
          window.history.replaceState({ screen: 'home', depth: 0 } satisfies Nav, '');
        } catch {
          /* 기록 못 해도 화면은 바뀐다 */
        }
        setScreen('home');
        return;
      }
      if (st?.spot) setDetail(st.spot);
      if (st?.share) setShareKind(st.share);
      if (st?.screen === 'intro') setIntroStep(st.step ?? 0);
      setScreen(st?.screen ?? 'home');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  // 화면이 바뀌면 맨 위로, 화면 읽기 프로그램은 새 화면 제목부터 읽게 제목에 초점
  const firstPaint = useRef(true);
  useEffect(() => {
    window.scrollTo(0, 0);
    if (!loaded) return;
    if (firstPaint.current) {
      firstPaint.current = false;
      return;
    }
    const h = document.querySelector<HTMLElement>('main h1');
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }, [screen, detail, introStep, loaded]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const go = (s: Screen, extra: Omit<Nav, 'screen' | 'depth'> = {}, replace = false) => {
    setStatus('');
    setShareImg('');
    if (extra.spot) setDetail(extra.spot);
    if (extra.share) setShareKind(extra.share);
    const depth = navState()?.depth ?? 0;
    const st: Nav = { screen: s, ...extra, depth: replace ? depth : depth + 1 };
    try {
      if (replace) window.history.replaceState(st, '');
      else window.history.pushState(st, '');
    } catch {
      /* 기록 못 해도 화면은 바뀐다 */
    }
    setScreen(s);
  };
  const back = () => {
    const st = navState();
    if (st?.screen && st.screen !== 'home' && window.history.length > 1) window.history.back();
    else go('home', {}, true);
  };
  /** 지나온 화면을 모두 거슬러 홈으로(홈 위에 같은 화면이 쌓이지 않게) */
  const goHome = () => {
    const d = navState()?.depth ?? 0;
    if (d <= 0) {
      go('home', {}, true);
      return;
    }
    toHome.current = true;
    window.history.go(-d);
    // 기록 이동이 안 되는 환경이면 그 자리에서 홈으로
    setTimeout(() => {
      if (toHome.current) {
        toHome.current = false;
        go('home', {}, true);
      }
    }, 500);
  };

  // ── 계산 ──
  const place = placeById(data.placeId) ?? PLACES[0];
  const today = kstDay(now);
  const year = newYearTarget(now);
  const spot = spotById(data.spotId);
  const nyLoc = spot ?? { name: shortName(place), lat: place.lat, lon: place.lon, kind: 'city' as const, elev: 0 };
  const nyName = spot ? spot.name : shortName(place);
  const nyTimes = useMemo(() => (year ? dayTimes(newYearDay(year), nyLoc.lat, nyLoc.lon) : null), [year, nyLoc.lat, nyLoc.lon]);
  const homeNy = useMemo(() => (year ? dayTimes(newYearDay(year), place.lat, place.lon) : null), [year, place.lat, place.lon]);
  const rows = useMemo(() => spotTimes(newYearDay(year ?? parts(today).y + 1)), [year, today]);
  const land = useMemo(() => firstOnLand(rows), [rows]);
  const times = useMemo(() => dayTimes(today, place.lat, place.lon), [today, place.lat, place.lon]);
  const yest = useMemo(() => dayTimes(addDays(today, -1), place.lat, place.lon), [today, place.lat, place.lon]);
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => dayTimes(addDays(today, i), place.lat, place.lon)), [today, place.lat, place.lon]);
  const strip = useMemo(() => dayStrip(today, place.lat, place.lon), [today, place.lat, place.lon]);
  const altNow = sunAltitude(now, place.lat, place.lon);
  const evening = now > times.noon;
  const phase = skyPhase(altNow);
  // 오늘 남은 해 시각이 없으면(밤) 내일 해 뜨는 시각
  const next = nextEvent(times, now) ?? (week[1].sunrise !== null ? { label: '내일 해 뜨기', at: week[1].sunrise } : null);
  const ny = year && nyTimes?.sunrise ? { year, sunrise: nyTimes.sunrise, cd: countdown(now, nyTimes.sunrise), phase: phaseOf(now, year, nyTimes.sunrise) } : null;
  const wish = cleanWish(wishDraft).trim();

  const getAlt = () => sunAltitude(Date.now(), place.lat, place.lon);

  const pickPlace = (id: string) => {
    haptic('tickWeak');
    const first = !data.onboarded;
    setData((d) => ({ ...d, placeId: id, onboarded: true }));
    if (first) {
      setTab(newYearTarget(Date.now()) ? 'newyear' : 'daily');
      goHome();
    } else back();
    setToast(`${euroRo(shortName(placeById(id)!))} 정했어요`);
  };
  const chooseSpot = (s: Spot | null) => {
    haptic('success');
    setData((d) => ({ ...d, spotId: s ? s.id : null }));
    setToast(s ? `${s.name}에서 해맞이해요` : '내 동네에서 해맞이해요');
    goHome();
  };
  const startRise = () => {
    haptic('tickWeak');
    setRiseDone(false);
    setWishPt({ x: 0.5, y: 0.7, p: 0 });
    setRise({ from: -7, to: 5.5, ms: 7000, key: Date.now() });
  };
  const openRise = () => {
    setData((d) => ({ ...d, wish: d.keepWish ? wish : '' }));
    startRise();
    go('rise');
  };
  const stamp = () => {
    const had = data.seen.includes(today);
    haptic(had ? 'tickWeak' : 'success');
    setData((d) => toggleSeen(d, today));
    setToast(had ? '도장을 지웠어요' : '오늘 해돋이 도장을 찍었어요');
  };
  const markNewYear = () => {
    if (!year) return;
    const had = data.newYears.includes(year);
    haptic(had ? 'tickWeak' : 'success');
    setData((d) => toggleNewYear(d, year));
  };

  const card: CardInput | null = useMemo(() => {
    if (shareKind === 'newyear' && year && nyTimes) {
      return { type: 'newyear', year, where: nyName, time: hhmm(nyTimes.sunrise), dateLine: `${prettyDay(newYearDay(year))} · 해발 0m 계산`, kind: spot?.kind ?? 'city', wish: data.wishOnCard ? wish : '' };
    }
    return { type: 'daily', where: shortName(place), sunrise: hhmm(times.sunrise), sunset: hhmm(times.sunset), dayLength: durationText(times.daySeconds), dateLine: prettyDay(today), kind: 'city' };
  }, [shareKind, year, nyTimes, nyName, spot, data.wishOnCard, wish, place, times, today]);

  useEffect(() => {
    if (screen !== 'share' || !card) return;
    let alive = true;
    // 그림은 한 박자 뒤에(화면 전환이 먼저 보이게)
    const t = setTimeout(() => {
      try {
        const url = drawShareCard(card);
        if (alive) setShareImg(url);
      } catch {
        if (alive) setStatus('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.');
      }
    }, 60);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [screen, card]);

  const doShare = async () => {
    if (!card || !shareImg) return;
    setBusy(true);
    const r = await shareCard(shareImg, `haemaji-${shareKind}.png`, cardMessage(card));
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

  const foot = (safety = false) => (
    <footer className="foot">
      {safety && <p className="safety">{SAFETY}</p>}
      <p>{NOTICE}</p>
      <p className="foot-sub">위치 권한 없이, 고른 동네 좌표로 기기 안에서 계산해요. 기록은 이 기기에만 저장돼요.</p>
    </footer>
  );
  const backBar = (title: string) => (
    <header className="bar">
      <button className="icon-btn" onClick={back} aria-label="뒤로">
        <span aria-hidden className="chev-l" />
      </button>
      <h1>{title}</h1>
    </header>
  );

  // ── 첫 사용 안내 ──
  if (screen === 'intro') {
    const steps = [
      { svg: sceneSvg('sea', 1.2, { id: 'i1' }), title: '새해 첫 해, 어디서 몇 시에?', body: '해맞이 명소 38곳의 1월 1일 해 뜨는 시각과\n가장 먼저 해가 뜨는 곳을 알려 드려요.' },
      { svg: sceneSvg('city', -4.6, { id: 'i2', stars: 30 }), title: '매일의 해도 챙겨요', body: '오늘 해 뜨고 지는 시각, 골든아워·블루아워,\n어제보다 늘어난 낮 길이까지 한눈에.' },
    ];
    const s = steps[introStep] ?? steps[0];
    // 처음엔 안내 2장 + 동네 고르기 = 3단계, 다시 볼 때는 안내 2장
    const total = data.onboarded ? 2 : 3;
    const introNext = () => {
      haptic('tickWeak');
      if (introStep === 0) {
        setIntroStep(1);
        go('intro', { step: 1 });
      } else if (data.onboarded) goHome();
      else go('pick');
    };
    return (
      <main className="page intro">
        <div className="intro-art">
          <Svg svg={s.svg} className="intro-svg" />
        </div>
        <section className="intro-card" aria-live="polite">
          <p className="step-dots" role="img" aria-label={`${total}단계 중 ${introStep + 1}단계`}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </p>
          <h1>{s.title}</h1>
          <p className="muted pre">{s.body}</p>
        </section>
        <div className="cta">
          <Button display="block" size="xlarge" onClick={introNext}>
            {introStep === 0 ? '다음' : data.onboarded ? '확인했어요' : '내 동네 고르기'}
          </Button>
        </div>
      </main>
    );
  }

  // ── 동네 고르기 ──
  if (screen === 'pick') {
    const list = searchPlaces(placeQuery).filter((p) => region === 'all' || p.region === region);
    return (
      <main className="page">
        {data.onboarded ? backBar('내 동네 바꾸기') : (
          <header className="head">
            <p className="step-dots" role="img" aria-label="3단계 중 3단계">
              <span />
              <span />
              <span className="on" />
            </p>
            <h1>내 동네를 골라 주세요</h1>
            <p className="sub-line">위치 권한 없이, 고른 동네의 좌표로 해 시각을 계산해요.</p>
          </header>
        )}
        <div className="search-wrap">
          <input className="search-input" type="search" inputMode="search" placeholder="동네 이름(예: 마포, 강릉)" aria-label="동네 이름 찾기" value={placeQuery} onChange={(e) => setPlaceQuery(e.target.value)} />
        </div>
        <div className="chip-row" role="radiogroup" aria-label="지역">
          {[{ id: 'all' as const, label: '전체' }, ...REGIONS].map((r) => (
            <button key={r.id} className={`chip ${region === r.id ? 'on' : ''}`} role="radio" aria-checked={region === r.id} onClick={() => setRegion(r.id)}>
              {r.label}
            </button>
          ))}
        </div>
        {list.length ? (
          <ul className="list card-list">
            {list.map((p) => {
              const t = dayTimes(today, p.lat, p.lon);
              return (
                <li key={p.id}>
                  <button className={`row ${data.placeId === p.id ? 'on' : ''}`} onClick={() => pickPlace(p.id)}>
                    <span className="row-main">
                      <b>{p.name}</b>
                      <small>오늘 해 뜸 {hhmm(t.sunrise)} · 해 짐 {hhmm(t.sunset)}</small>
                    </span>
                    {data.placeId === p.id ? <span className="tag">지금 동네</span> : <span className="chev" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="empty">
            <Svg svg={sceneSvg('city', -9, { id: 'e1', crop: [100, 120, 200, 130] })} className="empty-svg" />
            <p>‘{placeQuery}’ 동네를 찾지 못했어요.<br />가까운 시·구 이름으로 찾아 주세요.</p>
          </div>
        )}
        {foot()}
      </main>
    );
  }

  // ── 해 떠오르는 순간(소원 띄우기) ──
  if (screen === 'rise' && year && nyTimes) {
    const showWish = wish && (wishPt.p > 0.45 || reduced);
    return (
      <main className="rise-page">
        <SkyCanvas
          kind={spot?.kind ?? 'sea'}
          alt={5.5}
          rise={rise}
          reduced={reduced}
          className="full"
          label="수평선 위로 해가 떠오르는 장면"
          onRiseFrame={(p, pt) => setWishPt((o) => (Math.abs(o.p - p) > 0.02 || p === 1 ? { ...pt, p } : o))}
          onRiseDone={() => {
            setRiseDone(true);
            haptic('success');
          }}
        />
        <div className="rise-top">
          <button className="icon-btn on-dark" onClick={back} aria-label="닫기">
            <span aria-hidden className="x" />
          </button>
          <p className="rise-when">
            {year}년 1월 1일 · {nyName}
            <b>{hhmm(nyTimes.sunrise)}</b>
          </p>
        </div>
        {showWish && (
          <p className="wish-float" style={{ left: `${wishPt.x * 100}%`, top: `calc(${wishPt.y * 100}% - 96px)`, opacity: reduced ? 1 : Math.min(1, (wishPt.p - 0.45) / 0.3) }}>
            {wish}
          </p>
        )}
        <div className={`rise-actions ${riseDone ? 'show' : ''}`} aria-hidden={!riseDone}>
          <p className="rise-msg">{riseDone ? `${year}년, 좋은 일만 가득하길` : ''}</p>
          <div className="row2">
            <button className="ghost-btn" disabled={!riseDone} onClick={startRise}>
              다시 보기
            </button>
            <button className="sun-btn" disabled={!riseDone} onClick={() => go('share', { share: 'newyear' })}>
              카드로 남기기
            </button>
          </div>
        </div>
      </main>
    );
  }

  // ── 소원 쓰기 ──
  if (screen === 'wish' && year) {
    return (
      <main className="page has-cta">
        {backBar('새해 소원 한 줄')}
        <section className="card">
          <h2>{year}년 첫 해에 띄울 소원</h2>
          <textarea
            className="wish-input"
            rows={2}
            maxLength={WISH_MAX + 5}
            placeholder="예: 우리 가족 모두 건강하게"
            aria-label="새해 소원"
            value={wishDraft}
            onChange={(e) => {
              const v = cleanWish(e.target.value);
              setWishDraft(v);
              // '기억하기'를 켰으면 고친 소원을 바로 저장
              setData((d) => (d.keepWish ? { ...d, wish: v.trim() } : d));
            }}
          />
          <p className="counter">
            {[...wishDraft].length}/{WISH_MAX}
          </p>
          <label className="switch-row">
            <span>
              <b>이 기기에 소원 기억하기</b>
              <small>끄면 앱을 닫을 때 사라져요. 어디에도 보내지 않아요.</small>
            </span>
            <button
              role="switch"
              aria-checked={data.keepWish}
              aria-label="이 기기에 소원 기억하기"
              className={`switch ${data.keepWish ? 'on' : ''}`}
              onClick={() => setData((d) => ({ ...d, keepWish: !d.keepWish, wish: !d.keepWish ? wish : '' }))}
            >
              <span />
            </button>
          </label>
        </section>
        <p className="note">소원은 해가 떠오를 때 해 위에 떠올라요. 카드에는 켤 때만 들어가요.</p>
        {foot()}
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={openRise}>
            {wish ? '해에 소원 띄우기' : '소원 없이 해돋이 보기'}
          </Button>
        </div>
      </main>
    );
  }

  // ── 명소 목록 ──
  if (screen === 'spots') {
    const list = rows.filter((r) => area === 'all' || r.spot.area === area);
    return (
      <main className="page">
        {backBar('해맞이 명소')}
        <p className="sub-line pad-x">1월 1일 해 뜨는 시각(해발 0m, 수평선 기준) · {SPOTS.length}곳</p>
        <div className="chip-row" role="radiogroup" aria-label="지역">
          {[{ id: 'all' as const, label: '전체' }, ...AREAS].map((a) => (
            <button key={a.id} className={`chip ${area === a.id ? 'on' : ''}`} role="radio" aria-checked={area === a.id} onClick={() => setArea(a.id)}>
              {a.label}
            </button>
          ))}
        </div>
        <ul className="list card-list">
          {list.map((r) => (
            <li key={r.spot.id}>
              <button className={`row ${data.spotId === r.spot.id ? 'on' : ''}`} onClick={() => (haptic('tickWeak'), go('spot', { spot: r.spot.id }))}>
                <span className="row-main">
                  <b>
                    {r.spot.name}
                    {data.spotId === r.spot.id && <span className="tag inline">고른 곳</span>}
                  </b>
                  <small>
                    {r.spot.region}
                    {r.spot.elev > 0 ? ` · 해발 약 ${r.spot.elev}m` : ''}
                  </small>
                </span>
                <span className="row-time">{hhmm(r.sunrise)}</span>
              </button>
            </li>
          ))}
        </ul>
        {foot(true)}
      </main>
    );
  }

  // ── 명소 상세 ──
  if (screen === 'spot') {
    const r = rows.find((x) => x.spot.id === detail) ?? rows[0];
    const s = r.spot;
    const chosen = data.spotId === s.id;
    const isFirst = r.rank === 1;
    const isLand = land.some((x) => x.spot.id === s.id);
    return (
      <main className="page has-cta">
        {backBar(s.name)}
        <div className="spot-art">
          <Svg svg={sceneSvg(s.kind, 1.4, { id: `d${s.id}`, crop: [40, 70, 320, 200] })} className="spot-svg" />
        </div>
        <section className="card spot-card">
          <p className="eyebrow">
            {s.region} · {year ?? parts(today).y + 1}년 1월 1일
          </p>
          <p className="big-time">
            {hhmm(r.sunrise)}
            <small>해 뜸(해발 0m)</small>
          </p>
          {(isFirst || isLand) && <p className="first-tag">{isFirst ? '우리나라에서 해가 가장 먼저 떠요' : '육지에서 해가 가장 먼저 떠요'}</p>}
          <p className="order-line">명소 {SPOTS.length}곳 가운데 {r.rank}번째로 해가 떠요</p>
          {s.elev > 0 && r.earlierOnTop > 0 && (
            <p className="muted">
              해발 약 {s.elev}m 높이에서는 지평선이 내려가 보여 약 {r.earlierOnTop}분 빨라요({hhmm(r.sunrise - r.earlierOnTop * 60_000)} 무렵).
            </p>
          )}
          <p className="tip">{s.tip}</p>
        </section>
        <section className="card notice-card">
          <p>{SPOT_NOTICE}</p>
          <p className="safety">{SAFETY}</p>
        </section>
        {foot()}
        <div className="cta fixed">
          {chosen ? (
            <Button display="block" size="xlarge" variant="weak" color="dark" onClick={() => chooseSpot(null)}>
              내 동네에서 맞이하기로 바꾸기
            </Button>
          ) : (
            <Button display="block" size="xlarge" onClick={() => chooseSpot(s)}>
              여기서 해맞이할래요
            </Button>
          )}
        </div>
      </main>
    );
  }

  // ── 가장 먼저 해 뜨는 곳 ──
  if (screen === 'order') {
    const diff = homeNy?.sunrise ? Math.round((homeNy.sunrise - rows[0].sunrise) / 60_000) : 0;
    return (
      <main className="page">
        {backBar('가장 먼저 해 뜨는 곳')}
        <section className="card order-intro">
          <p>
            한국천문연구원 발표와 같은 기준(해발 0m, 막힘 없는 수평선)으로 계산했어요. 같은 분에 뜨면 같은 번호예요.
          </p>
          {homeNy?.sunrise && (
            <p className="mine">
              내 동네 {eunNeun(shortName(place))} <b>{hhmm(homeNy.sunrise)}</b>, {rows[0].spot.name}보다 {diff}분 늦게 떠요.
            </p>
          )}
        </section>
        <ol className="list card-list order-list">
          {rows.map((r) => (
            <li key={r.spot.id}>
              <button className="row" onClick={() => go('spot', { spot: r.spot.id })}>
                <span className={`num ${r.rank === 1 ? 'gold' : ''}`}>{r.rank}</span>
                <span className="row-main">
                  <b>{r.spot.name}</b>
                  <small>
                    {r.rank === 1 ? '우리나라에서 가장 먼저' : land.some((x) => x.spot.id === r.spot.id) ? '육지에서 가장 먼저' : r.spot.region}
                  </small>
                </span>
                <span className="row-time">{hhmm(r.sunrise)}</span>
              </button>
            </li>
          ))}
        </ol>
        {foot()}
      </main>
    );
  }

  // ── 7일 표 ──
  if (screen === 'week') {
    return (
      <main className="page">
        {backBar('7일 해 시각')}
        <p className="sub-line pad-x">{place.name} · 해발 0m 계산</p>
        <section className="card table-card">
          <table className="week-table">
            <thead>
              <tr>
                <th scope="col">날짜</th>
                <th scope="col">해 뜸</th>
                <th scope="col">해 짐</th>
                <th scope="col">낮 길이</th>
              </tr>
            </thead>
            <tbody>
              {week.map((t, i) => (
                <tr key={t.day} className={i === 0 ? 'today' : ''}>
                  <th scope="row">{i === 0 ? '오늘' : shortDay(t.day)}</th>
                  <td>{hhmm(t.sunrise)}</td>
                  <td>{hhmm(t.sunset)}</td>
                  <td>{durationText(t.daySeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <h2 className="sec-title">저녁 골든아워</h2>
        <ul className="list card-list golden-list">
          {week.map((t, i) => (
            <li key={t.day} className="row static">
              <span className="row-main">
                <b>{i === 0 ? '오늘' : shortDay(t.day)}</b>
              </span>
              <span className="row-time small">
                {hhmm(t.goldenStart)}~{hhmm(t.blueStart)}
              </span>
            </li>
          ))}
        </ul>
        {foot()}
      </main>
    );
  }

  // ── 기록 ──
  if (screen === 'record') {
    const days = monthDays(today);
    const lead = parts(days[0]).w;
    return (
      <main className="page">
        {backBar('해돋이 기록')}
        <section className="card">
          <h2>{parts(today).m}월 해돋이 도장</h2>
          <p className="muted small">이번 달 {seenInMonth(data, today)}번 · 모두 {data.seen.length}번</p>
          <div className="cal" role="grid" aria-label={`${parts(today).m}월 달력`}>
            {['일', '월', '화', '수', '목', '금', '토'].map((w) => (
              <span key={w} className="cal-w" aria-hidden>
                {w}
              </span>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {days.map((d) => {
              const on = data.seen.includes(d);
              return (
                <span key={d} className={`cal-d ${on ? 'on' : ''} ${d === today ? 'today' : ''} ${d > today ? 'future' : ''}`} role="gridcell" aria-label={`${prettyDay(d, false)}${on ? ' 도장' : ''}`}>
                  {on ? <Svg svg={stampSvg(true)} className="cal-stamp" /> : <span className="cal-n">{parts(d).d}</span>}
                </span>
              );
            })}
          </div>
        </section>
        <section className="card">
          <h2>새해 첫 해</h2>
          {data.newYears.length ? (
            <ul className="years">
              {data.newYears.map((y) => (
                <li key={y}>
                  <Svg svg={stampSvg(true)} className="year-stamp" />
                  {y}년
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted small">아직 없어요. 1월 1일 해가 뜬 뒤 ‘첫 해 봤어요’를 눌러 남겨요.</p>
          )}
        </section>
        <p className="note">도장은 해돋이를 본 날을 남기는 기념 표시예요.</p>
        {foot()}
      </main>
    );
  }

  // ── 공유 ──
  if (screen === 'share') {
    return (
      <main className="page has-cta">
        {backBar(shareKind === 'newyear' ? '해맞이 카드' : '오늘의 해 카드')}
        {shareKind === 'newyear' && wish && (
          <label className="switch-row card">
            <span>
              <b>카드에 소원 넣기</b>
              <small>“{wish}”</small>
            </span>
            <button role="switch" aria-checked={data.wishOnCard} aria-label="카드에 소원 넣기" className={`switch ${data.wishOnCard ? 'on' : ''}`} onClick={() => setData((d) => ({ ...d, wishOnCard: !d.wishOnCard }))}>
              <span />
            </button>
          </label>
        )}
        <div className="shot-wrap">{shareImg ? <img className="shot" src={shareImg} alt={card ? cardMessage(card).split('\n')[0].slice(2) : ''} /> : <div className="shot ph" aria-label="카드를 그리는 중" />}</div>
        <p className="note" role="status">
          {status}
        </p>
        {foot()}
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={doShare} loading={busy} disabled={!shareImg}>
            공유하기
          </Button>
        </div>
      </main>
    );
  }

  // ── 홈 ──
  const stampedToday = data.seen.includes(today);
  const canStamp = times.sunrise !== null && now >= times.sunrise;
  const recent = lastWeek(data, today);
  const yearSeen = year ? data.newYears.includes(year) : false;
  const tabs: { id: Tab; label: string }[] = year ? [{ id: 'newyear', label: `${year} 새해 해맞이` }, { id: 'daily', label: '오늘의 해' }] : [];
  const curTab: Tab = year ? tab : 'daily';

  const timeRows: [string, string, string][] = [
    ['새벽빛', hhmm(times.civilDawn), '하늘이 밝아지기 시작해요'],
    ['아침 블루아워', `${hhmm(times.civilDawn)}~${hhmm(times.blueEnd)}`, '푸르스름한 하늘'],
    ['아침 골든아워', `${hhmm(times.blueEnd)}~${hhmm(times.goldenEnd)}`, '빛이 가장 부드러운 때'],
    ['해가 가장 높을 때', hhmm(times.noon), '그림자가 가장 짧아요'],
    ['저녁 골든아워', `${hhmm(times.goldenStart)}~${hhmm(times.blueStart)}`, '노을빛 사진 찍기 좋은 때'],
    ['저녁 블루아워', `${hhmm(times.blueStart)}~${hhmm(times.civilDusk)}`, '해가 진 뒤 파란 하늘'],
  ];

  return (
    <main className="page home">
      <h1 className="sr-only">해맞이 알리미</h1>
      <header className="home-head">
        <button className="place-btn" onClick={() => go('pick')} aria-label={`내 동네 ${place.name}, 바꾸기`}>
          <span className="pin" aria-hidden />
          <b>{shortName(place)}</b>
          <span className="chev-d" aria-hidden />
        </button>
        <span className="today-label">{prettyDay(today)}</span>
      </header>
      {tabs.length > 0 && (
        <div className="tabs" role="tablist" aria-label="보기">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={curTab === t.id} className={curTab === t.id ? 'on' : ''} onClick={() => (haptic('tickWeak'), setTab(t.id))}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      {curTab === 'newyear' && ny && nyTimes ? (
        <>
          <section className="hero" aria-label="새해 첫 해">
            <SkyCanvas kind={spot?.kind ?? 'city'} alt={1.6} reduced={reduced} className="hero-canvas" label={`${nyName} 새해 첫 해 장면`} />
            <div className="hero-text">
              <p className="hero-eyebrow">{ny.year}년 1월 1일 첫 해</p>
              <p className="hero-where">{nyName}</p>
              <p className="hero-time">{hhmm(ny.sunrise)}</p>
              {spot && homeNy?.sunrise && <p className="hero-sub">내 동네 {shortName(place)} {hhmm(homeNy.sunrise)}</p>}
            </div>
          </section>

          <section className="card countdown-card" aria-live="off">
            {ny.phase === 'risen' ? (
              <>
                <h2>{ny.year}년 첫 해가 떴어요</h2>
                <p className="muted">{nyName}에서 {hhmm(ny.sunrise)}에 떴어요.</p>
                <button className={`check-btn ${yearSeen ? 'on' : ''}`} onClick={markNewYear} aria-pressed={yearSeen}>
                  <Svg svg={stampSvg(yearSeen)} className="check-stamp" />
                  {yearSeen ? '첫 해 봤어요 · 기록했어요' : '첫 해 봤어요'}
                </button>
              </>
            ) : (
              <>
                <h2>{ny.phase === 'newYearNight' ? '새해가 밝았어요! 첫 해가 뜨기까지' : `${ny.year}년 첫 해가 뜨기까지`}</h2>
                <div className="cd" role="timer" aria-label={`${ny.cd.days}일 ${ny.cd.hours}시간 ${ny.cd.minutes}분 ${ny.cd.seconds}초 남았어요`}>
                  {[
                    [ny.cd.days, '일'],
                    [ny.cd.hours, '시간'],
                    [ny.cd.minutes, '분'],
                    [ny.cd.seconds, '초'],
                  ].map(([v, l]) => (
                    <span key={l} className="cd-box" aria-hidden>
                      <b>{l === '일' ? v : pad2(v as number)}</b>
                      <small>{l}</small>
                    </span>
                  ))}
                </div>
                <p className="muted small center">
                  1월 1일 오전 {hhmm(ny.sunrise).replace(/^0/, '').replace(':', '시 ')}분 · {nyName}
                </p>
              </>
            )}
            <div className="row2">
              <button className="soft-btn" onClick={() => go('spots')}>
                {spot ? '명소 바꾸기' : '명소 고르기'}
              </button>
              <button className="soft-btn" onClick={() => go('wish')}>
                {wish ? '소원 다시 띄우기' : '소원 한 줄 띄우기'}
              </button>
            </div>
          </section>

          <section className="card">
            <div className="sec-head">
              <h2>가장 먼저 해 뜨는 곳</h2>
              <button className="link" onClick={() => go('order')}>
                {SPOTS.length}곳 모두
              </button>
            </div>
            <ol className="mini-order">
              {[rows[0], ...land.slice(0, 1), ...rows.filter((r) => r.rank > 1 && !land.includes(r)).slice(0, 3)].map((r) => (
                <li key={r.spot.id}>
                  <button className="row slim" onClick={() => go('spot', { spot: r.spot.id })}>
                    <span className={`num ${r.rank === 1 ? 'gold' : ''}`}>{r.rank}</span>
                    <span className="row-main">
                      <b>{r.spot.name}</b>
                      <small>{r.rank === 1 ? '우리나라에서 가장 먼저' : land.includes(r) ? '육지에서 가장 먼저' : r.spot.region}</small>
                    </span>
                    <span className="row-time">{hhmm(r.sunrise)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>

          {wish && (
            <section className="card wish-card">
              <p className="eyebrow">새해 소원</p>
              <p className="wish-text">“{wish}”</p>
            </section>
          )}

          <div className="actions">
            <Button display="block" size="large" onClick={() => go('share', { share: 'newyear' })}>
              해맞이 카드 만들기
            </Button>
          </div>
          {foot(true)}
        </>
      ) : (
        <>
          <section className="hero daily" aria-label="지금 하늘">
            <SkyCanvas kind="city" getAlt={getAlt} alt={altNow} evening={evening} reduced={reduced} className="hero-canvas" label={`지금 ${shortName(place)} 하늘, ${PHASE_LABEL[phase]}`} />
            <div className="hero-text">
              <p className="hero-eyebrow">지금은 {PHASE_LABEL[phase]}</p>
              <p className="hero-time two">
                <span>
                  <small>해 뜸</small>
                  {hhmm(times.sunrise)}
                </span>
                <span>
                  <small>해 짐</small>
                  {hhmm(times.sunset)}
                </span>
              </p>
              {next && (
                <p className="hero-sub">
                  {next.label}까지 {untilText(next.at - now)}
                </p>
              )}
            </div>
          </section>

          <section className="card">
            <div className="len">
              <span>
                <small>낮 길이</small>
                <b>{durationText(times.daySeconds)}</b>
              </span>
              <span className={`len-diff ${times.daySeconds >= yest.daySeconds ? 'up' : 'down'}`}>{dayDiffText(times.daySeconds, yest.daySeconds)}</span>
            </div>
            <div className="strip-wrap" aria-hidden>
              <div className="strip" style={{ background: strip }}>
                <span className="mark rise" style={{ left: `${pct(times.sunrise, today)}%` }} />
                <span className="mark set" style={{ left: `${pct(times.sunset, today)}%` }} />
                <span className="now" style={{ left: `${pct(now, today)}%` }} />
              </div>
              <div className="strip-scale">
                <span>0시</span>
                <span>6시</span>
                <span>12시</span>
                <span>18시</span>
                <span>24시</span>
              </div>
            </div>
          </section>

          <section className="card">
            <h2>오늘의 빛 시간</h2>
            <ul className="times">
              {timeRows.map(([l, t, d]) => (
                <li key={l}>
                  <span className="dot" aria-hidden style={{ background: l.includes('골든') ? '#f59f3c' : l.includes('블루') ? '#4a6fd8' : l.includes('높을') ? '#f2c94c' : '#9b7fd1' }} />
                  <span className="t-main">
                    <b>{l}</b>
                    <small>{d}</small>
                  </span>
                  <span className="t-time">{t}</span>
                </li>
              ))}
            </ul>
            <button className="soft-btn" onClick={() => go('week')}>
              7일 표 보기
            </button>
          </section>

          <section className="card">
            <div className="sec-head">
              <h2>해돋이 도장</h2>
              <button className="link" onClick={() => go('record')}>
                기록 보기
              </button>
            </div>
            <ul className="week-stamps">
              {recent.map((r) => (
                <li key={r.day} className={r.day === today ? 'today' : ''}>
                  <Svg svg={stampSvg(r.seen)} className="stamp" />
                  <small>{r.day === today ? '오늘' : shortDay(r.day).replace(/^\d+\//, '')}</small>
                </li>
              ))}
            </ul>
            <button className={`check-btn ${stampedToday ? 'on' : ''}`} onClick={stamp} disabled={!canStamp && !stampedToday} aria-pressed={stampedToday}>
              {stampedToday ? '오늘 해돋이 봤어요 · 도장 찍음' : canStamp ? '오늘 해 뜨는 걸 봤어요' : `해 뜬 뒤(${hhmm(times.sunrise)})에 찍을 수 있어요`}
            </button>
          </section>

          {!year && (
            <section className="card soon-card" style={{ backgroundImage: cssSky(-3) }}>
              <p>새해 해맞이 모드는 12월 1일에 다시 열려요.</p>
            </section>
          )}

          <div className="actions">
            <Button display="block" size="large" onClick={() => go('share', { share: 'daily' })}>
              오늘의 해 카드 만들기
            </Button>
          </div>
          {foot()}
        </>
      )}
      <div className="home-links">
        <button className="link" onClick={() => go('record')}>
          해돋이 기록
        </button>
        <button className="link" onClick={() => (setIntroStep(0), go('intro', { step: 0 }))}>
          사용 방법 다시 보기
        </button>
      </div>
      {toast && (
        <p className="toast" role="status">
          {toast}
        </p>
      )}
    </main>
  );
}

