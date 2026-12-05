import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Badge, BottomSheet, Button, ColorSchemeArea, ProgressBar, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import {
  AUTHOR_MAX,
  BOOKS_MAX,
  GOAL_CHIPS,
  GOAL_MAX,
  GOAL_MIN,
  MEMO_MAX,
  MINUTE_CHIPS,
  PAGE_CHIPS,
  TITLE_MAX,
  checkBook,
  dayTotals,
  finishBook,
  finishedIn,
  focusYear,
  heatLevel,
  makeBook,
  makeLog,
  minutesOf,
  monthSummary,
  newId,
  paceLine,
  paceOf,
  pagesDone,
  planYear,
  progressOf,
  reopenBook,
  shareMessage,
  shareYears,
  streakLine,
  streakOf,
  toInt,
  yearStats,
  type Book,
  type BookInput,
  type LogInput,
  type Status,
  type Unit,
} from './lib/reading';
import { WEEK, kstDay, lastDays, monthGrid, monthKey, msToMidnight, prettyDay, shiftMonth, weekdayOf, yearOf } from './lib/dates';
import { BACKUP_KEY, STORE_KEY, emptyData, restore, serialize, type Data } from './lib/store';
import { drawShareCard } from './lib/shareCard';
import { useBackNav } from './lib/backNav';
import { haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { ShelfArt, Spine } from './Art';

type Screen = { s: 'home' } | { s: 'calendar' } | { s: 'library' } | { s: 'book'; id: string } | { s: 'share' };
type Sheet = null | { k: 'log'; id: string } | { k: 'add' } | { k: 'edit'; id: string } | { k: 'finish'; id: string; ended?: boolean } | { k: 'goal' } | { k: 'delete'; id: string } | { k: 'reset' };
type Toast = { msg: string; undo?: Data };
type LibTab = 'reading' | 'done' | 'paused';

const emptyForm = (): BookInput => ({ title: '', author: '', pages: '', startPage: '' });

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
  // ColorSchemeArea는 TDS 색 변수를 자기 div에만 넣는다. 바텀시트는 body에 그려지므로 같은 변수를 html에도 복사한다.
  useLayoutEffect(() => {
    const area = box.current?.firstElementChild as HTMLElement | null;
    if (!area) return;
    const root = document.documentElement.style;
    for (const name of Array.from(area.style)) if (name.startsWith('--')) root.setProperty(name, area.style.getPropertyValue(name));
    // 입력칸에 커서가 있을 때의 강조색(토스 파랑)을 앱 색(버건디/산호)으로
    const accent = dark ? '#f0a08f' : '#9a3b2e';
    for (const st of [area.style, root]) st.setProperty('--adaptiveBlue500', accent);
  }, [dark]);
  return (
    <div ref={box}>
      <ColorSchemeArea theme={dark ? 'dark' : 'light'}>
        <Main dark={dark} />
      </ColorSchemeArea>
    </div>
  );
}

function Stars({ value, onChange, label = '별점' }: { value: number | null; onChange?: (n: number | null) => void; label?: string }) {
  if (!onChange)
    return (
      <span className="stars-ro" role="img" aria-label={value ? `별점 5점 중 ${value}점` : '별점 없음'}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= (value ?? 0) ? 'on' : ''} aria-hidden="true">
            ★
          </span>
        ))}
      </span>
    );
  return (
    <div className="stars" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n}점`}
          className={n <= (value ?? 0) ? 'on' : ''}
          onClick={() => {
            haptic('tickWeak');
            onChange(value === n ? null : n);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

function Chev() {
  return <span className="chev-r" aria-hidden="true" />;
}

function fmtMinutes(m: number): string {
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}시간 ${m % 60}분` : `${h}시간`;
}

