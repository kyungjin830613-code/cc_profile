import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppearance } from '@toss/tds-mobile';
import { GlobeCanvas, type GlobeHandle } from './GlobeCanvas';
import { motionNeedsPermission, motionSupported, requestMotion } from './lib/motion';
import { SCENES } from './lib/scenes';
import { thumbUrl, type Look } from './lib/globe';
import { MAX_CODE, MAX_FROM, MAX_MSG, MAX_TO, charLen, codeFromSearch, decodeCard, encodeCard, linkQuery, tidy, type CardData, type DecodeFail } from './lib/codec';
import { PHRASE_GROUPS } from './lib/phrases';
import { flagsOf, piiText, warnText } from './lib/safety';
import { badges, kstDay, msToMidnight, prettyDate, specialOf } from './lib/dates';
import { STORE_KEY, addTo, emptyData, replyDraft, restore, serialize, type Data, type Saved } from './lib/store';
import { drawShareCard } from './lib/shareImage';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard, shareText } from './lib/toss';

type Screen = 'intro' | 'home' | 'pick' | 'write' | 'preview' | 'open' | 'view' | 'bad' | 'shelf';
type Nav = { s: Screen; card?: CardData; kind?: 'received' | 'sent'; reason?: DecodeFail | 'unsafe'; /** 이미 흔들어 연 화면(뒤로 돌아와도 열린 채) */ opened?: boolean };

const STORM_MS = 2600;
const NOTICE = '메시지는 서버에 저장되지 않고 링크 안에만 담겨요. 받은·보낸 스노우볼은 이 기기에만 저장돼요.';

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

/** 글자 수 제한(이모지도 한 글자) */
const clip = (s: string, max: number) => (charLen(s) > max ? Array.from(s).slice(0, max).join('') : s);

const emptyDraft = (): CardData => ({ scene: 0, to: '', msg: '', from: '' });

function Foot() {
  return (
    <p className="foot">
      {NOTICE}
      <br />
      욕설·비하·성적인 말이나 개인정보는 보내지 말아 주세요.
    </p>
  );
}

