import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, ColorSchemeArea, Paragraph, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { CATS, DREAMS, TONES, catLabel, dreamByWord, popularFor, searchDreams, similarDreams, type Cat, type Dream, type Tone } from './lib/dict';
import {
  MAX_LEN, MAX_TAGS, MOODS, addMonths, addRecent, canSave, clampLine, dayOf, deleteEntry, emptyData, entryDays, frequentDreams,
  last7, lineLength, markBlank, monthCount, monthGrid, monthOf, moodById, prettyDay, prettyMonth, restore, saveEntry, stamp, stampDays, streak,
  type Data, type MoodId,
} from './lib/store';
import { artKeyFor, artUri, logoUri } from './lib/art';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { drawDreamCard, headline } from './lib/shareImage';

const STORE_KEY = 'kkum.v1';
type Screen = 'intro' | 'home' | 'cat' | 'detail' | 'journal';
type Nav = { s: Screen; word?: string; cat?: Cat };
const WEEK = '일월화수목금토';
const TONE_COLOR: Record<Tone, string> = { good: '#7ee0a1', care: '#ffc94d', plain: '#c9b8ff' };
const DISCLAIMER = '재미로 보는 꿈 풀이입니다. 앞날을 정하거나 결정을 대신하지 않아요.';

const INTRO: { art: string; title: string; body: string }[] = [
  { art: 'nature', title: '어떤 꿈을 꿨나요?', body: '꿈에 나온 것 하나만 적으면 바로 풀이가 나와요.\n초성(ㄷㅈ)이나 일부만 쳐도 찾아요.' },
  { art: '뱀', title: '상황별 풀이와 오늘의 행동 팁', body: '큰 뱀인지 작은 뱀인지, 상황마다 풀이가 달라요.\n오늘 해 볼 작은 행동도 한 줄 알려 드려요.' },
  { art: 'logo', title: '꿈 기록장과 아침 출석', body: '오늘 꾼 꿈을 한 줄로 남기면\n자주 꾸는 꿈을 모아 보여 줘요.\n기록은 이 기기에만 저장돼요.' },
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

function TonePill({ tone }: { tone: Tone }) {
  return (
    <span className={`tone tone-${tone}`} title={TONES[tone].desc}>
      {TONES[tone].label}
    </span>
  );
}

function DreamRow({ d, onOpen }: { d: Dream; onOpen: (w: string) => void }) {
  return (
    <li>
      <button type="button" className="dream-row" onClick={() => onOpen(d.word)}>
        <img src={artUri(artKeyFor(d))} alt="" />
        <span className="dr-text">
          <span className="dr-title">
            <b>{d.title}</b>
            <TonePill tone={d.tone} />
          </span>
          <small>{d.summary}</small>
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
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagQuery, setTagQuery] = useState('');
  const [mood, setMood] = useState<MoodId | null>(null);
  const [editing, setEditing] = useState(false);
  const [calMonth, setCalMonth] = useState(() => monthOf(dayOf(new Date())));
  const [calDay, setCalDay] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [showText, setShowText] = useState(false);
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const composing = useRef(false);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      const first: Nav = { s: d.onboarded ? 'home' : 'intro' };
      history.replaceState(first, '');
      setNav(first);
      setLoaded(true);
    });
    const t = setInterval(() => setNow(new Date()), 60_000);
    // 토스 뒤로 가기·브라우저 뒤로 가기 → 앞 화면
    const onPop = (e: PopStateEvent) => {
      setStatus('');
      setShareImg('');
      setConfirmDel(null);
      setNav((e.state as Nav | null) ?? { s: 'home' });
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
  }, [nav]);

  const today = dayOf(now);
  const todayEntry = data.entries[today];
  const stamps = stampDays(data);

  const go = (n: Nav) => {
    setStatus('');
    setShareImg('');
    setConfirmDel(null);
    if (n.s === 'detail' && n.word) setData((d) => addRecent(d, n.word!));
    history.pushState(n, '');
    setNav(n);
  };
  const back = () => {
    if (history.state && (history.state as Nav).s !== 'home' && history.length > 1) history.back();
    else go({ s: 'home' });
  };
  const open = (word: string) => {
    haptic('tickWeak');
    setShowText(false);
    go({ s: 'detail', word });
  };
  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    history.replaceState({ s: 'home' }, '');
    setNav({ s: 'home' });
  };
  const startJournal = (withTag?: string) => {
    haptic('tickWeak');
    if (todayEntry && !withTag) {
      setEditing(false);
    } else if (todayEntry && withTag) {
      setDraft(todayEntry.text);
      setTags(todayEntry.tags.includes(withTag) || todayEntry.tags.length >= MAX_TAGS ? todayEntry.tags : [...todayEntry.tags, withTag]);
      setMood(todayEntry.mood);
      setEditing(true);
    } else if (withTag && !tags.includes(withTag) && tags.length < MAX_TAGS) setTags([...tags, withTag]);
    setCalMonth(monthOf(today));
    setCalDay(null);
    go({ s: 'journal' });
  };

  const save = () => {
    if (!canSave(draft, tags)) return;
    const first = !todayEntry;
    setData((d) => saveEntry(d, today, draft, tags, mood, stamp()));
    setEditing(false);
    setDraft('');
    setTags([]);
    setTagQuery('');
    setMood(null);
    if (first) {
      haptic('success');
      setStatus(`오늘 꿈을 기록했어요. 출석 도장 쾅! (연속 ${streak([...stamps, today], today)}일)`);
    } else {
      haptic('tickWeak');
      setStatus('오늘 꿈 기록을 고쳤어요.');
    }
  };
  const blankToday = () => {
    haptic('success');
    setData((d) => markBlank(d, today));
    setStatus(`기억이 안 나는 날도 출석이에요. (연속 ${streak([...stamps, today], today)}일)`);
  };
  const startEdit = () => {
    if (!todayEntry) return;
    haptic('tickWeak');
    setDraft(todayEntry.text);
    setTags(todayEntry.tags);
    setMood(todayEntry.mood);
    setEditing(true);
    setStatus('');
  };
  const remove = (day: string) => {
    haptic('tickWeak');
    setData((d) => deleteEntry(d, day));
    setConfirmDel(null);
    setStatus(day === today ? '오늘 기록을 지웠어요. 다시 써도 돼요.' : `${prettyDay(day)} 기록을 지웠어요.`);
  };
  const addTag = (w: string) => {
    if (tags.includes(w) || tags.length >= MAX_TAGS) return;
    haptic('tickWeak');
    setTags([...tags, w]);
    setTagQuery('');
  };

  const share = async (d: Dream) => {
    if (busy) return;
    setBusy(true);
    setStatus('공유 카드를 만드는 중이에요…');
    try {
      const url = await drawDreamCard({
        title: d.title,
        artKey: artKeyFor(d),
        toneLabel: TONES[d.tone].label,
        toneColor: TONE_COLOR[d.tone],
        summary: d.summary,
        tip: d.tip,
        dateText: prettyDay(today),
        dreamText: showText && todayEntry?.text ? todayEntry.text : null,
      });
      const msg = `[꿈 해몽 노트] ${headline(d.title, TONES[d.tone].label)}\n나도 꿈 풀이 보기: ${await appLink()}`;
      const r = await shareCard(url, `dream-${today}.png`, msg);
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
      {DISCLAIMER}
      <br />
      기록은 이 기기에만 저장되고 어디로도 보내지 않아요.{!inToss() && <><br />(지금은 토스 밖 미리보기 화면이에요)</>}
    </p>
  );
  const backBtn = (
    <button type="button" className="back" onClick={back} aria-label="뒤로">
      ‹
    </button>
  );

  const attendance = (
    <section className="card attend" aria-label="아침 출석">
      <div className="attend-head">
        <div>
          <span className="eyebrow">아침 출석</span>
          <p className="attend-num">
            <b>{`${streak(stamps, today)}일`}</b> 연속
          </p>
        </div>
        <img src={artUri('nature')} alt="" className="attend-img" />
      </div>
      <ol className="stamps" aria-label="최근 7일 도장">
        {last7(data, today).map((s) => (
          <li key={s.day} className={`stamp ${s.kind} ${s.day === today ? 'today' : ''}`} aria-label={`${prettyDay(s.day)} ${s.kind === 'dream' ? '꿈 기록' : s.kind === 'blank' ? '출석' : '도장 없음'}`}>
            <span className="stamp-mark" aria-hidden>
              {s.kind === 'dream' ? '🌙' : s.kind === 'blank' ? '⭐' : ''}
            </span>
            <small>{s.day === today ? '오늘' : WEEK[new Date(`${s.day}T12:00:00`).getDay()]}</small>
          </li>
        ))}
      </ol>
      {stamps.includes(today) ? (
        <p className="attend-done">오늘 출석 완료! 내일 아침에도 만나요.</p>
      ) : (
        <div className="row2">
          <Button size="medium" onClick={() => startJournal()}>
            오늘 꿈 기록하기
          </Button>
          <Button size="medium" variant="weak" color="dark" onClick={blankToday}>
            기억이 안 나요
          </Button>
        </div>
      )}
      <small className="attend-note">🌙 꿈 기록 · ⭐ 기억 안 나도 출석 · 보상 없이 기록만 남아요</small>
    </section>
  );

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
          <Button display="block" size="xlarge" onClick={() => (introStep + 1 < INTRO.length ? setIntroStep(introStep + 1) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '꿈 찾으러 가기'}
          </Button>
        </div>
      </div>
    );
  } else if (nav.s === 'cat' && nav.cat) {
    const list = DREAMS.filter((d) => d.cat === nav.cat);
    body = (
      <div className="page">
        <div className="head head-back">
          {backBtn}
          <img className="head-art" src={artUri(nav.cat)} alt="" />
          <div>
            <Paragraph.Text typography="t7" color="var(--sub)">
              {`꿈 사전 · ${list.length}개`}
            </Paragraph.Text>
            <h1>{`${catLabel(nav.cat)} 꿈`}</h1>
          </div>
        </div>
        <ul className="dream-list">
          {list.map((d) => (
            <DreamRow key={d.word} d={d} onOpen={open} />
          ))}
        </ul>
        {foot}
      </div>
    );
  } else if (nav.s === 'detail' && nav.word && dreamByWord(nav.word)) {
    const d = dreamByWord(nav.word)!;
    const sim = similarDreams(d.word, 4);
    const tagged = todayEntry?.tags.includes(d.word);
    body = (
      <div className="page detail">
        <div className="head head-back">
          {backBtn}
          <Paragraph.Text typography="t7" color="var(--sub)">
            {`꿈 사전 · ${catLabel(d.cat)}`}
          </Paragraph.Text>
        </div>
        <section className="card hero" aria-label={`${d.title} 풀이`}>
          <img className="hero-art rise" src={artUri(artKeyFor(d))} alt="" />
          <h1>{d.title}</h1>
          <span className="hero-tone">
            <TonePill tone={d.tone} />
            <small>{TONES[d.tone].desc}</small>
          </span>
          <p className="hero-sum">{d.summary}</p>
        </section>
        <section className="card" aria-label="상황별 풀이">
          <h2>상황별 풀이</h2>
          <ul className="cases">
            {d.cases.map((c) => (
              <li key={c.when}>
                <b>{c.when}</b>
                <span>{c.meaning}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card tip" aria-label="오늘의 행동 팁">
          <span className="eyebrow">오늘의 행동 팁</span>
          <p>{d.tip}</p>
        </section>
        <div className="actions">
          <Button display="block" size="large" variant={tagged ? 'weak' : 'fill'} onClick={() => startJournal(d.word)}>
            {tagged ? '오늘 기록장에 담겨 있어요' : '오늘 꾼 꿈으로 기록하기'}
          </Button>
        </div>
        <section className="card" aria-label="공유 카드">
          <h2>공유 카드</h2>
          {todayEntry?.text ? (
            <>
              <SegmentedControl size="large" value={showText ? 'show' : 'hide'} onChange={(v) => (haptic('tickWeak'), setShareImg(''), setShowText(v === 'show'))}>
                <SegmentedControl.Item value="hide">꿈 내용 숨김</SegmentedControl.Item>
                <SegmentedControl.Item value="show">꿈 내용 공개</SegmentedControl.Item>
              </SegmentedControl>
              <Paragraph.Text typography="t7" color="var(--sub)">
                {showText ? '오늘 적은 꿈 한 줄이 카드 아래에 들어가요.' : '키워드·풀이·행동 팁만 들어가요. 꿈 내용은 보이지 않아요.'}
              </Paragraph.Text>
            </>
          ) : (
            <Paragraph.Text typography="t7" color="var(--sub)">
              {`“${headline(d.title, TONES[d.tone].label)}” 카드를 만들어요. 꿈 내용은 들어가지 않아요.`}
            </Paragraph.Text>
          )}
          <Button display="block" size="large" variant="weak" onClick={() => share(d)} loading={busy}>
            공유 카드 만들기
          </Button>
        </section>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 꿈 풀이 카드 이미지" />}
        <section className="card" aria-label="비슷한 꿈">
          <h2>비슷한 꿈</h2>
          <div className="chips">
            {sim.map((s) => (
              <button key={s.word} type="button" className="chip" onClick={() => open(s.word)}>
                <img src={artUri(artKeyFor(s))} alt="" />
                {s.title}
              </button>
            ))}
          </div>
        </section>
        {foot}
      </div>
    );
  } else if (nav.s === 'journal') {
    const days = entryDays(data);
    const freq = frequentDreams(data, 5);
    const fmax = Math.max(1, ...freq.map((f) => f.count));
    const grid = monthGrid(calMonth);
    const thisMonth = monthOf(today);
    const sel = calDay && monthOf(calDay) === calMonth ? calDay : null;
    const selEntry = sel ? data.entries[sel] : null;
    const writing = !todayEntry || editing;
    const len = lineLength(draft);
    const sugg = tagQuery.trim() ? searchDreams(tagQuery, 6).filter((d) => !tags.includes(d.word)) : [];
    body = (
      <div className="page journal">
        <div className="head head-back">
          {backBtn}
          <div>
            <Paragraph.Text typography="t7" color="var(--sub)">
              {prettyDay(today)}
            </Paragraph.Text>
            <h1>꿈 기록장</h1>
          </div>
        </div>

        <section className="card write" aria-label="오늘 꾼 꿈">
          <span className="eyebrow">오늘 꾼 꿈</span>
          {writing ? (
            <>
              <input
                className="line-input"
                value={draft}
                placeholder="예: 큰 뱀이 집 마당에 들어왔다"
                aria-label="오늘 꾼 꿈 한 줄"
                onChange={(e) => setDraft(composing.current ? e.target.value : clampLine(e.target.value))}
                onCompositionStart={() => (composing.current = true)}
                onCompositionEnd={(e) => {
                  composing.current = false;
                  setDraft(clampLine(e.currentTarget.value));
                }}
              />
              <span className={`count ${len >= MAX_LEN ? 'full' : ''}`}>{`${len}/${MAX_LEN}`}</span>
              <span className="label">{`꿈 키워드 (최대 ${MAX_TAGS}개)`}</span>
              <div className="chips">
                {tags.map((t) => (
                  <button key={t} type="button" className="chip on" aria-label={`${t} 빼기`} onClick={() => (haptic('tickWeak'), setTags(tags.filter((x) => x !== t)))}>
                    <img src={artUri(artKeyFor(dreamByWord(t)!))} alt="" />
                    {t} <span aria-hidden>✕</span>
                  </button>
                ))}
                {tags.length < MAX_TAGS && (
                  <input className="tag-input" value={tagQuery} placeholder="키워드 찾기 (예: 뱀, ㄷㅈ)" aria-label="꿈 키워드 찾기" onChange={(e) => setTagQuery(e.target.value)} />
                )}
              </div>
              {sugg.length > 0 && (
                <div className="chips sugg">
                  {sugg.map((d) => (
                    <button key={d.word} type="button" className="chip" onClick={() => addTag(d.word)}>
                      + {d.word}
                    </button>
                  ))}
                </div>
              )}
              <span className="label">꿈에서 깬 기분은? (안 골라도 돼요)</span>
              <div className="moods" role="group" aria-label="꿈 기분(선택)">
                {MOODS.map((m) => (
                  <button key={m.id} type="button" className={`mood ${mood === m.id ? 'on' : ''}`} style={{ ['--mood' as string]: m.color }} aria-pressed={mood === m.id} onClick={() => (haptic('tickWeak'), setMood(mood === m.id ? null : m.id))}>
                    <span className="mood-emoji" aria-hidden>
                      {m.emoji}
                    </span>
                    <small>{m.label}</small>
                  </button>
                ))}
              </div>
              <div className={editing ? 'row2' : ''}>
                {editing && (
                  <Button display="block" size="large" variant="weak" color="dark" onClick={() => (setEditing(false), setDraft(''), setTags([]), setMood(null))}>
                    그만 고치기
                  </Button>
                )}
                <Button display="block" size="large" disabled={!canSave(draft, tags)} onClick={save}>
                  {editing ? '고친 기록 저장' : '저장하고 출석 도장'}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="line-big">
                {moodById(todayEntry.mood) && <span aria-label={moodById(todayEntry.mood)!.label}>{moodById(todayEntry.mood)!.emoji} </span>}
                {todayEntry.text || '(내용 없이 키워드만 남겼어요)'}
              </p>
              <div className="chips">
                {todayEntry.tags.map((t) => (
                  <button key={t} type="button" className="chip" onClick={() => open(t)}>
                    <img src={artUri(artKeyFor(dreamByWord(t)!))} alt="" />
                    {`${t} 꿈 풀이`}
                  </button>
                ))}
              </div>
              {confirmDel === today ? (
                <div className="confirm">
                  <span>오늘 기록을 지울까요? 되돌릴 수 없어요.</span>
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

        <section className="card" aria-label="자주 꾸는 꿈">
          <h2>자주 꾸는 꿈</h2>
          {freq.length ? (
            <ul className="bars">
              {freq.map((f, i) => (
                <li key={f.word}>
                  <button type="button" className="bar-btn" onClick={() => open(f.word)}>
                    <span className="bar-label">
                      <b>{i + 1}</b> {f.word}
                    </span>
                    <span className="bar">
                      <i style={{ width: `${(f.count / fmax) * 100}%` }} />
                    </span>
                    <span className="bar-n">{`${f.count}번`}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{'기록에 키워드를 달면 자주 꾸는 꿈을 모아 보여 줘요.'}</p>
          )}
        </section>

        <section className="card cal" aria-label={`${prettyMonth(calMonth)} 달력`}>
          <div className="cal-head">
            <h2>{`${prettyMonth(calMonth)} · ${monthCount(data, calMonth)}개`}</h2>
            <div className="month-nav">
              <button type="button" className="nav-btn" aria-label="지난달" onClick={() => (haptic('tickWeak'), setCalMonth(addMonths(calMonth, -1)))}>
                ‹
              </button>
              <button type="button" className="nav-btn" aria-label="다음 달" disabled={calMonth >= thisMonth} onClick={() => (haptic('tickWeak'), setCalMonth(addMonths(calMonth, 1)))}>
                ›
              </button>
            </div>
          </div>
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
                const e = data.entries[day];
                const isBlank = data.blanks.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    className={`cal-cell ${day === today ? 'today' : ''} ${day === sel ? 'sel' : ''}`}
                    aria-label={`${prettyDay(day)}${e ? ' 꿈 기록 있음' : isBlank ? ' 출석' : ''}`}
                    aria-pressed={day === sel}
                    disabled={day > today}
                    onClick={() => (haptic('tickWeak'), setCalDay(day), setConfirmDel(null))}
                  >
                    <span className="cal-num">{Number(day.slice(8))}</span>
                    {e ? <i className="cal-dot" style={{ background: moodById(e.mood)?.color ?? 'var(--dot)' }} /> : isBlank ? <i className="cal-star" aria-hidden>⭐</i> : <i className="cal-none" />}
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
          </div>
        </section>
        {sel ? (
          <section className="card day-detail" aria-label={`${prettyDay(sel)} 기록`}>
            <Paragraph.Text typography="t7" color="var(--sub)">
              {prettyDay(sel)}
            </Paragraph.Text>
            {selEntry ? (
              <>
                <p className="line-big">
                  {moodById(selEntry.mood) && <span aria-label={moodById(selEntry.mood)!.label}>{moodById(selEntry.mood)!.emoji} </span>}
                  {selEntry.text || '(키워드만 남긴 날)'}
                </p>
                <div className="chips">
                  {selEntry.tags.map((t) => (
                    <button key={t} type="button" className="chip" onClick={() => open(t)}>
                      {`${t} 꿈`}
                    </button>
                  ))}
                </div>
                {sel !== today &&
                  (confirmDel === sel ? (
                    <div className="row2">
                      <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(null)}>
                        그대로 두기
                      </Button>
                      <Button size="medium" color="danger" onClick={() => remove(sel)}>
                        지우기
                      </Button>
                    </div>
                  ) : (
                    <Button size="small" variant="weak" color="dark" onClick={() => setConfirmDel(sel)}>
                      이날 기록 지우기
                    </Button>
                  ))}
              </>
            ) : data.blanks.includes(sel) ? (
              <p className="muted">꿈은 기억나지 않았지만 출석한 날이에요.</p>
            ) : (
              <p className="muted">이날은 기록이 없어요.</p>
            )}
          </section>
        ) : days.length === 0 ? (
          <div className="empty">
            <img className="empty-img" src={logoUri()} alt="" />
            <p>{'아직 기록이 없어요.\n오늘 꾼 꿈을 한 줄로 남겨 보세요.'}</p>
          </div>
        ) : (
          <p className="note">날짜를 누르면 그날의 꿈을 볼 수 있어요.</p>
        )}
        {foot}
      </div>
    );
  } else {
    // 홈
    const results = query.trim() ? searchDreams(query, 40) : [];
    const pop = popularFor(today, 10);
    body = (
      <div className="page home">
        <div className="head head-row">
          <div>
            <Paragraph.Text typography="t6" color="var(--sub)">
              {prettyDay(today)}
            </Paragraph.Text>
            <h1>꿈 해몽 노트</h1>
          </div>
          <Button size="small" variant="weak" onClick={() => startJournal()}>
            기록장
          </Button>
        </div>

        <div className="search" role="search">
          <span className="search-icon" aria-hidden>
            🔍
          </span>
          <input
            type="search"
            value={query}
            placeholder="어떤 꿈을 꿨나요?"
            aria-label="꿈 검색"
            enterKeyHint="search"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button type="button" className="search-clear" aria-label="검색어 지우기" onClick={() => setQuery('')}>
              ✕
            </button>
          )}
        </div>

        {query.trim() ? (
          <>
            <p className="result-count">{`‘${query.trim()}’ 꿈 ${results.length}개`}</p>
            {results.length ? (
              <ul className="dream-list">
                {results.map((d) => (
                  <DreamRow key={d.word} d={d} onOpen={open} />
                ))}
              </ul>
            ) : (
              <div className="empty">
                <img className="empty-img" src={artUri('nature')} alt="" />
                <p>{'아직 사전에 없는 꿈이에요.\n꿈에 나온 것 하나만 짧게 적어 보세요. (예: 뱀, 물, ㄷㅈ)'}</p>
              </div>
            )}
          </>
        ) : (
          <>
            {attendance}
            <p className="note" role="status">
              {status}
            </p>
            <section className="card" aria-label="오늘 많이 찾는 꿈">
              <div className="sec-head">
                <h2>오늘 많이 찾는 꿈</h2>
                <small>꿈 사전 인기순 · 날마다 바뀌어요</small>
              </div>
              <div className="chips">
                {pop.map((d, i) => (
                  <button key={d.word} type="button" className="chip rank" onClick={() => open(d.word)}>
                    <b>{i + 1}</b>
                    {d.word}
                  </button>
                ))}
              </div>
            </section>
            <section className="card" aria-label="갈래별 꿈">
              <h2>갈래별로 찾기</h2>
              <div className="cats">
                {CATS.map((c) => (
                  <button key={c.id} type="button" className="cat" onClick={() => (haptic('tickWeak'), go({ s: 'cat', cat: c.id }))}>
                    <img src={artUri(c.id)} alt="" />
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>
            </section>
            {data.recent.length > 0 && (
              <section className="card" aria-label="최근 본 꿈">
                <h2>최근 본 꿈</h2>
                <div className="chips">
                  {data.recent.slice(0, 6).map((w) => (
                    <button key={w} type="button" className="chip" onClick={() => open(w)}>
                      <img src={artUri(artKeyFor(dreamByWord(w)!))} alt="" />
                      {w}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <div className="actions">
              <Button display="block" size="large" variant="weak" color="dark" onClick={() => (setIntroStep(0), go({ s: 'intro' }))}>
                사용 방법 다시 보기
              </Button>
            </div>
          </>
        )}
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
