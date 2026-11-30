import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, ColorSchemeArea, ListRow, Paragraph, Switch, TextArea, TextField, useAppearance } from '@toss/tds-mobile';
import { CORNERS, STARTERS, cornerOf, findItem, suggest, type CornerId } from './lib/dict';
import { parseMany, qtyText, type Parsed } from './lib/parse';
import {
  MAX_TEMPLATES,
  addItems,
  allChecked,
  budgetOf,
  dayOf,
  deleteTemplate,
  diffLine,
  emptyData,
  finishTrip,
  monthStats,
  moveCorner,
  prettyDay,
  progress,
  removeItem,
  restore,
  saveTemplate,
  sections,
  toLite,
  toggleItem,
  topFavorites,
  updateItem,
  won,
  type Data,
  type Item,
  type Lite,
} from './lib/store';
import { MAX_SHARE, PARAM, encodeList, listFromSearch, listText } from './lib/link';
import { artUri, type ArtKind } from './lib/art';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard, shareText } from './lib/toss';
import { drawMonthCard } from './lib/shareImage';

const STORE_KEY = 'jangbogi.v1';
type Screen = 'intro' | 'home' | 'add' | 'item' | 'order' | 'templates' | 'send' | 'finish' | 'import';

const INTRO: { img: ArtKind; title: string; body: string }[] = [
  { img: 'memo', title: '붙여넣기 한 번에 정리', body: '"우유 2, 계란 한 판"처럼 적거나\n메모를 통째로 붙여 넣으면 품목·수량을 알아서 나눠요.' },
  { img: 'cart', title: '마트 동선대로 줄 세우기', body: '과일·채소부터 냉동·생활용품까지 코너별로 묶어요.\n담을 때마다 톡, 다 담으면 축하해 드려요.' },
  { img: 'coin', title: '예산과 지난 가격 기억', body: '한 번 넣은 가격은 다음에도 채워 두고\n예상 합계를 예산 막대로 보여 드려요.' },
  { img: 'family', title: '가족에게 목록 그대로', body: '링크로 보내면 받는 사람이 눌러서\n자기 장보기 목록으로 바로 가져가요.' },
];
const TEMPLATE_HINTS = ['김장', '캠핑', '명절', '주말 장보기', '아이 간식'];

