import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Button, ColorSchemeArea, ListRow, Paragraph, useAppearance } from '@toss/tds-mobile';
import { CATEGORIES, catById, type CatId } from './lib/categories';
import { HOT_ITEMS, ITEMS, itemById, itemsOf, relatedItems, type Item } from './lib/items';
import { matchedAlias, pushRecent, searchItems } from './lib/search';
import {
  DAY_LABELS, GROUPS, GROUP_IDS, PRESETS, RECYCLE, WEEK_ORDER, addDays, dayOf, groupLabel, groupOfCat, hasAnyDay, nextAnyDay, nextDueDay, nowStatus, parityOf, prettyDay, presetSettings, ruleText,
  timeText, todayTomorrow, weekTable, type GroupId, type PresetId, type Settings,
} from './lib/schedule';
import { holidayNotice } from './lib/holidays';
import { PARAM, encodeSettings, settingsFromSearch } from './lib/link';
import { BADGES, acceptTap, dailyItem, earnedBadges, emptyData, restore, streak, toggleCheck, weekStamps, type Data } from './lib/store';
import { catIcon, emptyArt, introArt, stampArt } from './lib/art';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { drawScheduleCard, scheduleText } from './lib/shareImage';

const STORE_KEY = 'bunri-alimi.v1';
const NOTICE = '지역마다 배출 기준이 다를 수 있어요. 정확한 기준은 거주지 구청·관리사무소 안내를 따르세요.';
type Screen = 'intro' | 'setup' | 'home' | 'search' | 'item' | 'browse' | 'cat' | 'table' | 'import';

const INTRO = [
  { title: '오늘 뭘 내놓는지 한눈에', body: '우리 집 배출 요일을 한 번만 정해 두면\n"오늘 내놓을 것 / 내일 내놓을 것"을 바로 알려 드려요.' },
  { title: '헷갈리는 건 바로 검색', body: `품목 ${ITEMS.length}개의 버리는 방법을 담았어요.\n초성(ㅇㅇㅍ)이나 다른 이름으로도 찾을 수 있어요.` },
  { title: '내놓았으면 도장 한 번', body: '내놓은 날에 도장을 찍고, 가족에게 배출표를 보내요.\n모든 기록은 이 기기에만 저장돼요.' },
];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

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

function Svg({ svg, size, className = '' }: { svg: string; size: number; className?: string }) {
  return <span className={`svg ${className}`} style={{ width: size, height: size }} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
}
function CatIcon({ cat, size = 40 }: { cat: CatId; size?: number }) {
  const svg = useMemo(() => catIcon(cat), [cat]);
  return <Svg svg={svg} size={size} className="cat-icon" />;
}
const catStyle = (cat: CatId) => ({ ['--ctile' as string]: catById(cat).tile, ['--cink' as string]: catById(cat).ink }) as CSSProperties;
function CatBadge({ cat }: { cat: CatId }) {
  return (
    <span className="cat-badge" style={catStyle(cat)}>
      {catById(cat).label}
    </span>
  );
}
const groupCat = (g: GroupId) => GROUPS.find((x) => x.id === g)!.cats[0];

