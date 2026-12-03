import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Cake } from './Cake';
import { Coach } from './Coach';
import { Customer } from './Customer';
import { Stall } from './Stall';
import {
  CAKES,
  DECORS,
  DECOR_BONUS,
  HELPERS,
  TUTORIAL_DONE,
  applyOffline,
  buyDecor,
  buyHelper,
  buyTap,
  canCheckIn,
  checkIn,
  checkInReward,
  claimMission,
  earn,
  fmt,
  fmtDuration,
  helperCost,
  helperVisible,
  missionDone,
  missionLabel,
  missionProgress,
  missionReward,
  multiplier,
  newGame,
  nextDecor,
  nextHiddenHelper,
  perSec,
  restore,
  tapCost,
  tapValue,
  unlockedCakes,
  type GameState,
} from './lib/game';
import { CUSTOMERS, FEVER_MS, FEVER_MULT, feverActive, orderTimeLeft } from './lib/orders';
import { decideBack, listenBack, type BackController, type BackState } from './lib/backNav';
import { applySafeArea, appLink, closeApp, enableFakeAdForPreview, haptic, inToss, leaderboard, loadItem, preloadRewardedAd, rewardedAd, saveItem, shareText, subscribeNativeBack } from './lib/platform';
import { callCustomer, newWorld, tapCake, worldTick, type World, type WorldEvent } from './lib/session';
import { TUT_STEPS, canPressNext, startTutorial, tutorialActive, tutorialReduce, type TutEvent, type TutProgress } from './lib/tutorial';

const STORE_KEY = 'game.v1';
type Tab = 'helpers' | 'shop' | 'book';
interface Pop {
  id: number;
  x: number;
  y: number;
  text: string;
  hot: boolean;
}
type Notice =
  | { kind: 'offline'; sec: number; amount: number; doubled?: boolean }
  | { kind: 'checkin'; streak: number; reward: number }
  | { kind: 'unlock'; index: number }
  | { kind: 'help' };

