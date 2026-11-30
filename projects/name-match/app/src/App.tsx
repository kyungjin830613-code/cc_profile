import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, ColorSchemeArea, Paragraph, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import {
  NAME_MAX, RELS, activityFor, calcMatch, chemistry, checkName, maskName, parseShare, reading, relById, shareQuery,
  type Cell, type Match, type RelId,
} from './lib/match';
import { addRecord, clearHistory, emptyData, removeRecord, restore, sortedHistory, toggleFav, type Data } from './lib/store';
import { nameStrokes } from './lib/strokes';
import { logoUri, relUri } from './lib/art';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { drawMatchCard, headline } from './lib/shareImage';

const STORE_KEY = 'ireum.v1';
type Screen = 'intro' | 'home' | 'calc' | 'result' | 'history';
type Nav = { s: Screen };
type Cur = { a: string; b: string; rel: RelId; m: Match; r: Match; animate: boolean };
const DISCLAIMER = '재미로 보는 놀이입니다. 이름 획수로 만든 숫자일 뿐, 두 사람의 사이를 정하지 않아요.';
const CALC_MS = 2400;

const INTRO: { art: string; title: string; body: string }[] = [
  { art: 'logo', title: '두 이름, 몇 % 통할까?', body: '이름 글자 획수를 번갈아 적고\n이웃끼리 더해 가는 그 시절 이름 궁합 놀이를\n그대로 옮겼어요.' },
  { art: 'friend', title: '계산 과정을 한 줄씩 보여 줘요', body: '획수 피라미드가 한 줄씩 줄어드는 걸 같이 보고,\n순서를 바꾼 결과도 나란히 비교해요.' },
  { art: 'crush', title: '이름은 이 기기에만', body: '공유 카드에는 기본으로 첫 글자만(김○○) 보여요.\n공유 링크에는 이름이 들어가지 않아요.' },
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

const p2 = (n: number) => String(n).padStart(2, '0');
const dayOf = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const prettyDate = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

/** 획수 피라미드. visible = 보여 줄 줄 수 */
function Pyramid({ first, rows, visible, small = false }: { first: Cell[]; rows: number[][]; visible: number; small?: boolean }) {
  return (
    <div className={`pyr ${small ? 'small' : ''}`} aria-label="획수 계산 과정">
      <div className="pyr-row letters" aria-hidden>
        {first.map((c, i) => (
          <span key={i} className={`pyr-ch ${c.side}`}>
            {c.ch}
          </span>
        ))}
      </div>
      {rows.slice(0, visible).map((row, ri) => (
        <div key={ri} className={`pyr-row ${ri === rows.length - 1 ? 'last' : ''} ${ri === visible - 1 ? 'fresh' : ''}`}>
          {row.map((n, i) => (
            <span key={i} className={`pyr-n ${ri === 0 ? first[i].side : ''}`}>
              {n}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [nav, setNav] = useState<Nav>({ s: 'home' });
  const [introStep, setIntroStep] = useState(0);
  const [nameA, setNameA] = useState('');
  const [nameB, setNameB] = useState('');
  const [rel, setRel] = useState<RelId>('friend');
  const [errA, setErrA] = useState('');
  const [errB, setErrB] = useState('');
  const [cur, setCur] = useState<Cur | null>(null);
  const [step, setStep] = useState(0);
  const [showRev, setShowRev] = useState(false);
  const [fullName, setFullName] = useState(false);
  const [shareImg, setShareImg] = useState('');
  const [status, setStatus] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shared] = useState(() => parseShare(window.location.search));
  const [today] = useState(() => dayOf(new Date()));
  const bRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      setNameA(d.myName);
      setRel(shared?.rel ?? d.lastRel);
      const first: Nav = { s: d.onboarded || shared ? 'home' : 'intro' };
      history.replaceState(first, '');
      setNav(first);
      setLoaded(true);
    });
    const onPop = (e: PopStateEvent) => {
      setStatus('');
      setShareImg('');
      setConfirmClear(false);
      const n = (e.state as Nav | null) ?? { s: 'home' };
      setNav(n.s === 'calc' ? { s: 'home' } : n);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [shared]);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data, loaded]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [nav]);

  // 계산 연출: 피라미드를 한 줄씩(전체 2~3초) 보여 주고 결과로 넘어간다
  useEffect(() => {
    if (nav.s !== 'calc' || !cur) return;
    const total = cur.m.rows.length;
    if (step < total) {
      const t = setTimeout(() => {
        haptic(step + 1 === total ? 'success' : 'tickWeak');
        setStep(step + 1);
      }, Math.round(CALC_MS / total));
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      history.replaceState({ s: 'result' }, '');
      setNav({ s: 'result' });
    }, 900);
    return () => clearTimeout(t);
  }, [nav, step, cur]);

  const go = (n: Nav) => {
    setStatus('');
    setShareImg('');
    setConfirmClear(false);
    history.pushState(n, '');
    setNav(n);
  };
  const back = () => {
    if (history.state && (history.state as Nav).s !== 'home' && history.length > 1) history.back();
    else go({ s: 'home' });
  };
  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    history.replaceState({ s: 'home' }, '');
    setNav({ s: 'home' });
  };
  const pickRel = (id: RelId) => {
    haptic('tickWeak');
    setRel(id);
  };

  const makeCur = (a: string, b: string, r: RelId, animate: boolean): Cur => ({ a, b, rel: r, m: calcMatch(a, b), r: calcMatch(b, a), animate });

  const start = () => {
    const ca = checkName(nameA);
    const cb = checkName(nameB);
    setErrA(ca.ok ? '' : ca.error);
    setErrB(cb.ok ? '' : cb.error);
    if (!ca.ok || !cb.ok) {
      haptic('error');
      return;
    }
    haptic('tickWeak');
    const c = makeCur(ca.name, cb.name, rel, true);
    setNameA(ca.name);
    setNameB(cb.name);
    setCur(c);
    setShowRev(false);
    setFullName(false);
    setStep(0);
    setData((d) => addRecord(d, { a: c.a, b: c.b, rel: c.rel, pct: c.m.pct, rev: c.r.pct, at: Date.now() }));
    go({ s: 'calc' });
  };
  const skip = () => {
    if (!cur) return;
    haptic('success');
    setStep(cur.m.rows.length);
    history.replaceState({ s: 'result' }, '');
    setNav({ s: 'result' });
  };
  const openRec = (a: string, b: string, r: RelId) => {
    haptic('tickWeak');
    setCur(makeCur(a, b, r, false));
    setShowRev(false);
    setFullName(false);
    go({ s: 'result' });
  };
  const replay = () => {
    if (!cur) return;
    haptic('tickWeak');
    setStep(0);
    setShareImg('');
    history.replaceState({ s: 'calc' }, '');
    setNav({ s: 'calc' });
  };

  const share = async () => {
    if (!cur || busy) return;
    setBusy(true);
    setStatus('공유 카드를 만드는 중이에요…');
    try {
      const r = relById(cur.rel)!;
      const url = await drawMatchCard({
        nameA: fullName ? cur.a : maskName(cur.a),
        nameB: fullName ? cur.b : maskName(cur.b),
        relId: cur.rel,
        relLabel: r.label,
        pct: cur.m.pct,
        rev: cur.r.pct,
        rows: cur.m.rows,
        reading: reading(cur.rel, cur.m.pct),
        keywords: chemistry(cur.rel, cur.m.pct),
        activity: activityFor(cur.rel, cur.m.pct, cur.r.pct, today),
        dateText: prettyDate(Date.now()),
      });
      // 공유 문구·링크에는 이름을 넣지 않는다(%와 관계만)
      const msg = `[이름 궁합] ${headline(r.label, cur.m.pct)}\n순서를 바꾸면 ${cur.r.pct}%\n나도 해 보기: ${await appLink(shareQuery(cur.m.pct, cur.rel))}`;
      const res = await shareCard(url, `ireum-gunghap-${cur.m.pct}.png`, msg);
      if (res === 'saved-shared') setStatus('카드를 사진첩에 저장했어요. 공유창에 붙여 보내 보세요.');
      else if (res === 'saved') setStatus('카드를 사진첩에 저장했어요.');
      else if (res === 'web-shared') setStatus('');
      else if (res === 'cancelled') setStatus('공유를 취소했어요.');
      else {
        setShareImg(url);
        setStatus(res === 'copied' ? '문구와 링크를 복사했어요. 아래 이미지는 길게 눌러 저장할 수 있어요.' : '아래 이미지를 길게 눌러 저장해서 보내 주세요.');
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
      이름과 기록은 이 기기에만 저장되고 어디로도 보내지 않아요.{!inToss() && <><br />(지금은 토스 밖 미리보기 화면이에요)</>}
    </p>
  );
  const backBtn = (
    <button type="button" className="back" onClick={back} aria-label="뒤로">
      ‹
    </button>
  );
  const strokeHint = (name: string) => {
    const c = checkName(name);
    if (!c.ok) return null;
    const s = nameStrokes(c.name);
    return (
      <small className="hint">
        {'획수 '}
        {Array.from(c.name).map((ch, i) => (
          <span key={i}>
            {ch}
            <b>{s[i]}</b>
          </span>
        ))}
      </small>
    );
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
          <img className="intro-img rise" src={s.art === 'logo' ? logoUri() : relUri(s.art as RelId)} alt="" />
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
            {introStep + 1 < INTRO.length ? '다음' : '궁합 보러 가기'}
          </Button>
        </div>
      </div>
    );
  } else if (nav.s === 'calc' && cur) {
    const done = step >= cur.m.rows.length;
    body = (
      <div className="page calc">
        <div className="calc-head">
          <img src={relUri(cur.rel)} alt="" />
          <p>
            <b className="a">{cur.a}</b> × <b className="b">{cur.b}</b>
          </p>
          <small>{done ? '계산 끝!' : '획수를 번갈아 적고, 이웃끼리 더해서 일의 자리만 남겨요'}</small>
        </div>
        <section className="card pyr-card">
          <Pyramid first={cur.m.first} rows={cur.m.rows} visible={step} />
        </section>
        <div className={`calc-pct ${done ? 'on' : ''}`} aria-live="polite">
          {done ? `${cur.m.pct}%` : '…'}
        </div>
        {!done && (
          <div className="actions">
            <Button display="block" size="large" variant="weak" color="dark" onClick={skip}>
              바로 결과 보기
            </Button>
          </div>
        )}
      </div>
    );
  } else if (nav.s === 'result' && cur) {
    const r = relById(cur.rel)!;
    const pct = cur.m.pct;
    const same = cur.m.pct === cur.r.pct;
    body = (
      <div className="page result-page">
        <div className="head head-back">
          {backBtn}
          <div>
            <Paragraph.Text typography="t7" color="var(--sub)">
              {`${r.label} 궁합`}
            </Paragraph.Text>
            <h1>
              <span className="a">{cur.a}</span> × <span className="b">{cur.b}</span>
            </h1>
          </div>
        </div>

        <section className="card hero" aria-label="궁합 결과">
          <img className="hero-art" src={relUri(cur.rel)} alt="" />
          <div className="hero-pct">{`${pct}%`}</div>
          <p className="hero-read">{reading(cur.rel, pct)}</p>
          <div className="chips center">
            {chemistry(cur.rel, pct).map((k) => (
              <span key={k} className="chip">{`#${k}`}</span>
            ))}
          </div>
        </section>

        <section className="card swap" aria-label="순서 바꾸기">
          <div className="sec-head">
            <h2>순서를 바꾸면?</h2>
            <small>{same ? '앞뒤가 똑같아요!' : '누구 이름을 먼저 쓰냐에 따라 달라져요'}</small>
          </div>
          <div className="swap-row">
            <div className="swap-box on">
              <small>
                <span className="a">{cur.a}</span> → <span className="b">{cur.b}</span>
              </small>
              <b>{`${cur.m.pct}%`}</b>
            </div>
            <div className="swap-box">
              <small>
                <span className="b">{cur.b}</span> → <span className="a">{cur.a}</span>
              </small>
              <b>{`${cur.r.pct}%`}</b>
            </div>
          </div>
        </section>

        <section className="card" aria-label="계산 과정">
          <div className="sec-head">
            <h2>계산 과정</h2>
            <SegmentedControl size="small" value={showRev ? 'rev' : 'fwd'} onChange={(v) => (haptic('tickWeak'), setShowRev(v === 'rev'))}>
              <SegmentedControl.Item value="fwd">{`${Array.from(cur.a)[0]} 먼저`}</SegmentedControl.Item>
              <SegmentedControl.Item value="rev">{`${Array.from(cur.b)[0]} 먼저`}</SegmentedControl.Item>
            </SegmentedControl>
          </div>
          {showRev ? <Pyramid first={cur.r.first} rows={cur.r.rows} visible={cur.r.rows.length} small /> : <Pyramid first={cur.m.first} rows={cur.m.rows} visible={cur.m.rows.length} small />}
          <small className="how">글자 획수를 번갈아 적고, 이웃한 두 수를 더해 일의 자리만 남기기를 두 수가 남을 때까지 되풀이해요.</small>
        </section>

        <section className="card today" aria-label="오늘 함께 하면 좋은 일">
          <span className="eyebrow">오늘 함께 하면 좋은 일</span>
          <p>{activityFor(cur.rel, pct, cur.r.pct, today)}</p>
        </section>

        <section className="card" aria-label="공유 카드">
          <h2>공유 카드</h2>
          <SegmentedControl size="large" value={fullName ? 'full' : 'mask'} onChange={(v) => (haptic('tickWeak'), setShareImg(''), setFullName(v === 'full'))}>
            <SegmentedControl.Item value="mask">첫 글자만</SegmentedControl.Item>
            <SegmentedControl.Item value="full">이름 전체</SegmentedControl.Item>
          </SegmentedControl>
          <Paragraph.Text typography="t7" color="var(--sub)">
            {fullName
              ? `카드에 ${cur.a} × ${cur.b} 이름이 그대로 들어가요. 링크에는 이름이 들어가지 않아요.`
              : `카드에는 ${maskName(cur.a)} × ${maskName(cur.b)}처럼 첫 글자만 보여요. 링크에는 이름이 들어가지 않아요.`}
          </Paragraph.Text>
          <Button display="block" size="large" loading={busy} onClick={share}>
            공유 카드 만들기
          </Button>
        </section>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 이름 궁합 카드 이미지" />}

        <div className="actions">
          <div className="row2">
            <Button size="large" variant="weak" onClick={replay}>
              계산 다시 보기
            </Button>
            <Button size="large" variant="weak" onClick={() => go({ s: 'history' })}>
              궁합 기록
            </Button>
          </div>
          <Button
            display="block"
            size="large"
            variant="weak"
            color="dark"
            onClick={() => {
              setNameB('');
              go({ s: 'home' });
              setTimeout(() => bRef.current?.focus(), 50);
            }}
          >
            다른 이름으로 해 보기
          </Button>
        </div>
        {foot}
      </div>
    );
  } else if (nav.s === 'history') {
    const list = sortedHistory(data);
    body = (
      <div className="page">
        <div className="head head-back">
          {backBtn}
          <div>
            <Paragraph.Text typography="t7" color="var(--sub)">
              {`최근 ${data.history.length}개 · 최대 20개`}
            </Paragraph.Text>
            <h1>궁합 기록</h1>
          </div>
        </div>
        {list.length === 0 ? (
          <div className="empty">
            <img className="empty-img" src={logoUri()} alt="" />
            <p>{'아직 본 궁합이 없어요.\n두 이름을 넣고 첫 궁합을 계산해 보세요.'}</p>
          </div>
        ) : (
          <>
            <ul className="rec-list">
              {list.map((h) => (
                <li key={h.id} className="rec">
                  <button type="button" className="rec-main" onClick={() => openRec(h.a, h.b, h.rel)}>
                    <img src={relUri(h.rel)} alt="" />
                    <span className="rec-text">
                      <b>
                        <span className="a">{h.a}</span> × <span className="b">{h.b}</span>
                      </b>
                      <small>{`${relById(h.rel)!.label} · 순서 바꾸면 ${h.rev}% · ${prettyDate(h.at)}`}</small>
                    </span>
                    <span className="rec-pct">{`${h.pct}%`}</span>
                  </button>
                  <button
                    type="button"
                    className={`star ${h.fav ? 'on' : ''}`}
                    aria-label={h.fav ? `${h.a} ${h.b} 즐겨찾기 빼기` : `${h.a} ${h.b} 즐겨찾기`}
                    aria-pressed={h.fav}
                    onClick={() => (haptic('tickWeak'), setData((d) => toggleFav(d, h.id)))}
                  >
                    {h.fav ? '★' : '☆'}
                  </button>
                  <button type="button" className="rec-del" aria-label={`${h.a} ${h.b} 기록 지우기`} onClick={() => (haptic('tickWeak'), setData((d) => removeRecord(d, h.id)))}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
            <p className="note">★ 즐겨찾기는 맨 위에, 20개가 넘으면 오래된 기록부터 빠져요(즐겨찾기는 남겨요).</p>
            <div className="actions">
              {confirmClear ? (
                <div className="confirm card">
                  <span>{`기록 ${data.history.length}개를 모두 지울까요? 되돌릴 수 없어요.`}</span>
                  <div className="row2">
                    <Button size="large" variant="weak" color="dark" onClick={() => setConfirmClear(false)}>
                      그대로 두기
                    </Button>
                    <Button
                      size="large"
                      color="danger"
                      onClick={() => {
                        haptic('tickWeak');
                        setData((d) => clearHistory(d));
                        setConfirmClear(false);
                      }}
                    >
                      모두 지우기
                    </Button>
                  </div>
                </div>
              ) : (
                <Button display="block" size="large" variant="weak" color="dark" onClick={() => setConfirmClear(true)}>
                  전체 지우기
                </Button>
              )}
            </div>
          </>
        )}
        {foot}
      </div>
    );
  } else {
    const recent = sortedHistory(data).slice(0, 3);
    const sr = shared ? relById(shared.rel)! : null;
    body = (
      <div className="page home">
        <div className="head head-row">
          <div className="brand">
            <img src={logoUri()} alt="" />
            <h1>이름 궁합</h1>
          </div>
          <Button size="small" variant="weak" onClick={() => (haptic('tickWeak'), go({ s: 'history' }))}>
            {`기록 ${data.history.length}`}
          </Button>
        </div>

        {shared && sr && (
          <section className="card invite" aria-label="받은 결과">
            <img src={relUri(shared.rel)} alt="" />
            <div>
              <small>친구가 보낸 결과</small>
              <p>
                {`${sr.label} 궁합 `}
                <b>{`${shared.pct}%`}</b>
              </p>
              <small>나도 두 이름을 넣고 해 보세요!</small>
            </div>
          </section>
        )}

        <section className="card form" aria-label="이름 넣기">
          <label className="field">
            <span className="label">내 이름</span>
            <input
              className={`name-input a ${errA ? 'bad' : ''}`}
              value={nameA}
              maxLength={NAME_MAX + 2}
              placeholder="예: 김하늘"
              aria-label="내 이름"
              autoComplete="off"
              onChange={(e) => (setNameA(e.target.value), setErrA(''))}
            />
            {errA ? <small className="error">{errA}</small> : strokeHint(nameA)}
          </label>
          <div className="x-mark" aria-hidden>
            ×
          </div>
          <label className="field">
            <span className="label">상대 이름</span>
            <input
              ref={bRef}
              className={`name-input b ${errB ? 'bad' : ''}`}
              value={nameB}
              maxLength={NAME_MAX + 2}
              placeholder="예: 이바다"
              aria-label="상대 이름"
              autoComplete="off"
              enterKeyHint="done"
              onChange={(e) => (setNameB(e.target.value), setErrB(''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) start();
              }}
            />
            {errB ? <small className="error">{errB}</small> : strokeHint(nameB)}
          </label>
          <span className="label">어떤 사이인가요?</span>
          <div className="rels" role="radiogroup" aria-label="관계">
            {RELS.map((r) => (
              <button key={r.id} type="button" role="radio" aria-checked={rel === r.id} className={`rel ${rel === r.id ? 'on' : ''}`} onClick={() => pickRel(r.id)}>
                <img src={relUri(r.id)} alt="" />
                <span>{r.label}</span>
              </button>
            ))}
          </div>
          <Button display="block" size="xlarge" onClick={start}>
            궁합 계산하기
          </Button>
        </section>

        <section className="card how-card" aria-label="놀이 방법">
          <h2>이렇게 계산해요</h2>
          <ol>
            <li>두 이름 글자를 번갈아 놓아요. (김이민지수은)</li>
            <li>글자마다 획수를 적어요. (자음·모음 획수의 합)</li>
            <li>이웃한 두 수를 더해 일의 자리만 남겨요.</li>
            <li>두 수가 남을 때까지 되풀이하면 그게 궁합 %!</li>
          </ol>
        </section>

        {recent.length > 0 && (
          <section className="card" aria-label="최근 궁합">
            <div className="sec-head">
              <h2>최근 궁합</h2>
              <button type="button" className="link" onClick={() => go({ s: 'history' })}>
                전체 보기 ›
              </button>
            </div>
            <div className="chips">
              {recent.map((h) => (
                <button key={h.id} type="button" className="chip" onClick={() => openRec(h.a, h.b, h.rel)}>
                  {h.fav && <i className="mini-star">★</i>}
                  {`${h.a} × ${h.b}`}
                  <b>{`${h.pct}%`}</b>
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
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
