import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Button, useAppearance } from '@toss/tds-mobile';
import { GameView, PieceView } from './GameView';
import { useBoardSize } from './lib/useBoardSize';
import { useBackNav } from './lib/backNav';
import { bestDaily, canPlayScored, currentStreak, dotDate, kstDateKey, msUntilKstMidnight, prettyDate } from './lib/daily';
import { openDaily, openFree, withGame } from './lib/flow';
import { canContinue, continueGame, hasMove, placeFromTray, type GameState, type Mode, type PlaceResult } from './lib/game';
import { paletteById, PALETTES, progress, reqText, isUnlocked } from './lib/palettes';
import { pieceById } from './lib/pieces';
import { applySafeArea, enableFakeAdForPreview, haptic, inToss, leaderboard, loadItem, preloadRewardedAd, rewardedAd, saveItem, shareCard } from './lib/platform';
import { drawShareCard } from './lib/shareCard';
import { cardMessage } from './lib/shareLayout';
import { finishGame, parseSave, SAVE_KEY, unlockStats, type Save } from './lib/store';

type Screen = 'home' | 'game' | 'collection' | 'howto';
type Toast = { id: number; text: string };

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

function useToday(): string {
  const [today, setToday] = useState(() => kstDateKey());
  useEffect(() => {
    const tick = () => setToday(kstDateKey());
    const iv = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return today;
}

const fmt = (n: number) => n.toLocaleString('ko-KR');

function untilMidnightText(): string {
  const m = Math.ceil(msUntilKstMidnight() / 60000);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}시간 ${m % 60}분` : `${m}분`;
}

/** 무늬 견본(천 6조각) */
function Swatch({ colors }: { colors: readonly string[] }) {
  return (
    <div className="swatch" aria-hidden="true">
      {colors.map((c, i) => (
        <span key={i} className={`fab f${i + 1}`} style={{ background: c }} />
      ))}
    </div>
  );
}

/** 첫 화면 그림: 작은 보자기 */
function HeroArt() {
  const art = ['11..2233', '1..42233', '55.4..6.', '554466..', '.3.1..22', '.33111.2', '6..5.4..', '66.55444'];
  return (
    <div className="hero-board" aria-hidden="true">
      {art.join('').split('').map((ch, i) => (
        <span key={i} className={ch === '.' ? 'hole' : `fab f${ch}`} />
      ))}
    </div>
  );
}

const HOWTO = [
  { title: '천 조각을 보자기에 놓아요', body: '아래 조각 3개 중 하나를 끌어다 8×8 보자기에 놓아요.\n조각은 손가락 위로 떠서 보이고, 놓일 자리가 미리 보여요.\n끌기가 어렵다면 조각을 눌러 고른 뒤 칸을 눌러도 돼요.', art: 'place' },
  { title: '한 줄을 채우면 바느질!', body: '가로나 세로 한 줄이 꽉 차면 바느질되어 사라지고 점수를 받아요.\n여러 줄을 한 번에, 또는 연달아 바느질하면 점수가 커져요.', art: 'line' },
  { title: '놓을 곳이 없으면 끝', body: '남은 조각 중 어느 것도 들어갈 자리가 없으면 한 판이 끝나요.\n오늘의 보자기는 모두에게 같은 조각이 나오고, 하루 한 번 기록돼요.', art: 'end' },
] as const;

function HowtoArt({ kind }: { kind: string }) {
  const rows = kind === 'line' ? ['111111..', '........', '.22.....', '.2..3...'] : kind === 'end' ? ['11.2233.', '1.44.233', '5544.66.', '.5.1.22.'] : ['........', '..11....', '..1.....', '........'];
  return (
    <div className="howto-art" aria-hidden="true">
      <div className="mini-board">
        {rows.join('').split('').map((ch, i) => (
          <span key={i} className={ch === '.' ? 'hole' : `fab f${ch}`} />
        ))}
      </div>
      {kind === 'line' && <span className="mini-stitch" />}
      {kind !== 'end' && (
        <div className="mini-tray">
          <PieceView piece={pieceById(kind === 'line' ? 'd2h' : 'k3c')!} color={1} cell={16} gap={2} />
        </div>
      )}
    </div>
  );
}

export default function App() {
  const dark = useDark();
  const reduced = useReducedMotion();
  const today = useToday();
  const boardSize = useBoardSize();
  const [save, setSave] = useState<Save | null>(null);
  const saveRef = useRef<Save | null>(null);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);
  const [screen, setScreen] = useState<Screen>('home');
  const [mode, setMode] = useState<Mode>('daily');
  const [paused, setPaused] = useState(false);
  const [showOver, setShowOver] = useState(false);
  const [howStep, setHowStep] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [share, setShare] = useState<{ img: string; msg: string; file: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [adBusy, setAdBusy] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => applySafeArea(), []);
  useEffect(() => {
    enableFakeAdForPreview();
    preloadRewardedAd();
  }, []);

  // 불러오기
  useEffect(() => {
    let alive = true;
    loadItem(SAVE_KEY).then((raw) => {
      if (!alive) return;
      const s = parseSave(raw);
      setSave(s);
      if (!s.onboarded) setScreen('howto');
    });
    return () => {
      alive = false;
    };
  }, []);
  // 저장
  useEffect(() => {
    if (save) void saveItem(SAVE_KEY, JSON.stringify(save));
  }, [save]);

  const say = useCallback((text: string) => setToast({ id: Date.now() + Math.random(), text }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const game: GameState | null = save ? save.games[mode] : null;
  const palette = paletteById(save?.palette ?? 'spring');
  const paletteVars = useMemo(() => Object.fromEntries(palette.colors.map((c, i) => [`--c${i + 1}`, c])) as CSSProperties, [palette]);

  // 화면을 떠나면(앱 전환·화면 꺼짐) 일시정지
  useEffect(() => {
    const on = () => {
      if (document.hidden && screen === 'game' && game && !game.over) setPaused(true);
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [screen, game]);

  const startMode = (m: Mode) => {
    const s = saveRef.current;
    if (!s) return;
    const r = m === 'daily' ? openDaily(s, today) : openFree(s, today);
    if (r.closedOld?.recorded && r.closedOld.save.history[0]) say(`${prettyDate(r.closedOld.save.history[0].dateKey)} 보자기를 ${fmt(r.closedOld.save.history[0].score)}점으로 기록했어요`);
    if (r.closedOld) for (const p of r.closedOld.unlocked) say(`새 무늬 '${p.name}'이(가) 열렸어요`);
    setSave(r.save);
    setMode(m);
    setPaused(false);
    setShowOver(!!r.game.over);
    setScreen('game');
    if (m === 'daily' && !r.resumed) say(r.game.practice ? '연습판이에요 · 기록되지 않아요' : '오늘의 점수 도전은 한 번만 기록돼요');
    if (r.resumed) say('하던 판을 이어서 해요');
  };

  const onPlace = useCallback(
    (slot: number, r: number, c: number): PlaceResult | null => {
      const s = saveRef.current;
      const g = s?.games[mode];
      if (!s || !g) return null;
      const res = placeFromTray(g, slot, r, c);
      if (!res) return null;
      const next = withGame(s, res.state);
      saveRef.current = next;
      setSave(next);
      if (s.haptics) haptic(res.cleared.length > 0 ? 'success' : 'tickWeak');
      if (res.state.over) setTimeout(() => setShowOver(true), reduced ? 300 : 900);
      return res;
    },
    [mode, reduced],
  );

  /** 결과 확정(기록·연속·무늬) 후 다음 동작 */
  const commit = (then: 'home' | 'again') => {
    const s = saveRef.current;
    const g = s?.games[mode];
    if (!s || !g) return;
    const r = finishGame(s, g);
    if (r.recorded) void leaderboard.submit(g.score);
    for (const p of r.unlocked) say(`새 무늬 '${p.name}'이(가) 열렸어요`);
    saveRef.current = r.save;
    setSave(r.save);
    setShowOver(false);
    setPaused(false);
    if (then === 'again') startMode(mode);
    else setScreen('home');
  };

  const quitGame = () => {
    const s = saveRef.current;
    const g = s?.games[mode];
    if (!s || !g) return;
    // 그만하기 = 지금 점수로 끝(이어하기 광고 없음)
    const next = withGame(s, { ...g, over: true, continued: true });
    saveRef.current = next;
    setSave(next);
    setPaused(false);
    setShowOver(true);
  };

  const watchAd = async () => {
    const s = saveRef.current;
    const g = s?.games[mode];
    if (!s || !g || adBusy) return;
    setAdBusy(true);
    const out = await rewardedAd.show();
    setAdBusy(false);
    if (out !== 'rewarded') {
      say(out === 'skipped' ? '광고를 끝까지 봐야 이어할 수 있어요' : '지금은 광고를 불러올 수 없어요');
      return;
    }
    const cont = continueGame(g);
    if (!cont) return;
    const next = withGame(s, cont);
    saveRef.current = next;
    setSave(next);
    setShowOver(false);
    say('새 조각 3개를 받았어요');
  };

  const openShare = async (g: GameState, streak: number) => {
    setBusy(true);
    try {
      const img = await drawShareCard(g, streak, palette);
      setShare({ img, msg: cardMessage(g, streak), file: `jogakbo-${g.dateKey}.png` });
    } catch {
      say('카드를 만들지 못했어요');
    }
    setBusy(false);
  };

  const doShare = async () => {
    if (!share) return;
    setBusy(true);
    const r = await shareCard(share.img, share.file, share.msg);
    setBusy(false);
    if (r === 'saved-shared' || r === 'web-shared') say('공유했어요');
    else if (r === 'saved') say('사진첩에 저장했어요');
    else if (r === 'copied') say('자랑 글을 복사했어요 · 카드는 길게 눌러 저장하세요');
    else if (r === 'show-image') say('카드를 길게 눌러 저장하세요');
  };

  const finishHowto = () => {
    const s = saveRef.current;
    if (s && !s.onboarded) setSave({ ...s, onboarded: true });
    setHowStep(0);
    setScreen(game && screen === 'howto' && paused ? 'game' : 'home');
  };

  // 휴대폰 뒤로 가기: 게임 중이면 일시정지, 일시정지 중이면 처음 화면(판은 저장), 나머지는 처음 화면
  useBackNav(screen !== 'home' || !!share, () => {
    if (share) {
      setShare(null);
      return screen !== 'home';
    }
    if (screen === 'game') {
      if (showOver) {
        commit('home');
        return false;
      }
      if (!paused) {
        setPaused(true);
        return true;
      }
      setPaused(false);
      setScreen('home');
      return false;
    }
    if (screen === 'howto') {
      const toGame = paused && !!game;
      finishHowto();
      return toGame;
    }
    setScreen('home');
    return false;
  });

  if (!save) return <div className="app boot" />;

  const stats = unlockStats(save);
  const streakNow = currentStreak(save.streak, today);
  const scoredLeft = canPlayScored(save.history, today);
  const todayRec = save.history.find((h) => h.dateKey === today);
  const dailyGame = save.games.daily;
  const dailyInProgress = !!dailyGame && dailyGame.dateKey === today && !dailyGame.over;
  const unlockedCount = PALETTES.filter((p) => isUnlocked(p, stats)).length;

  // ---------- 방법 안내 ----------
  if (screen === 'howto') {
    const st = HOWTO[howStep];
    return (
      <div className="app page-full howto" style={paletteVars}>
        <div className="howto-top">
          <span className="step-dots" aria-hidden="true">
            {HOWTO.map((_, i) => (
              <span key={i} className={i === howStep ? 'on' : ''} />
            ))}
          </span>
          <button type="button" className="btn ghost small" onClick={finishHowto}>
            건너뛰기
          </button>
        </div>
        <HowtoArt kind={st.art} />
        <h1 className="howto-title">{st.title}</h1>
        <p className="sub pre center">{st.body}</p>
        <div className="cta">
          <Button display="block" size="xlarge" onClick={() => (howStep < HOWTO.length - 1 ? setHowStep(howStep + 1) : finishHowto())}>
            {howStep < HOWTO.length - 1 ? '다음' : '시작하기'}
          </Button>
        </div>
      </div>
    );
  }

  // ---------- 무늬 모으기 ----------
  if (screen === 'collection') {
    return (
      <div className="app page-full scroll" style={paletteVars}>
        <div className="bar">
          <button type="button" className="icon-btn" aria-label="뒤로" onClick={() => setScreen('home')}>
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <h1 className="bar-title">무늬 모으기</h1>
        </div>
        <p className="sub pad-x">
          바느질한 줄·끝낸 판·연속 일수로 새 천 무늬가 열려요. 꾸미기만 바뀌고 점수에는 영향이 없어요.
          <br />
          지금까지 <b>바느질 {fmt(stats.totalLines)}줄</b> · <b>{fmt(stats.gamesPlayed)}판</b> · 최고 연속 <b>{stats.bestStreak}일</b>
        </p>
        <ul className="pal-list">
          {PALETTES.map((p) => {
            const open = isUnlocked(p, stats);
            const on = save.palette === p.id;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className={`pal${on ? ' on' : ''}${open ? '' : ' locked'}`}
                  disabled={!open}
                  aria-pressed={on}
                  onClick={() => {
                    setSave({ ...save, palette: p.id });
                    say(`'${p.name}' 무늬로 바꿨어요`);
                  }}
                >
                  <Swatch colors={p.colors} />
                  <span className="pal-text">
                    <b>{p.name}</b>
                    <small>{open ? (on ? '사용 중' : p.desc) : `${reqText(p.req)} 하면 열려요`}</small>
                    {!open && (
                      <span className="meter" aria-label={`진행 ${Math.round(progress(p, stats) * 100)}%`}>
                        <span style={{ width: `${progress(p, stats) * 100}%` }} />
                      </span>
                    )}
                  </span>
                  {!open && (
                    <svg className="lock" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2.5" fill="currentColor" /><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {toast && <div className="toast" key={toast.id} role="status">{toast.text}</div>}
      </div>
    );
  }

  // ---------- 게임 ----------
  if (screen === 'game' && game) {
    const best = mode === 'free' ? save.stats.bestFree : bestDaily(save.history);
    const label = mode === 'free' ? '자유 모드' : game.practice ? '오늘의 보자기 · 연습' : '오늘의 보자기';
    const preview = showOver ? finishGame(save, game) : null;
    const pStreak = preview ? currentStreak(preview.save.streak, today) : 0;
    const showAd = !!preview && canContinue(game) && rewardedAd.available();
    return (
      <div className="app game-screen" style={paletteVars}>
        <header className="hud">
          <button type="button" className="icon-btn pause-btn" aria-label="일시정지" onClick={() => setPaused(true)} disabled={showOver}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5" fill="currentColor" /><rect x="14" y="5" width="4" height="14" rx="1.5" fill="currentColor" /></svg>
          </button>
          <div className="hud-mid">
            <span className="hud-label">{label}</span>
            <strong className="hud-score" data-testid="score" aria-label={`점수 ${game.score}점`}>{fmt(game.score)}</strong>
          </div>
          <div className="hud-side">
            <span>최고</span>
            <b>{fmt(Math.max(best, mode === 'free' ? game.score : 0))}</b>
          </div>
        </header>
        <div className="hud-sub" aria-live="polite">
          <span>바느질 {game.lines}줄</span>
          {game.combo >= 2 && <span className="combo">연속 {game.combo}</span>}
          {mode === 'daily' && <span>{dotDate(game.dateKey)}</span>}
        </div>
        <GameView game={game} size={boardSize} disabled={paused || showOver} reduced={reduced} onPlace={onPlace} onInvalid={say} />

        {paused && !showOver && (
          <div className="modal-bg" role="dialog" aria-modal="true" aria-labelledby="pause-title">
            <div className="modal">
              <h2 id="pause-title">잠시 멈춤</h2>
              <p className="sub">판은 저장돼 있어요. 언제든 이어서 할 수 있어요.</p>
              <Button display="block" size="large" onClick={() => setPaused(false)}>
                이어하기
              </Button>
              <button type="button" className="btn soft" onClick={() => setSave({ ...save, haptics: !save.haptics })} aria-pressed={save.haptics}>
                손 떨림(햅틱) {save.haptics ? '켜짐' : '꺼짐'}
              </button>
              <button type="button" className="btn soft" onClick={() => { setHowStep(0); setScreen('howto'); }}>
                방법 보기
              </button>
              <button type="button" className="btn soft" onClick={() => { setPaused(false); setScreen('home'); }}>
                처음 화면으로(판 저장)
              </button>
              <button type="button" className="btn line danger" onClick={quitGame}>
                {mode === 'daily' && !game.practice ? '그만하고 지금 점수로 기록' : '그만하기'}
              </button>
            </div>
          </div>
        )}

        {preview && (
          <div className="modal-bg" role="dialog" aria-modal="true" aria-labelledby="over-title">
            <div className="modal over">
              <h2 id="over-title">{hasMove(game.board, game.tray) ? '한 판 끝!' : '더 놓을 곳이 없어요'}</h2>
              <p className="over-kicker">{label}{mode === 'daily' ? ` · ${prettyDate(game.dateKey)}` : ''}</p>
              <strong className="over-score" data-testid="final-score">{fmt(game.score)}점</strong>
              <ul className="over-stats">
                <li>
                  <span>바느질</span>
                  <b>{game.lines}줄</b>
                </li>
                {mode === 'free' ? (
                  <li>
                    <span>최고 점수</span>
                    <b>{fmt(preview.save.stats.bestFree)}점{preview.newBest ? ' · 새 기록!' : ''}</b>
                  </li>
                ) : (
                  <>
                    <li>
                      <span>{game.practice ? '오늘 기록' : '연속'}</span>
                      <b>{game.practice ? `${fmt(save.history.find((h) => h.dateKey === game.dateKey)?.score ?? 0)}점(연습은 기록 안 함)` : `${pStreak}일째`}</b>
                    </li>
                    <li>
                      <span>보자기 최고</span>
                      <b>{fmt(bestDaily(preview.save.history))}점</b>
                    </li>
                  </>
                )}
              </ul>
              {preview.unlocked.length > 0 && <p className="unlock-note">새 무늬가 열려요: {preview.unlocked.map((p) => p.name).join(', ')}</p>}
              {showAd && (
                <button type="button" className="btn ad" onClick={watchAd} disabled={adBusy} data-testid="ad-continue">
                  {adBusy ? '광고 불러오는 중…' : '광고 보고 이어하기 · 새 조각 3개'}
                </button>
              )}
              <button type="button" className="btn soft" onClick={() => openShare(game, pStreak)} disabled={busy}>
                결과 카드 공유
              </button>
              <Button display="block" size="large" onClick={() => commit('again')}>
                {mode === 'free' ? '다시 하기' : '오늘 보자기 연습하기'}
              </Button>
              <button type="button" className="btn ghost" onClick={() => commit('home')}>
                처음 화면으로
              </button>
            </div>
          </div>
        )}
        {share && <ShareSheet share={share} busy={busy} onShare={doShare} onClose={() => setShare(null)} />}
        {toast && <div className="toast" key={toast.id} role="status">{toast.text}</div>}
      </div>
    );
  }

  // ---------- 처음 화면 ----------
  const recent = save.history.slice(0, 7);
  return (
    <div className="app page-full scroll home" style={paletteVars}>
      <div className="home-hero">
        <HeroArt />
        <h1 className="home-title">조각보 퍼즐</h1>
        <p className="sub center">천 조각을 이어 붙여 보자기를 바느질해요</p>
      </div>

      <section className="card daily-card">
        <div className="card-head">
          <span className="kicker">오늘의 보자기</span>
          <span className="date">{prettyDate(today)}</span>
        </div>
        {scoredLeft ? (
          <p className="card-body">{dailyInProgress && !dailyGame!.practice ? `하던 판이 있어요 · 지금 ${fmt(dailyGame!.score)}점` : '모두에게 같은 조각이 나와요. 점수는 하루 한 번만 기록돼요.'}</p>
        ) : (
          <p className="card-body">
            오늘 기록 <b>{fmt(todayRec?.score ?? 0)}점</b> · 내일 새 보자기까지 {untilMidnightText()}
            <br />
            <small>같은 조각으로 연습은 몇 번이든 할 수 있어요(기록 안 됨)</small>
          </p>
        )}
        <div className="streak-row">
          <span className="streak" aria-label={`연속 ${streakNow}일`}>
            <b>{streakNow}</b>일 연속
          </span>
          <span className="sub small">최고 {save.streak.best}일 · 보자기 최고 {fmt(bestDaily(save.history))}점</span>
        </div>
        <Button display="block" size="large" onClick={() => startMode('daily')}>
          {scoredLeft ? (dailyInProgress ? '이어서 하기' : '오늘의 보자기 시작') : dailyInProgress ? '연습 이어하기' : '연습하기'}
        </Button>
      </section>

      <section className="card">
        <div className="card-head">
          <span className="kicker navy">자유 모드</span>
          <span className="date">최고 {fmt(save.stats.bestFree)}점</span>
        </div>
        <p className="card-body">{save.games.free && !save.games.free.over ? `하던 판이 있어요 · 지금 ${fmt(save.games.free.score)}점` : '끝없이 이어지는 조각으로 최고 기록에 도전해요.'}</p>
        <button type="button" className="btn soft" onClick={() => startMode('free')}>
          {save.games.free && !save.games.free.over ? '이어서 하기' : '자유 모드 시작'}
        </button>
      </section>

      <div className="tiles">
        <button type="button" className="tile" onClick={() => setScreen('collection')}>
          <Swatch colors={palette.colors} />
          <b>무늬 모으기</b>
          <small>{unlockedCount}/{PALETTES.length} 모음</small>
        </button>
        <button type="button" className="tile" onClick={() => { setHowStep(0); setScreen('howto'); }}>
          <span className="tile-icon" aria-hidden="true">?</span>
          <b>방법 보기</b>
          <small>규칙·점수</small>
        </button>
      </div>
      {leaderboard.available() && (
        <button type="button" className="btn line wide" onClick={() => void leaderboard.open()}>
          오늘의 보자기 순위 보기
        </button>
      )}

      {recent.length > 0 && (
        <section className="card">
          <span className="kicker">최근 기록</span>
          <ul className="records">
            {recent.map((h) => (
              <li key={h.dateKey}>
                <span>{prettyDate(h.dateKey)}</span>
                <b>{fmt(h.score)}점</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="foot">전체이용가 목표 · 뽑기·결제 없음 · 기록은 이 기기에만 저장돼요</p>
      {toast && <div className="toast" key={toast.id} role="status">{toast.text}</div>}
    </div>
  );
}

function ShareSheet({ share, busy, onShare, onClose }: { share: { img: string }; busy: boolean; onShare: () => void; onClose: () => void }) {
  return (
    <div className="modal-bg share-bg" role="dialog" aria-modal="true" aria-label="결과 카드">
      <div className="modal share">
        <img src={share.img} alt="결과 카드: 점수와 보자기 그림" className="share-img" />
        <Button display="block" size="large" onClick={onShare} disabled={busy}>
          공유하기
        </Button>
        <button type="button" className="btn ghost" onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  );
}