export default function App() {
  const [world, setWorld] = useState<World | null>(null);
  const [tut, setTut] = useState<TutProgress>(() => startTutorial(TUTORIAL_DONE));
  const [tab, setTab] = useState<Tab>('helpers');
  const [pops, setPops] = useState<Pop[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [status, setStatus] = useState('');
  const [squish, setSquish] = useState(0);
  const [exitAsk, setExitAsk] = useState(false);
  const worldRef = useRef<World | null>(null);
  const tutRef = useRef(tut);
  const popId = useRef(0);

  const commit = useCallback((w: World) => {
    worldRef.current = w;
    setWorld(w);
  }, []);

  const showToast = useCallback((text: string) => {
    const id = ++popId.current;
    setToast({ id, text });
    setTimeout(() => setToast((t) => (t && t.id === id ? null : t)), 1800);
  }, []);

  const save = useCallback(() => {
    const w = worldRef.current;
    if (w) saveItem(STORE_KEY, JSON.stringify(w.game));
  }, []);

  // ---------- 처음 안내 ----------
  const applyTut = useCallback(
    (next: TutProgress) => {
      const prev = tutRef.current;
      if (next === prev) return;
      tutRef.current = next;
      setTut(next);
      const w = worldRef.current;
      if (!w) return;
      let nw = w;
      if (!next.replay) nw = { ...nw, game: { ...nw.game, tutorial: next.step } };
      if (next.step !== prev.step) {
        const id = TUT_STEPS[next.step]?.id;
        if (id === 'buy') setTab('helpers');
        if (id === 'order') nw = callCustomer(nw, Date.now());
        if (!tutorialActive(next)) nw = { ...nw, ordersEnabled: true };
      }
      if (nw !== w) commit(nw);
      if (!tutorialActive(next)) save();
    },
    [commit, save],
  );

  const tutEvent = useCallback(
    (e: TutEvent) => {
      const p = tutRef.current;
      if (!tutorialActive(p)) return;
      const g = worldRef.current?.game;
      const canAfford = g ? g.coins >= helperCost(HELPERS[0], g.helpers[HELPERS[0].id] ?? 0) || (g.helpers[HELPERS[0].id] ?? 0) > 0 : true;
      applyTut(tutorialReduce(p, e, { canAffordFirstHelper: canAfford }));
    },
    [applyTut],
  );

  const handleEvents = useCallback(
    (events: WorldEvent[]) => {
      for (const e of events) {
        if (e.type === 'fever') {
          haptic('success');
          showToast(`피버 타임! ${FEVER_MS / 1000}초 동안 ${FEVER_MULT}배`);
        } else if (e.type === 'orderDone') {
          haptic('success');
          showToast(e.tip > 0 ? `주문 완료! +${fmt(e.pay)} · 팁 +${fmt(e.tip)}` : `주문 완료! +${fmt(e.pay)}`);
          tutEvent({ type: 'orderDone' });
        } else if (e.type === 'orderMissed') {
          showToast('손님이 기다리다 갔어요. 다음엔 더 빨리!');
        }
      }
    },
    [showToast, tutEvent],
  );

  // ---------- 불러오기 + 비운 동안 번 떡 ----------
  useEffect(() => {
    const stopSafeArea = applySafeArea();
    enableFakeAdForPreview();
    preloadRewardedAd();
    loadItem(STORE_KEY).then((raw) => {
      const now = Date.now();
      const saved = restore(raw);
      const game = saved ? applyOffline(saved, now) : null;
      const g: GameState = game ? game.state : newGame(now);
      const p = startTutorial(g.tutorial);
      tutRef.current = p;
      setTut(p);
      commit(newWorld(g, now, !tutorialActive(p)));
      if (game && game.amount >= 1 && game.sec >= 60) setNotice({ kind: 'offline', sec: game.sec, amount: game.amount });
      if (tutorialActive(p) && TUT_STEPS[p.step]?.id === 'order') commit(callCustomer(worldRef.current!, now));
    });
    return stopSafeArea;
  }, [commit]);

  // ---------- 0.1초마다: 자동 판매·피버·손님 ----------
  const ready = world !== null;
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(() => {
      const w = worldRef.current;
      if (!w) return;
      const r = worldTick(w, Date.now());
      commit(r.world);
      if (r.sold > 0 && TUT_STEPS[tutRef.current.step]?.id === 'auto') tutEvent({ type: 'autoSold', amount: r.sold });
      handleEvents(r.events);
    }, 100);
    return () => clearInterval(t);
  }, [ready, commit, tutEvent, handleEvents]);

  // ---------- 저장: 5초마다, 그리고 앱이 가려질 때 ----------
  useEffect(() => {
    const t = setInterval(save, 5000);
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        save();
        const w = worldRef.current;
        if (w) leaderboard.submit(w.game.total);
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
    };
  }, [save]);

  // ---------- 앱으로 돌아오면 비운 시간 정산 ----------
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState !== 'visible') return;
      const w = worldRef.current;
      if (!w) return;
      const r = applyOffline(w.game, Date.now());
      commit({ ...w, game: r.state });
      if (r.amount >= 1 && r.sec >= 60) setNotice({ kind: 'offline', sec: r.sec, amount: r.amount });
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [commit]);

  // ---------- 휴대폰 뒤로 가기: 창 닫기 → 따라 하기 그만 → "게임을 종료할까요?" ----------
  const backState = useRef<BackState>({ exitAsk: false, notice: false, tutorial: false });
  const tutEventRef = useRef(tutEvent);
  useEffect(() => {
    backState.current = { exitAsk, notice: notice !== null, tutorial: tutorialActive(tut) };
    tutEventRef.current = tutEvent;
  });
  const backCtl = useRef<BackController | null>(null);
  useEffect(() => {
    const ctl = listenBack(
      () => {
        const a = decideBack(backState.current);
        if (a === 'closeExitAsk') setExitAsk(false);
        else if (a === 'closeNotice') setNotice(null);
        else if (a === 'skipTutorial') tutEventRef.current({ type: 'skip' });
        else {
          save();
          setExitAsk(true);
        }
      },
      window,
      subscribeNativeBack,
    );
    backCtl.current = ctl;
    return () => {
      ctl.stop();
      if (backCtl.current === ctl) backCtl.current = null;
    };
  }, [save]);

  const exitGame = async () => {
    save();
    const w = worldRef.current;
    if (w) leaderboard.submit(w.game.total);
    if (await closeApp()) return;
    setExitAsk(false);
    backCtl.current?.leave();
    if (!inToss()) showToast('미리보기 화면이라 여기서는 닫히지 않아요');
  };

  // ---------- 새 떡 해금 축하 ----------
  const unlocked = world ? unlockedCakes(world.game.total) : 1;
  const lastUnlocked = useRef<number | null>(null);
  useEffect(() => {
    if (!world) return;
    // 불러온 직후 처음 한 번은 기준만 잡는다(이미 연 떡을 다시 알리지 않게)
    if (lastUnlocked.current !== null && unlocked > lastUnlocked.current) {
      setNotice({ kind: 'unlock', index: unlocked - 1 });
      haptic('success');
      save();
      leaderboard.submit(world.game.total);
    }
    lastUnlocked.current = unlocked;
  }, [unlocked]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!world) {
    return (
      <main className="app loading">
        <Cake index={0} className="loading-cake" />
        <p>떡집 문 여는 중…</p>
      </main>
    );
  }

  const game = world.game;
  const now = game.lastTick;
  const ps = perSec(game);
  const current = unlocked - 1;
  const next = CAKES[unlocked];
  const progress = next ? Math.min(1, (game.total - CAKES[current].unlockAt) / (next.unlockAt - CAKES[current].unlockAt)) : 1;
  const fever = feverActive(world.fever, now);
  const order = world.order;
  const shownCake = order ? order.cake : current;
  const checkInReady = canCheckIn(game, now);
  const tutOn = tutorialActive(tut);

  const update = (fn: (g: GameState) => GameState | null, tutE?: TutEvent) => {
    const w = worldRef.current;
    if (!w) return;
    const g = fn(w.game);
    if (!g) return;
    haptic('tickWeak');
    commit({ ...w, game: g });
    if (tutE) tutEvent(tutE);
  };

  const onTap = (e: PointerEvent<HTMLButtonElement>) => {
    const w = worldRef.current;
    if (!w) return;
    const t = Date.now();
    const r = tapCake(w, t);
    commit(r.world);
    haptic('tickWeak');
    const rect = e.currentTarget.getBoundingClientRect();
    const id = ++popId.current;
    const x = (e.clientX || rect.left + rect.width / 2) - rect.left;
    const y = (e.clientY || rect.top + rect.height / 2) - rect.top;
    const hot = feverActive(r.world.fever, t);
    setPops((p) => [...p.slice(-14), { id, x, y, text: `+${fmt(r.gained)}`, hot }]);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 800);
    setSquish((n) => n + 1);
    tutEvent({ type: 'tap' });
    handleEvents(r.events);
  };

  const doCheckIn = () => {
    const r = checkIn(game, Date.now());
    if (!r) return;
    commit({ ...world, game: r.state });
    setNotice({ kind: 'checkin', streak: r.streak, reward: r.reward });
    saveItem(STORE_KEY, JSON.stringify(r.state));
  };

  const claim = (slot: number) => {
    const w = worldRef.current;
    if (!w) return;
    const r = claimMission(w.game, slot);
    if (!r) return;
    commit({ ...w, game: r.state });
    haptic('success');
    showToast(`미션 완료! +${fmt(r.reward)}`);
  };

  const doubleOffline = async (amount: number) => {
    const r = await rewardedAd.show();
    if (r !== 'rewarded') {
      showToast(r === 'skipped' ? '광고를 끝까지 보면 2배가 돼요.' : '지금은 광고를 불러올 수 없어요.');
      return;
    }
    const w = worldRef.current;
    if (!w) return;
    commit({ ...w, game: earn(w.game, amount) });
    setNotice((n) => (n && n.kind === 'offline' ? { ...n, doubled: true } : n));
  };

  const brag = async () => {
    const link = await appLink();
    const text = `[찰떡 떡집 키우기] 우리 떡집은 지금 ${CAKES[current].name}까지 만들어요! 지금까지 판 떡 ${fmt(game.total)}개 🍡\n${link}`;
    const r = await shareText(text);
    setStatus(r === 'shared' ? '' : r === 'copied' ? '자랑 문구를 복사했어요. 친구에게 붙여 넣어 주세요.' : '공유가 막혔어요.');
  };

  const replayTutorial = () => {
    setNotice(null);
    setTab('helpers');
    applyTut(startTutorial(0, true));
  };

  const hidden = nextHiddenHelper(game);
  const decorNext = nextDecor(game);
  const firstOwned = game.helpers[HELPERS[0].id] ?? 0;
  const canAffordFirst = game.coins >= helperCost(HELPERS[0], firstOwned) || firstOwned > 0;
  const showNext = tutOn && canPressNext(tut, { canAffordFirstHelper: canAffordFirst });

  return (
    <main className={`app${fever ? ' is-fever' : ''}`}>
      <header className="hud" data-tut="hud">
        <div className="hud-main">
          <p className="coins" aria-live="polite">
            <span aria-hidden>🍡</span> {fmt(game.coins)}
          </p>
          <p className="rate">
            {ps > 0 ? (
              <>
                1초에 <b>{fmt(ps)}</b>개씩 팔려요
              </>
            ) : (
              '도우미를 부르면 알아서 팔려요'
            )}
            {multiplier(game) > 1 && <small> · 판매 ×{multiplier(game).toFixed(2)}</small>}
          </p>
        </div>
        <div className="hud-btns">
          {checkInReady && (
            <button className="icon-btn gift" type="button" onClick={doCheckIn} aria-label="오늘 출석 보상 받기">
              🎁<i className="dot" />
            </button>
          )}
          <button className="icon-btn" type="button" onClick={() => setNotice({ kind: 'help' })} aria-label="게임 방법 보기">
            ?
          </button>
        </div>
      </header>

      <section className={`stage${fever ? ' fever' : ''}${game.decor >= 3 ? ' pots' : ''}`}>
        <Stall decor={game.decor} />
        {toast && (
          <p key={toast.id} className="toast" role="status">
            {toast.text}
          </p>
        )}
        <div className={`stage-main${!order && world.mood === 'none' && !world.ordersEnabled ? ' solo' : ''}`} data-tut="stage-main">
          <div className="customer-area" data-tut="customer">
            {order ? (
              <>
                <div className="bubble" aria-label={`${CUSTOMERS[order.customer]}: ${CAKES[order.cake].name} ${order.qty}개 주문, ${order.filled}개 채움`}>
                  <Cake index={order.cake} className="bubble-cake" />
                  <b>×{order.qty - order.filled}</b>
                  <span className="timer">
                    <i style={{ width: `${orderTimeLeft(order, now) * 100}%` }} className={orderTimeLeft(order, now) < 0.3 ? 'low' : ''} />
                  </span>
                </div>
                <Customer kind={order.customer} mood="none" className="critter bob" />
                <small className="who">{CUSTOMERS[order.customer]}</small>
              </>
            ) : world.mood !== 'none' ? (
              <>
                <div className={`bubble small ${world.mood}`}>{world.mood === 'thanks' ? '고마워요! 💕' : '다음에 올게요…'}</div>
                <Customer kind={world.lastCustomer} mood={world.mood} className="critter leave" />
              </>
            ) : (
              <p className="waiting">{world.ordersEnabled ? '손님이 오고 있어요…' : ''}</p>
            )}
          </div>
          <button
            className="cake-btn"
            type="button"
            data-tut="cake"
            onPointerDown={onTap}
            aria-label={`${CAKES[shownCake].name} 빚기, 한 번에 ${fmt(tapValue(game) * (fever ? FEVER_MULT : 1))}개`}
          >
            <span key={squish} className={squish ? 'squishy' : undefined}>
              <Cake index={shownCake} happy={fever || world.mood === 'thanks'} className="hero-cake" />
            </span>
            {pops.map((p) => (
              <span key={p.id} className={`pop-num${p.hot ? ' hot' : ''}`} style={{ left: p.x, top: p.y }} aria-hidden>
                {p.text}
              </span>
            ))}
          </button>
        </div>
        <div className={`fever-bar${fever ? ' on' : ''}`} aria-label={fever ? '피버 중' : '피버 게이지'}>
          <i style={{ width: `${(fever ? (world.fever.until - now) / FEVER_MS : world.fever.gauge) * 100}%` }} />
          <span>{fever ? `🔥 피버! 떡이 ${FEVER_MULT}배` : world.fever.gauge > 0 ? '🔥 계속 톡톡! 게이지가 차면 피버' : '🔥 빠르게 연타하면 피버'}</span>
        </div>
        <div className="goal" data-tut="goal">
          {next ? (
            <>
              <span>
                다음 떡 <b>{next.name}</b>까지 {fmt(Math.max(0, next.unlockAt - game.total))}개
              </span>
              <span className="bar">
                <i style={{ width: `${progress * 100}%` }} />
              </span>
            </>
          ) : (
            <span>모든 떡을 다 모았어요! 전설의 떡집 🏆</span>
          )}
        </div>
      </section>

      <section className="missions" aria-label="오늘의 미션">
        {game.missions.map((m, i) => {
          const done = missionDone(game, m);
          const pr = missionProgress(game, m);
          return (
            <button key={`${i}-${m.kind}-${m.target}-${m.base}`} type="button" className={`mission${done ? ' done' : ''}`} disabled={!done} onClick={() => claim(i)}>
              <span className="m-label">{missionLabel(m)}</span>
              {done ? (
                <span className="m-claim">받기 +{fmt(missionReward(game, m))}</span>
              ) : (
                <>
                  <span className="m-bar">
                    <i style={{ width: `${(pr / m.target) * 100}%` }} />
                  </span>
                  <span className="m-num">
                    {fmt(pr)}/{fmt(m.target)} · 🍡{fmt(missionReward(game, m))}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </section>

      <nav className="tabs" role="tablist">
        {(
          [
            ['helpers', '도우미'],
            ['shop', '가게 꾸미기'],
            ['book', '떡 도감'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} type="button" onClick={() => setTab(id)}>
            {label}
            {id === 'shop' && decorNext && game.coins >= decorNext.cost && <i className="dot" />}
          </button>
        ))}
      </nav>

      <div className="panel">
        {tab === 'helpers' && (
          <ul className="shop-list">
            {HELPERS.map((h, i) => {
              if (!helperVisible(game, i)) return null;
              const owned = game.helpers[h.id] ?? 0;
              const cost = helperCost(h, owned);
              const ok = game.coins >= cost;
              return (
                <li key={h.id}>
                  <div>
                    <b>{h.name}</b> <span className="own">×{owned}</span>
                    <p>
                      {h.desc} · 1초에 +{fmt(h.perSec)}
                    </p>
                  </div>
                  <button type="button" data-tut={i === 0 ? 'buy-apprentice' : undefined} disabled={!ok} onClick={() => update((g) => buyHelper(g, h.id), { type: 'buy', id: h.id })}>
                    🍡 {fmt(cost)}
                  </button>
                </li>
              );
            })}
            {hidden && (
              <li className="locked">
                <div>
                  <b>??? 새 도우미</b>
                  <p>
                    떡을 {fmt(hidden.helper.baseCost / 2)}개 팔면 나타나요 ({fmt(Math.min(game.total, hidden.helper.baseCost / 2))}/{fmt(hidden.helper.baseCost / 2)})
                  </p>
                </div>
              </li>
            )}
          </ul>
        )}

        {tab === 'shop' && (
          <ul className="shop-list">
            <li>
              <div>
                <b>황금 절구</b> <span className="own">Lv.{game.tapLevel}</span>
                <p>한 번 누를 때 빚는 떡이 늘어요. 지금 한 번에 {fmt(tapValue(game))}개</p>
              </div>
              <button type="button" disabled={game.coins < tapCost(game.tapLevel)} onClick={() => update(buyTap)}>
                🍡 {fmt(tapCost(game.tapLevel))}
              </button>
            </li>
            {decorNext ? (
              <li>
                <div>
                  <b>{decorNext.name}</b> <span className="own">꾸미기 {game.decor + 1}/{DECORS.length}</span>
                  <p>
                    {decorNext.desc} · 모든 판매 +{DECOR_BONUS * 100}%
                  </p>
                </div>
                <button type="button" disabled={game.coins < decorNext.cost} onClick={() => update(buyDecor)}>
                  🍡 {fmt(decorNext.cost)}
                </button>
              </li>
            ) : (
              <li className="owned">
                <div>
                  <b>가게 꾸미기 완성!</b>
                  <p>이름난 떡집이 됐어요. 모든 판매 +{Math.round(DECOR_BONUS * 100 * DECORS.length)}%</p>
                </div>
              </li>
            )}
            {DECORS[game.decor + 1] && (
              <li className="locked">
                <div>
                  <b>??? 그다음 꾸미기</b>
                  <p>{DECORS[game.decor].name}을(를) 달면 열려요 · 🍡 {fmt(DECORS[game.decor + 1].cost)}</p>
                </div>
              </li>
            )}
            {game.decor > 0 && decorNext && (
              <li className="owned">
                <div>
                  <b>설치한 꾸미기</b> <span className="own">+{Math.round(DECOR_BONUS * 100 * game.decor)}%</span>
                  <p>{DECORS.slice(0, game.decor)
                    .map((d) => d.name)
                    .join(' · ')}</p>
                </div>
              </li>
            )}
            <li className="info">
              <div>
                <b>출석 도장</b> <span className="own">{game.streak}일 연속</span>
                <p>매일 들어오면 보상이 커져요. 내일 보상: 약 {fmt(checkInReward(game, Math.min(game.streak + 1, 7)))}개</p>
              </div>
            </li>
          </ul>
        )}

        {tab === 'book' && (
          <ul className="book">
            {CAKES.map((c, i) => (
              <li key={c.name} className={i < unlocked ? '' : 'dark'}>
                <Cake index={i} alt={i < unlocked ? c.name : '아직 모르는 떡'} />
                <b>{i < unlocked ? c.name : '???'}</b>
                <small>{i < unlocked ? c.line : `${fmt(c.unlockAt)}개 팔면 열려요`}</small>
              </li>
            ))}
            <li className="book-note">떡 하나를 열 때마다 모든 떡이 10% 더 팔려요.</li>
          </ul>
        )}

        <section className="share">
          {leaderboard.available() && (
            <button className="ghost" type="button" onClick={() => leaderboard.open()}>
              떡집 순위 보기
            </button>
          )}
          <button className="ghost" type="button" onClick={brag}>
            친구에게 내 떡집 자랑하기
          </button>
          <p className="note" role="status">
            {status}
          </p>
        </section>

        <footer className="foot">
          전체이용가(예정) · 확률형 아이템 없음 · 게임 속 떡은 실제 돈이 아니에요.
          {!inToss() && ' 지금은 토스 밖 미리보기 화면이에요.'}
        </footer>
      </div>

      {tutOn && !notice && (
        <Coach
          progress={tut}
          showNext={showNext}
          onNext={() => tutEvent({ type: 'next' })}
          onSkip={() => tutEvent({ type: 'skip' })}
        />
      )}

      {notice && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="notice-title" onClick={() => setNotice(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            {notice.kind === 'offline' && (
              <>
                <Cake index={current} happy className="sheet-cake" />
                <h2 id="notice-title">어서 와요, 사장님!</h2>
                <p>
                  {fmtDuration(notice.sec)} 동안 도우미들이 떡을 <b>{fmt(notice.amount * (notice.doubled ? 2 : 1))}개</b> 팔아 뒀어요.
                  {notice.sec >= 8 * 3600 - 1 && <small className="cap"> (최대 8시간까지만 모여요)</small>}
                </p>
                {!notice.doubled && rewardedAd.available() && (
                  <button className="ad-btn wide" type="button" onClick={() => doubleOffline(notice.amount)}>
                    광고 보고 2배 받기
                  </button>
                )}
              </>
            )}
            {notice.kind === 'checkin' && (
              <>
                <Cake index={current} happy className="sheet-cake" />
                <h2 id="notice-title">{notice.streak}일 연속 출석!</h2>
                <p>
                  출석 보상으로 떡 <b>{fmt(notice.reward)}개</b>를 받았어요. 내일도 오면 더 커져요.
                </p>
              </>
            )}
            {notice.kind === 'unlock' && (
              <>
                <div className="confetti" aria-hidden>
                  {Array.from({ length: 18 }, (_, k) => (
                    <i key={k} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 6) * 0.08}s`, background: ['#ff8fb4', '#ffd84d', '#7cc576', '#7cc6ff'][k % 4] }} />
                  ))}
                </div>
                <p className="kicker">새 떡 완성!</p>
                <Cake index={notice.index} happy className="sheet-cake pop" />
                <h2 id="notice-title">「{CAKES[notice.index].name}」</h2>
                <p>{CAKES[notice.index].line}. 이제 모든 떡이 10% 더 팔리고, 손님들이 이 떡도 찾아요.</p>
              </>
            )}
            {notice.kind === 'help' && (
              <>
                <h2 id="notice-title">떡집 운영 방법</h2>
                <ul className="help">
                  <li>
                    <span aria-hidden>👆</span>
                    <p>
                      <b>떡 누르기</b> 누를 때마다 떡이 팔려요. 쉬지 않고 연타하면 <b>피버</b>(3배)!
                    </p>
                  </li>
                  <li>
                    <span aria-hidden>🐰</span>
                    <p>
                      <b>손님 주문</b> 말풍선 속 개수만큼 시간 안에 빚어 주면 값과 팁을 받아요. 빠를수록 팁이 커요.
                    </p>
                  </li>
                  <li>
                    <span aria-hidden>🧑‍🍳</span>
                    <p>
                      <b>도우미</b> 고용하면 1초마다 알아서 팔아요. 앱을 닫아도 최대 8시간 일해요.
                    </p>
                  </li>
                  <li>
                    <span aria-hidden>🏮</span>
                    <p>
                      <b>가게 꾸미기·절구</b> 꾸밀수록 가게가 화려해지고 모든 판매가 늘어요.
                    </p>
                  </li>
                  <li>
                    <span aria-hidden>📜</span>
                    <p>
                      <b>미션</b> 아래 미션 3개를 끝내고 <b>받기</b>를 누르면 보너스!
                    </p>
                  </li>
                  <li>
                    <span aria-hidden>🍡</span>
                    <p>
                      <b>새 떡</b> 많이 팔수록 새 떡이 열리고 모든 떡이 10%씩 더 팔려요.
                    </p>
                  </li>
                </ul>
                <button className="ghost wide" type="button" onClick={replayTutorial}>
                  따라 하기 다시 보기
                </button>
              </>
            )}
            <button className="primary wide" type="button" onClick={() => setNotice(null)} autoFocus={notice.kind !== 'offline' || !rewardedAd.available()}>
              {notice.kind === 'help' ? '닫기' : '좋아요'}
            </button>
          </div>
        </div>
      )}

      {exitAsk && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="exit-title" onClick={() => setExitAsk(false)}>
          <div className="sheet exit-sheet" onClick={(e) => e.stopPropagation()}>
            <Cake index={current} className="sheet-cake small" />
            <h2 id="exit-title">게임을 종료할까요?</h2>
            <p>지금까지 번 떡은 저장돼요. 닫아 둔 동안에도 도우미가 최대 8시간 팔아 둬요.</p>
            <button className="primary wide" type="button" onClick={() => setExitAsk(false)} autoFocus>
              계속하기
            </button>
            <button className="ghost wide" type="button" onClick={exitGame}>
              종료하기
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
