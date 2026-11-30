import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Badge, Button, ColorSchemeArea, ListRow, Paragraph, Switch, useAppearance } from '@toss/tds-mobile';
import { MOVES, PARTS, moveById, partById, type Move, type PartId } from './lib/moves';
import {
  MAX_CUSTOM_MOVES, MAX_CUSTOM_ROUTINES, NOTICE, ROUTINES, addMove, fmtDur, moveItem, recommend, removeAt, routineById, routineParts, routineSec, type Routine,
} from './lib/routines';
import { currentId, nextId, pause, progress, resume, skip, start, tick, type PlayerState } from './lib/player';
import {
  BADGES, addSession, dayOf, deleteCustom, doneDays, earnedBadges, emptyData, minutesOf, prettyDay, restore, saveCustom, streak, weekStamps, type Data,
} from './lib/store';
import { poseSvg } from './lib/art';
import { appLink, canSpeak, haptic, inToss, keepAwake, loadItem, saveItem, shareCard, speak, stopSpeak } from './lib/toss';
import { drawWeekCard } from './lib/shareImage';

const STORE_KEY = 'stretch5.v1';
type Screen = 'intro' | 'home' | 'routines' | 'routine' | 'library' | 'builder' | 'player' | 'done';
type Filter = 'all' | PartId;

const INTRO: { move: string; title: string; body: string }[] = [
  { move: 'reach-up', title: '자리에서 5분, 몸 풀기', body: '지금 시간에 맞는 오늘의 루틴을 골라 드려요.\n"시작"만 누르면 바로 따라 할 수 있어요.' },
  { move: 'neck-side', title: '움직이는 그림과 음성 안내', body: '그림이 동작을 보여 주고, 원형 타이머가 시간을 세요.\n음성 안내는 켜고 끌 수 있어요.' },
  { move: 'wing-fold', title: '내 루틴과 이번 주 도장', body: '좋아하는 동작만 골라 내 루틴을 만들고,\n마칠 때마다 이번 주 도장판에 도장이 찍혀요.\n기록은 이 기기에만 저장돼요.' },
];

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

