import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Badge, Button, ColorSchemeArea, ListHeader, ListRow, Paragraph, ProgressBar, useAppearance } from '@toss/tds-mobile';
import { CARDS, CARD_COUNT, TOPICS, TOPIC_LABEL, type Topic } from './lib/cards';
import { backSvg, cardSvg, svgUri } from './lib/art';
import { addDays, badges, cardFor, collection, dayOf, draw, emptyData, isEvening, last7, newSalt, prettyDay, restore, setCheck, streak, type Check, type Data } from './lib/tarot';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { drawShareCard } from './lib/shareImage';
import { useBackNav } from './lib/backNav';

const STORE_KEY = 'tarot.v1';
type Screen = 'intro' | 'home' | 'pick' | 'result' | 'book';

const BACK = svgUri(backSvg());
const FRONT = CARDS.map((c) => svgUri(cardSvg(c.id)));
const CHECKS: { id: Check; label: string }[] = [
  { id: 'yes', label: '맞았어요' },
  { id: 'meh', label: '글쎄요' },
  { id: 'no', label: '아니었어요' },
];
const CHECK_LABEL: Record<Check, string> = { yes: '맞았어요', meh: '글쎄요', no: '아니었어요' };
const WEEK = '일월화수목금토';

const INTRO = [
  { img: BACK, title: '하루 한 장, 10초 타로', body: '오늘의 고민을 고르고 카드 한 장을 뒤집으면\n오늘 해 볼 만한 작은 조언이 나와요.' },
  { img: FRONT[17], title: '매일 와서 도장 찍기', body: '카드는 하루에 한 장만 뽑을 수 있어요.\n연속 출석 도장과 22장 카드 도감을 모아 보세요.' },
  { img: FRONT[18], title: "저녁엔 '맞았나요?'", body: '저녁에 오늘 카드가 맞았는지 체크해 보세요.\n재미로 보는 운세예요. 기록은 이 기기에만 저장돼요.' },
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

function CheckBox({ title, value, onPick }: { title: string; value?: Check; onPick: (c: Check) => void }) {
  return (
    <section className="card check" aria-label={title}>
      <h2>{title}</h2>
      {value ? (
        <Paragraph.Text typography="t6" color="var(--sub2)">{`'${CHECK_LABEL[value]}'로 기록했어요. 바꾸려면 다시 눌러 주세요.`}</Paragraph.Text>
      ) : (
        <Paragraph.Text typography="t6" color="var(--sub)">
          점수나 보상은 없어요. 나만 보는 기록이에요.
        </Paragraph.Text>
      )}
      <div className="row3">
        {CHECKS.map((c) => (
          <Button key={c.id} size="medium" display="block" variant={value === c.id ? 'fill' : 'weak'} color={value === c.id ? 'primary' : 'dark'} aria-pressed={value === c.id} onClick={() => onPick(c.id)}>
            {c.label}
          </Button>
        ))}
      </div>
    </section>
  );
}

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('home');
  const [introStep, setIntroStep] = useState(0);
  const [topic, setTopic] = useState<Topic>('love');
  const [flipped, setFlipped] = useState<number | null>(null);
  const [stampNew, setStampNew] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);
  const detailRef = useRef<HTMLElement>(null);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw, newSalt());
      setData(d);
      setScreen(d.onboarded ? 'home' : 'intro');
      setLoaded(true);
    });
    const t = setInterval(() => setNow(new Date()), 60_000);
    // 밤새 켜 두었다가 돌아와도 바로 오늘 날짜로(어제 날짜에 카드를 뽑지 않게)
    const vis = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
      timers.current.forEach((x) => window.clearTimeout(x));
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
  }, [screen]);

  const today = dayOf(now);
  const yesterday = addDays(today, -1);
  const days = useMemo(() => Object.keys(data.draws), [data.draws]);
  const todays = data.draws[today] ?? null;
  const yest = data.draws[yesterday] ?? null;
  const st = streak(days, today);
  const week = last7(days, today);
  const got = useMemo(() => collection(data), [data]);
  const badgeList = badges(days);
  const evening = isEvening(now);

  const go = (s: Screen) => {
    timers.current.forEach((x) => window.clearTimeout(x));
    timers.current = [];
    setStatus('');
    setShareImg('');
    setScreen(s);
  };

  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    go('home');
  };

  const chooseTopic = (t: Topic) => {
    haptic('tickWeak');
    setTopic(t);
    setFlipped(null);
    go('pick');
  };

  const pick = (slot: number) => {
    if (flipped !== null) return;
    haptic('softMedium');
    const at = new Date();
    setNow(at);
    setFlipped(slot);
    setData((d) => draw(d, dayOf(at), topic, slot));
    setStampNew(true);
    timers.current.push(
      window.setTimeout(() => haptic('success'), 650),
      window.setTimeout(() => go('result'), 1500),
    );
  };

  // 휴대폰 뒤로 가기: 안쪽 화면이면 처음 화면으로(카드를 뒤집는 중이면 결과로)
  const isSub = loaded && screen !== 'home' && !(screen === 'intro' && !data.onboarded);
  useBackNav(isSub, () => {
    if (screen === 'pick' && flipped !== null) {
      go('result');
      return true;
    }
    go('home');
    return false;
  });

  const check = (day: string, c: Check) => {
    haptic('tickWeak');
    setData((d) => setCheck(d, day, c));
  };

  const share = async () => {
    if (!todays || busy) return;
    setBusy(true);
    setStatus('공유 카드를 만드는 중이에요…');
    try {
      const card = CARDS[todays.card];
      const url = await drawShareCard(todays.card, todays.topic, today);
      const msg = `[오늘의 타로 한 장] ${prettyDay(today)} ${TOPIC_LABEL[todays.topic]} 고민에 뽑은 카드는 '${card.name}'\n“${card.line}”\n나도 한 장 뽑기: ${await appLink()}`;
      const r = await shareCard(url, `tarot-${today}.png`, msg);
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

  if (!loaded) return <div className="page" />;

  const foot = <p className="foot">재미로 보는 운세입니다. 중요한 결정은 스스로 판단하세요.{!inToss() && ' (지금은 토스 밖 미리보기 화면이에요)'}</p>;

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
  } else if (screen === 'pick') {
    const result = flipped !== null ? (todays?.card ?? cardFor(today, topic, data.salt)) : null;
    body = (
      <div className="page pick">
        <div className="head">
          <Badge size="small" variant="weak" color="blue">{`${TOPIC_LABEL[topic]} 고민`}</Badge>
          <h1>{flipped === null ? '마음이 가는 카드를\n한 장 골라 주세요' : '카드를 뒤집고 있어요'}</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            {flipped === null ? '고민을 떠올리며 천천히 눌러 보세요' : '잠시만요…'}
          </Paragraph.Text>
        </div>
        <div className="spread">
          {[0, 1, 2].map((slot) => (
            <button
              key={slot}
              type="button"
              className={`flip ${flipped === slot ? 'flipped chosen' : ''} ${flipped !== null && flipped !== slot ? 'gone' : ''}`}
              style={{ animationDelay: `${slot * 120}ms` }}
              onClick={() => pick(slot)}
              aria-label={`${slot + 1}번째 카드 뒤집기`}
              disabled={flipped !== null}
            >
              <span className="flip-inner">
                <img className="face back" src={BACK} alt="" />
                {result !== null && flipped === slot && <img className="face front" src={FRONT[result]} alt={CARDS[result].name} />}
              </span>
            </button>
          ))}
        </div>
        {flipped === null && (
          <div className="actions">
            <Button display="block" size="medium" variant="weak" color="dark" onClick={() => go('home')}>
              다른 고민 고르기
            </Button>
          </div>
        )}
        {foot}
      </div>
    );
  } else if (screen === 'result' && todays) {
    const card = CARDS[todays.card];
    body = (
      <div className="page result-page">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">{`${prettyDay(today)} · ${TOPIC_LABEL[todays.topic]} 고민`}</Paragraph.Text>
          <h1>오늘의 카드</h1>
        </div>
        <section className="hero-card">
          <img className="big-card glow" src={FRONT[card.id]} alt={card.name} />
          <strong className="card-name">{card.name}</strong>
          <span className="kw">{card.keyword}</span>
        </section>
        <section className="card">
          <h2>{`${TOPICS.find((t) => t.id === todays.topic)?.emoji} ${TOPIC_LABEL[todays.topic]} 조언`}</h2>
          <p className="advice">{card.advice[todays.topic]}</p>
        </section>
        <section className="card quote">
          <h2>오늘의 한 마디</h2>
          <p>{`“${card.line}”`}</p>
        </section>
        <section className="card">
          <h2>오늘의 행운</h2>
          <div className="lucky">
            <span className="pill">{`🔑 ${card.luckyWord}`}</span>
            <span className="pill">
              <i className="swatch" style={{ background: card.luckyHex }} aria-hidden />
              {card.luckyColor}
            </span>
          </div>
        </section>
        {evening && <CheckBox title="오늘 카드, 맞았나요?" value={todays.check} onPick={(c) => check(today, c)} />}
        <div className="actions">
          <Button display="block" size="xlarge" onClick={share} loading={busy}>
            결과 카드 공유하기
          </Button>
          <div className="row2">
            <Button display="block" size="large" variant="weak" onClick={() => go('book')}>
              도감 보기
            </Button>
            <Button display="block" size="large" variant="weak" color="dark" onClick={() => go('home')}>
              처음 화면
            </Button>
          </div>
        </div>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 결과 카드 이미지" />}
        {!evening && <p className="note">저녁 6시가 지나면 '오늘 카드, 맞았나요?'를 체크할 수 있어요.</p>}
        {foot}
      </div>
    );
  } else if (screen === 'book') {
    const d = detail !== null ? CARDS[detail] : null;
    body = (
      <div className="page book">
        <div className="head">
          <h1>카드 도감</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">{`모은 카드 ${got.length} / ${CARD_COUNT}장`}</Paragraph.Text>
        </div>
        <div className="pad">
          <ProgressBar progress={got.length / CARD_COUNT} size="normal" animate />
        </div>
        {got.length === 0 && (
          <div className="empty">
            <p className="empty-emoji" aria-hidden>
              🃏
            </p>
            <p>아직 모은 카드가 없어요.</p>
            <p>오늘의 카드를 뽑으면 여기에 한 장씩 채워져요.</p>
            <Button size="medium" onClick={() => go('home')}>
              오늘의 카드 뽑으러 가기
            </Button>
          </div>
        )}
        {d && (
          <section className="card detail" ref={detailRef}>
            <img src={FRONT[d.id]} alt={d.name} />
            <div>
              <h2>{d.name}</h2>
              <Paragraph.Text typography="t7" color="var(--violet)">
                {d.keyword}
              </Paragraph.Text>
              <p>{`“${d.line}”`}</p>
            </div>
          </section>
        )}
        <ul className="grid" aria-label="메이저 아르카나 22장">
          {CARDS.map((c) => {
            const has = got.includes(c.id);
            return (
              <li key={c.id}>
                <button type="button" className={`cell ${has ? 'has' : 'sil'} ${detail === c.id ? 'sel' : ''}`} disabled={!has} onClick={() => (setDetail(c.id), window.requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })))} aria-label={has ? c.name : '아직 못 뽑은 카드'}>
                  <img src={FRONT[c.id]} alt="" />
                  {!has && (
                    <span className="q" aria-hidden>
                      ?
                    </span>
                  )}
                </button>
                <span className="cell-name">{has ? c.name : '???'}</span>
              </li>
            );
          })}
        </ul>
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go('home')}>
            처음 화면
          </Button>
        </div>
        {foot}
      </div>
    );
  } else {
    body = (
      <div className="page home">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {prettyDay(today)}
          </Paragraph.Text>
          <h1>오늘의 타로 한 장</h1>
        </div>

        <section className="card streak">
          <div className="streak-top">
            <div className="streak-num">
              <Paragraph.Text typography="t7" color="var(--sub2)">
                연속 출석
              </Paragraph.Text>
              <strong className="big-num">{`${st}일`}</strong>
            </div>
            <div className="badges">
              {badgeList.map((b) => (
                <Badge key={b.days} size="small" variant={b.got ? 'fill' : 'weak'} color={b.got ? 'yellow' : 'elephant'}>
                  {b.got ? `${b.emoji} ${b.name}` : `${b.days}일 배지`}
                </Badge>
              ))}
            </div>
          </div>
          <ol className="stamps" aria-label="최근 7일 출석 도장">
            {week.map((w) => {
              const [y, m, dd] = w.day.split('-').map(Number);
              const isToday = w.day === today;
              return (
                <li key={w.day} className={`${w.done ? 'done' : ''} ${isToday ? 'today' : ''} ${isToday && w.done && stampNew ? 'stamp-new' : ''}`}>
                  <span className="stamp" aria-label={w.done ? '출석' : '빈 칸'}>
                    {w.done ? '★' : ''}
                  </span>
                  <small>{isToday ? '오늘' : WEEK[new Date(y, m - 1, dd).getDay()]}</small>
                </li>
              );
            })}
          </ol>
          {st === 0 && <Paragraph.Text typography="t7" color="var(--sub)">오늘 첫 도장을 찍어 보세요. 7일 연속이면 배지를 받아요.</Paragraph.Text>}
        </section>

        {yest && !yest.check && <CheckBox title={`어제 '${CARDS[yest.card].name}' 카드, 맞았나요?`} onPick={(c) => check(yesterday, c)} />}

        {todays ? (
          <>
            <section className="card today-card">
              <img src={FRONT[todays.card]} alt={CARDS[todays.card].name} />
              <div className="today-text">
                <Paragraph.Text typography="t7" color="var(--sub)">{`오늘 뽑은 카드 · ${TOPIC_LABEL[todays.topic]} 고민`}</Paragraph.Text>
                <strong>{CARDS[todays.card].name}</strong>
                <Paragraph.Text typography="t7" color="var(--sub2)">
                  카드는 하루에 한 장만 뽑을 수 있어요. 내일 또 만나요!
                </Paragraph.Text>
              </div>
            </section>
            <div className="actions">
              <Button display="block" size="xlarge" onClick={() => go('result')}>
                오늘 카드 다시 보기
              </Button>
            </div>
            {evening && <CheckBox title="오늘 카드, 맞았나요?" value={todays.check} onPick={(c) => check(today, c)} />}
          </>
        ) : (
          <section className="topics">
            <ListHeader title={<ListHeader.TitleParagraph typography="t5" fontWeight="bold">오늘의 고민 고르기</ListHeader.TitleParagraph>} />
            <div className="topic-grid">
              {TOPICS.map((t) => (
                <Button key={t.id} display="block" size="xlarge" variant="weak" onClick={() => chooseTopic(t.id)}>
                  {`${t.emoji} ${t.label}`}
                </Button>
              ))}
            </div>
            <p className="note">고민을 고르면 카드 3장이 나와요. 한 장만 뒤집어 보세요.</p>
          </section>
        )}

        <ul className="list">
          <ListRow
            onClick={() => go('book')}
            right={<span className="chev" aria-hidden>›</span>}
            left={<span className="row-emoji">📖</span>}
            contents={<ListRow.Texts type="2RowTypeA" top="카드 도감" bottom={got.length ? `${got.length} / ${CARD_COUNT}장 모았어요` : '아직 비어 있어요. 오늘 첫 장을 모아 보세요'} />}
          />
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">💡</span>} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
