import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Badge, Button, ColorSchemeArea, ListRow, Paragraph, Switch, useAppearance } from '@toss/tds-mobile';
import {
  AGE_NOTE, KIND_LABEL, SIZE_HINT, SIZE_LABEL, ageTable, ageText, birthFromAge, ddayText, humanAge, monthsBetween, nextBirthday, nextMilestone, togetherDays, type Kind, type Size,
} from './lib/age';
import { dayOf, prettyDay, shortDay, timeOf } from './lib/date';
import {
  EVENT_KINDS, MAX_FAMILY, MAX_MEDS, MAX_PETS, NAME_MAX, PET_COLORS, WALK_CHOICES, addEntry, addEvent, addFamily, addPet, cleanMeds, coreItems, currentPet, emptyData, entriesOf,
  eventLabel, eventRows, fmtMin, isDone, itemsFor, removeEntry, removeEvent, removeFamily, removePet, removeWeight, restore, setWeight, streak, summarize, switchPet, toggleItem,
  updatePet, walkLabel, weekSummary, weightSeries, type Data, type EventKind, type ItemDef, type Pet,
} from './lib/store';
import { iconSvg, pawSvg, petSvg, type Mood } from './lib/art';
import { NOTICE } from './lib/banned';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { drawWeekCard } from './lib/shareImage';
import { useBackNav } from './lib/backNav';

const STORE_KEY = 'petlog.v1';
type Tab = 'today' | 'pet' | 'plan' | 'week';
type Screen = 'intro' | 'register' | 'settings' | Tab;

const INTRO: { kind: Kind; mood: Mood; color: number; title: string; body: string }[] = [
  { kind: 'dog', mood: 'happy', color: 0, title: '오늘 챙긴 것, 한 번 눌러 체크', body: '밥·물·산책·간식·배변·양치를\n한 번씩 눌러 기록해요.\n가족이 함께 쓰면 누가 했는지도 남겨요.' },
  { kind: 'cat', mood: 'calm', color: 2, title: '사람 나이로는 몇 살일까', body: '강아지는 크기별로, 고양이는 따로\n사람 나이로 바꿔 보여 드려요(참고용).\n생일 D-day와 함께한 날도 세어 드려요.' },
  { kind: 'other', mood: 'happy', color: 4, title: '일정과 한 주 돌아보기', body: '미용·목욕·병원 예약 같은 날을 직접 넣으면\nD-day로 알려 드려요.\n한 주 기록은 카드로 만들어 나눌 수 있어요.\n기록은 이 기기에만 저장돼요.' },
];

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: '오늘', icon: 'bowl' },
  { id: 'pet', label: '우리 아이', icon: 'heart' },
  { id: 'plan', label: '일정', icon: 'cal' },
  { id: 'week', label: '돌아보기', icon: 'paw' },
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

