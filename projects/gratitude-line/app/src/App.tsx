import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Badge, Button, ColorSchemeArea, ListRow, Paragraph, SegmentedControl, TextArea, useAppearance } from '@toss/tds-mobile';
import { questionFor } from './lib/questions';
import {
  BADGES, MAX_LEN, MOODS, STAGES, addMonths, canSave, clampLine, dayOf, dayState, daysOf, deleteEntry, earnedBadges, emptyData,
  lineLength, monthGrid, monthOf, monthSummary, moodById, plantStage, prettyDay, prettyMonth, restCount, restore, reviewMonthHint,
  saveEntry, stamp, streak, toNextStage, type Data, type MoodId,
} from './lib/store';
import { canUri, plantUri } from './lib/art';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { drawReviewCard } from './lib/shareImage';

const STORE_KEY = 'gamsa.v1';
type Screen = 'intro' | 'home' | 'calendar' | 'review';
const WEEK = '일월화수목금토';

const INTRO: { stage: number; title: string; body: string }[] = [
  { stage: 1, title: '하루 한 줄, 고마운 순간', body: '매일 바뀌는 오늘의 질문에\n한 줄(60자)만 적으면 끝이에요.' },
  { stage: 4, title: '쓸수록 자라는 화분', body: '한 줄을 쓸 때마다 화분에 물을 줘요.\n하루 쉬어도 시들지 않아요. 쉼표로 남을 뿐이에요.' },
  { stage: 7, title: '달력과 월말 돌아보기', body: '지난 한 줄은 달력에서 다시 보고,\n월말에는 한 달을 카드로 모아 봐요.\n기록은 이 기기에만 저장돼요.' },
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

const shortDay = (day: string) => {
  const [, m, d] = day.split('-').map(Number);
  return `${m}/${d}`;
};

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('home');
  const [introStep, setIntroStep] = useState(0);
  const [draft, setDraft] = useState('');
  const [mood, setMood] = useState<MoodId | null>(null);
  const [editing, setEditing] = useState(false);
  const [water, setWater] = useState(0);
  const [status, setStatus] = useState('');
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [calMonth, setCalMonth] = useState(() => monthOf(dayOf(new Date())));
  const [calDay, setCalDay] = useState<string | null>(null);
  const [revMonth, setRevMonth] = useState(() => monthOf(dayOf(new Date())));
  const [showText, setShowText] = useState(false);
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const composing = useRef(false);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      setScreen(d.onboarded ? 'home' : 'intro');
      setLoaded(true);
    });
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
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
  const question = questionFor(today);
  const days = daysOf(data);
  const count = days.length;
  const stage = plantStage(count);
  const entry = data.entries[today];
  const writing = !entry || editing;

  const go = (s: Screen) => {
    setStatus('');
    setShareImg('');
    setConfirmDel(null);
    setScreen(s);
  };

  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    go('home');
  };

  const save = () => {
    if (!canSave(draft)) return;
    const first = !entry;
    const before = plantStage(count);
    const next = saveEntry(data, today, draft, mood, entry?.q || question, stamp());
    setData(next);
    setEditing(false);
    setConfirmDel(null);
    if (first) {
      haptic('success');
      setWater((n) => n + 1);
      const after = plantStage(daysOf(next).length);
      setStatus(after > before ? `화분이 '${STAGES[after - 1].name}'(으)로 자랐어요!` : '오늘 화분에 물을 줬어요.');
    } else {
      haptic('tickWeak');
      setStatus('오늘 한 줄을 고쳤어요.');
    }
  };

  const startEdit = () => {
    if (!entry) return;
    haptic('tickWeak');
    setDraft(entry.text);
    setMood(entry.mood);
    setEditing(true);
    setStatus('');
  };

  const remove = (day: string) => {
    haptic('tickWeak');
    setData((d) => deleteEntry(d, day));
    setConfirmDel(null);
    if (day === today) {
      setDraft('');
      setMood(null);
      setEditing(false);
    }
    setStatus(day === today ? '오늘 기록을 지웠어요. 다시 써도 돼요.' : `${prettyDay(day)} 기록을 지웠어요.`);
  };

  const share = async () => {
    if (busy) return;
    const sum = monthSummary(data, revMonth);
    if (!sum.count) return;
    setBusy(true);
    setStatus('돌아보기 카드를 만드는 중이에요…');
    try {
      const top = moodById(sum.topMood);
      const url = await drawReviewCard({
        monthText: prettyMonth(revMonth),
        count: sum.count,
        stage,
        stageName: STAGES[stage - 1].name,
        showText,
        topMood: top ? { label: top.label, color: top.color } : null,
        lines: showText ? sum.items.map((it) => ({ dayText: shortDay(it.day), text: it.entry.text, color: moodById(it.entry.mood)?.color ?? null })) : [],
      });
      const msg = `[한 줄 감사일기] ${prettyMonth(revMonth)}에 고마운 순간 ${sum.count}개를 모았어요.\n나도 하루 한 줄 써 보기: ${await appLink()}`;
      const r = await shareCard(url, `gamsa-${revMonth}.png`, msg);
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
      기록은 이 기기에만 저장되고 어디로도 보내지 않아요.{!inToss() && <><br />(지금은 토스 밖 미리보기 화면이에요)</>}
    </p>
  );

  const moodPicker = (
    <div className="moods" role="group" aria-label="오늘 기분(선택)">
      {MOODS.map((m) => (
        <button
          key={m.id}
          type="button"
          className={`mood ${mood === m.id ? 'on' : ''}`}
          style={{ ['--mood' as string]: m.color }}
          aria-pressed={mood === m.id}
          onClick={() => (haptic('tickWeak'), setMood(mood === m.id ? null : m.id))}
        >
          <span className="mood-emoji" aria-hidden>{m.emoji}</span>
          <small>{m.label}</small>
        </button>
      ))}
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
          <img className="intro-img rise" src={plantUri(s.stage)} alt="" />
          <h1>{s.title}</h1>
          <p>{s.body}</p>
          <div className="dots" aria-label={`${introStep + 1} / ${INTRO.length}`}>
            {INTRO.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
        </section>
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={() => (introStep + 1 < INTRO.length ? setIntroStep(introStep + 1) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '오늘 한 줄 쓰러 가기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'calendar') {
    const grid = monthGrid(calMonth);
    const thisMonth = monthOf(today);
    const sel = calDay && monthOf(calDay) === calMonth ? calDay : null;
    const selEntry = sel ? data.entries[sel] : null;
    const selState = sel ? dayState(days, sel, today) : null;
    const monthCount = monthSummary(data, calMonth).count;
    body = (
      <div className="page cal-page">
        <div className="head head-row">
          <div>
            <Paragraph.Text typography="t6" color="var(--sub)">
              {`이 달 한 줄 ${monthCount}개`}
            </Paragraph.Text>
            <h1>{prettyMonth(calMonth)}</h1>
          </div>
          <div className="month-nav">
            <button type="button" className="nav-btn" aria-label="지난달" onClick={() => (haptic('tickWeak'), setCalMonth(addMonths(calMonth, -1)))}>
              ‹
            </button>
            <button type="button" className="nav-btn" aria-label="다음 달" disabled={calMonth >= thisMonth} onClick={() => (haptic('tickWeak'), setCalMonth(addMonths(calMonth, 1)))}>
              ›
            </button>
          </div>
        </div>
        <section className="card cal" aria-label={`${prettyMonth(calMonth)} 달력`}>
          <div className="cal-week">
            {Array.from(WEEK).map((w, i) => (
              <span key={w} className={i === 0 ? 'sun' : ''}>
                {w}
              </span>
            ))}
          </div>
          {grid.map((week, wi) => (
            <div className="cal-row" key={wi}>
              {week.map((day, di) => {
                if (!day) return <span key={di} className="cal-cell blank" />;
                const st = dayState(days, day, today);
                const e = data.entries[day];
                const color = e ? (moodById(e.mood)?.color ?? 'var(--dot)') : undefined;
                const label = `${prettyDay(day)}${st === 'written' ? ' 기록 있음' : st === 'rest' ? ' 쉼표' : ''}`;
                return (
                  <button
                    key={day}
                    type="button"
                    className={`cal-cell ${st} ${day === sel ? 'sel' : ''}`}
                    aria-label={label}
                    aria-pressed={day === sel}
                    disabled={st === 'future'}
                    onClick={() => (haptic('tickWeak'), setCalDay(day), setConfirmDel(null))}
                  >
                    <span className="cal-num">{Number(day.slice(8))}</span>
                    {st === 'written' ? <i className="cal-dot" style={{ background: color }} /> : st === 'rest' ? <i className="cal-comma" aria-hidden>,</i> : <i className="cal-none" />}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="legend" aria-hidden>
            {MOODS.map((m) => (
              <span key={m.id}>
                <i style={{ background: m.color }} />
                {m.label}
              </span>
            ))}
            <span>
              <b className="cal-comma small">,</b>쉼표(쉬어 간 날)
            </span>
          </div>
        </section>

        {sel ? (
          <section className="card day-detail" aria-label={`${prettyDay(sel)} 기록`}>
            <Paragraph.Text typography="t7" color="var(--sub)">
              {prettyDay(sel)}
            </Paragraph.Text>
            {selEntry ? (
              <>
                <p className="q-small">{selEntry.q || questionFor(sel)}</p>
                <p className="line-big">
                  {moodById(selEntry.mood) && <span aria-label={moodById(selEntry.mood)!.label}>{moodById(selEntry.mood)!.emoji} </span>}
                  {selEntry.text}
                </p>
                {confirmDel === sel ? (
                  <div className="confirm">
                    <span>이날 한 줄을 지울까요? 되돌릴 수 없어요.</span>
                    <div className="row2">
                      <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(null)}>
                        그대로 두기
                      </Button>
                      <Button size="medium" color="danger" onClick={() => remove(sel)}>
                        지우기
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="row2">
                    {sel === today ? (
                      <Button size="medium" variant="weak" onClick={() => (go('home'), startEdit())}>
                        고치기
                      </Button>
                    ) : (
                      <span />
                    )}
                    <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(sel)}>
                      지우기
                    </Button>
                  </div>
                )}
              </>
            ) : selState === 'rest' ? (
              <p className="pre muted">{'이날은 쉼표였어요.\n쉬어 간 날도 화분은 그대로예요.'}</p>
            ) : selState === 'today' ? (
              <>
                <p className="muted">오늘은 아직 한 줄이 없어요.</p>
                <Button size="medium" onClick={() => go('home')}>
                  오늘 한 줄 쓰기
                </Button>
              </>
            ) : (
              <p className="muted">이날은 기록을 시작하기 전이에요.</p>
            )}
          </section>
        ) : count === 0 ? (
          <div className="empty">
            <img className="empty-img" src={plantUri(1)} alt="" />
            <p>{'아직 기록이 없어요.\n오늘 첫 한 줄을 써 보세요.'}</p>
            <Button size="medium" onClick={() => go('home')}>
              오늘 한 줄 쓰기
            </Button>
          </div>
        ) : (
          <p className="note">날짜를 누르면 그날의 한 줄을 볼 수 있어요.</p>
        )}
        <p className="note" role="status">
          {status}
        </p>

        <div className="actions">
          <Button display="block" size="large" onClick={() => (setRevMonth(calMonth), go('review'))}>
            {`${Number(calMonth.slice(5))}월 돌아보기`}
          </Button>
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go('home')}>
            오늘로 돌아가기
          </Button>
        </div>
        {foot}
      </div>
    );
  } else if (screen === 'review') {
    const sum = monthSummary(data, revMonth);
    const top = moodById(sum.topMood);
    const moodMax = Math.max(1, ...MOODS.map((m) => sum.moodCounts[m.id]));
    const thisMonth = monthOf(today);
    body = (
      <div className="page review-page">
        <div className="head head-row">
          <div>
            <Paragraph.Text typography="t6" color="var(--sub)">
              월말 돌아보기
            </Paragraph.Text>
            <h1>{prettyMonth(revMonth)}</h1>
          </div>
          <div className="month-nav">
            <button type="button" className="nav-btn" aria-label="지난달" onClick={() => (haptic('tickWeak'), setShareImg(''), setStatus(''), setRevMonth(addMonths(revMonth, -1)))}>
              ‹
            </button>
            <button type="button" className="nav-btn" aria-label="다음 달" disabled={revMonth >= thisMonth} onClick={() => (haptic('tickWeak'), setShareImg(''), setStatus(''), setRevMonth(addMonths(revMonth, 1)))}>
              ›
            </button>
          </div>
        </div>

        {sum.count === 0 ? (
          <div className="empty">
            <img className="empty-img" src={plantUri(1)} alt="" />
            <p>{'이 달에는 아직 한 줄이 없어요.\n하루 한 줄씩 모이면 여기서 한 번에 돌아볼 수 있어요.'}</p>
            <Button size="medium" onClick={() => go('home')}>
              오늘 한 줄 쓰기
            </Button>
          </div>
        ) : (
          <>
            <section className="card rev-top">
              <img className="rev-plant" src={plantUri(stage)} alt="" />
              <div className="rev-nums">
                <small>모은 한 줄</small>
                <strong className="big-num">{`${sum.count}개`}</strong>
                <small>{top ? `가장 많은 기분 ${top.emoji} ${top.label}` : '기분은 고르지 않았어요'}</small>
              </div>
            </section>
            {top && (
              <section className="card" aria-label="기분 모음">
                <h2>이 달의 기분</h2>
                <ul className="bars">
                  {MOODS.map((m) => (
                    <li key={m.id}>
                      <span className="bar-label">
                        <span aria-hidden>{m.emoji}</span> {m.label}
                      </span>
                      <span className="bar">
                        <i style={{ width: `${(sum.moodCounts[m.id] / moodMax) * 100}%`, background: m.color }} />
                      </span>
                      <b>{sum.moodCounts[m.id]}</b>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="card" aria-label="한 줄 모음">
              <h2>이 달의 한 줄 모음</h2>
              <ol className="lines">
                {sum.items.map(({ day, entry: e }) => (
                  <li key={day}>
                    <i className="line-dot" style={{ background: moodById(e.mood)?.color ?? 'var(--dot)' }} />
                    <small>{shortDay(day)}</small>
                    <span>{e.text}</span>
                  </li>
                ))}
              </ol>
            </section>
            <section className="card" aria-label="공유 카드 설정">
              <h2>공유 카드</h2>
              <SegmentedControl size="large" value={showText ? 'show' : 'hide'} onChange={(v) => (haptic('tickWeak'), setShareImg(''), setShowText(v === 'show'))}>
                <SegmentedControl.Item value="hide">내용 숨김</SegmentedControl.Item>
                <SegmentedControl.Item value="show">내용 공개</SegmentedControl.Item>
              </SegmentedControl>
              <Paragraph.Text typography="t7" color="var(--sub)">
                {showText ? '한 줄 내용과 가장 많은 기분이 카드에 들어가요.' : '개수와 화분 그림만 들어가요. 한 줄 내용은 보이지 않아요.'}
              </Paragraph.Text>
            </section>
            <div className="actions">
              <Button display="block" size="xlarge" onClick={share} loading={busy}>
                돌아보기 카드 공유하기
              </Button>
            </div>
            <p className="note" role="status">
              {status}
            </p>
            {shareImg && <img className="shot" src={shareImg} alt="공유용 월말 돌아보기 카드 이미지" />}
          </>
        )}
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go('home')}>
            오늘로 돌아가기
          </Button>
        </div>
        {foot}
      </div>
    );
  } else {
    const st = streak(days, today);
    const rests = restCount(days, today);
    const toNext = toNextStage(count);
    const badges = earnedBadges(count);
    const yState = dayState(days, dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)), today);
    const hint = reviewMonthHint(today);
    const hintCount = hint ? monthSummary(data, hint).count : 0;
    const len = lineLength(draft);

    body = (
      <div className="page home">
        <div className="head head-row">
          <div>
            <Paragraph.Text typography="t6" color="var(--sub)">
              {prettyDay(today)}
            </Paragraph.Text>
            <h1>한 줄 감사일기</h1>
          </div>
          <Button size="small" variant="weak" onClick={() => (setCalMonth(monthOf(today)), setCalDay(today), go('calendar'))}>
            달력
          </Button>
        </div>

        <section className="card question" aria-label="오늘의 질문">
          <span className="q-label">오늘의 질문</span>
          <p className="q-text">{entry?.q || question}</p>
          {writing ? (
            <>
              <TextArea
                variant="box"
                value={draft}
                placeholder="떠오르는 걸 한 줄로 적어 보세요"
                aria-label="오늘의 한 줄"
                minHeight={72}
                hasError={len > MAX_LEN}
                help={<span className={`count ${len >= MAX_LEN ? 'full' : ''}`}>{`${len}/${MAX_LEN}`}</span>}
                onChange={(e) => setDraft(composing.current ? e.target.value : clampLine(e.target.value))}
                onCompositionStart={() => (composing.current = true)}
                onCompositionEnd={(e) => {
                  composing.current = false;
                  setDraft(clampLine(e.currentTarget.value));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    save();
                  }
                }}
              />
              <span className="label">지금 기분은? (안 골라도 돼요)</span>
              {moodPicker}
              <div className={editing ? 'row2' : ''}>
                {editing && (
                  <Button display="block" size="large" variant="weak" color="dark" onClick={() => (setEditing(false), setDraft(''), setMood(null))}>
                    그만 고치기
                  </Button>
                )}
                <Button display="block" size="large" disabled={!canSave(draft)} onClick={save}>
                  {editing ? '고친 한 줄 저장' : '저장하고 물 주기'}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="line-big saved">
                {moodById(entry.mood) && <span aria-label={moodById(entry.mood)!.label}>{moodById(entry.mood)!.emoji} </span>}
                {entry.text}
              </p>
              {confirmDel === today ? (
                <div className="confirm">
                  <span>오늘 한 줄을 지울까요? 되돌릴 수 없어요.</span>
                  <div className="row2">
                    <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(null)}>
                      그대로 두기
                    </Button>
                    <Button size="medium" color="danger" onClick={() => remove(today)}>
                      지우기
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="row2">
                  <Button size="medium" variant="weak" onClick={startEdit}>
                    고치기
                  </Button>
                  <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(today)}>
                    지우기
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
        <p className="note" role="status">
          {status}
        </p>

        <section className="card plant-card" aria-label="내 화분">
          <div className="pot-stage">
            <img key={`p${water}`} className={`plant ${water ? 'grow' : ''}`} src={plantUri(stage)} alt={`화분 ${stage}단계 ${STAGES[stage - 1].name}`} />
            {water > 0 && (
              <div className="water" key={`w${water}`} aria-hidden>
                <img className="can" src={canUri()} alt="" />
                {[0, 1, 2, 3, 4].map((i) => (
                  <i key={i} className="drop" style={{ ['--i' as string]: i }} />
                ))}
              </div>
            )}
          </div>
          <div className="plant-info">
            <Badge size="small" variant="weak" color="green">
              {`${stage}단계 · ${STAGES[stage - 1].name}`}
            </Badge>
            <p className="plant-line">
              {count === 0 ? '첫 한 줄을 쓰면 새싹에 물을 줄 수 있어요.' : toNext === null ? `한 줄 ${count}개로 꽃이 활짝 피었어요.` : `한 줄 ${count}개 · 다음 단계까지 ${toNext}개`}
            </p>
            {yState === 'rest' && <p className="rest-chip">{'어제는 쉼표였어요. 화분은 시들지 않아요.'}</p>}
          </div>
          <ul className="stats">
            <li>
              <small>연속 기록</small>
              <b>{`${st}일`}</b>
            </li>
            <li>
              <small>모은 한 줄</small>
              <b>{`${count}개`}</b>
            </li>
            <li>
              <small>쉼표</small>
              <b>{`${rests}일`}</b>
            </li>
          </ul>
          <div className="badges" aria-label="기록 배지">
            {BADGES.map((b) => (
              <span key={b} className={`badge ${badges.includes(b) ? 'on' : ''}`}>
                {badges.includes(b) ? `🏅 ${b}일` : `${b}일`}
              </span>
            ))}
            <small>{'모은 한 줄 수로 받는 기념 배지예요'}</small>
          </div>
        </section>

        {hint && hintCount > 0 && (
          <button type="button" className="card review-hint" onClick={() => (setRevMonth(hint), go('review'))}>
            <img src={plantUri(stage)} alt="" />
            <span>
              <b>{`${Number(hint.slice(5))}월 돌아보기가 준비됐어요`}</b>
              <small>{`한 줄 ${hintCount}개를 모아 볼까요?`}</small>
            </span>
            <span className="chev" aria-hidden>
              ›
            </span>
          </button>
        )}

        <ul className="list">
          <ListRow
            onClick={() => (setCalMonth(monthOf(today)), setCalDay(null), go('calendar'))}
            right={<span className="chev" aria-hidden>›</span>}
            left={<span className="row-emoji">📅</span>}
            contents={<ListRow.Texts type="2RowTypeA" top="달력에서 지난 한 줄 보기" bottom={count ? `기록한 날 ${count}일 · 쉼표 ${rests}일` : '아직 기록이 없어요'} />}
          />
          <ListRow
            onClick={() => (setRevMonth(monthOf(today)), go('review'))}
            right={<span className="chev" aria-hidden>›</span>}
            left={<span className="row-emoji">🌸</span>}
            contents={<ListRow.Texts type="2RowTypeA" top="이번 달 돌아보기" bottom="한 줄 모음 · 가장 많은 기분 · 공유 카드" />}
          />
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">💡</span>} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
