import { useCallback, useEffect, useReducer, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { Button, ColorSchemeArea, useAppearance } from '@toss/tds-mobile';
import { FireLoop, FireScene } from './lib/fire';
import { FireAudio, audioSupported } from './lib/audio';
import { dailySpark } from './lib/sparks';
import { COMFORT_TITLE, pickComfort } from './lib/comforts';
import { EMERGENCY, HOTLINES } from './lib/safety';
import { MAX_WORRY, checkWorry, clampWorry, worryLength } from './lib/worry';
import { IDLE, TIMER_MINUTES, remainText, timerDim, timerReducer, type TimerMinutes } from './lib/timer';
import { THEMES, isUnlocked, nextThemeLine, type ThemeId } from './lib/themes';
import { WEEK_LABELS, dayOf, prettyDay } from './lib/dates';
import { activeTheme, addBurn, addLog, addMinutes, dayLog, emptyData, litDayCount, restore, serialize, streak, totals, weekStamps, type Data } from './lib/store';
import { icons, introArt, stampArt, themeArt } from './lib/art';
import { haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { cardMessage, drawShareCard } from './lib/shareImage';
import { INTRO, NOTICE } from './lib/copy';

const STORE_KEY = 'bulmeong-swimteo.v1';

type Screen = 'intro' | 'fire' | 'record' | 'share';
type Sheet = null | 'worry' | 'timer' | 'sound' | 'ritual';
type Ritual = { stage: 'idle' } | { stage: 'fold'; text: string } | { stage: 'burning' } | { stage: 'comfort'; line: string } | { stage: 'safety' };
type NavState = { screen?: Screen; sheet?: Sheet };


function useDark(): boolean {
  const { colorScheme } = useAppearance();
  const [sys, setSys] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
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
  const [r, setR] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setR(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return r;
}

function Svg({ svg, size, className = '' }: { svg: string; size?: number; className?: string }) {
  return <span className={`svg ${className}`} style={size ? { width: size, height: size } : undefined} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
}

declare global {
  interface Window {
    __fireStats?: () => { frames: number; particles: number; quality: number; dpr: number; intensity: number; paused: boolean };
  }
}

/** 화면 전체에 깔리는 모닥불. active가 아니면 그리기를 멈춘다(배터리) */
function FireCanvas({ sceneRef, theme, light, reduced, active, baseY, instant, onRub }: { sceneRef: MutableRefObject<FireScene | null>; theme: ThemeId; light: boolean; reduced: boolean; active: boolean; baseY: number; instant: boolean; onRub: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loopRef = useRef<FireLoop | null>(null);
  const init = useRef({ theme, light, reduced });
  const onRubRef = useRef(onRub);
  useEffect(() => {
    onRubRef.current = onRub;
  }, [onRub]);

  useEffect(() => {
    const canvas = ref.current!;
    const scene = new FireScene(canvas, init.current);
    sceneRef.current = scene;
    const fit = () => scene.resize(window.innerWidth, window.innerHeight, Math.min(2, window.devicePixelRatio || 1));
    fit();
    scene.warmUp(1.2);
    scene.render();
    const loop = new FireLoop(scene);
    loopRef.current = loop;
    window.__fireStats = () => ({ frames: scene.frames, particles: scene.particleCount, quality: scene.quality, dpr: scene.dpr, intensity: scene.intensity, paused: loop.paused });
    let last: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
    };
    const move = (e: PointerEvent) => {
      if (!last && e.pointerType !== 'mouse') return;
      if (e.pointerType === 'mouse' && !last && e.buttons === 0) return;
      const p = last ?? { x: e.clientX, y: e.clientY };
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      last = { x: e.clientX, y: e.clientY };
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      scene.rub(e.clientX, e.clientY, dx, dy);
      onRubRef.current();
    };
    const up = () => {
      last = null;
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('resize', fit);
    return () => {
      loop.stop();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('resize', fit);
      sceneRef.current = null;
      delete window.__fireStats;
    };
  }, [sceneRef]);

  useEffect(() => {
    sceneRef.current?.setTheme(theme, light);
  }, [theme, light, sceneRef]);
  useEffect(() => {
    sceneRef.current?.setReduced(reduced);
  }, [reduced, sceneRef]);
  // 안내 화면에서는 불을 위쪽에, 모닥불 화면에서는 아래로 천천히 내려앉게(처음 한 번은 바로)
  const placed = useRef(false);
  useEffect(() => {
    sceneRef.current?.setBaseY(baseY, !placed.current || reduced || instant);
    if (!instant) placed.current = true;
  }, [baseY, reduced, instant, sceneRef]);
  useEffect(() => {
    if (active) loopRef.current?.start();
    else loopRef.current?.stop();
  }, [active]);

  return <canvas ref={ref} className={`fire-canvas ${active ? '' : 'off'}`} aria-label="밤하늘 아래 타오르는 모닥불. 화면을 문지르면 불꽃이 일렁여요" role="img" />;
}

export default function App() {
  const dark = useDark();
  const reduced = useReducedMotion();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('fire');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [introStep, setIntroStep] = useState(0);
  const [introFromRecord, setIntroFromRecord] = useState(false);
  const [draft, setDraft] = useState('');
  const [ritual, setRitual] = useState<Ritual>({ stage: 'idle' });
  const [timer, dispatchTimer] = useReducer(timerReducer, IDLE);
  const [pickMin, setPickMin] = useState<TimerMinutes>(3);
  const [clock, setClock] = useState(() => Date.now());
  const [soundOn, setSoundOn] = useState(false);
  const [rubbed, setRubbed] = useState(false);
  const [shareImg, setShareImg] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const sceneRef = useRef<FireScene | null>(null);
  const audioRef = useRef<FireAudio | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const logBtnRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const ritualRef = useRef(ritual);
  useEffect(() => {
    ritualRef.current = ritual;
  }, [ritual]);
  const burnsToday = useRef(0);
  const lastComfort = useRef<string | undefined>(undefined);

  const today = dayOf(now);
  const todayLog = dayLog(data, today);
  const spark = dailySpark(today);
  const theme = activeTheme(data);

  // ── 처음 불러오기 · 날짜 갱신 ──
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      const first: Screen = d.onboarded ? 'fire' : 'intro';
      setScreen(first);
      try {
        window.history.replaceState({ screen: first, sheet: null } satisfies NavState, '');
      } catch {
        /* 기록 못 해도 화면은 뜬다 */
      }
      setLoaded(true);
    });
    // 켜 둔 채 자정을 넘기면 30초 안에, 다른 앱에 갔다 돌아오면 바로 날짜를 새로 계산한다
    const tick = () => setNow(new Date());
    const t = setInterval(tick, 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        tick();
        audioRef.current?.resume();
      } else audioRef.current?.pause();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', tick);
      audioRef.current?.dispose();
    };
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => {
    document.documentElement.dataset.scene = screen === 'fire' || screen === 'intro' ? 'on' : 'off';
    window.scrollTo(0, 0);
  }, [screen]);
  useEffect(() => {
    burnsToday.current = 0;
  }, [today]);

  // ── 휴대폰 '뒤로' ──
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const st = (e.state ?? {}) as NavState;
      setStatus('');
      setScreen(st.screen ?? 'fire');
      setSheet(st.sheet ?? null);
      if (st.sheet !== 'ritual' && ritualRef.current.stage !== 'idle' && ritualRef.current.stage !== 'burning') setRitual({ stage: 'idle' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const nav = (st: NavState, replace = false) => {
    try {
      if (replace) window.history.replaceState(st, '');
      else window.history.pushState(st, '');
    } catch {
      /* 기록 못 해도 화면은 바뀐다 */
    }
    setScreen(st.screen ?? 'fire');
    setSheet(st.sheet ?? null);
  };
  const go = (s: Screen) => {
    setStatus('');
    if (s !== 'share') setShareImg('');
    nav({ screen: s, sheet: null });
  };
  const back = (fallback: Screen = 'fire') => {
    const st = window.history.state as NavState | null;
    if (st?.screen && window.history.length > 1) window.history.back();
    else nav({ screen: fallback, sheet: null }, true);
  };
  const openSheet = (s: Exclude<Sheet, null>) => {
    haptic('tickWeak');
    nav({ screen: 'fire', sheet: s });
  };
  const closeSheet = () => {
    const st = window.history.state as NavState | null;
    if (st?.sheet && window.history.length > 1) window.history.back();
    else nav({ screen: 'fire', sheet: null }, true);
  };

  // ── 첫 사용 안내 ──
  const finishIntro = () => {
    haptic('tickWeak');
    setData((d) => ({ ...d, onboarded: true }));
    if (introFromRecord) back('record');
    else nav({ screen: 'fire', sheet: null }, true);
  };

  // ── 장작 넣기 ──
  const throwLog = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    haptic('tickWeak');
    const r = logBtnRef.current?.getBoundingClientRect();
    const sx = r ? r.left + r.width / 2 : window.innerWidth * 0.2;
    const sy = r ? r.top : window.innerHeight * 0.85;
    setData((d) => addLog(d, today));
    scene.addLog(sx, sy, () => {
      haptic('softMedium');
      audioRef.current?.kick();
    });
  };

  // ── 걱정 태우기 ──
  const openWorry = () => {
    setDraft('');
    setRitual({ stage: 'idle' });
    openSheet('worry');
    setTimeout(() => inputRef.current?.focus(), 80);
  };
  const submitWorry = () => {
    const text = clampWorry(draft).trim();
    const c = checkWorry(text);
    if (c === 'empty') return;
    inputRef.current?.blur();
    // 시트를 닫고 의식 칸으로 바꾼다(뒤로 가면 의식을 접고 모닥불로)
    nav({ screen: 'fire', sheet: 'ritual' }, true);
    setDraft('');
    if (c === 'risky') {
      haptic('tickWeak');
      setRitual({ stage: 'safety' });
      return;
    }
    haptic('tickMedium');
    setRitual({ stage: 'fold', text });
  };
  // 쪽지가 다 접히면 불 속으로 넘긴다
  useEffect(() => {
    if (ritual.stage !== 'fold') return;
    const t = setTimeout(
      () => {
        const scene = sceneRef.current;
        const el = paperRef.current;
        const r = el?.getBoundingClientRect();
        setRitual({ stage: 'burning' }); // 글은 여기서 화면에서도 사라진다
        if (!scene) return;
        const w = r && r.width > 4 ? r.width : 64;
        const h = r && r.height > 4 ? r.height : 40;
        scene.dropPaper(r ? r.left + r.width / 2 : scene.bx, r ? r.top + r.height / 2 : scene.by - scene.S * 2, w, h, () => {
          haptic('success');
          audioRef.current?.kick(0.6);
          setData((d) => addBurn(d, today));
          burnsToday.current += 1;
          const line = pickComfort(today, burnsToday.current, Math.floor(Math.random() * 1000), lastComfort.current);
          lastComfort.current = line;
          setTimeout(() => {
            if (ritualRef.current.stage === 'burning') setRitual({ stage: 'comfort', line });
          }, 450);
        });
      },
      reduced ? 900 : 1500,
    );
    return () => clearTimeout(t);
  }, [ritual.stage, reduced, today]);
  const finishRitual = () => {
    setRitual({ stage: 'idle' });
    closeSheet();
  };
  const burnAnother = () => {
    setRitual({ stage: 'idle' });
    setDraft('');
    // 태우는 중에 '뒤로'를 눌러 의식 칸이 이미 빠졌으면 새로 쌓는다(덮어쓰면 '닫기'가 앱 밖으로 나간다)
    const onSheetEntry = !!(window.history.state as NavState | null)?.sheet;
    nav({ screen: 'fire', sheet: 'worry' }, onSheetEntry);
    setTimeout(() => inputRef.current?.focus(), 80);
  };

  // ── 타이머 ──
  useEffect(() => {
    if (timer.phase === 'idle' || timer.phase === 'done') return;
    const t = setInterval(() => {
      const n = Date.now();
      setClock(n);
      dispatchTimer({ type: 'tick', now: n });
    }, 250);
    return () => clearInterval(t);
  }, [timer.phase]);
  const prevPhase = useRef(timer.phase);
  useEffect(() => {
    const prev = prevPhase.current;
    prevPhase.current = timer.phase;
    sceneRef.current?.setDim(timerDim(timer));
    audioRef.current?.setLevel(timerDim(timer));
    if (prev === 'running' && (timer.phase === 'ending' || timer.phase === 'done')) setData((d) => addMinutes(d, dayOf(new Date()), timer.minutes));
    if (timer.phase === 'done' && prev !== 'done') haptic('success');
  }, [timer]);
  const startTimer = () => {
    haptic('tickMedium');
    const n = Date.now();
    setClock(n);
    dispatchTimer({ type: 'start', minutes: pickMin, now: n });
    closeSheet();
  };

  // ── 소리 ──
  const audio = () => (audioRef.current ??= new FireAudio());
  const toggleSound = async () => {
    haptic('tickWeak');
    if (soundOn) {
      audio().stop();
      setSoundOn(false);
      return;
    }
    const ok = await audio().start(data.sound);
    setSoundOn(ok);
    if (!ok) setStatus('이 기기에서는 소리를 만들 수 없어요');
  };
  const setPrefs = (p: Partial<Data['sound']>) => {
    const next = { ...data.sound, ...p };
    setData((d) => ({ ...d, sound: next }));
    audioRef.current?.setPrefs(next);
  };

  // ── 공유 카드 ──
  const makeCard = useCallback(async () => {
    setShareImg('');
    const url = await drawShareCard({ day: today, worries: todayLog.worries, logs: todayLog.logs, spark, theme });
    setShareImg(url);
  }, [today, todayLog.worries, todayLog.logs, spark, theme]);
  useEffect(() => {
    if (screen === 'share') {
      const t = setTimeout(() => void makeCard(), 30);
      return () => clearTimeout(t);
    }
  }, [screen, makeCard]);
  const share = async () => {
    if (!shareImg || busy) return;
    setBusy(true);
    haptic('tickWeak');
    const r = await shareCard(shareImg, `bulmeong-${today}.png`, cardMessage({ worries: todayLog.worries, spark }));
    setBusy(false);
    setStatus(
      r === 'saved-shared' ? '사진첩에 카드를 저장하고 공유 창을 열었어요' : r === 'saved' ? '사진첩에 카드를 저장했어요' : r === 'web-shared' ? '공유했어요' : r === 'copied' ? '문구를 복사했어요. 카드는 길게 눌러 저장해 주세요' : r === 'cancelled' ? '' : '카드를 길게 눌러 저장해 주세요',
    );
  };

  const onRub = useCallback(() => setRubbed(true), []);
  const sceneActive = (screen === 'fire' || screen === 'intro') && loaded;
  const lit = litDayCount(data);
  const st = streak(data, today);
  const tot = totals(data);
  const stamps = weekStamps(data, today);
  const timerOn = timer.phase !== 'idle';
  const ritualOn = ritual.stage !== 'idle';

  const foot = <p className="foot">{NOTICE}</p>;
  const sceneEl = <FireCanvas sceneRef={sceneRef} theme={theme} light={!dark} reduced={reduced} active={sceneActive} baseY={screen === 'intro' ? (window.innerHeight >= 760 ? 0.56 : 0.5) : 0.64} instant={!loaded} onRub={onRub} />;

  let body: ReactNode = null;

  if (!loaded) body = <div className="scene-ui" aria-busy />;
  else if (screen === 'intro') {
    const it = INTRO[introStep];
    body = (
      <div className="scene-ui intro">
        <div className="intro-skip">
          <button type="button" className="ghost-btn" onClick={finishIntro}>
            건너뛰기
          </button>
        </div>
        <div className="grow" />
        <section className="glass intro-card" key={introStep} aria-live="polite">
          <Svg svg={introArt(introStep)} className="intro-art" />
          <h1>{it.title}</h1>
          <p>{it.body}</p>
          <div className="dots" aria-label={`${INTRO.length}장 중 ${introStep + 1}장`}>
            {INTRO.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
          <button type="button" className="warm-btn big" onClick={() => (introStep + 1 < INTRO.length ? (haptic('tickWeak'), setIntroStep(introStep + 1)) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '모닥불 앞에 앉기'}
          </button>
        </section>
      </div>
    );
  } else if (screen === 'fire') {
    body = (
      <div className={`scene-ui ${timerOn ? 'timer-mode' : ''}`}>
        <header className="top">
          <span className="pill date">{prettyDay(today)}</span>
          <div className="top-btns">
            <button type="button" className={`icon-btn ${soundOn ? 'on' : ''}`} aria-label={soundOn ? '소리 설정(켜짐)' : '소리 설정(꺼짐)'} onClick={() => openSheet('sound')}>
              <Svg svg={soundOn ? icons.soundOn : icons.soundOff} size={26} />
            </button>
            <button type="button" className="icon-btn" aria-label="나의 기록" onClick={() => (haptic('tickWeak'), go('record'))}>
              <Svg svg={icons.record} size={26} />
            </button>
          </div>
        </header>

        {timer.phase === 'running' || timer.phase === 'ending' ? (
          <section className="glass timer-pill" aria-live="polite">
            <div>
              <small>{timer.phase === 'running' ? `불멍 ${timer.minutes}분` : '불이 잦아들고 있어요'}</small>
              <b className="time">{timer.phase === 'running' ? remainText(timer, clock) : '0:00'}</b>
            </div>
            <button type="button" className="ghost-btn" onClick={() => dispatchTimer({ type: 'cancel' })}>
              그만하기
            </button>
          </section>
        ) : timer.phase === 'done' ? null : (
          <section className={`glass spark-card ${ritualOn ? 'dim' : ''}`} aria-label="오늘의 불씨">
            <small>오늘의 불씨</small>
            <p>{spark}</p>
          </section>
        )}

        <div className="grow" />

        {ritual.stage === 'fold' && (
          <div className="paper-wrap" aria-hidden>
            <div className={`paper ${reduced ? 'calm' : ''}`} ref={paperRef}>
              <span>{ritual.text}</span>
            </div>
          </div>
        )}
        {ritual.stage === 'burning' && (
          <p className="pill caption" aria-live="polite">
            타닥타닥, 재가 되어 날아가요
          </p>
        )}

        {ritual.stage === 'comfort' ? (
          <section className="glass comfort" aria-live="polite">
            <small>{COMFORT_TITLE}</small>
            <p>{ritual.line}</p>
            <div className="row2">
              <button type="button" className="soft-btn" onClick={burnAnother}>
                하나 더 태우기
              </button>
              <button type="button" className="warm-btn" onClick={finishRitual}>
                모닥불 보기
              </button>
            </div>
          </section>
        ) : timer.phase === 'done' ? (
          <section className="glass comfort done" aria-live="polite">
            <small>불멍 {timer.minutes}분 끝</small>
            <p className="big">오늘도 수고했어요</p>
            <p className="sub">불이 잔잔해졌어요. 천천히 일어나도 괜찮아요.</p>
            <button type="button" className="warm-btn" onClick={() => (haptic('tickWeak'), dispatchTimer({ type: 'dismiss' }))}>
              다시 불 피우기
            </button>
          </section>
        ) : (
          !timerOn &&
          ritual.stage !== 'burning' &&
          ritual.stage !== 'fold' && (
            <>
              <p className="pill today-line">
                {!rubbed && !todayLog.logs && !todayLog.worries ? '화면을 살살 문질러 보세요' : `오늘 장작 ${todayLog.logs}개 · 태운 걱정 ${todayLog.worries}개`}
              </p>
              <nav className="dock" aria-label="모닥불 앞에서 할 일">
                <button type="button" className="dock-btn" ref={logBtnRef} onClick={throwLog}>
                  <Svg svg={icons.log} size={34} />
                  <span>장작 넣기</span>
                </button>
                <button type="button" className="dock-btn main" onClick={openWorry}>
                  <Svg svg={icons.paper} size={34} />
                  <span>걱정 태우기</span>
                </button>
                <button type="button" className="dock-btn" onClick={() => openSheet('timer')}>
                  <Svg svg={icons.timer} size={34} />
                  <span>불멍 타이머</span>
                </button>
              </nav>
            </>
          )
        )}
        <p className="scene-notice">{NOTICE}</p>

        {/* 걱정 쓰기 */}
        {sheet === 'worry' && (
          <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && closeSheet()}>
            <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="worry-title">
              <h2 id="worry-title">걱정 한 줄 태우기</h2>
              <p className="sheet-sub">마음에 걸린 걸 한 줄로 적어 불에 넣어요.</p>
              <div className="paper-input">
                <textarea
                  ref={inputRef}
                  className="worry-input"
                  value={draft}
                  rows={2}
                  maxLength={MAX_WORRY * 8}
                  placeholder="예) 내일 발표가 자꾸 신경 쓰여요"
                  aria-label="걱정 한 줄"
                  onChange={(e) => setDraft(clampWorry(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      submitWorry();
                    }
                  }}
                />
                <small className={`count ${worryLength(draft) >= MAX_WORRY ? 'full' : ''}`}>
                  {worryLength(draft)}/{MAX_WORRY}
                </small>
              </div>
              <p className="privacy">적은 글은 저장되지 않고, 불에 들어가면 사라져요.</p>
              <div className="row2">
                <button type="button" className="soft-btn" onClick={closeSheet}>
                  닫기
                </button>
                <button type="button" className="warm-btn" disabled={!draft.trim()} onClick={submitWorry}>
                  불에 넣기
                </button>
              </div>
            </section>
          </div>
        )}

        {/* 위험 신호: 태우지 않고 상담 안내 */}
        {ritual.stage === 'safety' && (
          <div className="sheet-back">
            <section className="sheet safety" role="dialog" aria-modal="true" aria-labelledby="safety-title">
              <h2 id="safety-title">많이 힘든 마음이 느껴져요</h2>
              <p className="sheet-sub">이 마음은 불에 태우기보다 누군가와 함께 나누면 좋겠어요. 전화하면 지금 바로 이야기를 들어 줄 사람이 있어요.</p>
              <ul className="hotlines">
                {HOTLINES.map((h) => (
                  <li key={h.tel}>
                    <a className="hotline" href={`tel:${h.tel}`}>
                      <Svg svg={icons.phone} size={22} />
                      <span>
                        <b>
                          {h.name} <span className="nowrap">{h.number}</span>
                        </b>
                        <small>{h.note}</small>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              <p className="privacy">{EMERGENCY}</p>
              <p className="privacy">적은 글은 저장되지 않았어요.</p>
              <button type="button" className="soft-btn wide" onClick={finishRitual}>
                모닥불 곁에 조금 더 있을게요
              </button>
            </section>
          </div>
        )}

        {/* 타이머 */}
        {sheet === 'timer' && (
          <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && closeSheet()}>
            <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="timer-title">
              <h2 id="timer-title">불멍 타이머</h2>
              <p className="sheet-sub">정한 시간 동안 불만 바라봐요. 끝나면 불이 천천히 잦아들어요.</p>
              <div className="minutes" role="radiogroup" aria-label="시간">
                {TIMER_MINUTES.map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={pickMin === m} className={`min-btn ${pickMin === m ? 'on' : ''}`} onClick={() => (haptic('tickWeak'), setPickMin(m))}>
                    {m}분
                  </button>
                ))}
              </div>
              <div className="row2">
                <button type="button" className="soft-btn" onClick={closeSheet}>
                  닫기
                </button>
                <button type="button" className="warm-btn" onClick={startTimer}>
                  {pickMin}분 시작하기
                </button>
              </div>
            </section>
          </div>
        )}

        {/* 소리 */}
        {sheet === 'sound' && (
          <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && closeSheet()}>
            <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="sound-title">
              <h2 id="sound-title">모닥불 소리</h2>
              <p className="sheet-sub">녹음이 아니라 이 기기에서 직접 만든 소리예요. 앱을 열면 늘 꺼진 채로 시작해요.</p>
              <div className="switch-list">
                <button type="button" role="switch" aria-checked={soundOn} className="switch-row" onClick={toggleSound} disabled={!audioSupported()}>
                  <span>
                    <b>장작 타는 소리</b>
                    <small>타닥타닥, 낮게 깔리는 불 소리</small>
                  </span>
                  <i className={`sw ${soundOn ? 'on' : ''}`} />
                </button>
                <button type="button" role="switch" aria-checked={data.sound.wind} className="switch-row" onClick={() => (haptic('tickWeak'), setPrefs({ wind: !data.sound.wind }))}>
                  <span>
                    <b>바람 소리</b>
                    <small>멀리서 부는 밤바람</small>
                  </span>
                  <i className={`sw ${data.sound.wind ? 'on' : ''}`} />
                </button>
                <button type="button" role="switch" aria-checked={data.sound.crickets} className="switch-row" onClick={() => (haptic('tickWeak'), setPrefs({ crickets: !data.sound.crickets }))}>
                  <span>
                    <b>귀뚜라미</b>
                    <small>풀숲에서 찌르르</small>
                  </span>
                  <i className={`sw ${data.sound.crickets ? 'on' : ''}`} />
                </button>
                <label className="volume">
                  <span>소리 크기</span>
                  <input type="range" min={0} max={100} step={5} value={Math.round(data.sound.volume * 100)} onChange={(e) => setPrefs({ volume: Number(e.target.value) / 100 })} aria-label="소리 크기" />
                </label>
              </div>
              {status && <p className="privacy">{status}</p>}
              <button type="button" className="soft-btn wide" onClick={closeSheet}>
                닫기
              </button>
            </section>
          </div>
        )}
      </div>
    );
  } else if (screen === 'record') {
    body = (
      <div className="page">
        <header className="head">
          <h1>나의 모닥불 기록</h1>
          <p className="sub-line">걱정 내용은 남기지 않고, 불 피운 날만 남겨요.</p>
        </header>

        {lit === 0 ? (
          <section className="card empty">
            <Svg svg={stampArt(false)} size={56} />
            <p>
              아직 불을 피운 날이 없어요.
              <br />
              장작을 넣거나 걱정을 태우면 오늘 도장이 찍혀요.
            </p>
            <button type="button" className="warm-btn" onClick={() => back('fire')}>
              모닥불로 가기
            </button>
          </section>
        ) : null}

        <section className="card" aria-label="이번 주 도장">
          <div className="card-head">
            <h2>이번 주 도장</h2>
            <small>{st ? `연속 ${st}일째 불을 피웠어요` : '오늘 불을 피우면 도장이 찍혀요'}</small>
          </div>
          <ul className="week">
            {stamps.map((s, i) => (
              <li key={s.day} className={`${s.isToday ? 'today' : ''} ${s.future ? 'future' : ''}`}>
                <Svg svg={stampArt(s.lit)} size={38} className="stamp" />
                <small>{WEEK_LABELS[i]}</small>
              </li>
            ))}
          </ul>
        </section>

        <section className="card" aria-label="모아 보기">
          <h2>모아 보기</h2>
          <dl className="totals">
            <div>
              <dt>불 피운 날</dt>
              <dd>{tot.days}일</dd>
            </div>
            <div>
              <dt>넣은 장작</dt>
              <dd>{tot.logs}개</dd>
            </div>
            <div>
              <dt>태운 걱정</dt>
              <dd>{tot.worries}개</dd>
            </div>
            <div>
              <dt>불멍 시간</dt>
              <dd>{tot.minutes}분</dd>
            </div>
          </dl>
        </section>

        <section className="card" aria-label="모닥불 배경">
          <div className="card-head">
            <h2>모닥불 배경</h2>
            <small>{nextThemeLine(lit)}</small>
          </div>
          <div className="themes">
            {THEMES.map((t) => {
              const open = isUnlocked(t.id, lit);
              const on = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`theme ${on ? 'on' : ''} ${open ? '' : 'locked'}`}
                  aria-pressed={on}
                  aria-label={open ? `${t.label} 배경${on ? '(지금 배경)' : ''}` : `${t.label} 배경, 불 피운 날 ${t.need}일이면 열려요`}
                  onClick={() => {
                    if (!open) return;
                    haptic('tickWeak');
                    setData((d) => ({ ...d, theme: t.id }));
                  }}
                >
                  <Svg svg={themeArt(t.id)} className="theme-art" />
                  <span className="theme-name">{t.label}</span>
                  <small>{open ? t.desc : `불 피운 날 ${t.need}일`}</small>
                </button>
              );
            })}
          </div>
        </section>

        <section className="card" aria-label="걱정 개수">
          <button type="button" role="switch" aria-checked={data.countWorries} className="switch-row plain" onClick={() => (haptic('tickWeak'), setData((d) => ({ ...d, countWorries: !d.countWorries })))}>
            <span>
              <b>태운 걱정 개수 세기</b>
              <small>걱정 글은 켜도 꺼도 저장되지 않아요. 개수만 셀지 정해요.</small>
            </span>
            <i className={`sw ${data.countWorries ? 'on' : ''}`} />
          </button>
        </section>

        <div className="actions warm">
          <Button display="block" size="xlarge" onClick={() => (haptic('tickWeak'), go('share'))}>
            오늘 카드 공유하기
          </Button>
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => back('fire')}>
            모닥불로 돌아가기
          </Button>
          <button type="button" className="link" onClick={() => (setIntroStep(0), setIntroFromRecord(true), go('intro'))}>
            사용 방법 다시 보기
          </button>
        </div>
        {foot}
      </div>
    );
  } else {
    body = (
      <div className="page">
        <header className="head">
          <h1>오늘의 모닥불 카드</h1>
          <p className="sub-line">걱정 내용은 카드에 담기지 않아요.</p>
        </header>
        {shareImg ? <img className="shot" src={shareImg} alt={`공유 카드: ${todayLog.worries ? `오늘 걱정 ${todayLog.worries}개를 태웠어요` : '오늘 모닥불 앞에서 쉬어 갔어요'}. 오늘의 불씨, ${spark}`} /> : <div className="shot loading" aria-label="카드를 만드는 중" />}
        <div className="actions warm">
          <Button display="block" size="xlarge" onClick={share} loading={busy} disabled={!shareImg}>
            공유하기
          </Button>
          {status && (
            <p className="status" aria-live="polite">
              {status}
            </p>
          )}
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => back('record')}>
            기록으로 돌아가기
          </Button>
        </div>
        {foot}
      </div>
    );
  }

  return (
    <ColorSchemeArea theme={dark ? 'dark' : 'light'}>
      {sceneEl}
      <div className="app">{body}</div>
    </ColorSchemeArea>
  );
}
