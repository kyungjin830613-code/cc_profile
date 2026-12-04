import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BottomSheet, Button, ColorSchemeArea, ListHeader, ListRow, Paragraph, SearchField, SegmentedControl, Switch, Tab, TextArea, TextField, useAppearance } from '@toss/tds-mobile';
import {
  EVENTS,
  EVENT_NAME,
  RELATIONS,
  RELATION_NAME,
  advise,
  balanceLine,
  byPerson,
  cleanName,
  feedbackFor,
  hon,
  isDay,
  lastReceived,
  matchName,
  normName,
  recentNames,
  upcoming,
  won,
  yearSummary,
  yearsOf,
  type Direction,
  type Entry,
  type EventType,
  type PersonSummary,
  type Relation,
} from './lib/ledger';
import { KEY_V1, KEY_V2, emptyBook, loadBook, saveBookText, type Book } from './lib/store';
import { MAX_ENTRIES, mergeEntries, parseBackup, toBackupJson, toCsv } from './lib/backup';
import { cardMessage, cardModel, drawYearCard } from './lib/shareCard';
import { appLink, copyText, haptic, inToss, loadItem, saveItem, saveTextFile, shareCard, shareText } from './lib/toss';

type TabKey = 'people' | 'book' | 'advise' | 'year';
type DirFilter = 'all' | Direction;
const MAN = 10_000;
const TABS: [TabKey, string][] = [
  ['people', '사람별'],
  ['book', '기록'],
  ['advise', '얼마 낼까'],
  ['year', '한 해'],
];
const QUICK_AMOUNTS = [3, 5, 10, 20];
const DIR_SHORT: Record<Direction, string> = { received: '받음', gave: '드림' };
const DIR_FILTER_NAME: Record<DirFilter, string> = { all: '전체', received: '받은 것', gave: '드린 것' };

const pad2 = (n: number) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const dot = (d: string) => d.replace(/-/g, '.');
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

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

function Chips<T extends string>({ value, options, names, onChange, label }: { value: T; options: T[]; names: Record<T, string>; onChange: (v: T) => void; label: string }) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {options.map((o) => (
        <Button key={o} size="small" variant={value === o ? 'fill' : 'weak'} color={value === o ? 'primary' : 'dark'} aria-pressed={value === o} onClick={() => onChange(o)}>
          {names[o]}
        </Button>
      ))}
    </div>
  );
}

function Tag({ e, now }: { e: Entry; now: string }) {
  if (e.date > now) return <span className="tag plan">예정</span>;
  return <span className={`tag ${e.direction}${e.event === 'funeral' ? ' calm' : ''}`}>{DIR_SHORT[e.direction]}</span>;
}

function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

interface Draft {
  id: string | null;
  name: string;
  relation: Relation;
  event: EventType;
  direction: Direction;
  amountMan: string;
  date: string;
  memo: string;
}
const blankDraft = (o: Partial<Draft> = {}): Draft => ({ id: null, name: '', relation: 'friend', event: 'wedding', direction: 'gave', amountMan: '', date: today(), memo: '', ...o });