function Art({ kind, size, color, mood = 'calm', px, wag = 0, className = '' }: { kind: Kind; size?: Size; color: string; mood?: Mood; px: number; wag?: number; className?: string }) {
  const svg = useMemo(() => petSvg({ kind, size, color, mood }), [kind, size, color, mood]);
  return <span key={wag} className={`art ${wag ? 'wag' : ''} ${className}`} style={{ width: px, height: px }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
const PetArt = ({ pet, px, mood, wag }: { pet: Pet; px: number; mood?: Mood; wag?: number }) => <Art kind={pet.kind} size={pet.size} color={PET_COLORS[pet.color]} mood={mood} px={px} wag={wag} />;

const Icon = ({ name }: { name: string }) =>
  name === 'paw' ? <i className="ico" dangerouslySetInnerHTML={{ __html: pawSvg('currentColor') }} /> : <i className="ico" dangerouslySetInnerHTML={{ __html: iconSvg(name) }} />;

function Chips<T extends string>({ items, value, onChange, label }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="chips-row" role="group" aria-label={label}>
      {items.map((it) => (
        <button key={it.id} type="button" className={`chip ${value === it.id ? 'on' : ''}`} aria-pressed={value === it.id} onClick={() => (haptic('tickWeak'), onChange(it.id))}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

type Draft = { id: string | null; name: string; kind: Kind; size: Size; mode: 'known' | 'approx'; birth: string; years: number; months: number; since: string; color: number; meds: string[]; med: string };
const newDraft = (today: string, color = 0): Draft => ({ id: null, name: '', kind: 'dog', size: 'small', mode: 'known', birth: '', years: 1, months: 0, since: today, color, meds: [], med: '' });

function WeightChart({ points }: { points: { day: string; kg: number }[] }) {
  const W = 320;
  const H = 130;
  const pts = points.slice(-12);
  const ks = pts.map((p) => p.kg);
  const lo = Math.min(...ks);
  const hi = Math.max(...ks);
  const pad = Math.max(0.2, (hi - lo) * 0.25);
  const y = (kg: number) => 12 + (H - 24) * (1 - (kg - (lo - pad)) / (hi - lo + pad * 2));
  const x = (i: number) => (pts.length === 1 ? W / 2 : 16 + ((W - 32) * i) / (pts.length - 1));
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.kg).toFixed(1)}`).join(' ');
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="몸무게 기록 그래프">
        <path d={`M16 ${H - 6}H${W - 16}`} className="axis" />
        {pts.length > 1 && <path d={d} className="line" />}
        {pts.map((p, i) => (
          <circle key={p.day} cx={x(i)} cy={y(p.kg)} r={i === pts.length - 1 ? 5.5 : 4} className={i === pts.length - 1 ? 'dot last' : 'dot'} />
        ))}
      </svg>
      <div className="chart-x">
        <span>{shortDay(pts[0].day)}</span>
        {pts.length > 1 && <span>{shortDay(pts[pts.length - 1].day)}</span>}
      </div>
    </div>
  );
}

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('today');
  const [back, setBack] = useState<Screen>('today');
  const [introStep, setIntroStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(() => newDraft(dayOf(new Date())));
  const [formErr, setFormErr] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [walkOpen, setWalkOpen] = useState(false);
  const [wag, setWag] = useState(0);
  const [pop, setPop] = useState('');
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [kgInput, setKgInput] = useState('');
  const [evKind, setEvKind] = useState<EventKind>('groom');
  const [evTitle, setEvTitle] = useState('');
  const [evDay, setEvDay] = useState('');
  const [evPet, setEvPet] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [famInput, setFamInput] = useState('');

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      setScreen(!d.onboarded ? 'intro' : 'today');
      setLoaded(true);
    });
    const t = setInterval(() => setNow(new Date()), 30_000);
    // 밤새 켜 두었다 돌아와도 바로 오늘 날짜 칸으로(어제 칸에 체크하지 않게)
    const vis = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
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
  const pet = currentPet(data);
  const entries = pet ? entriesOf(data, pet.id, today) : [];
  const sum = summarize(entries);
  const done = pet ? isDone(entries, pet.kind) : false;

  const go = (s: Screen) => {
    setStatus('');
    setShareImg('');
    setConfirmDel(false);
    setWalkOpen(false);
    setFormErr('');
    setScreen(s);
  };
  const openRegister = (p: Pet | null, from: Screen) => {
    if (p) {
      const m = monthsBetween(p.birth, today);
      setDraft({ id: p.id, name: p.name, kind: p.kind, size: p.size ?? 'small', mode: p.birthKnown ? 'known' : 'approx', birth: p.birthKnown ? p.birth : '', years: Math.floor(m / 12), months: m % 12, since: p.since, color: p.color, meds: [...p.meds], med: '' });
    } else {
      setDraft(newDraft(today, data.pets.length % PET_COLORS.length));
    }
    setBack(from);
    go('register');
  };
  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    if (data.pets.length) go('today');
    else openRegister(null, 'today');
  };

  // 휴대폰 뒤로 가기: 등록·관리는 온 화면으로, 다른 탭은 '오늘'로
  const isSub = loaded && screen !== 'today' && !(screen === 'intro' && !data.onboarded) && !(screen === 'register' && data.pets.length === 0);
  useBackNav(isSub, () => {
    const to: Screen = screen === 'register' ? back : screen === 'settings' ? 'pet' : 'today';
    go(to);
    return to !== 'today';
  });

  // ── 오늘 체크 ──
  const celebrate = (item: string, next: Data) => {
    setWag((w) => w + 1);
    setPop(item);
    if (!pet) return;
    const nowDone = isDone(entriesOf(next, pet.id, today), pet.kind);
    haptic(nowDone && !done ? 'success' : 'tickWeak');
    if (nowDone && !done) setStatus(`${pet.name}의 오늘 기본 챙김을 모두 마쳤어요. 도장 하나!`);
    else setStatus('');
  };
  const check = (it: ItemDef) => {
    if (!pet) return;
    if (it.type === 'minutes') {
      haptic('tickWeak');
      setWalkOpen((o) => !o);
      return;
    }
    const at = timeOf(new Date());
    const by = data.by || undefined;
    const next = it.type === 'toggle' ? toggleItem(data, pet.id, today, it.id, at, by) : addEntry(data, pet.id, today, { item: it.id, at, by });
    setData(next);
    const removed = it.type === 'toggle' && (sum.count[it.id] ?? 0) > 0;
    if (removed) {
      haptic('tickWeak');
      setStatus(`${it.label} 체크를 지웠어요.`);
    } else celebrate(it.id, next);
  };
  const addWalk = (min: number) => {
    if (!pet) return;
    const next = addEntry(data, pet.id, today, { item: 'walk', at: timeOf(new Date()), by: data.by || undefined, min });
    setData(next);
    setWalkOpen(false);
    celebrate('walk', next);
  };

  const share = async () => {
    if (busy || !pet) return;
    setBusy(true);
    setStatus('돌아보기 카드를 만드는 중이에요…');
    try {
      const w = weekSummary(data, pet, today);
      const url = await drawWeekCard({
        weekText: `${prettyDay(w.days[0].day, false)} 주`,
        name: data.cardName ? pet.name : null,
        kind: pet.kind,
        size: pet.size,
        color: PET_COLORS[pet.color],
        days: w.days,
        doneDays: w.doneDays,
        walkMin: w.walkMin,
        walkLabel: walkLabel(pet.kind),
        total: w.total,
        together: togetherDays(pet.since, today),
      });
      const who = data.cardName ? pet.name : '우리 아이';
      const msg = `[우리 집 반려 기록장] 이번 주 ${who}와 ${walkLabel(pet.kind)} ${fmtMin(w.walkMin)}, 챙긴 날 ${w.doneDays}일이에요.\n같이 기록해요: ${await appLink()}`;
      const r = await shareCard(url, `pet-week-${w.days[0].day}.png`, msg);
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
      <b className="notice">{NOTICE}</b>
      <br />
      기록은 이 기기에만 저장되고 어디로도 보내지 않아요.{!inToss() && <><br />(지금은 토스 밖 미리보기 화면이에요)</>}
    </p>
  );

  const tabbar = (
    <nav className="tabbar" aria-label="화면 바꾸기">
      {TABS.map((t) => (
        <button key={t.id} type="button" className={screen === t.id ? 'on' : ''} aria-current={screen === t.id ? 'page' : undefined} onClick={() => (haptic('tickWeak'), go(t.id))}>
          <Icon name={t.icon} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );

  const switcher = data.pets.length > 0 && (
    <div className="pets-row" role="group" aria-label="반려동물 고르기">
      {data.pets.map((p) => (
        <button key={p.id} type="button" className={`pet-chip ${pet?.id === p.id ? 'on' : ''}`} aria-pressed={pet?.id === p.id} onClick={() => (haptic('tickWeak'), setData((d) => switchPet(d, p.id)), setWalkOpen(false), setStatus(''), setShareImg(''))}>
          <PetArt pet={p} px={28} />
          <span>{p.name}</span>
        </button>
      ))}
      {data.pets.length < MAX_PETS && (
        <button type="button" className="pet-chip add" aria-label="반려동물 더 등록하기" onClick={() => openRegister(null, screen)}>
          ＋
        </button>
      )}
    </div>
  );

  const noPet = (
    <div className="empty">
      <Art kind="dog" color={PET_COLORS[0]} mood="sleepy" px={120} />
      <p>{'아직 등록한 아이가 없어요.\n이름과 종류만 넣으면 바로 시작할 수 있어요.'}</p>
      <Button size="medium" onClick={() => openRegister(null, screen)}>
        우리 아이 등록하기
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
        <section className="intro-body rise" key={introStep}>
          <span className="intro-art">
            <Art kind={s.kind} color={PET_COLORS[s.color]} mood={s.mood} px={200} wag={introStep + 1} />
          </span>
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
            {introStep + 1 < INTRO.length ? '다음' : data.pets.length ? '오늘 체크하러 가기' : '우리 아이 등록하기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'register') {
    const editing = draft.id !== null;
    const color = PET_COLORS[draft.color];
    const birth = draft.mode === 'known' ? draft.birth : birthFromAge(draft.years, draft.months, today);
    const months = birth && birth <= today ? monthsBetween(birth, today) : null;
    const human = months === null ? null : humanAge(draft.kind, draft.kind === 'dog' ? draft.size : undefined, months);
    const set = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
    const addMed = () => {
      const meds = cleanMeds([...draft.meds, draft.med]);
      set({ meds, med: '' });
    };
    const save = () => {
      const name = draft.name.trim();
      if (!name) return setFormErr('이름을 적어 주세요.');
      if (draft.mode === 'known' && !draft.birth) return setFormErr('생일을 고르거나 "대략 나이만 알아요"를 눌러 주세요.');
      if (birth > today) return setFormErr('생일은 오늘보다 앞이어야 해요.');
      if (draft.since > today) return setFormErr('우리 집에 온 날은 오늘보다 앞이어야 해요.');
      const input = { name, kind: draft.kind, size: draft.kind === 'dog' ? draft.size : undefined, birth, birthKnown: draft.mode === 'known', since: draft.since || today, color: draft.color, meds: cleanMeds([...draft.meds, draft.med]) };
      const next = editing ? updatePet(data, draft.id!, input) : addPet({ ...data, onboarded: true }, input);
      if (next === data) return setFormErr(editing ? '저장하지 못했어요. 입력을 다시 확인해 주세요.' : `반려동물은 ${MAX_PETS}마리까지 등록할 수 있어요.`);
      haptic('success');
      setData(next);
      go(editing ? back : 'today');
    };
    body = (
      <div className="page has-cta">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {editing ? '정보 고치기' : `${data.pets.length + 1}번째 아이 · 최대 ${MAX_PETS}마리`}
          </Paragraph.Text>
          <h1>{editing ? `${draft.name || '우리 아이'} 정보` : '우리 아이 등록'}</h1>
        </div>
        <section className="card reg-top">
          <Art kind={draft.kind} size={draft.kind === 'dog' ? draft.size : undefined} color={color} mood="happy" px={112} />
          <div className="swatches" role="group" aria-label="털 색 고르기">
            {PET_COLORS.map((c, i) => (
              <button key={c} type="button" className={`sw ${draft.color === i ? 'on' : ''}`} style={{ background: c }} aria-label={`털 색 ${i + 1}`} aria-pressed={draft.color === i} onClick={() => (haptic('tickWeak'), set({ color: i }))} />
            ))}
          </div>
        </section>
        <section className="card">
          <label className="label" htmlFor="pname">
            이름
          </label>
          <input id="pname" className="input" value={draft.name} maxLength={NAME_MAX} placeholder="예: 보리" onChange={(e) => set({ name: e.target.value })} />
          <span className="label">종류</span>
          <Chips label="종류 고르기" items={(['dog', 'cat', 'other'] as Kind[]).map((k) => ({ id: k, label: KIND_LABEL[k] }))} value={draft.kind} onChange={(k) => set({ kind: k })} />
          {draft.kind === 'dog' && (
            <>
              <span className="label">크기</span>
              <Chips label="크기 고르기" items={(['small', 'medium', 'large'] as Size[]).map((s) => ({ id: s, label: SIZE_LABEL[s] }))} value={draft.size} onChange={(s) => set({ size: s })} />
              <small className="hint">{`${SIZE_LABEL[draft.size]}: ${SIZE_HINT[draft.size]} · 사람 나이 환산에만 써요`}</small>
            </>
          )}
        </section>
        <section className="card">
          <span className="label">생일</span>
          <Chips
            label="생일 입력 방법"
            items={[
              { id: 'known', label: '생일을 알아요' },
              { id: 'approx', label: '대략 나이만 알아요' },
            ]}
            value={draft.mode}
            onChange={(m) => set({ mode: m as Draft['mode'] })}
          />
          {draft.mode === 'known' ? (
            <input id="pbirth" aria-label="생일" className="input" type="date" max={today} value={draft.birth} onChange={(e) => set({ birth: e.target.value })} />
          ) : (
            <div className="row2">
              <select aria-label="나이(살)" className="input" value={draft.years} onChange={(e) => set({ years: Number(e.target.value) })}>
                {Array.from({ length: 26 }, (_, i) => (
                  <option key={i} value={i}>{`${i}살`}</option>
                ))}
              </select>
              <select aria-label="나이(개월)" className="input" value={draft.months} onChange={(e) => set({ months: Number(e.target.value) })}>
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i}>{`${i}개월`}</option>
                ))}
              </select>
            </div>
          )}
          {months !== null && (
            <small className="hint">{`${ageText(months)}${human !== null ? ` · 사람 나이로 약 ${human}세(참고용)` : ''}`}</small>
          )}
          <label className="label" htmlFor="psince">
            우리 집에 온 날
          </label>
          <input id="psince" className="input" type="date" max={today} value={draft.since} onChange={(e) => set({ since: e.target.value })} />
          <small className="hint">모르면 오늘로 두세요. '함께한 날'을 셀 때 써요.</small>
        </section>
        <section className="card">
          <span className="label">{`챙기는 약 이름(선택, ${MAX_MEDS}개까지)`}</span>
          {draft.meds.length > 0 && (
            <div className="tags">
              {draft.meds.map((m) => (
                <button key={m} type="button" className="tag" aria-label={`${m} 빼기`} onClick={() => set({ meds: draft.meds.filter((x) => x !== m) })}>
                  {m} ✕
                </button>
              ))}
            </div>
          )}
          {draft.meds.length < MAX_MEDS && (
            <div className="inline">
              <input aria-label="약 이름" className="input" value={draft.med} maxLength={12} placeholder="예: 아침 약" onChange={(e) => set({ med: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addMed()} />
              <Button size="medium" variant="weak" disabled={!draft.med.trim()} onClick={addMed}>
                더하기
              </Button>
            </div>
          )}
          <small className="hint">이름만 적어 두고 오늘 체크에서 챙겼는지 표시해요. 먹이는 방법은 다니는 동물병원 안내를 따르세요.</small>
        </section>
        {formErr && (
          <p className="error pad" role="alert">
            {formErr}
          </p>
        )}
        {editing && (
          <div className="actions">
            {confirmDel ? (
              <div className="confirm">
                <span>{`${draft.name}의 기록·일정·몸무게까지 모두 지울까요? 되돌릴 수 없어요.`}</span>
                <div className="row2">
                  <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(false)}>
                    그대로 두기
                  </Button>
                  <Button size="medium" color="danger" onClick={() => (haptic('tickWeak'), setData((d) => removePet(d, draft.id!)), go('settings'))}>
                    지우기
                  </Button>
                </div>
              </div>
            ) : (
              <Button size="medium" variant="weak" color="dark" onClick={() => setConfirmDel(true)}>
                이 아이 지우기
              </Button>
            )}
          </div>
        )}
        {(data.pets.length > 0 || editing) && (
          <div className="actions">
            <Button display="block" size="large" variant="weak" color="dark" onClick={() => go(back)}>
              그만두기
            </Button>
          </div>
        )}
        {foot}
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={save}>
            {editing ? '저장하기' : '등록하기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'settings') {
    body = (
      <div className="page">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            가족·반려동물
          </Paragraph.Text>
          <h1>관리</h1>
        </div>
        <section className="card">
          <h2>{`우리 아이 ${data.pets.length}/${MAX_PETS}`}</h2>
          <ul className="plain">
            {data.pets.map((p) => (
              <li key={p.id} className="pet-line">
                <PetArt pet={p} px={44} />
                <span>
                  <b>{p.name}</b>
                  <small>{`${KIND_LABEL[p.kind]}${p.size ? ` · ${SIZE_LABEL[p.size]}` : ''} · ${ageText(monthsBetween(p.birth, today))}`}</small>
                </span>
                <Button size="small" variant="weak" onClick={() => openRegister(p, 'settings')}>
                  고치기
                </Button>
              </li>
            ))}
          </ul>
          {data.pets.length < MAX_PETS && (
            <Button size="medium" variant="weak" onClick={() => openRegister(null, 'settings')}>
              한 마리 더 등록하기
            </Button>
          )}
        </section>
        <section className="card">
          <h2>함께 챙기는 가족</h2>
          <p className="muted">{'가족이 한 폰으로 같이 체크할 때, 누가 했는지 남길 수 있어요.\n고르지 않아도 체크는 그대로 돼요.'}</p>
          {data.family.length > 0 && (
            <div className="tags">
              {data.family.map((f) => (
                <button key={f} type="button" className="tag" aria-label={`${f} 빼기`} onClick={() => setData((d) => removeFamily(d, f))}>
                  {f} ✕
                </button>
              ))}
            </div>
          )}
          {data.family.length < MAX_FAMILY && (
            <div className="inline">
              <input
                aria-label="가족 이름"
                className="input"
                value={famInput}
                maxLength={6}
                placeholder="예: 엄마, 아빠, 나"
                onChange={(e) => setFamInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (setData((d) => addFamily(d, famInput)), setFamInput(''))}
              />
              <Button size="medium" variant="weak" disabled={!famInput.trim()} onClick={() => (haptic('tickWeak'), setData((d) => addFamily(d, famInput)), setFamInput(''))}>
                더하기
              </Button>
            </div>
          )}
        </section>
        <ul className="list">
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-ico"><Icon name="heart" /></span>} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        <div className="actions">
          <Button display="block" size="large" variant="weak" color="dark" onClick={() => go('today')}>
            처음으로
          </Button>
        </div>
        {foot}
      </div>
    );
  } else if (!pet) {
    body = (
      <div className="page has-tabs">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {prettyDay(today)}
          </Paragraph.Text>
          <h1>우리 집 반려 기록장</h1>
        </div>
        {noPet}
        {foot}
        {tabbar}
      </div>
    );
  } else if (screen === 'pet') {
    const months = monthsBetween(pet.birth, today);
    const human = humanAge(pet.kind, pet.size, months);
    const bd = nextBirthday(pet.birth, today);
    const together = togetherDays(pet.since, today);
    const ms = nextMilestone(pet.since, today);
    const table = ageTable(pet.kind, pet.size, 15);
    const series = weightSeries(data, pet.id);
    const last = series[series.length - 1];
    const prev = series[series.length - 2];
    const saveKg = () => {
      const kg = Number(kgInput.replace(',', '.'));
      const next = setWeight(data, pet.id, today, kg);
      if (next === data) return setStatus('몸무게는 0보다 크고 150kg 이하인 숫자로 적어 주세요.');
      haptic('tickMedium');
      setData(next);
      setKgInput('');
      setStatus(`오늘 몸무게 ${Math.round(kg * 100) / 100}kg을 적었어요.`);
    };
    body = (
      <div className="page has-tabs">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`${KIND_LABEL[pet.kind]}${pet.size ? ` · ${SIZE_LABEL[pet.size]}` : ''}`}
          </Paragraph.Text>
          <h1>{pet.name}</h1>
        </div>
        {switcher}
        <section className="card age-card rise" aria-label="사람 나이로 환산">
          <div className="age-top">
            <PetArt pet={pet} px={108} mood="happy" wag={wag} />
            <div>
              <small>사람 나이로</small>
              <strong className="big">{human !== null ? `약 ${human}세` : '환산 기준 없음'}</strong>
              <span className="sub-line">{`${ageText(months)}${pet.birthKnown ? '' : ' (대략)'}`}</span>
            </div>
          </div>
          <p className="ref">
            <Badge size="xsmall" variant="weak" color="elephant">
              참고용
            </Badge>{' '}
            {human !== null ? AGE_NOTE : '이 종류는 널리 쓰는 환산 기준이 없어 나이만 보여 드려요.'}
          </p>
          {table.length > 0 && (
            <>
              <button type="button" className="link" aria-expanded={tableOpen} onClick={() => (haptic('tickWeak'), setTableOpen(!tableOpen))}>
                {tableOpen ? '환산표 접기 ⌃' : `${pet.kind === 'dog' ? `${SIZE_LABEL[pet.size ?? 'medium']}견 ` : '고양이 '}환산표 보기 ⌄`}
              </button>
              {tableOpen && (
                <table className="age-table">
                  <thead>
                    <tr>
                      <th>나이</th>
                      <th>사람 나이</th>
                      <th>나이</th>
                      <th>사람 나이</th>
                    </tr>
                  </thead>
                  <tbody>
                    {table.slice(0, 8).map((r, i) => {
                      const r2 = table[i + 8];
                      const cur = Math.floor(months / 12);
                      return (
                        <tr key={r.year}>
                          <td className={cur === r.year ? 'cur' : ''}>{`${r.year}살`}</td>
                          <td className={cur === r.year ? 'cur' : ''}>{`${r.human}세`}</td>
                          <td className={r2 && cur === r2.year ? 'cur' : ''}>{r2 ? `${r2.year}살` : ''}</td>
                          <td className={r2 && cur === r2.year ? 'cur' : ''}>{r2 ? `${r2.human}세` : ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </>
          )}
        </section>
        <div className="two">
          <section className="card mini-card" aria-label="생일">
            <Icon name="cake" />
            {pet.birthKnown ? (
              <>
                <b className="dd">{bd.dday === 0 ? '오늘 생일!' : ddayText(bd.dday)}</b>
                <small>{bd.dday === 0 ? `${bd.turns}살이 됐어요` : `${prettyDay(bd.day, false)} · ${bd.turns}살`}</small>
              </>
            ) : (
              <>
                <b className="dd">생일 모름</b>
                <small>정보 고치기에서 넣을 수 있어요</small>
              </>
            )}
          </section>
          <section className="card mini-card" aria-label="함께한 날">
            <Icon name="heart" />
            <b className="dd">{`${together.toLocaleString('ko-KR')}일째`}</b>
            <small>{ms.dday === 0 ? `오늘이 ${ms.n.toLocaleString('ko-KR')}일!` : `${ms.n.toLocaleString('ko-KR')}일까지 ${ddayText(ms.dday)}`}</small>
          </section>
        </div>
        <section className="card" aria-label="몸무게 기록">
          <div className="week-head">
            <h2>몸무게 기록</h2>
            <small>선택 · 숫자만 남겨요</small>
          </div>
          {series.length ? (
            <>
              <div className="kg-now">
                <strong>{`${last.kg}kg`}</strong>
                <small>{`${prettyDay(last.day, false)}${prev ? ` · 지난 기록 ${prev.kg}kg` : ''}`}</small>
              </div>
              <WeightChart points={series} />
            </>
          ) : (
            <p className="muted">{'아직 기록이 없어요.\n잴 때마다 적어 두면 그래프로 모아 볼 수 있어요.'}</p>
          )}
          <div className="inline">
            <input aria-label="오늘 몸무게(kg)" className="input" inputMode="decimal" value={kgInput} placeholder="오늘 몸무게(kg)" onChange={(e) => setKgInput(e.target.value.replace(/[^0-9.,]/g, ''))} onKeyDown={(e) => e.key === 'Enter' && saveKg()} />
            <Button size="medium" variant="weak" disabled={!kgInput} onClick={saveKg}>
              적기
            </Button>
          </div>
          {series.length > 0 && (
            <ul className="plain kg-list">
              {series
                .slice(-4)
                .reverse()
                .map((w) => (
                  <li key={w.day}>
                    <span>{prettyDay(w.day, false)}</span>
                    <b>{`${w.kg}kg`}</b>
                    <button type="button" className="mini" aria-label={`${prettyDay(w.day, false)} 몸무게 지우기`} onClick={() => setData((d) => removeWeight(d, pet.id, w.day))}>
                      ✕
                    </button>
                  </li>
                ))}
            </ul>
          )}
          <small className="hint">몸무게 변화가 궁금하면 수의사와 상담하세요.</small>
        </section>
        <p className="note" role="status">
          {status}
        </p>
        <ul className="list">
          <ListRow onClick={() => openRegister(pet, 'pet')} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-ico"><Icon name="pill" /></span>} contents={<ListRow.Texts type="2RowTypeA" top="정보 고치기" bottom="이름·생일·크기·약 이름" />} />
          <ListRow onClick={() => go('settings')} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-ico"><Icon name="heart" /></span>} contents={<ListRow.Texts type="2RowTypeA" top="가족·반려동물 관리" bottom={`아이 ${data.pets.length}마리 · 가족 ${data.family.length}명`} />} />
        </ul>
        {foot}
        {tabbar}
      </div>
    );
  } else if (screen === 'plan') {
    const filterId = planFilter === 'all' || !data.pets.some((p) => p.id === planFilter) ? null : planFilter;
    const { upcoming, past } = eventRows(data, filterId, today);
    const target = data.pets.some((p) => p.id === evPet) ? evPet : pet.id;
    const petName = (id: string) => data.pets.find((p) => p.id === id)?.name ?? '';
    const add = () => {
      if (!evDay) return setStatus('날짜를 골라 주세요.');
      const next = addEvent(data, { petId: target, kind: evKind, title: evTitle, day: evDay });
      if (next === data) return setStatus('일정을 넣지 못했어요. 날짜를 다시 확인해 주세요.');
      haptic('tickMedium');
      setData(next);
      setEvTitle('');
      setEvDay('');
      setStatus(`${petName(target)} · ${evTitle.trim() || eventLabel(evKind)} 일정을 넣었어요.`);
    };
    const row = (e: (typeof upcoming)[number]) => (
      <li key={e.id} className={`ev ${e.dday < 0 ? 'past' : ''}`}>
        <span className={`dd-badge ${e.dday === 0 ? 'today' : e.dday <= 7 && e.dday > 0 ? 'soon' : ''}`}>{ddayText(e.dday)}</span>
        <span className="ev-main">
          <b>{e.title}</b>
          <small>{`${prettyDay(e.day)} · ${eventLabel(e.kind)}${data.pets.length > 1 ? ` · ${petName(e.petId)}` : ''}`}</small>
        </span>
        <button type="button" className="mini" aria-label={`${e.title} 일정 지우기`} onClick={() => (haptic('tickWeak'), setData((d) => removeEvent(d, e.id)))}>
          ✕
        </button>
      </li>
    );
    body = (
      <div className="page has-tabs">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`다가오는 일정 ${eventRows(data, null, today).upcoming.length}개`}
          </Paragraph.Text>
          <h1>일정</h1>
        </div>
        <section className="card" aria-label="일정 넣기">
          <h2>일정 넣기</h2>
          <Chips label="일정 종류" items={EVENT_KINDS} value={evKind} onChange={setEvKind} />
          <input aria-label="일정 이름" className="input" value={evTitle} maxLength={16} placeholder={`이름(비우면 '${eventLabel(evKind)}')`} onChange={(e) => setEvTitle(e.target.value)} />
          <input aria-label="일정 날짜" className="input" type="date" value={evDay} onChange={(e) => setEvDay(e.target.value)} />
          {data.pets.length > 1 && (
            <Chips label="어느 아이 일정인지" items={data.pets.map((p) => ({ id: p.id, label: p.name }))} value={target} onChange={setEvPet} />
          )}
          <Button display="block" size="large" onClick={add}>
            넣기
          </Button>
          <small className="hint">날짜는 직접 정해 넣어요. 접종·검진 날짜는 다니는 동물병원 안내를 따르세요.</small>
        </section>
        <p className="note" role="status">
          {status}
        </p>
        {data.pets.length > 1 && (
          <Chips label="아이별로 보기" items={[{ id: 'all', label: '모든 아이' }, ...data.pets.map((p) => ({ id: p.id, label: p.name }))]} value={filterId ?? 'all'} onChange={setPlanFilter} />
        )}
        <h2 className="sec-title">다가오는 일정</h2>
        {upcoming.length ? (
          <ul className="card plain ev-list">{upcoming.map(row)}</ul>
        ) : (
          <div className="empty small">
            <Icon name="cal" />
            <p>{'다가오는 일정이 없어요.\n미용·목욕·병원 예약 날을 넣어 보세요.'}</p>
          </div>
        )}
        {past.length > 0 && (
          <>
            <h2 className="sec-title">지난 일정</h2>
            <ul className="card plain ev-list">{past.slice(0, 5).map(row)}</ul>
          </>
        )}
        {foot}
        {tabbar}
      </div>
    );
  } else if (screen === 'week') {
    const w = weekSummary(data, pet, today);
    const st = streak(data, pet, today);
    const maxWalk = Math.max(30, ...w.days.map((d) => d.walkMin));
    const items = itemsFor(pet).filter((it) => it.id !== 'walk');
    const fam = Object.entries(w.by).sort((a, b) => b[1] - a[1]);
    body = (
      <div className="page has-tabs">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {`${prettyDay(w.days[0].day, false)} ~ ${prettyDay(w.days[6].day, false)}`}
          </Paragraph.Text>
          <h1>주간 돌아보기</h1>
        </div>
        {switcher}
        <section className="card week-card rise">
          <div className="week-hero">
            <PetArt pet={pet} px={84} mood={w.doneDays ? 'happy' : 'calm'} />
            <div>
              <strong className="big">{`도장 ${w.doneDays}개`}</strong>
              <span className="sub-line">{st ? `${st}일 이어서 챙겼어요` : '오늘 기본 챙김을 마치면 도장이 찍혀요'}</span>
            </div>
          </div>
          <ol className="week" aria-label="이번 주 도장">
            {w.days.map((d) => (
              <li key={d.day} className={`${d.done ? 'done' : ''} ${d.isToday ? 'today' : ''} ${d.future ? 'future' : ''}`} aria-label={`${d.label}요일 ${d.done ? '도장 있음' : '도장 없음'}`}>
                <small>{d.label}</small>
                <span className="stamp">{d.done && <Icon name="paw" />}</span>
              </li>
            ))}
          </ol>
          <small className="hint center">{`도장 기준: ${coreItems(pet.kind).map((i) => (i === 'walk' ? walkLabel(pet.kind) : i === 'meal' ? '밥' : '물')).join('·')}을 모두 체크한 날`}</small>
        </section>
        <section className="card" aria-label={`${walkLabel(pet.kind)} 시간`}>
          <div className="week-head">
            <h2>{`${walkLabel(pet.kind)} 총 ${fmtMin(w.walkMin)}`}</h2>
            <small>{`${w.walkCount}번`}</small>
          </div>
          <div className="bars" aria-hidden>
            {w.days.map((d) => (
              <div key={d.day} className={`bar ${d.isToday ? 'today' : ''}`}>
                <span className="bar-v">{d.walkMin ? d.walkMin : ''}</span>
                <i style={{ height: `${Math.round((d.walkMin / maxWalk) * 100)}%` }} />
                <small>{d.label}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="card" aria-label="이번 주 체크">
          <h2>{`이번 주 체크 ${w.total}번`}</h2>
          <div className="counts">
            {items.map((it) => (
              <span key={it.id}>
                <Icon name={it.icon} />
                <small>{it.label}</small>
                <b>{`${w.count[it.id] ?? 0}번`}</b>
              </span>
            ))}
          </div>
          {fam.length > 0 && (
            <div className="fam">
              <small>누가 챙겼나요</small>
              {fam.map(([name, n]) => (
                <span key={name} className="fam-row">
                  <b>{name}</b>
                  <i style={{ width: `${Math.max(8, Math.round((n / fam[0][1]) * 100))}%` }} />
                  <em>{`${n}번`}</em>
                </span>
              ))}
            </div>
          )}
        </section>
        <section className="card">
          <label className="switch-row">
            <span>카드에 이름 보이기</span>
            <Switch checked={data.cardName} onChange={(_, on) => (haptic('tickWeak'), setData((d) => ({ ...d, cardName: on })))} aria-label="카드에 이름 보이기" />
          </label>
          <Button display="block" size="xlarge" onClick={share} loading={busy}>
            돌아보기 카드 공유하기
          </Button>
        </section>
        <p className="note" role="status">
          {status}
        </p>
        {shareImg && <img className="shot" src={shareImg} alt="공유용 주간 돌아보기 카드 이미지" />}
        {foot}
        {tabbar}
      </div>
    );
  } else {
    // 오늘 체크
    const items = itemsFor(pet);
    const core = coreItems(pet.kind);
    const coreDone = core.filter((i) => (sum.count[i] ?? 0) > 0).length;
    const human = humanAge(pet.kind, pet.size, monthsBetween(pet.birth, today));
    const upcoming = eventRows(data, pet.id, today).upcoming.slice(0, 2);
    const labelOf = (id: string) => items.find((it) => it.id === id)?.label ?? id;
    const valueOf = (it: ItemDef) => {
      const n = sum.count[it.id] ?? 0;
      if (it.type === 'minutes') return n ? `${sum.walkMin}분` : '';
      if (it.type === 'toggle') return n ? '했어요' : '';
      return n ? `${n}번` : '';
    };
    body = (
      <div className="page has-tabs">
        <div className="head">
          <Paragraph.Text typography="t6" color="var(--sub)">
            {prettyDay(today)}
          </Paragraph.Text>
          <h1>오늘 체크</h1>
        </div>
        {switcher}
        <section className={`card hero ${done ? 'all' : ''}`} aria-label={`${pet.name} 오늘`}>
          <PetArt pet={pet} px={104} mood={done ? 'happy' : 'calm'} wag={wag} />
          <div className="hero-main">
            <b>{pet.name}</b>
            <small>{`${ageText(monthsBetween(pet.birth, today))}${human !== null ? ` · 사람 나이 약 ${human}세(참고용)` : ''}`}</small>
            <small>{`함께한 지 ${togetherDays(pet.since, today).toLocaleString('ko-KR')}일째`}</small>
            <div className="prog" aria-label={`기본 챙김 ${coreDone} / ${core.length}`}>
              {core.map((i) => (
                <i key={i} className={(sum.count[i] ?? 0) > 0 ? 'on' : ''} />
              ))}
              <span>{done ? '오늘 도장 완료' : `기본 챙김 ${coreDone}/${core.length}`}</span>
            </div>
          </div>
        </section>
        {data.family.length > 0 ? (
          <div className="who">
            <span>누가 하나요</span>
            <Chips label="누가 체크하는지" items={[{ id: '', label: '선택 안 함' }, ...data.family.map((f) => ({ id: f, label: f }))]} value={data.by} onChange={(v) => setData((d) => ({ ...d, by: v }))} />
          </div>
        ) : (
          <button type="button" className="link who-add" onClick={() => go('settings')}>
            가족과 함께 챙긴다면, 누가 했는지도 남겨 보세요 ›
          </button>
        )}
        <div className="grid" role="group" aria-label="오늘 체크 항목">
          {items.map((it) => {
            const v = valueOf(it);
            const isCore = core.includes(it.id);
            return (
              <button
                key={it.id}
                type="button"
                className={`tile ${v ? 'on' : ''} ${pop === it.id ? 'pop' : ''} ${it.type === 'minutes' && walkOpen ? 'open' : ''}`}
                aria-label={`${it.label}${v ? ` ${v}` : ''}${it.type === 'toggle' && v ? ', 다시 누르면 지워져요' : ''}`}
                onClick={() => check(it)}
                onAnimationEnd={() => setPop('')}
              >
                <Icon name={it.icon} />
                <b>{it.label}</b>
                <small>{v || (it.type === 'minutes' ? '몇 분?' : '눌러서 체크')}</small>
                {isCore && <em className="core" aria-hidden />}
              </button>
            );
          })}
        </div>
        {walkOpen && (
          <section className="card walk-pick rise" aria-label={`${walkLabel(pet.kind)} 시간 고르기`}>
            <h2>{`${walkLabel(pet.kind)} 몇 분 했나요?`}</h2>
            <div className="walk-btns">
              {WALK_CHOICES.map((m) => (
                <button key={m} type="button" className="chip" onClick={() => addWalk(m)}>
                  {`${m}분`}
                </button>
              ))}
            </div>
          </section>
        )}
        <p className="note" role="status">
          {status}
        </p>
        <section className="card" aria-label="오늘 기록">
          <div className="week-head">
            <h2>오늘 기록</h2>
            <small>{entries.length ? `${entries.length}개` : ''}</small>
          </div>
          {entries.length ? (
            <ul className="plain log">
              {[...entries].reverse().map((e) => (
                <li key={e.id}>
                  <time>{e.at}</time>
                  <span>
                    <b>{`${labelOf(e.item)}${e.min ? ` ${e.min}분` : ''}`}</b>
                    {e.by && <small>{e.by}</small>}
                  </span>
                  <button type="button" className="mini" aria-label={`${e.at} ${labelOf(e.item)} 지우기`} onClick={() => (haptic('tickWeak'), setData((d) => removeEntry(d, pet.id, today, e.id)))}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{'아직 오늘 기록이 없어요.\n위 칸을 한 번 눌러 체크해 보세요.'}</p>
          )}
        </section>
        <section className="card" aria-label="다가오는 일정">
          <div className="week-head">
            <h2>다가오는 일정</h2>
            <button type="button" className="link" onClick={() => go('plan')}>
              {upcoming.length ? '전체 ›' : '넣기 ›'}
            </button>
          </div>
          {upcoming.length ? (
            <ul className="plain ev-list">
              {upcoming.map((e) => (
                <li key={e.id} className="ev">
                  <span className={`dd-badge ${e.dday === 0 ? 'today' : e.dday <= 7 ? 'soon' : ''}`}>{ddayText(e.dday)}</span>
                  <span className="ev-main">
                    <b>{e.title}</b>
                    <small>{prettyDay(e.day)}</small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">미용·목욕·병원 예약 같은 날을 넣으면 D-day로 보여 드려요.</p>
          )}
        </section>
        {foot}
        {tabbar}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
