// 장독대 도깨비불: 첫 화면 → 판(마당) → 힘 고르기 → 판 끝 결과. 도움말(?)·멈춤·소리·휴대폰 뒤로 가기.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Coach } from './Coach';
import { Field } from './Field';
import { FireflyIcon, JarIcon, PauseIcon, SkillIcon, SoundIcon } from './Icons';
import { TitleArt } from './TitleArt';
import { decideBack, listenBack, type BackController, type BackState } from './lib/backNav';
import { applyPick, createRun, releaseHold, spawnTutorialEnemies, type Run } from './lib/engine';
import { applySafeArea, closeApp, haptic, inToss, leaderboard, loadItem, saveItem, subscribeNativeBack } from './lib/platform';
import { SAVE_KEY, blessingFor, checkIn, parseSave, recordRun, seoulDay, type Save } from './lib/save';
import { MAX_LEVEL, SKILLS, isSkill, offerText, skillDef, type OfferId, type SkillId } from './lib/skills';
import { playEvent, setSoundEnabled, unlockAudio } from './lib/sound';
import { TUT_DONE, currentStep, startTutorial, tutorialActive, tutorialReduce, type TutEvent, type TutProgress } from './lib/tutorial';
import { BOSS_EVERY, isBossWave } from './lib/waves';

type Screen = 'title' | 'play';

interface Hud {
  wave: number;
  hp: number;
  maxHp: number;
  ff: number;
  need: number;
  offer: OfferId[] | null;
  over: boolean;
}

interface Result {
  wave: number;
  kills: number;
  seconds: number;
  newBest: boolean;
  newDaily: boolean;
  levels: Run['levels'];
}

const hudOf = (r: Run): Hud => ({ wave: r.wave, hp: Math.ceil(r.hp), maxHp: r.maxHp, ff: r.ff, need: r.need, offer: r.offer, over: r.phase === 'over' });
const sameHud = (a: Hud, b: Hud) => a.wave === b.wave && a.hp === b.hp && a.maxHp === b.maxHp && a.ff === b.ff && a.need === b.need && a.offer === b.offer && a.over === b.over;

/** 받침이 있으면 '을', 없으면 '를' */
function josa(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? '을' : '를';
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m > 0 ? `${m}분 ${s}초` : `${s}초`;
}

