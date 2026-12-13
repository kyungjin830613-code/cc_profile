import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, TextField, useAppearance } from '@toss/tds-mobile';
import { ICONS, dropSvg, plantSvg, svgUri, type IconId } from './lib/art';
import { addDays, addMonths, diffDays, kstDay, monthGrid, monthStart, parts, prettyDay, shortDay } from './lib/dates';
import {
  EVERY_MAX,
  EVERY_MIN,
  NAME_MAX,
  PLANT_MAX,
  clampEvery,
  cleanName,
  dueLabel,
  emptyData,
  healthOf,
  josa,
  lastWatered,
  makePlant,
  monthCount,
  nextDue,
  plannedDays,
  restore,
  serialize,
  sortByDue,
  statusOf,
  streak,
  todayList,
  toggleWater,
  water,
  wateredOn,
  type Data,
  type Plant,
} from './lib/plants';
import { haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'plant-water.v1';
type Screen = 'intro' | 'home' | 'add' | 'edit' | 'detail';
/** 화면 이동 기록. depth = 홈에서 몇 칸 들어왔는지 */
type Nav = { screen: Screen; id?: string; depth?: number };
const navState = (): Nav | null => {
  try {
    return window.history.state as Nav | null;
  } catch {
    return null;
  }
};

const EVERY_CHIPS = [2, 3, 5, 7, 10, 14, 21, 30];
const LAST_CHIPS: [string, number | null][] = [
  ['오늘', 0],
  ['어제', 1],
  ['2일 전', 2],
  ['3일 전', 3],
  ['일주일 전', 7],
  ['기억 안 나요', null],
];
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

type Draft = { name: string; icon: IconId; every: number; lastAgo: number | null };
const emptyDraft = (): Draft => ({ name: '', icon: 'monstera', every: 7, lastAgo: 0 });
type Toast = { msg: string; undo?: () => void } | null;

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

const PlantImg = ({ icon, size, alt = '' }: { icon: IconId; size: number; alt?: string }) => <img className="plant-img" src={svgUri(plantSvg(icon))} width={size} height={size} alt={alt} />;
const Drop = ({ size = 18, color }: { size?: number; color?: string }) => <img src={svgUri(dropSvg(color))} width={size} height={size} alt="" aria-hidden="true" />;

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(emptyData);
  const [loaded, setLoaded] = useState(false);
  const [screen, setScreen] = useState<Screen>('home');
  const [selId, setSelId] = useState<string>('');
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState<Toast>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [calMonth, setCalMonth] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const today = kstDay(now);

  // 처음: 저장 값 복원 → 첫 화면
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      const first: Screen = d.onboarded ? 'home' : 'intro';
      setScreen(first);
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

  // 날짜: 1분마다, 다른 앱에 갔다 오면 바로 갱신(자정 넘김)
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 60_000);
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
  const toHome = useRef(false);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const st = e.state as Nav | null;
      setConfirmDel(false);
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
      if (st?.id) setSelId(st.id);
      setScreen(st?.screen ?? 'home');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  // 화면이 바뀌면 맨 위로, 화면 읽기 프로그램은 새 화면 제목부터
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
  }, [screen, loaded]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 4000 : 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const go = (s: Screen, id?: string, replace = false) => {
    setConfirmDel(false);
    if (id) setSelId(id);
    const depth = navState()?.depth ?? 0;
    const st: Nav = { screen: s, id, depth: replace ? depth : depth + 1 };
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
    if (st?.screen && st.screen !== 'home' && (st.depth ?? 0) > 0) window.history.back();
    else go('home', undefined, true);
  };
  /** 지나온 화면을 모두 거슬러 홈으로(홈 위에 같은 화면이 쌓이지 않게) */
  const goHome = () => {
    const d = navState()?.depth ?? 0;
    if (d <= 0) {
      go('home', undefined, true);
      return;
    }
    toHome.current = true;
    window.history.go(-d);
    setTimeout(() => {
      if (toHome.current) {
        toHome.current = false;
        go('home', undefined, true);
      }
    }, 400);
  };

  const plants = data.plants;
  const sel = plants.find((p) => p.id === selId) ?? null;
  const updatePlant = (id: string, f: (p: Plant) => Plant) => setData((d) => ({ ...d, plants: d.plants.map((p) => (p.id === id ? f(p) : p)) }));

  /** 오늘 물 줬어요 / 취소 */
  const waterToday = (p: Plant) => {
    if (wateredOn(p, today)) {
      updatePlant(p.id, (x) => toggleWater(x, today, today));
      setToast({ msg: `${p.name} 오늘 기록을 지웠어요` });
      haptic('tickWeak');
      return;
    }
    updatePlant(p.id, (x) => water(x, today, today));
    haptic('success');
    setToast({ msg: `${p.name}에 물을 줬어요`, undo: () => updatePlant(p.id, (x) => (wateredOn(x, today) ? toggleWater(x, today, today) : x)) });
  };

  // ───────── 첫 사용 안내 ─────────
  const startFromIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    try {
      window.history.replaceState({ screen: 'home', depth: 0 } satisfies Nav, '');
    } catch {
      /* 그대로 */
    }
    setDraft(emptyDraft());
    go('add');
  };

  const openAdd = () => {
    setDraft(emptyDraft());
    go('add');
  };
  const openEdit = (p: Plant) => {
    setDraft({ name: p.name, icon: p.icon, every: p.every, lastAgo: null });
    go('edit', p.id);
  };
  const openDetail = (p: Plant) => {
    setCalMonth(monthStart(today));
    go('detail', p.id);
  };

  const saveDraft = () => {
    if (screen === 'add') {
      if (plants.length >= PLANT_MAX) return;
      const p = makePlant(draft, today, Date.now());
      setData((d) => ({ ...d, plants: [...d.plants, p] }));
      haptic('success');
      setToast({ msg: `${josa(p.name, '을', '를')} 등록했어요` });
      goHome();
      return;
    }
    if (sel) {
      updatePlant(sel.id, (x) => ({ ...x, name: cleanName(draft.name).trim() || '내 식물', icon: draft.icon, every: clampEvery(draft.every) }));
      setToast({ msg: '저장했어요' });
      back();
    }
  };
  const deletePlant = () => {
    if (!sel) return;
    const name = sel.name;
    setData((d) => ({ ...d, plants: d.plants.filter((p) => p.id !== sel.id) }));
    setToast({ msg: `${josa(name, '을', '를')} 지웠어요` });
    goHome();
  };

  const due = todayList(plants, today);
  const sorted = sortByDue(plants, today);
  const left = due.filter((p) => !wateredOn(p, today)).length;

  if (!loaded) return <main className="page boot" aria-busy="true" />;

  // ───────── 화면들 ─────────
  let body: ReactNode = null;

  if (screen === 'intro') {
    body = (
      <main className="page intro">
        <div className="intro-art" aria-hidden="true">
          <PlantImg icon="pothos" size={92} />
          <PlantImg icon="monstera" size={124} />
          <PlantImg icon="cactus" size={92} />
        </div>
        <h1 className="intro-title">물 줄 날, 이제 잊지 마세요</h1>
        <ul className="intro-list">
          <li>
            <Drop /> 식물마다 물 주는 간격을 정해 두면
          </li>
          <li>
            <Drop /> 오늘 물 줄 식물만 골라서 보여 드려요
          </li>
          <li>
            <Drop /> 물 준 날은 달력에 차곡차곡 남아요
          </li>
        </ul>
        <p className="muted center small">가입 없이 쓰고, 기록은 이 기기에만 저장돼요.</p>
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={startFromIntro}>
            첫 식물 등록하기
          </Button>
        </div>
      </main>
    );
  } else if (screen === 'add' || screen === 'edit') {
    const isNew = screen === 'add';
    const preview = isNew ? (draft.lastAgo === null ? today : addDays(addDays(today, -draft.lastAgo), clampEvery(draft.every))) : null;
    const previewLeft = preview ? Math.max(0, diffDays(today, preview)) : 0;
    body = (
      <main className="page has-cta form">
        <h1 className="page-title">{isNew ? '식물 등록' : '식물 고치기'}</h1>
        <TextField
          variant="box"
          label={`이름 (${NAME_MAX}자까지)`}
          labelOption="sustain"
          value={draft.name}
          placeholder="예: 거실 몬스테라"
          onChange={(e) => setDraft({ ...draft, name: cleanName(e.target.value) })}
        />
        <p className="field-label" id="icon-label">
          그림
        </p>
        <div className="icon-pick" role="radiogroup" aria-labelledby="icon-label">
          {ICONS.map((i) => (
            <button key={i.id} type="button" role="radio" aria-checked={draft.icon === i.id} className={draft.icon === i.id ? 'on' : ''} onClick={() => setDraft({ ...draft, icon: i.id })}>
              <PlantImg icon={i.id} size={48} />
              <span>{i.name}</span>
            </button>
          ))}
        </div>
        <p className="field-label" id="every-label">
          물 주는 간격
        </p>
        <div className="stepper-row" aria-labelledby="every-label">
          <button type="button" className="step-btn" aria-label="하루 줄이기" disabled={draft.every <= EVERY_MIN} onClick={() => setDraft({ ...draft, every: clampEvery(draft.every - 1) })}>
            −
          </button>
          <b className="every-val" aria-live="polite">
            {draft.every}일마다
          </b>
          <button type="button" className="step-btn" aria-label="하루 늘리기" disabled={draft.every >= EVERY_MAX} onClick={() => setDraft({ ...draft, every: clampEvery(draft.every + 1) })}>
            +
          </button>
        </div>
        <div className="chips pad-x" aria-label="자주 쓰는 간격">
          {EVERY_CHIPS.map((n) => (
            <button key={n} type="button" className={`chip-btn ${draft.every === n ? 'on' : ''}`} aria-pressed={draft.every === n} onClick={() => setDraft({ ...draft, every: n })}>
              {n}일
            </button>
          ))}
        </div>
        <p className="note-left">간격은 계절·햇빛·화분 크기에 따라 달라요. 겉흙이 말랐는지 만져 보고 조절하세요.</p>
        {isNew && (
          <>
            <p className="field-label" id="last-label">
              마지막으로 물 준 날
            </p>
            <div className="chips pad-x" role="radiogroup" aria-labelledby="last-label">
              {LAST_CHIPS.map(([label, n]) => (
                <button key={label} type="button" role="radio" aria-checked={draft.lastAgo === n} className={`chip-btn ${draft.lastAgo === n ? 'on' : ''}`} onClick={() => setDraft({ ...draft, lastAgo: n })}>
                  {label}
                </button>
              ))}
            </div>
            <div className="preview-box" aria-live="polite">
              <Drop size={22} />
              <span>
                다음 물 줄 날 <b>{prettyDay(preview!)}</b>
                {previewLeft === 0 ? ' (오늘)' : ` (${previewLeft}일 뒤)`}
              </span>
            </div>
          </>
        )}
        {!isNew && sel && (
          <div className="danger-zone">
            {confirmDel ? (
              <div className="confirm" role="alert">
                <p>{josa(sel.name, '을', '를')} 지울까요? 물 준 기록도 함께 지워져요.</p>
                <div className="row2">
                  <button type="button" className="soft-btn" onClick={() => setConfirmDel(false)}>
                    그대로 두기
                  </button>
                  <button type="button" className="danger-btn" onClick={deletePlant}>
                    지우기
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="link danger" onClick={() => setConfirmDel(true)}>
                이 식물 지우기
              </button>
            )}
          </div>
        )}
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={saveDraft} disabled={isNew && plants.length >= PLANT_MAX}>
            {isNew ? '등록하기' : '저장하기'}
          </Button>
        </div>
      </main>
    );
  } else if (screen === 'detail' && sel) {
    const st = statusOf(sel, today);
    const h = healthOf(sel, today);
    const s = streak(sel, today);
    const done = wateredOn(sel, today);
    const month = calMonth || monthStart(today);
    const prefix = month.slice(0, 8);
    const planned = new Set(plannedDays(sel, today, prefix));
    const grid = monthGrid(month);
    const { y, m } = parts(month);
    const last = lastWatered(sel);
    const canNext = month < monthStart(addDays(today, 62));
    // 지난 기록을 넣을 수 있게 등록 두 달 전까지, 길어도 1년 전까지
    const first = sel.log[0] && sel.log[0] < sel.since ? sel.log[0] : sel.since;
    const floor = addDays(first, -62) < addDays(today, -365) ? addDays(today, -365) : addDays(first, -62);
    const canPrev = month > monthStart(floor);
    const tapDay = (d: string) => {
      if (d > today) return;
      const had = wateredOn(sel, d);
      updatePlant(sel.id, (x) => toggleWater(x, d, today));
      haptic('tickWeak');
      setToast({ msg: had ? `${prettyDay(d, false)} 기록을 지웠어요` : `${prettyDay(d, false)}에 물 준 걸로 남겼어요` });
    };
    body = (
      <main className="page detail">
        <div className="detail-head">
          <PlantImg icon={sel.icon} size={112} />
          <div className="detail-meta">
            <h1 className="detail-name">{sel.name}</h1>
            <p className="sub-line">
              {sel.every}일마다 · 마지막 물 {last ? prettyDay(last, false) : '없음'}
            </p>
            <span className={`pill ${st}`}>{st === 'late' ? dueLabel(sel, today) : `다음 물 ${dueLabel(sel, today)}`}</span>
          </div>
        </div>
        <div className="actions">
          <button type="button" className={`water-btn big ${done ? 'on' : ''}`} aria-pressed={done} onClick={() => waterToday(sel)}>
            <Drop size={24} color={done ? '#ffffff' : undefined} />
            {done ? '오늘 물 줬어요' : '물 줬어요'}
          </button>
        </div>
        <div className="stats">
          <div>
            <b>{s}번</b>
            <span>제때 연속</span>
          </div>
          <div>
            <b>{shortDay(nextDue(sel) < today ? today : nextDue(sel))}</b>
            <span>다음 물</span>
          </div>
          <div>
            <b>{sel.log.length}번</b>
            <span>모두</span>
          </div>
        </div>
        <section className={`card health ${h.level}`} aria-label="돌봄 한마디">
          <h2>{h.title}</h2>
          <p className="muted">{h.tip}</p>
        </section>
        <section className="card cal-card" aria-label="물 준 달력">
          <div className="cal-head">
            <button type="button" className="icon-btn" aria-label="이전 달" disabled={!canPrev} onClick={() => setCalMonth(addMonths(month, -1))}>
              <span className="chev-l" />
            </button>
            <h2>
              {y}년 {m}월
            </h2>
            <button type="button" className="icon-btn" aria-label="다음 달" disabled={!canNext} onClick={() => setCalMonth(addMonths(month, 1))}>
              <span className="chev-r" />
            </button>
          </div>
          <div className="cal" role="grid">
            <div className="cal-row week" role="row">
              {WEEK.map((w, i) => (
                <span key={w} role="columnheader" className={i === 0 ? 'sun' : ''}>
                  {w}
                </span>
              ))}
            </div>
            {grid.map((wk, i) => (
              <div className="cal-row" role="row" key={i}>
                {wk.map((d, j) =>
                  d ? (
                    <button
                      key={d}
                      type="button"
                      role="gridcell"
                      className={`cal-d ${wateredOn(sel, d) ? 'on' : ''} ${planned.has(d) && !wateredOn(sel, d) ? 'plan' : ''} ${d === today ? 'today' : ''}`}
                      disabled={d > today}
                      aria-label={`${prettyDay(d)}${wateredOn(sel, d) ? ', 물 준 날' : planned.has(d) ? ', 물 줄 날' : ''}`}
                      onClick={() => tapDay(d)}
                    >
                      {parts(d).d}
                    </button>
                  ) : (
                    <span key={`e${j}`} className="cal-d empty" />
                  ),
                )}
              </div>
            ))}
          </div>
          <div className="legend">
            <span>
              <i className="dot on" /> 물 준 날
            </span>
            <span>
              <i className="dot plan" /> 물 줄 날
            </span>
          </div>
          <p className="note-left">지난 날을 누르면 기록을 넣거나 뺄 수 있어요.</p>
        </section>
        <div className="actions">
          <button type="button" className="soft-btn wide" onClick={() => openEdit(sel)}>
            이름·그림·간격 고치기
          </button>
        </div>
      </main>
    );
  } else {
    // 홈
    const next = sorted.find((p) => !wateredOn(p, today) && statusOf(p, today) !== 'late' && statusOf(p, today) !== 'today');
    body = (
      <main className={`page home ${plants.length < PLANT_MAX ? 'has-cta' : ''}`}>
        <p className="eyebrow pad-x">{prettyDay(today)}</p>
        <h1 className="page-title">오늘 물 줄 식물</h1>
        {plants.length === 0 ? (
          <div className="empty-card">
            <PlantImg icon="succulent" size={96} />
            <p className="empty-title">아직 등록한 식물이 없어요</p>
            <p className="muted center">아래 버튼으로 첫 식물을 등록해 보세요.</p>
          </div>
        ) : (
          <>
            <p className="summary pad-x" aria-live="polite">
              {due.length === 0 ? '오늘은 물 줄 식물이 없어요.' : left === 0 ? '오늘 물 주기를 모두 끝냈어요!' : `${left}개 남았어요`}
              {due.length === 0 && next ? ` 다음은 ${next.name}(${dueLabel(next, today)})예요.` : ''}
            </p>
            {due.length > 0 && (
              <ul className="today-list">
                {due.map((p) => {
                  const done = wateredOn(p, today);
                  const st = statusOf(p, today);
                  return (
                    <li key={p.id} className={`today-card ${done ? 'done' : ''}`}>
                      <button type="button" className="today-open" onClick={() => openDetail(p)} aria-label={`${p.name} 자세히`}>
                        <PlantImg icon={p.icon} size={56} />
                        <span className="today-txt">
                          <b>{p.name}</b>
                          <span className={done ? 'ok-ink' : st === 'late' ? 'late-ink' : 'sub'}>{done ? '오늘 물 줬어요' : st === 'late' ? dueLabel(p, today) : `${p.every}일마다 · 오늘`}</span>
                        </span>
                      </button>
                      <button type="button" className={`water-btn ${done ? 'on' : ''}`} aria-pressed={done} aria-label={done ? `${p.name} 물 준 기록 취소` : `${p.name} 물 줬어요`} onClick={() => waterToday(p)}>
                        <Drop size={20} color={done ? '#ffffff' : undefined} />
                        {done ? '완료' : '물 줬어요'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="sec-head">
              <h2 className="sec-title">내 식물 {plants.length}</h2>
              <span className="sec-sub">이번 달 물 {monthCount(plants, today)}번</span>
            </div>
            <ul className="plant-list">
              {sorted.map((p) => {
                const st = statusOf(p, today);
                return (
                  <li key={p.id}>
                    <button type="button" className="plant-row" onClick={() => openDetail(p)}>
                      <PlantImg icon={p.icon} size={44} />
                      <span className="row-txt">
                        <b>{p.name}</b>
                        <span className="sub">
                          {p.every}일마다 · 다음 {shortDay(nextDue(p) < today ? today : nextDue(p))}
                        </span>
                      </span>
                      <span className={`pill ${wateredOn(p, today) ? 'done' : st}`}>{dueLabel(p, today)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <p className="foot">기록은 이 기기에만 저장돼요. 물 주는 간격은 환경에 따라 다르니 흙 상태를 함께 살펴 주세요.</p>
        {plants.length < PLANT_MAX && (
          <div className="cta fixed">
            <Button display="block" size="xlarge" onClick={openAdd}>
              식물 등록하기
            </Button>
          </div>
        )}
      </main>
    );
  }

  return (
    <>
      {body}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && (
            <button
              type="button"
              className="toast-undo"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
            >
              되돌리기
            </button>
          )}
        </div>
      )}
    </>
  );
}
