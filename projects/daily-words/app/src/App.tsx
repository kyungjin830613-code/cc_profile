import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button, ColorSchemeArea, ListHeader, ListRow, Paragraph, ProgressBar, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { DAILY, dueReviews, emptyData, grade, makeQuestion, pickToday, restore, seeded, shuffle, stats, todayKst, wrongNote, type Data, type Question } from './lib/study';
import { milestoneToday, streakLine, streakView } from './lib/streak';
import { plantStage, plantSvg, svgUri, toNextStage } from './lib/art';
import { cardMessage, cardModel, drawWordCard } from './lib/shareCard';
import { BY_ID, LEVEL_NAME, type Level } from './lib/words';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';

const STORE_KEY = 'words.v1';
type Screen = 'home' | 'learn' | 'quiz' | 'done';

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
function speak(text: string) {
  if (!canSpeak) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch {
    /* 발음 못 해도 괜찮다 */
  }
}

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

export default function App() {
  const dark = useDark();
  const box = useRef<HTMLDivElement>(null);
  // ColorSchemeArea는 TDS 색 변수를 자기 div에만 넣는다. 같은 변수를 html에도 복사해 바탕까지 맞춘다.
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

function Plant({ learned, size = 88 }: { learned: number; size?: number }) {
  const st = plantStage(learned);
  return <img key={st.id} className="plant" src={svgUri(plantSvg(st.id))} width={size} height={size} alt={`단어 화분: ${st.name}`} />;
}

function Week({ week }: { week: ReturnType<typeof streakView>['week'] }) {
  return (
    <ol className="week" aria-label="최근 7일 공부 기록">
      {week.map((d) => (
        <li key={d.day} className={`${d.done ? 'on' : ''}${d.today ? ' today' : ''}`} aria-label={`${d.label}요일 ${d.done ? '공부함' : '쉼'}`}>
          <span className="dot" aria-hidden>
            {d.done ? '✓' : ''}
          </span>
          <span className="wd" aria-hidden>
            {d.today ? '오늘' : d.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Main() {
  const [data, setData] = useState<Data>(emptyData);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(() => todayKst());
  const [screen, setScreen] = useState<Screen>('home');
  const [card, setCard] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [quiz, setQuiz] = useState<Question[]>([]);
  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [newSet, setNewSet] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [fresh, setFresh] = useState(false); // 이번 퀴즈로 오늘 기록이 새로 생겼는지
  const lock = useRef(false); // 연타 막기(보기·다음·공유)
  const sharing = useRef(false);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      setData(restore(raw));
      setLoaded(true);
    });
    const t = setInterval(() => setToday(todayKst()), 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data, loaded]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const todayIds = pickToday(data, today);
  // 오늘 단어를 고정해 둔다(레벨을 바꾸거나 다 배운 뒤에도 같은 날은 같은 단어)
  useEffect(() => {
    if (loaded && (!data.today || data.today.day !== today) && todayIds.length) setData((d) => ({ ...d, today: { day: today, ids: todayIds } }));
  }, [loaded, today, data.today, todayIds]);

  const newLeft = todayIds.filter((id) => !data.cards[id]);
  const reviews = dueReviews(data, today, todayIds);
  const sv = useMemo(() => streakView(data.days, today), [data.days, today]);
  const s = stats(data);
  const wrongs = useMemo(() => wrongNote(data), [data]);
  const mark = milestoneToday(data.days, today);
  const nextStage = toNextStage(s.learned);

  const closeGuide = () => {
    haptic();
    setData((d) => ({ ...d, guide: true }));
  };

  const startLearn = () => {
    setData((d) => (d.guide ? d : { ...d, guide: true }));
    setCard(0);
    setReveal(false);
    setScreen('learn');
    speak(BY_ID[todayIds[0]].en);
  };

  const startQuiz = () => {
    const rnd = seeded(`${today}:${Date.now()}`);
    const ids = shuffle([...newLeft, ...reviews.slice(0, 20)], rnd);
    if (!ids.length) {
      setStatus('오늘 풀 문제를 다 풀었어요. 내일 또 만나요!');
      return;
    }
    setData((d) => (d.guide ? d : { ...d, guide: true }));
    setFresh(!data.days.includes(today));
    setNewSet(newLeft);
    setQuiz(ids.map((id) => makeQuestion(id, rnd)));
    setQi(0);
    setPicked(null);
    setResults({});
    setStatus('');
    setShareImg('');
    lock.current = false;
    setScreen('quiz');
  };

  const choose = (i: number) => {
    if (picked !== null || lock.current) return;
    lock.current = true;
    const q = quiz[qi];
    const ok = i === q.answer;
    setPicked(i);
    setResults((r) => ({ ...r, [q.id]: ok }));
    setData((d) => grade(d, q.id, ok, today));
    haptic(ok ? 'success' : 'tickMedium');
    speak(q.word.en);
  };
  const next = () => {
    if (picked === null) return;
    haptic();
    if (qi + 1 >= quiz.length) {
      setScreen('done');
      if (fresh && milestoneToday(data.days, today)) haptic('confetti');
    } else {
      setQi(qi + 1);
      setPicked(null);
      lock.current = false;
    }
  };

  const changeLevel = (lv: Level) => setData((d) => ({ ...d, level: lv, today: d.today && d.today.ids.every((id) => d.cards[id]) ? d.today : null }));

  const share = async () => {
    if (sharing.current) return;
    let ids = todayIds.filter((id) => data.cards[id]);
    if (!ids.length) ids = quiz.map((q) => q.id);
    if (!ids.length) ids = Object.keys(data.cards).slice(-DAILY);
    if (!ids.length) return;
    sharing.current = true;
    setStatus('단어 카드를 만들고 있어요…');
    try {
      const m = cardModel(ids, today, sv.current, s.learned);
      const url = await drawWordCard(m);
      const r = await shareCard(url, `haru-eng-word-${today}.png`, cardMessage(m, await appLink()));
      setShareImg(r === 'show-image' || r === 'copied' ? url : '');
      setStatus(
        {
          'saved-shared': '사진첩에 카드를 저장하고 공유했어요.',
          saved: '사진첩에 카드를 저장했어요.',
          'web-shared': '',
          copied: '문구를 복사했어요. 카드는 아래 이미지를 길게 눌러 저장해 주세요.',
          'show-image': '아래 이미지를 길게 눌러 저장해 주세요.',
          cancelled: '',
        }[r],
      );
    } catch {
      setStatus('카드를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      sharing.current = false;
    }
  };

  const shareBlock = (
    <>
      <p className="note" role="status">
        {status}
      </p>
      {shareImg && (
        <figure className="share-img">
          <img src={shareImg} alt="오늘의 단어 카드" />
          <Button size="small" variant="weak" color="dark" onClick={() => setShareImg('')}>
            카드 닫기
          </Button>
        </figure>
      )}
    </>
  );

  if (!loaded) return <div className="page boot" aria-busy="true" />;

  if (screen === 'learn' && todayIds[card]) {
    const w = BY_ID[todayIds[card]];
    return (
      <div className="page">
        <div className="pad top-gap">
          <ProgressBar progress={(card + 1) / todayIds.length} size="normal" animate />
          <Paragraph.Text typography="t6" color="var(--sub)">{`오늘의 단어 ${card + 1} / ${todayIds.length}`}</Paragraph.Text>
        </div>
        <section key={w.id} className="flash pop" aria-live="polite">
          <span className="pos">{w.pos}</span>
          <strong className="en">{w.en}</strong>
          {canSpeak && (
            <Button size="small" variant="weak" onClick={() => speak(w.en)}>
              🔊 발음 듣기
            </Button>
          )}
          {reveal ? (
            <p className="ko pop">{w.ko}</p>
          ) : (
            <Button
              size="medium"
              variant="weak"
              color="dark"
              onClick={() => {
                haptic();
                setReveal(true);
              }}
            >
              뜻 보기
            </Button>
          )}
        </section>
        <div className="actions">
          {card + 1 < todayIds.length ? (
            <Button
              display="block"
              size="large"
              onClick={() => {
                haptic();
                setCard((c) => Math.min(c + 1, todayIds.length - 1));
                setReveal(false);
                speak(BY_ID[todayIds[Math.min(card + 1, todayIds.length - 1)]].en);
              }}
            >
              다음 단어
            </Button>
          ) : (
            <Button display="block" size="large" onClick={startQuiz}>
              외웠어요, 퀴즈 풀기
            </Button>
          )}
          <Button display="block" size="medium" variant="weak" color="dark" onClick={() => setScreen('home')}>
            처음 화면
          </Button>
        </div>
      </div>
    );
  }

  if (screen === 'quiz' && quiz[qi]) {
    const q = quiz[qi];
    return (
      <div className="page">
        <div className="pad top-gap">
          <ProgressBar progress={(qi + 1) / quiz.length} size="normal" animate />
          <Paragraph.Text typography="t6" color="var(--sub)">{`${qi + 1} / ${quiz.length} · ${newSet.includes(q.id) ? '오늘의 단어' : '복습'}`}</Paragraph.Text>
        </div>
        <section key={`${qi}:${q.id}`} className="flash pop">
          <span className="pos">{q.word.pos}</span>
          <strong className="en">{q.word.en}</strong>
          <Paragraph.Text typography="t6" color="var(--sub2)">
            알맞은 뜻을 골라 주세요
          </Paragraph.Text>
        </section>
        <div className="actions">
          {q.choices.map((c, i) => {
            const state = picked === null ? '' : i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim';
            return (
              <div key={c} className={`choice ${state}`}>
                <Button display="block" size="large" variant="weak" color={state === 'right' ? 'primary' : state === 'wrong' ? 'danger' : 'dark'} onClick={() => choose(i)} aria-pressed={picked === i}>
                  {state === 'right' ? `✓ ${c}` : state === 'wrong' ? `✕ ${c}` : c}
                </Button>
              </div>
            );
          })}
        </div>
        {picked !== null && (
          <div className="actions">
            <Paragraph.Text typography="t6" color={picked === q.answer ? 'var(--blue)' : 'var(--red)'}>
              {picked === q.answer ? '맞았어요! 잊을 때쯤 다시 만나요.' : `괜찮아요. 뜻은 '${q.word.ko}'. 내일 다시 나와요.`}
            </Paragraph.Text>
            <Button display="block" size="large" onClick={next}>
              {qi + 1 >= quiz.length ? '오늘 공부 마치기' : '다음 문제'}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (screen === 'done') {
    const got = quiz.filter((q) => results[q.id]);
    const again = quiz.filter((q) => results[q.id] === false);
    const celebrate = fresh && mark;
    return (
      <div className="page">
        <section className="result top-gap" aria-live="polite">
          <Plant learned={s.learned} size={112} />
          <strong className="done-title">오늘의 공부 끝</strong>
          <Paragraph.Text typography="t6" color="var(--sub)">{sv.current >= 2 ? `${sv.current}일 연속 공부 중이에요` : '내일도 오면 연속 기록이 시작돼요'}</Paragraph.Text>
        </section>
        {celebrate ? (
          <section className="milestone pop" role="status">
            <span aria-hidden>🌱</span>
            <div>
              <strong>{`${mark}일 연속 공부했어요!`}</strong>
              <p>{mark === 3 ? '첫 번째 작은 습관이 생겼어요. 내일도 5단어만 해요.' : '꾸준히 이어 온 나에게 박수를 보내요.'}</p>
            </div>
          </section>
        ) : null}
        <div className="sum">
          <div>
            <b>{got.length}</b>
            <span>바로 떠올린 단어</span>
          </div>
          <div>
            <b>{again.length}</b>
            <span>내일 다시 볼 단어</span>
          </div>
        </div>
        <div className="actions">
          <Button display="block" size="large" onClick={share}>
            오늘 단어 카드 공유하기
          </Button>
          <Button display="block" size="medium" variant="weak" color="dark" onClick={() => setScreen('home')}>
            처음 화면
          </Button>
        </div>
        {shareBlock}
        <ul className="list">
          {quiz.map((q) => (
            <ListRow
              key={q.id}
              left={<span className="row-emoji">{results[q.id] ? '✓' : '↻'}</span>}
              contents={<ListRow.Texts type="2RowTypeA" top={q.word.en} bottom={`${q.word.pos} · ${q.word.ko}`} />}
            />
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="head">
        <h1>하루 영단어</h1>
        <Paragraph.Text typography="t6" color="var(--sub)">
          하루 5단어, 잊을 때쯤 다시 나오는 복습
        </Paragraph.Text>
      </div>

      {!data.guide && (
        <section className="guide pop" aria-label="처음 사용 안내">
          <strong>처음 오셨네요! 이렇게 해요</strong>
          <ol>
            <li>
              <b>1</b>오늘의 단어 5개를 카드로 넘겨 봐요
            </li>
            <li>
              <b>2</b>4지선다로 뜻을 골라 확인해요
            </li>
            <li>
              <b>3</b>잊을 때쯤 복습으로 다시 나와요
            </li>
          </ol>
          <p>가입 없이 바로 시작해요. 기록은 이 기기에만 저장돼요.</p>
          <div className="row2">
            {newLeft.length > 0 ? (
              <Button size="medium" onClick={startLearn}>
                바로 시작하기
              </Button>
            ) : null}
            <Button size="medium" variant="weak" onClick={closeGuide}>
              알겠어요
            </Button>
          </div>
        </section>
      )}

      <section className="hero">
        <div className="hero-top">
          <Plant learned={s.learned} />
          <div className="hero-text">
            <Paragraph.Text typography="t6" color="var(--sub2)">
              연속 공부
            </Paragraph.Text>
            <strong className="big-num">{sv.current}일</strong>
            <span className="hero-line">{streakLine(sv, s.learned)}</span>
          </div>
        </div>
        <Week week={sv.week} />
        <p className="hero-stats">{`배운 단어 ${s.learned}개 · 완전히 외운 단어 ${s.mastered}개${sv.best >= 2 ? ` · 가장 길게 ${sv.best}일` : ''}`}</p>
        <p className="hero-plant">{nextStage ? `단어 화분: ${plantStage(s.learned).name} · ${nextStage.left}단어 더 배우면 ${nextStage.name}` : `단어 화분: ${plantStage(s.learned).name}`}</p>
      </section>

      {mark ? (
        <section className="milestone" role="status">
          <span aria-hidden>🌱</span>
          <div>
            <strong>{`오늘로 ${mark}일 연속!`}</strong>
            <p>{mark === 3 ? '첫 번째 작은 습관이 생겼어요.' : '꾸준히 이어 온 기록이에요.'}</p>
          </div>
        </section>
      ) : null}

      <div className="pad">
        <SegmentedControl value={data.level} onChange={(v: string) => changeLevel(v as Level)}>
          {(Object.keys(LEVEL_NAME) as Level[]).map((lv) => (
            <SegmentedControl.Item key={lv} value={lv}>
              {LEVEL_NAME[lv]}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>

      <ListHeader title={<ListHeader.TitleParagraph typography="t5" fontWeight="bold">{`오늘의 단어 ${todayIds.length - newLeft.length}/${todayIds.length || DAILY}`}</ListHeader.TitleParagraph>} />
      {todayIds.length ? (
        <ul className="list">
          {todayIds.map((id) => {
            const w = BY_ID[id];
            const done = !!data.cards[id];
            return (
              <ListRow
                key={id}
                left={<span className="row-emoji">{done ? '✅' : '📖'}</span>}
                contents={<ListRow.Texts type="2RowTypeA" top={w.en} bottom={done ? `${w.pos} · ${w.ko}` : `${w.pos} · 뜻은 공부하면서 확인해요`} />}
                right={
                  canSpeak ? (
                    <Button size="small" variant="weak" color="dark" aria-label={`${w.en} 발음 듣기`} onClick={() => speak(w.en)}>
                      🔊
                    </Button>
                  ) : undefined
                }
              />
            );
          })}
        </ul>
      ) : (
        <p className="empty">{`${LEVEL_NAME[data.level]} 단어를 모두 배웠어요! 다른 단계를 골라 보세요.`}</p>
      )}

      <div className="actions">
        {newLeft.length > 0 ? (
          <Button display="block" size="xlarge" onClick={startLearn}>
            오늘 단어 외우기
          </Button>
        ) : null}
        <Button display="block" size={newLeft.length ? 'large' : 'xlarge'} variant={newLeft.length ? 'weak' : 'fill'} onClick={startQuiz} disabled={!newLeft.length && !reviews.length}>
          {newLeft.length ? `바로 퀴즈 풀기 (새 ${newLeft.length} + 복습 ${reviews.length})` : reviews.length ? `복습 퀴즈 ${reviews.length}개 풀기` : sv.studiedToday ? '오늘 공부 완료 ✅' : '오늘은 복습할 단어가 없어요'}
        </Button>
      </div>

      {s.learned > 0 && (
        <>
          <ListHeader title={<ListHeader.TitleParagraph typography="t5" fontWeight="bold">자주 틀린 단어</ListHeader.TitleParagraph>} />
          {wrongs.length > 0 ? (
            <ul className="list">
              {wrongs.slice(0, 8).map((w) => (
                <ListRow key={w.id} contents={<ListRow.Texts type="2RowTypeA" top={w.en} bottom={`${w.pos} · ${w.ko}`} />} right={<Paragraph.Text typography="t7" color="var(--red)">{`${data.cards[w.id].wrong}번 헷갈림`}</Paragraph.Text>} />
              ))}
            </ul>
          ) : (
            <p className="empty">아직 헷갈린 단어가 없어요. 틀린 단어가 생기면 여기에 모아 둘게요.</p>
          )}
        </>
      )}

      {sv.studiedToday && (
        <div className="actions">
          <Button display="block" variant="weak" onClick={share}>
            오늘 단어 카드 공유하기
          </Button>
        </div>
      )}
      {shareBlock}
      <p className="foot">맞힌 단어는 1·3·7·14·30일 뒤에 다시 나오고, 틀린 단어는 다음 날 다시 나와요. 날짜는 한국 시간 기준이에요. 기록은 이 기기에만 저장돼요.{!inToss() && ' 지금은 토스 밖 미리보기 화면이에요.'}</p>
    </div>
  );
}