/** 움직이는 동작 그림 */
function Fig({ move, size = 64, paused = false }: { move: Move; size?: number; paused?: boolean }) {
  const svg = useMemo(() => poseSvg(move.pose), [move]);
  return <span className={`fig ${paused ? 'paused' : ''}`} style={{ width: size, height: size, ['--pc' as string]: partById(move.part).color } as CSSProperties} dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Ring({ value, children }: { value: number; children: ReactNode }) {
  const r = 126;
  const len = 2 * Math.PI * r;
  return (
    <div className="ring">
      <svg viewBox="0 0 270 270" aria-hidden>
        <circle cx="135" cy="135" r={r} className="ring-bg" />
        <circle cx="135" cy="135" r={r} className="ring-fg" strokeDasharray={len} strokeDashoffset={len * (1 - value)} />
      </svg>
      <div className="ring-in">{children}</div>
    </div>
  );
}

function Chips({ value, onChange, withAll = true }: { value: Filter; onChange: (f: Filter) => void; withAll?: boolean }) {
  const items: { id: Filter; label: string }[] = [...(withAll ? [{ id: 'all' as Filter, label: '전체' }] : []), ...PARTS.map((p) => ({ id: p.id as Filter, label: p.label }))];
  return (
    <div className="chips-row" role="group" aria-label="부위 고르기">
      {items.map((it) => (
        <button key={it.id} type="button" className={`chip ${value === it.id ? 'on' : ''}`} aria-pressed={value === it.id} onClick={() => (haptic('tickWeak'), onChange(it.id))}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('home');
  const [back, setBack] = useState<Screen>('home');
  const [introStep, setIntroStep] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [libFilter, setLibFilter] = useState<Filter>('all');
  const [openMove, setOpenMove] = useState<string | null>(null);
  const [routineId, setRoutineId] = useState('morning');
  const [player, setPlayer] = useState<PlayerState>(() => start([]));
  const [playing, setPlaying] = useState<Routine | null>(null);
  const [playFrom, setPlayFrom] = useState<Screen>('home');
  const [last, setLast] = useState<{ name: string; sec: number } | null>(null);
  const [draft, setDraft] = useState<Routine>({ id: '', name: '', emoji: '⭐', desc: '', moves: [] });
  const [pickFilter, setPickFilter] = useState<Filter>('neck');
  const [confirmDel, setConfirmDel] = useState(false);
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const recorded = useRef(false);
  const prevStep = useRef('');

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      setScreen(d.onboarded ? 'home' : 'intro');
      setLoaded(true);
    });
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data, loaded]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  // 플레이어: 1초마다 한 칸
  const running = screen === 'player' && !player.paused && player.phase !== 'done';
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setPlayer((p) => tick(p)), 1000);
    return () => clearInterval(t);
  }, [running]);
  // 화면 켜짐 유지(플레이어에 있는 동안만)
  useEffect(() => {
    if (screen !== 'player') return;
    keepAwake(true);
    return () => {
      keepAwake(false);
      stopSpeak();
    };
  }, [screen]);
  // 단계가 바뀔 때: 햅틱 + 음성
  useEffect(() => {
    if (screen !== 'player') return;
    const key = `${player.index}:${player.phase}`;
    if (key === prevStep.current) return;
    prevStep.current = key;
    const m = moveById(currentId(player));
    if (player.phase === 'prep' && m) {
      haptic('tickMedium');
      if (data.voice) speak(`${player.index === 0 ? '첫 동작' : '다음 동작'}, ${m.name}. ${m.reps ?? ''}`);
    } else if (player.phase === 'move') {
      haptic('tickWeak');
      if (data.voice) speak('시작');
    } else if (player.phase === 'done') {
      haptic('success');
      if (data.voice) speak('끝났어요. 수고했어요.');
    }
  }, [player, screen, data.voice]);
  // 끝나면 기록하고 완료 화면으로
  useEffect(() => {
    if (screen !== 'player' || player.phase !== 'done' || recorded.current) return;
    recorded.current = true;
    const sec = player.spent;
    setData((d) => addSession(d, dayOf(new Date()), sec));
    setLast({ name: playing?.name ?? '', sec });
    setScreen('done');
  }, [player, screen, playing]);

  const today = dayOf(now);
  const days = doneDays(data);
  const st = streak(days, today);
  const stamps = weekStamps(data, today);
  const todaySec = data.days[today]?.sec ?? 0;
  const rec = recommend(now);
  const allRoutines = [...ROUTINES, ...data.custom];

  const go = (s: Screen) => {
    setStatus('');
    setShareImg('');
    setConfirmDel(false);
    setScreen(s);
  };
  const openRoutine = (id: string, from: Screen) => {
    haptic('tickWeak');
    setRoutineId(id);
    setBack(from);
    go('routine');
  };
  const play = (r: Routine, from: Screen = playFrom) => {
    haptic('tickMedium');
    setPlayFrom(from);
    recorded.current = false;
    prevStep.current = '';
    setPlaying(r);
    setPlayer(start(r.moves));
    go('player');
  };
  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    go('home');
  };
  const newDraft = () => {
    setDraft({ id: `my-${Date.now().toString(36)}`, name: '', emoji: '⭐', desc: '', moves: [] });
    setPickFilter('neck');
    go('builder');
  };

  const share = async () => {
    if (busy) return;
    setBusy(true);
    setStatus('도장판 카드를 만드는 중이에요…');
    try {
      const week = stamps;
      const doneCount = week.filter((s) => s.done).length;
      const weekMinutes = minutesOf(week.reduce((a, s) => a + s.sec, 0));
      const url = await drawWeekCard({ weekText: `${prettyDay(week[0].day).split(' ').slice(0, 2).join(' ')} 주`, stamps: week, doneCount, weekMinutes, streak: st });
      const msg = `[5분 스트레칭] 이번 주 ${doneCount}일, ${weekMinutes}분 몸을 풀었어요.\n자리에서 5분 같이 해요: ${await appLink()}`;
      const r = await shareCard(url, `stretch-week-${week[0].day}.png`, msg);
      if (r === 'saved-shared') setStatus('도장판을 사진첩에 저장했어요. 공유창에 붙여 보내 보세요.');
      else if (r === 'saved') setStatus('도장판을 사진첩에 저장했어요.');
      else if (r === 'web-shared') setStatus('');
      else if (r === 'cancelled') setStatus('공유를 취소했어요.');
      else {
        setShareImg(url);
        setStatus(r === 'copied' ? '문구를 복사했어요. 아래 이미지는 길게 눌러 저장할 수 있어요.' : '아래 이미지를 길게 눌러 저장해서 보내 주세요.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return <div className="page" />;

  const foot = (
    <p className="foot">
      <b className="notice">{NOTICE}</b>
      <br />
      기록은 이 기기에만 저장되고 어디로도 보내지 않아요.{!inToss() && <><br />(지금은 토스 밖 미리보기 화면이에요)</>}
    </p>
  );

  const weekRow = (
    <ol className="week" aria-label="이번 주 도장">
      {stamps.map((s) => (
        <li key={s.day} className={`${s.done ? 'done' : ''} ${s.isToday ? 'today' : ''} ${s.future ? 'future' : ''}`} aria-label={`${s.label}요일 ${s.done ? '도장 있음' : '도장 없음'}`}>
          <small>{s.label}</small>
          <span className="stamp">{s.done ? <Fig move={moveById('reach-up')!} size={34} paused /> : null}</span>
        </li>
      ))}
    </ol>
  );

  const routineCard = (r: Routine, from: Screen) => {
    const sec = routineSec(r.moves);
    return (
      <button key={r.id} type="button" className="card r-card" onClick={() => openRoutine(r.id, from)}>
        <span className="r-emoji" aria-hidden>
          {r.emoji}
        </span>
        <span className="r-main">
          <b>{r.name}</b>
          <small>{`${fmtDur(sec)} · 동작 ${r.moves.length}개`}</small>
          <span className="tags">
            {routineParts(r.moves).map((p) => (
              <i key={p} style={{ background: partById(p).color }}>
                {partById(p).label}
              </i>
            ))}
          </span>
        </span>
        <span className="chev" aria-hidden>
          ›
        </span>
      </button>
    );
  };

  let body: ReactNode;

  if (screen === 'intro') {
    const s = INTRO[introStep];
    body = (
      <div className="page has-cta intro">
        <div className="intro-skip">
          <Button size="small" variant="weak" color="dark" onClick={finishIntro}>
            건너뛰기
          </Button>
        </div>
        <section className="intro-body rise" key={introStep}>
          <Fig move={moveById(s.move)!} size={220} />
          <h1>{s.title}</h1>
          <p>{s.body}</p>
          <div className="dots" aria-label={`${introStep + 1} / ${INTRO.length}`}>
            {INTRO.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
        </section>
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={() => (haptic('tickWeak'), introStep + 1 < INTRO.length ? setIntroStep(introStep + 1) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '오늘의 루틴 보러 가기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'routines') {
    const list = ROUTINES.filter((r) => filter === 'all' || routineParts(r.moves).includes(filter));
    const mine = data.custom.filter((r) => filter === 'all' || routineParts(r.moves).includes(filter));
    body = (
      <div className="page">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`루틴 ${ROUTINES.length}개 · 모두 3~5분`}
          </Paragraph.Text>
          <h1>루틴 고르기</h1>
        </div>
        <Chips value={filter} onChange={setFilter} />
        {list.map((r) => routineCard(r, 'routines'))}
        {!list.length && <p className="note">이 부위 루틴은 아직 없어요. 내 루틴으로 만들어 보세요.</p>}
        <h2 className="sec-title">{`내 루틴 ${data.custom.length}/${MAX_CUSTOM_ROUTINES}`}</h2>
        {data.custom.length === 0 ? (
          <div className="empty">
            <Fig move={moveById('cross-arm')!} size={88} />
            <p>{'아직 내 루틴이 없어요.\n좋아하는 동작만 골라 최대 10개까지 담아 보세요.'}</p>
            <Button size="medium" onClick={newDraft}>
              내 루틴 만들기
            </Button>
          </div>
        ) : (
          <>
            {mine.map((r) => routineCard(r, 'routines'))}
            {data.custom.length < MAX_CUSTOM_ROUTINES && (
              <div className="actions">
                <Button display="block" size="large" variant="weak" onClick={newDraft}>
                  내 루틴 하나 더 만들기
                </Button>
              </div>
            )}
          </>
        )}
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go('home')}>
            처음으로
          </Button>
        </div>
        {foot}
      </div>
    );
  } else if (screen === 'routine') {
    const r = routineById(routineId, data.custom) ?? ROUTINES[0];
    const custom = data.custom.some((c) => c.id === r.id);
    body = (
      <div className="page has-cta">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`${fmtDur(routineSec(r.moves))} · 동작 ${r.moves.length}개`}
          </Paragraph.Text>
          <h1>{`${r.emoji} ${r.name}`}</h1>
          <p className="sub-line">{r.desc}</p>
        </div>
        <ol className="card steps">
          {r.moves.map((id, i) => {
            const m = moveById(id)!;
            return (
              <li key={`${id}-${i}`}>
                <Fig move={m} size={56} />
                <span>
                  <b>{`${i + 1}. ${m.name}`}</b>
                  <small>{`${m.sec}초${m.reps ? ` · ${m.reps}` : ''}`}</small>
                </span>
              </li>
            );
          })}
        </ol>
        {custom && (
          <div className="actions">
            {confirmDel ? (
              <div className="confirm">
                <span>이 루틴을 지울까요? 되돌릴 수 없어요.</span>
                <div className="row2">
                  <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(false)}>
                    그대로 두기
                  </Button>
                  <Button size="medium" color="danger" onClick={() => (haptic('tickWeak'), setData((d) => deleteCustom(d, r.id)), go('routines'))}>
                    지우기
                  </Button>
                </div>
              </div>
            ) : (
              <div className="row2">
                <Button size="medium" variant="weak" onClick={() => (setDraft({ ...r }), setPickFilter('neck'), go('builder'))}>
                  고치기
                </Button>
                <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(true)}>
                  지우기
                </Button>
              </div>
            )}
          </div>
        )}
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go(back)}>
            돌아가기
          </Button>
        </div>
        {foot}
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={() => play(r, 'routine')}>
            시작
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'library') {
    const list = MOVES.filter((m) => libFilter === 'all' || m.part === libFilter);
    body = (
      <div className="page">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`동작 ${MOVES.length}개`}
          </Paragraph.Text>
          <h1>동작 사전</h1>
        </div>
        <Chips value={libFilter} onChange={(f) => (setLibFilter(f), setOpenMove(null))} />
        <ul className="moves">
          {list.map((m) => {
            const open = openMove === m.id;
            return (
              <li key={m.id} className={`card mv ${open ? 'open' : ''}`}>
                <button type="button" className="mv-head" aria-expanded={open} onClick={() => (haptic('tickWeak'), setOpenMove(open ? null : m.id))}>
                  <Fig move={m} size={open ? 96 : 60} />
                  <span>
                    <b>{m.name}</b>
                    <small>{`${partById(m.part).label} · ${m.sec}초${m.reps ? ` · ${m.reps}` : ''}`}</small>
                  </span>
                  <span className="chev" aria-hidden>
                    {open ? '⌃' : '⌄'}
                  </span>
                </button>
                {open && (
                  <div className="mv-body">
                    <ul className="desc">
                      {m.desc.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                    <p className="caution">{`주의 · ${m.caution}`}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go('home')}>
            처음으로
          </Button>
        </div>
        {foot}
      </div>
    );
  } else if (screen === 'builder') {
    const full = draft.moves.length >= MAX_CUSTOM_MOVES;
    const picks = MOVES.filter((m) => pickFilter === 'all' || m.part === pickFilter);
    const editing = data.custom.some((c) => c.id === draft.id);
    const save = () => {
      if (!draft.moves.length) return;
      const next = saveCustom(data, draft);
      if (next === data) {
        setStatus(`내 루틴은 ${MAX_CUSTOM_ROUTINES}개까지 만들 수 있어요.`);
        return;
      }
      haptic('success');
      setData(next);
      setRoutineId(draft.id);
      setBack('routines');
      go('routine');
    };
    body = (
      <div className="page has-cta">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`동작 ${draft.moves.length}/${MAX_CUSTOM_MOVES} · ${fmtDur(routineSec(draft.moves))}`}
          </Paragraph.Text>
          <h1>{editing ? '내 루틴 고치기' : '내 루틴 만들기'}</h1>
        </div>
        <section className="card">
          <label className="label" htmlFor="rname">
            루틴 이름
          </label>
          <input id="rname" className="input" value={draft.name} maxLength={16} placeholder="예: 오후 세 시 목 풀기" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </section>
        <section className="card" aria-label="담은 동작">
          <h2>담은 동작</h2>
          {draft.moves.length === 0 ? (
            <p className="muted">{'아래에서 동작을 골라 담아 보세요.\n담은 순서대로 진행되고, 순서는 바꿀 수 있어요.'}</p>
          ) : (
            <ol className="picked">
              {draft.moves.map((id, i) => {
                const m = moveById(id)!;
                return (
                  <li key={`${id}-${i}`}>
                    <Fig move={m} size={44} paused />
                    <span className="p-name">{`${i + 1}. ${m.name}`}</span>
                    <span className="p-btns">
                      <button type="button" className="mini" aria-label={`${m.name} 위로`} disabled={i === 0} onClick={() => (haptic('tickWeak'), setDraft({ ...draft, moves: moveItem(draft.moves, i, -1) }))}>
                        ↑
                      </button>
                      <button type="button" className="mini" aria-label={`${m.name} 아래로`} disabled={i === draft.moves.length - 1} onClick={() => (haptic('tickWeak'), setDraft({ ...draft, moves: moveItem(draft.moves, i, 1) }))}>
                        ↓
                      </button>
                      <button type="button" className="mini del" aria-label={`${m.name} 빼기`} onClick={() => (haptic('tickWeak'), setDraft({ ...draft, moves: removeAt(draft.moves, i) }))}>
                        ✕
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
        <h2 className="sec-title">동작 담기</h2>
        <Chips value={pickFilter} onChange={setPickFilter} withAll={false} />
        {full && <p className="note warn">{`동작은 ${MAX_CUSTOM_MOVES}개까지 담을 수 있어요.`}</p>}
        <ul className="card pick-list">
          {picks.map((m) => (
            <li key={m.id}>
              <Fig move={m} size={48} />
              <span>
                <b>{m.name}</b>
                <small>{`${m.sec}초`}</small>
              </span>
              <Button size="small" variant="weak" disabled={full} onClick={() => (haptic('tickWeak'), setDraft({ ...draft, moves: addMove(draft.moves, m.id) }))}>
                담기
              </Button>
            </li>
          ))}
        </ul>
        <p className="note" role="status">
          {status}
        </p>
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go(editing ? 'routine' : 'routines')}>
            그만두기
          </Button>
        </div>
        {foot}
        <div className="actions fixed">
          <Button display="block" size="xlarge" disabled={!draft.moves.length} onClick={save}>
            {draft.moves.length ? `저장하기 (${fmtDur(routineSec(draft.moves))})` : '동작을 하나 이상 담아 주세요'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'player') {
    const m = moveById(currentId(player)) ?? MOVES[0];
    const nx = moveById(nextId(player) ?? '');
    const prep = player.phase === 'prep';
    body = (
      <div className="page player">
        <div className="pl-top">
          <span>{playing?.name}</span>
          <b>{`${player.index + 1} / ${player.ids.length}`}</b>
        </div>
        <div className="segs" aria-hidden>
          {player.ids.map((id, i) => (
            <i key={`${id}-${i}`} className={i < player.index ? 'past' : i === player.index ? 'now' : ''} />
          ))}
        </div>
        <Ring value={progress(player)}>
          <Fig move={m} size={180} paused={player.paused} />
        </Ring>
        <div className="pl-info">
          <span className={`phase ${prep ? 'prep' : ''}`}>{player.paused ? '잠시 멈춤' : prep ? '준비' : '따라 하기'}</span>
          <strong className="sec" aria-live="polite">
            {player.left}
          </strong>
          <h1>{m.name}</h1>
          {m.reps && <p className="reps">{m.reps}</p>}
          <ul className="desc">
            {m.desc.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p className="caution">{`주의 · ${m.caution}`}</p>
        </div>
        <div className="next">
          {nx ? (
            <>
              <Fig move={nx} size={44} paused />
              <span>
                <small>다음 동작</small>
                <b>{nx.name}</b>
              </span>
              <small>{`${nx.sec}초`}</small>
            </>
          ) : (
            <span>
              <small>다음 동작</small>
              <b>마지막 동작이에요</b>
            </span>
          )}
        </div>
        <div className="actions">
          <div className="row2">
            <Button size="large" display="block" onClick={() => (haptic('tickWeak'), setPlayer((p) => (p.paused ? resume(p) : pause(p))))}>
              {player.paused ? '이어서' : '일시정지'}
            </Button>
            <Button size="large" display="block" variant="weak" onClick={() => (haptic('tickWeak'), setPlayer((p) => skip(p)))}>
              건너뛰기
            </Button>
          </div>
          {canSpeak() && (
            <label className="voice">
              <span>음성 안내</span>
              <Switch checked={data.voice} onChange={(_, on) => (haptic('tickWeak'), on || stopSpeak(), setData((d) => ({ ...d, voice: on })))} aria-label="음성 안내" />
            </label>
          )}
          <Button display="block" size="medium" variant="weak" color="dark" onClick={() => go(playFrom)}>
            그만하기
          </Button>
        </div>
        <p className="foot">
          <b className="notice">{NOTICE}</b>
        </p>
      </div>
    );
  } else if (screen === 'done') {
    const total = days.length;
    const badges = earnedBadges(total);
    body = (
      <div className="page done">
        <section className="done-top rise">
          <Fig move={moveById('reach-up')!} size={160} />
          <h1>{`오늘 ${minutesOf(todaySec)}분 풀었어요`}</h1>
          <p className="sub-line">{last ? `${last.name} · 실제 ${fmtDur(last.sec)}` : ''}</p>
        </section>
        <section className="card">
          <div className="stat-row">
            <span>
              <small>연속</small>
              <b>{`${st}일`}</b>
            </span>
            <span>
              <small>이번 주</small>
              <b>{`${stamps.filter((s) => s.done).length}일`}</b>
            </span>
            <span>
              <small>모은 날</small>
              <b>{`${total}일`}</b>
            </span>
          </div>
          {weekRow}
          <div className="badges" aria-label="기념 배지">
            {BADGES.map((b) => (
              <span key={b} className={`badge ${badges.includes(b) ? 'on' : ''}`}>
                {badges.includes(b) ? `🏅 ${b}일` : `${b}일`}
              </span>
            ))}
            <small>몸을 푼 날 수로 받는 기념 배지예요</small>
          </div>
        </section>
        <div className="actions">
          <Button display="block" size="xlarge" onClick={share} loading={busy}>
            이번 주 도장판 공유하기
          </Button>
        </div>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 이번 주 도장판 이미지" />}
        <div className="actions">
          <div className="row2">
            <Button size="large" display="block" variant="weak" onClick={() => playing && play(playing)}>
              한 번 더
            </Button>
            <Button size="large" display="block" variant="weak" color="dark" onClick={() => go('home')}>
              처음으로
            </Button>
          </div>
        </div>
        {foot}
      </div>
    );
  } else {
    const r = rec.routine;
    const first = moveById(r.moves[0])!;
    body = (
      <div className="page home">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {prettyDay(today)}
          </Paragraph.Text>
          <h1>5분 스트레칭</h1>
        </div>

        <section className="card today-card" aria-label="오늘의 추천 루틴">
          <div className="today-top">
            <Badge size="small" variant="weak" color="blue">
              {`${rec.slot.label} 추천`}
            </Badge>
            <small>{rec.slot.hint}</small>
          </div>
          <div className="today-main">
            <Fig move={first} size={120} />
            <div>
              <h2>{r.name}</h2>
              <p className="sub-line">{`${fmtDur(routineSec(r.moves))} · 동작 ${r.moves.length}개`}</p>
              <span className="tags">
                {routineParts(r.moves).map((p) => (
                  <i key={p} style={{ background: partById(p).color }}>
                    {partById(p).label}
                  </i>
                ))}
              </span>
            </div>
          </div>
          <Button display="block" size="xlarge" onClick={() => play(r, 'home')}>
            시작
          </Button>
          <button type="button" className="link" onClick={() => openRoutine(r.id, 'home')}>
            어떤 동작인지 먼저 보기 ›
          </button>
        </section>

        <section className="card" aria-label="이번 주 도장">
          <div className="week-head">
            <h2>이번 주 도장</h2>
            <small>{todaySec ? `오늘 ${minutesOf(todaySec)}분 · 연속 ${st}일` : st ? `연속 ${st}일 · 오늘도 이어 가요` : '오늘 첫 도장을 찍어 보세요'}</small>
          </div>
          {weekRow}
          {stamps.some((s) => s.done) && (
            <Button size="medium" variant="weak" onClick={share} loading={busy}>
              도장판 공유하기
            </Button>
          )}
        </section>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 이번 주 도장판 이미지" />}

        <h2 className="sec-title">부위별로 골라 하기</h2>
        <div className="parts">
          {PARTS.map((p) => (
            <button key={p.id} type="button" className="part" style={{ ['--pc' as string]: p.color } as CSSProperties} onClick={() => (haptic('tickWeak'), setFilter(p.id), go('routines'))}>
              <Fig move={MOVES.find((m) => m.part === p.id)!} size={56} paused />
              <span>{p.label}</span>
            </button>
          ))}
        </div>

        <ul className="list">
          <ListRow
            onClick={() => (setFilter('all'), go('routines'))}
            right={<span className="chev" aria-hidden>›</span>}
            left={<span className="row-emoji">🧘</span>}
            contents={<ListRow.Texts type="2RowTypeA" top="루틴 전체 보기" bottom={`${allRoutines.length}개 · 아침·업무 중·점심 후·퇴근 후·자기 전`} />}
          />
          <ListRow
            onClick={() => (setLibFilter('all'), setOpenMove(null), go('library'))}
            right={<span className="chev" aria-hidden>›</span>}
            left={<span className="row-emoji">📖</span>}
            contents={<ListRow.Texts type="2RowTypeA" top="동작 사전" bottom={`움직이는 그림 ${MOVES.length}개 · 설명과 주의`} />}
          />
          <ListRow
            onClick={newDraft}
            right={<span className="chev" aria-hidden>›</span>}
            left={<span className="row-emoji">⭐</span>}
            contents={<ListRow.Texts type="2RowTypeA" top="내 루틴 만들기" bottom={data.custom.length ? `만든 루틴 ${data.custom.length}개` : '동작을 골라 순서대로, 최대 10개'} />}
          />
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">💡</span>} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
