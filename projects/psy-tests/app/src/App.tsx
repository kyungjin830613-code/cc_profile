import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ProgressBar, useAppearance } from '@toss/tds-mobile';
import { TESTS, resultById, testById, type PsyTest, type Result } from './lib/tests';
import { blankSvg, charSvg, lockSvg, svgUri } from './lib/art';
import { TIER_TITLE, bestOf, linkQuery, pairLine, parseShared, resultOf, tierOf, worstOf } from './lib/engine';
import { kstDay, newIndex, nextOpenIn, openCount, openDay, prettyDay } from './lib/schedule';
import { STORE_KEY, daysAgoText, emptyData, lastWeek, recordResult, recordVisit, restore, seenCount, serialize, streak, type Data } from './lib/store';
import { NOTICE } from './lib/banned';
import { useBackNav } from './lib/backNav';
import { drawShareCard } from './lib/shareImage';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard, shareText } from './lib/toss';

type Screen = 'intro' | 'home' | 'quiz' | 'analyzing' | 'result' | 'friend' | 'dex';
type Nav = { s: Screen; t?: string; r?: string };
type Quiz = { tid: string; q: number; answers: number[]; dir: 1 | -1 };

const ART = new Map<string, string>();
for (const t of TESTS) for (const r of t.results) ART.set(`${t.id}/${r.id}`, svgUri(charSvg(r.art)));
const art = (t: PsyTest, r: Result) => ART.get(`${t.id}/${r.id}`)!;
const BLANK = svgUri(blankSvg());
const LOCK = svgUri(lockSvg());
const ANALYZE_MS = 2000;
const TOTAL_RESULTS = TESTS.reduce((n, t) => n + t.results.length, 0);
const WEEK = '일월화수목금토';

const INTRO = [
  { imgs: [art(TESTS[0], TESTS[0].results[1]), art(TESTS[2], TESTS[2].results[0]), art(TESTS[1], TESTS[1].results[5])], title: '질문 10개, 1분이면 끝', body: '마음 가는 보기를 고르면\n나를 닮은 캐릭터를 찾아 드려요.' },
  { imgs: [art(TESTS[4], TESTS[4].results[0]), art(TESTS[3], TESTS[3].results[5])], title: '친구에게 보내고 궁합 보기', body: '결과 카드를 보내면 친구도 해 볼 수 있어요.\n둘의 결과로 궁합을 알려 드려요.' },
  { imgs: [LOCK, art(TESTS[7], TESTS[7].results[4])], title: '매주 새 테스트가 열려요', body: '처음엔 4개, 그다음엔 일주일에 하나씩.\n결과는 이 기기에만 저장돼요.' },
];

const ANALYZE_LINES = ['고른 답을 모으는 중…', '나를 닮은 캐릭터를 찾는 중…', '결과 카드를 그리는 중…'];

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

/** 두 색 섞기(#rrggbb) */
function mix(a: string, b: string, k: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v * k + y[i] * (1 - k)).toString(16).padStart(2, '0')).join('');
}

