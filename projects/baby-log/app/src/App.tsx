import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { ChartIcon, CloseIcon, GearIcon, KindIcon, MoonArt, PlusIcon, ShareIcon } from './Art';
import { buildEntry, draftOf, newDraft, type Draft } from './lib/draft';
import { DAYS_KEEP } from './lib/limits';
import {
  DIAPERS,
  DIAPER_NAME,
  KIND_NAME,
  SIDE_NAME,
  breastFinish,
  breastStart,
  breastTap,
  breastTimes,
  dayEntries,
  entryText,
  isFeed,
  justAdded,
  lastDays,
  lastOf,
  sleepFinish,
  statsFor,
  type Diaper,
  type Entry,
  type Kind,
  type Runs,
  type Side,
} from './lib/model';
import { FOOT_NOTE, summaryText } from './lib/share';
import {
  BACKUP_KEY,
  MAX_BABIES,
  NAME_MAX,
  STORE_KEY,
  addBaby,
  addEntry,
  cleanName,
  dropEntry,
  emptyData,
  entryId,
  putEntry,
  removeBaby,
  restore,
  serialize,
  setRuns,
  type Data,
  type Theme,
} from './lib/store';
import { HOUR, addDays, agoText, clock, dateText, dayDiff, dayLabel, dayStart, durText, stopwatch, weekday } from './lib/time';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareText as sendText } from './lib/toss';

type Screen = 'home' | 'day' | 'week' | 'settings';
type Sheet = null | { k: 'edit'; draft: Draft; isNew: boolean; error?: string } | { k: 'add' } | { k: 'share' } | { k: 'clear' } | { k: 'removeBaby'; id: string };
type Toast = { msg: string; undo?: Data };