function GroupPills({ groups, big = false }: { groups: GroupId[]; big?: boolean }) {
  return (
    <ul className={`pills ${big ? 'big' : ''}`}>
      {groups.map((g) => (
        <li key={g} style={catStyle(groupCat(g))}>
          <CatIcon cat={groupCat(g)} size={big ? 34 : 24} />
          <span>{groupLabel(g)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('home');
  const [introStep, setIntroStep] = useState(0);
  const [setupStep, setSetupStep] = useState<0 | 1>(0);
  const [preset, setPreset] = useState<PresetId | null>(null);
  const [draft, setDraft] = useState<Settings>(() => presetSettings('apartment'));
  const [query, setQuery] = useState('');
  const [itemId, setItemId] = useState(0);
  const [catId, setCatId] = useState<CatId>('paper');
  const [imported, setImported] = useState<Settings | null>(null);
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const [justStamped, setJustStamped] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const lastTap = useRef(0);
  // 뒤로 한 칸 간 다음 그 칸을 이 화면으로 덮어쓴다(요일 저장 뒤 방식 고르기 화면이 '뒤로'에 남지 않게)
  const afterPop = useRef<Screen | null>(null);

  useEffect(() => {
    const got = settingsFromSearch(window.location.search);
    if (got) {
      const u = new URL(window.location.href);
      u.searchParams.delete(PARAM);
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    }
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      const first: Screen = got ? 'import' : d.onboarded ? 'home' : 'intro';
      if (got) setImported(got);
      setScreen(first);
      // 새로고침하면 지금 기록 칸의 화면이 첫 화면이 된다. 예전 화면이 남아 있으면 '뒤로'가 엉뚱한 곳으로 가므로 덮어쓴다
      try {
        window.history.replaceState({ screen: first }, '');
      } catch {
        /* 기록 못 해도 화면은 뜬다 */
      }
      setLoaded(true);
    });
    // 켜 둔 채 자정을 넘기면 30초 안에, 다른 앱에 갔다 돌아오면 바로 날짜를 새로 계산한다
    const tick = () => setNow(new Date());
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
    if (screen === 'search') setTimeout(() => searchRef.current?.focus(), 50);
  }, [screen, itemId, catId]);
  // 휴대폰 '뒤로'로 앞 화면에 돌아갈 수 있게 화면 이동을 기록한다
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const st = e.state as { screen?: Screen; itemId?: number; catId?: CatId; step?: 0 | 1 } | null;
      setStatus('');
      setShareImg('');
      if (afterPop.current) {
        const target = afterPop.current;
        afterPop.current = null;
        window.history.replaceState({ screen: target }, '');
        setScreen(target);
        return;
      }
      if (st?.itemId !== undefined) setItemId(st.itemId);
      if (st?.catId) setCatId(st.catId);
      if (st?.screen === 'setup') setSetupStep(st.step ?? 0);
      setScreen(st?.screen ?? 'home');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const settings = data.settings;
  const plan = settings ? todayTomorrow(now, settings) : null;
  const today = plan?.today.day ?? dayOf(now);
  const stamps = weekStamps(data, today);
  const st = streak(data, today);
  const holiday = holidayNotice(today);
  const checkedToday = data.checks.includes(today);
  const daily = dailyItem(today);
  const results = useMemo(() => searchItems(query), [query]);

  const go = (s: Screen, extra: { itemId?: number; catId?: CatId; step?: 0 | 1; fromPreset?: boolean } = {}, replace = false) => {
    setStatus('');
    setShareImg('');
    if (extra.itemId !== undefined) setItemId(extra.itemId);
    if (extra.catId) setCatId(extra.catId);
    if (extra.step !== undefined) setSetupStep(extra.step);
    const state = { screen: s, ...extra };
    try {
      if (replace) window.history.replaceState(state, '');
      else window.history.pushState(state, '');
    } catch {
      /* 기록 못 해도 화면은 바뀐다 */
    }
    setScreen(s);
  };
  const back = (fallback: Screen = 'home') => {
    const st0 = window.history.state as { screen?: Screen } | null;
    if (st0?.screen && window.history.length > 1) window.history.back();
    else go(fallback, {}, true);
  };
  const openItem = (it: Item, fromSearch = false) => {
    haptic('tickWeak');
    if (fromSearch && query.trim()) setData((d) => ({ ...d, recent: pushRecent(d.recent, query) }));
    go('item', { itemId: it.id });
  };
  const startSetup = () => {
    setSetupStep(settings ? 1 : 0);
    setPreset(null);
    setDraft(settings ? structuredClone(settings) : presetSettings('apartment'));
    go('setup', { step: settings ? 1 : 0 });
  };
  const finishIntro = () => {
    haptic('tickWeak');
    setData((d) => ({ ...d, onboarded: true }));
    setSetupStep(0);
    setPreset(null);
    go(data.settings ? 'home' : 'setup', { step: 0 }, true);
  };
  const stamp = () => {
    // 연타로 도장이 찍혔다가 바로 취소되지 않게, 바로 이어진 두 번째 누름은 무시한다
    const t = Date.now();
    if (!acceptTap(lastTap.current, t)) return;
    lastTap.current = t;
    const was = checkedToday;
    haptic(was ? 'tickWeak' : 'success');
    setData((d) => toggleCheck(d, today));
    setJustStamped(!was);
    if (!was) setTimeout(() => setJustStamped(false), 1400);
  };

  const share = async () => {
    if (busy || !settings) return;
    setBusy(true);
    setStatus('배출표 카드를 만드는 중이에요…');
    try {
      const url = await drawScheduleCard(settings);
      const link = await appLink(`?${PARAM}=${encodeSettings(settings)}`);
      const msg = `${scheduleText(settings)}\n\n링크를 열면 같은 요일 설정을 가져올 수 있어요(설정만 담겨 있어요).\n${link}`;
      const r = await shareCard(url, `bunri-schedule.png`, msg);
      if (r === 'saved-shared') setStatus('배출표 카드를 사진첩에 저장했어요. 공유창에 붙여 보내 보세요.');
      else if (r === 'saved') setStatus('배출표 카드를 사진첩에 저장했어요.');
      else if (r === 'web-shared') setStatus('');
      else if (r === 'cancelled') setStatus('보내기를 취소했어요.');
      else {
        setShareImg(url);
        setStatus(r === 'copied' ? '배출표 글과 링크를 복사했어요. 아래 카드는 길게 눌러 저장할 수 있어요.' : '아래 카드를 길게 눌러 저장해서 보내 주세요.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return <div className="page" />;

  const foot = (
    <p className="foot">
      <b className="notice">{NOTICE}</b>
      <br />
      설정과 기록은 이 기기에만 저장되고 어디로도 보내지 않아요.{!inToss() && <><br />(지금은 토스 밖 미리보기 화면이에요)</>}
    </p>
  );
  const backBtn = (fallback: Screen = 'home', label = '돌아가기') => (
    <div className="actions">
      <Button display="block" size="large" variant="weak" color="dark" onClick={() => back(fallback)}>
        {label}
      </Button>
    </div>
  );

  const weekRow = (
    <ol className="week" aria-label="이번 주 도장">
      {stamps.map((s) => (
        <li key={s.day} className={`${s.done ? 'done' : ''} ${s.due ? 'due' : ''} ${s.isToday ? 'today' : ''} ${s.future ? 'future' : ''}`} aria-label={`${DAY_LABELS[s.wd]}요일 ${s.done ? '내놓았어요' : s.due ? '내놓는 날' : '쉬는 날'}`}>
          <small>{DAY_LABELS[s.wd]}</small>
          <span className="stamp">{s.done ? <Svg svg={stampArt(dark ? '#7cc95a' : '#4f8a24')} size={30} /> : null}</span>
        </li>
      ))}
    </ol>
  );

  const itemRow = (it: Item, fromSearch = false) => {
    const alias = fromSearch ? matchedAlias(it, query) : null;
    return (
      <li key={it.id}>
        <button type="button" className="item-row" onClick={() => openItem(it, fromSearch)}>
          <CatIcon cat={it.cat} size={40} />
          <span className="ir-main">
            <b>{it.name}</b>
            <small>{alias ? `'${alias}'(으)로 찾았어요` : it.tip}</small>
          </span>
          <CatBadge cat={it.cat} />
        </button>
      </li>
    );
  };

  const hotChips = (n = 10) => (
    <div className="chip-wrap">
      {HOT_ITEMS.slice(0, n).map((it) => (
        <button key={it.id} type="button" className="chip" onClick={() => openItem(it)}>
          {it.name}
        </button>
      ))}
    </div>
  );

  const catGrid = (
    <div className="cat-grid">
      {CATEGORIES.map((c) => (
        <button key={c.id} type="button" className="cat-tile" style={catStyle(c.id)} onClick={() => (haptic('tickWeak'), go('cat', { catId: c.id }))}>
          <CatIcon cat={c.id} size={44} />
          <b>{c.label}</b>
          <small>{`${itemsOf(c.id).length}개`}</small>
        </button>
      ))}
    </div>
  );

  const scheduleTable = (s: Settings) => (
    <ol className="sched">
      {weekTable(s).map((r) => (
        <li key={r.wd} className={r.wd === 0 || r.wd === 6 ? 'weekend' : ''}>
          <b className="sched-day">{DAY_LABELS[r.wd]}</b>
          {r.groups.length ? <GroupPills groups={r.groups} /> : <span className="rest">쉬는 날</span>}
        </li>
      ))}
    </ol>
  );

  let body: ReactNode;

  if (screen === 'intro') {
    const s = INTRO[introStep];
    body = (
      <div className="page has-cta intro">
        <div className="intro-skip">
          <button type="button" className="link" onClick={finishIntro}>
            건너뛰기
          </button>
        </div>
        <section className="intro-body rise" key={introStep}>
          <Svg svg={introArt(introStep)} size={240} className="intro-art" />
          <h1>{s.title}</h1>
          <p>{s.body}</p>
          <div className="dots" aria-label={`${introStep + 1} / ${INTRO.length}`}>
            {INTRO.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
        </section>
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={() => (haptic('tickWeak'), introStep + 1 < INTRO.length ? setIntroStep(introStep + 1) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '우리 집 배출 요일 정하기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'setup' && setupStep === 0) {
    body = (
      <div className="page">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            1 / 2 · 30초면 끝나요
          </Paragraph.Text>
          <h1>우리 집은 어떻게 내놓나요?</h1>
          <p className="sub-line">가장 비슷한 것을 고르면 다음 화면에서 요일만 고치면 돼요.</p>
        </div>
        <div className="presets">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`preset ${preset === p.id ? 'on' : ''}`}
              onClick={() => {
                haptic('tickWeak');
                setPreset(p.id);
                setDraft(presetSettings(p.id, 4));
                setSetupStep(1);
                // 휴대폰 '뒤로'를 누르면 방식 고르기로 돌아오게 기록을 하나 쌓는다
                go('setup', { step: 1, fromPreset: true });
              }}
            >
              <Svg svg={catIcon(p.id === 'daily' ? 'general' : p.id === 'apartment' ? 'plastic' : 'paper')} size={48} />
              <span>
                <b>{p.title}</b>
                <small>{p.desc}</small>
              </span>
              <span className="chev" aria-hidden>
                ›
              </span>
            </button>
          ))}
        </div>
        <p className="note">지자체마다 요일이 달라서 우리 집 요일은 직접 골라요. 나중에 언제든 바꿀 수 있어요.</p>
        {data.onboarded && settings && backBtn('home', '그만두기')}
        {foot}
      </div>
    );
  } else if (screen === 'setup') {
    const recyDays = RECYCLE.map((g) => draft.rules[g].days);
    const sameRecycle = recyDays.every((d) => d.length === 1 && d[0] === recyDays[0][0]) ? recyDays[0][0] : null;
    const setRule = (g: GroupId, patch: Partial<Settings['rules'][GroupId]>) => setDraft((d) => ({ ...d, rules: { ...d.rules, [g]: { ...d.rules[g], ...patch } } }));
    const toggleDay = (g: GroupId, wd: number) => {
      haptic('tickWeak');
      const days = draft.rules[g].days;
      setRule(g, { days: (days.includes(wd) ? days.filter((x) => x !== wd) : [...days, wd]).sort((a, b) => a - b) });
    };
    const ok = hasAnyDay(draft);
    const save = () => {
      if (!ok) return;
      haptic('success');
      const first = !data.settings;
      setData((d) => ({ ...d, settings: draft, onboarded: true }));
      const hs = window.history.state as { screen?: Screen; fromPreset?: boolean } | null;
      if (first && hs?.fromPreset) {
        // 방식 고르기 → 요일 고치기로 쌓인 칸을 걷어 내고 홈으로
        afterPop.current = 'home';
        window.history.back();
      } else if (!first && hs?.screen === 'setup' && window.history.length > 1) {
        // 요일 바꾸기는 들어온 화면(배출표·홈·품목)으로 돌아간다
        window.history.back();
      } else go(first ? 'home' : 'table', {}, true);
    };
    body = (
      <div className="page has-cta">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {settings ? '배출 요일 바꾸기' : '2 / 2 · 요일 고치기'}
          </Paragraph.Text>
          <h1>내놓는 요일을 골라 주세요</h1>
          {preset && preset !== 'daily' && <p className="hint">예시 요일이에요. 우리 동네·아파트 요일로 바꿔 주세요.</p>}
        </div>
        {(preset === 'apartment' || preset === 'house' || sameRecycle !== null) && (
          <section className="card">
            <h2>재활용 요일 한 번에 정하기</h2>
            <p className="muted">종이·플라스틱·비닐·캔·유리병·스티로폼을 같은 요일로</p>
            <div className="days wide" role="group" aria-label="재활용 요일">
              {WEEK_ORDER.map((wd) => (
                <button
                  key={wd}
                  type="button"
                  className={`day ${sameRecycle === wd ? 'on' : ''}`}
                  aria-pressed={sameRecycle === wd}
                  onClick={() => {
                    haptic('tickWeak');
                    setDraft((d) => {
                      const rules = { ...d.rules };
                      for (const g of RECYCLE) rules[g] = { ...rules[g], days: [wd] };
                      return { ...d, rules };
                    });
                  }}
                >
                  {DAY_LABELS[wd]}
                </button>
              ))}
            </div>
          </section>
        )}
        <h2 className="sec-title">종류별 요일</h2>
        <ul className="group-list">
          {GROUPS.map((g) => {
            const r = draft.rules[g.id];
            return (
              <li key={g.id}>
                <div className="gl-head">
                  <CatIcon cat={g.cats[0]} size={32} />
                  <b>{g.label}</b>
                  <small>{ruleText(r)}</small>
                  <button type="button" className={`toggle ${r.biweekly ? 'on' : ''}`} aria-pressed={r.biweekly} disabled={!r.days.length} onClick={() => (haptic('tickWeak'), setRule(g.id, { biweekly: !r.biweekly, parity: parityOf(today) }))}>
                    격주
                  </button>
                </div>
                <div className="days" role="group" aria-label={`${g.label} 요일`}>
                  {WEEK_ORDER.map((wd) => (
                    <button key={wd} type="button" className={`day ${r.days.includes(wd) ? 'on' : ''}`} aria-pressed={r.days.includes(wd)} aria-label={`${g.label} ${DAY_LABELS[wd]}요일`} onClick={() => toggleDay(g.id, wd)}>
                      {DAY_LABELS[wd]}
                    </button>
                  ))}
                </div>
                {r.biweekly && (
                  <div className="parity" role="group" aria-label={`${g.label} 격주 시작`}>
                    {[0, 7].map((off) => {
                      const p = parityOf(addDays(today, off));
                      return (
                        <button key={off} type="button" className={`chip ${r.parity === p ? 'on' : ''}`} aria-pressed={r.parity === p} onClick={() => (haptic('tickWeak'), setRule(g.id, { parity: p }))}>
                          {off ? '다음 주부터' : '이번 주부터'}
                        </button>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <section className="card">
          <h2>배출 시간</h2>
          <div className="times">
            <label>
              <span>부터</span>
              <select className="select" value={draft.start} onChange={(e) => setDraft((d) => {
                const start = Number(e.target.value);
                const end = d.end <= start ? start + 1 : d.end > start + 24 ? start + 24 : d.end;
                return { ...d, start, end };
              })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>{`${h}시`}</option>
                ))}
              </select>
            </label>
            <label>
              <span>까지</span>
              <select className="select" value={draft.end} onChange={(e) => setDraft((d) => ({ ...d, end: Number(e.target.value) }))}>
                {Array.from({ length: Math.min(30, draft.start + 24) - draft.start }, (_, i) => draft.start + 1 + i).map((h) => (
                  <option key={h} value={h}>{h > 24 ? `다음 날 ${h - 24}시` : `${h}시`}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted">{`지금 설정: ${timeText(draft)}`}</p>
          <div className="chip-wrap">
            <button type="button" className="chip" onClick={() => setDraft((d) => ({ ...d, start: 0, end: 24 }))}>
              하루 종일
            </button>
            <button type="button" className="chip" onClick={() => setDraft((d) => ({ ...d, start: 18, end: 24 }))}>
              저녁 6시~밤 12시
            </button>
            <button type="button" className="chip" onClick={() => setDraft((d) => ({ ...d, start: 20, end: 26 }))}>
              저녁 8시~새벽 2시
            </button>
          </div>
        </section>
        <p className="note">의류·대형폐기물·건전지 같은 전용수거 품목은 요일 없이 수거함·신고로 내놓아요.</p>
        {!settings && (
          <div className="actions">
            <Button display="block" size="large" variant="weak" color="dark" onClick={() => {
                setPreset(null);
                if ((window.history.state as { fromPreset?: boolean } | null)?.fromPreset) window.history.back();
                else go('setup', { step: 0 }, true);
              }}>
              다른 방식 고르기
            </Button>
          </div>
        )}
        {settings && backBtn('table', '그만두기')}
        {foot}
        <div className="actions fixed">
          <Button display="block" size="xlarge" disabled={!ok} onClick={save}>
            {ok ? '이대로 저장하기' : '요일을 하나 이상 골라 주세요'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'search') {
    const q = query.trim();
    body = (
      <div className="page">
        <div className="search-bar">
          <div className="search-field">
            <span className="search-icon" aria-hidden />
            <input
              ref={searchRef}
              className="search-input"
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              maxLength={20}
              placeholder="예: 아이스팩, 영수증, ㅇㅇㅍ"
              aria-label="버릴 물건 검색"
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results[0]) openItem(results[0], true);
              }}
            />
            {query && (
              <button type="button" className="clear" aria-label="검색어 지우기" onClick={() => (setQuery(''), searchRef.current?.focus())}>
                ✕
              </button>
            )}
          </div>
        </div>
        {q ? (
          results.length ? (
            <>
              <p className="count">{`${results.length}${results.length >= 40 ? '개 이상' : '개'} 찾았어요`}</p>
              <ul className="card items">{results.map((it) => itemRow(it, true))}</ul>
            </>
          ) : (
            <div className="empty">
              <Svg svg={emptyArt()} size={150} />
              <p>{`'${q}'은(는) 아직 사전에 없어요.\n비슷한 말이나 재질(플라스틱·비닐)로 찾아보거나\n아래 분류에서 골라 보세요.`}</p>
            </div>
          )
        ) : (
          <>
            {data.recent.length > 0 && (
              <section className="sec">
                <div className="sec-head">
                  <h2>최근 검색</h2>
                  <button type="button" className="link" onClick={() => setData((d) => ({ ...d, recent: [] }))}>
                    모두 지우기
                  </button>
                </div>
                <div className="chip-wrap">
                  {data.recent.map((w) => (
                    <button key={w} type="button" className="chip" onClick={() => setQuery(w)}>
                      {w}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section className="sec">
              <h2>많이 헷갈리는 품목</h2>
              {hotChips(14)}
            </section>
          </>
        )}
        <h2 className="sec-title">분류별로 둘러보기</h2>
        {catGrid}
        {backBtn('home', '처음으로')}
        {foot}
      </div>
    );
  } else if (screen === 'item') {
    const it = itemById(itemId) ?? ITEMS[0];
    const c = catById(it.cat);
    const g = groupOfCat(it.cat);
    const next = g && settings ? nextDueDay(settings, today, g) : null;
    const rel = relatedItems(it);
    body = (
      <div className="page">
        <section className="item-top rise" style={catStyle(it.cat)} key={it.id}>
          <CatIcon cat={it.cat} size={96} />
          <h1>{it.name}</h1>
          <div className="badges-row">
            <CatBadge cat={it.cat} />
            {it.regional && <span className="regional">지역마다 달라요</span>}
          </div>
          {it.alias.length > 0 && <p className="alias">{`다른 이름 · ${it.alias.slice(0, 5).join(', ')}`}</p>}
        </section>
        <section className="card tip-card">
          <h2>헷갈림 포인트</h2>
          <p>{it.tip}</p>
        </section>
        <section className="card">
          <h2>이렇게 버려요</h2>
          <ol className="steps">
            {it.steps.map((s, i) => (
              <li key={s}>
                <span className="num" style={catStyle(it.cat)}>
                  {i + 1}
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          {it.regional && <p className="muted small">이 품목은 지역마다 기준이 달라요. 구청·관리사무소 안내를 먼저 따르세요.</p>}
        </section>
        {g && (
          <section className="card when">
            <h2>우리 집에서는</h2>
            {settings && settings.rules[g].days.length ? (
              <p>
                <b>{`${groupLabel(g)} · ${ruleText(settings.rules[g])}`}</b>
                <br />
                {next ? (next === today ? '오늘 내놓는 날이에요' : `다음은 ${prettyDay(next)}`) : '2주 안에 내놓는 날이 없어요'}
              </p>
            ) : (
              <p>
                {`${groupLabel(g)} 요일을 아직 정하지 않았어요.`}
                <br />
                <button type="button" className="link inline" onClick={startSetup}>
                  요일 정하기 ›
                </button>
              </p>
            )}
          </section>
        )}
        {!g && (
          <section className="card when">
            <h2>언제 내놓나요?</h2>
            <p>{it.cat === 'clothes' ? '의류수거함은 요일 없이 넣을 수 있어요.' : it.cat === 'bulky' ? '신고한 뒤 안내받은 날짜에 내놓아요.' : '요일 없이 전용 수거함·수거 서비스로 내놓아요.'}</p>
          </section>
        )}
        <h2 className="sec-title">{`같은 ${c.label} 품목`}</h2>
        <div className="chip-wrap pad">
          {rel.map((r) => (
            <button key={r.id} type="button" className="chip" onClick={() => openItem(r)}>
              {r.name}
            </button>
          ))}
          <button type="button" className="chip ghost" onClick={() => go('cat', { catId: it.cat })}>
            {`${c.label} 전체 보기 ›`}
          </button>
        </div>
        {/* 광고 자리: 검색 결과 상세 하단 배너 1개(사업자 등록 후 토스 광고 배너를 이 자리에 넣는다. 지금은 비워 둔다) */}
        <div className="ad-slot" aria-hidden />
        {backBtn('search')}
        {foot}
      </div>
    );
  } else if (screen === 'browse') {
    body = (
      <div className="page">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`분류 ${CATEGORIES.length}개 · 품목 ${ITEMS.length}개`}
          </Paragraph.Text>
          <h1>분류별로 둘러보기</h1>
        </div>
        {catGrid}
        {backBtn()}
        {foot}
      </div>
    );
  } else if (screen === 'cat') {
    const c = catById(catId);
    const list = itemsOf(catId);
    body = (
      <div className="page">
        <section className="item-top" style={catStyle(catId)}>
          <CatIcon cat={catId} size={80} />
          <h1>{c.label}</h1>
          <p className="sub-line">{c.desc}</p>
        </section>
        <section className="card">
          <h2>기본 버리는 방법</h2>
          <ol className="steps">
            {c.steps.map((s, i) => (
              <li key={s}>
                <span className="num" style={catStyle(catId)}>
                  {i + 1}
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </section>
        <h2 className="sec-title">{`품목 ${list.length}개`}</h2>
        <ul className="card items">{list.map((it) => itemRow(it))}</ul>
        {backBtn('browse')}
        {foot}
      </div>
    );
  } else if (screen === 'table' && settings) {
    body = (
      <div className="page">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`배출 시간 · ${timeText(settings)}`}
          </Paragraph.Text>
          <h1>우리 집 배출표</h1>
        </div>
        <section className="card">{scheduleTable(settings)}</section>
        {GROUP_IDS.some((g) => settings.rules[g].biweekly) && (
          <p className="note">{`격주: ${GROUPS.filter((g) => settings.rules[g.id].biweekly).map((g) => g.label).join('·')}`}</p>
        )}
        <div className="actions">
          <Button display="block" size="xlarge" onClick={share} loading={busy}>
            가족에게 배출표 보내기
          </Button>
          <p className="muted center">받은 사람은 링크로 같은 요일 설정을 가져올 수 있어요. 요일 설정만 담겨요.</p>
        </div>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 우리 집 배출표 카드" />}
        <div className="actions">
          <Button display="block" size="large" variant="weak" onClick={startSetup}>
            요일 바꾸기
          </Button>
        </div>
        {backBtn()}
        {foot}
      </div>
    );
  } else if (screen === 'import' && imported) {
    body = (
      <div className="page has-cta">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`배출 시간 · ${timeText(imported)}`}
          </Paragraph.Text>
          <h1>가족이 보낸 배출표예요</h1>
          <p className="sub-line">요일 설정만 담겨 있어요. 가져오면 이 기기에 저장돼요.</p>
        </div>
        <section className="card">{scheduleTable(imported)}</section>
        {settings && <p className="note warn">지금 쓰고 있는 요일 설정이 이 배출표로 바뀌어요.</p>}
        <div className="actions">
          <Button
            display="block"
            size="large"
            variant="weak"
            color="dark"
            onClick={() => {
              setImported(null);
              go(data.onboarded ? 'home' : 'intro', {}, true);
            }}
          >
            그냥 둘게요
          </Button>
        </div>
        {foot}
        <div className="actions fixed">
          <Button
            display="block"
            size="xlarge"
            onClick={() => {
              haptic('success');
              setData((d) => ({ ...d, settings: imported, onboarded: true }));
              setImported(null);
              go('home', {}, true);
            }}
          >
            이 배출표로 설정하기
          </Button>
        </div>
      </div>
    );
  } else {
    // 홈
    const badges = earnedBadges(data.checks.length);
    const status0 = settings ? nowStatus(now, settings) : 'rest';
    const nextDay = settings && plan ? nextAnyDay(settings, plan.today.day) : null;
    body = (
      <div className="page home">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {prettyDay(dayOf(now))}
          </Paragraph.Text>
          <h1>분리수거 알리미</h1>
        </div>

        {holiday && (
          <section className="banner" role="note">
            <b>{`${holiday.name}에는 배출 일정이 바뀔 수 있어요`}</b>
            <span>관리사무소·구청 공지를 확인하세요.</span>
          </section>
        )}

        <button type="button" className="search-entry" onClick={() => (setQuery(''), go('search'))}>
          <span className="search-icon" aria-hidden />
          <span>무엇을 버리세요? 예: 아이스팩</span>
        </button>

        {!settings || !plan ? (
          <section className="card today-card empty-today">
            <Svg svg={introArt(0)} size={150} />
            <h2>아직 우리 집 배출 요일이 없어요</h2>
            <p className="muted">한 번만 정해 두면 오늘·내일 내놓을 것을 알려 드려요.</p>
            <Button display="block" size="xlarge" onClick={startSetup}>
              배출 요일 정하기
            </Button>
          </section>
        ) : (
          <>
            <section className={`card today-card ${checkedToday ? 'checked' : ''}`} aria-label="오늘 내놓을 것">
              <div className="tc-head">
                <h2>오늘 내놓을 것</h2>
                <small>{prettyDay(plan.today.day)}</small>
              </div>
              {plan.today.groups.length ? (
                <GroupPills groups={plan.today.groups} big />
              ) : (
                <p className="rest-big">오늘은 내놓는 날이 아니에요</p>
              )}
              <p className={`time ${status0 === 'open' ? 'open' : ''}`}>
                <b>{status0 === 'open' ? '지금 내놓을 수 있어요' : status0 === 'closed' ? '배출 시간이 아니에요' : nextDay ? `다음은 ${prettyDay(nextDay)}` : '2주 안에 내놓는 날이 없어요'}</b>
                <span>{`배출 시간 · ${timeText(settings)}`}</span>
              </p>
              {plan.today.groups.length > 0 && (
                <div className={`check-wrap ${justStamped ? 'pop' : ''}`}>
                  <Button display="block" size="xlarge" variant={checkedToday ? 'weak' : 'fill'} onClick={stamp}>
                    {checkedToday ? '내놓았어요 · 도장 찍었어요' : '내놓았어요'}
                  </Button>
                  {checkedToday && <small className="undo">잘못 눌렀으면 한 번 더 누르면 취소돼요</small>}
                </div>
              )}
            </section>

            <section className="card tomorrow" aria-label="내일 내놓을 것">
              <div className="tc-head">
                <h2>내일 내놓을 것</h2>
                <small>{prettyDay(plan.tomorrow.day)}</small>
              </div>
              {plan.tomorrow.groups.length ? <GroupPills groups={plan.tomorrow.groups} /> : <p className="muted">내일은 내놓는 날이 아니에요</p>}
            </section>

            <section className="card" aria-label="이번 주 도장">
              <div className="week-head">
                <h2>이번 주 도장</h2>
                <small>{st ? `연속 ${st}번 내놓았어요` : '내놓은 날에 도장을 찍어요'}</small>
              </div>
              {weekRow}
              <div className="badges" aria-label="기념 배지">
                {BADGES.map((b) => (
                  <span key={b.n} className={`badge ${badges.includes(b) ? 'on' : ''}`}>
                    {b.label}
                  </span>
                ))}
              </div>
            </section>
          </>
        )}

        <section className="card daily" style={catStyle(daily.cat)} aria-label="오늘의 헷갈리는 품목">
          <small className="eyebrow">오늘의 헷갈리는 품목</small>
          <button type="button" className="daily-main" onClick={() => openItem(daily)}>
            <CatIcon cat={daily.cat} size={56} />
            <span>
              <b>{daily.name}</b>
              <span className="daily-ans">
                <CatBadge cat={daily.cat} />
              </span>
              <small>{daily.tip}</small>
            </span>
          </button>
        </section>

        <h2 className="sec-title">많이 헷갈리는 품목</h2>
        <div className="chip-wrap pad">{hotChips(8)}</div>

        <ul className="list">
          <ListRow
            onClick={() => go('browse')}
            right={<span className="chev" aria-hidden>›</span>}
            left={<CatIcon cat="plastic" size={40} />}
            contents={<ListRow.Texts type="2RowTypeA" top="분류별로 둘러보기" bottom={`${CATEGORIES.length}가지 분류 · 품목 ${ITEMS.length}개`} />}
          />
          {settings && (
            <ListRow
              onClick={() => go('table')}
              right={<span className="chev" aria-hidden>›</span>}
              left={<CatIcon cat="paper" size={40} />}
              contents={<ListRow.Texts type="2RowTypeA" top="우리 집 배출표" bottom="한눈에 보기 · 가족에게 보내기" />}
            />
          )}
          <ListRow
            onClick={startSetup}
            right={<span className="chev" aria-hidden>›</span>}
            left={<CatIcon cat="general" size={40} />}
            contents={<ListRow.Texts type="2RowTypeA" top={settings ? '배출 요일 바꾸기' : '배출 요일 정하기'} bottom="종류별 요일·격주·배출 시간" />}
          />
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<CatIcon cat="special" size={40} />} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}