function Main() {
  const [book, setBook] = useState<Book>(emptyBook);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<TabKey>('people');
  const [personKey, setPersonKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftError, setDraftError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [dirFilter, setDirFilter] = useState<DirFilter>('all');
  // 얼마 낼까
  const [who, setWho] = useState('');
  const [relation, setRelation] = useState<Relation>('friend');
  const [event, setEvent] = useState<EventType>('wedding');
  const [attend, setAttend] = useState(true);
  const [hotel, setHotel] = useState(false);
  const [companions, setCompanions] = useState(0);
  // 한 해 정리
  const [thisYear] = useState(() => new Date().getFullYear());
  const [year, setYear] = useState(thisYear);
  const [cardOpen, setCardOpen] = useState(false);
  const [withAmounts, setWithAmounts] = useState(false);
  const [shownImg, setShownImg] = useState('');
  // 백업 불러오기
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const busy = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const now = today();
  const entries = book.entries;

  useEffect(() => {
    Promise.all([loadItem(KEY_V2), loadItem(KEY_V1)]).then(([v2, v1]) => {
      const { book: b, migrated } = loadBook(v2, v1);
      setBook(b);
      setLoaded(true);
      if (migrated) setStatus(`이전 기록 ${b.entries.length}건을 그대로 옮겨 왔어요.`);
    });
  }, []);
  useEffect(() => {
    if (loaded) saveItem(KEY_V2, saveBookText(book));
  }, [book, loaded]);
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(''), 4000);
    return () => clearTimeout(t);
  }, [status]);
  useEffect(() => {
    if (!flashId) return;
    const t = setTimeout(() => setFlashId(null), 1200);
    return () => clearTimeout(t);
  }, [flashId]);
  // 사람 화면은 뒤로 가기(토스 상단 뒤로 버튼·안드로이드 뒤로)로 목록에 돌아온다
  useEffect(() => {
    const on = () => setPersonKey((history.state as { p?: string } | null)?.p ?? null);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);

  const people = useMemo(() => byPerson(entries), [entries]);
  const person: PersonSummary | null = personKey ? people.find((p) => p.key === personKey) ?? null : null;
  const advice = useMemo(() => advise(entries, { name: who, relation, event, attend, hotel, companions }), [entries, who, relation, event, attend, hotel, companions]);
  const sum = useMemo(() => yearSummary(entries, thisYear), [entries, thisYear]);
  const ys = useMemo(() => yearSummary(entries, year), [entries, year]);
  const years = useMemo(() => yearsOf(entries, thisYear), [entries, thisYear]);
  const soon = useMemo(() => upcoming(entries, now), [entries, now]);
  const recent = useMemo(() => recentNames(entries), [entries]);
  const shownPeople = people.filter((p) => matchName(p.name, query));
  const shownEntries = useMemo(
    () => [...entries].filter((e) => (dirFilter === 'all' || e.direction === dirFilter) && matchName(e.name, query)).sort((a, b) => b.date.localeCompare(a.date)),
    [entries, dirFilter, query],
  );
  const whoHints = who.trim() ? people.filter((p) => matchName(p.name, who) && normName(p.name) !== normName(who)).slice(0, 4) : [];
  const nameHints = draft && !draft.id ? recent.filter((r) => matchName(r.name, draft.name) && normName(r.name) !== normName(draft.name)).slice(0, 6) : [];

  const update = (fn: (b: Book) => Book) => setBook((b) => fn(b));
  const closeGuide = () => update((b) => ({ ...b, guide: true }));

  const openPerson = (key: string) => {
    if (personKey) return;
    history.pushState({ p: key }, '');
    setPersonKey(key);
    window.scrollTo(0, 0);
  };
  const closePerson = () => {
    if ((history.state as { p?: string } | null)?.p) history.back();
    else setPersonKey(null);
  };

  const openDraft = (d: Draft) => {
    setDraftError('');
    setConfirmDel(false);
    setDraft(d);
  };

  const saveDraft = () => {
    if (!draft || busy.current) return;
    const name = cleanName(draft.name);
    const amount = Math.round(Number(draft.amountMan.replace(/,/g, '')) * MAN);
    if (!name) return setDraftError('이름을 적어 주세요.');
    if (!draft.amountMan.trim() || !Number.isFinite(amount) || amount <= 0) return setDraftError('금액을 만원 단위로 적어 주세요. 예: 10');
    if (amount > 100_000_000) return setDraftError('금액이 너무 커요.');
    const date = draft.date || now;
    if (!isDay(date)) return setDraftError('날짜를 다시 골라 주세요.');
    if (!draft.id && entries.length >= MAX_ENTRIES) return setDraftError(`기록은 ${MAX_ENTRIES.toLocaleString('ko-KR')}건까지 저장할 수 있어요.`);
    busy.current = true;
    const entry: Entry = { id: draft.id ?? newId(), name, relation: draft.relation, event: draft.event, direction: draft.direction, amount, date, memo: draft.memo.slice(0, 100) };
    update((b) => ({ ...b, guide: true, entries: draft.id ? b.entries.map((e) => (e.id === draft.id ? entry : e)) : [entry, ...b.entries] }));
    setDraft(null);
    setDraftError('');
    const f = feedbackFor(entry.event);
    if (f.haptic) haptic();
    if (f.motion) setFlashId(entry.id);
    setStatus(draft.id ? '고쳤어요.' : '기록했어요.');
    setTimeout(() => (busy.current = false), 300);
  };

  const deleteDraft = () => {
    if (!draft?.id) return;
    if (!confirmDel) return setConfirmDel(true);
    const id = draft.id;
    update((b) => ({ ...b, entries: b.entries.filter((e) => e.id !== id) }));
    setDraft(null);
    setConfirmDel(false);
    setStatus('기록을 지웠어요.');
  };

  const once = async (fn: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await fn();
    } finally {
      busy.current = false;
    }
  };

  const shareAdvice = () =>
    once(async () => {
      const text = `[경조사비 장부] ${RELATION_NAME[relation]} ${EVENT_NAME[event]}, 얼마 낼까? 참고 금액 ${won(advice.amount)}\n받은 기록이 있으면 그 금액을 먼저 알려 줘요: ${await appLink()}`;
      const r = await shareText(text);
      setStatus(r === 'shared' ? '' : r === 'copied' ? '문구를 복사했어요.' : '공유가 막혔어요.');
    });

  // 한 해 정리 카드: 시트를 열거나 '금액도 넣기'를 바꿀 때 미리보기를 다시 그린다
  const cardImg = useMemo(() => {
    if (!cardOpen) return '';
    try {
      return drawYearCard(cardModel(ys, withAmounts));
    } catch {
      return '';
    }
  }, [cardOpen, ys, withAmounts]);

  const shareYear = () =>
    once(async () => {
      const m = cardModel(ys, withAmounts);
      const img = cardImg || drawYearCard(m);
      const r = await shareCard(img, `gyeongjo-${ys.year}.png`, cardMessage(m, await appLink()));
      if (r === 'show-image' || r === 'copied') setShownImg(img);
      setStatus(
        { 'saved-shared': '사진첩에 저장하고 공유창을 열었어요.', saved: '사진첩에 저장했어요.', 'web-shared': '', copied: '문구를 복사했어요. 카드는 길게 눌러 저장하세요.', 'show-image': '카드를 길게 눌러 저장하세요.', cancelled: '' }[r],
      );
      setCardOpen(false);
    });

  const exportCopy = () =>
    once(async () => {
      if (!entries.length) return setStatus('백업할 기록이 아직 없어요.');
      setStatus((await copyText(toBackupJson(entries))) ? `백업 글을 복사했어요(${entries.length}건). 메모장이나 나에게 보내기에 붙여 두세요.` : '복사가 막혔어요. 파일로 저장해 보세요.');
    });
  const exportFile = (kind: 'json' | 'csv') =>
    once(async () => {
      if (!entries.length) return setStatus('백업할 기록이 아직 없어요.');
      const name = `gyeongjo-${now}.${kind}`;
      const ok = kind === 'json' ? await saveTextFile(toBackupJson(entries), name, 'application/json') : await saveTextFile(toCsv(entries), name, 'text/csv');
      setStatus(ok ? `${name} 파일로 저장했어요.` : '파일 저장이 막혔어요. 백업 글 복사를 써 주세요.');
    });

  const doImport = (text: string) => {
    if (busy.current) return;
    const r = parseBackup(text);
    if (!r.ok) return setImportMsg(r.reason);
    const m = mergeEntries(entries, r.entries);
    if (m.entries.length > MAX_ENTRIES) return setImportMsg(`합치면 ${MAX_ENTRIES.toLocaleString('ko-KR')}건이 넘어서 불러오지 않았어요.`);
    busy.current = true;
    update((b) => ({ ...b, guide: true, entries: mergeEntries(b.entries, r.entries).entries }));
    setImportOpen(false);
    setImportText('');
    setImportMsg('');
    setStatus(`새 기록 ${m.added}건을 더했어요.${m.skipped ? ` 이미 있던 ${m.skipped}건은 건너뛰었어요.` : ''}${r.bad ? ` 읽지 못한 줄 ${r.bad}개.` : ''}`);
    setTimeout(() => (busy.current = false), 300);
  };

  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 3_000_000) return setImportMsg('파일이 너무 커요.');
    try {
      doImport(await f.text());
    } catch {
      setImportMsg('파일을 읽지 못했어요.');
    }
  };

  if (!loaded) return <div className="page boot" aria-busy="true" />;

  const recordSheet = (
    <BottomSheet
      open={draft !== null}
      onClose={() => setDraft(null)}
      header={<BottomSheet.Header>{draft?.id ? '기록 고치기' : draft?.direction === 'received' ? '받은 것 기록' : '드린 것 기록'}</BottomSheet.Header>}
      cta={<BottomSheet.CTA onClick={saveDraft}>저장</BottomSheet.CTA>}
    >
      {draft && (
        <div className="sheet">
          <SegmentedControl value={draft.direction} onChange={(v) => setDraft({ ...draft, direction: v as Direction })}>
            <SegmentedControl.Item value="received">받았어요</SegmentedControl.Item>
            <SegmentedControl.Item value="gave">드렸어요</SegmentedControl.Item>
          </SegmentedControl>
          <TextField variant="box" label="이름" aria-label="이름" labelOption="sustain" value={draft.name} maxLength={30} placeholder="이름이나 별명" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          {nameHints.length > 0 && (
            <div className="chips" role="group" aria-label="최근 이름">
              {nameHints.map((r) => (
                <Button key={r.name} size="small" variant="weak" color="dark" onClick={() => setDraft({ ...draft, name: r.name, relation: r.relation })}>
                  {r.name}
                </Button>
              ))}
            </div>
          )}
          <TextField
            variant="box"
            label="금액"
            aria-label="금액(만원)"
            labelOption="sustain"
            inputMode="decimal"
            suffix="만원"
            value={draft.amountMan}
            placeholder="예: 10"
            onChange={(e) => setDraft({ ...draft, amountMan: e.target.value.replace(/[^\d.]/g, '').slice(0, 8) })}
          />
          <div className="chips" role="group" aria-label="자주 쓰는 금액">
            {QUICK_AMOUNTS.map((m) => (
              <Button key={m} size="small" variant={draft.amountMan === String(m) ? 'fill' : 'weak'} color={draft.amountMan === String(m) ? 'primary' : 'dark'} onClick={() => setDraft({ ...draft, amountMan: String(m) })}>
                {`${m}만원`}
              </Button>
            ))}
          </div>
          <p className="label">경조사</p>
          <Chips label="경조사" value={draft.event} options={EVENTS} names={EVENT_NAME} onChange={(v) => setDraft({ ...draft, event: v })} />
          <p className="label">관계</p>
          <Chips label="관계" value={draft.relation} options={RELATIONS} names={RELATION_NAME} onChange={(v) => setDraft({ ...draft, relation: v })} />
          <TextField variant="box" type="date" label="날짜" aria-label="날짜" labelOption="sustain" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          <TextField variant="box" label="메모(선택)" aria-label="메모" labelOption="sustain" value={draft.memo} maxLength={100} placeholder="예: 부부가 같이 오심" onChange={(e) => setDraft({ ...draft, memo: e.target.value })} />
          {draftError && (
            <p className="error" role="alert">
              {draftError}
            </p>
          )}
          {draft.id && (
            <Button display="block" variant="weak" color="danger" onClick={deleteDraft}>
              {confirmDel ? '한 번 더 누르면 지워져요' : '이 기록 지우기'}
            </Button>
          )}
        </div>
      )}
    </BottomSheet>
  );

  const note = (
    <p className="note" role="status">
      {status}
    </p>
  );

  // ── 사람 한 분 화면 ──
  if (personKey) {
    if (!person) {
      return (
        <div className="page">
          <div className="back">
            <Button size="small" variant="weak" color="dark" onClick={closePerson}>
              ← 목록으로
            </Button>
          </div>
          <Empty title="이 분의 기록이 없어요." />
          {recordSheet}
        </div>
      );
    }
    const got = lastReceived(entries, person.name, person.entries[0]?.event ?? 'wedding');
    return (
      <div className="page">
        <div className="back">
          <Button size="small" variant="weak" color="dark" onClick={closePerson}>
            ← 목록으로
          </Button>
        </div>
        <div className="head">
          <h1>{hon(person.name)}</h1>
          <p className="sub">{`${RELATION_NAME[person.relation]} · 기록 ${person.entries.length}건`}</p>
        </div>
        <div className="two">
          <div>
            <span>이 분께 받은 것</span>
            <b>{won(person.received)}</b>
          </div>
          <div>
            <span>이 분께 드린 것</span>
            <b>{won(person.gave)}</b>
          </div>
        </div>
        <p className="balance">{balanceLine(person)}</p>
        {got && <p className="hint">{`다음에 드릴 때 참고: ${dot(got.date)} ${EVENT_NAME[got.event]}에 받은 ${won(got.amount)}`}</p>}
        <div className="actions row2">
          <Button display="block" variant="weak" onClick={() => openDraft(blankDraft({ name: person.name, relation: person.relation, direction: 'received' }))}>
            받았어요
          </Button>
          <Button display="block" onClick={() => openDraft(blankDraft({ name: person.name, relation: person.relation, direction: 'gave', amountMan: got ? String(got.amount / MAN) : '' }))}>
            드렸어요
          </Button>
        </div>
        <ListHeader title={<ListHeader.TitleParagraph typography="t5" fontWeight="bold">주고받은 내역</ListHeader.TitleParagraph>} />
        <ul className="list">
          {person.entries.map((e) => (
            <ListRow
              key={e.id}
              className={flashId === e.id ? 'flash-row' : undefined}
              onClick={() => openDraft({ ...e, amountMan: String(e.amount / MAN) })}
              left={<Tag e={e} now={now} />}
              contents={<ListRow.Texts type="2RowTypeA" top={`${EVENT_NAME[e.event]} · ${e.direction === 'gave' ? '드림' : '받음'}`} bottom={`${dot(e.date)}${e.memo ? ` · ${e.memo}` : ''}`} />}
              right={
                <Paragraph.Text typography="t5" fontWeight="bold">
                  {won(e.amount)}
                </Paragraph.Text>
              }
            />
          ))}
        </ul>
        {note}
        <p className="foot">이 분과의 기록은 이 기기에만 저장돼요.</p>
        {recordSheet}
      </div>
    );
  }

  // ── 처음 화면 ──
  return (
    <div className="page">
      <div className="head">
        <h1>경조사비 장부</h1>
        <p className="sub">받은 마음, 드린 마음을 한곳에</p>
      </div>

      {!book.guide && (
        <section className="guide" aria-label="처음 쓰는 분께">
          <strong>이렇게 써 보세요</strong>
          <ol>
            <li>
              <b>1</b>받은 것·드린 것을 한 줄씩 적어요
            </li>
            <li>
              <b>2</b>이름을 누르면 그분과 주고받은 내역이 모여요
            </li>
            <li>
              <b>3</b>다음 경조사 때 받은 금액을 참고해요
            </li>
          </ol>
          <p>기록은 이 기기에만 저장돼요. 기기를 바꾸기 전에 ‘한 해’ 탭에서 백업해 두세요.</p>
          <div className="row2">
            <Button
              display="block"
              onClick={() => {
                closeGuide();
                openDraft(blankDraft({ direction: 'received' }));
              }}
            >
              첫 기록 적기
            </Button>
            <Button display="block" variant="weak" onClick={closeGuide}>
              알겠어요
            </Button>
          </div>
        </section>
      )}

      {soon.length > 0 && (
        <section className="card soon" aria-label="다가오는 경조사">
          <h2>다가오는 날</h2>
          <ul>
            {soon.map(({ entry: e, days }) => (
              <li key={e.id}>
                <span className="dday">{days === 0 ? '오늘' : `D-${days}`}</span>
                <span>
                  {`${hon(e.name)} ${EVENT_NAME[e.event]}`}
                  <small>{dot(e.date)}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="actions row2 quick">
        <Button display="block" variant="weak" onClick={() => openDraft(blankDraft({ direction: 'received' }))}>
          받았어요
        </Button>
        <Button display="block" onClick={() => openDraft(blankDraft({ direction: 'gave' }))}>
          드렸어요
        </Button>
      </div>

      <div className="stats">
        <div>
          <span>{`${thisYear}년 드린 것`}</span>
          <b>{won(sum.gave)}</b>
        </div>
        <div>
          <span>{`${thisYear}년 받은 것`}</span>
          <b>{won(sum.received)}</b>
        </div>
        <div>
          <span>기록한 분</span>
          <b>{`${people.length}명`}</b>
        </div>
      </div>

      <div className="tabs">
        <Tab fluid size="large" ariaLabel="화면 고르기" onChange={(i) => setTab(TABS[i][0])}>
          {TABS.map(([k, label]) => (
            <Tab.Item key={k} selected={tab === k}>
              {label}
            </Tab.Item>
          ))}
        </Tab>
      </div>

      {(tab === 'people' || tab === 'book') && entries.length > 0 && (
        <div className="pad search">
          <SearchField placeholder="이름으로 찾기" value={query} maxLength={30} onChange={(e) => setQuery(e.target.value)} onDeleteClick={() => setQuery('')} aria-label="이름으로 찾기" />
        </div>
      )}

      {tab === 'people' &&
        (people.length === 0 ? (
          <Empty title="아직 정리할 분이 없어요.">
            <p>위의 ‘받았어요’·‘드렸어요’로 첫 기록을 남기면 사람별로 모여요. 내 결혼식·돌잔치 방명록부터 옮겨 적어 보세요.</p>
          </Empty>
        ) : shownPeople.length === 0 ? (
          <Empty title={`‘${query.trim()}’(으)로 찾은 분이 없어요.`}>
            <p>띄어쓰기나 ‘님’은 빼고 찾아도 돼요.</p>
          </Empty>
        ) : (
          <ul className="list">
            {shownPeople.map((p) => (
              <ListRow
                key={p.key}
                withArrow
                onClick={() => openPerson(p.key)}
                contents={<ListRow.Texts type="2RowTypeA" top={p.name} bottom={`받은 것 ${won(p.received)} · 드린 것 ${won(p.gave)}`} />}
                right={
                  <Paragraph.Text typography="t7" color="var(--sub)">
                    {`${p.entries.length}건`}
                  </Paragraph.Text>
                }
              />
            ))}
          </ul>
        ))}

      {tab === 'book' && (
        <>
          {entries.length > 0 && (
            <div className="pad">
              <Chips label="구분" value={dirFilter} options={['all', 'received', 'gave'] as DirFilter[]} names={DIR_FILTER_NAME} onChange={setDirFilter} />
            </div>
          )}
          {entries.length === 0 ? (
            <Empty title="아직 기록이 없어요.">
              <p>받은 축의금·조의금, 드린 마음을 한 줄씩 적어 두면 다음에 꺼내 보기 쉬워요.</p>
            </Empty>
          ) : shownEntries.length === 0 ? (
            <Empty title="맞는 기록이 없어요." />
          ) : (
            <ul className="list">
              {shownEntries.map((e) => (
                <ListRow
                  key={e.id}
                  className={flashId === e.id ? 'flash-row' : undefined}
                  onClick={() => openDraft({ ...e, amountMan: String(e.amount / MAN) })}
                  left={<Tag e={e} now={now} />}
                  contents={<ListRow.Texts type="2RowTypeA" top={e.name} bottom={`${dot(e.date)} · ${EVENT_NAME[e.event]}`} />}
                  right={
                    <Paragraph.Text typography="t5" fontWeight="bold">
                      {won(e.amount)}
                    </Paragraph.Text>
                  }
                />
              ))}
            </ul>
          )}
        </>
      )}

      {tab === 'advise' && (
        <>
          <div className="card">
            <TextField variant="box" label="누구 경조사예요?" aria-label="누구 경조사예요?" labelOption="sustain" placeholder="이름이나 별명 (장부에서 찾아봐요)" value={who} maxLength={30} onChange={(e) => setWho(e.target.value)} />
            {whoHints.length > 0 && (
              <div className="chips" role="group" aria-label="장부에 있는 이름">
                {whoHints.map((p) => (
                  <Button
                    key={p.key}
                    size="small"
                    variant="weak"
                    onClick={() => {
                      setWho(p.name);
                      setRelation(p.relation);
                    }}
                  >
                    {p.name}
                  </Button>
                ))}
              </div>
            )}
            <p className="label">어떤 경조사?</p>
            <Chips label="어떤 경조사" value={event} options={EVENTS} names={EVENT_NAME} onChange={setEvent} />
            <p className="label">어떤 사이?</p>
            <Chips label="어떤 사이" value={relation} options={RELATIONS} names={RELATION_NAME} onChange={setRelation} />
          </div>

          {event === 'wedding' && (
            <ul className="list">
              <ListRow contents={<ListRow.Texts type="1RowTypeA" top="직접 가서 식사해요" />} right={<Switch checked={attend} onChange={(e) => setAttend(e.target.checked)} aria-label="직접 가서 식사해요" />} />
              {attend && <ListRow contents={<ListRow.Texts type="1RowTypeA" top="호텔 등 식대가 비싼 곳이에요" />} right={<Switch checked={hotel} onChange={(e) => setHotel(e.target.checked)} aria-label="호텔 등 식대가 비싼 곳" />} />}
              {attend && (
                <ListRow
                  contents={<ListRow.Texts type="1RowTypeA" top="같이 가는 사람" />}
                  right={
                    <span className="stepper">
                      <Button size="small" variant="weak" color="dark" aria-label="한 명 빼기" onClick={() => setCompanions((n) => Math.max(0, n - 1))}>
                        −
                      </Button>
                      <b>{`${companions}명`}</b>
                      <Button size="small" variant="weak" color="dark" aria-label="한 명 더하기" onClick={() => setCompanions((n) => Math.min(5, n + 1))}>
                        +
                      </Button>
                    </span>
                  }
                />
              )}
            </ul>
          )}

          <div className="answer">
            <Paragraph.Text typography="t6" color="var(--sub)">
              참고 금액
            </Paragraph.Text>
            <strong>{won(advice.amount)}</strong>
            {advice.range && advice.range[0] !== advice.range[1] && <Paragraph.Text typography="t7" color="var(--sub)">{`흔히 ${won(advice.range[0])} ~ ${won(advice.range[1])}`}</Paragraph.Text>}
            {advice.basis && <span className="basis">내 장부 기록 기준</span>}
            <ul className="reasons">
              {advice.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <p className="survey">정해진 답은 없어요. 참고로 2026년 조사에서 축의금은 10만원을 낸다는 답이 가장 많았고(아무튼 주말·틸리언, 1,500명), 친구 결혼식 적정액 평균은 미혼 13만원·기혼 29만원이었어요(가연, 1,008명).</p>
          </div>
          <div className="actions">
            <Button display="block" onClick={() => openDraft(blankDraft({ name: cleanName(who), relation, event, direction: 'gave', amountMan: String(advice.amount / MAN) }))}>
              이 금액으로 드렸어요
            </Button>
            {event !== 'funeral' && (
              <Button display="block" variant="weak" onClick={shareAdvice}>
                친구에게 물어보기(이름 없이 공유)
              </Button>
            )}
          </div>
        </>
      )}

      {tab === 'year' && (
        <>
          {years.length > 1 && (
            <div className="pad">
              <Chips label="해 고르기" value={String(year)} options={years.map(String)} names={Object.fromEntries(years.map((y) => [String(y), `${y}년`]))} onChange={(v) => setYear(Number(v))} />
            </div>
          )}
          {ys.count === 0 ? (
            <Empty title={`${year}년 기록이 아직 없어요.`}>
              <p>기록이 쌓이면 경조사 종류별·달별로 정리해 드려요.</p>
            </Empty>
          ) : (
            <section className="card" aria-label={`${year}년 정리`}>
              <h2>{`${year}년 정리`}</h2>
              <div className="two inner">
                <div>
                  <span>드린 것</span>
                  <b>{won(ys.gave)}</b>
                </div>
                <div>
                  <span>받은 것</span>
                  <b>{won(ys.received)}</b>
                </div>
              </div>
              <p className="sub">{`주고받은 날 ${ys.count}번 · 함께한 분 ${ys.people}명`}</p>
              <ul className="by-event">
                {EVENTS.filter((ev) => ys.byEvent[ev].count > 0).map((ev) => (
                  <li key={ev}>
                    <b>{`${EVENT_NAME[ev]} ${ys.byEvent[ev].count}번`}</b>
                    <span>{`드림 ${won(ys.byEvent[ev].gave)} · 받음 ${won(ys.byEvent[ev].received)}`}</span>
                  </li>
                ))}
              </ul>
              <div className="months" role="img" aria-label={`달별 기록 수: ${ys.byMonth.map((n, i) => `${i + 1}월 ${n}번`).join(', ')}`}>
                {ys.byMonth.map((n, i) => (
                  <div key={i}>
                    <i style={{ height: `${Math.round((n / Math.max(...ys.byMonth, 1)) * 100)}%` }} />
                    <span>{i + 1}</span>
                  </div>
                ))}
              </div>
              <p className="hint">이 정리는 나만 봐요. 공유는 아래 버튼을 눌렀을 때만, 이름 없이 만들어요.</p>
              <Button display="block" variant="weak" onClick={() => setCardOpen(true)}>
                한 해 정리 카드 만들기
              </Button>
            </section>
          )}
          {shownImg && (
            <div className="share-img">
              <img src={shownImg} alt="한 해 정리 카드" />
              <Button size="small" variant="weak" color="dark" onClick={() => setShownImg('')}>
                카드 닫기
              </Button>
            </div>
          )}

          <section className="card" aria-label="백업·옮기기">
            <h2>백업·옮기기</h2>
            <p className="sub">{`기록 ${entries.length}건은 이 기기에만 있어요. 기기를 바꾸거나 앱을 지우기 전에 백업해 두세요.`}</p>
            <Button display="block" variant="weak" onClick={exportCopy}>
              백업 글 복사하기
            </Button>
            <Button display="block" variant="weak" color="dark" onClick={() => exportFile('json')}>
              백업 파일 저장
            </Button>
            <Button display="block" variant="weak" color="dark" onClick={() => exportFile('csv')}>
              엑셀용 표(CSV) 저장
            </Button>
            <Button
              display="block"
              variant="weak"
              color="dark"
              onClick={() => {
                setImportMsg('');
                setImportOpen(true);
              }}
            >
              백업 불러오기
            </Button>
          </section>
        </>
      )}

      {note}
      <p className="foot">참고 금액은 여러 안내 글과 조사의 흔한 범위예요. 정답이 아니니 형편과 마음에 맞게 정하세요. 장부는 이 기기에만 저장돼요.</p>

      {recordSheet}

      <BottomSheet open={cardOpen} onClose={() => setCardOpen(false)} header={<BottomSheet.Header>{`${ys.year}년 정리 카드`}</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={shareYear}>공유하기</BottomSheet.CTA>}>
        <div className="sheet">
          <p className="sub">다른 분의 이름은 넣지 않아요. 횟수만 보여 주고, 금액은 켰을 때만 넣어요.</p>
          <ul className="list flat">
            <ListRow contents={<ListRow.Texts type="1RowTypeA" top="금액도 넣기" />} right={<Switch checked={withAmounts} onChange={(e) => setWithAmounts(e.target.checked)} aria-label="금액도 넣기" />} />
          </ul>
          {cardImg && <img className="preview" src={cardImg} alt="한 해 정리 카드 미리보기" />}
        </div>
      </BottomSheet>

      <BottomSheet open={importOpen} onClose={() => setImportOpen(false)} header={<BottomSheet.Header>백업 불러오기</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => doImport(importText)}>불러오기</BottomSheet.CTA>}>
        <div className="sheet">
          <p className="sub">복사해 둔 백업 글을 붙여 넣거나 파일을 골라 주세요. 지금 기록은 그대로 두고, 겹치지 않는 기록만 더해요.</p>
          <TextArea variant="box" label="백업 글" aria-label="백업 글" labelOption="sustain" placeholder="여기에 붙여 넣기" value={importText} height={120} onChange={(e) => setImportText(e.target.value)} />
          <input
            ref={fileInput}
            className="hidden-file"
            type="file"
            accept=".json,.csv,.txt,application/json,text/csv,text/plain"
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Button display="block" variant="weak" color="dark" onClick={() => fileInput.current?.click()}>
            파일에서 고르기
          </Button>
          {importMsg && (
            <p className="error" role="alert">
              {importMsg}
            </p>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