function useSysDark(): boolean {
  const [sys, setSys] = useState(() => !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const on = () => setSys(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return sys;
}

export default function App() {
  const { colorScheme } = useAppearance();
  const sys = useSysDark();
  const [theme, setTheme] = useState<Theme>('auto');
  const autoDark = inToss() ? colorScheme === 'dark' : sys || colorScheme === 'dark';
  const dark = theme === 'auto' ? autoDark : theme === 'dark';
  const box = useRef<HTMLDivElement>(null);
  // ColorSchemeArea는 TDS 색 변수를 자기 div에만 넣는다. 바텀시트는 body에 그려지므로 같은 변수를 html에도 복사한다.
  useLayoutEffect(() => {
    const area = box.current?.firstElementChild as HTMLElement | null;
    if (!area) return;
    const root = document.documentElement.style;
    for (const name of Array.from(area.style)) if (name.startsWith('--')) root.setProperty(name, area.style.getPropertyValue(name));
    const accent = dark ? '#a9b4ff' : '#4453c7';
    for (const st of [area.style, root]) st.setProperty('--adaptiveBlue500', accent);
  }, [dark]);
  return (
    <div ref={box}>
      <ColorSchemeArea theme={dark ? 'dark' : 'light'}>
        <Main dark={dark} onTheme={setTheme} />
      </ColorSchemeArea>
    </div>
  );
}

function Bar({ title, onBack, children }: { title: string; onBack: () => void; children?: ReactNode }) {
  return (
    <header className="bar">
      <button type="button" className="icon-btn" aria-label="뒤로" onClick={onBack}>
        <span className="chev-l" aria-hidden="true" />
      </button>
      <h1>{title}</h1>
      {children}
    </header>
  );
}

const cut = (s: string, max: number) => Array.from(s).slice(0, max).join('');
const digits = (s: string, max = 3) => cut(s.replace(/[^\d０-９]/g, ''), max);

/** 기록 한 줄의 보조 글(시간 범위·길이·메모) */
function entrySub(e: Entry, now: number, day0: number): string {
  const parts: string[] = [];
  if (e.kind === 'sleep' && e.end !== undefined) {
    const from = e.at < day0 ? `${dayLabel(e.at, now)} ${clock(e.at)}` : clock(e.at);
    parts.push(`${from} ~ ${clock(e.end)} · ${durText(e.end - e.at)}`);
  } else if (e.kind === 'breast') {
    parts.push(`합계 ${durText((e.l ?? 0) + (e.r ?? 0))}${e.side ? ` · 마지막 ${SIDE_NAME[e.side]}` : ''}`);
  }
  if (e.note && e.kind !== 'memo') parts.push(e.note);
  return parts.join(' · ');
}

const kindTone = (k: Kind) => (isFeed(k) ? 'feed' : k === 'diaper' ? 'diaper' : k === 'sleep' ? 'sleep' : 'etc');

function Main({ dark, onTheme }: { dark: boolean; onTheme: (t: Theme) => void }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [stack, setStack] = useState<Screen[]>(['home']);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [viewDay, setViewDay] = useState(() => dayStart(Date.now()));
  const [weekMode, setWeekMode] = useState<'feeds' | 'ml' | 'diapers' | 'sleep'>('feeds');
  const [busy, setBusy] = useState(false);
  const lastTap = useRef(0);
  const lastRec = useRef({ key: '', t: 0 });
  const screen = stack[stack.length - 1];

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      const r = restore(raw, Date.now());
      // 읽지 못한(또는 옛 형식) 원본은 덮어쓰기 전에 따로 보관한다
      if (r.keep) void saveItem(BACKUP_KEY, r.keep);
      setData(r.data);
      setNow(Date.now());
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (loaded) void saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);

  useEffect(() => {
    onTheme(data.prefs.theme);
  }, [data.prefs.theme, onTheme]);

  const runs: Runs = data.runs[data.cur] ?? {};
  const anyRun = Object.keys(data.runs).length > 0;

  // 시계: 타이머가 켜져 있으면 1초마다, 아니면 20초마다(자정이 지나면 '오늘'도 바뀐다)
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), anyRun ? 1000 : 20000);
    const wake = () => setNow(Date.now());
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', wake);
    };
  }, [anyRun]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const go = (s: Screen) => {
    setStack((st) => [...st, s]);
    setNow(Date.now());
    setToast(null);
    window.scrollTo(0, 0);
  };
  const back = () => {
    setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
    window.scrollTo(0, 0);
  };

  useBackNav(!!sheet || stack.length > 1, () => {
    if (sheet) {
      setSheet(null);
      return stack.length > 1;
    }
    back();
    return stack.length > 2;
  });

  const baby = data.babies.find((b) => b.id === data.cur) ?? data.babies[0];
  const name = baby.name;

  /** 연타 막기: 타이머 버튼은 0.5초 안에 다시 눌려도 한 번만 */
  const tapOk = () => {
    const t = Date.now();
    if (t - lastTap.current < 500) return false;
    lastTap.current = t;
    return true;
  };

  const record = (e: Omit<Entry, 'id' | 'baby' | 'at'> & { at?: number }, msg: string) => {
    const t = Date.now();
    const entry: Entry = { ...e, id: entryId(t, data.entries), baby: data.cur, at: e.at ?? t };
    // 연타 막기: 화면이 다시 그려지기 전에 눌려도 막히게 ref와 저장 직전 값 두 곳에서 본다
    const key = `${data.cur}|${e.kind}|${e.diaper ?? ''}`;
    if ((lastRec.current.key === key && Math.abs(t - lastRec.current.t) < 2000) || justAdded(data.entries, entry)) {
      setToast({ msg: '방금 같은 기록을 넣었어요' });
      return;
    }
    lastRec.current = { key, t };
    const before = data;
    haptic('success');
    setData((d) => (justAdded(d.entries, entry) ? d : addEntry(d, entry, t)));
    setNow(t);
    setToast({ msg, undo: before });
  };

  // ── 타이머 ──
  const startBreast = (side: Side) => {
    if (!tapOk()) return;
    const t = Date.now();
    haptic('tickMedium');
    setData((d) => {
      const r = d.runs[d.cur] ?? {};
      return setRuns(d, d.cur, { ...r, breast: r.breast ? breastTap(r.breast, side, t) : breastStart(side, t) });
    });
    setNow(t);
  };
  const finishBreast = () => {
    if (!runs.breast || !tapOk()) return;
    const t = Date.now();
    const before = data;
    const e = breastFinish(runs.breast, t, entryId(t, data.entries), data.cur);
    haptic('success');
    setData((d) => addEntry(setRuns(d, d.cur, { ...d.runs[d.cur], breast: undefined }), e, t));
    setNow(t);
    setToast({ msg: `모유 ${durText((e.l ?? 0) + (e.r ?? 0), true)} 기록했어요`, undo: before });
  };
  const cancelRun = (k: 'breast' | 'sleep') => {
    if (!tapOk()) return;
    const before = data;
    haptic('tickWeak');
    setData((d) => setRuns(d, d.cur, { ...d.runs[d.cur], [k]: undefined }));
    setToast({ msg: k === 'breast' ? '수유 타이머를 껐어요(기록 안 함)' : '수면 타이머를 껐어요(기록 안 함)', undo: before });
  };
  const startSleep = () => {
    if (runs.sleep || !tapOk()) return;
    const t = Date.now();
    haptic('tickMedium');
    setData((d) => setRuns(d, d.cur, { ...d.runs[d.cur], sleep: { start: t } }));
    setNow(t);
  };
  const finishSleep = () => {
    if (!runs.sleep || !tapOk()) return;
    const t = Date.now();
    const before = data;
    const e = sleepFinish(runs.sleep, t, entryId(t, data.entries), data.cur);
    haptic('success');
    setData((d) => addEntry(setRuns(d, d.cur, { ...d.runs[d.cur], sleep: undefined }), e, t));
    setNow(t);
    setToast({ msg: `수면 ${durText((e.end ?? e.at) - e.at)} 기록했어요`, undo: before });
  };

  // ── 고치기 시트 ──
  const openNew = (kind: Kind) => {
    const t = Date.now();
    haptic('tickWeak');
    const ml = kind === 'pumped' ? data.prefs.pumpedMl : data.prefs.formulaMl;
    setNow(t);
    setSheet({ k: 'edit', draft: newDraft(kind, entryId(t, data.entries), t, ml), isNew: true });
  };
  const openEdit = (e: Entry) => {
    haptic('tickWeak');
    setSheet({ k: 'edit', draft: draftOf(e), isNew: false });
  };
  const setDraft = (patch: Partial<Draft>) => setSheet((s) => (s?.k === 'edit' ? { ...s, draft: { ...s.draft, ...patch }, error: undefined } : s));
  const saveDraft = () => {
    if (sheet?.k !== 'edit') return;
    const t = Date.now();
    const b = buildEntry(sheet.draft, sheet.draft.orig?.baby ?? data.cur, t);
    if (!b.ok) {
      haptic('error');
      setSheet({ ...sheet, error: b.error });
      return;
    }
    const before = data;
    const e = b.entry;
    haptic('success');
    setData((d) => {
      let n = sheet.isNew ? addEntry(d, e, t) : putEntry(d, e);
      if (e.kind === 'formula' && e.ml) n = { ...n, prefs: { ...n.prefs, formulaMl: e.ml } };
      if (e.kind === 'pumped' && e.ml) n = { ...n, prefs: { ...n.prefs, pumpedMl: e.ml } };
      return n;
    });
    setSheet(null);
    setNow(t);
    const where = dayDiff(t, e.at) === 0 ? '' : ` (${dayLabel(e.at, t)})`;
    setToast({ msg: sheet.isNew ? `${KIND_NAME[e.kind]} 기록했어요${where}` : '기록을 고쳤어요', undo: before });
  };
  const deleteDraft = () => {
    if (sheet?.k !== 'edit' || sheet.isNew) return;
    const before = data;
    const id = sheet.draft.id;
    haptic('tickMedium');
    setData((d) => dropEntry(d, id));
    setSheet(null);
    setToast({ msg: '기록을 지웠어요', undo: before });
  };

  const undo = () => {
    lastRec.current = { key: '', t: 0 };
    if (toast?.undo) {
      haptic('tickWeak');
      setData(toast.undo);
      setNow(Date.now());
    }
    setToast(null);
  };

  const doShare = async (copyOnly: boolean) => {
    if (busy) return;
    setBusy(true);
    const t = Date.now();
    const link = copyOnly ? '' : await appLink();
    const text = summaryText(data.entries, data.cur, name, t, runs, link);
    let r: 'shared' | 'copied' | 'failed';
    if (copyOnly) {
      try {
        await navigator.clipboard.writeText(text);
        r = 'copied';
      } catch {
        r = 'failed';
      }
    } else r = await sendText(text);
    setBusy(false);
    if (r !== 'failed') haptic('success');
    setSheet(null);
    setToast({ msg: r === 'shared' ? '공유창을 열었어요' : r === 'copied' ? '오늘 요약을 복사했어요' : '보내지 못했어요. 글을 길게 눌러 복사해 주세요' });
  };

  const pickBaby = (id: string) => {
    if (id === data.cur) return;
    haptic('tickWeak');
    setData((d) => ({ ...d, cur: id }));
    setNow(Date.now());
  };

  if (!loaded) return <div className="app page boot" aria-busy="true" />;

  const toastEl = toast && (
    <div className="toast" role="status">
      <span>{toast.msg}</span>
      {toast.undo && (
        <button type="button" className="toast-undo" onClick={undo}>
          되돌리기
        </button>
      )}
    </div>
  );

  // ── 시트들 ──
  const editSheet = sheet?.k === 'edit' && (
    <EditSheet
      draft={sheet.draft}
      isNew={sheet.isNew}
      error={sheet.error}
      now={now}
      onChange={setDraft}
      onClose={() => setSheet(null)}
      onSave={saveDraft}
      onDelete={deleteDraft}
    />
  );

  const addSheet = (
    <BottomSheet open={sheet?.k === 'add'} onClose={() => setSheet(null)} header={<BottomSheet.Header>지난 시간으로 넣기</BottomSheet.Header>}>
      {sheet?.k === 'add' && (
        <div className="sheet">
          <p className="hint">깜빡한 기록을 나중에 넣어요. 무엇을 넣을까요?</p>
          <div className="pick-grid">
            {(['breast', 'formula', 'pumped', 'diaper', 'sleep', 'food', 'bath', 'memo'] as Kind[]).map((k) => (
              <button key={k} type="button" className={`pick tone-${kindTone(k)}`} onClick={() => openNew(k)}>
                <KindIcon kind={k} size={22} />
                <span>{KIND_NAME[k]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </BottomSheet>
  );

  const shareSheet = sheet?.k === 'share' && (
    <BottomSheet
      open
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>오늘 요약 보내기</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={busy} onClick={() => doShare(false)}>
          공유하기
        </BottomSheet.CTA>
      }
    >
      <div className="sheet">
        <pre className="share-preview" tabIndex={0} aria-label="보낼 글 미리 보기">
          {summaryText(data.entries, data.cur, name, now, runs)}
        </pre>
        <button type="button" className="text-btn" onClick={() => doShare(true)}>
          글만 복사하기
        </button>
      </div>
    </BottomSheet>
  );

  const babyEntryCount = data.entries.filter((e) => e.baby === data.cur).length;
  const clearSheet = (
    <BottomSheet
      open={sheet?.k === 'clear'}
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>{`${name} 기록을 모두 지울까요?`}</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA
          onClick={() => {
            const before = data;
            haptic('tickMedium');
            setData((d) => setRuns({ ...d, entries: d.entries.filter((e) => e.baby !== d.cur) }, d.cur, {}));
            setSheet(null);
            setToast({ msg: '기록을 모두 지웠어요', undo: before });
          }}
        >
          모두 지우기
        </BottomSheet.CTA>
      }
    >
      {sheet?.k === 'clear' && (
        <div className="sheet">
          <p>{`기록 ${babyEntryCount}개와 켜져 있는 타이머를 지워요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.`}</p>
        </div>
      )}
    </BottomSheet>
  );

  const rmBaby = sheet?.k === 'removeBaby' ? data.babies.find((b) => b.id === sheet.id) : null;
  const removeSheet = (
    <BottomSheet
      open={!!rmBaby}
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>{rmBaby ? `${rmBaby.name}을(를) 뺄까요?` : '아기 빼기'}</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA
          onClick={() => {
            if (!rmBaby) return;
            const before = data;
            haptic('tickMedium');
            setData((d) => removeBaby(d, rmBaby.id));
            setSheet(null);
            setToast({ msg: `${rmBaby.name}을(를) 뺐어요`, undo: before });
          }}
        >
          빼기
        </BottomSheet.CTA>
      }
    >
      {rmBaby && (
        <div className="sheet">
          <p>{`${rmBaby.name}의 기록 ${data.entries.filter((e) => e.baby === rmBaby.id).length}개도 함께 지워져요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.`}</p>
        </div>
      )}
    </BottomSheet>
  );

  const sheets = (
    <>
      {editSheet}
      {addSheet}
      {shareSheet}
      {clearSheet}
      {removeSheet}
    </>
  );

  const babyTabs = data.babies.length > 1 && (
    <div className="baby-tabs" role="tablist" aria-label="아기 고르기">
      {data.babies.map((b) => (
        <button key={b.id} type="button" role="tab" aria-selected={b.id === data.cur} className={b.id === data.cur ? 'on' : ''} onClick={() => pickBaby(b.id)}>
          {b.name}
          {data.runs[b.id] && <i className="run-dot" aria-label="타이머 켜짐" />}
        </button>
      ))}
    </div>
  );

  const today0 = dayStart(now);
  const timeline = (list: Entry[], day0: number) => (
    <ul className="tl">
      {list.map((e) => (
        <li key={e.id}>
          <button type="button" className="tl-row" onClick={() => openEdit(e)} aria-label={`${clock(e.at)} ${entryText(e)} 고치기`}>
            <span className="tl-time">{e.at < day0 ? dayLabel(e.at, now) : clock(e.at)}</span>
            <span className={`tl-icon tone-${kindTone(e.kind)}`}>
              <KindIcon kind={e.kind} size={20} />
            </span>
            <span className="tl-body">
              <b>{entryText(e)}</b>
              {entrySub(e, now, day0) && <small>{entrySub(e, now, day0)}</small>}
            </span>
            <span className="chev-r" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );

  const statTiles = (day0: number, day1: number) => {
    const s = statsFor(data.entries, data.cur, day0, day1, now, runs);
    return (
      <div className="tiles">
        <div className="tile tone-feed">
          <span>수유</span>
          <b>{s.feeds}회</b>
          <small>{s.breast ? `모유 ${s.breast} · ` : ''}{`분유·유축 ${s.formula + s.pumped}`}</small>
        </div>
        <div className="tile tone-feed">
          <span>분유·유축</span>
          <b>{s.ml}ml</b>
          <small>{s.breastMs ? `모유 ${durText(s.breastMs)}` : '모유는 시간으로'}</small>
        </div>
        <div className="tile tone-diaper">
          <span>기저귀</span>
          <b>{s.diapers}회</b>
          <small>{`소변 ${s.pee} · 대변 ${s.poo} · 둘 다 ${s.both}`}</small>
        </div>
        <div className="tile tone-sleep">
          <span>수면</span>
          <b>{durText(s.sleepMs)}</b>
          <small>{runs.sleep && dayDiff(now, day0) === 0 ? '자는 중 포함' : `${s.sleeps}번 잠듦`}</small>
        </div>
      </div>
    );
  };

  const foot = <p className="foot">{FOOT_NOTE}</p>;

  // ── 하루 기록 ──
  if (screen === 'day') {
    const d1 = addDays(viewDay, 1);
    const list = dayEntries(data.entries, data.cur, viewDay, d1);
    const isToday = dayDiff(now, viewDay) === 0;
    const oldest = addDays(now, -(DAYS_KEEP - 1));
    return (
      <div className="app page">
        <Bar title={`${name} 기록`} onBack={back} />
        {babyTabs}
        <div className="day-nav">
          <button type="button" className="icon-btn" aria-label="전날" disabled={viewDay <= oldest} onClick={() => setViewDay(addDays(viewDay, -1))}>
            <span className="chev-l" aria-hidden="true" />
          </button>
          <h2>
            {dateText(viewDay)}
            {dayDiff(now, viewDay) <= 2 && <small>{dayLabel(viewDay, now)}</small>}
          </h2>
          <button type="button" className="icon-btn" aria-label="다음 날" disabled={isToday} onClick={() => setViewDay(addDays(viewDay, 1))}>
            <span className="chev-r big" aria-hidden="true" />
          </button>
        </div>
        <section className="card">{statTiles(viewDay, d1)}</section>
        {list.length ? (
          <section className="card tl-card">{timeline(list, viewDay)}</section>
        ) : (
          <section className="empty">
            <MoonArt size={100} />
            <p>이날은 기록이 없어요.</p>
          </section>
        )}
        <div className="actions">
          <Button display="block" size="large" variant="weak" className="weak-btn" onClick={() => setSheet({ k: 'add' })}>
            지난 시간으로 넣기
          </Button>
        </div>
        {foot}
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 7일 ──
  if (screen === 'week') {
    const days = lastDays(data.entries, data.cur, now, 7, runs);
    const val = (s: (typeof days)[number]['stats']) => (weekMode === 'feeds' ? s.feeds : weekMode === 'ml' ? s.ml : weekMode === 'diapers' ? s.diapers : s.sleepMs);
    const label = (v: number) => (weekMode === 'sleep' ? durText(v) : weekMode === 'ml' ? `${v}ml` : `${v}회`);
    const max = Math.max(1, ...days.map((d) => val(d.stats)));
    return (
      <div className="app page">
        <Bar title={`${name} 7일 보기`} onBack={back} />
        {babyTabs}
        <section className="card week">
          <div className="seg">
            <SegmentedControl value={weekMode} onChange={(v: string) => setWeekMode(v as typeof weekMode)}>
              <SegmentedControl.Item value="feeds">수유</SegmentedControl.Item>
              <SegmentedControl.Item value="ml">ml</SegmentedControl.Item>
              <SegmentedControl.Item value="diapers">기저귀</SegmentedControl.Item>
              <SegmentedControl.Item value="sleep">수면</SegmentedControl.Item>
            </SegmentedControl>
          </div>
          <ul className="bars" aria-label="최근 7일">
            {days.map((d) => {
              const v = val(d.stats);
              const isToday = dayDiff(now, d.day) === 0;
              return (
                <li key={d.day} className={isToday ? 'today' : ''} aria-label={`${dateText(d.day)} ${label(v)}`}>
                  <span className="bar-val">{label(v)}</span>
                  <span className="bar-track">
                    <i style={{ height: `${Math.round((v / max) * 100)}%` }} />
                  </span>
                  <span className="bar-day">{isToday ? '오늘' : weekday(d.day)}</span>
                </li>
              );
            })}
          </ul>
          <p className="hint">{weekMode === 'sleep' ? '자정을 넘긴 잠은 날마다 나눠 더해요.' : weekMode === 'ml' ? '분유와 유축 수유를 더한 양이에요. 모유는 시간으로 기록해요.' : '그날 시작한 횟수를 세요.'}</p>
        </section>
        <div className="actions">
          <Button
            display="block"
            size="large"
            variant="weak"
            className="weak-btn"
            onClick={() => {
              setViewDay(dayStart(now));
              go('day');
            }}
          >
            날짜별 보기
          </Button>
        </div>
        {foot}
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 설정 ──
  if (screen === 'settings') {
    return (
      <div className="app page">
        <Bar title="아기·설정" onBack={back} />
        <section className="card">
          <h2>아기 이름</h2>
          <p className="hint">{`쌍둥이·형제는 ${MAX_BABIES}명까지 따로 기록해요. 이름은 이 휴대폰에만 저장돼요.`}</p>
          {data.babies.map((b, i) => (
            <div key={b.id} className="baby-row">
              <label className="name-wrap">
                <span className="sr">{`${i + 1}번째 아기 이름`}</span>
                <input
                  className="name-in"
                  value={b.name}
                  maxLength={NAME_MAX * 2}
                  placeholder="아기"
                  aria-label={`${i + 1}번째 아기 이름`}
                  onChange={(ev) => {
                    const v = cut(ev.target.value.replace(/[\r\n\t]+/g, ' '), NAME_MAX);
                    setData((d) => ({ ...d, babies: d.babies.map((x) => (x.id === b.id ? { ...x, name: v } : x)) }));
                  }}
                  onBlur={() => setData((d) => ({ ...d, babies: d.babies.map((x) => (x.id === b.id ? { ...x, name: cleanName(x.name) || '아기' } : x)) }))}
                />
              </label>
              {data.babies.length > 1 && (
                <button type="button" className="icon-btn" aria-label={`${b.name} 빼기`} onClick={() => setSheet({ k: 'removeBaby', id: b.id })}>
                  <CloseIcon />
                </button>
              )}
            </div>
          ))}
          {data.babies.length < MAX_BABIES && (
            <button
              type="button"
              className="add-btn"
              onClick={() => {
                haptic('tickWeak');
                setData((d) => addBaby(d, ''));
              }}
            >
              <PlusIcon /> 아기 더하기
            </button>
          )}
        </section>
        <section className="card">
          <h2>화면 밝기</h2>
          <div className="seg">
            <SegmentedControl value={data.prefs.theme} onChange={(v: string) => setData((d) => ({ ...d, prefs: { ...d.prefs, theme: v as Theme } }))}>
              <SegmentedControl.Item value="auto">자동</SegmentedControl.Item>
              <SegmentedControl.Item value="dark">어둡게</SegmentedControl.Item>
              <SegmentedControl.Item value="light">밝게</SegmentedControl.Item>
            </SegmentedControl>
          </div>
          <p className="hint">밤에 눈부시지 않게 '어둡게'로 고정할 수 있어요.</p>
        </section>
        <section className="card">
          <h2>저장</h2>
          <p className="hint">{`기록은 이 휴대폰에만 저장되고 서버로 보내지 않아요. 저장 공간을 지키려고 최근 ${DAYS_KEEP}일만 남겨요. 타이머는 시작 시각을 저장해서 앱을 닫아도 이어져요.`}</p>
          <button type="button" className="text-btn danger" onClick={() => setSheet({ k: 'clear' })}>
            {`${name} 기록 모두 지우기`}
          </button>
        </section>
        {foot}
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 홈 ──
  const lastFeed = lastOf(data.entries, data.cur, (e) => isFeed(e.kind));
  const lastDiaper = lastOf(data.entries, data.cur, (e) => e.kind === 'diaper');
  const lastSleep = lastOf(data.entries, data.cur, (e) => e.kind === 'sleep');
  const bt = runs.breast ? breastTimes(runs.breast, now) : null;
  const todayList = dayEntries(data.entries, data.cur, today0, addDays(now, 1));
  const feedTail = (e: Entry) => (e.kind === 'breast' ? (e.side ? SIDE_NAME[e.side] : '모유') : `${KIND_NAME[e.kind]} ${e.ml ?? 0}ml`);

  const statusCard = (
    <section className="card status" aria-live="polite">
      {runs.breast && bt ? (
        <p className="status-main">
          지금 수유 중 <b>{durText(bt.total, true)}</b> <span className="paren">({SIDE_NAME[runs.breast.last]})</span>
        </p>
      ) : lastFeed ? (
        <p className="status-main">
          마지막 수유 <b>{agoText(lastFeed.at, now)}</b> <span className="paren">({feedTail(lastFeed)})</span>
        </p>
      ) : (
        <p className="status-main">아직 수유 기록이 없어요</p>
      )}
      {!runs.breast && lastFeed && <p className="status-sub">{`${dayDiff(now, lastFeed.at) ? `${dayLabel(lastFeed.at, now)} ` : ''}${clock(lastFeed.at)} 시작`}</p>}
      <div className="status-chips">
        <span className="chip tone-diaper">{lastDiaper ? `기저귀 ${agoText(lastDiaper.at, now)}` : '기저귀 기록 없음'}</span>
        <span className="chip tone-sleep">
          {runs.sleep ? `잠든 지 ${durText(now - runs.sleep.start)}` : lastSleep?.end ? `깬 지 ${durText(now - lastSleep.end)}` : '수면 기록 없음'}
        </span>
      </div>
    </section>
  );

  const breastCard = runs.breast && bt && (
    <div className="run-card tone-feed" role="group" aria-label="모유 타이머">
      <div className="run-head">
        <span>{`모유 수유 중 · ${clock(runs.breast.start)} 시작`}</span>
        <b className="run-clock">{stopwatch(bt.total)}</b>
      </div>
      <div className="side-row">
        {(['L', 'R'] as Side[]).map((sd) => {
          const on = runs.breast?.cur === sd;
          return (
            <button key={sd} type="button" className={`side-btn ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => startBreast(sd)}>
              <span>{SIDE_NAME[sd]}</span>
              <b>{stopwatch(sd === 'L' ? bt.l : bt.r)}</b>
              <small>{on ? '재는 중 · 누르면 멈춤' : runs.breast?.cur ? '누르면 바꿈' : '누르면 이어서'}</small>
            </button>
          );
        })}
      </div>
      <div className="run-actions">
        <button type="button" className="text-btn" onClick={() => cancelRun('breast')}>
          취소
        </button>
        <button type="button" className="main-btn" onClick={finishBreast}>
          수유 끝
        </button>
      </div>
    </div>
  );

  const sleepCard = runs.sleep && (
    <div className="run-card tone-sleep" role="group" aria-label="수면 타이머">
      <div className="run-head">
        <span>{`자는 중 · ${dayDiff(now, runs.sleep.start) ? `${dayLabel(runs.sleep.start, now)} ` : ''}${clock(runs.sleep.start)}부터`}</span>
        <b className="run-clock">{stopwatch(now - runs.sleep.start)}</b>
      </div>
      {now - runs.sleep.start > 12 * HOUR && <p className="hint">타이머가 오래 켜져 있어요. 끝낸 뒤 기록을 눌러 깬 시각을 고칠 수 있어요.</p>}
      <div className="run-actions">
        <button type="button" className="text-btn" onClick={() => cancelRun('sleep')}>
          취소
        </button>
        <button type="button" className="main-btn" onClick={finishSleep}>
          깼어요
        </button>
      </div>
    </div>
  );


  return (
    <div className="app page home">
      <header className="top">
        <h1>{`${name}의 하루`}</h1>
        <div className="top-actions">
          <button type="button" className="icon-btn" aria-label="7일 보기" onClick={() => go('week')}>
            <ChartIcon />
          </button>
          <button type="button" className="icon-btn" aria-label="아기·설정" onClick={() => go('settings')}>
            <GearIcon />
          </button>
        </div>
      </header>
      {babyTabs}
      {statusCard}

      <section className="group" aria-label="수유">
        <h2 className="group-title">수유</h2>
        {breastCard || (
          <div className="grid2">
            <BigBtn kind="breast" label="모유 왼쪽" onClick={() => startBreast('L')} sub="타이머 시작" />
            <BigBtn kind="breast" label="모유 오른쪽" onClick={() => startBreast('R')} sub="타이머 시작" />
          </div>
        )}
        <div className="grid2">
          <BigBtn kind="formula" label="분유" onClick={() => openNew('formula')} sub={`${data.prefs.formulaMl}ml`} />
          <BigBtn kind="pumped" label="유축 수유" onClick={() => openNew('pumped')} sub={`${data.prefs.pumpedMl}ml`} />
        </div>
      </section>

      <section className="group" aria-label="기저귀">
        <h2 className="group-title">기저귀 <small>누르면 바로 기록</small></h2>
        <div className="grid3">
          {DIAPERS.map((dp: Diaper) => (
            <button key={dp} type="button" className="mid-btn tone-diaper" onClick={() => record({ kind: 'diaper', diaper: dp }, `기저귀 ${DIAPER_NAME[dp]} 기록했어요`)}>
              {DIAPER_NAME[dp]}
            </button>
          ))}
        </div>
      </section>

      <section className="group" aria-label="수면">
        <h2 className="group-title">수면</h2>
        {sleepCard || <div className="grid1"><BigBtn kind="sleep" label="잠들었어요" onClick={startSleep} sub="타이머 시작" /></div>}
      </section>

      <section className="group" aria-label="그 밖에">
        <h2 className="group-title">그 밖에</h2>
        <div className="grid3">
          <button type="button" className="mid-btn tone-etc" onClick={() => record({ kind: 'food' }, '이유식 기록했어요')}>
            <KindIcon kind="food" size={20} /> 이유식
          </button>
          <button type="button" className="mid-btn tone-etc" onClick={() => record({ kind: 'bath' }, '목욕 기록했어요')}>
            <KindIcon kind="bath" size={20} /> 목욕
          </button>
          <button type="button" className="mid-btn tone-etc" onClick={() => openNew('memo')}>
            <KindIcon kind="memo" size={20} /> 메모
          </button>
        </div>
      </section>

      <section className="card today">
        <div className="card-head">
          <h2>오늘 합계</h2>
          <button type="button" className="pill-btn" onClick={() => go('week')}>
            7일 보기
          </button>
        </div>
        {statTiles(today0, addDays(now, 1))}
        <Button display="block" size="large" className="share-btn" onClick={() => setSheet({ k: 'share' })}>
          <span className="btn-in">
            <ShareIcon /> 오늘 요약 보내기
          </span>
        </Button>
      </section>

      <section className="card tl-card" aria-label="오늘 기록">
        <div className="card-head">
          <h2>오늘 기록</h2>
          <button
            type="button"
            className="pill-btn"
            onClick={() => {
              setViewDay(today0);
              go('day');
            }}
          >
            날짜별 보기
          </button>
        </div>
        {todayList.length ? (
          timeline(todayList.slice(0, 12), today0)
        ) : (
          <div className="tl-empty">
            <MoonArt size={96} />
            <p>위 버튼을 누르면 여기에 시간 순서로 쌓여요. 기록을 누르면 고치거나 지울 수 있어요.</p>
          </div>
        )}
        {todayList.length > 12 && (
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              setViewDay(today0);
              go('day');
            }}
          >
            {`오늘 기록 모두 보기 (${todayList.length}개)`}
          </button>
        )}
        <button type="button" className="add-btn" onClick={() => setSheet({ k: 'add' })}>
          <PlusIcon /> 지난 시간으로 넣기
        </button>
      </section>
      {foot}
      {sheets}
      {toastEl}
    </div>
  );
}

function BigBtn({ kind, label, onClick, sub }: { kind: Kind; label: string; onClick: () => void; sub?: string }) {
  return (
    <button type="button" className={`big-btn tone-${kindTone(kind)}`} onClick={onClick}>
      <KindIcon kind={kind} size={26} />
      <span className="big-label">{label}</span>
      {sub && <small>{sub}</small>}
    </button>
  );
}

// ── 기록 고치기 / 새로 넣기 시트 ──
function EditSheet({
  draft,
  isNew,
  error,
  now,
  onChange,
  onClose,
  onSave,
  onDelete,
}: {
  draft: Draft;
  isNew: boolean;
  error?: string;
  now: number;
  onChange: (p: Partial<Draft>) => void;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
}) {
  const k = draft.kind;
  const dayOpts = [0, 1, 2].map((n) => addDays(now, -n));
  if (!dayOpts.includes(draft.day)) dayOpts.push(draft.day);
  const step = (field: 'ml' | 'lMin' | 'rMin', by: number, max: number) => {
    const v = Number(draft[field]) || 0;
    onChange({ [field]: String(Math.max(0, Math.min(max, v + by))) });
  };
  const title = `${KIND_NAME[k]} ${isNew ? '넣기' : '고치기'}`;
  return (
    <BottomSheet
      open
      onClose={onClose}
      header={<BottomSheet.Header>{title}</BottomSheet.Header>}
      cta={<BottomSheet.CTA onClick={onSave}>{isNew ? '기록하기' : '고친 내용 저장'}</BottomSheet.CTA>}
    >
      <div className="sheet edit">
        {(k === 'formula' || k === 'pumped') && (
          <>
            <p className="field-label" id="ml-label">
              양
            </p>
            <div className="stepper" role="group" aria-labelledby="ml-label">
              <button type="button" aria-label="10ml 줄이기" onClick={() => step('ml', -10, 999)}>
                −
              </button>
              <label className="num-wrap">
                <input inputMode="numeric" aria-label="ml" value={draft.ml} onChange={(e) => onChange({ ml: digits(e.target.value) })} />
                <em>ml</em>
              </label>
              <button type="button" aria-label="10ml 늘리기" onClick={() => step('ml', 10, 999)}>
                +
              </button>
            </div>
            <div className="quick" aria-label="빠른 입력">
              {[60, 80, 100, 120, 150, 180].map((n) => (
                <button key={n} type="button" className={`chip-btn ${draft.ml === String(n) ? 'on' : ''}`} aria-pressed={draft.ml === String(n)} onClick={() => onChange({ ml: String(n) })}>
                  {n}
                </button>
              ))}
            </div>
          </>
        )}
        {k === 'breast' && (
          <>
            <div className="two">
              {(['lMin', 'rMin'] as const).map((f) => (
                <div key={f} className="min-field">
                  <p className="field-label">{f === 'lMin' ? '왼쪽' : '오른쪽'}</p>
                  <div className="stepper small" role="group" aria-label={`${f === 'lMin' ? '왼쪽' : '오른쪽'} 분`}>
                    <button type="button" aria-label={`${f === 'lMin' ? '왼쪽' : '오른쪽'} 1분 줄이기`} onClick={() => step(f, -1, 180)}>
                      −
                    </button>
                    <label className="num-wrap">
                      <input inputMode="numeric" aria-label={`${f === 'lMin' ? '왼쪽' : '오른쪽'} 분`} value={draft[f]} onChange={(e) => onChange({ [f]: digits(e.target.value) })} />
                      <em>분</em>
                    </label>
                    <button type="button" aria-label={`${f === 'lMin' ? '왼쪽' : '오른쪽'} 1분 늘리기`} onClick={() => step(f, 1, 180)}>
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {Number(draft.lMin) > 0 && Number(draft.rMin) > 0 && (
              <>
                <p className="field-label">마지막에 먹은 쪽</p>
                <div className="choice2" role="radiogroup" aria-label="마지막에 먹은 쪽">
                  {(['L', 'R'] as Side[]).map((sd) => (
                    <button key={sd} type="button" role="radio" aria-checked={draft.side === sd} className={draft.side === sd ? 'on' : ''} onClick={() => onChange({ side: sd })}>
                      {SIDE_NAME[sd]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {k === 'diaper' && (
          <div className="choice3" role="radiogroup" aria-label="기저귀">
            {DIAPERS.map((dp) => (
              <button key={dp} type="button" role="radio" aria-checked={draft.diaper === dp} className={draft.diaper === dp ? 'on' : ''} onClick={() => onChange({ diaper: dp })}>
                {DIAPER_NAME[dp]}
              </button>
            ))}
          </div>
        )}

        <p className="field-label">{k === 'sleep' ? '잠든 날' : '날짜'}</p>
        <div className="quick" role="radiogroup" aria-label="날짜">
          {dayOpts.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={draft.day === d} className={`chip-btn ${draft.day === d ? 'on' : ''}`} onClick={() => onChange({ day: d })}>
              {dayLabel(d, now)}
            </button>
          ))}
        </div>
        <div className={k === 'sleep' ? 'two' : ''}>
          <label className="time-field">
            <span className="field-label">{k === 'sleep' ? '잠든 시각' : k === 'breast' ? '시작 시각' : '시각'}</span>
            <input type="time" value={draft.time} onChange={(e) => onChange({ time: e.target.value })} />
          </label>
          {k === 'sleep' && (
            <label className="time-field">
              <span className="field-label">깬 시각</span>
              <input type="time" value={draft.endTime} onChange={(e) => onChange({ endTime: e.target.value })} />
            </label>
          )}
        </div>
        {k === 'sleep' && <p className="hint">깬 시각이 잠든 시각보다 이르면 다음 날 아침으로 계산해요.</p>}

        <label className="note-field">
          <span className="field-label">{k === 'memo' ? '메모' : '메모 (선택)'}</span>
          <textarea rows={2} maxLength={120} value={draft.note} placeholder={k === 'food' ? '예: 쌀미음 반 그릇' : k === 'memo' ? '예: 오늘 처음 뒤집었어요' : ''} onChange={(e) => onChange({ note: cut(e.target.value, 60) })} />
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        {!isNew && (
          <button type="button" className="text-btn danger" onClick={onDelete}>
            이 기록 지우기
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
