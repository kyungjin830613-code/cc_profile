import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import {
  NAME_MAX,
  RECORD_MAX,
  SPORTS,
  TARGET_MAX,
  TARGET_MIN,
  addPoint,
  canUndo,
  cleanName,
  compute,
  isFinalSet,
  midSwapNow,
  nextSet,
  preset,
  restore,
  serialize,
  setsToWin,
  sportName,
  toRecord,
  undo,
  whenText,
  type Data,
  type Match,
  type Rule,
  type Side,
  type SportId,
} from './lib/score';
import { haptic, inToss, loadItem, saveItem } from './lib/toss';
import { SportIcon } from './Art';

const STORE_KEY = 'saenghwal-jeomsupan.v1';
type Screen = 'home' | 'setup' | 'board';
type Sheet = 'replace' | 'quit' | 'clear' | null;
type Draft = { sport: SportId; names: [string, string]; first: Side; rule: Rule };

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

const TEAM_DEFAULT: [string, string] = ['A팀', 'B팀'];
const setLabel = (n: number) => (n === 1 ? '단판' : `${n}세트 ${setsToWin(n)}선승`);
const serveLabel = (r: Rule) => (r.serve.kind === 'winner' ? '득점한 쪽이 서브' : `${r.serve.n}점마다 서브 교대`);
const ruleLine = (r: Rule) => `${r.target}점${r.finalTarget !== r.target ? `(마지막 ${r.finalTarget}점)` : ''} · ${r.winBy === 2 ? '2점 차' : '1점 차'}${r.cap ? ` · 최대 ${r.cap}점` : ''} · ${serveLabel(r)}`;

type WakeLock = { release: () => Promise<void> };

