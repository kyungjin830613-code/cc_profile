import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, useAppearance } from '@toss/tds-mobile';
import { BingoBoard, SampleBoard, type Mode } from './Board';
import { textUnit } from './lib/fit';
import {
  GOAL_MAX,
  SIZES,
  addSpare,
  almostLines,
  bingoCount,
  centerOf,
  cleanGoal,
  doneCount,
  duplicateOf,
  emptyBoard,
  fillRecommended,
  filledCount,
  goalKey,
  isAllDone,
  isBlank,
  isFreeCell,
  newLines,
  resizeBoard,
  setCellText,
  setFree,
  shuffleBoard,
  slotCount,
  swapCells,
  toggleDone,
  type Board,
  type Line,
  type Size,
} from './lib/bingo';
import { CATEGORIES, CATEGORY_IDS, GOALS, type CategoryId } from './lib/goals';
import { YEAR, kstDay, msToMidnight, phaseLine, phaseOf, prettyDay } from './lib/dates';
import { STORE_KEY, emptyData, restore, serialize, syncCelebrated, type Data } from './lib/store';
import { cardMessage, drawShareCard, type Variant } from './lib/shareCard';
import { useBackNav } from './lib/backNav';
import { haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';

type Screen = 'intro' | 'home' | 'size' | 'edit' | 'cell' | 'share';
type Modal = { kind: 'undo'; idx: number } | { kind: 'shrink'; size: Size; drop: number } | { kind: 'clear' };
type Nav = { s: Screen; idx?: number; sizeMode?: 'new' | 'change'; modal?: Modal };
type Celebrate = { lines: Line[]; total: number; all: boolean };
type Toast = { msg: string; undo?: Data };

const NOTICE = '빙고판은 이 기기에만 저장돼요. 서버로 보내지 않아요.';
const SIZE_INFO: Record<Size, { title: string; desc: string }> = {
  3: { title: '3×3 · 9칸', desc: '가볍게 시작해요. 처음 해 본다면 추천' },
  4: { title: '4×4 · 16칸', desc: '알맞게 도전해요. 계절마다 네 개씩' },
  5: { title: '5×5 · 25칸', desc: '정석 빙고판. 하고 싶은 게 많다면' },
};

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

const rng = () => Math.random();

function Foot() {
  return <p className="foot">{NOTICE}</p>;
}

function Bar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="bar">
      <button className="icon-btn" onClick={onBack} aria-label="뒤로">
        <span aria-hidden="true" className="chev-l" />
      </button>
      <h1>{title}</h1>
    </header>
  );
}

/** 새해 색종이(움직임 줄이기면 그리지 않음) */
function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        x: (i * 37) % 100,
        d: 0.9 + ((i * 13) % 10) / 10,
        delay: ((i * 7) % 10) / 25,
        r: (i * 47) % 360,
        c: ['#c8372d', '#f2b632', '#2f7d6d', '#1d3a7a', '#e98a8a'][i % 5],
      })),
    [],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <i key={i} style={{ left: `${p.x}%`, background: p.c, animationDuration: `${p.d + 0.8}s`, animationDelay: `${p.delay}s`, transform: `rotate(${p.r}deg)` }} />
      ))}
    </div>
  );
}