function themeVars(t: PsyTest | undefined, dark: boolean): CSSProperties {
  if (!t) return {};
  return { '--accent': dark ? t.dark : t.color, '--soft': dark ? mix(t.dark, '#1b1e2c', 0.16) : t.soft } as CSSProperties;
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

export default function App() {
  const dark = useDark();
  const reduced = useReducedMotion();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stack, setStack] = useState<Nav[]>([{ s: 'home' }]);
  const [introStep, setIntroStep] = useState(0);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [pickLock, setPickLock] = useState(false);
  const [lineIdx, setLineIdx] = useState(0);
  const [linkOpen, setLinkOpen] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const today = kstDay(now);
  const nav = stack[stack.length - 1];
  const screen = nav.s;

  // 처음: 저장 값 복원 → 친구 링크 확인 → 첫 화면
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      let d = recordVisit(restore(raw), kstDay(Date.now()));
      const shared = parseShared(window.location.search);
      let first: Nav[] = d.onboarded ? [{ s: 'home' }] : [{ s: 'intro' }];
      if (shared) {
        d = { ...d, onboarded: true, friend: { t: shared.t.id, r: shared.r.id } };
        setLinkOpen([shared.t.id]);
        first = [{ s: 'home' }, { s: 'friend' }];
        try {
          window.history.replaceState(window.history.state, '', window.location.pathname);
        } catch {
          /* 주소를 못 바꿔도 화면은 뜬다 */
        }
      }
      setData(d);
      setStack(first);
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  // 시계: 30초마다, 앱에 돌아오면 바로(자정이 지나면 도장·새 테스트 공개가 바뀐다)
  useEffect(() => {
    // 날짜가 바뀌면 방문 도장도 찍는다
    const tick = () => {
      const ms = Date.now();
      setNow(ms);
      setData((d) => recordVisit(d, kstDay(ms)));
    };
    const t = setInterval(tick, 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', tick);
      window.clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, nav.t, nav.r, quiz?.q]);
  // 분석 중 문구 바꾸기
  useEffect(() => {
    if (screen !== 'analyzing') return;
    const t = setInterval(() => setLineIdx((i) => Math.min(i + 1, ANALYZE_LINES.length - 1)), ANALYZE_MS / 3);
    return () => clearInterval(t);
  }, [screen]);

  const clear = () => {
    setStatus('');
    setShareImg('');
  };
  const push = (n: Nav) => {
    clear();
    setStack((s) => [...s, n]);
  };
  const replace = (n: Nav) => {
    clear();
    setStack((s) => [...s.slice(0, -1), n]);
  };
  const goHome = () => {
    clear();
    window.clearTimeout(timer.current);
    setPickLock(false);
    setStack([{ s: 'home' }]);
  };
  const pop = () => {
    clear();
    window.clearTimeout(timer.current);
    setPickLock(false);
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : [{ s: 'home' }]));
  };

  // 휴대폰 뒤로 가기: 질문 중이면 이전 질문, 분석 중이면 그대로, 그 밖에는 이전 화면
  useBackNav(loaded && stack.length > 1, () => {
    if (screen === 'analyzing') return true;
    if (screen === 'quiz' && quiz && quiz.q > 0) {
      window.clearTimeout(timer.current);
      setPickLock(false);
      setQuiz({ ...quiz, q: quiz.q - 1, dir: -1 });
      return true;
    }
    pop();
    return stack.length - 1 > 1;
  });

  const opened = openCount(today);
  // 친구가 보낸 테스트는 새로고침 뒤에도 열린 채로 둔다(목록의 '친구가 보낸 결과'와 어긋나지 않게)
  const isOpen = (t: PsyTest) => TESTS.indexOf(t) < opened || linkOpen.includes(t.id) || !!data.results[t.id] || data.friend?.t === t.id;
  const next = nextOpenIn(today);
  const newIdx = newIndex(today);

  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    if (stack.length > 1) pop();
    else replace({ s: 'home' });
  };

  const startQuiz = (t: PsyTest) => {
    haptic('tickWeak');
    window.clearTimeout(timer.current);
    setPickLock(false);
    setQuiz({ tid: t.id, q: 0, answers: [], dir: 1 });
    if (screen === 'result') replace({ s: 'quiz', t: t.id });
    else push({ s: 'quiz', t: t.id });
  };

  const pick = (opt: number) => {
    if (pickLock || !quiz) return;
    const t = testById(quiz.tid)!;
    haptic('tickWeak');
    const answers = [...quiz.answers.slice(0, quiz.q), opt];
    setQuiz({ ...quiz, answers });
    setPickLock(true);
    timer.current = window.setTimeout(() => {
      setPickLock(false);
      if (quiz.q + 1 < t.questions.length) {
        setQuiz({ tid: t.id, q: quiz.q + 1, answers, dir: 1 });
        return;
      }
      const r = resultOf(t, answers)!;
      setData((d) => recordResult(d, t.id, r.id, kstDay(Date.now())));
      setLineIdx(0);
      replace({ s: 'analyzing', t: t.id, r: r.id });
      timer.current = window.setTimeout(() => {
        haptic('success');
        replace({ s: 'result', t: t.id, r: r.id });
      }, ANALYZE_MS);
    }, 260);
  };

  const quizBack = () => {
    if (!quiz) return;
    haptic('tickWeak');
    window.clearTimeout(timer.current);
    setPickLock(false);
    if (quiz.q === 0) pop();
    else setQuiz({ ...quiz, q: quiz.q - 1, dir: -1 });
  };

  const shareResult = async (t: PsyTest, r: Result) => {
    if (busy) return;
    setBusy(true);
    setStatus('결과 카드를 만드는 중이에요…');
    try {
      const url = await drawShareCard(t, r);
      const link = await appLink(linkQuery(t.id, r.id));
      const msg = `[심심풀이 심리테스트] ${t.title}\n나는 '${r.name}'!\n“${r.summary}”\n너는 뭐가 나올까? 해 보면 우리 궁합도 알려 줘\n${link}`;
      const res = await shareCard(url, `simsim-${t.id}-${r.id}.png`, msg);
      if (res === 'saved-shared') setStatus('카드 이미지를 사진첩에 저장했어요. 공유창으로 링크를 보내 보세요.');
      else if (res === 'saved') setStatus('카드 이미지를 사진첩에 저장했어요.');
      else if (res === 'web-shared') setStatus('');
      else if (res === 'cancelled') setStatus('공유를 취소했어요.');
      else {
        setShareImg(url);
        setStatus(res === 'copied' ? '문구와 링크를 복사했어요. 아래 카드는 길게 눌러 저장할 수 있어요.' : '아래 카드를 길게 눌러 저장해서 보내 주세요.');
      }
    } finally {
      setBusy(false);
    }
  };

  const shareLink = async (t: PsyTest, r: Result) => {
    const link = await appLink(linkQuery(t.id, r.id));
    const msg = `[심심풀이 심리테스트] 나는 '${r.name}' 나왔어! 너도 「${t.title}」 해 보고 우리 궁합 보자\n${link}`;
    const res = await shareText(msg);
    setStatus(res === 'shared' ? '' : res === 'copied' ? '링크를 복사했어요. 친구에게 붙여 보내 주세요.' : '링크를 만들지 못했어요. 결과 카드로 보내 주세요.');
  };

  if (!loaded) return <div className="page" />;

  const foot = (
    <p className="foot">
      {NOTICE}
      <br />
      결과는 이 기기에만 저장돼요.{!inToss() && ' (지금은 토스 밖 미리보기 화면이에요)'}
    </p>
  );

  let body: ReactNode;
  let vars: CSSProperties = {};

  if (screen === 'intro') {
    const s = INTRO[introStep];
    body = (
      <div className="page intro">
        <div className="top-bar end">
          <button type="button" className="btn ghost small" onClick={finishIntro}>
            건너뛰기
          </button>
        </div>
        <section className="intro-body" key={introStep}>
          <div className={`intro-art n${s.imgs.length}`} aria-hidden>
            {s.imgs.map((src, i) => (
              <img key={i} src={src} alt="" className="bob" style={{ animationDelay: `${i * 0.35}s` }} />
            ))}
          </div>
          <h1>{s.title}</h1>
          <p>{s.body}</p>
          <div className="dots" role="img" aria-label={`${INTRO.length}장 중 ${introStep + 1}번째`}>
            {INTRO.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
        </section>
        <div className="actions">
          <button type="button" className="btn primary big" onClick={() => (introStep + 1 < INTRO.length ? setIntroStep(introStep + 1) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '테스트 보러 가기'}
          </button>
        </div>
        {foot}
      </div>
    );
  } else if (screen === 'quiz' && quiz) {
    const t = testById(quiz.tid)!;
    vars = themeVars(t, dark);
    const Q = t.questions[quiz.q];
    const n = t.questions.length;
    body = (
      <div className="page quiz">
        <div className="top-bar">
          <button type="button" className="btn ghost small" onClick={quizBack} aria-label={quiz.q === 0 ? '테스트 그만두기' : '이전 질문'}>
            ‹ 이전
          </button>
          <span className="quiz-title">{t.title}</span>
          <span className="count" aria-label={`${n}개 중 ${quiz.q + 1}번째 질문`}>{`${quiz.q + 1}/${n}`}</span>
        </div>
        <div className="pad">
          <ProgressBar progress={(quiz.q + 1) / n} size="normal" animate={!reduced} />
        </div>
        <section className={`q-card ${quiz.dir > 0 ? 'slide-next' : 'slide-prev'}`} key={`${t.id}-${quiz.q}`}>
          <span className="qnum">{`Q${quiz.q + 1}`}</span>
          <h1>{Q.q}</h1>
          <div className="options" role="group" aria-label={`보기 ${Q.o.length}개`}>
            {Q.o.map(([label], i) => {
              const sel = quiz.answers[quiz.q] === i;
              return (
                <button key={i} type="button" className={`opt ${sel ? 'sel' : ''}`} aria-pressed={sel} onClick={() => pick(i)} style={{ animationDelay: `${60 + i * 45}ms` }}>
                  <span className="opt-key" aria-hidden>
                    {'ABCD'[i]}
                  </span>
                  <span className="opt-label">{label}</span>
                </button>
              );
            })}
          </div>
        </section>
        {foot}
      </div>
    );
  } else if (screen === 'analyzing' && nav.t) {
    const t = testById(nav.t)!;
    vars = themeVars(t, dark);
    body = (
      <div className="page analyzing" role="status" aria-live="polite">
        <div className="spin" aria-hidden>
          {[0, 3, 6].map((i, k) => (
            <img key={i} src={art(t, t.results[i])} alt="" style={{ animationDelay: `${k * 0.18}s` }} />
          ))}
        </div>
        <h1>{ANALYZE_LINES[lineIdx]}</h1>
        <div className="bar" aria-hidden>
          <i />
        </div>
        <p className="note">{t.title}</p>
      </div>
    );
  } else if (screen === 'result' && nav.t && nav.r) {
    const t = testById(nav.t)!;
    const r = resultById(t, nav.r)!;
    vars = themeVars(t, dark);
    const best = bestOf(t, r);
    const worst = worstOf(t, r);
    const mine = data.results[t.id];
    const isMine = mine?.r === r.id;
    const fr = data.friend && data.friend.t === t.id ? resultById(t, data.friend.r) : undefined;
    body = (
      <div className="page result-page">
        <div className="top-bar">
          <button type="button" className="btn ghost small" onClick={pop} aria-label="뒤로">
            ‹ 뒤로
          </button>
          <span className="spacer" />
        </div>
        <section className="hero">
          <p className="kicker">{t.title}</p>
          <img className="hero-art pop" src={art(t, r)} alt={`${r.name} 캐릭터`} />
          <p className="hero-label">{isMine ? '나는' : '이 결과는'}</p>
          <h1 className="hero-name">{r.name}</h1>
          <p className="hero-sum">{r.summary}</p>
          <p className="says">{`“${r.says}”`}</p>
        </section>
        <section className="card">
          <h2>맞아 맞아, 이거 완전 나야</h2>
          <ul className="traits">
            {r.traits.map((s, i) => (
              <li key={s} className="rise" style={{ animationDelay: `${0.15 + i * 0.08}s` }}>
                <b aria-hidden>✓</b>
                {s}
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2>나와 궁합은?</h2>
          <div className="match2">
            <button type="button" className="mate" onClick={() => push({ s: 'result', t: t.id, r: best.id })}>
              <img src={art(t, best)} alt="" />
              <span className="mate-tag good">찰떡궁합</span>
              <strong>{best.name}</strong>
              <span className="mate-line">같이 있으면 둘 다 빛나요</span>
            </button>
            <button type="button" className="mate" onClick={() => push({ s: 'result', t: t.id, r: worst.id })}>
              <img src={art(t, worst)} alt="" />
              <span className="mate-tag">티격태격</span>
              <strong>{worst.name}</strong>
              <span className="mate-line">정반대라 배울 게 많아요</span>
            </button>
          </div>
        </section>
        {isMine && fr && (
          <section className="card friend-match pop">
            <h2>친구와 나의 궁합</h2>
            <div className="duo">
              <figure>
                <img src={art(t, r)} alt="" />
                <figcaption>{`나 · ${r.name}`}</figcaption>
              </figure>
              <span className="amp" aria-hidden>
                ♥
              </span>
              <figure>
                <img src={art(t, fr)} alt="" />
                <figcaption>{`친구 · ${fr.name}`}</figcaption>
              </figure>
            </div>
            <strong className="tier">{TIER_TITLE[tierOf(t, r, fr)]}</strong>
            <p className="pair-line">{pairLine(t, r, fr)}</p>
          </section>
        )}
        <div className="actions">
          <button type="button" className="btn primary big" onClick={() => shareResult(t, r)} disabled={busy}>
            {busy ? '카드 만드는 중…' : '결과 카드 공유하기'}
          </button>
          <div className="row2">
            <button type="button" className="btn soft" onClick={() => shareLink(t, r)}>
              링크 보내기
            </button>
            <button type="button" className="btn soft" onClick={() => startQuiz(t)}>
              {mine ? '다시 해 보기' : '나도 해 보기'}
            </button>
          </div>
        </div>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 결과 카드 이미지" />}
        <div className="actions">
          <button type="button" className="btn line" onClick={goHome}>
            다른 테스트 하러 가기
          </button>
        </div>
        {foot}
      </div>
    );
  } else if (screen === 'friend' && data.friend) {
    const t = testById(data.friend.t)!;
    const fr = resultById(t, data.friend.r)!;
    vars = themeVars(t, dark);
    const mineRec = data.results[t.id];
    const mine = mineRec ? resultById(t, mineRec.r) : undefined;
    body = (
      <div className="page friend">
        <div className="top-bar">
          <button type="button" className="btn ghost small" onClick={goHome} aria-label="처음 화면으로">
            ‹ 처음으로
          </button>
          <span className="spacer" />
        </div>
        <div className="head">
          <p className="kicker">친구가 결과를 보냈어요</p>
          <h1>{t.title}</h1>
        </div>
        <section className="hero">
          <img className="hero-art pop" src={art(t, fr)} alt={`${fr.name} 캐릭터`} />
          <p className="hero-label">친구는</p>
          <h2 className="hero-name">{fr.name}</h2>
          <p className="hero-sum">{fr.summary}</p>
        </section>
        <section className="card">
          <h2>친구는 이런 사람</h2>
          <ul className="traits">
            {fr.traits.slice(0, 3).map((s) => (
              <li key={s}>
                <b aria-hidden>✓</b>
                {s}
              </li>
            ))}
          </ul>
        </section>
        {mine ? (
          <section className="card friend-match">
            <h2>친구와 나의 궁합</h2>
            <div className="duo">
              <figure>
                <img src={art(t, mine)} alt="" />
                <figcaption>{`나 · ${mine.name}`}</figcaption>
              </figure>
              <span className="amp" aria-hidden>
                ♥
              </span>
              <figure>
                <img src={art(t, fr)} alt="" />
                <figcaption>{`친구 · ${fr.name}`}</figcaption>
              </figure>
            </div>
            <strong className="tier">{TIER_TITLE[tierOf(t, mine, fr)]}</strong>
            <p className="pair-line">{pairLine(t, mine, fr)}</p>
            <button type="button" className="btn soft" onClick={() => push({ s: 'result', t: t.id, r: mine.id })}>
              내 결과 보기
            </button>
          </section>
        ) : (
          <section className="card invite">
            <h2>나는 뭐가 나올까?</h2>
            <p className="sub">질문 {t.questions.length}개에 답하면 친구와의 궁합도 알려 드려요.</p>
          </section>
        )}
        <div className="actions">
          <button type="button" className="btn primary big" onClick={() => startQuiz(t)}>
            {mine ? '다시 해 보기' : '나도 해 보기'}
          </button>
          <button type="button" className="btn line" onClick={goHome}>
            다른 테스트 구경하기
          </button>
        </div>
        {foot}
      </div>
    );
  } else if (screen === 'dex') {
    const total = seenCount(data);
    body = (
      <div className="page dex">
        <div className="top-bar">
          <button type="button" className="btn ghost small" onClick={pop} aria-label="뒤로">
            ‹ 뒤로
          </button>
          <span className="spacer" />
        </div>
        <div className="head">
          <h1>내 결과 도감</h1>
          <p className="sub">{`만난 캐릭터 ${total}/${TOTAL_RESULTS} · 다시 해 보면 다른 친구를 만날 수도 있어요`}</p>
        </div>
        {total === 0 && (
          <div className="empty">
            <img src={BLANK} alt="" />
            <p>아직 만난 캐릭터가 없어요.</p>
            <p>테스트를 하면 결과가 여기에 모여요.</p>
            <button type="button" className="btn primary" onClick={goHome}>
              첫 테스트 하러 가기
            </button>
          </div>
        )}
        {TESTS.map((t) => {
          const rec = data.results[t.id];
          const open = isOpen(t);
          return (
            <section key={t.id} className="card dex-card" style={themeVars(t, dark)}>
              <div className="dex-head">
                <h2>{t.title}</h2>
                <span className="dex-count">{open ? `${rec?.seen.length ?? 0}/${t.results.length}` : `${prettyDay(openDay(TESTS.indexOf(t)))} 열려요`}</span>
              </div>
              {open && (
                <div className="dex-grid">
                  {t.results.map((r) => {
                    const seen = rec?.seen.includes(r.id);
                    return seen ? (
                      <button key={r.id} type="button" className={`dex-slot ${rec?.r === r.id ? 'latest' : ''}`} onClick={() => push({ s: 'result', t: t.id, r: r.id })} aria-label={`${r.name} 보기`}>
                        <img src={art(t, r)} alt="" />
                      </button>
                    ) : (
                      <span key={r.id} className="dex-slot blank" aria-hidden>
                        <img src={BLANK} alt="" />
                      </span>
                    );
                  })}
                </div>
              )}
              {open && rec && <p className="dex-last">{`최근 결과: ${resultById(t, rec.r)!.name} · ${daysAgoText(rec.day, today)}`}</p>}
            </section>
          );
        })}
        {foot}
      </div>
    );
  } else {
    // 처음 화면(테스트 목록)
    const days = lastWeek(data.visits, today);
    const st = streak(data.visits, today);
    const nextTest = next ? TESTS[next.index] : null;
    body = (
      <div className="page home">
        <header className="home-head">
          <p className="kicker">심심할 때 1분</p>
          <h1>심심풀이 심리테스트</h1>
          <p className="sub">질문 10개로 알아보는 귀여운 나</p>
        </header>
        <section className="card stamp-card" aria-label={`연속 방문 ${st}일째`}>
          <div className="stamp-top">
            <h2>{`연속 방문 ${st}일째`}</h2>
            <button type="button" className="btn ghost small" onClick={() => push({ s: 'dex' })}>
              {`도감 ${seenCount(data)}/${TOTAL_RESULTS}`}
            </button>
          </div>
          <ol className="stamps">
            {days.map((d) => (
              <li key={d.day} className={d.on ? 'on' : ''}>
                <span className="stamp" aria-hidden>
                  {d.on ? '★' : ''}
                </span>
                <span className="wd">{d.day === today ? '오늘' : WEEK[new Date(`${d.day}T00:00:00Z`).getUTCDay()]}</span>
              </li>
            ))}
          </ol>
          <p className="sub">들를 때마다 도장이 하나씩 찍혀요.</p>
        </section>
        {data.friend && (
          <button type="button" className="card friend-row" onClick={() => push({ s: 'friend' })}>
            <img src={art(testById(data.friend.t)!, resultById(testById(data.friend.t)!, data.friend.r)!)} alt="" />
            <span>
              <strong>친구가 보낸 결과 보기</strong>
              <span className="sub">{testById(data.friend.t)!.title}</span>
            </span>
            <span className="chev" aria-hidden>
              ›
            </span>
          </button>
        )}
        <h2 className="section-title">테스트 목록</h2>
        <ul className="tests">
          {TESTS.map((t, i) => {
            const open = isOpen(t);
            const rec = data.results[t.id];
            const mine = rec ? resultById(t, rec.r) : undefined;
            const thumb = mine ? art(t, mine) : art(t, t.results[(i * 3) % t.results.length]);
            if (!open) {
              return (
                <li key={t.id} className="test locked">
                  <img src={LOCK} alt="" />
                  <span className="test-text">
                    <strong>{i === next?.index ? '다음 주에 열리는 테스트' : '곧 열리는 테스트'}</strong>
                    <span className="sub">{`${prettyDay(openDay(i))} 열려요`}</span>
                  </span>
                  {i === next?.index && <span className="dday">{`D-${next.days}`}</span>}
                </li>
              );
            }
            return (
              <li key={t.id} style={themeVars(t, dark)}>
                <button type="button" className="test" onClick={() => (mine ? push({ s: 'result', t: t.id, r: mine.id }) : startQuiz(t))}>
                  <img src={thumb} alt="" />
                  <span className="test-text">
                    {i === newIdx && <span className="badge">이번 주 새 테스트</span>}
                    <strong>{t.title}</strong>
                    <span className="sub">{mine ? `내 결과: ${mine.name}` : `${t.blurb} · 질문 ${t.questions.length}개`}</span>
                  </span>
                  <span className="chev" aria-hidden>
                    ›
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {nextTest && next && (
          <section className="card next-card">
            <img src={LOCK} alt="" />
            <div>
              <p className="kicker">{`다음 테스트 D-${next.days}`}</p>
              <strong>{`${prettyDay(next.day)}에 새 테스트가 열려요`}</strong>
              <p className="sub">{`예고: ${nextTest.blurb}`}</p>
            </div>
          </section>
        )}
        <div className="actions">
          <button type="button" className="btn line" onClick={() => (setIntroStep(0), push({ s: 'intro' }))}>
            사용 방법 다시 보기
          </button>
        </div>
        {foot}
      </div>
    );
  }

  return (
    <div className="app" style={vars}>
      {body}
    </div>
  );
}
