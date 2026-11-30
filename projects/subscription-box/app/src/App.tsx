import { useEffect, useState, type ReactNode } from 'react';
import { Badge, Button, ColorSchemeArea, ListRow, Paragraph, SegmentedControl, Switch, TextField, useAppearance } from '@toss/tds-mobile';
import { CATEGORIES, PRESETS, categoryOf, categoryTotals, cycleText, dayOf, ddayText, dueSoon, lastDayOf, monthlyTotal, myAmount, nextBill, prettyDate, shortDate, splitShare, thinkingSavings, upcoming, won, yearlyOf, yearlyTotal, type CategoryId, type Cycle, type Sub } from './lib/subs';
import { emptyData, last7, monthReview, newId, restore, snapshot, streak, visit, type Data } from './lib/store';
import { artUri, type ArtKind } from './lib/art';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { diffLine, drawReviewCard } from './lib/shareImage';

const STORE_KEY = 'gudok.v1';
type Screen = 'intro' | 'home' | 'presets' | 'edit';
const WEEK = '일월화수목금토';

const INTRO: { img: ArtKind; title: string; body: string }[] = [
  { img: 'box', title: '흩어진 구독료를 한곳에', body: '영상·음악·쇼핑 멤버십·AI까지\n한 달에, 1년에 얼마 나가는지 한눈에 보여 드려요.' },
  { img: 'calendar', title: '다음 결제일을 미리', body: '가까운 결제부터 D-day로 줄 세워요.\n3일 안에 결제되는 구독은 맨 위에서 알려 드려요.' },
  { img: 'coin', title: "'고민 중'만 정리해도", body: "해지할까 말까 고민되는 구독에 '고민 중'을 켜 보세요.\n정리하면 1년에 얼마 아끼는지 바로 계산해 드려요." },
];

type Draft = { id: string | null; name: string; amount: string; cycle: Cycle; day: string; month: string; category: CategoryId; thinking: boolean; people: number };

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

