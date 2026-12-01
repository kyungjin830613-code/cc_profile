import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, ColorSchemeArea, ListHeader, ListRow, Paragraph, ProgressBar, TextField, useAppearance } from '@toss/tds-mobile';
import { KEYWORDS, QUESTIONS } from './lib/keywords';
import { artSvg, lockSvg, svgUri } from './lib/art';
import { Q_COUNT, addFriend, countdown, dayOf, decodeCode, emptyData, encodeCode, finish, friendCodeError, isUnlocked, normalizeCode, pairOf, removeFriend, restore, resultOf, type Data } from './lib/quiz';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard, shareText } from './lib/toss';
import { drawShareCard } from './lib/shareImage';

const STORE_KEY = 'mykeyword2026.v1';
type Screen = 'intro' | 'start' | 'quiz' | 'analyzing' | 'result' | 'friends' | 'resolution';

const ART = KEYWORDS.map((k) => svgUri(artSvg(k.id)));
const LOCK = svgUri(lockSvg());

const INTRO = [
  { img: ART[3], title: '질문 8개, 1분이면 끝!', body: '올해를 떠올리며 마음 가는 보기를 골라 주세요.\n2026년을 한 단어로 정리해 드려요.' },
  { img: ART[6], title: '친구와 2026 궁합 보기', body: '결과에 나오는 6자리 코드를 친구와 주고받으면\n우리 둘의 2026 궁합을 볼 수 있어요.' },
  { img: LOCK, title: '1월 1일엔 다짐 카드', body: '내 키워드에 맞춘 2027 다짐 카드가\n새해 첫날에 열려요. 결과는 이 기기에만 저장돼요.' },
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

/** 링크로 받은 친구 코드(?friend=XXXXXX) */
function friendFromUrl(): string {
  try {
    const c = normalizeCode(new URLSearchParams(window.location.search).get('friend') ?? '');
    return decodeCode(c) ? c : '';
  } catch {
    return '';
  }
}

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('start');
  const [introStep, setIntroStep] = useState(0);
  const [q, setQ] = useState(0);
  const [draft, setDraft] = useState<number[]>([]);
  const [pickLock, setPickLock] = useState(false);
  const [codeInput, setCodeInput] = useState(friendFromUrl);
  const [nameInput, setNameInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const [linkFriend] = useState(friendFromUrl);
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      setScreen(!d.onboarded ? 'intro' : d.answers ? 'result' : 'start');
      setLoaded(true);
    });
    const t = setInterval(() => setNow(new Date()), 30_000);
    // 백그라운드에 있다 돌아오면 바로 시각을 맞춘다(1월 1일 잠금·D-day)
    const vis = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
      window.clearTimeout(timer.current);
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
  }, [screen, q]);

  const mine = data.answers ? resultOf(data.answers) : null;
  const myCode = useMemo(() => (data.answers ? encodeCode(data.answers) : ''), [data.answers]);
  const unlocked = isUnlocked(now);
  const cd = countdown(now);
  const linkPending = !!linkFriend && linkFriend !== myCode && !data.friends.some((f) => f.code === linkFriend);

  const go = (s: Screen) => {
    setStatus('');
    setCodeError('');
    setShareImg('');
    setScreen(s);
  };

  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    go(data.answers ? 'result' : 'start');
  };

  const startQuiz = () => {
    haptic('tickWeak');
    setDraft([]);
    setQ(0);
    setPickLock(false);
    go('quiz');
  };

  const pick = (opt: number) => {
    if (pickLock) return;
    haptic('tickWeak');
    const next = [...draft.slice(0, q), opt];
    setDraft(next);
    setPickLock(true);
    timer.current = window.setTimeout(() => {
      setPickLock(false);
      if (q + 1 < Q_COUNT) {
        setQ(q + 1);
        return;
      }
      setData((d) => finish(d, next, dayOf(new Date())));
      go('analyzing');
      timer.current = window.setTimeout(() => {
        haptic('success');
        go('result');
      }, 1400);
    }, 260);
  };

  const back = () => {
    if (pickLock) return;
    haptic('tickWeak');
    if (q === 0) go(data.answers ? 'result' : 'start');
    else setQ(q - 1);
  };

  // 휴대폰 뒤로 가기: 질문 중이면 이전 질문, 다른 화면이면 첫 화면(결과)으로
  const home: Screen = data.answers ? 'result' : 'start';
  const isSub = loaded && screen !== 'start' && screen !== 'result' && !(screen === 'intro' && !data.onboarded);
  useBackNav(isSub, () => {
    if (screen === 'analyzing') return true;
    if (screen === 'quiz') {
      window.clearTimeout(timer.current);
      setPickLock(false);
      if (q > 0) {
        setQ(q - 1);
        return true;
      }
    }
    go(home);
    return false;
  });

  const compare = () => {
    const c = normalizeCode(codeInput);
    const err = friendCodeError(c, myCode);
    if (err) {
      setCodeError(err);
      return;
    }
    haptic('success');
    setCodeError('');
    setData((d) => addFriend(d, c, nameInput, dayOf(new Date())));
    setViewing(c);
    setCodeInput('');
    setNameInput('');
  };

  const shareResult = async () => {
    if (mine === null || busy) return;
    setBusy(true);
    setStatus('공유 카드를 만드는 중이에요…');
    try {
      const k = KEYWORDS[mine];
      const url = await drawShareCard(mine, myCode);
      const msg = `[2026 나의 키워드] 내 올해 키워드는 '${k.name}'!\n“${k.summary}”\n내 궁합 코드 ${myCode} 를 넣으면 우리 둘의 2026 궁합을 볼 수 있어요.\n나도 해 보기: ${await appLink(`?friend=${myCode}`)}`;
      const r = await shareCard(url, `my-keyword-2026-${k.name}.png`, msg);
      if (r === 'saved-shared') setStatus('카드 이미지를 사진첩에 저장했어요. 공유창에 붙여 보내 보세요.');
      else if (r === 'saved') setStatus('카드 이미지를 사진첩에 저장했어요.');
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

  const shareCode = async () => {
    if (mine === null) return;
    const msg = `[2026 나의 키워드] 우리 둘의 2026 궁합 볼래? 내 코드는 ${myCode}\n테스트하고 이 코드를 넣어 줘: ${await appLink(`?friend=${myCode}`)}`;
    const r = await shareText(msg);
    setStatus(r === 'shared' ? '' : r === 'copied' ? '코드와 링크를 복사했어요. 친구에게 붙여 보내 주세요.' : `내 코드는 ${myCode} 예요. 친구에게 알려 주세요.`);
  };

  const shareResolution = async () => {
    if (mine === null) return;
    const k = KEYWORDS[mine];
    const msg = `[2027 다짐 카드] 2026년 내 키워드는 '${k.name}'\n새해 다짐: ${k.resolve}\n나도 해 보기: ${await appLink()}`;
    const r = await shareText(msg);
    setStatus(r === 'copied' ? '다짐 문구를 복사했어요.' : '');
  };

  if (!loaded) return <div className="page" />;

  const foot = <p className="foot">재미로 보는 테스트입니다. 점수나 순위는 없어요.{!inToss() && ' (지금은 토스 밖 미리보기 화면이에요)'}</p>;
  const needTest = (
    <div className="empty">
      <p className="empty-emoji" aria-hidden>
        🗝️
      </p>
      <p>먼저 내 2026 키워드를 알아봐야 해요.</p>
      <Button size="medium" onClick={startQuiz}>
        테스트 시작하기
      </Button>
    </div>
  );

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
        <section className="intro-body" key={introStep}>
          <img className="intro-img rise" src={s.img} alt="" />
          <h1>{s.title}</h1>
          <p>{s.body}</p>
          <div className="dots" aria-label={`${introStep + 1} / ${INTRO.length}`}>
            {INTRO.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
        </section>
        <div className="actions">
          <Button display="block" size="xlarge" onClick={() => (introStep + 1 < INTRO.length ? setIntroStep(introStep + 1) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '시작하기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'quiz') {
    const Q = QUESTIONS[q];
    body = (
      <div className="page quiz">
        <div className="quiz-top">
          <Button size="small" variant="weak" color="dark" onClick={back} aria-label={q === 0 ? '처음으로' : '이전 질문'}>
            ‹ 이전
          </Button>
          <span className="count" aria-live="polite">{`${q + 1} / ${Q_COUNT}`}</span>
        </div>
        <div className="pad">
          <ProgressBar progress={(q + 1) / Q_COUNT} size="normal" animate />
        </div>
        <div className="head" key={`h${q}`}>
          <span className="qnum">{`Q${q + 1}`}</span>
          <h1 className="rise">{Q.title}</h1>
        </div>
        <div className="options" role="group" aria-label="보기 4개" key={`o${q}`}>
          {Q.options.map((o, i) => (
            <button key={i} type="button" className={`opt ${draft[q] === i ? 'sel' : ''}`} style={{ animationDelay: `${i * 50}ms` }} aria-pressed={draft[q] === i} onClick={() => pick(i)}>
              <span className="opt-emoji" aria-hidden>
                {o.emoji}
              </span>
              <span className="opt-label">{o.label}</span>
            </button>
          ))}
        </div>
        {foot}
      </div>
    );
  } else if (screen === 'analyzing') {
    body = (
      <div className="page analyzing">
        <div className="spin-art" aria-hidden>
          {[0, 5, 10, 15].map((i) => (
            <img key={i} src={ART[i]} alt="" />
          ))}
        </div>
        <h1>올해를 한 단어로 정리하는 중…</h1>
        <p className="note">잠시만 기다려 주세요</p>
      </div>
    );
  } else if (screen === 'result' && mine !== null) {
    const k = KEYWORDS[mine];
    body = (
      <div className="page result-page">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            2026년, 나의 한 해를 한 단어로 하면
          </Paragraph.Text>
        </div>
        <section className="hero">
          <img className="hero-art pop" src={ART[k.id]} alt={`${k.name} 그림`} />
          <strong className="kw-name">{k.name}</strong>
          <p className="summary">{k.summary}</p>
        </section>
        <section className="card">
          <h2>나의 강점 3가지</h2>
          <ol className="strengths">
            {k.strengths.map((s, i) => (
              <li key={s}>
                <b>{i + 1}</b>
                {s}
              </li>
            ))}
          </ol>
        </section>
        <section className="card quote">
          <h2>2027년에 어울리는 다짐</h2>
          <p>{`“${k.resolve}”`}</p>
        </section>
        <section className="card">
          <h2>나의 행운 색</h2>
          <div className="lucky">
            <span className="pill">
              <i className="swatch" style={{ background: k.luckyHex }} aria-hidden />
              {k.luckyColor}
            </span>
          </div>
        </section>
        <section className="card code-card">
          <h2>내 궁합 코드</h2>
          <strong className="code" aria-label={`내 코드 ${myCode.split('').join(' ')}`}>
            {myCode}
          </strong>
          <Paragraph.Text typography="t7" color="var(--sub)">
            친구가 이 코드를 넣으면 우리 둘의 2026 궁합을 볼 수 있어요.
          </Paragraph.Text>
        </section>
        {linkPending && (
          <section className="card invite">
            <h2>친구가 보낸 코드가 있어요</h2>
            <Paragraph.Text typography="t7" color="var(--sub2)">{`코드 ${linkFriend}로 우리 둘의 궁합을 바로 볼 수 있어요.`}</Paragraph.Text>
            <Button size="medium" onClick={() => go('friends')}>
              친구와 궁합 보기
            </Button>
          </section>
        )}
        <div className="actions">
          <Button display="block" size="xlarge" onClick={shareResult} loading={busy}>
            결과 카드 공유하기
          </Button>
          <div className="row2">
            <Button display="block" size="large" variant="weak" onClick={() => go('friends')}>
              친구와 비교하기
            </Button>
            <Button display="block" size="large" variant="weak" onClick={() => go('resolution')}>
              {unlocked ? '2027 다짐 카드' : `다짐 카드 D-${cd.dday}`}
            </Button>
          </div>
        </div>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 결과 카드 이미지" />}
        <ul className="list">
          <ListRow onClick={startQuiz} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">🔄</span>} contents={<ListRow.Texts type="2RowTypeA" top="다시 해 보기" bottom="새로 고르면 결과가 바뀔 수 있어요" />} />
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">💡</span>} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        {foot}
      </div>
    );
  } else if (screen === 'friends') {
    const v = viewing ? decodeCode(viewing) : null;
    const vf = viewing ? data.friends.find((f) => f.code === viewing) : undefined;
    const pair = v && mine !== null ? pairOf(mine, v.keyword) : null;
    body = (
      <div className="page friends">
        <div className="head">
          <h1>친구와 2026 궁합</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            친구의 6자리 코드를 넣어 보세요
          </Paragraph.Text>
        </div>
        {mine === null ? (
          needTest
        ) : (
          <>
            {pair && v && (
              <section className="card match pop" aria-live="polite">
                <Paragraph.Text typography="t7" color="var(--sub)">{`나 × ${vf?.name || '친구'}`}</Paragraph.Text>
                <div className="duo">
                  <figure>
                    <img src={ART[mine]} alt="" />
                    <figcaption>{`나 · ${KEYWORDS[mine].name}`}</figcaption>
                  </figure>
                  <span className="amp" aria-hidden>
                    ♥
                  </span>
                  <figure>
                    <img src={ART[v.keyword]} alt="" />
                    <figcaption>{`${vf?.name || '친구'} · ${KEYWORDS[v.keyword].name}`}</figcaption>
                  </figure>
                </div>
                <h2 className="pair-label">우리 둘의 2026 궁합</h2>
                <strong className="pair-title">{pair.title}</strong>
                <p className="pair-line">{pair.line}</p>
                <p className="pair-together">{`🤝 함께 해 보면 좋을 일: ${pair.together}`}</p>
                <div className="row2">
                  <Button size="medium" display="block" variant="weak" color="dark" onClick={() => setViewing(null)}>
                    닫기
                  </Button>
                  <Button
                    size="medium"
                    display="block"
                    variant="weak"
                    color="dark"
                    onClick={() => {
                      setData((d) => removeFriend(d, v ? viewing! : ''));
                      setViewing(null);
                    }}
                  >
                    목록에서 빼기
                  </Button>
                </div>
              </section>
            )}
            <section className="card form">
              <TextField variant="box" label="친구 코드" labelOption="sustain" placeholder="예: K7P2QX" maxLength={8} value={codeInput} onChange={(e) => (setCodeInput(e.target.value.toUpperCase()), setCodeError(''))} />
              <TextField variant="box" label="친구 이름(선택)" labelOption="sustain" placeholder="목록에 보일 이름" maxLength={12} value={nameInput} onChange={(e) => setNameInput(e.target.value)} />
              {codeError && <p className="error">{codeError}</p>}
              <Button display="block" size="large" disabled={normalizeCode(codeInput).length !== 6} onClick={compare}>
                궁합 보기
              </Button>
            </section>
            <section className="card my-code">
              <div>
                <Paragraph.Text typography="t7" color="var(--sub)">
                  내 코드
                </Paragraph.Text>
                <strong className="code small">{myCode}</strong>
              </div>
              <Button size="medium" variant="weak" onClick={shareCode}>
                친구에게 보내기
              </Button>
            </section>
            <p className="note" role="status">
              {status}
            </p>
            <ListHeader title={<ListHeader.TitleParagraph typography="t5" fontWeight="bold">{`친구 결과 모음 ${data.friends.length}명`}</ListHeader.TitleParagraph>} />
            {data.friends.length === 0 ? (
              <div className="empty">
                <p>아직 비교한 친구가 없어요.</p>
                <p>내 코드를 보내고 친구 코드를 받아 보세요.</p>
              </div>
            ) : (
              <ul className="list">
                {data.friends.map((f) => {
                  const fk = decodeCode(f.code)!.keyword;
                  return (
                    <ListRow
                      key={f.code}
                      onClick={() => (setViewing(f.code), window.scrollTo(0, 0))}
                      left={<img className="row-art" src={ART[fk]} alt="" />}
                      right={<span className="chev" aria-hidden>›</span>}
                      contents={<ListRow.Texts type="2RowTypeA" top={`${f.name || '친구'} · ${KEYWORDS[fk].name}`} bottom={pairOf(mine, fk).title} />}
                    />
                  );
                })}
              </ul>
            )}
          </>
        )}
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go(mine === null ? 'start' : 'result')}>
            {mine === null ? '처음 화면' : '내 결과로'}
          </Button>
        </div>
        {foot}
      </div>
    );
  } else if (screen === 'resolution') {
    const k = mine !== null ? KEYWORDS[mine] : null;
    body = (
      <div className="page resolution">
        <div className="head">
          <h1>2027 다짐 카드</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            {unlocked ? (now.getMonth() === 0 ? '새해 복 많이 받으세요! 내 키워드에 맞춘 다짐이에요' : '내 키워드에 맞춘 2027년 다짐이에요') : '2027년 1월 1일에 열려요'}
          </Paragraph.Text>
        </div>
        {k === null ? (
          needTest
        ) : unlocked ? (
          <section className="card resolve-card pop">
            <img src={ART[k.id]} alt="" />
            <Paragraph.Text typography="t7" color="var(--sub)">{`2026년 나의 키워드 · ${k.name}`}</Paragraph.Text>
            <strong className="resolve-line">{k.resolve}</strong>
            <h2>작게 시작하는 실천 3가지</h2>
            <ul className="plan">
              {k.plan.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <Button display="block" size="large" onClick={shareResolution}>
              다짐 공유하기
            </Button>
          </section>
        ) : (
          <section className="card locked">
            <img className="float" src={LOCK} alt="잠긴 다짐 카드" />
            <strong className="dday">{`D-${cd.dday}`}</strong>
            <p className="left">{`${cd.days}일 ${cd.hours}시간 ${cd.minutes}분 남았어요`}</p>
            <Paragraph.Text typography="t7" color="var(--sub2)">{`'${k.name}' 키워드에 맞춘 다짐과 작은 실천 3가지가 새해 첫날 열려요. 그때 다시 들러 주세요!`}</Paragraph.Text>
          </section>
        )}
        <p className="note" role="status">
          {status}
        </p>
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go(mine === null ? 'start' : 'result')}>
            {mine === null ? '처음 화면' : '내 결과로'}
          </Button>
        </div>
        {foot}
      </div>
    );
  } else {
    body = (
      <div className="page start">
        <section className="start-hero">
          <div className="tiles" aria-hidden>
            {[8, 3, 15, 1].map((i, n) => (
              <img key={i} src={ART[i]} alt="" style={{ animationDelay: `${n * 0.4}s` }} />
            ))}
          </div>
          <span className="year">2026 연말 결산</span>
          <h1>{'2026년, 나는\n어떤 한 해를 보냈을까?'}</h1>
          <p>질문 8개에 답하면 올해를 한 단어로 정리해 드려요.</p>
          <div className="facts">
            <span>질문 8개</span>
            <span>1분</span>
            <span>키워드 16가지</span>
          </div>
        </section>
        <div className="actions">
          <Button display="block" size="xlarge" onClick={startQuiz}>
            {data.answers ? '다시 해 보기' : '테스트 시작하기'}
          </Button>
          {data.answers && (
            <Button display="block" size="large" variant="weak" onClick={() => go('result')}>
              내 결과 보기
            </Button>
          )}
        </div>
        {linkPending && (
          <section className="card invite">
            <h2>친구가 궁합을 보자고 했어요</h2>
            <Paragraph.Text typography="t7" color="var(--sub2)">{`테스트를 마치면 코드 ${linkFriend}로 우리 둘의 궁합을 볼 수 있어요.`}</Paragraph.Text>
          </section>
        )}
        <ul className="list">
          <ListRow onClick={() => go('friends')} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">👯</span>} contents={<ListRow.Texts type="2RowTypeA" top="친구 결과 모음" bottom={data.friends.length ? `${data.friends.length}명과 궁합을 봤어요` : '코드를 주고받아 궁합을 봐요'} />} />
          <ListRow onClick={() => go('resolution')} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">{unlocked ? '🔓' : '🔒'}</span>} contents={<ListRow.Texts type="2RowTypeA" top="2027 다짐 카드" bottom={unlocked ? '지금 열 수 있어요' : `1월 1일에 열려요 · D-${cd.dday}`} />} />
        </ul>
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
