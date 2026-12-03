import { useCallback, useEffect, useRef, useState } from 'react';
import { SafeAreaInsets } from '@apps-in-toss/web-framework';
import { Battle, type Float } from './Battle';
import { Grid } from './Grid';
import { AttendSheet, CodexSheet, PrestigeSheet, QuestSheet, Sheet, UpgradeSheet } from './Sheets';
import { CandyIcon, DustIcon, Icon, UnitSprite } from './Sprites';
import { useBackNav } from './lib/backNav';
import { prestigeGain, type UpgradeId } from './lib/balance';
import { attend, canAttend, claimBonus, claimQuest, dayKey, ensureQuestDay, questBadge } from './lib/daily';
import { fmt, fmtDuration } from './lib/format';
import {
  applyDrop,
  applyMergeAll,
  buyUpgrade,
  canMergeAny,
  challengeBoss,
  currentSummonCost,
  firstEmpty,
  nextSummonTier,
  offlineReward,
  prestige,
  settleOffline,
  step,
  summon,
  summonsToLucky,
  touch,
  type GameState,
  type OfflineReward,
} from './lib/game';
import { haptic, inToss, leaderboardAvailable, loadItem, openLeaderboard, rewardedAdAvailable, saveItem, showRewardedAd, submitBestStage } from './lib/platform';
import { SAVE_KEY, parseSave, serialize } from './lib/save';
import { BATTLE_AUTO_MS, idleHintPair, startTut, tutNext, tutProgress, type Tut } from './lib/tutorial';
import { unitInfo } from './lib/units';
import { Tutorial } from './Tutorial';

type SheetKind = 'upgrade' | 'quest' | 'attend' | 'prestige' | 'codex';
const SHEET_TITLE: Record<SheetKind, string> = {
  upgrade: '강화',
  quest: '오늘의 임무',
  attend: '출석 도장',
  prestige: '귀환',
  codex: '요정 도감',
};

const TICK_MS = 100;
const SAVE_EVERY_MS = 3000;