const Icon = ({ k, className = 'cat-icon' }: { k: ArtKind; className?: string }) => <img className={className} src={artUri(k)} alt="" />;
const digits = (v: string) => v.replace(/[^\d]/g, '');

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('home');
  const [introStep, setIntroStep] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [filter, setFilter] = useState<CategoryId | 'all'>('all');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);

  const today = dayOf(now);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      const t = dayOf(new Date());
      setData(snapshot(visit(d, t), t));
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

  /** 바꿀 때마다 이번 달 합계 기록도 함께 갱신 */
  const update = (fn: (d: Data) => Data) => setData((d) => snapshot(fn(d), dayOf(new Date())));

  const go = (s: Screen) => {
    setShareImg('');
    setError('');
    setScreen(s);
  };

  const finishIntro = () => {
    update((d) => ({ ...d, onboarded: true }));
    go('home');
  };

  const openPresets = () => {
    setPicked([]);
    setFilter('all');
    setStatus('');
    go('presets');
  };

  const openEdit = (s?: Sub) => {
    const [, m, d] = today.split('-').map(Number);
    setDraft(
      s
        ? { id: s.id, name: s.name, amount: String(s.amount), cycle: s.cycle, day: String(s.day), month: String(s.month), category: s.category, thinking: s.thinking, people: s.people }
        : { id: null, name: '', amount: '', cycle: 'month', day: String(d), month: String(m), category: 'etc', thinking: false, people: 1 },
    );
    setStatus('');
    go('edit');
  };

  const togglePreset = (name: string) => {
    haptic('tickWeak');
    setPicked((p) => (p.includes(name) ? p.filter((x) => x !== name) : [...p, name]));
  };

  const addPicked = () => {
    const [, m, d] = today.split('-').map(Number);
    const list = PRESETS.filter((p) => picked.includes(p.name));
    if (!list.length) return;
    haptic('success');
    update((dt) => ({ ...dt, onboarded: true, subs: [...dt.subs, ...list.map((p) => ({ id: newId(), name: p.name, amount: p.amount, cycle: p.cycle, day: d, month: m, category: p.category, thinking: false, people: 1 }))] }));
    setStatus(`${list.length}개를 담았어요. 요금·결제일은 예시라서, 목록에서 눌러 내 것으로 고쳐 주세요.`);
    go('home');
  };

  const saveDraft = () => {
    if (!draft) return;
    const name = draft.name.trim();
    const amount = Number(draft.amount);
    const day = Number(draft.day);
    const month = Number(draft.month);
    if (!name) return setError('이름을 넣어 주세요.');
    if (!amount || amount < 10) return setError('금액을 넣어 주세요.');
    if (!day || day < 1 || day > 31) return setError('결제일은 1일부터 31일 사이로 넣어 주세요.');
    if (draft.cycle === 'year' && (!month || month < 1 || month > 12)) return setError('결제 달은 1월부터 12월 사이로 넣어 주세요.');
    if (draft.cycle === 'year' && day > lastDayOf(2028, month)) return setError(`${month}월에는 ${day}일이 없어요.`);
    const sub: Sub = { id: draft.id ?? newId(), name: name.slice(0, 30), amount: Math.min(amount, 10_000_000), cycle: draft.cycle, day, month: draft.cycle === 'year' ? month : 1, category: draft.category, thinking: draft.thinking, people: draft.people };
    haptic('success');
    update((d) => ({ ...d, onboarded: true, subs: draft.id ? d.subs.map((s) => (s.id === draft.id ? sub : s)) : [...d.subs, sub] }));
    setStatus(draft.id ? `'${sub.name}'을(를) 고쳤어요.` : `'${sub.name}'을(를) 담았어요.`);
    go('home');
  };

  const removeDraft = () => {
    if (!draft?.id) return;
    const name = draft.name;
    haptic('tickWeak');
    update((d) => ({ ...d, subs: d.subs.filter((s) => s.id !== draft.id) }));
    setStatus(`'${name}'을(를) 목록에서 뺐어요.`);
    go('home');
  };

  const toggleThinking = (id: string) => {
    haptic('tickWeak');
    update((d) => ({ ...d, subs: d.subs.map((s) => (s.id === id ? { ...s, thinking: !s.thinking } : s)) }));
  };

  const share = async () => {
    if (busy || !data.subs.length) return;
    setBusy(true);
    setStatus('돌아보기 카드를 만드는 중이에요…');
    try {
      const r = monthReview(data, today);
      const url = await drawReviewCard({
        ...r,
        yearly: yearlyTotal(data.subs),
        cats: categoryTotals(data.subs).map((c) => ({ label: c.label, color: c.color, ratio: c.ratio, icon: c.id })),
        names: data.hideNames ? [] : data.subs.map((s) => s.name),
      });
      const msg = `[구독료 정리함] ${r.month}월 구독 ${r.count}개 · 한 달 ${won(r.total)}\n${diffLine(r.diff)}\n나도 정리해 보기: ${await appLink()}`;
      const res = await shareCard(url, `gudok-${today.slice(0, 7)}.png`, msg);
      if (res === 'saved-shared') setStatus('돌아보기 카드를 사진첩에 저장했어요. 공유창에 붙여 보내 보세요.');
      else if (res === 'saved') setStatus('돌아보기 카드를 사진첩에 저장했어요.');
      else if (res === 'web-shared') setStatus('');
      else if (res === 'cancelled') setStatus('공유를 취소했어요.');
      else {
        setShareImg(url);
        setStatus(res === 'copied' ? '문구를 복사했어요. 아래 이미지는 길게 눌러 저장할 수 있어요.' : '아래 이미지를 길게 눌러 저장해서 보내 주세요.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return <div className="page" />;

  const foot = (
    <p className="foot">
      구독 정보는 이 기기에만 저장돼요. 은행·카드와 연결하지 않아요.
      <br />
      빠른 추가의 요금은 예시라 실제와 다를 수 있어요.{!inToss() && ' (지금은 토스 밖 미리보기 화면이에요)'}
    </p>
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
          <img className="intro-img rise" src={artUri(s.img)} alt="" />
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
            {introStep + 1 < INTRO.length ? '다음' : '시작하기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'presets') {
    const pickedSum = PRESETS.filter((p) => picked.includes(p.name)).reduce((a, p) => a + p.amount, 0);
    body = (
      <div className="page has-cta presets">
        <div className="head">
          <h1>쓰고 있는 구독을 눌러 주세요</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            여러 개를 한 번에 고를 수 있어요. 요금은 예시라 담은 뒤 고칠 수 있어요.
          </Paragraph.Text>
        </div>
        <div className="filter" role="tablist" aria-label="카테고리">
          {(['all', ...CATEGORIES.filter((c) => c.id !== 'etc').map((c) => c.id)] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={filter === id} className={`filter-btn ${filter === id ? 'on' : ''}`} onClick={() => setFilter(id)}>
              {id === 'all' ? '전체' : categoryOf(id).label}
            </button>
          ))}
        </div>
        <ul className="preset-grid" aria-label="인기 구독">
          {PRESETS.filter((p) => filter === 'all' || p.category === filter).map((p) => {
            const on = picked.includes(p.name);
            return (
              <li key={p.name}>
                <button type="button" className={`preset ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => togglePreset(p.name)}>
                  <Icon k={p.category} />
                  <span className="preset-text">
                    <b>{p.name}</b>
                    <small>{`예시 월 ${won(p.amount)}`}</small>
                  </span>
                  <span className="check" aria-hidden>
                    {on ? '✓' : '+'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => openEdit()}>
            목록에 없어요, 직접 입력할게요
          </Button>
        </div>
        {foot}
        <div className="actions fixed">
          <Button display="block" size="xlarge" disabled={!picked.length} onClick={addPicked}>
            {picked.length ? `${picked.length}개 담기 · 월 ${won(pickedSum)}` : '구독을 골라 주세요'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'edit' && draft) {
    const amount = Number(draft.amount) || 0;
    const share = splitShare(amount, draft.people);
    const preview: Sub = { id: 'x', name: draft.name, amount, cycle: draft.cycle, day: Number(draft.day) || 1, month: Number(draft.month) || 1, category: draft.category, thinking: draft.thinking, people: draft.people };
    body = (
      <div className="page has-cta edit">
        <div className="head">
          <h1>{draft.id ? '구독 고치기' : '구독 직접 입력'}</h1>
        </div>
        <div className="sheet">
          <TextField variant="box" label="이름" labelOption="sustain" value={draft.name} maxLength={30} placeholder="예: 넷플릭스" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <SegmentedControl size="large" value={draft.cycle} onChange={(v) => (haptic('tickWeak'), setDraft({ ...draft, cycle: v as Cycle }))}>
            <SegmentedControl.Item value="month">매월 결제</SegmentedControl.Item>
            <SegmentedControl.Item value="year">매년 결제</SegmentedControl.Item>
          </SegmentedControl>
          <TextField variant="box" label={draft.cycle === 'month' ? '한 달 요금' : '1년 요금'} labelOption="sustain" inputMode="numeric" suffix="원" value={draft.amount} placeholder="예: 13500" onChange={(e) => setDraft({ ...draft, amount: digits(e.target.value).slice(0, 8) })} />
          <div className={draft.cycle === 'year' ? 'row2' : ''}>
            {draft.cycle === 'year' && <TextField variant="box" label="결제 달" labelOption="sustain" inputMode="numeric" suffix="월" value={draft.month} onChange={(e) => setDraft({ ...draft, month: digits(e.target.value).slice(0, 2) })} />}
            <TextField variant="box" label="결제일" labelOption="sustain" inputMode="numeric" suffix="일" value={draft.day} help={draft.cycle === 'month' && Number(draft.day) >= 29 ? '그 날이 없는 달은 말일에 결제돼요' : undefined} onChange={(e) => setDraft({ ...draft, day: digits(e.target.value).slice(0, 2) })} />
          </div>
          {Number(draft.day) >= 1 && Number(draft.day) <= 31 && (draft.cycle === 'month' || (Number(draft.month) >= 1 && Number(draft.month) <= 12)) && (
            <p className="next-hint">{`${cycleText(preview)} · 다음 결제 ${prettyDate(nextBill(preview, today))}`}</p>
          )}
          <p className="label">카테고리</p>
          <div className="cat-pick" role="radiogroup" aria-label="카테고리">
            {CATEGORIES.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={draft.category === c.id} className={`cat-btn ${draft.category === c.id ? 'on' : ''}`} onClick={() => setDraft({ ...draft, category: c.id })}>
                <Icon k={c.id} />
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <section className="card split" aria-label="나눠 내기">
          <div className="split-top">
            <Icon k="people" className="mini-art" />
            <div>
              <h2>가족·친구와 나눠 내기</h2>
              <Paragraph.Text typography="t7" color="var(--sub)">
                나를 포함한 인원이에요. 합계는 내 몫으로 계산해요.
              </Paragraph.Text>
            </div>
          </div>
          <div className="stepper-row">
            <Button size="medium" variant="weak" color="dark" disabled={draft.people <= 1} aria-label="한 명 줄이기" onClick={() => (haptic('tickWeak'), setDraft({ ...draft, people: Math.max(1, draft.people - 1) }))}>
              −
            </Button>
            <b className="people">{draft.people === 1 ? '혼자 내요' : `${draft.people}명이 나눠 내요`}</b>
            <Button size="medium" variant="weak" color="dark" disabled={draft.people >= 10} aria-label="한 명 늘리기" onClick={() => (haptic('tickWeak'), setDraft({ ...draft, people: Math.min(10, draft.people + 1) }))}>
              +
            </Button>
          </div>
          {draft.people > 1 && amount > 0 && (
            <p className="split-result">
              {`1인당 ${won(share.each)}`}
              {share.extra > 0 && <small>{` (10원 단위로 올려서 ${won(share.extra)} 남아요)`}</small>}
            </p>
          )}
        </section>

        <ul className="list">
          <ListRow
            contents={<ListRow.Texts type="2RowTypeA" top="해지 고민 중이에요" bottom={draft.thinking && amount ? `정리하면 1년에 ${won(yearlyOf(preview))} 아껴요` : '켜 두면 아낄 수 있는 돈을 계산해요'} />}
            right={<Switch checked={draft.thinking} aria-label="고민 중" onChange={(e) => (haptic('tickWeak'), setDraft({ ...draft, thinking: e.target.checked }))} />}
          />
        </ul>
        {error && (
          <p className="error pad" role="alert">
            {error}
          </p>
        )}
        {draft.id && (
          <div className="actions">
            <Button display="block" size="large" variant="weak" color="danger" onClick={removeDraft}>
              목록에서 빼기
            </Button>
          </div>
        )}
        {foot}
        <div className="actions fixed row2">
          <Button display="block" size="xlarge" variant="weak" color="dark" onClick={() => go('home')}>
            취소
          </Button>
          <Button display="block" size="xlarge" onClick={saveDraft}>
            {draft.id ? '고치기' : '담기'}
          </Button>
        </div>
      </div>
    );
  } else {
    const subs = data.subs;
    const total = monthlyTotal(subs);
    const soon = dueSoon(subs, today, 3);
    const list = upcoming(subs, today);
    const save = thinkingSavings(subs);
    const cats = categoryTotals(subs);
    const review = monthReview(data, today);
    const st = streak(data.visits, today);
    const week = last7(data.visits, today);

    body = (
      <div className="page home">
        <div className="head head-row">
          <div>
            <Paragraph.Text typography="t6" color="var(--sub)">
              {prettyDate(today)}
            </Paragraph.Text>
            <h1>구독료 정리함</h1>
          </div>
          {subs.length > 0 && (
            <Button size="small" variant="weak" onClick={openPresets}>
              + 추가
            </Button>
          )}
        </div>

        {soon.length > 0 && (
          <section className="banner rise" role="status" aria-label="3일 안에 결제">
            <Icon k="bell" className="banner-art" />
            <div>
              <b>{`3일 안에 결제돼요 · ${soon.length}개`}</b>
              <p>{soon.map((u) => `${u.sub.name} ${ddayText(u.dday)} ${won(myAmount(u.sub))}`).join(' / ')}</p>
            </div>
          </section>
        )}
        {status && (
          <p className="note" role="status">
            {status}
          </p>
        )}

        {subs.length === 0 ? (
          <section className="empty-box rise">
            <img className="empty-art" src={artUri('box')} alt="" />
            <h2>아직 정리한 구독이 없어요</h2>
            <p>쓰고 있는 구독을 눌러 담기만 하면 돼요.{'\n'}인기 구독으로 30초 만에 시작해 보세요.</p>
            <Button display="block" size="xlarge" onClick={openPresets}>
              인기 구독으로 시작하기
            </Button>
            <Button display="block" size="large" variant="weak" color="dark" onClick={() => openEdit()}>
              직접 입력하기
            </Button>
          </section>
        ) : (
          <>
            <section className="hero rise" aria-label="구독료 합계">
              <small>{`이번 달 구독료 · ${subs.length}개`}</small>
              <strong className="hero-num">{won(total)}</strong>
              <div className="hero-sub">
                <span>1년이면</span>
                <b>{won(yearlyTotal(subs))}</b>
              </div>
              {subs.some((s) => s.cycle === 'year' || s.people > 1) && <small className="hero-hint">연 결제는 12로 나누고, 나눠 내는 구독은 내 몫으로 계산했어요</small>}
            </section>

            <section className={`card save ${save.count ? 'on' : ''}`} aria-label="고민 중 절약액">
              <div className="save-top">
                <Icon k="coin" className="mini-art" />
                {save.count ? (
                  <div>
                    <Paragraph.Text typography="t7" color="var(--sub2)">{`'고민 중' ${save.count}개만 정리해도`}</Paragraph.Text>
                    <p className="save-num">{`1년 ${won(save.yearly)}`}</p>
                    <Paragraph.Text typography="t7" color="var(--sub)">{`한 달에 ${won(save.monthly)}씩 아껴요`}</Paragraph.Text>
                  </div>
                ) : (
                  <div>
                    <h2>해지 고민되는 구독이 있나요?</h2>
                    <Paragraph.Text typography="t7" color="var(--sub)">
                      아래 목록에서 &apos;고민&apos;을 눌러 두면 정리했을 때 1년에 얼마 아끼는지 보여 드려요.
                    </Paragraph.Text>
                  </div>
                )}
              </div>
            </section>

            <section className="card" aria-label="다음 결제">
              <h2>다음 결제</h2>
              <ul className="subs">
                {list.map((u) => (
                  <li key={u.sub.id} className={u.sub.thinking ? 'thinking' : ''}>
                    <button type="button" className="sub-main" onClick={() => openEdit(u.sub)} aria-label={`${u.sub.name} 고치기`}>
                      <Icon k={u.sub.category} />
                      <span className="sub-text">
                        <b>{u.sub.name}</b>
                        <small>
                          {`${shortDate(u.date)} · ${u.sub.cycle === 'month' ? '매월' : '매년'}`}
                          {u.sub.people > 1 && ` · ${u.sub.people}명 나눔`}
                        </small>
                      </span>
                      <span className="sub-right">
                        <span className={`dday ${u.dday <= 3 ? 'near' : ''}`}>{ddayText(u.dday)}</span>
                        <b>{won(myAmount(u.sub))}</b>
                      </span>
                    </button>
                    <button type="button" className={`think-btn ${u.sub.thinking ? 'on' : ''}`} aria-pressed={u.sub.thinking} onClick={() => toggleThinking(u.sub.id)}>
                      {u.sub.thinking ? '고민 중' : '고민'}
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card" aria-label="카테고리별 비율">
              <h2>어디에 많이 쓸까</h2>
              <div className="stack" aria-hidden>
                {cats.map((c) => (
                  <i key={c.id} style={{ width: `${c.ratio * 100}%`, background: c.color }} />
                ))}
              </div>
              <ul className="cats">
                {cats.map((c) => (
                  <li key={c.id}>
                    <Icon k={c.id} />
                    <span className="cat-name">{c.label}</span>
                    <span className="bar">
                      <i style={{ width: `${Math.max(4, c.ratio * 100)}%`, background: c.color }} />
                    </span>
                    <b>{`${Math.round(c.ratio * 100)}%`}</b>
                    <small>{won(c.monthly)}</small>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card review" aria-label="월말 돌아보기">
              <div className="review-top">
                <div>
                  <Paragraph.Text typography="t7" color="var(--sub2)">
                    월말 돌아보기
                  </Paragraph.Text>
                  <h2 className="review-title">{`${review.month}월 구독 ${review.count}개 · ${won(review.total)}`}</h2>
                  <Paragraph.Text typography="t7" color={review.diff !== null && review.diff < 0 ? 'var(--blue)' : review.diff ? 'var(--red)' : 'var(--sub)'}>
                    {diffLine(review.diff)}
                  </Paragraph.Text>
                </div>
                <Icon k="card" className="mini-art" />
              </div>
              <div className="review-switch">
                <span>
                  <b>카드에서 서비스 이름 숨기기</b>
                  <small>숨겨도 개수·합계·비율은 보여요. 개별 금액은 늘 빠져요</small>
                </span>
                <Switch checked={data.hideNames} aria-label="서비스 이름 숨기기" onChange={(e) => (haptic('tickWeak'), update((d) => ({ ...d, hideNames: e.target.checked })))} />
              </div>
              <Button display="block" size="large" onClick={share} loading={busy}>
                돌아보기 카드 공유하기
              </Button>
            </section>
            {shareImg && <img className="shot" src={shareImg} alt="공유용 월말 돌아보기 카드 이미지" />}
          </>
        )}

        <section className="card streak" aria-label="확인 습관">
          <div className="streak-top">
            <div className="streak-num">
              <Paragraph.Text typography="t7" color="var(--sub2)">
                확인 습관
              </Paragraph.Text>
              <strong className="big-num">{`${st}일 연속`}</strong>
            </div>
            <Badge size="small" variant="weak" color="elephant">
              최근 7일
            </Badge>
          </div>
          <ol className="stamps" aria-label="최근 7일 확인 도장">
            {week.map((w) => {
              const [y, m, dd] = w.day.split('-').map(Number);
              const isToday = w.day === today;
              return (
                <li key={w.day} className={`${w.done ? 'done' : ''} ${isToday ? 'today' : ''}`}>
                  <span className="stamp" aria-label={w.done ? '확인' : '빈 칸'}>
                    {w.done ? '✓' : ''}
                  </span>
                  <small>{isToday ? '오늘' : WEEK[new Date(y, m - 1, dd).getDay()]}</small>
                </li>
              );
            })}
          </ol>
          <Paragraph.Text typography="t7" color="var(--sub)">
            하루 한 번 열어 결제일을 확인하면 도장이 찍혀요. 보상은 없어요, 습관만 남아요.
          </Paragraph.Text>
        </section>

        <ul className="list">
          <ListRow onClick={openPresets} right={<span className="chev" aria-hidden>›</span>} left={<Icon k="box" className="row-art" />} contents={<ListRow.Texts type="2RowTypeA" top="인기 구독에서 담기" bottom="여러 개를 한 번에" />} />
          <ListRow onClick={() => openEdit()} right={<span className="chev" aria-hidden>›</span>} left={<Icon k="calendar" className="row-art" />} contents={<ListRow.Texts type="2RowTypeA" top="직접 입력하기" bottom="이름·금액·결제일·카테고리" />} />
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<Icon k="bell" className="row-art" />} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
