import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, Paragraph, ProgressBar, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { BY_ID, IDIOMS, KIND_LABEL, charsOf, searchIdioms, type Idiom } from './lib/idioms';
import {
  DAILY, MASTER, blanked, dayOf, emptyData, fixToday, grade, isMastered, learned, makeQuiz, markViewed, mastered, oftenWrong, prettyDay,
  quizIds, restore, seeded, shuffle, streak, weekStamps, type Data, type Question,
} from './lib/study';
import { artUri, logoUri } from './lib/art';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { drawIdiomCard, shareMessage } from './lib/shareImage';

const STORE_KEY = 'idiom.v1';
type Screen = 'intro' | 'home' | 'detail' | 'quiz' | 'result' | 'book';
type Nav = { s: Screen; id?: string };
type Shelf = 'learned' | 'mastered' | 'wrong';
const WEEK = '월화수목금토일';

const INTRO: { art: 'logo' | 'scroll' | 'stamp'; title: string; body: string }[] = [
  { art: 'logo', title: '하루 세 개, 사자성어', body: '매일 자주 쓰는 사자성어 3개가 찾아와요.\n한자, 글자별 뜻, 유래까지 한 화면에.' },
  { art: 'scroll', title: '오늘 바로 쓰는 예문', body: '회의, 메시지, 인사말에서\n바로 꺼내 쓸 수 있는 예문을 함께 드려요.' },
  { art: 'stamp', title: '잊을 때쯤 다시 복습', body: '맞히면 1·3·7·14·30일 뒤에 다시 나와요.\n다섯 번 맞히면 내 것이 된 성어!\n기록은 이 기기에만 저장돼요.' },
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

function IdiomRow({ x, badge, onOpen }: { x: Idiom; badge?: ReactNode; onOpen: (id: string) => void }) {
  return (
    <li>
      <button type="button" className="idiom-row" onClick={() => onOpen(x.id)}>
        <span className="ir-hanja" lang="zh-Hant">
          {x.hanja}
        </span>
        <span className="ir-text">
          <span className="ir-title">
            <b>{x.id}</b>
            {badge}
          </span>
          <small>{x.meaning}</small>
        </span>
        <span className="chev" aria-hidden>
          ›
        </span>
      </button>
    </li>
  );
}

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [nav, setNav] = useState<Nav>({ s: 'home' });
  const [introStep, setIntroStep] = useState(0);
  const [quiz, setQuiz] = useState<Question[]>([]);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [quizFresh, setQuizFresh] = useState<string[]>([]);
  const [round, setRound] = useState(0);
  const [newlyMastered, setNewlyMastered] = useState<string[]>([]);
  const [shelf, setShelf] = useState<Shelf>('learned');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);

  const today = dayOf(now);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = fixToday(restore(raw), dayOf(new Date()));
      setData(d);
      const first: Nav = { s: d.onboarded ? 'home' : 'intro' };
      history.replaceState(first, '');
      setNav(first);
      setLoaded(true);
    });
    // 1분마다 시계를 보고, 날이 바뀌면 오늘의 3개를 새로 고정한다
    const t = setInterval(() => {
      const n = new Date();
      setNow(n);
      setData((d) => fixToday(d, dayOf(n)));
    }, 60_000);
    const onPop = (e: PopStateEvent) => {
      setStatus('');
      setShareImg('');
      const n = (e.state as Nav | null) ?? { s: 'home' };
      // 퀴즈 도중 뒤로 가면 처음 화면으로(풀던 결과는 이미 저장됨)
      setNav(n.s === 'quiz' || n.s === 'result' ? { s: 'home' } : n);
    };
    window.addEventListener('popstate', onPop);
    return () => {
      clearInterval(t);
      window.removeEventListener('popstate', onPop);
    };
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data, loaded]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [nav, qi]);

  const todayIds = data.today && data.today.day === today ? data.today.ids : [];
  const { fresh, review } = quizIds(data, today);
  const st = streak(data.days, today);
  const studiedToday = data.days.includes(today);
  const myLearned = useMemo(() => learned(data), [data]);
  const myMastered = useMemo(() => mastered(data), [data]);
  const myWrong = useMemo(() => oftenWrong(data), [data]);

  const go = (n: Nav) => {
    setStatus('');
    setShareImg('');
    history.pushState(n, '');
    setNav(n);
  };
  const home = () => {
    setStatus('');
    setShareImg('');
    history.replaceState({ s: 'home' }, '');
    setNav({ s: 'home' });
  };
  const back = () => {
    if (history.state && (history.state as Nav).s !== 'home' && history.length > 1) history.back();
    else home();
  };
  const open = (id: string) => {
    haptic('tickWeak');
    setData((d) => markViewed(d, today, id));
    go({ s: 'detail', id });
  };
  const finishIntro = () => {
    haptic('tickWeak');
    setData((d) => ({ ...d, onboarded: true }));
    history.replaceState({ s: 'home' }, '');
    setNav({ s: 'home' });
  };

  const startQuiz = () => {
    if (!fresh.length && !review.length) {
      setStatus('오늘 풀 문제를 다 풀었어요. 내일 또 만나요!');
      return;
    }
    haptic('tickWeak');
    const rnd = seeded(`${today}:${round}:${Object.keys(data.cards).length}`);
    setRound((r) => r + 1);
    const qs = makeQuiz(fresh, review, rnd);
    // 같은 성어 문제가 붙어 나오지 않게 한 번 섞는다
    setQuiz(shuffle(qs, rnd));
    setQi(0);
    setPicked(null);
    setScore(0);
    setResults({});
    setQuizFresh(fresh);
    setNewlyMastered([]);
    go({ s: 'quiz' });
  };

  const choose = (i: number) => {
    if (picked !== null) return;
    const q = quiz[qi];
    const ok = i === q.answer;
    haptic(ok ? 'success' : 'error');
    setPicked(i);
    if (ok) setScore((n) => n + 1);
    const merged = results[q.id] !== false && ok;
    const nextResults = { ...results, [q.id]: merged };
    setResults(nextResults);
    // 이 성어의 마지막 문제를 풀었을 때 한 번만 기록(한 퀴즈에서 두 번 오르지 않게)
    const isLast = !quiz.slice(qi + 1).some((x) => x.id === q.id);
    if (isLast) {
      const before = isMastered(data.cards[q.id]);
      const after = grade(fixToday(data, today), q.id, merged, today);
      if (!before && isMastered(after.cards[q.id])) setNewlyMastered((m) => [...m, q.id]);
      setData(after);
    }
  };
  const next = () => {
    if (qi + 1 >= quiz.length) {
      haptic('success');
      history.replaceState({ s: 'result' }, '');
      setNav({ s: 'result' });
    } else {
      setQi(qi + 1);
      setPicked(null);
    }
  };

  const share = async (x: Idiom) => {
    if (busy) return;
    setBusy(true);
    setStatus('공유 카드를 만드는 중이에요…');
    try {
      const url = await drawIdiomCard({ hanja: x.hanja, sound: x.id, meaning: x.meaning, example: x.example, dateText: prettyDay(today) });
      const r = await shareCard(url, `idiom-${today}.png`, shareMessage(x.id, x.hanja, x.meaning, await appLink()));
      if (r === 'saved-shared') setStatus('카드를 사진첩에 저장했어요. 공유창에 붙여 보내 보세요.');
      else if (r === 'saved') setStatus('카드를 사진첩에 저장했어요.');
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
      맞히면 1·3·7·14·30일 뒤에 다시 나오고, 틀리면 다음 날 다시 나와요.
      <br />
      기록은 이 기기에만 저장되고 어디로도 보내지 않아요.{!inToss() && <><br />(지금은 토스 밖 미리보기 화면이에요)</>}
    </p>
  );
  const backBtn = (
    <button type="button" className="back" onClick={back} aria-label="뒤로">
      ‹
    </button>
  );
  const stageBadge = (id: string) => {
    const c = data.cards[id];
    if (!c) return null;
    if (isMastered(c)) return <span className="badge mine">내 것</span>;
    return <span className="badge">{`${c.stage}/${MASTER}`}</span>;
  };

  let body: ReactNode;

  if (nav.s === 'intro') {
    const s = INTRO[introStep];
    body = (
      <div className="page has-cta intro">
        <div className="intro-skip">
          <Button size="small" variant="weak" color="dark" onClick={finishIntro}>
            건너뛰기
          </Button>
        </div>
        <section className="intro-body" key={introStep}>
          <img className="intro-img rise" src={s.art === 'logo' ? logoUri() : artUri(s.art)} alt="" />
          <h1>{s.title}</h1>
          <p>{s.body}</p>
          <div className="dots" aria-label={`${introStep + 1} / ${INTRO.length}`}>
            {INTRO.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
        </section>
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={() => (introStep + 1 < INTRO.length ? (haptic('tickWeak'), setIntroStep(introStep + 1)) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '오늘의 사자성어 보기'}
          </Button>
        </div>
      </div>
    );
  } else if (nav.s === 'detail' && nav.id && BY_ID[nav.id]) {
    const x = BY_ID[nav.id];
    const cs = charsOf(x);
    const idx = todayIds.indexOf(x.id);
    const c = data.cards[x.id];
    body = (
      <div className="page detail">
        <div className="head head-back">
          {backBtn}
          <Paragraph.Text typography="t7" color="var(--sub)">
            {idx >= 0 ? `오늘의 사자성어 ${idx + 1} / ${todayIds.length}` : '사자성어 사전'}
          </Paragraph.Text>
        </div>
        <section className="card hero" aria-label={`${x.id} ${x.hanja}`}>
          <div className="hero-chars">
            {cs.map((ch, i) => (
              <span key={i} className="hero-char">
                <b lang="zh-Hant">{ch.ch}</b>
                <small>{ch.sound}</small>
              </span>
            ))}
          </div>
          <p className="hero-mean">{x.meaning}</p>
          {c && <span className="hero-stage">{isMastered(c) ? '내 것이 된 성어' : `맞힌 횟수 ${c.stage} / ${MASTER}`}</span>}
        </section>
        <section className="card" aria-label="글자별 뜻">
          <h2>글자별 뜻</h2>
          <ul className="hun">
            {cs.map((ch, i) => (
              <li key={i}>
                <b lang="zh-Hant">{ch.ch}</b>
                <span>
                  {ch.hun} <em>{ch.shown}</em>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card story" aria-label={KIND_LABEL[x.kind]}>
          <span className="eyebrow">{KIND_LABEL[x.kind]}</span>
          <p>{x.story}</p>
        </section>
        <section className="card example" aria-label="오늘 바로 쓰는 예문">
          <span className="eyebrow red">오늘 바로 쓰는 예문</span>
          <p>{x.example}</p>
        </section>
        {(x.similar.length > 0 || x.opposite.length > 0) && (
          <section className="card" aria-label="비슷한 말과 반대말">
            {x.similar.length > 0 && (
              <div className="rel">
                <span className="label">비슷한 말</span>
                <div className="chips">
                  {x.similar.map((r) => (
                    <button key={r} type="button" className="chip" onClick={() => open(r)}>
                      {r} <small lang="zh-Hant">{BY_ID[r].hanja}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {x.opposite.length > 0 && (
              <div className="rel">
                <span className="label">반대말</span>
                <div className="chips">
                  {x.opposite.map((r) => (
                    <button key={r} type="button" className="chip opp" onClick={() => open(r)}>
                      {r} <small lang="zh-Hant">{BY_ID[r].hanja}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
        <div className="actions">
          <Button display="block" size="large" variant="weak" onClick={() => share(x)} loading={busy}>
            공유 카드 만들기
          </Button>
          {idx >= 0 && idx + 1 < todayIds.length ? (
            <Button
              display="block"
              size="large"
              onClick={() => {
                haptic('tickWeak');
                setData((d) => markViewed(d, today, todayIds[idx + 1]));
                history.replaceState({ s: 'detail', id: todayIds[idx + 1] }, '');
                setStatus('');
                setShareImg('');
                setNav({ s: 'detail', id: todayIds[idx + 1] });
              }}
            >
              다음 성어 보기
            </Button>
          ) : idx >= 0 && (fresh.length > 0 || review.length > 0) ? (
            <Button display="block" size="large" onClick={startQuiz}>
              퀴즈로 확인하기
            </Button>
          ) : null}
        </div>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="오늘의 사자성어 공유 카드 이미지" />}
        {foot}
      </div>
    );
  } else if (nav.s === 'quiz' && quiz[qi]) {
    const q = quiz[qi];
    const b = q.type === 'blank' ? blanked(q) : null;
    body = (
      <div className="page quiz">
        <div className="head head-back">
          {backBtn}
          <Paragraph.Text typography="t7" color="var(--sub)">{`${qi + 1} / ${quiz.length} · ${quizFresh.includes(q.id) ? '오늘의 성어' : '복습'}`}</Paragraph.Text>
        </div>
        <div className="pad">
          <ProgressBar progress={(qi + 1) / quiz.length} size="normal" animate />
        </div>
        <section className="card ask" aria-live="polite">
          <span className="eyebrow">{q.type === 'meaning' ? '뜻을 보고 성어 고르기' : '빈칸 한 글자 채우기'}</span>
          {q.type === 'meaning' ? (
            <p className="ask-mean">{q.idiom.meaning}</p>
          ) : (
            <>
              <p className="ask-blank" lang="zh-Hant">
                {b!.hanja}
              </p>
              <p className="ask-sound">{b!.sound}</p>
              <p className="ask-hint">{q.idiom.meaning}</p>
            </>
          )}
        </section>
        <div className={`choices ${q.type}`}>
          {q.choices.map((c, i) => {
            const state = picked === null ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
            return (
              <button key={c.key} type="button" className={`choice ${state}`} onClick={() => choose(i)} aria-pressed={picked === i} disabled={picked !== null && state === 'dim'}>
                <b>{state === 'right' ? `✓ ${c.main}` : state === 'wrong' ? `✕ ${c.main}` : c.main}</b>
                <small lang="zh-Hant">{c.sub}</small>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="actions">
            <p className={`feedback ${picked === q.answer ? 'ok' : 'no'}`}>
              {picked === q.answer ? '정답이에요! 잊을 때쯤 다시 만나요.' : `아쉬워요. 정답은 '${q.idiom.id}(${q.idiom.hanja})'. 내일 다시 나와요.`}
            </p>
            <Button display="block" size="large" onClick={next}>
              {qi + 1 >= quiz.length ? '결과 보기' : '다음 문제'}
            </Button>
          </div>
        )}
      </div>
    );
  } else if (nav.s === 'result') {
    const ids = [...new Set(quiz.map((q) => q.id))];
    const wrongIds = ids.filter((id) => results[id] === false);
    body = (
      <div className="page">
        <section className="card result-card rise" aria-live="polite">
          <img className="result-img" src={artUri('stamp')} alt="" />
          <Paragraph.Text typography="t6" color="var(--sub2)">
            오늘의 공부 끝
          </Paragraph.Text>
          <strong className="big-num">{`${score} / ${quiz.length}`}</strong>
          <p className="muted">{st ? `${st}일 연속 공부 중이에요. 이번 주 도장도 찍었어요.` : '내일도 와서 연속 기록을 이어 가요.'}</p>
          {newlyMastered.length > 0 && <p className="mine-new">{`내 것이 된 성어: ${newlyMastered.join(', ')}`}</p>}
        </section>
        {wrongIds.length > 0 && (
          <section className="card" aria-label="다시 볼 성어">
            <h2>내일 다시 나올 성어</h2>
            <ul className="idiom-list flat">
              {wrongIds.map((id) => (
                <IdiomRow key={id} x={BY_ID[id]} onOpen={open} />
              ))}
            </ul>
          </section>
        )}
        <div className="actions">
          <Button display="block" size="large" onClick={() => (setShelf('learned'), setQuery(''), go({ s: 'book' }))}>
            내 성어장 보기
          </Button>
          <Button display="block" size="large" variant="weak" color="dark" onClick={home}>
            처음 화면
          </Button>
        </div>
        {foot}
      </div>
    );
  } else if (nav.s === 'book') {
    const lists: Record<Shelf, Idiom[]> = { learned: myLearned, mastered: myMastered, wrong: myWrong };
    const found = query.trim() ? searchIdioms(query) : [];
    const empty: Record<Shelf, string> = {
      learned: '아직 배운 성어가 없어요.\n오늘의 3개를 보고 퀴즈를 풀어 보세요.',
      mastered: '다섯 번 맞힌 성어가 여기에 모여요.\n복습 퀴즈를 꾸준히 풀어 보세요.',
      wrong: '틀린 성어가 없어요. 잘하고 있어요!',
    };
    body = (
      <div className="page">
        <div className="head head-back">
          {backBtn}
          <h1>내 성어장</h1>
        </div>
        <div className="search">
          <span className="search-icon" aria-hidden>
            🔍
          </span>
          <input type="search" aria-label="성어 검색" placeholder="한글·초성(ㅇㅅㅇㅈ)·한자로 찾기" value={query} onChange={(e) => setQuery(e.target.value)} enterKeyHint="search" />
          {query && (
            <button type="button" className="search-clear" aria-label="검색어 지우기" onClick={() => setQuery('')}>
              ✕
            </button>
          )}
        </div>
        {query.trim() ? (
          <>
            <p className="result-count">{found.length ? `${IDIOMS.length}개 중 ${found.length}개` : ''}</p>
            {found.length ? (
              <ul className="idiom-list">
                {found.slice(0, 40).map((x) => (
                  <IdiomRow key={x.id} x={x} badge={stageBadge(x.id)} onOpen={open} />
                ))}
              </ul>
            ) : (
              <div className="empty">
                <img className="empty-img" src={artUri('scroll')} alt="" />
                <p>{`'${query.trim()}'에 맞는 성어가 없어요.\n초성(ㄱㅈㄱㄹ)이나 앞 두 글자로 찾아보세요.`}</p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="pad">
              <SegmentedControl size="large" value={shelf} onChange={(v) => (haptic('tickWeak'), setShelf(v as Shelf))}>
                <SegmentedControl.Item value="learned">{`배운 것 ${myLearned.length}`}</SegmentedControl.Item>
                <SegmentedControl.Item value="mastered">{`내 것 ${myMastered.length}`}</SegmentedControl.Item>
                <SegmentedControl.Item value="wrong">{`자주 틀린 것 ${myWrong.length}`}</SegmentedControl.Item>
              </SegmentedControl>
            </div>
            {lists[shelf].length ? (
              <ul className="idiom-list">
                {lists[shelf].map((x) => (
                  <IdiomRow key={x.id} x={x} badge={shelf === 'wrong' ? <span className="badge wrong">{`${data.cards[x.id].wrong}번 틀림`}</span> : stageBadge(x.id)} onOpen={open} />
                ))}
              </ul>
            ) : (
              <div className="empty">
                <img className="empty-img" src={artUri(shelf === 'mastered' ? 'stamp' : 'scroll')} alt="" />
                <p>{empty[shelf]}</p>
              </div>
            )}
          </>
        )}
        {foot}
      </div>
    );
  } else {
    const week = weekStamps(data.days, today);
    const viewed = data.today?.viewed ?? [];
    body = (
      <div className="page">
        <div className="head head-row">
          <div>
            <Paragraph.Text typography="t7" color="var(--sub)">
              {prettyDay(today)}
            </Paragraph.Text>
            <h1>하루 사자성어</h1>
          </div>
          <Button size="small" variant="weak" onClick={() => (haptic('tickWeak'), setShelf('learned'), setQuery(''), go({ s: 'book' }))}>
            내 성어장
          </Button>
        </div>

        <section className="card attend rise" aria-label="공부 기록">
          <div className="attend-head">
            <div>
              <span className="eyebrow">연속 공부</span>
              <p className="attend-num">
                <b>{`${st}일`}</b> · 배운 성어 {myLearned.length}개 · 내 것 {myMastered.length}개
              </p>
            </div>
          </div>
          <ol className="stamps" aria-label="이번 주 도장">
            {week.map((s, i) => (
              <li key={s.day} className={`stamp ${s.done ? 'done' : ''} ${s.day === today ? 'today' : ''} ${s.future ? 'future' : ''}`} aria-label={`${prettyDay(s.day)} ${s.done ? '공부함' : '도장 없음'}`}>
                <span className="stamp-mark" aria-hidden>
                  {s.done ? '✓' : ''}
                </span>
                <small>{s.day === today ? '오늘' : WEEK[i]}</small>
              </li>
            ))}
          </ol>
          <small className="attend-note">퀴즈를 푼 날 도장이 찍혀요 · 보상 없이 기록만 남아요</small>
        </section>

        <div className="sec-head pad">
          <h2>오늘의 사자성어</h2>
          <small>{`${viewed.length} / ${DAILY} 봤어요`}</small>
        </div>
        <ul className="today-list">
          {todayIds.map((id, i) => {
            const x = BY_ID[id];
            const seen = viewed.includes(id);
            return (
              <li key={id}>
                <button type="button" className={`today-card ${seen ? 'seen' : ''}`} onClick={() => open(id)}>
                  <span className="tc-num">{i + 1}</span>
                  <span className="tc-hanja" lang="zh-Hant">
                    {x.hanja}
                  </span>
                  <span className="tc-sound">
                    {x.id}
                    {seen && <em>봤어요</em>}
                  </span>
                  <span className="tc-mean">{x.meaning}</span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="actions">
          <Button display="block" size="xlarge" onClick={startQuiz} disabled={!fresh.length && !review.length}>
            {fresh.length ? `퀴즈로 확인하기 (오늘 ${fresh.length} + 복습 ${review.length})` : review.length ? `복습 퀴즈 ${review.length}개 풀기` : studiedToday ? '오늘 공부 완료 ✓' : '오늘은 복습할 성어가 없어요'}
          </Button>
        </div>
        <p className="note" role="status">
          {status}
        </p>

        {myWrong.length > 0 && (
          <section className="card" aria-label="자주 틀린 성어">
            <div className="sec-head">
              <h2>자주 틀린 성어</h2>
              <button type="button" className="link" onClick={() => (setShelf('wrong'), setQuery(''), go({ s: 'book' }))}>
                모두 보기 ›
              </button>
            </div>
            <ul className="idiom-list flat">
              {myWrong.slice(0, 3).map((x) => (
                <IdiomRow key={x.id} x={x} badge={<span className="badge wrong">{`${data.cards[x.id].wrong}번 틀림`}</span>} onOpen={open} />
              ))}
            </ul>
          </section>
        )}
        {foot}
      </div>
    );
  }

  return body;
}