type Draft = { id: string; name: string; qty: number; unit: string; memo: string; price: string; corner: CornerId };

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
  const [incoming, setIncoming] = useState<Lite[]>([]);
  const [q, setQ] = useState('');
  const [paste, setPaste] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tplName, setTplName] = useState('');
  const [amount, setAmount] = useState('');
  const [budgetText, setBudgetText] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const [party, setParty] = useState(0);
  const wasAll = useRef(false);

  const today = dayOf(now);

  useEffect(() => {
    const got = listFromSearch(window.location.search);
    if (got.length) {
      // 받은 목록은 한 번만 보여 주고 주소에서 지운다
      try {
        const u = new URL(window.location.href);
        u.searchParams.delete(PARAM);
        window.history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch {
        /* 주소를 못 바꿔도 괜찮다 */
      }
    }
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      setBudgetText(d.budget ? String(d.budget) : '');
      wasAll.current = allChecked(d.items);
      if (got.length) {
        setIncoming(got);
        setScreen('import');
      } else setScreen(d.onboarded ? 'home' : 'intro');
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
  // 다 담은 순간 한 번 축하
  useEffect(() => {
    const all = allChecked(data.items);
    if (loaded && all && !wasAll.current) {
      haptic('confetti');
      setParty((p) => p + 1);
    }
    wasAll.current = all;
  }, [data.items, loaded]);

  const go = (s: Screen) => {
    setShareImg('');
    setError('');
    setScreen(s);
  };

  /** 사전에 없는 이름은 전에 내가 정해 둔 코너·단위를 쓴다 */
  const withKnown = (list: (Parsed | Lite)[]) =>
    list.map((p) => {
      const k = data.known[p.name];
      return p.corner === 'etc' && k ? { ...p, corner: k.corner, unit: p.unit === '개' ? k.unit : p.unit } : p;
    });

  const addList = (list: (Parsed | Lite)[], msg?: string) => {
    if (!list.length) return;
    haptic('tickWeak');
    setData((d) => ({ ...addItems(d, withKnown(list)), onboarded: true }));
    setStatus(msg ?? (list.length === 1 ? `'${list[0].name} ${qtyText(list[0].qty, list[0].unit)}'을(를) 담았어요.` : `${list.length}개를 담았어요.`));
  };

  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    go('home');
  };

  const openAdd = () => {
    setQ('');
    setPaste('');
    setStatus('');
    go('add');
  };

  const openItem = (i: Item) => {
    setDraft({ id: i.id, name: i.name, qty: i.qty, unit: i.unit, memo: i.memo, price: i.price ? String(i.price) : '', corner: i.corner });
    setStatus('');
    go('item');
  };

  const addFromInput = () => {
    const list = parseMany(q);
    if (!list.length) return;
    addList(list);
    setQ('');
  };

  const toggle = (id: string) => {
    haptic('tickWeak');
    setData((d) => toggleItem(d, id));
  };

  const saveDraft = () => {
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) return setError('이름을 넣어 주세요.');
    const price = Number(draft.price) || 0;
    haptic('success');
    setData((d) => updateItem(d, draft.id, { name: name.slice(0, 20), qty: draft.qty, unit: draft.unit.trim().slice(0, 4) || '개', memo: draft.memo.trim().slice(0, 30), price, corner: draft.corner }));
    setStatus(`'${name}'을(를) 고쳤어요.`);
    go('home');
  };

  const removeDraft = () => {
    if (!draft) return;
    haptic('tickWeak');
    setData((d) => removeItem(d, draft.id));
    setStatus(`'${draft.name}'을(를) 목록에서 뺐어요.`);
    go('home');
  };

  const saveBudget = (v: string) => {
    const t = digits(v).slice(0, 8);
    setBudgetText(t);
    setData((d) => ({ ...d, budget: Number(t) || 0 }));
  };

  const openFinish = () => {
    const bought = data.items.some((i) => i.checked) ? data.items.filter((i) => i.checked) : data.items;
    const sum = bought.reduce((a, i) => a + Math.round(i.price * i.qty), 0);
    setAmount(sum ? String(sum) : '');
    setStatus('');
    go('finish');
  };

  const doFinish = () => {
    const a = Number(amount);
    if (!a || a < 10) return setError('실제로 쓴 금액을 넣어 주세요.');
    haptic('success');
    const next = finishTrip(data, today, a);
    const st = monthStats(next.trips, today);
    setData(next);
    setStatus(`기록했어요. 이번 달 장보기 ${st.count}회 · ${won(st.total)}`);
    go('home');
  };

  const sendItems = () => {
    const open = data.items.filter((i) => !i.checked);
    return (open.length ? open : data.items).slice(0, MAX_SHARE).map(toLite);
  };

  const doSend = async () => {
    const list = sendItems();
    if (busy || !list.length) return;
    setBusy(true);
    try {
      const link = await appLink(`?${PARAM}=${encodeList(list)}`);
      const msg = `[장보기 메모] 장볼 것 ${list.length}개\n${listText(list)}\n\n링크를 열면 이 목록을 내 장보기 목록으로 가져올 수 있어요.\n${link}`;
      const r = await shareText(msg);
      haptic(r === 'failed' ? 'error' : 'success');
      setStatus(r === 'shared' ? '목록을 보냈어요.' : r === 'copied' ? '목록과 링크를 복사했어요. 가족 대화방에 붙여 넣어 주세요.' : '보내지 못했어요. 잠시 뒤 다시 해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const acceptIncoming = () => {
    addList(incoming, `받은 목록 ${incoming.length}개를 내 목록에 담았어요.`);
    setIncoming([]);
    go('home');
  };

  const shareMonth = async () => {
    const st = monthStats(data.trips, today);
    if (busy || !st.count) return;
    setBusy(true);
    setStatus('월말 장보기 카드를 만드는 중이에요…');
    try {
      const url = await drawMonthCard(st, data.hideNames ? [] : st.top);
      const msg = `[장보기 메모] ${st.month}월 장보기 ${st.count}회 · ${won(st.total)}\n${diffLine(st.diff)}\n나도 장보기 정리해 보기: ${await appLink()}`;
      const res = await shareCard(url, `jangbogi-${st.key}.png`, msg);
      if (res === 'saved-shared') setStatus('장보기 카드를 사진첩에 저장했어요. 공유창에 붙여 보내 보세요.');
      else if (res === 'saved') setStatus('장보기 카드를 사진첩에 저장했어요.');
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
      목록·가격·기록은 이 기기에만 저장돼요. 가족에게 보내는 링크에는 품목 이름과 수량만 담겨요.
      {!inToss() && <><br />(지금은 토스 밖 미리보기 화면이에요)</>}
    </p>
  );
  const inList = (name: string) => data.items.find((i) => i.name === name && !i.checked);
  const favs = topFavorites(data.freq, 10);
  const favNames = favs.length ? favs.map((f) => f.name) : STARTERS;
  const favChips = (
    <div className="chips fav-chips">
      {favNames.map((name) => {
        const it = findItem(name);
        const k = data.known[name];
        const has = inList(name);
        const corner = it?.corner ?? k?.corner ?? 'etc';
        return (
          <button key={name} type="button" className={`chip ${has ? 'on' : ''}`} onClick={() => addList([{ name, corner, qty: 1, unit: it?.unit ?? k?.unit ?? '개' }])}>
            <Icon k={corner} className="chip-icon" />
            {name}
            <span className="chip-plus" aria-hidden>
              {has ? qtyText(has.qty, has.unit) : '+'}
            </span>
          </button>
        );
      })}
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
  } else if (screen === 'import') {
    const secs = sections(
      incoming.map((l, i) => ({ ...l, id: `in${i}`, memo: '', price: 0, checked: false })),
      data.order,
    );
    body = (
      <div className="page has-cta import">
        <section className="import-top rise">
          <Icon k="family" className="import-art" />
          <h1>{`가족이 보낸 장보기 목록 · ${incoming.length}개`}</h1>
          <p>내 목록에 담으면 코너별로 정리돼요. 이미 있는 품목은 수량만 더해요.</p>
        </section>
        {secs.map((s) => (
          <section key={s.corner} className="card corner-card">
            <div className="corner-head">
              <Icon k={s.corner} />
              <h2>{s.label}</h2>
            </div>
            <ul className="items">
              {s.items.map((i) => (
                <li key={i.id} className="item plain">
                  <span className="name">{i.name}</span>
                  <b className="qty">{qtyText(i.qty, i.unit)}</b>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {foot}
        <div className="actions fixed row2">
          <Button display="block" size="xlarge" variant="weak" color="dark" onClick={() => (setIncoming([]), go(data.onboarded ? 'home' : 'intro'))}>
            괜찮아요
          </Button>
          <Button display="block" size="xlarge" onClick={acceptIncoming}>
            내 목록에 담기
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'add') {
    const known = Object.entries(data.known).map(([name, v]) => ({ name, ...v }));
    const parsedQ = parseMany(q);
    const word = q.split(/[\n,，/]/).pop()?.replace(/\s*\d.*$/, '').trim() ?? '';
    const sug = q.includes(',') || /\d/.test(q) ? [] : suggest(word, data.freq, known, 6);
    const pasted = parseMany(paste);
    body = (
      <div className="page has-cta add">
        <div className="head">
          <h1>무엇을 살까요?</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            이름만 적어도, &quot;우유 2, 계란 한 판&quot;처럼 수량까지 적어도 돼요.
          </Paragraph.Text>
        </div>
        <div className="sheet">
          <div className="quick-row">
            <TextField
              variant="box"
              label="빠른 추가"
              labelOption="sustain"
              value={q}
              maxLength={200}
              placeholder="예: 우유 2, 계란 한 판"
              enterKeyHint="done"
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) addFromInput();
              }}
            />
            <Button size="large" disabled={!parsedQ.length} onClick={addFromInput}>
              담기
            </Button>
          </div>
          {sug.length > 0 && (
            <ul className="sug" aria-label="자동 완성">
              {sug.map((s) => (
                <li key={s.name}>
                  <button type="button" onClick={() => (addList([{ name: s.name, corner: s.corner, qty: 1, unit: s.unit }]), setQ(''))}>
                    <Icon k={s.corner} />
                    <span className="sug-name">{s.name}</span>
                    <small>{`${cornerOf(s.corner).label} · ${s.unit}${data.prices[s.name] ? ` · 지난번 ${won(data.prices[s.name])}` : ''}`}</small>
                    <span className="chip-plus" aria-hidden>
                      +
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {parsedQ.length > 1 && <p className="next-hint">{`${parsedQ.length}개로 알아들었어요: ${listText(parsedQ)}`}</p>}
          {status && (
            <p className="note left" role="status">
              {status}
            </p>
          )}
        </div>

        <section className="card" aria-label="자주 사는 것">
          <div className="card-head">
            <h2>{favs.length ? '자주 사는 것 Top 10' : '많이들 사는 것'}</h2>
            <small>한 번 누르면 1개씩</small>
          </div>
          {favChips}
          {data.last.length > 0 && (
            <Button display="block" size="large" variant="weak" onClick={() => addList(data.last, `지난번 목록 ${data.last.length}개를 그대로 담았어요.`)}>
              {`지난번 목록 그대로 다시 · ${data.last.length}개`}
            </Button>
          )}
        </section>

        <section className="card" aria-label="여러 줄 붙여넣기">
          <div className="card-head">
            <h2>메모 통째로 붙여넣기</h2>
            <small>줄바꿈·쉼표로 나눠요</small>
          </div>
          <TextArea variant="box" label="장보기 메모" labelOption="sustain" value={paste} height={120} placeholder={'우유 2\n계란 한 판\n대파 1단, 두부 두 모'} onChange={(e) => setPaste(e.target.value.slice(0, 2000))} />
          {pasted.length > 0 && (
            <ul className="parsed" aria-label="알아들은 품목">
              {pasted.map((p, i) => (
                <li key={i}>
                  <Icon k={p.corner} className="chip-icon" />
                  {p.name} <b>{qtyText(p.qty, p.unit)}</b>
                  {p.memo && <small>{` (${p.memo})`}</small>}
                </li>
              ))}
            </ul>
          )}
          <Button display="block" size="large" disabled={!pasted.length} onClick={() => (addList(pasted), setPaste(''))}>
            {pasted.length ? `${pasted.length}개 한 번에 담기` : '붙여 넣으면 품목을 나눠 드려요'}
          </Button>
        </section>

        {data.templates.length > 0 && (
          <section className="card" aria-label="내 템플릿">
            <div className="card-head">
              <h2>내 목록 템플릿</h2>
              <button type="button" className="text-btn" onClick={() => go('templates')}>
                관리
              </button>
            </div>
            <div className="chips">
              {data.templates.map((t) => (
                <button key={t.id} type="button" className="chip" onClick={() => addList(t.items, `'${t.name}' 템플릿 ${t.items.length}개를 담았어요.`)}>
                  <Icon k="basket" className="chip-icon" />
                  {t.name}
                  <span className="chip-plus">{t.items.length}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        {foot}
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={() => go('home')}>
            {data.items.length ? `목록 보기 · ${data.items.length}개` : '목록으로'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'item' && draft) {
    const last = data.prices[draft.name.trim()];
    const price = Number(draft.price) || 0;
    body = (
      <div className="page has-cta edit">
        <div className="head">
          <h1>품목 고치기</h1>
        </div>
        <div className="sheet">
          <TextField variant="box" label="이름" labelOption="sustain" value={draft.name} maxLength={20} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <div className="stepper-row">
            <Button size="medium" variant="weak" color="dark" disabled={draft.qty <= 0.5} aria-label="하나 줄이기" onClick={() => (haptic('tickWeak'), setDraft({ ...draft, qty: Math.max(0.5, draft.qty >= 2 ? draft.qty - 1 : 0.5) }))}>
              −
            </Button>
            <b className="people">{qtyText(draft.qty, draft.unit || '개') + (draft.unit === '개' || !draft.unit ? '개' : '')}</b>
            <Button size="medium" variant="weak" color="dark" disabled={draft.qty >= 999} aria-label="하나 늘리기" onClick={() => (haptic('tickWeak'), setDraft({ ...draft, qty: Math.min(999, draft.qty < 1 ? 1 : draft.qty + 1) }))}>
              +
            </Button>
          </div>
          <div className="row2">
            <TextField variant="box" label="단위" labelOption="sustain" value={draft.unit} maxLength={4} placeholder="개" onChange={(e) => setDraft({ ...draft, unit: e.target.value })} />
            <TextField
              variant="box"
              label={`예상 가격(1${draft.unit || '개'}당)`}
              labelOption="sustain"
              inputMode="numeric"
              suffix="원"
              value={draft.price}
              placeholder={last ? String(last) : '예: 2980'}
              onChange={(e) => setDraft({ ...draft, price: digits(e.target.value).slice(0, 8) })}
            />
          </div>
          <p className="next-hint">{price ? `이 품목 예상 ${won(price * draft.qty)} · 다음에 담을 때도 이 가격을 채워 둘게요` : last ? `지난번 가격 ${won(last)}` : '가격을 넣으면 예상 합계에 들어가고, 다음에도 기억해요'}</p>
          <TextField variant="box" label="메모" labelOption="sustain" value={draft.memo} maxLength={30} placeholder="예: 저지방, 큰 것" onChange={(e) => setDraft({ ...draft, memo: e.target.value })} />
          <p className="label">코너</p>
          <div className="cat-pick" role="radiogroup" aria-label="코너">
            {CORNERS.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={draft.corner === c.id} className={`cat-btn ${draft.corner === c.id ? 'on' : ''}`} onClick={() => setDraft({ ...draft, corner: c.id })}>
                <Icon k={c.id} />
                {c.label}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p className="error pad" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="danger" onClick={removeDraft}>
            목록에서 빼기
          </Button>
        </div>
        {foot}
        <div className="actions fixed row2">
          <Button display="block" size="xlarge" variant="weak" color="dark" onClick={() => go('home')}>
            취소
          </Button>
          <Button display="block" size="xlarge" onClick={saveDraft}>
            고치기
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'order') {
    body = (
      <div className="page has-cta order">
        <div className="head">
          <h1>코너 순서 바꾸기</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            자주 가는 마트의 동선대로 맞춰 두면 목록이 그 순서로 정리돼요.
          </Paragraph.Text>
        </div>
        <ol className="order-list">
          {data.order.map((id, i) => (
            <li key={id}>
              <span className="order-num">{i + 1}</span>
              <Icon k={id} />
              <b>{cornerOf(id).label}</b>
              <button type="button" className="move" aria-label={`${cornerOf(id).label} 위로`} disabled={i === 0} onClick={() => (haptic('tickWeak'), setData((d) => ({ ...d, order: moveCorner(d.order, id, -1) })))}>
                ↑
              </button>
              <button type="button" className="move" aria-label={`${cornerOf(id).label} 아래로`} disabled={i === data.order.length - 1} onClick={() => (haptic('tickWeak'), setData((d) => ({ ...d, order: moveCorner(d.order, id, 1) })))}>
                ↓
              </button>
            </li>
          ))}
        </ol>
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => setData((d) => ({ ...d, order: emptyData().order }))}>
            기본 순서로 되돌리기
          </Button>
        </div>
        {foot}
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={() => go('home')}>
            다 했어요
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'templates') {
    const full = data.templates.length >= MAX_TEMPLATES && !data.templates.some((t) => t.name === tplName.trim());
    body = (
      <div className="page has-cta templates">
        <div className="head">
          <h1>목록 템플릿</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            김장·캠핑·명절처럼 가끔 돌아오는 장보기를 저장해 두고 한 번에 담아요.
          </Paragraph.Text>
        </div>
        <section className="card" aria-label="지금 목록 저장">
          <h2>{`지금 목록 저장 · ${data.items.length}개`}</h2>
          <TextField variant="box" label="템플릿 이름" labelOption="sustain" value={tplName} maxLength={12} placeholder="예: 캠핑" onChange={(e) => setTplName(e.target.value)} />
          <div className="chips">
            {TEMPLATE_HINTS.map((h) => (
              <button key={h} type="button" className={`chip small ${tplName === h ? 'on' : ''}`} onClick={() => setTplName(h)}>
                {h}
              </button>
            ))}
          </div>
          <Button
            display="block"
            size="large"
            disabled={!data.items.length || !tplName.trim() || full}
            onClick={() => {
              haptic('success');
              setData((d) => saveTemplate(d, tplName, d.items));
              setStatus(`'${tplName.trim()}' 템플릿으로 저장했어요.`);
              setTplName('');
            }}
          >
            {!data.items.length ? '목록이 비어 있어요' : full ? `템플릿은 ${MAX_TEMPLATES}개까지예요` : '템플릿으로 저장'}
          </Button>
          {status && (
            <p className="note left" role="status">
              {status}
            </p>
          )}
        </section>
        {data.templates.length === 0 ? (
          <section className="empty-box small">
            <img className="empty-art" src={artUri('basket')} alt="" />
            <p>아직 저장한 템플릿이 없어요.</p>
          </section>
        ) : (
          data.templates.map((t) => (
            <section key={t.id} className="card tpl">
              <div className="card-head">
                <h2>{t.name}</h2>
                <small>{`${t.items.length}개`}</small>
              </div>
              <p className="tpl-text">{listText(t.items)}</p>
              <div className="row2">
                <Button size="medium" variant="weak" color="danger" onClick={() => setData((d) => deleteTemplate(d, t.id))}>
                  지우기
                </Button>
                <Button size="medium" onClick={() => (addList(t.items, `'${t.name}' 템플릿 ${t.items.length}개를 담았어요.`), go('home'))}>
                  목록에 담기
                </Button>
              </div>
            </section>
          ))
        )}
        {foot}
        <div className="actions fixed">
          <Button display="block" size="xlarge" variant="weak" color="dark" onClick={() => (setStatus(''), go('home'))}>
            목록으로
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'send') {
    const list = sendItems();
    const extra = Math.max(0, data.items.filter((i) => !i.checked).length - MAX_SHARE);
    body = (
      <div className="page has-cta send">
        <section className="import-top rise">
          <Icon k="family" className="import-art" />
          <h1>가족에게 보내기</h1>
          <p>받는 사람이 링크를 열면 이 목록을 자기 장보기 목록으로 바로 가져가요.</p>
        </section>
        <section className="card" aria-label="보낼 내용">
          <div className="card-head">
            <h2>{`보낼 목록 · ${list.length}개`}</h2>
            <small>아직 안 담은 것</small>
          </div>
          <div className="bubble">
            <b>[장보기 메모] {`장볼 것 ${list.length}개`}</b>
            <p>{listText(list)}</p>
            <small>링크를 열면 이 목록을 내 장보기 목록으로 가져올 수 있어요.</small>
          </div>
          <ul className="privacy">
            <li>품목 이름과 수량만 보내요</li>
            <li>가격·메모·장보기 기록은 보내지 않아요</li>
            <li>{extra ? `한 번에 ${MAX_SHARE}개까지라 ${extra}개는 빠져요` : `한 번에 ${MAX_SHARE}개까지 보낼 수 있어요`}</li>
          </ul>
        </section>
        {status && (
          <p className="note" role="status">
            {status}
          </p>
        )}
        {foot}
        <div className="actions fixed row2">
          <Button display="block" size="xlarge" variant="weak" color="dark" onClick={() => (setStatus(''), go('home'))}>
            닫기
          </Button>
          <Button display="block" size="xlarge" disabled={!list.length} loading={busy} onClick={doSend}>
            {inToss() ? '토스로 보내기' : '보내기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'finish') {
    const bought = data.items.some((i) => i.checked) ? data.items.filter((i) => i.checked) : data.items;
    const left = data.items.length - bought.length;
    const st = monthStats(data.trips, today);
    body = (
      <div className="page has-cta finish">
        <section className="import-top rise">
          <Icon k="coin" className="import-art" />
          <h1>장보기 끝! 얼마 썼나요?</h1>
          <p>{`담은 ${bought.length}개를 기록해요.${left ? ` 안 담은 ${left}개는 다음 장보기로 남겨 둘게요.` : ''}`}</p>
        </section>
        <div className="sheet">
          <TextField variant="box" label="실제로 쓴 금액" labelOption="sustain" inputMode="numeric" suffix="원" value={amount} placeholder="영수증 합계" onChange={(e) => setAmount(digits(e.target.value).slice(0, 8))} />
          <p className="next-hint">{`이 기록까지 이번 달 장보기 ${st.count + 1}회 · ${won(st.total + (Number(amount) || 0))}`}</p>
        </div>
        {error && (
          <p className="error pad" role="alert">
            {error}
          </p>
        )}
        {foot}
        <div className="actions fixed row2">
          <Button display="block" size="xlarge" variant="weak" color="dark" onClick={() => go('home')}>
            아직이에요
          </Button>
          <Button display="block" size="xlarge" onClick={doFinish}>
            기록하기
          </Button>
        </div>
      </div>
    );
  } else {
    const items = data.items;
    const secs = sections(items, data.order);
    const pr = progress(items);
    const all = allChecked(items);
    const bd = budgetOf(items, data.budget);
    const st = monthStats(data.trips, today);
    const leftCorners = secs.filter((s) => s.done < s.items.length).map((s) => s.label);
    const ratio = bd.budget ? Math.min(1, bd.expected / bd.budget) : 0;

    body = (
      <div className="page home">
        <div className="head head-row">
          <div>
            <Paragraph.Text typography="t6" color="var(--sub)">
              {prettyDay(today)}
            </Paragraph.Text>
            <h1>장보기 메모</h1>
          </div>
          {items.length > 0 && (
            <Button size="small" variant="weak" onClick={openAdd}>
              + 담기
            </Button>
          )}
        </div>
        {status && (
          <p className="note" role="status">
            {status}
          </p>
        )}

        {items.length === 0 ? (
          <section className="empty-box rise">
            <img className="empty-art" src={artUri('cart')} alt="" />
            <h2>장볼 것이 아직 없어요</h2>
            <p>{'적거나 붙여 넣기만 하면\n코너별로 알아서 정리해 드려요.'}</p>
            <Button display="block" size="xlarge" onClick={openAdd}>
              빠른 추가로 시작하기
            </Button>
            {data.last.length > 0 && (
              <Button display="block" size="large" variant="weak" onClick={() => addList(data.last, `지난번 목록 ${data.last.length}개를 그대로 담았어요.`)}>
                {`지난번 목록 그대로 다시 · ${data.last.length}개`}
              </Button>
            )}
            <div className="empty-favs">
              <small>{favs.length ? '자주 사는 것' : '많이들 사는 것'} · 눌러서 바로 담기</small>
              {favChips}
            </div>
          </section>
        ) : (
          <>
            <section className={`hero ${all ? 'all' : ''}`} aria-label="담은 정도">
              <small>장바구니에 담은 것</small>
              <div className="hero-line">
                <strong className="hero-num">{`${pr.done} / ${pr.total}`}</strong>
                <img className="hero-art" src={artUri(all ? 'party' : 'cart')} alt="" />
              </div>
              <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={pr.total} aria-valuenow={pr.done}>
                <i style={{ width: `${pr.total ? (pr.done / pr.total) * 100 : 0}%` }} />
              </div>
              <small className="hero-hint">{all ? '다 담았어요! 계산하고 금액을 기록해 보세요' : `남은 코너 · ${leftCorners.join(' → ')}`}</small>
            </section>

            {all && (
              <section className="celebrate" key={party} role="status">
                <div className="confetti" aria-hidden>
                  {Array.from({ length: 14 }, (_, i) => (
                    <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 5) * 0.08}s`, background: CORNERS[i % 12].color }} />
                  ))}
                </div>
                <b>장보기 완료!</b>
                <p>빠뜨린 것 없이 다 담았어요.</p>
                <Button display="block" size="large" onClick={openFinish}>
                  장보기 끝내고 금액 기록하기
                </Button>
              </section>
            )}

            {secs.map((s) => (
              <section key={s.corner} className={`card corner-card ${s.done === s.items.length ? 'done' : ''}`} aria-label={`${s.label} 코너`}>
                <div className="corner-head">
                  <Icon k={s.corner} />
                  <h2>{s.label}</h2>
                  <span className="corner-count">{`${s.done}/${s.items.length}`}</span>
                </div>
                <ul className="items">
                  {s.items.map((i) => (
                    <li key={i.id} className={`item ${i.checked ? 'checked' : ''}`}>
                      <button type="button" className="check" role="checkbox" aria-checked={i.checked} aria-label={`${i.name} 담기`} onClick={() => toggle(i.id)}>
                        <svg viewBox="0 0 24 24" aria-hidden>
                          <path d="M5 12.5 L10 17 L19 7.5" />
                        </svg>
                      </button>
                      <button type="button" className="item-main" aria-label={`${i.name} 고치기`} onClick={() => openItem(i)}>
                        <span className="item-text">
                          <span className="name">{i.name}</span>
                          {i.memo && <small>{i.memo}</small>}
                        </span>
                        <span className="item-right">
                          <b className="qty">{qtyText(i.qty, i.unit)}</b>
                          {i.price > 0 && <small>{won(i.price * i.qty)}</small>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <div className="actions row2">
              <Button display="block" size="large" variant="weak" onClick={() => (setStatus(''), go('send'))}>
                가족에게 보내기
              </Button>
              <Button display="block" size="large" variant="weak" color="dark" onClick={openFinish}>
                장보기 끝내기
              </Button>
            </div>
          </>
        )}

        <section className={`card budget ${bd.over ? 'over' : ''}`} aria-label="예산">
          <div className="budget-top">
            <Icon k="coin" className="mini-art" />
            <div>
              <h2>이번 장보기 예산</h2>
              <Paragraph.Text typography="t7" color="var(--sub)">
                품목을 눌러 가격을 넣으면 다음에도 기억해요
              </Paragraph.Text>
            </div>
          </div>
          <TextField variant="box" label="예산" labelOption="sustain" inputMode="numeric" suffix="원" value={budgetText} placeholder="예: 50000" onChange={(e) => saveBudget(e.target.value)} />
          <div className="bgt-bar" aria-hidden>
            <i style={{ width: `${ratio * 100}%` }} />
          </div>
          <div className="bgt-nums">
            <span>
              <small>예상 합계</small>
              <b>{won(bd.expected)}</b>
            </span>
            <span>
              <small>담은 것</small>
              <b>{won(bd.inCart)}</b>
            </span>
            <span>
              <small>{bd.over ? '넘어요' : '남아요'}</small>
              <b className={bd.over ? 'red' : 'blue'}>{bd.budget ? won(bd.over || bd.budget - bd.expected) : '-'}</b>
            </span>
          </div>
          {items.length > 0 && bd.unpriced > 0 && <small className="bgt-hint">{`가격을 안 넣은 품목 ${bd.unpriced}개는 합계에서 빠졌어요`}</small>}
        </section>

        <section className="card review" aria-label="이번 달 장보기">
          <div className="review-top">
            <div>
              <Paragraph.Text typography="t7" color="var(--sub2)">
                {`${st.month}월 장보기`}
              </Paragraph.Text>
              <h2 className="review-title">{`이번 달 장보기 ${st.count}회 · ${won(st.total)}`}</h2>
              <Paragraph.Text typography="t7" color={st.diff !== null && st.diff < 0 ? 'var(--blue)' : st.diff ? 'var(--red)' : 'var(--sub)'}>
                {st.count ? diffLine(st.diff) : '장보기를 끝내고 금액을 기록하면 여기에 쌓여요'}
              </Paragraph.Text>
            </div>
            <Icon k="basket" className="mini-art" />
          </div>
          {st.corners.length > 0 && (
            <ul className="cats">
              {st.corners.slice(0, 4).map((c) => (
                <li key={c.corner}>
                  <Icon k={c.corner} />
                  <span className="cat-name">{c.label}</span>
                  <span className="bar">
                    <i style={{ width: `${Math.max(4, c.ratio * 100)}%`, background: c.color }} />
                  </span>
                  <b>{`${Math.round(c.ratio * 100)}%`}</b>
                </li>
              ))}
            </ul>
          )}
          {st.count > 0 && (
            <>
              <div className="review-switch">
                <span>
                  <b>카드에서 품목 이름 숨기기</b>
                  <small>숨겨도 횟수·합계·코너 비율은 보여요</small>
                </span>
                <Switch checked={data.hideNames} aria-label="품목 이름 숨기기" onChange={(e) => (haptic('tickWeak'), setData((d) => ({ ...d, hideNames: e.target.checked })))} />
              </div>
              <Button display="block" size="large" onClick={shareMonth} loading={busy}>
                월말 장보기 카드 공유하기
              </Button>
            </>
          )}
        </section>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 월말 장보기 카드 이미지" />}

        <ul className="list">
          <ListRow onClick={() => (setStatus(''), go('templates'))} right={<span className="chev" aria-hidden>›</span>} left={<Icon k="basket" className="row-art" />} contents={<ListRow.Texts type="2RowTypeA" top="목록 템플릿" bottom={data.templates.length ? `${data.templates.length}개 · 김장·캠핑·명절 목록 저장` : '김장·캠핑·명절 목록 저장'} />} />
          <ListRow onClick={() => go('order')} right={<span className="chev" aria-hidden>›</span>} left={<Icon k="cart" className="row-art" />} contents={<ListRow.Texts type="2RowTypeA" top="코너 순서 바꾸기" bottom="자주 가는 마트 동선에 맞추기" />} />
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<Icon k="memo" className="row-art" />} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