export default function App() {
  const dark = useDark();
  const reduced = useReducedMotion();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stack, setStack] = useState<Nav[]>([{ s: 'home' }]);
  const [introStep, setIntroStep] = useState(0);
  const [draft, setDraft] = useState<CardData>(emptyDraft);
  const [touched, setTouched] = useState(false);
  // 권한이 필요 없는 휴대폰(안드로이드)은 처음부터 기기 흔들기를 켠다. iOS는 버튼으로 묻는다
  const [motionOn, setMotionOn] = useState(() => !motionNeedsPermission() && motionSupported());
  const [needPerm, setNeedPerm] = useState(() => motionNeedsPermission());
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [withMsg, setWithMsg] = useState(false);
  const [busy, setBusy] = useState(false);
  const [group, setGroup] = useState(0);
  const [shelfTab, setShelfTab] = useState<'received' | 'sent'>('received');

  const nav = stack[stack.length - 1];
  const screen = nav.s;
  const special = specialOf(now);
  const look: Look = special ?? 'normal';
  // 처음 화면 장면은 날마다 바뀐다. 12/25는 트리, 1/1은 새해 해돋이
  const homeScene = special === 'christmas' ? 'tree' : special === 'newyear' ? 'sunrise' : SCENES[kstDay(now) % SCENES.length].id;

  // 처음: 저장 값 복원 → 받은 링크 확인
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      let d = restore(raw);
      const code = codeFromSearch(window.location.search);
      let first: Nav[] = d.onboarded ? [{ s: 'home' }] : [{ s: 'intro' }];
      if (code !== null) {
        const r = decodeCard(code);
        if (r.ok && flagsOf(`${r.card.to}\n${r.card.msg}\n${r.card.from}`).length === 0) {
          d = { ...d, onboarded: true, received: addTo(d.received, r.card, Date.now()) };
          first = [{ s: 'home' }, { s: 'open', card: r.card, kind: 'received' }];
        } else {
          first = [{ s: 'home' }, { s: 'bad', reason: r.ok ? 'unsafe' : r.reason }];
          d = { ...d, onboarded: true };
        }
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

  // 시계: 30초마다·앱에 돌아오면·자정에(D-day와 12/25·1/1 연출이 바뀐다)
  useEffect(() => {
    let mid: number | undefined;
    const tick = () => {
      const ms = Date.now();
      setNow(ms);
      window.clearTimeout(mid);
      mid = window.setTimeout(tick, msToMidnight(ms) + 500);
    };
    tick();
    const t = setInterval(tick, 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      window.clearTimeout(mid);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const go = (n: Nav) => {
    setStatus('');
    setShareImg('');
    setStack((s) => [...s, n]);
    window.scrollTo(0, 0);
  };
  const back = () => {
    setStatus('');
    setShareImg('');
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    window.scrollTo(0, 0);
  };
  const home = () => {
    setStatus('');
    setShareImg('');
    setStack([{ s: 'home' }]);
    window.scrollTo(0, 0);
  };
  useBackNav(stack.length > 1, () => {
    const left = stack.length - 1;
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
    setStatus('');
    setShareImg('');
    return left > 1;
  });

  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    setStack([{ s: 'home' }]);
  };

  const startNew = () => {
    setDraft({ ...emptyDraft(), from: data.myName });
    setTouched(false);
    setWithMsg(false);
    go({ s: 'pick' });
  };
  const startReply = (card: CardData) => {
    setDraft(replyDraft(card, data.myName));
    setTouched(false);
    setWithMsg(false);
    go({ s: 'pick' });
  };

  // 쓰기 검사
  const t = tidy(draft);
  const errTo = !t.to ? '받는 사람 호칭을 적어 주세요.' : warnText(t.to);
  const errMsg = !t.msg ? '메시지를 적어 주세요.' : warnText(t.msg);
  const errFrom = warnText(t.from);
  const pii = piiText(`${t.to} ${t.msg} ${t.from}`);
  const code = t.to && t.msg ? encodeCard(t) : '';
  const tooLong = code.length > MAX_CODE;
  const canPreview = !errTo && !errMsg && !errFrom && !tooLong;

  const toPreview = () => {
    setTouched(true);
    if (!canPreview) {
      haptic('error');
      const first = document.querySelector<HTMLElement>('.field.bad input, .field.bad textarea');
      first?.focus();
      return;
    }
    haptic('tickWeak');
    go({ s: 'preview', card: t });
  };

  const shareMessage = (card: CardData, link: string) => `To. ${card.to}\n스노우볼이 도착했어요. 흔들어서 열어 보세요!\n${link}`;

  const sendLink = async (card: CardData) => {
    if (busy) return;
    setBusy(true);
    setStatus('');
    try {
      const c = encodeCard(card);
      const link = await appLink(linkQuery(c));
      const r = await shareText(shareMessage(card, link));
      if (r !== 'failed') {
        setData((d) => ({ ...d, sent: addTo(d.sent, card, Date.now()), myName: card.from || d.myName }));
        haptic('success');
      }
      setStatus(r === 'shared' ? '보냈어요. 보낸 스노우볼은 선반에 있어요.' : r === 'copied' ? '링크를 복사했어요. 메신저에 붙여 넣어 보내 주세요.' : '보내지 못했어요. 잠시 뒤 다시 해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const sendImage = async (card: CardData) => {
    if (busy) return;
    setBusy(true);
    setStatus('');
    try {
      const url = drawShareCard(card, withMsg, look).toDataURL('image/png');
      const link = await appLink(linkQuery(encodeCard(card)));
      const r = await shareCard(url, 'snowball-card.png', shareMessage(card, link));
      if (r === 'cancelled') return;
      setData((d) => ({ ...d, sent: addTo(d.sent, card, Date.now()), myName: card.from || d.myName }));
      haptic('success');
      if (r === 'show-image' || r === 'copied' || r === 'saved') setShareImg(url);
      setStatus(
        r === 'saved-shared'
          ? '사진첩에 카드를 저장하고 링크를 보냈어요.'
          : r === 'web-shared'
            ? '카드를 보냈어요.'
            : r === 'saved'
              ? '사진첩에 카드를 저장했어요.'
              : r === 'copied'
                ? '링크를 복사했어요. 아래 카드 이미지는 길게 눌러 저장할 수 있어요.'
                : '아래 카드 이미지를 길게 눌러 저장해 주세요.',
      );
    } finally {
      setBusy(false);
    }
  };

  const enableMotion = async () => {
    const ok = await requestMotion();
    setMotionOn(ok);
    setNeedPerm(false);
    setData((d) => ({ ...d, motionAsked: true }));
    setStatus(ok ? '이제 휴대폰을 흔들어도 눈이 날려요.' : '기기 흔들기를 쓸 수 없어요. 화면을 문지르거나 눌러 주세요.');
  };

  if (!loaded) return <div className="app" />;

  let body: ReactNode = null;
  if (screen === 'intro') {
    const steps = [
      { scenes: [0, 2, 5], title: '흔들면 눈이 내리는 카드', text: '장면을 고르고 마음을 담으면\n나만의 스노우볼 카드가 돼요.' },
      { scenes: [4], title: '흔들어야 열리는 메시지', text: '받은 사람이 스노우볼을 흔들면\n눈이 가라앉으며 메시지가 나타나요.' },
      { scenes: [7, 3], title: '링크로 주고받기', text: '메시지는 링크 안에만 담겨요.\n받은 스노우볼에는 바로 답장할 수 있어요.' },
    ];
    const st = steps[introStep];
    body = (
      <div className="page">
        <div className="top-bar end">
          <button className="btn ghost small" onClick={finishIntro}>
            건너뛰기
          </button>
        </div>
        <div className="intro-body">
          <div className={`intro-art n${st.scenes.length}`}>
            {st.scenes.map((i) => (
              <img key={i} src={thumbUrl(SCENES[i].id, 140, look)} alt="" />
            ))}
          </div>
          <h1>{st.title}</h1>
          <p>{st.text}</p>
          <div className="dots" aria-hidden="true">
            {steps.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
        </div>
        <div className="actions">
          {introStep < steps.length - 1 ? (
            <button className="btn primary big" onClick={() => setIntroStep(introStep + 1)}>
              다음
            </button>
          ) : (
            <button className="btn primary big" onClick={finishIntro}>
              시작하기
            </button>
          )}
        </div>
        <Foot />
      </div>
    );
  } else if (screen === 'home') {
    const bs = badges(now);
    body = (
      <div className="page">
        <div className="home-head">
          {bs.length > 0 && (
            <div className="badges">
              {bs.map((b) => (
                <span key={b.id} className={`dbadge ${b.id}${b.today ? ' today' : ''}`}>
                  {b.text}
                </span>
              ))}
            </div>
          )}
          <h1>흔들면 눈 오는 스노우볼 카드</h1>
          <p className="sub">{special === 'christmas' ? '오늘은 눈이 금빛으로 내려요.' : special === 'newyear' ? '오늘은 알록달록한 새해 눈이 내려요.' : '스노우볼을 문지르거나 눌러 보세요.'}</p>
        </div>
        <div className="globe-wrap home">
          <GlobeCanvas scene={homeScene} look={look} reduced={reduced} start="drift" motion={motionOn} label="눈이 내리는 스노우볼. 문지르거나 누르면 눈이 날려요." className="globe" onShake={() => haptic('tickWeak')} />
        </div>
        <div className="actions">
          <button className="btn primary big" onClick={startNew}>
            스노우볼 카드 만들기
          </button>
        </div>
        <button className="card shelf-row" onClick={() => go({ s: 'shelf' })}>
          <span className="shelf-icons" aria-hidden="true">
            {[1, 6, 3].map((i) => (
              <img key={i} src={thumbUrl(SCENES[i].id, 140, look)} alt="" />
            ))}
          </span>
          <span className="shelf-text">
            <strong>내 스노우볼 선반</strong>
            <span className="sub">
              받은 {data.received.length}개 · 보낸 {data.sent.length}개
            </span>
          </span>
          <span className="chev" aria-hidden="true">
            ›
          </span>
        </button>
        {needPerm && (
          <div className="actions">
            <button className="btn soft" onClick={enableMotion}>
              휴대폰 흔들기로 눈 날리기 켜기
            </button>
          </div>
        )}
        <p className="note" role="status">
          {status}
        </p>
        <button className="btn ghost small center" onClick={() => { setIntroStep(0); go({ s: 'intro' }); }}>
          사용 방법 다시 보기
        </button>
        <Foot />
      </div>
    );
  } else if (screen === 'pick') {
    body = (
      <div className="page has-cta">
        <div className="head">
          <p className="kicker">1/2 장면 고르기</p>
          <h1>어떤 스노우볼을 보낼까요?</h1>
        </div>
        <ul className="scenes" role="radiogroup" aria-label="장면">
          {SCENES.map((s, i) => (
            <li key={s.id}>
              <button className={`scene${draft.scene === i ? ' sel' : ''}`} role="radio" aria-checked={draft.scene === i} onClick={() => { setDraft({ ...draft, scene: i }); haptic('tickWeak'); }}>
                <img src={thumbUrl(s.id, 140, look)} alt="" />
                <strong>{s.name}</strong>
                <span>{s.desc}</span>
              </button>
            </li>
          ))}
        </ul>
        <Foot />
        <div className="cta fixed">
          <button className="btn primary big" onClick={() => go({ s: 'write' })}>
            다음: 메시지 쓰기
          </button>
        </div>
      </div>
    );
  } else if (screen === 'write') {
    const grp = PHRASE_GROUPS[group];
    body = (
      <div className="page has-cta">
        <div className="head write-head">
          <img src={thumbUrl(SCENES[draft.scene].id, 140, look)} alt="" />
          <div>
            <p className="kicker">2/2 마음 담기</p>
            <h1>누구에게 보낼까요?</h1>
          </div>
        </div>
        <div className="card form">
          <div className={`field${touched && errTo ? ' bad' : ''}`}>
            <label htmlFor="to">받는 사람 호칭</label>
            <input id="to" value={draft.to} placeholder="예: 우리 팀장님" autoComplete="off" onChange={(e) => setDraft({ ...draft, to: clip(e.target.value.replace(/\n/g, ''), MAX_TO) })} />
            <div className="field-foot">
              <span className="err">{(touched || (t.to && errTo)) && errTo ? errTo : ''}</span>
              <span className="count">
                {charLen(draft.to)}/{MAX_TO}
              </span>
            </div>
          </div>
          <div className={`field${touched && errMsg ? ' bad' : ''}`}>
            <label htmlFor="msg">메시지</label>
            <textarea id="msg" rows={4} value={draft.msg} placeholder="흔들면 나타날 메시지를 적어 주세요" onChange={(e) => setDraft({ ...draft, msg: clip(e.target.value, MAX_MSG) })} />
            <div className="field-foot">
              <span className="err">{(touched || (t.msg && errMsg)) && errMsg ? errMsg : ''}</span>
              <span className="count">
                {charLen(draft.msg)}/{MAX_MSG}
              </span>
            </div>
          </div>
          <div className="phrases">
            <p className="label">추천 문구 30개 · 누르면 메시지에 들어가요</p>
            <div className="tabs" role="tablist" aria-label="추천 문구 종류">
              {PHRASE_GROUPS.map((g, i) => (
                <button key={g.id} role="tab" aria-selected={group === i} className={`tab${group === i ? ' on' : ''}`} onClick={() => setGroup(i)}>
                  {g.name}
                </button>
              ))}
            </div>
            <div className="phrase-list">
              {grp.items.map((p) => (
                <button key={p} className={`phrase${draft.msg === p ? ' sel' : ''}`} onClick={() => { setDraft({ ...draft, msg: p }); haptic('tickWeak'); }}>
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className={`field${errFrom ? ' bad' : ''}`}>
            <label htmlFor="from">보내는 사람 이름 (선택)</label>
            <input id="from" value={draft.from} placeholder="비워 두면 이름 없이 보내요" autoComplete="off" onChange={(e) => setDraft({ ...draft, from: clip(e.target.value.replace(/\n/g, ''), MAX_FROM) })} />
            <div className="field-foot">
              <span className="err">{errFrom}</span>
              <span className="count">
                {charLen(draft.from)}/{MAX_FROM}
              </span>
            </div>
          </div>
          {pii && <p className="info">{pii}</p>}
          {tooLong && <p className="error">링크가 너무 길어져요. 이모지나 특수문자를 조금 줄여 주세요.</p>}
        </div>
        <Foot />
        <div className="cta fixed">
          <button className="btn primary big" onClick={toPreview}>
            미리보기
          </button>
        </div>
      </div>
    );
  } else if (screen === 'preview' || screen === 'open' || screen === 'view') {
    const card = nav.card!;
    const kind = screen === 'preview' ? 'preview' : nav.kind === 'sent' ? 'sent' : 'received';
    body = (
      <Reveal
        key={`${screen}/${stack.length}`}
        card={card}
        kind={kind}
        fresh={screen === 'open'}
        opened={!!nav.opened}
        onOpened={() => setStack((s) => s.map((n, i) => (i === s.length - 1 ? { ...n, opened: true } : n)))}
        look={look}
        reduced={reduced}
        motionOn={motionOn}
        needPerm={needPerm}
        onEnableMotion={enableMotion}
        status={status}
        shareImg={shareImg}
        busy={busy}
        withMsg={withMsg}
        setWithMsg={setWithMsg}
        onSendLink={() => sendLink(card)}
        onSendImage={() => sendImage(card)}
        onEdit={back}
        onReply={() => startReply(card)}
        onHome={home}
      />
    );
  } else if (screen === 'bad') {
    const why =
      nav.reason === 'too-long'
        ? '링크가 너무 길어서 열지 않았어요. 보낸 사람에게 다시 보내 달라고 해 주세요.'
        : nav.reason === 'unsafe'
          ? '보기 불편할 수 있는 말이 들어 있어서 열지 않았어요.'
          : '링크가 잘렸거나 바뀐 것 같아요. 보낸 사람에게 다시 보내 달라고 해 주세요.';
    body = (
      <div className="page">
        <div className="empty-art bad-art">
          <img src={thumbUrl('snowman', 140, look)} alt="" />
          <h1>이 스노우볼은 열 수 없어요</h1>
          <p className="sub">{why}</p>
        </div>
        <div className="actions">
          <button className="btn primary big" onClick={startNew}>
            내 스노우볼 만들기
          </button>
          <button className="btn line" onClick={home}>
            처음으로
          </button>
        </div>
        <Foot />
      </div>
    );
  } else if (screen === 'shelf') {
    const list: Saved[] = shelfTab === 'received' ? data.received : data.sent;
    body = (
      <div className="page">
        <div className="head">
          <h1>내 스노우볼 선반</h1>
          <p className="sub">이 기기에만 저장돼요.</p>
        </div>
        <div className="tabs wide" role="tablist" aria-label="선반">
          <button role="tab" aria-selected={shelfTab === 'received'} className={`tab${shelfTab === 'received' ? ' on' : ''}`} onClick={() => setShelfTab('received')}>
            받은 스노우볼 {data.received.length}
          </button>
          <button role="tab" aria-selected={shelfTab === 'sent'} className={`tab${shelfTab === 'sent' ? ' on' : ''}`} onClick={() => setShelfTab('sent')}>
            보낸 스노우볼 {data.sent.length}
          </button>
        </div>
        {list.length === 0 ? (
          <div className="empty-art">
            <div className="shelf-board" aria-hidden="true" />
            <h1>{shelfTab === 'received' ? '아직 받은 스노우볼이 없어요' : '아직 보낸 스노우볼이 없어요'}</h1>
            <p className="sub">{shelfTab === 'received' ? '친구에게 먼저 보내 보세요. 답장이 오면 여기에 쌓여요.' : '첫 스노우볼을 만들어 보내 보세요.'}</p>
            <div className="actions full">
              <button className="btn primary big" onClick={startNew}>
                스노우볼 카드 만들기
              </button>
            </div>
          </div>
        ) : (
          <ul className="shelf">
            {list.map((s) => (
              <li key={s.code}>
                <button className="shelf-item" onClick={() => go({ s: 'view', card: s, kind: shelfTab })}>
                  <img src={thumbUrl(SCENES[s.scene].id, 140, look)} alt="" />
                  <i className="ledge" aria-hidden="true" />
                  <strong>{shelfTab === 'received' ? (s.from ? `From. ${s.from}` : 'From. 이름 없음') : `To. ${s.to}`}</strong>
                  <span>{prettyDate(s.at)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Foot />
      </div>
    );
  }

  return <div className={`app${reduced ? ' reduced' : ''}`}>{body}</div>;
}

type RevealProps = {
  card: CardData;
  kind: 'preview' | 'received' | 'sent';
  fresh: boolean;
  opened: boolean;
  onOpened: () => void;
  look: Look;
  reduced: boolean;
  motionOn: boolean;
  needPerm: boolean;
  onEnableMotion: () => void;
  status: string;
  shareImg: string;
  busy: boolean;
  withMsg: boolean;
  setWithMsg: (v: boolean) => void;
  onSendLink: () => void;
  onSendImage: () => void;
  onEdit: () => void;
  onReply: () => void;
  onHome: () => void;
};

/** 흔들어서 여는 화면(미리보기·받은 링크·선반에서 다시 보기) */
function Reveal(p: RevealProps) {
  const { card, kind, reduced } = p;
  const [phase, setPhase] = useState<'sealed' | 'storm' | 'shown'>(p.opened ? 'shown' : 'sealed');
  /** 한 번 흔들었지만 아직 열리지 않음(“조금만 더” 안내) */
  const [nudged, setNudged] = useState(false);
  const acc = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const globe = useRef<GlobeHandle>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (phase === 'shown') paperRef.current?.focus({ preventScroll: true });
  }, [phase]);

  const onShake = (s: number) => {
    if (phase !== 'sealed') {
      haptic('tickWeak');
      return;
    }
    acc.current += s;
    haptic('tickMedium');
    if (acc.current < 0.9) setNudged(true);
    else {
      setPhase('storm');
      haptic('basicMedium');
      timer.current = window.setTimeout(
        () => {
          setPhase('shown');
          haptic('success');
          p.onOpened();
        },
        reduced ? 0 : STORM_MS,
      );
    }
  };
  const replay = () => {
    window.clearTimeout(timer.current);
    acc.current = 0;
    setNudged(false);
    setPhase('sealed');
  };

  const from = card.from.trim();
  const title = kind === 'preview' ? '받는 사람에게 이렇게 보여요' : kind === 'sent' ? `${card.to}에게 보낸 스노우볼` : from ? `${from}님이 스노우볼을 보냈어요` : '스노우볼이 도착했어요';
  const hint = phase === 'sealed' ? (nudged ? '조금만 더 흔들어 보세요' : '흔들어서 열어 보세요') : phase === 'storm' ? '눈이 가라앉는 중…' : '';

  return (
    <div className="page reveal">
      <div className="head center">
        <p className="kicker">To. {card.to}</p>
        <h1>{title}</h1>
      </div>
      <div className={`globe-wrap${phase === 'shown' ? ' small' : ''}`}>
        <GlobeCanvas ref={globe} scene={SCENES[card.scene].id} look={p.look} reduced={reduced} start="settled" motion={p.motionOn} onShake={onShake} label={`${SCENES[card.scene].name} 스노우볼. 문지르거나 누르거나 휴대폰을 흔들면 눈이 날려요.`} className="globe" />
      </div>
      {phase !== 'shown' ? (
        <div className="shake-box">
          <p className="hint" aria-live="polite">
            {hint}
          </p>
          <p className="sub center">{p.motionOn ? '휴대폰을 흔들거나, 스노우볼을 문지르거나 눌러도 돼요.' : '스노우볼을 손가락으로 문지르거나 톡톡 눌러 보세요.'}</p>
          <div className="actions">
            <button className="btn soft" onClick={() => globe.current?.shake(0.95)} disabled={phase !== 'sealed'}>
              흔들기
            </button>
            {p.needPerm && (
              <button className="btn line" onClick={p.onEnableMotion}>
                휴대폰 흔들기 켜기
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className={`paper${reduced ? '' : ' rise'}`} ref={paperRef} tabIndex={-1} role="group" aria-roledescription="메시지 카드">
            <p className="paper-to">To. {card.to}</p>
            <p className="paper-msg">{card.msg}</p>
            {from && <p className="paper-from">From. {from}</p>}
          </div>
          <div className="actions">
            {kind === 'preview' && (
              <>
                <button className="btn primary big" onClick={p.onSendLink} disabled={p.busy}>
                  링크로 보내기
                </button>
                <label className="check">
                  <input type="checkbox" checked={p.withMsg} onChange={(e) => p.setWithMsg(e.target.checked)} />
                  <span>카드 이미지에 메시지도 넣기</span>
                </label>
                <div className="row2">
                  <button className="btn soft" onClick={p.onSendImage} disabled={p.busy}>
                    이미지로 공유
                  </button>
                  <button className="btn line" onClick={p.onEdit}>
                    고치기
                  </button>
                </div>
              </>
            )}
            {kind === 'received' && (
              <>
                <button className="btn primary big" onClick={p.onReply}>
                  나도 답장 스노우볼 보내기
                </button>
                {p.fresh && <p className="sub center">받은 스노우볼 선반에 담아 두었어요.</p>}
              </>
            )}
            {kind === 'sent' && (
              <button className="btn primary big" onClick={p.onSendLink} disabled={p.busy}>
                링크 다시 보내기
              </button>
            )}
            <div className="row2">
              <button className="btn line" onClick={replay}>
                다시 흔들기
              </button>
              <button className="btn line" onClick={p.onHome}>
                처음으로
              </button>
            </div>
          </div>
        </>
      )}
      <p className="note" role="status">
        {p.status}
      </p>
      {p.shareImg && <img className="shot" src={p.shareImg} alt="공유 카드 이미지" />}
      <Foot />
    </div>
  );
}