function Main() {
  const [data, setData] = useState<Data | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [flip, setFlip] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const lock = useRef<WakeLock | null>(null);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = restore(raw);
      setData(r.data);
      if (r.broken) setToast('저장된 기록을 읽지 못해 새로 시작했어요');
    });
  }, []);
  useEffect(() => {
    if (data) saveItem(STORE_KEY, serialize(data));
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);
  const patch = useCallback((p: Partial<Data>) => setData((d) => (d ? { ...d, ...p } : d)), []);

  // 점수판을 보는 동안 화면 꺼짐 막기(지원 기기만, 권한 창 없음)
  useEffect(() => {
    if (screen !== 'board') return;
    const ask = () => {
      const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLock> } }).wakeLock;
      wl?.request('screen')
        .then((l) => {
          lock.current = l;
        })
        .catch(() => {});
    };
    ask();
    const onVis = () => {
      if (document.visibilityState === 'visible') ask();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock.current?.release().catch(() => {});
      lock.current = null;
    };
  }, [screen]);

  useBackNav(screen !== 'home' || sheet !== null, () => {
    if (sheet) {
      setSheet(null);
      return screen !== 'home';
    }
    setScreen('home');
    return false;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;

  const openSetup = (sport: SportId) => {
    const last = data.setup;
    const rule = last && last.sport === sport ? last.rule : preset(sport);
    setDraft({ sport, names: last ? last.names : TEAM_DEFAULT, first: last ? last.first : 0, rule });
    setScreen('setup');
  };
  const begin = () => {
    if (!draft) return;
    const names: [string, string] = [draft.names[0].trim() || 'A팀', draft.names[1].trim() || 'B팀'];
    const m: Match = { rule: draft.rule, names, first: draft.first, points: [[]], startedAt: Date.now() };
    patch({ match: m, setup: { sport: draft.sport, names, bestOf: draft.rule.bestOf, first: draft.first, rule: draft.rule } });
    setFlip(false);
    setSheet(null);
    setScreen('board');
  };

  return (
    <>
      {screen === 'home' && renderHome()}
      {screen === 'setup' && draft && renderSetup(draft)}
      {screen === 'board' && data.match && renderBoard(data.match)}
      {screen === 'board' && !data.match && renderHome()}
      {renderSheet()}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );

  // ───────── 첫 화면 ─────────
  function renderHome() {
    const d = data!;
    const m = d.match;
    const s = m ? compute(m) : null;
    return (
      <main className="page">
        <div className="top">
          <h1>생활체육 점수판</h1>
        </div>
        {m && s && (
          <section className="card resume">
            <p className="eyebrow">진행 중인 경기 · {sportName(m.rule.sport)}</p>
            <p className="resume-line">
              <b>{m.names[0]}</b>
              <span className="resume-score">
                {s.cur[0]} : {s.cur[1]}
              </span>
              <b>{m.names[1]}</b>
            </p>
            <p className="hint center">
              {s.setNo + 1}세트 · 세트 {s.won[0]} : {s.won[1]}
            </p>
            <Button display="block" size="large" onClick={() => setScreen('board')}>
              이어서 하기
            </Button>
          </section>
        )}
        <h2 className="sec-title">새 경기</h2>
        <div className="sport-grid">
          {SPORTS.map((sp) => (
            <button key={sp.id} type="button" className={`sport-btn sp-${sp.id}`} onClick={() => openSetup(sp.id)}>
              <SportIcon id={sp.id} />
              <b>{sp.name}</b>
              <small>{sp.id === 'custom' ? '점수·서브 규칙을 직접' : ruleLine(preset(sp.id)).split(' · ').slice(0, 2).join(' · ')}</small>
            </button>
          ))}
        </div>
        <div className="sec-head">
          <h2 className="sec-title">경기 기록</h2>
          {d.records.length > 0 && (
            <button type="button" className="link-btn" onClick={() => setSheet('clear')}>
              모두 지우기
            </button>
          )}
        </div>
        {d.records.length === 0 ? (
          <p className="empty">끝난 경기의 세트 점수가 여기에 남아요.</p>
        ) : (
          <ul className="rec-list">
            {d.records.map((r) => (
              <li key={r.id} className="rec">
                <div className="rec-top">
                  <span className="tag">{sportName(r.sport)}</span>
                  <small>{whenText(r.at, now)}</small>
                </div>
                <p className="rec-names">
                  <span className={r.winner === 0 ? 'win' : ''}>{r.names[0]}</span>
                  <span className="rec-vs">{r.winner === null ? '중단' : `${r.sets.filter(([a, b]) => a > b).length} : ${r.sets.filter(([a, b]) => b > a).length}`}</span>
                  <span className={r.winner === 1 ? 'win' : ''}>{r.names[1]}</span>
                </p>
                <p className="rec-sets">{r.sets.map(([a, b]) => `${a}:${b}`).join('  ·  ')}</p>
              </li>
            ))}
          </ul>
        )}
        <p className="foot">기록은 이 휴대폰에만 최근 {RECORD_MAX}경기까지 저장돼요.</p>
      </main>
    );
  }

  // ───────── 경기 준비 ─────────
  function renderSetup(dr: Draft) {
    const sp = SPORTS.find((x) => x.id === dr.sport)!;
    const setRule = (p: Partial<Rule>) => setDraft({ ...dr, rule: { ...dr.rule, ...p } });
    const custom = dr.sport === 'custom';
    return (
      <main className="page has-cta">
        <div className="top">
          <h1>{sp.name} 경기 준비</h1>
        </div>
        <section className="card">
          <h2>팀 이름</h2>
          {[0, 1].map((i) => (
            <div key={i} className={`team-in t${i}`}>
              <span className="team-dot" aria-hidden="true" />
              <TextField
                variant="box"
                aria-label={`${i === 0 ? '첫째' : '둘째'} 팀 이름`}
                value={dr.names[i]}
                placeholder={TEAM_DEFAULT[i]}
                onChange={(e) => {
                  const names = [...dr.names] as [string, string];
                  names[i] = cleanName(e.target.value);
                  setDraft({ ...dr, names });
                }}
              />
            </div>
          ))}
          <p className="hint">{NAME_MAX}자까지. 개인전이면 선수 이름을 쓰세요.</p>
        </section>
        <section className="card">
          <h2>몇 세트</h2>
          <div className="seg">
            <SegmentedControl value={String(dr.rule.bestOf)} onChange={(v: string) => setRule({ bestOf: Number(v) as Rule['bestOf'] })}>
              {sp.bestOfs.map((n) => (
                <SegmentedControl.Item key={n} value={String(n)}>
                  {n === 1 ? '단판' : `${n}세트`}
                </SegmentedControl.Item>
              ))}
            </SegmentedControl>
          </div>
          <p className="hint">{setLabel(dr.rule.bestOf)}</p>
          <h2>첫 서브</h2>
          <div className="pick2" role="radiogroup" aria-label="첫 서브">
            {[0, 1].map((i) => (
              <button key={i} type="button" role="radio" aria-checked={dr.first === i} className={`chip t${i} ${dr.first === i ? 'on' : ''}`} onClick={() => setDraft({ ...dr, first: i as Side })}>
                {dr.names[i].trim() || TEAM_DEFAULT[i]}
              </button>
            ))}
          </div>
        </section>
        {custom ? (
          <section className="card">
            <h2>규칙</h2>
            <div className="row-between">
              <span className="row-label">세트 점수</span>
              <div className="stepper" role="group" aria-label="세트 점수">
                <button type="button" aria-label="세트 점수 줄이기" disabled={dr.rule.target <= TARGET_MIN} onClick={() => setRule({ target: dr.rule.target - 1, finalTarget: dr.rule.target - 1 })}>
                  −
                </button>
                <b>{dr.rule.target}점</b>
                <button type="button" aria-label="세트 점수 늘리기" disabled={dr.rule.target >= TARGET_MAX} onClick={() => setRule({ target: dr.rule.target + 1, finalTarget: dr.rule.target + 1 })}>
                  +
                </button>
              </div>
            </div>
            <p className="row-label">듀스</p>
            <div className="pick2" role="radiogroup" aria-label="듀스">
              {([2, 1] as const).map((n) => (
                <button key={n} type="button" role="radio" aria-checked={dr.rule.winBy === n} className={`chip ${dr.rule.winBy === n ? 'on' : ''}`} onClick={() => setRule({ winBy: n })}>
                  {n === 2 ? '2점 차로 이기기' : '먼저 닿으면 끝'}
                </button>
              ))}
            </div>
            <p className="row-label">서브</p>
            <div className="pick3" role="radiogroup" aria-label="서브 규칙">
              {[
                ['득점한 쪽', { kind: 'winner' }],
                ['2점마다', { kind: 'every', n: 2 }],
                ['5점마다', { kind: 'every', n: 5 }],
              ].map(([label, sv]) => {
                const s = sv as Rule['serve'];
                const on = JSON.stringify(s) === JSON.stringify(dr.rule.serve);
                return (
                  <button key={label as string} type="button" role="radio" aria-checked={on} className={`chip ${on ? 'on' : ''}`} onClick={() => setRule({ serve: s })}>
                    {label as string}
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="card">
            <h2>규칙</h2>
            <p className="rule-line">{ruleLine(dr.rule)}</p>
            {dr.rule.midSwap && <p className="hint">마지막 세트에서 한쪽이 {dr.rule.midSwap}점이 되면 코트를 바꾸라고 알려 드려요.</p>}
            <p className="hint">동호회 규칙이 다르면 '직접 정하기'로 시작하세요.</p>
          </section>
        )}
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={() => (data!.match ? setSheet('replace') : begin())}>
            경기 시작
          </Button>
        </div>
      </main>
    );
  }

  // ───────── 점수판 ─────────
  function renderBoard(m: Match) {
    const s = compute(m);
    // 세트마다 코트를 바꾸고, 마지막 세트는 중간(midSwap)에 한 번 더 바꾼다
    const oddSet = s.setNo % 2 === 1;
    const midSwapped = isFinalSet(m.rule, s.setNo) && m.rule.midSwap !== null && Math.max(...s.cur) >= m.rule.midSwap;
    const auto = oddSet !== midSwapped;
    const order: Side[] = auto !== flip ? [1, 0] : [0, 1];
    const score = (side: Side) => {
      const next = addPoint(m, side);
      if (next === m) return;
      const after = compute(next);
      patch({ match: next });
      haptic('tickWeak');
      if (after.matchOver !== null) haptic('success');
      else if (midSwapNow(s, after, m.rule)) setToast(`한쪽이 ${m.rule.midSwap}점, 코트를 바꿀 때예요. 화면 좌우도 바꿨어요`);
    };
    const over = s.matchOver !== null ? s.matchOver : s.setOver;
    const statusText = s.status ? (s.status.kind === 'deuce' ? '듀스' : `${m.names[s.status.side]} ${s.status.kind === 'match' ? '매치' : '세트'} 포인트`) : '';
    return (
      <main className="page board-page">
        <div className="board-top">
          <span className="tag">{sportName(m.rule.sport)}</span>
          <b>
            {s.setNo + 1}세트{isFinalSet(m.rule, s.setNo) && m.rule.bestOf > 1 ? '(마지막)' : ''}
          </b>
          <small>{setLabel(m.rule.bestOf)}</small>
        </div>
        {s.done.length > 0 && (
          <p className="done-sets">
            지난 세트{' '}
            {s.done.map((d, i) => (
              <span key={i}>
                {d.a}:{d.b}
              </span>
            ))}
          </p>
        )}
        <p className={`status ${s.status ? 'on' : ''}`} aria-live="polite">
          {statusText || ' '}
        </p>
        <div className="halves">
          {order.map((side) => (
            <button key={side} type="button" className={`half t${side}`} disabled={over !== null} aria-label={`${m.names[side]} 득점, 지금 ${s.cur[side]}점${s.server === side ? ', 서브' : ''}`} onClick={() => score(side)}>
              <span className="half-name">{m.names[side]}</span>
              <span className="half-score">{s.cur[side]}</span>
              <span className="half-sets" aria-hidden="true">
                {Array.from({ length: setsToWin(m.rule.bestOf) }, (_, i) => (
                  <i key={i} className={i < s.won[side] ? 'on' : ''} />
                ))}
              </span>
              <span className={`serve ${s.server === side && over === null ? 'on' : ''}`} aria-hidden="true">
                서브
              </span>
            </button>
          ))}
          {over !== null && (
            <div className={`over-card win-t${over}`} role="group" aria-label={s.matchOver !== null ? '경기 끝' : '세트 끝'}>
              <p className="over-title">
                {m.names[over]} {s.matchOver !== null ? '승리!' : `${s.setNo + 1}세트 승리`}
              </p>
              <p className="over-score">
                {s.matchOver !== null ? `세트 ${s.won[0]} : ${s.won[1]}` : `${s.cur[0]} : ${s.cur[1]}`}
              </p>
              {s.matchOver !== null ? (
                <>
                  <p className="over-sub">{[...s.done.map((d) => `${d.a}:${d.b}`), `${s.cur[0]}:${s.cur[1]}`].join(' · ')}</p>
                  <Button
                    display="block"
                    size="large"
                    onClick={() => {
                      patch({ match: null, records: [toRecord(m, Date.now()), ...data!.records].slice(0, RECORD_MAX) });
                      setScreen('home');
                      setToast('경기 기록을 남겼어요');
                    }}
                  >
                    기록 남기고 끝내기
                  </Button>
                </>
              ) : (
                <>
                  <p className="over-sub">코트를 바꾸세요. 화면 좌우도 바뀌어요.</p>
                  <Button display="block" size="large" onClick={() => patch({ match: nextSet(m) })}>
                    {s.setNo + 2}세트 시작
                  </Button>
                </>
              )}
              <button type="button" className="link-btn" onClick={() => patch({ match: undo(m) })}>
                마지막 점수 되돌리기
              </button>
            </div>
          )}
        </div>
        <div className="board-actions">
          <button type="button" className="act" disabled={!canUndo(m)} onClick={() => patch({ match: undo(m) })}>
            <UndoIcon />
            되돌리기
          </button>
          <button type="button" className="act" onClick={() => setFlip((f) => !f)}>
            <SwapIcon />
            좌우 바꾸기
          </button>
          <button type="button" className="act" onClick={() => setSheet('quit')}>
            <StopIcon />
            그만하기
          </button>
        </div>
        <p className="foot">
          {ruleLine(m.rule)}
          <br />팀 칸을 누르면 1점. 잘못 눌렀으면 되돌리기.
        </p>
      </main>
    );
  }

  function renderSheet() {
    const d = data!;
    if (sheet === 'replace')
      return (
        <BottomSheet
          open
          onClose={() => setSheet(null)}
          header={<BottomSheet.Header>진행 중인 경기가 있어요</BottomSheet.Header>}
          cta={
            <BottomSheet.CTA color="danger" onClick={begin}>
              버리고 새로 시작
            </BottomSheet.CTA>
          }
        >
          <div className="sheet">
            <p>새 경기를 시작하면 진행 중인 경기 점수는 사라져요. 기록을 남기려면 먼저 그 경기를 끝내 주세요.</p>
          </div>
        </BottomSheet>
      );
    if (sheet === 'quit' && d.match) {
      const m = d.match;
      const started = canUndo(m);
      return (
        <BottomSheet
          open
          onClose={() => setSheet(null)}
          header={<BottomSheet.Header>경기를 그만할까요?</BottomSheet.Header>}
          cta={
            <BottomSheet.CTA
              onClick={() => {
                patch({ match: null, records: started ? [toRecord(m, Date.now()), ...d.records].slice(0, RECORD_MAX) : d.records });
                setSheet(null);
                setScreen('home');
                setToast(started ? '지금까지 점수를 기록에 남겼어요' : '경기를 끝냈어요');
              }}
            >
              {started ? '지금까지 점수 남기고 그만하기' : '그만하기'}
            </BottomSheet.CTA>
          }
        >
          <div className="sheet">
            <p>{started ? '기록에는 "중단"으로 남아요.' : '아직 점수가 없어 기록은 남지 않아요.'}</p>
            <button
              type="button"
              className="link-btn danger"
              onClick={() => {
                patch({ match: null });
                setSheet(null);
                setScreen('home');
                setToast('기록 없이 끝냈어요');
              }}
            >
              기록 없이 그만하기
            </button>
          </div>
        </BottomSheet>
      );
    }
    if (sheet === 'clear')
      return (
        <BottomSheet
          open
          onClose={() => setSheet(null)}
          header={<BottomSheet.Header>경기 기록을 모두 지울까요?</BottomSheet.Header>}
          cta={
            <BottomSheet.CTA
              color="danger"
              onClick={() => {
                patch({ records: [] });
                setSheet(null);
                setToast('기록을 지웠어요');
              }}
            >
              모두 지우기
            </BottomSheet.CTA>
          }
        >
          <div className="sheet">
            <p>지운 기록은 되돌릴 수 없어요.</p>
          </div>
        </BottomSheet>
      );
    return null;
  }
}

const UndoIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 -3)" />
  </svg>
);
const SwapIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 8h15l-4-4M20 16H5l4 4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const StopIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="6" y="6" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
  </svg>
);