export default function App() {
  const dark = useDark();
  const reduced = useReducedMotion();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stack, setStack] = useState<Nav[]>([{ s: 'home' }]);
  const [introStep, setIntroStep] = useState(0);
  const [mode, setMode] = useState<Mode>('write');
  const [picked, setPicked] = useState(-1);
  const [popped, setPopped] = useState(-1);
  const [fresh, setFresh] = useState<Line[]>([]);
  const [celebrate, setCelebrate] = useState<Celebrate | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [cats, setCats] = useState<CategoryId[]>(CATEGORY_IDS);
  const [pickSize, setPickSize] = useState<Size>(5);
  const [pickFree, setPickFree] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftCat, setDraftCat] = useState<CategoryId | 'spare'>('health');
  const [variant, setVariant] = useState<Variant>('plan');
  const [shareImg, setShareImg] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const nav = stack[stack.length - 1];
  const screen = nav.s;
  const today = kstDay(now);
  const phase = phaseOf(today);
  const board = data.board;

  // 처음: 저장 값 복원
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      setStack(d.onboarded ? [{ s: 'home' }] : [{ s: 'intro' }]);
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  // 시계: 30초마다·앱에 돌아오면·자정에(D-day와 '며칠째'가 바뀐다)
  useEffect(() => {
    let mid: number | undefined;
    const tick = () => {
      const ms = Date.now();
      setNow(ms);
      window.clearTimeout(mid);
      mid = window.setTimeout(tick, msToMidnight(ms) + 500);
    };
    tick();
    const t = setInterval(tick, 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      window.clearTimeout(mid);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 4500 : 2200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (popped < 0) return;
    const t = setTimeout(() => setPopped(-1), 700);
    return () => clearTimeout(t);
  }, [popped]);
  useEffect(() => {
    if (!fresh.length) return;
    const t = setTimeout(() => setFresh([]), 1600);
    return () => clearTimeout(t);
  }, [fresh]);

  const clearTransient = () => {
    setStatus('');
    setShareImg('');
    setPicked(-1);
  };
  const go = (n: Nav) => {
    clearTransient();
    setStack((s) => [...s, n]);
    window.scrollTo(0, 0);
  };
  const back = () => {
    clearTransient();
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  };
  const home = () => {
    clearTransient();
    setStack([{ s: 'home' }]);
    window.scrollTo(0, 0);
  };
  /** 지금 화면 위에 확인 창 띄우기(휴대폰 뒤로 = 창 닫기) */
  const openModal = (modal: Modal) => setStack((s) => [...s, { ...s[s.length - 1], modal }]);
  const closeModal = () => setStack((s) => (s.length > 1 && s[s.length - 1].modal ? s.slice(0, -1) : s));
  useBackNav(stack.length > 1, () => {
    const left = stack.length - 1;
    clearTransient();
    setCelebrate(null);
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    return left > 1;
  });

  const update = (fn: (d: Data) => Data) => setData((d) => fn(d));
  const setBoard = (b: Board) => update((d) => ({ ...d, board: b }));

  // ── 처음 안내 ──
  const finishIntro = () => {
    haptic('tickWeak');
    setData((d) => ({ ...d, onboarded: true }));
    setStack([{ s: 'home' }]);
  };

  // ── 크기 고르기 ──
  const openSize = (sizeMode: 'new' | 'change') => {
    setPickSize(sizeMode === 'new' ? 5 : board.size);
    setPickFree(sizeMode === 'new' ? false : board.free);
    go({ s: 'size', sizeMode });
  };
  const applySize = (size: Size, free: boolean) => {
    const freeOk = free && size % 2 === 1;
    let dropped: string[] = [];
    let b = board;
    if (size !== b.size) {
      const r = resizeBoard(b, size);
      b = r.board;
      dropped = r.dropped.map((c) => c.text);
    }
    if (b.free !== freeOk) {
      const r = setFree(b, freeOk);
      b = r.board;
      dropped = [...dropped, ...r.bumped];
    }
    update((d) => ({ ...d, board: b, spare: addSpare(d.spare, dropped), celebrated: syncCelebrated({ ...d, board: b }) }));
    haptic('success');
    setToast({ msg: dropped.length ? `${size}×${size}로 바꿨어요. 빠진 목표 ${dropped.length}개는 보관함에 있어요` : `${size}×${size}로 바꿨어요` });
  };
  const confirmSize = () => {
    if (nav.sizeMode === 'new') {
      haptic('success');
      update((d) => ({ ...d, started: true, board: emptyBoard(pickSize, pickFree), celebrated: [] }));
      setMode('write');
      clearTransient();
      setStack([{ s: 'home' }, { s: 'edit' }]);
      return;
    }
    if (pickSize === board.size && pickFree === board.free) {
      back();
      return;
    }
    // 줄이면 빠지는 목표 수를 먼저 알려 준다
    let drop = 0;
    if (pickSize !== board.size) drop = resizeBoard(board, pickSize).dropped.length;
    const after = pickSize !== board.size ? resizeBoard(board, pickSize).board : board;
    const freeOk = pickFree && pickSize % 2 === 1;
    if (freeOk && !after.free) drop += setFree(after, true).bumped.length;
    if (drop > 0) {
      openModal({ kind: 'shrink', size: pickSize, drop });
      return;
    }
    applySize(pickSize, pickFree);
    back();
  };

  // ── 칸 누르기 ──
  const onTapMark = (i: number) => {
    const c = board.cells[i];
    if (!c.text) {
      openCell(i);
      return;
    }
    if (c.done) {
      openModal({ kind: 'undo', idx: i });
      return;
    }
    const next = toggleDone(board, i, today);
    const got = newLines(board, next).filter((l) => !data.celebrated.includes(l.id));
    update((d) => ({ ...d, board: next, celebrated: syncCelebrated({ ...d, board: next }, got.map((l) => l.id)) }));
    setPopped(i);
    if (got.length) {
      haptic('success');
      setFresh(got);
      setCelebrate({ lines: got, total: bingoCount(next), all: isAllDone(next) });
    } else haptic('tickMedium');
  };
  const undoDone = (i: number) => {
    const next = toggleDone(board, i, today);
    update((d) => ({ ...d, board: next, celebrated: syncCelebrated({ ...d, board: next }) }));
    haptic('tickWeak');
    closeModal();
    setToast({ msg: '달성 표시를 지웠어요' });
  };

  const openCell = (i: number) => {
    setDraft(board.cells[i].text);
    setDraftCat(data.spare.length ? 'spare' : CATEGORY_IDS[i % CATEGORY_IDS.length]);
    go({ s: 'cell', idx: i });
  };
  const onTapEdit = (i: number) => {
    if (mode === 'write') {
      openCell(i);
      return;
    }
    // 자리 바꾸기: 하나 고르고 다른 칸을 누르면 바뀐다
    if (picked < 0) {
      setPicked(i);
      haptic('tickWeak');
    } else if (picked === i) setPicked(-1);
    else {
      doSwap(picked, i);
      setPicked(-1);
    }
  };
  const doSwap = (a: number, b: number) => {
    const next = swapCells(board, a, b);
    if (next === board) return;
    setBoard(next);
    haptic('tickMedium');
    setToast({ msg: `${a + 1}번과 ${b + 1}번 칸 자리를 바꿨어요` });
  };

  const fillEmpty = () => {
    const r = fillRecommended(board, rng, cats, GOALS, data.spare);
    if (!r.filled.length) {
      setToast({ msg: '고른 분야에 남은 추천 목표가 없어요. 분야를 더 골라 주세요' });
      return;
    }
    const before = data;
    setBoard(r.board);
    haptic('success');
    setToast({ msg: `빈칸 ${r.filled.length}개를 추천으로 채웠어요`, undo: before });
  };
  const doShuffle = () => {
    const before = data;
    setBoard(shuffleBoard(board, rng));
    haptic('tickMedium');
    setToast({ msg: '칸 자리를 섞었어요', undo: before });
  };
  const clearAll = () => {
    const before = data;
    const texts = board.cells.filter((c, i) => c.text && !isFreeCell(board, i)).map((c) => c.text);
    update((d) => ({ ...d, board: emptyBoard(d.board.size, d.board.free), spare: addSpare(d.spare, texts), celebrated: [] }));
    closeModal();
    haptic('tickWeak');
    setToast({ msg: '모두 비웠어요. 지운 목표는 보관함에 있어요', undo: before });
  };

  // ── 칸 고치기 ──
  const cellIdx = nav.idx ?? 0;
  const draftClean = cleanGoal(draft);
  const dup = draftClean ? duplicateOf(board, draftClean, cellIdx) : -1;
  const saveCell = () => {
    if (dup >= 0) return;
    const old = board.cells[cellIdx]?.text ?? '';
    const next = setCellText(board, cellIdx, draftClean);
    update((d) => ({
      ...d,
      board: next,
      spare: d.spare.filter((s) => goalKey(s) !== goalKey(draftClean)),
      celebrated: syncCelebrated({ ...d, board: next }),
    }));
    haptic('tickMedium');
    if (old && !draftClean) setToast({ msg: '칸을 비웠어요' });
    back();
  };
  const emptyCellNow = () => {
    const old = board.cells[cellIdx]?.text ?? '';
    const next = setCellText(board, cellIdx, '');
    update((d) => ({ ...d, board: next, spare: addSpare(d.spare, [old]), celebrated: syncCelebrated({ ...d, board: next }) }));
    haptic('tickWeak');
    setToast({ msg: '칸을 비우고 목표는 보관함에 넣었어요' });
    back();
  };

  // ── 공유 ──
  const openShare = () => {
    setVariant(doneCount(board) > 0 ? 'progress' : 'plan');
    go({ s: 'share' });
  };
  useEffect(() => {
    if (screen !== 'share') return;
    let alive = true;
    const t = setTimeout(() => {
      drawShareCard(board, variant, textUnit())
        .then((url) => alive && setShareImg(url))
        .catch(() => alive && setStatus('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'));
    }, 40);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [screen, board, variant]);
  const doShare = async () => {
    if (!shareImg) return;
    setBusy(true);
    const r = await shareCard(shareImg, `bingo-${YEAR}-${variant}.png`, cardMessage(board, variant));
    setBusy(false);
    haptic('success');
    setStatus(
      {
        'saved-shared': '카드를 사진첩에 저장하고 공유창을 열었어요',
        saved: '카드를 사진첩에 저장했어요',
        'web-shared': '공유했어요',
        copied: '글을 복사했어요. 카드는 길게 눌러 저장하세요',
        'show-image': '카드를 길게 눌러 저장하세요',
        cancelled: '',
      }[r],
    );
  };

  if (!loaded) return <div className="page boot" aria-busy="true" />;

  const filled = filledCount(board);
  const slots = slotCount(board);
  const done = doneCount(board);
  const bingo = bingoCount(board);
  const almost = almostLines(board);
  const emptyN = slots - filled;

  let body: ReactNode;
  if (screen === 'intro') {
    const steps = [
      { h: `올해 하고 싶은 일,\n빙고판에 적어 봐요`, p: '3×3부터 5×5까지. 막막하면 추천 목표 150개로 빈칸을 채워요.', art: <SampleBoard /> },
      { h: '해낼 때마다\n도장을 쾅', p: '목표를 이루면 칸을 눌러 달성 도장을 찍어요. 언제 해냈는지도 남아요.', art: <SampleBoard stamps={[0, 4, 5]} /> },
      { h: '한 줄이 채워지면\n빙고!', p: '가로·세로·대각선 한 줄이 다 차면 빙고. 빙고판은 이미지로 자랑할 수 있어요.', art: <SampleBoard stamps={[0, 4, 8, 5]} line /> },
    ];
    const st = steps[introStep];
    body = (
      <div className="page intro">
        <div className="intro-art">{st.art}</div>
        <div className="intro-card">
          <p className="step-dots" aria-label={`${steps.length}장 중 ${introStep + 1}번째`}>
            {steps.map((_, i) => (
              <span key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </p>
          <h1 className="pre">{st.h}</h1>
          <p className="sub">{st.p}</p>
        </div>
        <div className="cta">
          <Button display="block" size="xlarge" onClick={() => (introStep < steps.length - 1 ? setIntroStep(introStep + 1) : finishIntro())}>
            {introStep < steps.length - 1 ? '다음' : '시작하기'}
          </Button>
          {introStep < steps.length - 1 && (
            <button className="btn ghost center-btn" onClick={finishIntro}>
              건너뛰기
            </button>
          )}
        </div>
      </div>
    );
  } else if (screen === 'home' && !data.started) {
    body = (
      <div className="page has-cta">
        <section className="hero">
          <p className="kicker">{phaseLine(phase)}</p>
          <h1>{phase.kind === 'before' ? `${YEAR} 빙고판 미리 만들기` : `${YEAR} 새해 목표 빙고`}</h1>
          <p className="sub">하고 싶은 일을 빙고판에 적고, 해낼 때마다 도장을 찍어요. 가로·세로·대각선 한 줄이 채워지면 빙고!</p>
          <div className="hero-art">
            <SampleBoard stamps={[0, 4, 8, 5]} line />
          </div>
        </section>
        <ul className="points">
          <li>
            <b>3가지 크기</b>
            <span>3×3·4×4·5×5</span>
          </li>
          <li>
            <b>추천 목표 150개</b>
            <span>건강·돈·관계·배움·여행·마음·집</span>
          </li>
          <li>
            <b>빙고 카드 공유</b>
            <span>계획판·진행판 이미지</span>
          </li>
        </ul>
        <button className="btn ghost center-btn" onClick={() => { setIntroStep(0); setStack([{ s: 'intro' }]); }}>
          사용 방법 보기
        </button>
        <Foot />
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={() => openSize('new')}>
            빙고판 만들기
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'home') {
    const cheer = isAllDone(board)
      ? '올빙고! 한 해를 다 채웠어요'
      : almost > 0
        ? `한 칸만 더 하면 빙고인 줄이 ${almost}개 있어요`
        : bingo > 0
          ? `빙고 ${bingo}줄! 다음 줄도 해 봐요`
          : done > 0
            ? '좋아요, 도장이 하나씩 늘고 있어요'
            : phase.kind === 'before'
              ? '1월 1일부터 시작해도 좋고, 미리 시작해도 좋아요'
              : '해낸 목표를 눌러 첫 도장을 찍어 보세요';
    body = (
      <div className="page has-cta">
        <section className="head">
          <p className="kicker">{phaseLine(phase)}</p>
          <h1>{YEAR} 나의 빙고</h1>
        </section>
        <div className="stats" aria-label="달성 현황">
          <div>
            <small>달성</small>
            <b>
              {done}
              <span>/{slots}칸</span>
            </b>
          </div>
          <div>
            <small>빙고</small>
            <b>
              {bingo}
              <span>줄</span>
            </b>
          </div>
          <div>
            <small>채운 칸</small>
            <b>
              {filled}
              <span>/{slots}칸</span>
            </b>
          </div>
        </div>
        <div className="progress" role="progressbar" aria-label="달성률" aria-valuemin={0} aria-valuemax={slots} aria-valuenow={done}>
          <span style={{ width: `${slots ? (done / slots) * 100 : 0}%` }} />
        </div>
        <p className="cheer" aria-live="polite">
          {cheer}
        </p>
        <BingoBoard board={board} mode="mark" popped={popped} fresh={fresh} onTap={onTapMark} label={`${board.size}×${board.size} 빙고판. 칸을 누르면 달성 도장을 찍어요`} />
        <p className="hint">{isBlank(board) ? '빈 칸을 누르면 목표를 적을 수 있어요' : emptyN > 0 ? `빈 칸 ${emptyN}개가 남았어요. 눌러서 채워요` : '해낸 칸을 누르면 도장이 찍혀요'}</p>
        <div className="row-btns">
          <button className="btn soft" onClick={() => { setMode('write'); go({ s: 'edit' }); }}>
            빙고판 고치기
          </button>
          <button className="btn soft" onClick={() => openSize('change')}>
            크기 바꾸기
          </button>
        </div>
        {done > 0 && (
          <section className="card log" aria-label="최근 달성">
            <h2>최근 달성</h2>
            <ul>
              {board.cells
                .map((c, i) => ({ c, i }))
                .filter(({ c, i }) => c.done && !isFreeCell(board, i))
                .sort((a, b) => (b.c.doneAt ?? '').localeCompare(a.c.doneAt ?? ''))
                .slice(0, 5)
                .map(({ c, i }) => (
                  <li key={i}>
                    <span>{c.text}</span>
                    <small>{c.doneAt ? prettyDay(c.doneAt) : ''}</small>
                  </li>
                ))}
            </ul>
          </section>
        )}
        <Foot />
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={openShare}>
            빙고 카드로 공유하기
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'size') {
    const isNew = nav.sizeMode === 'new';
    body = (
      <div className="page has-cta">
        <Bar title={isNew ? '빙고판 크기' : '크기 바꾸기'} onBack={back} />
        <p className="sub pad-x">{isNew ? '나중에 바꿔도 적은 목표는 그대로 남아요.' : `지금은 ${board.size}×${board.size}예요. 키우면 자리가 그대로, 줄이면 넘치는 목표는 보관함으로 가요.`}</p>
        <ul className="sizes" role="radiogroup" aria-label="빙고판 크기">
          {SIZES.map((s) => (
            <li key={s}>
              <button
                role="radio"
                aria-checked={pickSize === s}
                className={`size-opt${pickSize === s ? ' sel' : ''}`}
                onClick={() => {
                  setPickSize(s);
                  haptic('tickWeak');
                }}
              >
                <span className={`mini g${s}`} aria-hidden="true">
                  {Array.from({ length: s * s }, (_, i) => (
                    <i key={i} className={pickFree && s % 2 === 1 && i === centerOf(s) ? 'f' : ''} />
                  ))}
                </span>
                <span className="size-txt">
                  <strong>{SIZE_INFO[s].title}</strong>
                  <span>{SIZE_INFO[s].desc}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <label className={`switch-row${pickSize % 2 === 0 ? ' off' : ''}`}>
          <span>
            <strong>가운데 자유 칸</strong>
            <small>{pickSize % 2 === 0 ? '4×4는 가운데 칸이 없어요' : '가운데 칸은 처음부터 달성으로 쳐요(대각선이 쉬워져요)'}</small>
          </span>
          <input type="checkbox" role="switch" checked={pickFree && pickSize % 2 === 1} disabled={pickSize % 2 === 0} onChange={(e) => setPickFree(e.target.checked)} />
        </label>
        <Foot />
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={confirmSize}>
            {isNew ? `${pickSize}×${pickSize}로 시작하기` : `${pickSize}×${pickSize}로 바꾸기`}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'edit') {
    body = (
      <div className="page has-cta">
        <Bar title="빙고판 채우기" onBack={back} />
        <div className="edit-top">
          <p className="count">
            목표 <b>{filled}</b>/{slots}칸
          </p>
          <div className="seg" role="tablist" aria-label="고치는 방법">
            <button role="tab" aria-selected={mode === 'write'} className={mode === 'write' ? 'on' : ''} onClick={() => { setMode('write'); setPicked(-1); }}>
              글 쓰기
            </button>
            <button role="tab" aria-selected={mode === 'swap'} className={mode === 'swap' ? 'on' : ''} onClick={() => { setMode('swap'); setPicked(-1); }}>
              자리 바꾸기
            </button>
          </div>
        </div>
        <BingoBoard board={board} mode={mode} picked={picked} onTap={onTapEdit} onSwap={doSwap} label={`${board.size}×${board.size} 빙고판 고치기`} />
        <p className="hint" aria-live="polite">
          {mode === 'write' ? '칸을 누르면 목표를 쓰거나 고칠 수 있어요' : picked >= 0 ? `${picked + 1}번 칸을 골랐어요. 바꿀 칸을 누르세요` : '칸을 끌어다 놓거나, 두 칸을 차례로 누르면 자리가 바뀌어요'}
        </p>
        <section className="card rec" aria-label="추천으로 채우기">
          <h2>추천으로 빈칸 채우기</h2>
          <p className="sub">고른 분야에서 겹치지 않게 골고루 골라요.</p>
          <div className="chips" role="group" aria-label="추천 분야">
            {CATEGORIES.map((c) => {
              const on = cats.includes(c.id);
              return (
                <button
                  key={c.id}
                  className={`chip cat-${c.id}${on ? ' on' : ''}`}
                  aria-pressed={on}
                  onClick={() => setCats((cs) => (on ? cs.filter((x) => x !== c.id) : CATEGORY_IDS.filter((x) => x === c.id || cs.includes(x))))}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
          <button className="btn primary" disabled={emptyN === 0 || cats.length === 0} onClick={fillEmpty}>
            {emptyN === 0 ? '빈칸이 없어요' : cats.length === 0 ? '분야를 골라 주세요' : `빈칸 ${emptyN}개 채우기`}
          </button>
        </section>
        <div className="tools">
          <button className="btn line" onClick={doShuffle} disabled={filled < 2}>
            칸 섞기
          </button>
          <button className="btn line" onClick={() => openSize('change')}>
            크기 바꾸기 · {board.size}×{board.size}
          </button>
          <button className="btn line" onClick={() => openModal({ kind: 'clear' })} disabled={filled === 0}>
            모두 비우기
          </button>
        </div>
        {data.spare.length > 0 && <p className="sub pad-x">보관함에 목표 {data.spare.length}개가 있어요. 칸을 누르면 다시 고를 수 있어요.</p>}
        <Foot />
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={home}>
            {filled === slots ? '다 채웠어요' : '여기까지 저장하기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'cell') {
    const old = board.cells[cellIdx]?.text ?? '';
    const len = [...draft].length;
    const onBoard = new Set(board.cells.map((c) => goalKey(c.text)));
    // 보관함을 다 쓰면 분야 탭으로 돌아간다
    const cat: CategoryId | 'spare' = draftCat === 'spare' && data.spare.length === 0 ? CATEGORY_IDS[cellIdx % CATEGORY_IDS.length] : draftCat;
    const list = cat === 'spare' ? data.spare : GOALS.filter((g) => g.cat === cat).map((g) => g.text);
    const sugg = list.filter((t) => !onBoard.has(goalKey(t)) || goalKey(t) === goalKey(old));
    const changed = draftClean !== old;
    body = (
      <div className="page has-cta">
        <Bar title={`${cellIdx + 1}번째 칸`} onBack={back} />
        <div className="field">
          <label htmlFor="goal-in" className="label">
            2027년에 해 보고 싶은 일
          </label>
          <input
            id="goal-in"
            className="goal-in"
            value={draft}
            maxLength={GOAL_MAX * 2}
            placeholder="예: 책 12권 읽기"
            enterKeyHint="done"
            autoComplete="off"
            onChange={(e) => setDraft([...e.target.value.replace(/[\r\n]/g, ' ')].slice(0, GOAL_MAX).join(''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && changed && dup < 0) saveCell();
            }}
            aria-describedby="goal-help"
          />
          <p id="goal-help" className={`help${dup >= 0 ? ' error' : ''}`} role={dup >= 0 ? 'alert' : undefined}>
            {dup >= 0 ? `이미 ${dup + 1}번째 칸에 있는 목표예요` : '짧을수록 칸에 크게 보여요'}
            <span className="len">
              {len}/{GOAL_MAX}
            </span>
          </p>
        </div>
        <h2 className="sec-title">골라서 넣기</h2>
        <div className="tabs" role="tablist" aria-label="추천 분야">
          {data.spare.length > 0 && (
            <button role="tab" aria-selected={cat === 'spare'} className={cat === 'spare' ? 'on' : ''} onClick={() => setDraftCat('spare')}>
              보관함 {data.spare.length}
            </button>
          )}
          {CATEGORIES.map((c) => (
            <button key={c.id} role="tab" aria-selected={cat === c.id} className={cat === c.id ? 'on' : ''} onClick={() => setDraftCat(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
        <ul className="sugg">
          {sugg.length === 0 && <li className="sub">이 분야 추천은 모두 판에 있어요</li>}
          {sugg.map((t) => (
            <li key={t}>
              <button
                className={`sugg-btn${draftClean === t ? ' on' : ''}`}
                aria-pressed={draftClean === t}
                onClick={() => {
                  setDraft(t);
                  haptic('tickWeak');
                }}
              >
                {t}
              </button>
            </li>
          ))}
        </ul>
        {old && (
          <button className="btn ghost center-btn danger" onClick={emptyCellNow}>
            이 칸 비우기
          </button>
        )}
        <Foot />
        <div className="cta fixed">
          <Button display="block" size="xlarge" disabled={dup >= 0 || !changed} onClick={saveCell}>
            {!changed ? '바뀐 내용이 없어요' : draftClean ? '이 목표로 저장' : '빈 칸으로 저장'}
          </Button>
        </div>
      </div>
    );
  } else {
    // share
    body = (
      <div className="page has-cta">
        <Bar title="빙고 카드" onBack={back} />
        <div className="seg wide" role="tablist" aria-label="카드 종류">
          <button role="tab" aria-selected={variant === 'progress'} className={variant === 'progress' ? 'on' : ''} onClick={() => { setShareImg(''); setVariant('progress'); }}>
            진행판(도장)
          </button>
          <button role="tab" aria-selected={variant === 'plan'} className={variant === 'plan' ? 'on' : ''} onClick={() => { setShareImg(''); setVariant('plan'); }}>
            계획판(도장 없이)
          </button>
        </div>
        <p className="sub pad-x">{variant === 'plan' ? '아직 비어 있는 빙고판으로 올해 계획을 자랑해요.' : `지금까지 ${done}칸 달성, 빙고 ${bingo}줄을 담아요.`}</p>
        <div className="shot-wrap">{shareImg ? <img className="shot" src={shareImg} alt={`${YEAR} 나의 빙고 카드 미리보기`} /> : <div className="shot ph" aria-label="카드를 만드는 중" />}</div>
        <p className="status" role="status">
          {status}
        </p>
        <p className="sub pad-x center">카드에는 목표와 도장만 들어가요. 이름·날짜는 넣지 않아요.</p>
        <Foot />
        <div className="cta fixed">
          <Button display="block" size="xlarge" disabled={!shareImg || busy} onClick={doShare}>
            이미지로 공유하기
          </Button>
        </div>
      </div>
    );
  }

  const modal = nav.modal;
  let modalEl: ReactNode = null;
  if (modal) {
    const content =
      modal.kind === 'undo'
        ? { t: '달성 표시를 지울까요?', p: `'${board.cells[modal.idx]?.text ?? ''}' 칸의 도장을 지워요.`, ok: '도장 지우기', run: () => undoDone(modal.idx) }
        : modal.kind === 'shrink'
          ? {
              t: `${modal.size}×${modal.size}로 바꿀까요?`,
              p: `목표 ${modal.drop}개가 판에 들어가지 않아요. 보관함에 넣어 두니 칸을 고칠 때 다시 고를 수 있어요.`,
              ok: '바꾸기',
              run: () => {
                applySize(modal.size, pickFree);
                setStack((s) => s.slice(0, -2));
              },
            }
          : { t: '모든 칸을 비울까요?', p: '지운 목표는 보관함에 넣어 둬요. 바로 되돌릴 수도 있어요.', ok: '모두 비우기', run: clearAll };
    modalEl = (
      <div className="dim" onClick={closeModal}>
        <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" onClick={(e) => e.stopPropagation()}>
          <h2 id="dlg-t">{content.t}</h2>
          <p>{content.p}</p>
          <div className="dlg-btns">
            <button className="btn soft" onClick={closeModal}>
              취소
            </button>
            <button className="btn primary" onClick={content.run} autoFocus>
              {content.ok}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {body}
      {modalEl}
      {celebrate && (
        <div className="dim celebrate" role="dialog" aria-modal="true" aria-labelledby="cel-t" onClick={() => setCelebrate(null)}>
          {!reduced && <Confetti />}
          <div className="dialog cel" onClick={(e) => e.stopPropagation()}>
            <p className="cel-big" id="cel-t">
              {celebrate.all ? '올빙고!' : '빙고!'}
            </p>
            <p>
              {celebrate.all
                ? `${slots}칸을 모두 채웠어요. 정말 멋진 한 해예요.`
                : celebrate.lines.length > 1
                  ? `한 번에 ${celebrate.lines.length}줄! 지금까지 빙고 ${celebrate.total}줄이에요.`
                  : `${celebrate.total}번째 빙고 줄이 완성됐어요.`}
            </p>
            <div className="dlg-btns">
              <button className="btn soft" onClick={() => setCelebrate(null)}>
                계속하기
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  setCelebrate(null);
                  openShare();
                }}
              >
                자랑하기
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.msg}</span>
          {toast.undo && (
            <button
              className="toast-undo"
              onClick={() => {
                setData(toast.undo!);
                setToast({ msg: '되돌렸어요' });
              }}
            >
              되돌리기
            </button>
          )}
        </div>
      )}
    </div>
  );
}