export default function App() {
  const [save, setSave] = useState<Save | null>(null);
  const saveRef = useRef<Save | null>(null);
  const [screen, setScreen] = useState<Screen>('title');
  const [run, setRun] = useState<Run | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [paused, setPaused] = useState(false);
  const [help, setHelp] = useState(false);
  const [exitAsk, setExitAsk] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [tut, setTut] = useState<TutProgress | null>(null);
  const [banner, setBanner] = useState<{ text: string; sub?: string; key: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // 화면에 쓰는 날짜 기준 시각(앱을 연 때). 기록 저장은 그때그때 Date.now()로 한다
  const [openedAt] = useState(() => Date.now());

  // ---------- 불러오기 ----------
  useEffect(() => applySafeArea(), []);
  useEffect(() => {
    let alive = true;
    loadItem(SAVE_KEY).then((raw) => {
      if (!alive) return;
      const s = checkIn(parseSave(raw), Date.now()).save;
      saveRef.current = s;
      setSave(s);
      setSoundEnabled(s.sound);
      saveItem(SAVE_KEY, JSON.stringify(s));
    });
    return () => {
      alive = false;
    };
  }, []);

  const commit = useCallback((next: Save) => {
    saveRef.current = next;
    setSave(next);
    saveItem(SAVE_KEY, JSON.stringify(next));
  }, []);

  const showToast = useCallback((t: string) => {
    setToast(t);
    window.setTimeout(() => setToast((cur) => (cur === t ? null : cur)), 2200);
  }, []);

  const showBanner = useCallback((text: string, sub?: string) => {
    const key = Date.now() + Math.random();
    setBanner({ text, sub, key });
    window.setTimeout(() => setBanner((b) => (b?.key === key ? null : b)), 1900);
  }, []);

  // ---------- 판 시작·끝 ----------
  const today = save ? seoulDay(openedAt) : '';
  const blessing: SkillId | null = save ? blessingFor(today) : null;

  const startRun = useCallback(
    (tutorial: boolean) => {
      unlockAudio();
      const r = createRun({ seed: Date.now() | 0, hold: tutorial, blessing: tutorial ? null : blessingFor(seoulDay(Date.now())) });
      setRun(r);
      setHud(hudOf(r));
      setResult(null);
      setPaused(false);
      setHelp(false);
      setTut(tutorial ? startTutorial() : null);
      setScreen('play');
      if (!tutorial) showBanner('웨이브 1', '검댕이가 몰려와요!');
    },
    [showBanner],
  );

  const finishRun = useCallback(
    (r: Run) => {
      const s = saveRef.current;
      if (!s) return;
      const rec = recordRun(s, r.wave, r.kills, Date.now());
      commit(rec.save);
      if (rec.newBest) leaderboard.submit(rec.save.bestWave);
      setResult({ wave: r.wave, kills: r.kills, seconds: r.t, newBest: rec.newBest, newDaily: rec.newDaily, levels: { ...r.levels } });
    },
    [commit],
  );

  // ---------- 따라 하기 ----------
  const tutRef = useRef(tut);
  useEffect(() => {
    tutRef.current = tut;
  });
  const tutEvent = useCallback(
    (e: TutEvent) => {
      const cur = tutRef.current;
      if (!cur || !tutorialActive(cur)) return;
      const next = tutorialReduce(cur, e);
      if (next === cur) return;
      tutRef.current = next;
      setTut(next);
      const r = runRef.current;
      const st = currentStep(next);
      if (st?.id === 'clean' && r) spawnTutorialEnemies(r, 3);
      if (!tutorialActive(next)) {
        // 끝(또는 건너뜀): 진짜 웨이브 시작, 다시 안 보이게 저장
        if (r?.hold) {
          releaseHold(r);
          showBanner('웨이브 1', '장독대를 지켜요!');
        }
        const s = saveRef.current;
        if (s && !s.tutorialDone) commit({ ...s, tutorialDone: true });
        setTut(null);
      }
    },
    [commit, showBanner],
  );

  // ---------- 매 프레임: 이벤트 → 소리·햅틱·배너, 위 막대 갱신 ----------
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  const hudRef = useRef(hud);
  const onFrame = useCallback(() => {
    const r = runRef.current;
    if (!r) return;
    if (r.events.length) {
      const evs = r.events.splice(0);
      for (const ev of evs) {
        playEvent(ev);
        if (ev === 'jarHit') haptic('tickWeak');
        else if (ev === 'offer') {
          haptic('tickMedium');
          tutEvent({ type: 'offer' });
        } else if (ev === 'clean') tutEvent({ type: 'clean' });
        else if (ev === 'waveClear') {
          haptic('tap');
          showBanner(`웨이브 ${r.wave} 넘김!`, '장독이 조금 나았어요');
        } else if (ev === 'waveStart' && r.wave > 1) {
          showBanner(`웨이브 ${r.wave}`, isBossWave(r.wave) ? '굴뚝 대장 검댕이가 와요!' : undefined);
        } else if (ev === 'boss') haptic('wiggle');
        else if (ev === 'over') {
          haptic('error');
          finishRun(r);
        }
      }
    }
    const h = hudOf(r);
    if (!hudRef.current || !sameHud(h, hudRef.current)) {
      hudRef.current = h;
      setHud(h);
    }
  }, [finishRun, showBanner, tutEvent]);

  const pick = (id: OfferId) => {
    const r = runRef.current;
    if (!r?.offer) return;
    applyPick(r, id);
    if (r.lastEvolved) {
      playEvent('evolve');
      haptic('success');
      showBanner('진화!', skillDef(r.lastEvolved).evolved);
    } else playEvent('tap');
    tutEvent({ type: 'picked' });
    onFrame();
  };

  // ---------- 소리 ----------
  const soundOn = save?.sound !== false;
  const toggleSound = () => {
    const s = saveRef.current;
    if (!s) return;
    const on = !s.sound;
    commit({ ...s, sound: on });
    setSoundEnabled(on);
    if (on) {
      unlockAudio();
      playEvent('tap');
    }
    showToast(on ? '소리를 켰어요' : '소리를 껐어요');
  };

  // ---------- QA·스크린샷용(토스 밖 미리보기에서만): 지금 판을 읽고 바꿀 수 있게 ----------
  useEffect(() => {
    if (inToss()) return;
    (window as unknown as { __jangdok?: unknown }).__jangdok = { run: () => runRef.current, start: startRun };
  }, [startRun]);

  // ---------- 화면 가려지면 멈춤 ----------
  useEffect(() => {
    const on = () => {
      if (document.hidden && runRef.current && runRef.current.phase !== 'over') setPaused(true);
    };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  // ---------- 휴대폰 뒤로 가기 ----------
  const tutOn = !!tut && tutorialActive(tut);
  const playing = screen === 'play' && !!run && !result;
  const backState = useRef<BackState>({ exitAsk: false, notice: false, tutorial: false, playing: false });
  useEffect(() => {
    backState.current = { exitAsk, notice: help || paused || !!result, tutorial: tutOn, playing };
  });
  const backCtl = useRef<BackController | null>(null);
  const goTitle = useCallback(() => {
    setScreen('title');
    setRun(null);
    setResult(null);
    setPaused(false);
    setTut(null);
    hudRef.current = null;
  }, []);
  useEffect(() => {
    const ctl = listenBack(
      () => {
        const a = decideBack(backState.current);
        if (a === 'closeExitAsk') setExitAsk(false);
        else if (a === 'closeNotice') {
          if (help) setHelp(false);
          else if (result) goTitle();
          else setPaused(false);
        } else if (a === 'skipTutorial') tutEvent({ type: 'skip' });
        else if (a === 'pause') setPaused(true);
        else setExitAsk(true);
      },
      window,
      subscribeNativeBack,
    );
    backCtl.current = ctl;
    return () => {
      ctl.stop();
      if (backCtl.current === ctl) backCtl.current = null;
    };
  }, [help, result, goTitle, tutEvent]);

  const exitGame = async () => {
    if (await closeApp()) return;
    setExitAsk(false);
    backCtl.current?.leave();
    if (!inToss()) showToast('미리보기 화면이라 여기서는 닫히지 않아요');
  };

  const quitRun = () => {
    const r = runRef.current;
    setPaused(false);
    if (!r) return goTitle();
    if (r.hold || tutOn) {
      goTitle();
      return;
    }
    r.phase = 'over';
    r.offer = null;
    playEvent('over');
    finishRun(r);
  };

  const replayTutorial = () => {
    setHelp(false);
    startRun(true);
  };

  // ---------- 화면 ----------
  if (!save) {
    return (
      <main className="app loading" aria-busy>
        <TitleArt size={140} />
      </main>
    );
  }

  const step = tut ? currentStep(tut) : null;
  const sim = playing && !paused && !help && !exitAsk && !hud?.offer && step?.id !== 'jar';
  const firstRun = !save.tutorialDone;

  return (
    <main className="app" onPointerDown={() => unlockAudio()}>
      {screen === 'title' && (
        <section className="title">
          <div className="title-top">
            <button className="icon-btn" type="button" onClick={toggleSound} aria-label={soundOn ? '소리 끄기' : '소리 켜기'} aria-pressed={soundOn}>
              <SoundIcon on={soundOn} />
            </button>
            <button className="icon-btn" type="button" onClick={() => setHelp(true)} aria-label="게임 방법 보기">
              ?
            </button>
          </div>
          <TitleArt size={Math.min(240, Math.round(window.innerHeight * 0.3))} />
          <h1>장독대 도깨비불</h1>
          <p className="tagline">밤마다 지붕에서 내려오는 검댕이를 털어 내고, 우리 집 장독대를 지켜요.</p>
          <div className="records">
            <div>
              <small>최고 기록</small>
              <b>{save.bestWave > 0 ? `웨이브 ${save.bestWave}` : '아직 없어요'}</b>
            </div>
            <div>
              <small>오늘 최고</small>
              <b>{save.daily.day === today && save.daily.best > 0 ? `웨이브 ${save.daily.best}` : '도전 전'}</b>
            </div>
            <div>
              <small>연속 방문</small>
              <b>{save.streak}일째</b>
            </div>
          </div>
          {blessing && (
            <div className="tonight">
              <SkillIcon id={blessing} size={42} />
              <p>
                <small>오늘 밤의 축복</small>
                <b>{skillDef(blessing).name}</b>{josa(skillDef(blessing).name)} 들고 시작해요. 내일은 다른 힘이 와요.
              </p>
            </div>
          )}
          <button className="primary big" type="button" onClick={() => startRun(firstRun)}>
            {firstRun ? '따라 하며 시작하기' : '장독대 지키러 가기'}
          </button>
          {!firstRun && (
            <button className="ghost" type="button" onClick={() => setHelp(true)}>
              게임 방법
            </button>
          )}
          <footer className="foot">
            전체이용가(예정) · 결제·광고·뽑기 없음 · 기록은 이 기기에만 저장돼요.
            {!inToss() && ' 지금은 토스 밖 미리보기 화면이에요.'}
          </footer>
        </section>
      )}

      {screen === 'play' && run && hud && (
        <section className="play">
          <header className="hud">
            <div className="hud-row">
              <button className="icon-btn" type="button" onClick={() => setPaused(true)} aria-label="멈춤">
                <PauseIcon />
              </button>
              <div className="wave-pill" aria-live="polite">
                <b>웨이브 {hud.wave}</b>
                <small>{isBossWave(hud.wave) ? '대장 웨이브!' : `대장은 웨이브 ${Math.ceil(hud.wave / BOSS_EVERY) * BOSS_EVERY}`}{save.bestWave > 0 ? ` · 최고 ${save.bestWave}` : ''}</small>
              </div>
              <button className="icon-btn" type="button" onClick={toggleSound} aria-label={soundOn ? '소리 끄기' : '소리 켜기'} aria-pressed={soundOn}>
                <SoundIcon on={soundOn} />
              </button>
              <button
                className="icon-btn"
                type="button"
                onClick={() => {
                  setHelp(true);
                }}
                aria-label="게임 방법 보기"
              >
                ?
              </button>
            </div>
            <div className="bars">
              <div className="bar hp" data-tut="hp" role="meter" aria-label="장독대 체력" aria-valuemin={0} aria-valuemax={hud.maxHp} aria-valuenow={hud.hp}>
                <JarIcon />
                <div className="track">
                  <i style={{ width: `${(100 * hud.hp) / hud.maxHp}%` }} className={hud.hp / hud.maxHp < 0.3 ? 'low' : ''} />
                </div>
                <span>
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="bar ff" data-tut="meter" role="meter" aria-label="반딧불 단지" aria-valuemin={0} aria-valuemax={hud.need} aria-valuenow={hud.ff}>
                <FireflyIcon />
                <div className="track">
                  <i style={{ width: `${(100 * hud.ff) / hud.need}%` }} />
                </div>
                <span>
                  {hud.ff}/{hud.need}
                </span>
              </div>
            </div>
          </header>
          <Field run={run} running={sim} onFrame={onFrame} onDrag={(d) => tutEvent({ type: 'drag', dist: d })} onTouch={unlockAudio} />
          <div className="owned" aria-label="가진 힘">
            {SKILLS.filter((s) => run.levels[s.id] > 0).map((s) => {
              const lv = run.levels[s.id];
              const evo = lv >= MAX_LEVEL;
              return (
                <span key={s.id} className={`chip${evo ? ' evo' : ''}`} role="img" aria-label={evo ? `${s.evolved}(진화)` : `${s.name} ${lv}단계`}>
                  <SkillIcon id={s.id} size={28} />
                  <span className="mini-pips" aria-hidden>
                    {Array.from({ length: MAX_LEVEL }, (_, i) => (
                      <i key={i} className={i < lv ? 'on' : ''} />
                    ))}
                  </span>
                </span>
              );
            })}
          </div>
          {banner && (
            <div className="banner" key={banner.key} role="status">
              <b>{banner.text}</b>
              {banner.sub && <small>{banner.sub}</small>}
            </div>
          )}
        </section>
      )}

      {/* 힘 고르기 */}
      {screen === 'play' && run && hud?.offer && !result && (
        <div className="modal pick-modal" role="dialog" aria-modal="true" aria-labelledby="pick-title">
          <div className="sheet pick-sheet">
            <p className="kicker">반딧불 단지가 가득 찼어요</p>
            <h2 id="pick-title">힘을 하나 골라요</h2>
            <div className="cards" data-tut="pick-cards">
              {hud.offer.map((id) => {
                const t = offerText(run.levels, id);
                const lv = isSkill(id) ? run.levels[id] : 0;
                return (
                  <button key={id} type="button" className={`card${t.evolve ? ' evolve' : ''}`} onClick={() => pick(id)}>
                    <SkillIcon id={id} size={48} />
                    <span className="card-text">
                      <b>
                        {t.name}
                        {t.evolve && <em className="tag evo">진화!</em>}
                        {isSkill(id) && !t.evolve && <em className="tag">{lv === 0 ? '새 힘' : `${t.nextLevel}단계`}</em>}
                      </b>
                      <small>{t.line}</small>
                      {isSkill(id) && (
                        <span className="pips" aria-label={`${t.nextLevel}/${MAX_LEVEL}단계`}>
                          {Array.from({ length: MAX_LEVEL }, (_, i) => (
                            <i key={i} className={i < lv ? 'on' : i < t.nextLevel ? 'next' : ''} />
                          ))}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="hint">같은 힘을 세 번 고르면 진화해요.</p>
          </div>
        </div>
      )}

      {/* 멈춤 */}
      {paused && !result && !help && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="pause-title" onClick={() => setPaused(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2 id="pause-title">잠깐 쉬어요</h2>
            <p>
              지금 웨이브 {hud?.wave ?? 1} · 장독 체력 {hud?.hp ?? 0}/{hud?.maxHp ?? 0}
            </p>
            <button className="primary wide" type="button" onClick={() => setPaused(false)} autoFocus>
              계속하기
            </button>
            <button className="ghost wide" type="button" onClick={toggleSound}>
              {soundOn ? '소리 끄기' : '소리 켜기'}
            </button>
            <button className="ghost wide" type="button" onClick={() => setHelp(true)}>
              게임 방법
            </button>
            <button className="ghost wide danger" type="button" onClick={quitRun}>
              이번 판 그만하기
            </button>
          </div>
        </div>
      )}

      {/* 결과 */}
      {result && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div className="sheet result">
            <p className="kicker">새벽닭이 울기 전에…</p>
            <h2 id="result-title">장독대가 검댕투성이가 됐어요</h2>
            <p className="big-wave">
              웨이브 <b>{result.wave}</b>
            </p>
            <div className="badges">
              {result.newBest && <span className="badge gold">새 최고 기록!</span>}
              {!result.newBest && result.newDaily && <span className="badge">오늘 최고!</span>}
              {!result.newBest && <span className="badge dim-badge">최고 웨이브 {save.bestWave}</span>}
            </div>
            <ul className="stats">
              <li>
                털어 낸 검댕이 <b>{result.kills}마리</b>
              </li>
              <li>
                버틴 시간 <b>{fmtTime(result.seconds)}</b>
              </li>
            </ul>
            <div className="owned big">
              {SKILLS.filter((s) => result.levels[s.id] > 0).map((s) => (
                <span key={s.id} className={result.levels[s.id] >= MAX_LEVEL ? 'evo' : ''}>
                  <SkillIcon id={s.id} size={30} />
                  <i>{result.levels[s.id] >= MAX_LEVEL ? s.evolved : `${s.name} ${result.levels[s.id]}`}</i>
                </span>
              ))}
            </div>
            <p className="tomorrow">
              내일 밤의 축복: <b>{skillDef(blessingFor(seoulDay(openedAt + 86400000))).name}</b>
            </p>
            <button className="primary wide" type="button" onClick={() => startRun(false)} autoFocus>
              다시 지키기
            </button>
            <button className="ghost wide" type="button" onClick={goTitle}>
              처음 화면
            </button>
          </div>
        </div>
      )}

      {/* 도움말 */}
      {help && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={() => setHelp(false)}>
          <div className="sheet help-sheet" onClick={(e) => e.stopPropagation()}>
            <h2 id="help-title">게임 방법</h2>
            <ol className="help">
              <li>
                <b>끌어서 옮기기</b> 마당을 손가락으로 끌면 도깨비불이 따라와요. 가까운 검댕이에게 <b>저절로</b> 불구슬을 쏴요.
              </li>
              <li>
                <b>장독대 지키기</b> 검댕이가 장독에 붙으면 체력이 줄어요. 0이 되면 판이 끝나요.
              </li>
              <li>
                <b>반딧불 → 힘 고르기</b> 털어 낸 검댕이가 반딧불을 남겨요. 단지가 가득 차면 힘 3개 중 1개를 골라요(고르는 동안은 멈춰요).
              </li>
              <li>
                <b>같은 힘 3번 = 진화</b> 같은 힘을 또 고르면 세지고, 세 번째엔 새 이름으로 진화해요.
              </li>
              <li>
                <b>웨이브</b> 한 웨이브를 다 털면 장독이 조금 나아요. {BOSS_EVERY}웨이브마다 굴뚝 대장 검댕이가 와요.
              </li>
              <li>
                <b>오늘 밤의 축복</b> 날마다 다른 힘 하나를 들고 시작해요. 몇 번째 웨이브까지 버텼는지가 기록이에요.
              </li>
            </ol>
            <div className="evo-list" aria-label="진화 목록">
              {SKILLS.map((s) => (
                <span key={s.id}>
                  <SkillIcon id={s.id} size={24} />
                  {s.name} → <b>{s.evolved}</b>
                </span>
              ))}
            </div>
            <button className="ghost wide" type="button" onClick={replayTutorial}>
              따라 하기 다시 해 보기(새 판)
            </button>
            <button className="primary wide" type="button" onClick={() => setHelp(false)} autoFocus>
              닫기
            </button>
          </div>
        </div>
      )}

      {/* 종료 확인 */}
      {exitAsk && (
        <div className="modal" role="dialog" aria-modal="true" aria-labelledby="exit-title" onClick={() => setExitAsk(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2 id="exit-title">게임을 종료할까요?</h2>
            <p>최고 기록은 이 기기에 저장돼 있어요.</p>
            <button className="primary wide" type="button" onClick={() => setExitAsk(false)} autoFocus>
              계속하기
            </button>
            <button className="ghost wide" type="button" onClick={exitGame}>
              종료하기
            </button>
          </div>
        </div>
      )}

      {tutOn && tut && !help && !paused && !result && (tut.step < TUT_DONE) && (
        <Coach progress={tut} onNext={() => tutEvent({ type: 'next' })} onSkip={() => tutEvent({ type: 'skip' })} />
      )}

      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}