function amountText(pages: number, minutes: number): string {
  return [pages ? `${pages.toLocaleString('ko-KR')}쪽` : '', minutes ? fmtMinutes(minutes) : ''].filter(Boolean).join(' · ');
}

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stack, setStack] = useState<Screen[]>([{ s: 'home' }]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [intro, setIntro] = useState(0);
  const [form, setForm] = useState<BookInput>(emptyForm);
  const [formErr, setFormErr] = useState('');
  const [goalDraft, setGoalDraft] = useState(12);
  const [goalYear, setGoalYear] = useState(0);
  const [logUnit, setLogUnit] = useState<Unit>('pages');
  const [logText, setLogText] = useState('');
  const [logErr, setLogErr] = useState('');
  const [rating, setRating] = useState<number | null>(null);
  const [memo, setMemo] = useState('');
  const [libTab, setLibTab] = useState<LibTab>('reading');
  const [month, setMonth] = useState('');
  const [pickDay, setPickDay] = useState('');
  const [shareYear, setShareYear] = useState(0);
  const [shareImg, setShareImg] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState('');
  const today = kstDay(now);
  const screen = stack[stack.length - 1];

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      const r = restore(raw);
      // 읽지 못한 원본은 덮어쓰기 전에 따로 보관한다
      if (r.keep) void saveItem(BACKUP_KEY, r.keep);
      setData(r.data);
      setLogUnit(r.data.unit);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (loaded) void saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);

  // 자정이 지나면 오늘·연속 일수를 새로 계산(켜 둔 채로 있어도, 앱으로 돌아와도)
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = window.setTimeout(tick, msToMidnight(now) + 500);
    const iv = window.setInterval(tick, 60_000);
    const vis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [now]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!fresh) return;
    const t = window.setTimeout(() => setFresh(''), 1600);
    return () => window.clearTimeout(t);
  }, [fresh]);

  const { books, logs, goals } = data;
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const streak = useMemo(() => streakOf(logs, today), [logs, today]);
  const totals = useMemo(() => dayTotals(logs), [logs]);
  const fy = focusYear(today, goals);
  const pace = paceOf(books, logs, goals, today, fy);
  const reading = books.filter((b) => b.status === 'reading').sort((a, b) => lastTouch(b) - lastTouch(a));
  const thisYearDone = finishedIn(books, Math.min(fy, yearOf(today)));
  function lastTouch(b: Book): number {
    let t = 0;
    for (const l of logs) if (l.bookId === b.id && l.at > t) t = l.at;
    return t || Date.parse(b.added);
  }

  const onboarding = loaded && !data.onboarded;

  const go = (s: Screen) => {
    setStack((st) => [...st, s]);
    window.scrollTo(0, 0);
  };
  const back = () => {
    setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
    window.scrollTo(0, 0);
  };

  useBackNav(!!sheet || stack.length > 1 || (onboarding && intro > 0), () => {
    if (sheet) {
      setSheet(null);
      return stack.length > 1 || (onboarding && intro > 0);
    }
    if (onboarding && intro > 0) {
      setIntro((i) => i - 1);
      return intro - 1 > 0;
    }
    back();
    return stack.length > 2;
  });

  // ── 책 ──
  const openAdd = () => {
    setForm(emptyForm());
    setFormErr('');
    setSheet({ k: 'add' });
  };
  const addBook = (fromIntro = false) => {
    if (books.length >= BOOKS_MAX) return setFormErr(`책은 ${BOOKS_MAX}권까지 넣을 수 있어요`);
    const c = checkBook(form, books);
    if (!c.ok) return setFormErr(c.error);
    const b = makeBook(c, newId('b', Date.now(), Math.random()), today);
    haptic('success');
    setData((d) => ({ ...d, books: [...d.books, b], onboarded: true }));
    setSheet(null);
    if (!fromIntro) setToast({ msg: `'${b.title}'을 읽는 중에 넣었어요` });
    window.scrollTo(0, 0);
  };
  const openEdit = (b: Book) => {
    setForm({ title: b.title, author: b.author, pages: b.pages ? String(b.pages) : '', startPage: b.startPage ? String(b.startPage) : '' });
    setFormErr('');
    setSheet({ k: 'edit', id: b.id });
  };
  const saveEdit = (id: string) => {
    const c = checkBook(form, books, id);
    if (!c.ok) return setFormErr(c.error);
    haptic('tickWeak');
    setData((d) => ({ ...d, books: d.books.map((b) => (b.id === id ? { ...b, title: c.title, author: c.author, pages: c.pages, startPage: c.startPage } : b)) }));
    setSheet(null);
    setToast({ msg: '책 정보를 고쳤어요' });
  };
  const setStatus = (id: string, status: Status) => {
    const before = data;
    haptic('tickWeak');
    setData((d) => ({ ...d, books: d.books.map((b) => (b.id === id ? (status === 'reading' && b.status === 'done' ? reopenBook(b) : { ...b, status }) : b)) }));
    setToast({ msg: status === 'paused' ? '잠시 덮어 뒀어요. 서재에서 다시 펼 수 있어요' : '다시 읽는 중으로 옮겼어요', undo: before });
  };
  const deleteBook = (id: string) => {
    const before = data;
    const b = byId.get(id);
    setData((d) => ({ ...d, books: d.books.filter((x) => x.id !== id), logs: d.logs.filter((l) => l.bookId !== id) }));
    setSheet(null);
    if (screen.s === 'book') back();
    setToast({ msg: `'${b?.title ?? '책'}'을 지웠어요`, undo: before });
  };

  // ── 기록 ──
  const openLog = (b: Book) => {
    setLogText('');
    setLogErr('');
    setSheet({ k: 'log', id: b.id });
  };
  const doLog = (b: Book, inp: LogInput) => {
    const r = makeLog(b, logs, inp, today, Date.now(), newId('l', Date.now(), Math.random()));
    if (!r.ok) {
      haptic('error');
      return setLogErr(r.error);
    }
    const before = data;
    const firstToday = !streak.today;
    haptic('success');
    setData((d) => ({ ...d, logs: [...d.logs, r.log], unit: inp.kind === 'minutes' ? 'minutes' : 'pages' }));
    if (r.reachedEnd) {
      setRating(null);
      setMemo('');
      setSheet({ k: 'finish', id: b.id, ended: true });
      return;
    }
    setSheet(null);
    const amt = amountText(r.log.pages, r.log.minutes);
    const st = !firstToday ? '' : streak.current > 0 ? ` · ${streak.current + 1}일째 이어 읽기` : ' · 오늘 첫 기록';
    setToast({ msg: `${amt} 기록했어요${st}`, undo: before });
  };
  const submitLog = (b: Book) => {
    const t = logText.trim();
    if (!t) return setLogErr(logUnit === 'minutes' ? '읽은 시간을 적어 주세요' : b.pages ? '몇 쪽까지 읽었는지 적어 주세요' : '읽은 쪽 수를 적어 주세요');
    const n = toInt(t, 1, 99999);
    if (n === null) return setLogErr('숫자로 적어 주세요');
    doLog(b, logUnit === 'minutes' ? { kind: 'minutes', n } : b.pages ? { kind: 'toPage', n } : { kind: 'pages', n });
  };
  const deleteLog = (id: string) => {
    const before = data;
    haptic('tickWeak');
    setData((d) => ({ ...d, logs: d.logs.filter((l) => l.id !== id) }));
    setToast({ msg: '기록을 지웠어요', undo: before });
  };

  // ── 다 읽음 ──
  const openFinish = (b: Book) => {
    setRating(b.rating);
    setMemo(b.memo);
    setSheet({ k: 'finish', id: b.id });
  };
  const doFinish = (id: string) => {
    const b = byId.get(id);
    if (!b) return;
    const wasDone = b.status === 'done';
    const next = finishBook(b, rating, memo, today);
    setData((d) => ({ ...d, books: d.books.map((x) => (x.id === id ? next : x)), onboarded: true }));
    setSheet(null);
    if (wasDone) {
      haptic('tickWeak');
      setToast({ msg: '별점·메모를 고쳤어요' });
      return;
    }
    haptic('confetti');
    setFresh(id);
    const y = yearOf(next.finished!);
    const nth = finishedIn([...books.filter((x) => x.id !== id), next], y).length;
    const goal = goals[String(y)] ?? 0;
    setToast({ msg: goal && nth === goal ? `${y}년 목표 ${goal}권을 이뤘어요! 축하해요` : `${y}년 책장에 ${nth}번째 책을 꽂았어요` });
    if (screen.s !== 'home') setStack([{ s: 'home' }]);
    window.scrollTo(0, 0);
  };

  // ── 목표 ──
  const openGoal = (y: number) => {
    setGoalYear(y);
    setGoalDraft(goals[String(y)] ?? 12);
    setSheet({ k: 'goal' });
  };
  const saveGoal = () => {
    haptic('success');
    setData((d) => ({ ...d, goals: { ...d.goals, [String(goalYear)]: goalDraft } }));
    setSheet(null);
    setToast({ msg: `${goalYear}년 목표를 ${goalDraft}권으로 정했어요` });
  };

  // ── 공유 ──
  const years = shareYears(books);
  const openShare = () => {
    setShareYear(years.includes(yearOf(today)) ? yearOf(today) : (years[0] ?? yearOf(today)));
    setShareImg('');
    setShareNote('');
    go({ s: 'share' });
  };
  useEffect(() => {
    if (screen.s !== 'share' || !shareYear) return;
    let alive = true;
    const t = window.setTimeout(() => {
      try {
        const url = drawShareCard(finishedIn(books, shareYear), yearStats(books, logs, goals, shareYear));
        if (alive) setShareImg(url);
      } catch {
        if (alive) setShareNote('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.');
      }
    }, 40);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [screen.s, shareYear, books, logs, goals]);
  const doShare = async () => {
    if (!shareImg) return;
    setBusy(true);
    const r = await shareCard(shareImg, `my-bookshelf-${shareYear}.png`, shareMessage(yearStats(books, logs, goals, shareYear)));
    setBusy(false);
    if (r !== 'cancelled') haptic('success');
    setShareNote(
      {
        'saved-shared': '카드를 사진첩에 저장하고 공유창을 열었어요',
        saved: '카드를 사진첩에 저장했어요',
        'web-shared': '공유했어요',
        copied: '글을 복사했어요. 카드는 길게 눌러 저장해요',
        'show-image': '카드를 길게 눌러 저장해요',
        cancelled: '',
      }[r],
    );
  };

  const reset = () => {
    const before = data;
    setData({ ...emptyData(), onboarded: true });
    setSheet(null);
    setStack([{ s: 'home' }]);
    setToast({ msg: '기록을 모두 지웠어요', undo: before });
    window.scrollTo(0, 0);
  };

  const undo = () => {
    if (toast?.undo) {
      haptic('tickWeak');
      setData(toast.undo);
    }
    setToast(null);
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

  // ── 공통 시트 ──
  const bookForm = (autoFocus: boolean) => (
    <div className="sheet">
      <TextField variant="box" label="책 제목" labelOption="sustain" value={form.title} maxLength={TITLE_MAX} placeholder="예: 작별하지 않는다" autoFocus={autoFocus} onChange={(e) => (setForm({ ...form, title: e.target.value }), setFormErr(''))} />
      <TextField variant="box" label="지은이 (선택)" labelOption="sustain" value={form.author} maxLength={AUTHOR_MAX} placeholder="예: 한강" onChange={(e) => (setForm({ ...form, author: e.target.value }), setFormErr(''))} />
      <div className="row2">
        <TextField variant="box" label="전체 쪽수 (선택)" labelOption="sustain" inputMode="numeric" value={form.pages} maxLength={4} placeholder="예: 332" onChange={(e) => (setForm({ ...form, pages: e.target.value.replace(/\D/g, '') }), setFormErr(''))} />
        <TextField variant="box" label="이미 읽은 쪽" labelOption="sustain" inputMode="numeric" value={form.startPage} maxLength={4} placeholder="0" onChange={(e) => (setForm({ ...form, startPage: e.target.value.replace(/\D/g, '') }), setFormErr(''))} />
      </div>
      <p className="hint">쪽수를 적으면 진행률 막대가 생겨요. 몰라도 시간으로 기록할 수 있어요.</p>
      {formErr && (
        <p className="error" role="alert">
          {formErr}
        </p>
      )}
    </div>
  );

  const sheetBook = sheet && 'id' in sheet ? byId.get(sheet.id) : undefined;
  const sheets = (
    <>
      <BottomSheet open={sheet?.k === 'add'} onClose={() => setSheet(null)} header={<BottomSheet.Header>읽는 책 추가</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => addBook()}>추가하기</BottomSheet.CTA>}>
        {sheet?.k === 'add' && bookForm(false)}
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'edit'} onClose={() => setSheet(null)} header={<BottomSheet.Header>책 정보 고치기</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => sheet?.k === 'edit' && saveEdit(sheet.id)}>저장하기</BottomSheet.CTA>}>
        {sheet?.k === 'edit' && bookForm(false)}
      </BottomSheet>
      <BottomSheet
        open={sheet?.k === 'log' && !!sheetBook}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>오늘 얼마나 읽었나요?</BottomSheet.Header>}
        cta={sheetBook && <BottomSheet.CTA onClick={() => submitLog(sheetBook)}>기록하기</BottomSheet.CTA>}
      >
        {sheet?.k === 'log' && sheetBook && (
          <div className="sheet log-sheet">
            <p className="log-book">
              <Spine hue={sheetBook.hue} h={30} w={9} />
              <span>{sheetBook.title}</span>
            </p>
            <SegmentedControl
              value={logUnit}
              onChange={(v) => {
                setLogUnit(v as Unit);
                setLogText('');
                setLogErr('');
              }}
            >
              <SegmentedControl.Item value="pages">쪽수로</SegmentedControl.Item>
              <SegmentedControl.Item value="minutes">시간으로</SegmentedControl.Item>
            </SegmentedControl>
            <div className="quick" role="group" aria-label="빠른 기록">
              {(logUnit === 'pages' ? PAGE_CHIPS : MINUTE_CHIPS).map((n) => (
                <button key={n} type="button" className="quick-btn" onClick={() => doLog(sheetBook, logUnit === 'pages' ? { kind: 'pages', n } : { kind: 'minutes', n })}>
                  <b>+{n}</b>
                  {logUnit === 'pages' ? '쪽' : '분'}
                </button>
              ))}
            </div>
            <p className="hint">누르면 바로 기록돼요. 잘못 눌렀으면 '되돌리기'를 눌러요.</p>
            <TextField
              variant="box"
              label={logUnit === 'minutes' ? '직접 적기 (분)' : sheetBook.pages ? '몇 쪽까지 읽었나요?' : '직접 적기 (쪽)'}
              labelOption="sustain"
              inputMode="numeric"
              maxLength={4}
              value={logText}
              placeholder={logUnit === 'minutes' ? '예: 25' : sheetBook.pages ? `${Math.min(sheetBook.pages, pagesDone(sheetBook, logs) + 20)}` : '예: 15'}
              onChange={(e) => {
                setLogText(e.target.value.replace(/\D/g, ''));
                setLogErr('');
              }}
            />
            {logUnit === 'pages' && sheetBook.pages && (
              <p className="hint">
                지금 {pagesDone(sheetBook, logs)}쪽까지 읽었어요 · 전체 {sheetBook.pages}쪽
              </p>
            )}
            {logErr && (
              <p className="error" role="alert">
                {logErr}
              </p>
            )}
          </div>
        )}
      </BottomSheet>
      <BottomSheet
        open={sheet?.k === 'finish' && !!sheetBook}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>{sheet?.k === 'finish' && sheet.ended ? '마지막 쪽까지 읽었어요!' : sheetBook?.status === 'done' ? '별점·메모 고치기' : '다 읽었어요!'}</BottomSheet.Header>}
        cta={sheet?.k === 'finish' && <BottomSheet.CTA onClick={() => doFinish(sheet.id)}>{sheetBook?.status === 'done' ? '저장하기' : '책장에 꽂기'}</BottomSheet.CTA>}
      >
        {sheet?.k === 'finish' && sheetBook && (
          <div className="sheet">
            <p className="sub">
              <b className="ink">{sheetBook.title}</b>, 어땠나요? 별점과 한 줄 메모는 나만 봐요.
            </p>
            <Stars value={rating} onChange={setRating} />
            <TextField variant="box" label="한 줄 메모 (선택)" labelOption="sustain" value={memo} maxLength={MEMO_MAX} placeholder="예: 마지막 장에서 오래 멈췄다" onChange={(e) => setMemo(e.target.value)} />
            <p className="hint right">
              {[...memo].length}/{MEMO_MAX}
            </p>
          </div>
        )}
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'goal'} onClose={() => setSheet(null)} header={<BottomSheet.Header>{goalYear}년에 몇 권 읽을까요?</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={saveGoal}>{goalDraft}권으로 정하기</BottomSheet.CTA>}>
        {sheet?.k === 'goal' && (
          <div className="sheet">
            {today.slice(5, 7) === '12' && (
              <SegmentedControl value={String(goalYear)} onChange={(v) => (setGoalYear(Number(v)), setGoalDraft(goals[v] ?? 12))}>
                <SegmentedControl.Item value={String(yearOf(today))}>{`올해 ${yearOf(today)}`}</SegmentedControl.Item>
                <SegmentedControl.Item value={String(yearOf(today) + 1)}>{`새해 ${yearOf(today) + 1}`}</SegmentedControl.Item>
              </SegmentedControl>
            )}
            <GoalPicker value={goalDraft} onChange={setGoalDraft} />
          </div>
        )}
      </BottomSheet>
      <BottomSheet
        open={sheet?.k === 'delete' && !!sheetBook}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>이 책을 지울까요?</BottomSheet.Header>}
        cta={sheet?.k === 'delete' && <BottomSheet.CTA onClick={() => deleteBook(sheet.id)}>지우기</BottomSheet.CTA>}
      >
        {sheetBook && <p className="sheet sub">'{sheetBook.title}'과 이 책의 기록 {logs.filter((l) => l.bookId === sheetBook.id).length}개가 지워져요. 연속 일수도 바뀔 수 있어요.</p>}
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'reset'} onClose={() => setSheet(null)} header={<BottomSheet.Header>모든 기록을 지울까요?</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={reset}>모두 지우기</BottomSheet.CTA>}>
        <p className="sheet sub">책 {books.length}권, 기록 {logs.length}개, 목표가 모두 지워져요.</p>
      </BottomSheet>
    </>
  );

  // ── 첫 안내 ──
  if (onboarding) {
    const py = planYear(today);
    let body: ReactNode;
    if (intro === 0) {
      body = (
        <>
          <div className="hero-art">
            <ShelfArt />
            <h1 className="setup-title">{py}년, 책 읽는 한 해로</h1>
            <p className="sub">목표 권 수를 정하고, 읽은 만큼 톡 눌러 적어요. 다 읽은 책은 책장에 한 권씩 꽂혀요.</p>
          </div>
          <ul className="card points">
            <li>
              <b>두 번 눌러 기록</b>
              <span>책을 고르고 +20쪽, +30분처럼 누르면 끝</span>
            </li>
            <li>
              <b>이 속도면 몇 권?</b>
              <span>지금 속도로 12월까지 몇 권 읽을지 알려 줘요</span>
            </li>
            <li>
              <b>나의 책장 카드</b>
              <span>올해 읽은 책을 책장 그림으로 저장·공유해요</span>
            </li>
          </ul>
          <p className="foot">가입·검색 없이 바로 써요. 기록은 이 기기에만 저장돼요.</p>
          <div className="cta fixed">
            <Button display="block" size="xlarge" onClick={() => (setGoalDraft(goals[String(py)] ?? 12), setIntro(1))}>
              시작하기
            </Button>
          </div>
        </>
      );
    } else if (intro === 1) {
      body = (
        <>
          <header className="bar">
            <button className="icon-btn" onClick={() => setIntro(0)} aria-label="뒤로">
              <span aria-hidden="true" className="chev-l" />
            </button>
            <p className="step" aria-label="2단계 중 1단계">
              1 / 2
            </p>
          </header>
          <div className="pad">
            <h1 className="setup-title left">{py}년에 몇 권 읽을까요?</h1>
            <p className="sub">나중에 언제든 바꿀 수 있어요.</p>
          </div>
          <section className="card">
            <GoalPicker value={goalDraft} onChange={setGoalDraft} />
          </section>
          {py > yearOf(today) && <p className="foot">12월에 다 읽은 책은 {yearOf(today)}년 책장에 꽂히고, 1월 1일부터 새 목표를 세어요.</p>}
          <div className="cta fixed">
            <Button
              display="block"
              size="xlarge"
              onClick={() => {
                haptic('success');
                setData((d) => ({ ...d, goals: { ...d.goals, [String(py)]: goalDraft } }));
                setForm(emptyForm());
                setFormErr('');
                setIntro(2);
              }}
            >
              {goalDraft}권으로 정하기
            </Button>
          </div>
        </>
      );
    } else {
      body = (
        <>
          <header className="bar">
            <button className="icon-btn" onClick={() => setIntro(1)} aria-label="뒤로">
              <span aria-hidden="true" className="chev-l" />
            </button>
            <p className="step" aria-label="2단계 중 2단계">
              2 / 2
            </p>
          </header>
          <div className="pad">
            <h1 className="setup-title left">지금 읽는 책이 있나요?</h1>
            <p className="sub">제목만 적어도 돼요. 표지 검색 없이 빠르게 넣어요.</p>
          </div>
          <section className="card flat">{bookForm(false)}</section>
          <div className="cta fixed">
            <Button display="block" size="xlarge" onClick={() => addBook(true)}>
              이 책으로 시작하기
            </Button>
            <button type="button" className="text-btn" onClick={() => (haptic('tickWeak'), setData((d) => ({ ...d, onboarded: true })))}>
              나중에 넣을게요
            </button>
          </div>
        </>
      );
    }
    return (
      <div className="app page has-cta intro">
        {body}
        {toastEl}
      </div>
    );
  }

  // ── 화면들 ──
  const bar = (title: string, right?: ReactNode) => (
    <header className="bar">
      <button className="icon-btn" onClick={back} aria-label="뒤로">
        <span aria-hidden="true" className="chev-l" />
      </button>
      <h1>{title}</h1>
      {right}
    </header>
  );

  const bookRow = (b: Book, extra?: ReactNode) => {
    const p = progressOf(b, logs);
    return (
      <li key={b.id}>
        <button type="button" className="book-row" onClick={() => go({ s: 'book', id: b.id })}>
          <Spine hue={b.hue} h={44} w={12} />
          <span className="book-row-main">
            <span className="book-title">{b.title}</span>
            <span className="book-meta">
              {b.status === 'done' ? (
                <>
                  {b.finished && prettyDay(b.finished)} {b.rating && <Stars value={b.rating} />}
                </>
              ) : p !== null ? (
                `${pagesDone(b, logs)} / ${b.pages}쪽 · ${Math.round(p * 100)}%`
              ) : (
                [b.author, amountText(pagesDone(b, logs), minutesOf(b, logs))].filter(Boolean).join(' · ') || '아직 기록 없음'
              )}
            </span>
            {b.status === 'done' && b.memo && <span className="book-memo">“{b.memo}”</span>}
            {extra}
          </span>
          <Chev />
        </button>
      </li>
    );
  };

  let body: ReactNode;
  if (screen.s === 'book') {
    const b = byId.get(screen.id);
    if (!b) {
      body = (
        <>
          {bar('책')}
          <div className="empty">지워진 책이에요.</div>
        </>
      );
    } else {
      const p = progressOf(b, logs);
      const mine = logs.filter((l) => l.bookId === b.id).sort((x, y) => (x.day === y.day ? y.at - x.at : x.day < y.day ? 1 : -1));
      const days = new Set(mine.map((l) => l.day)).size;
      const mins = minutesOf(b, logs);
      body = (
        <>
          {bar(b.status === 'done' ? '다 읽은 책' : b.status === 'paused' ? '덮어 둔 책' : '읽는 중')}
          <section className="card book-hero">
            <div className="book-hero-head">
              <Spine hue={b.hue} h={86} w={22} />
              <div>
                <h2 className="book-hero-title">{b.title}</h2>
                {b.author && <p className="sub">{b.author}</p>}
                {b.status === 'done' && (
                  <p className="done-line">
                    {b.finished && `${prettyDay(b.finished)} 다 읽음`} {b.rating && <Stars value={b.rating} />}
                  </p>
                )}
              </div>
            </div>
            {b.status === 'done' && b.memo && <p className="memo-box">“{b.memo}”</p>}
            {b.status !== 'done' && p !== null && (
              <>
                <ProgressBar progress={p} size="normal" color="var(--accent)" animate />
                <p className="prog">
                  <b>{Math.round(p * 100)}%</b> <span>· {b.pages}쪽 중 {pagesDone(b, logs)}쪽</span>
                </p>
              </>
            )}
            <div className="mini-stats">
              <span>
                <b>{days}</b>일 읽음
              </span>
              <span>
                <b>{pagesDone(b, logs) - b.startPage}</b>쪽 기록
              </span>
              <span>
                <b>{mins ? fmtMinutes(mins) : '0분'}</b>읽은 시간
              </span>
            </div>
            {b.status === 'reading' && (
              <div className="row2">
                <Button className="weak-btn" display="block" size="large" variant="weak" onClick={() => openFinish(b)}>
                  다 읽었어요
                </Button>
                <Button display="block" size="large" onClick={() => openLog(b)}>
                  오늘 기록
                </Button>
              </div>
            )}
            {b.status === 'paused' && (
              <Button display="block" size="large" onClick={() => setStatus(b.id, 'reading')}>
                다시 펼치기
              </Button>
            )}
            {b.status === 'done' && (
              <Button className="weak-btn" display="block" size="large" variant="weak" onClick={() => openFinish(b)}>
                별점·메모 고치기
              </Button>
            )}
          </section>
          <h3 className="sec-head">읽은 기록</h3>
          {mine.length === 0 ? (
            <div className="empty small">아직 기록이 없어요. '오늘 기록'을 눌러 첫 기록을 남겨요.</div>
          ) : (
            <ul className="list rows logs">
              {mine.slice(0, 60).map((l) => (
                <li key={l.id} className="log-row">
                  <span className="log-day">{prettyDay(l.day)}</span>
                  <span className="log-amt">{amountText(l.pages, l.minutes)}</span>
                  <button type="button" className="icon-btn del" aria-label={`${prettyDay(l.day)} ${amountText(l.pages, l.minutes)} 기록 지우기`} onClick={() => deleteLog(l.id)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M7 7l10 10M17 7L7 17" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {mine.length > 60 && <p className="hint center">최근 60개만 보여요</p>}
          <div className="links">
            <button type="button" className="text-btn" onClick={() => openEdit(b)}>
              책 정보 고치기
            </button>
            {b.status === 'reading' && (
              <button type="button" className="text-btn" onClick={() => setStatus(b.id, 'paused')}>
                잠시 덮어 두기
              </button>
            )}
            {b.status === 'done' && (
              <button type="button" className="text-btn" onClick={() => setStatus(b.id, 'reading')}>
                다시 읽는 중으로
              </button>
            )}
            <button type="button" className="text-btn danger" onClick={() => setSheet({ k: 'delete', id: b.id })}>
              지우기
            </button>
          </div>
        </>
      );
    }
  } else if (screen.s === 'library') {
    const list = books.filter((b) => b.status === libTab);
    const counts = { reading: 0, done: 0, paused: 0 } as Record<LibTab, number>;
    for (const b of books) counts[b.status]++;
    const doneYears = libTab === 'done' ? [...new Set(list.map((b) => yearOf(b.finished ?? b.added)))].sort((a, b) => b - a) : [];
    body = (
      <>
        {bar('서재')}
        <div className="filter">
          <SegmentedControl value={libTab} onChange={(v) => setLibTab(v as LibTab)}>
            <SegmentedControl.Item value="reading">{`읽는 중 ${counts.reading}`}</SegmentedControl.Item>
            <SegmentedControl.Item value="done">{`다 읽음 ${counts.done}`}</SegmentedControl.Item>
            <SegmentedControl.Item value="paused">{`덮어 둠 ${counts.paused}`}</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        {list.length === 0 ? (
          <div className="empty">{libTab === 'reading' ? '읽는 중인 책이 없어요.' : libTab === 'done' ? '다 읽은 책이 아직 없어요. 마지막 쪽까지 가 봐요!' : '잠시 덮어 둔 책이 없어요.'}</div>
        ) : libTab === 'done' ? (
          doneYears.map((y) => (
            <section key={y}>
              <h3 className="sec-head">
                {y}년 <span>{list.filter((b) => yearOf(b.finished ?? b.added) === y).length}권</span>
              </h3>
              <ul className="list rows">{finishedIn(list, y).reverse().map((b) => bookRow(b))}</ul>
            </section>
          ))
        ) : (
          <ul className="list rows top-gap">{list.map((b) => bookRow(b))}</ul>
        )}
        <div className="links">
          <button type="button" className="text-btn" onClick={openAdd}>
            책 추가
          </button>
          {books.length + logs.length > 0 && (
            <button type="button" className="text-btn danger" onClick={() => setSheet({ k: 'reset' })}>
              모든 기록 지우기
            </button>
          )}
        </div>
        <p className="foot">기록은 이 기기에만 저장돼요. 토스 앱을 지우면 함께 지워질 수 있어요.</p>
      </>
    );
  } else if (screen.s === 'calendar') {
    const key = month || monthKey(today);
    const sel = pickDay && monthKey(pickDay) === key ? pickDay : monthKey(today) === key ? today : '';
    const sum = monthSummary(logs, books, key);
    const cells = monthGrid(key);
    const [yy, mm] = key.split('-').map(Number);
    const selLogs = sel ? logs.filter((l) => l.day === sel).sort((a, b) => b.at - a.at) : [];
    const firstLog = logs.reduce((m, l) => (l.day < m ? l.day : m), today);
    body = (
      <>
        {bar('독서 달력')}
        <section className="card cal">
          <div className="cal-head">
            <button type="button" className="icon-btn" aria-label="이전 달" disabled={key <= monthKey(firstLog)} onClick={() => setMonth(shiftMonth(key, -1))}>
              <span className="chev-l" aria-hidden="true" />
            </button>
            <h2>
              {yy}년 {mm}월
            </h2>
            <button type="button" className="icon-btn" aria-label="다음 달" disabled={key >= monthKey(today)} onClick={() => setMonth(shiftMonth(key, 1))}>
              <span className="chev-r big" aria-hidden="true" />
            </button>
          </div>
          <div className="cal-grid" role="grid" aria-label={`${yy}년 ${mm}월 독서 달력`}>
            {WEEK.map((w, i) => (
              <span key={w} className={`cal-w${i === 0 ? ' sun' : ''}`} aria-hidden="true">
                {w}
              </span>
            ))}
            {cells.map((d, i) => {
              if (!d) return <span key={i} className="cal-c blank" />;
              const t = totals.get(d);
              const lv = heatLevel(t);
              const future = d > today;
              return (
                <button
                  key={d}
                  type="button"
                  className={`cal-c lv${lv}${d === today ? ' today' : ''}${d === sel ? ' sel' : ''}`}
                  disabled={future}
                  aria-label={`${prettyDay(d)}${t ? ` ${amountText(t.pages, t.minutes)} 읽음` : ' 기록 없음'}`}
                  aria-pressed={d === sel}
                  onClick={() => setPickDay(d)}
                >
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>
          <div className="legend" aria-hidden="true">
            <span>적게</span>
            <i className="lv1" />
            <i className="lv2" />
            <i className="lv3" />
            <span>많이</span>
          </div>
        </section>
        <section className="card month-sum" aria-label="이번 달 요약">
          <div>
            <b>{sum.days}</b>
            <span>읽은 날</span>
          </div>
          <div>
            <b>{sum.pages.toLocaleString('ko-KR')}</b>
            <span>쪽</span>
          </div>
          <div>
            <b>{sum.minutes.toLocaleString('ko-KR')}</b>
            <span>분</span>
          </div>
          <div>
            <b>{sum.finished}</b>
            <span>다 읽은 책</span>
          </div>
        </section>
        <p className="streak-note">
          지금 <b>{streak.current}일</b> 연속 · 최고 <b>{streak.best}일</b>
        </p>
        {sel && (
          <section className="day-detail">
            <h3 className="sec-head">{prettyDay(sel)}</h3>
            {selLogs.length === 0 ? (
              <div className="empty small">{sel === today ? '오늘은 아직 기록이 없어요.' : '이날은 기록이 없어요.'}</div>
            ) : (
              <ul className="list rows">
                {selLogs.map((l) => {
                  const b = byId.get(l.bookId);
                  return (
                    <li key={l.id} className="log-row">
                      {b && <Spine hue={b.hue} h={30} w={9} />}
                      <span className="log-day grow">{b?.title}</span>
                      <span className="log-amt">{amountText(l.pages, l.minutes)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </>
    );
  } else if (screen.s === 'share') {
    body = (
      <>
        {bar('나의 책장 카드')}
        {years.length === 0 ? (
          <div className="empty">
            <ShelfArt size={120} />
            <p>
              책을 한 권 다 읽으면
              <br />
              책장 카드를 만들 수 있어요.
            </p>
          </div>
        ) : (
          <>
            {years.length > 1 && (
              <div className="filter">
                <SegmentedControl value={String(shareYear)} onChange={(v) => (setShareYear(Number(v)), setShareImg(''), setShareNote(''))}>
                  {years.slice(0, 3).map((y) => (
                    <SegmentedControl.Item key={y} value={String(y)}>{`${y}년`}</SegmentedControl.Item>
                  ))}
                </SegmentedControl>
              </div>
            )}
            <div className="shot-wrap">{shareImg ? <img className="shot" src={shareImg} alt={`${shareYear}년 나의 책장 카드 미리보기`} /> : <div className="shot ph" aria-label="카드를 만드는 중" />}</div>
            <p className="hint center pad-x">카드에는 책 제목과 읽은 양만 들어가요. 이름은 들어가지 않아요.</p>
            {shareNote && (
              <p className="note" role="status">
                {shareNote}
              </p>
            )}
            <div className="cta fixed">
              <Button display="block" size="xlarge" disabled={!shareImg || busy} onClick={doShare}>
                {inToss() ? '사진첩에 저장하고 공유' : '카드 공유하기'}
              </Button>
            </div>
          </>
        )}
      </>
    );
  } else {
    // ── 홈 ──
    const goal = goals[String(fy)] ?? 0;
    const week = lastDays(today, 7);
    const shelf = thisYearDone.slice(-14);
    const todayAmt = (b: Book) => {
      let p = 0;
      let m = 0;
      for (const l of logs)
        if (l.bookId === b.id && l.day === today) {
          p += l.pages;
          m += l.minutes;
        }
      return amountText(p, m);
    };
    body = (
      <>
        <header className="top">
          <h1>독서 기록장</h1>
          <button type="button" className="text-btn" onClick={() => go({ s: 'library' })}>
            서재
          </button>
        </header>

        <section className="card hero" aria-label={`${fy}년 독서 목표`}>
          <p className="hero-kicker">{pace.kind === 'before' ? `${fy}년 새해 목표` : `${fy}년 독서 목표`}</p>
          {pace.kind === 'nogoal' ? (
            <>
              <p className="hero-big">
                {pace.finished}
                <small>권 읽음</small>
              </p>
              <p className="hero-line">{paceLine(pace)}</p>
              <Button display="block" size="large" onClick={() => openGoal(planYear(today))}>
                {planYear(today)}년 목표 정하기
              </Button>
            </>
          ) : pace.kind === 'before' ? (
            <>
              <p className="hero-big">
                {goal}
                <small>권 읽기</small>
                <span className="dday-pill">D-{pace.daysLeft}</span>
              </p>
              <p className="hero-line">{paceLine(pace)}</p>
              <p className="hero-sub">{thisYearDone.length ? `${yearOf(today)}년엔 지금까지 ${thisYearDone.length}권 읽었어요` : `12월에 다 읽은 책은 ${yearOf(today)}년 책장에 꽂혀요`}</p>
            </>
          ) : (
            <>
              <p className="hero-big">
                {pace.finished}
                <small> / {goal}권</small>
                {pace.kind === 'reached' && <span className="dday-pill gold">달성</span>}
              </p>
              <ProgressBar progress={Math.min(1, pace.finished / goal)} size="normal" color="var(--accent)" animate />
              <p className="hero-line">{paceLine(pace)}</p>
            </>
          )}
          {pace.kind !== 'nogoal' && (
            <button type="button" className="text-btn hero-edit" onClick={() => openGoal(fy)}>
              목표 바꾸기
            </button>
          )}
        </section>

        <button type="button" className="card streak" onClick={() => go({ s: 'calendar' })} aria-label={`${streakLine(streak)}. 독서 달력 보기`}>
          <span className="streak-top">
            <span className={`streak-num${streak.current ? '' : ' zero'}`}>
              <b>{streak.current}</b>일
            </span>
            <span className="streak-line">{streakLine(streak)}</span>
            <Chev />
          </span>
          <span className="week" aria-hidden="true">
            {week.map((d) => (
              <span key={d} className={`wk${totals.has(d) ? ' on' : ''}${d === today ? ' today' : ''}`}>
                <i />
                <small>{d === today ? '오늘' : WEEK[weekdayOf(d)]}</small>
              </span>
            ))}
          </span>
        </button>

        <div className="sec-row">
          <h2 className="sec-head">읽는 중</h2>
          {reading.length > 0 && <span className="sec-count">{reading.length}권</span>}
        </div>
        {reading.length === 0 ? (
          <section className="card empty-card">
            <ShelfArt size={96} />
            <div>
              <p className="ink b">읽고 있는 책을 넣어요</p>
              <p className="hint">제목만 적으면 바로 기록할 수 있어요.</p>
            </div>
          </section>
        ) : (
          <ul className="reading">
            {reading.slice(0, 6).map((b) => {
              const p = progressOf(b, logs);
              const ta = todayAmt(b);
              return (
                <li key={b.id} className="card r-card">
                  <button type="button" className="r-main" onClick={() => go({ s: 'book', id: b.id })} aria-label={`${b.title} 자세히 보기`}>
                    <Spine hue={b.hue} h={52} w={14} />
                    <span className="r-text">
                      <span className="book-title">{b.title}</span>
                      <span className="book-meta">{p !== null ? `${pagesDone(b, logs)} / ${b.pages}쪽` : [b.author, amountText(pagesDone(b, logs), minutesOf(b, logs))].filter(Boolean).join(' · ') || '쪽수 없이 기록 중'}</span>
                    </span>
                    {ta && <Badge size="small" variant="weak" color="green">{`오늘 ${ta}`}</Badge>}
                  </button>
                  {p !== null && <ProgressBar progress={p} size="normal" color={`var(--spine-${b.hue})`} animate />}
                  <Button className={ta ? 'weak-btn' : ''} display="block" size="large" variant={ta ? 'weak' : undefined} onClick={() => openLog(b)}>
                    {ta ? '더 읽었어요' : '오늘 읽었어요'}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        {reading.length > 6 && (
          <button type="button" className="text-btn block" onClick={() => (setLibTab('reading'), go({ s: 'library' }))}>
            읽는 중인 책 {reading.length - 6}권 더 보기
          </button>
        )}

        <div className="sec-row">
          <h2 className="sec-head">{Math.min(fy, yearOf(today))}년 나의 책장</h2>
          {thisYearDone.length > 0 && <span className="sec-count">{thisYearDone.length}권</span>}
        </div>
        <section className="card shelf-card">
          <button type="button" className="mini-shelf" aria-label={`다 읽은 책 ${thisYearDone.length}권 보기`} onClick={() => (setLibTab('done'), go({ s: 'library' }))}>
            {shelf.length === 0 ? (
              <span className="hint shelf-empty">다 읽은 책이 여기 꽂혀요</span>
            ) : (
              shelf.map((b) => <Spine key={b.id} hue={b.hue} h={Math.round(44 + (Math.min(b.pages ?? 300, 800) / 800) * 26)} w={20} className={fresh === b.id ? 'fresh' : ''} />)
            )}
          </button>
          <div className="shelf-board" aria-hidden="true" />
          <div className="row2">
            <Button className="weak-btn" display="block" size="large" variant="weak" onClick={() => (setLibTab('done'), go({ s: 'library' }))}>
              다 읽은 책
            </Button>
            <Button className="weak-btn" display="block" size="large" variant="weak" onClick={openShare}>
              책장 카드 만들기
            </Button>
          </div>
        </section>

        <p className="foot">가입 없이 쓰는 독서 기록장이에요. 기록은 이 기기에만 저장돼요.</p>

        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={openAdd}>
            읽는 책 추가
          </Button>
        </div>
      </>
    );
  }

  return (
    <div className={`app page${screen.s === 'home' || (screen.s === 'share' && years.length > 0) ? ' has-cta' : ''}`}>
      {body}
      {sheets}
      {toastEl}
    </div>
  );
}

function GoalPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const set = (n: number) => {
    haptic('tickWeak');
    onChange(Math.max(GOAL_MIN, Math.min(GOAL_MAX, n)));
  };
  const perMonth = value / 12;
  const hint = value >= 52 ? '일주일에 한 권씩이에요' : perMonth >= 1 ? `한 달에 ${Number.isInteger(perMonth) ? perMonth : perMonth.toFixed(1)}권꼴이에요` : `${Math.round(12 / value)}달에 한 권꼴이에요`;
  return (
    <div className="goal-picker">
      <div className="stepper-big">
        <button type="button" className="step-btn" aria-label="한 권 줄이기" disabled={value <= GOAL_MIN} onClick={() => set(value - 1)}>
          −
        </button>
        <p aria-live="polite">
          <b>{value}</b>권
        </p>
        <button type="button" className="step-btn" aria-label="한 권 늘리기" disabled={value >= GOAL_MAX} onClick={() => set(value + 1)}>
          +
        </button>
      </div>
      <p className="hint center">{hint}</p>
      <div className="chips center" role="radiogroup" aria-label="자주 고르는 목표">
        {GOAL_CHIPS.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} className={`chip${value === n ? ' on' : ''}`} onClick={() => set(n)}>
            {n}권
          </button>
        ))}
      </div>
    </div>
  );
}