function useReducedMotion(): boolean {
  const [r, setR] = useState(() => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!m) return;
    const on = () => setR(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return r;
}

export default function App() {
  const [s, setS] = useState<GameState | null>(null);
  const game = useRef<GameState | null>(null);
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [paused, setPaused] = useState(false);
  const [offline, setOffline] = useState<(OfflineReward & { doubled: boolean; busy: boolean }) | null>(null);
  const [confirmPrestige, setConfirmPrestige] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [floats, setFloats] = useState<Float[]>([]);
  const [pops, setPops] = useState<Record<number, number>>({});
  const [newCell, setNewCell] = useState<number | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [tut, setTut] = useState<Tut | null>(null);
  const [lastInput, setLastInput] = useState(() => Date.now());
  const reducedMotion = useReducedMotion();
  const floatSeq = useRef(0);
  const lastSave = useRef(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const commit = useCallback((next: GameState) => {
    game.current = next;
    setS(next);
    // 첫 안내: 해야 할 일(부르기 2번·합치기)을 하면 다음 차례로
    setTut((t) => (t ? tutProgress(t, next) : t));
  }, []);

  const save = useCallback(() => {
    if (!game.current) return;
    lastSave.current = Date.now();
    void saveItem(SAVE_KEY, serialize(game.current));
  }, []);

  const say = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  }, []);

  const showBanner = useCallback((msg: string) => {
    setBanner(msg);
    clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 1600);
  }, []);

  const buzz = useCallback((type: Parameters<typeof haptic>[0]) => {
    if (game.current?.settings.haptic) haptic(type);
  }, []);

  /** 돌아왔을 때 자리 비움 보상(기본 1배는 바로 넣고, 광고로 1배 더) */
  const settleAway = useCallback(
    (cur: GameState, t: number): GameState => {
      const r = offlineReward(cur, t);
      if (r.coins > 0) {
        setOffline({ ...r, doubled: false, busy: false });
        return settleOffline(cur, t, 1).state;
      }
      return touch(cur, t);
    },
    [],
  );

  // 불러오기
  useEffect(() => {
    let alive = true;
    void (async () => {
      const raw = await loadItem(SAVE_KEY);
      if (!alive) return;
      const t = Date.now();
      let st = parseSave(raw, t, dayKey(t)).state;
      st = ensureQuestDay(st, t);
      st = settleAway(st, t);
      commit(st);
      save();
      if (!st.introSeen) setTut(startTut(st));
    })();
    return () => {
      alive = false;
    };
  }, [commit, save, settleAway]);

  // 토스 안: 안전 영역(노치·홈 막대) 값을 CSS 변수로
  useEffect(() => {
    if (!inToss()) return;
    const apply = (i: { top: number; bottom: number }) => {
      document.documentElement.style.setProperty('--toss-top', `${i.top}px`);
      document.documentElement.style.setProperty('--toss-bottom', `${i.bottom}px`);
    };
    try {
      apply(SafeAreaInsets.get());
      return SafeAreaInsets.subscribe({ onEvent: apply });
    } catch {
      return undefined;
    }
  }, []);

  const loaded = s !== null;
  const running = loaded && !paused && !confirmPrestige;
  const runningRef = useRef(running);
  useEffect(() => {
    runningRef.current = running;
  });

  // 자동 전투
  useEffect(() => {
    if (!loaded) return;
    let last = performance.now();
    const id = setInterval(() => {
      const tp = performance.now();
      const dt = Math.min(1, (tp - last) / 1000);
      last = tp;
      const cur = game.current;
      if (!cur || document.hidden || !runningRef.current) return;
      const t = Date.now();
      const r = step(ensureQuestDay(cur, t), dt);
      commit(touch(r.state, t));
      const ev = r.ev;
      if (ev.kills > 0) {
        const id2 = ++floatSeq.current;
        setFloats((f) => [...f.slice(-3), { id: id2, text: fmt(ev.coins) }]);
        setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id2)), 900);
      }
      if (ev.bossStart) showBanner('큰 먹구름이 나타났어요! 30초 안에 걷어 내요');
      if (ev.bossWin) {
        showBanner('큰 먹구름을 걷었어요!');
        buzz('success');
      }
      if (ev.bossFail) {
        showBanner('아쉬워요! 세진 뒤에 다시 도전해요');
        buzz('wiggle');
      }
      if (t - lastSave.current > SAVE_EVERY_MS) save();
    }, TICK_MS);
    return () => clearInterval(id);
  }, [loaded, commit, save, showBanner, buzz]);

  const finishTut = useCallback(() => {
    setTut(null);
    const cur = game.current;
    if (cur && !cur.introSeen) {
      commit({ ...cur, introSeen: true });
      save();
    }
  }, [commit, save]);
  const tutRef = useRef(tut);
  useEffect(() => {
    tutRef.current = tut;
  });
  const nextTut = useCallback(() => {
    const t = tutRef.current;
    if (!t || !game.current) return;
    const n = tutNext(t, game.current);
    tutRef.current = n;
    if (n === null) finishTut();
    else setTut(n);
  }, [finishTut]);

  // 전투 보기 차례는 잠시 뒤 저절로 넘어간다
  const tutStep = tut?.step;
  useEffect(() => {
    if (tutStep !== 'battle') return;
    const id = setTimeout(nextTut, BATTLE_AUTO_MS);
    return () => clearTimeout(id);
  }, [tutStep, nextTut]);

  // 마지막으로 화면을 만진 시각(가만히 있으면 합칠 짝 알림)
  useEffect(() => {
    const on = () => setLastInput(Date.now());
    window.addEventListener('pointerdown', on, true);
    return () => window.removeEventListener('pointerdown', on, true);
  }, []);

  // 시계(임무 남은 시간·출석) — 화면 표시용
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // 화면을 떠나면 멈추고 저장, 돌아오면 자리 비움 보상
  useEffect(() => {
    const onVis = () => {
      const cur = game.current;
      if (!cur) return;
      const t = Date.now();
      if (document.hidden) {
        commit(touch(cur, t));
        save();
      } else {
        commit(settleAway(ensureQuestDay(cur, t), t));
        save();
      }
    };
    const onHide = () => save();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
    };
  }, [commit, save, settleAway]);

  // 최고 스테이지 → 토스 리더보드
  const best = s?.bestStage ?? 0;
  useEffect(() => {
    if (best > 1) void submitBestStage(best);
  }, [best]);

  // 휴대폰 뒤로: 창 닫기 → (첫 화면에서) 잠깐 멈춤 → 한 번 더 누르면 나가기
  useBackNav(loaded && !paused, () => {
    if (tut) {
      finishTut();
      return true;
    }
    if (offline) {
      setOffline(null);
      return true;
    }
    if (confirmPrestige) {
      setConfirmPrestige(false);
      return true;
    }
    if (sheet) {
      setSheet(null);
      return true;
    }
    setPaused(true);
    save();
    return false;
  });

  if (!s) return <div className="app loading" aria-busy="true" />;

  // ───────── 행동 ─────────
  const doSummon = () => {
    const cur = game.current!;
    const r = summon(cur);
    if (!r.ok) {
      say(r.reason === 'full' ? '칸이 꽉 찼어요. 같은 요정끼리 합쳐 보세요' : '별사탕이 모자라요');
      buzz('error');
      return;
    }
    commit(r.state);
    setNewCell(r.cell);
    setTimeout(() => setNewCell(null), 400);
    buzz('tickWeak');
    if (r.tier > cur.maxTier) say(`새 요정을 만났어요! ${unitInfo(r.tier).name}`);
  };
  const doDrop = (from: number, to: number) => {
    const cur = game.current!;
    const r = applyDrop(cur, from, to);
    if (r.kind === 'none') return;
    commit(r.state);
    if (r.kind === 'merge') {
      setPops((p) => ({ ...p, [to]: (p[to] ?? 0) + 1 }));
      buzz('tickMedium');
      const t = r.state.grid[to];
      if (t > cur.maxTier) say(`새 요정을 만났어요! ${unitInfo(t).name}`);
    } else buzz('tickWeak');
  };
  const doMergeAll = () => {
    const cur = game.current!;
    const r = applyMergeAll(cur);
    if (r.merges === 0) {
      say('합칠 수 있는 짝이 없어요');
      return;
    }
    commit(r.state);
    setPops((p) => {
      const n = { ...p };
      for (const c of r.cells) n[c] = (n[c] ?? 0) + 1;
      return n;
    });
    buzz('tickMedium');
    if (r.state.maxTier > cur.maxTier) say(`새 요정을 만났어요! ${unitInfo(r.state.maxTier).name}`);
  };
  const doBuy = (id: UpgradeId) => {
    const n = buyUpgrade(game.current!, id);
    if (!n) {
      say('별사탕이 모자라요');
      return;
    }
    commit(n);
    buzz('tickWeak');
  };
  const doAttend = () => {
    const r = attend(game.current!, Date.now());
    if (!r) return;
    commit(r.state);
    save();
    buzz('success');
    say(`${r.day}일째 출석! 별사탕 ${fmt(r.reward.coins)}${r.reward.dust ? ` · 별가루 ${r.reward.dust}` : ''}`);
  };
  const doClaim = (i: number) => {
    const r = claimQuest(game.current!, i);
    if (!r) return;
    commit(r.state);
    save();
    buzz('success');
    say(`별사탕 ${fmt(r.coins)} 받았어요`);
  };
  const doBonus = () => {
    const n = claimBonus(game.current!);
    if (!n) return;
    commit(n);
    save();
    buzz('success');
    say('별가루 1개 받았어요');
  };
  const doPrestige = () => {
    const before = game.current!;
    const n = prestige(before);
    if (!n) return;
    commit(n);
    save();
    setConfirmPrestige(false);
    setSheet(null);
    buzz('confetti');
    say(`귀환 완료! 별가루 ${n.dust - before.dust}개를 받았어요`);
  };
  const doAdDouble = async () => {
    if (!offline || offline.busy || offline.doubled) return;
    setOffline({ ...offline, busy: true });
    const r = await showRewardedAd();
    if (r === 'rewarded') {
      const cur = game.current!;
      commit({ ...cur, coins: cur.coins + offline.coins });
      save();
      setOffline({ ...offline, doubled: true, busy: false });
      buzz('success');
    } else {
      setOffline({ ...offline, busy: false });
      if (r === 'unavailable') say('지금은 광고를 볼 수 없어요');
    }
  };
  const resume = () => {
    const cur = game.current;
    if (cur) commit(touch(cur, Date.now()));
    setPaused(false);
  };
  const openTut = () => {
    const cur = game.current;
    if (cur) commit(touch(cur, Date.now()));
    setPaused(false);
    setSheet(null);
    setTut(startTut(game.current!));
  };

  const cost = currentSummonCost(s);
  const full = firstEmpty(s.grid) < 0;
  const canSum = !full && s.coins >= cost;
  const nextTier = nextSummonTier(s);
  const lucky = summonsToLucky(s);
  const attendDot = canAttend(s, now);
  const questDot = questBadge(s);
  const prestigeDot = prestigeGain(s.runBest) > 0;
  const adOk = rewardedAdAvailable();
  const hintPair = idleHintPair(s, now - lastInput, !!tut || !!sheet || paused || !!offline || confirmPrestige);

  return (
    <div className={`app${tut ? ' tutoring' : ''}`}>
      <header className="hud">
        <div className="money" aria-label={`별사탕 ${fmt(s.coins)}개`} data-testid="coins">
          <CandyIcon size={20} />
          <b>{fmt(s.coins)}</b>
        </div>
        <div className="money dust" aria-label={`별가루 ${s.dust}개`}>
          <DustIcon size={18} />
          <b>{s.dust}</b>
        </div>
        <div className="hud-right">
          {leaderboardAvailable() && (
            <button type="button" className="icon-btn" aria-label="순위 보기" onClick={() => void openLeaderboard()}>
              <Icon name="trophy" />
            </button>
          )}
          <button type="button" className="icon-btn" aria-label="게임 방법" onClick={openTut}>
            <Icon name="help" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="멈춤 메뉴"
            onClick={() => {
              setPaused(true);
              save();
            }}
          >
            <Icon name="pause" />
          </button>
        </div>
      </header>

      <Battle s={s} running={running} floats={floats} killKey={s.totals.kills} reducedMotion={reducedMotion} onChallenge={() => commit(challengeBoss(game.current!))} />
      {banner && (
        <div className="banner" role="status">
          {banner}
        </div>
      )}

      <main className="board">
        <Grid grid={s.grid} pops={pops} newCell={newCell} hint={hintPair} onDrop={doDrop} />
        <div className="actions">
          <button type="button" className={`merge-all${canMergeAny(s.grid) ? '' : ' off'}`} onClick={doMergeAll}>
            <Icon name="merge" size={20} />
            모두 합치기
          </button>
          <button type="button" className={`summon${canSum ? '' : ' off'}`} data-testid="summon" onClick={doSummon}>
            <span className="summon-top">
              <UnitSprite tier={nextTier} size={26} />
              {full ? '칸이 꽉 찼어요' : `${nextTier}단계 요정 부르기`}
            </span>
            <span className="summon-sub">
              <CandyIcon size={14} />
              {fmt(cost)} · {lucky === 1 ? '이번엔 행운 소환!' : `행운까지 ${lucky}번`}
            </span>
          </button>
        </div>
      </main>

      <nav className="tabs" aria-label="메뉴">
        {(
          [
            ['upgrade', '강화', 'up', false],
            ['quest', '임무', 'quest', questDot],
            ['attend', '출석', 'calendar', attendDot],
            ['prestige', '귀환', 'home', prestigeDot],
            ['codex', '도감', 'book', false],
          ] as const
        ).map(([k, label, icon, dot]) => (
          <button key={k} type="button" className="tab" data-tab={k} onClick={() => setSheet(k)}>
            <Icon name={icon} />
            <span>{label}</span>
            {dot && <i className="dot" aria-label="받을 것 있음" />}
          </button>
        ))}
      </nav>

      {sheet && (
        <Sheet title={SHEET_TITLE[sheet]} onClose={() => setSheet(null)}>
          {sheet === 'upgrade' && <UpgradeSheet s={s} onBuy={doBuy} />}
          {sheet === 'quest' && <QuestSheet s={s} now={now} onClaim={doClaim} onBonus={doBonus} />}
          {sheet === 'attend' && <AttendSheet s={s} now={now} onAttend={doAttend} />}
          {sheet === 'prestige' && <PrestigeSheet s={s} onPrestige={() => setConfirmPrestige(true)} />}
          {sheet === 'codex' && <CodexSheet s={s} />}
        </Sheet>
      )}

      {confirmPrestige && (
        <div className="dim center">
          <div className="modal" role="alertdialog" aria-modal="true" aria-label="귀환 확인">
            <h2>정말 귀환할까요?</h2>
            <p>
              스테이지 1부터 다시 시작하고, 별가루 <b>{prestigeGain(s.runBest)}개</b>를 받아요. 요정과 강화는 처음으로 돌아가요.
            </p>
            <div className="modal-btns">
              <button type="button" className="ghost-btn" onClick={() => setConfirmPrestige(false)}>
                더 해 볼래요
              </button>
              <button type="button" className="primary" onClick={doPrestige}>
                귀환하기
              </button>
            </div>
          </div>
        </div>
      )}

      {offline && (
        <div className="dim center">
          <div className="modal" role="dialog" aria-modal="true" aria-label="자리 비움 보상">
            <div className="modal-art">
              <UnitSprite tier={Math.max(1, ...s.grid)} size={72} />
            </div>
            <h2>다녀오셨어요?</h2>
            <p>
              {fmtDuration(offline.seconds)} 동안 원정대가 별사탕을 모았어요{offline.capped ? ' (최대 8시간)' : ''}.
            </p>
            <p className="big-reward" data-testid="offline-coins">
              <CandyIcon size={24} />
              {fmt(offline.doubled ? offline.coins * 2 : offline.coins)}
              {offline.doubled && <span className="x2">2배!</span>}
            </p>
            <div className="modal-btns col">
              {adOk && !offline.doubled && (
                <button type="button" className="primary" disabled={offline.busy} onClick={() => void doAdDouble()}>
                  {offline.busy ? '광고 불러오는 중…' : '광고 보고 2배 받기'}
                </button>
              )}
              <button type="button" className={adOk && !offline.doubled ? 'ghost-btn' : 'primary'} disabled={offline.busy} onClick={() => setOffline(null)}>
                {offline.doubled ? '좋아요' : '받기'}
              </button>
            </div>
          </div>
        </div>
      )}

      {paused && (
        <div className="dim center pause">
          <div className="modal" role="dialog" aria-modal="true" aria-label="잠깐 멈춤">
            <h2>잠깐 쉬는 중</h2>
            <dl className="stats">
              <div>
                <dt>최고 스테이지</dt>
                <dd>{s.bestStage}</dd>
              </div>
              <div>
                <dt>귀환</dt>
                <dd>{s.prestiges}번</dd>
              </div>
              <div>
                <dt>걷어 낸 먹구름</dt>
                <dd>{fmt(s.totals.kills)}개</dd>
              </div>
            </dl>
            <label className="toggle">
              <input type="checkbox" checked={s.settings.haptic} onChange={(e) => commit({ ...game.current!, settings: { ...game.current!.settings, haptic: e.target.checked } })} />
              진동
            </label>
            <p className="hint">한 번 더 뒤로 가면 게임에서 나가요. 나가 있는 동안에도 원정대가 별사탕을 모아요(최대 8시간).</p>
            <p className="hint rating">전체이용가(예정) · 확률형 아이템 없음 · 유료 결제 없음</p>
            <button type="button" className="primary" onClick={resume}>
              계속하기
            </button>
            <button type="button" className="ghost-btn" onClick={openTut}>
              게임 방법 다시 보기
            </button>
          </div>
        </div>
      )}

      {tut && <Tutorial tut={tut} s={s} onNext={nextTut} onSkip={finishTut} />}

      {toast && (
        <div className={`toast${tut ? ' top' : ''}`} role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
