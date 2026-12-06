import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { CATALOG, CYCLE_NOTE, ICONS, ZONES, catalogById, zoneLabel, type CatalogItem, type IconKey, type Unit, type Zone } from './lib/catalog';
import { dayKo, dayKoFull, daysBetween, kstDay, monthGrid, monthKey, msToMidnight, shiftMonth } from './lib/dates';
import {
  GROUP_LABEL,
  LIMITS,
  averageGap,
  clampEvery,
  countByGroup,
  cycleLabel,
  dChip,
  daysLeft,
  dueDate,
  groupItems,
  groupOf,
  leftLine,
  markReplaced,
  monthEntries,
  normalizeHistory,
  removeHistory,
  shareMessage,
  sortByUrgency,
  usedRatio,
  type Group,
  type Item,
  type MonthEntry,
} from './lib/schedule';
import { AGO, BACKUP_KEY, ITEMS_MAX, MEMO_MAX, NAME_MAX, STORE_KEY, agoDay, cleanMemo, cleanName, emptyData, itemFromCatalog, newId, restore, serialize, type Ago, type Data } from './lib/store';
import { useBackNav } from './lib/backNav';
import { josa } from './lib/text';
import { appLink, haptic, inToss, loadItem, saveItem, shareText } from './lib/toss';
import { CalIcon, CalendarDrop, CheckMark, ItemIcon, Plus, ShareIcon, UseRing } from './Art';

type Screen = { k: 'home' } | { k: 'item'; id: string } | { k: 'add' } | { k: 'custom' } | { k: 'month' };
type Sheet = null | 'share' | 'about' | 'delete' | 'date' | { k: 'addCat'; c: CatalogItem };
type Toast = { msg: string; undo?: () => void; id?: number };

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

export default function App() {
  const dark = useDark();
  const box = useRef<HTMLDivElement>(null);
  // ColorSchemeArea는 TDS 색 변수를 자기 div에만 넣는다. 바텀시트는 body에 그려지므로 같은 변수를 html에도 복사한다.
  useLayoutEffect(() => {
    const area = box.current?.firstElementChild as HTMLElement | null;
    if (!area) return;
    const root = document.documentElement.style;
    for (const name of Array.from(area.style)) if (name.startsWith('--')) root.setProperty(name, area.style.getPropertyValue(name));
    // 입력칸 강조색(토스 파랑)을 앱 청록으로
    const accent = dark ? '#4fc9c0' : '#0b7470';
    for (const st of [area.style, root]) st.setProperty('--adaptiveBlue500', accent);
  }, [dark]);
  return (
    <div ref={box}>
      <ColorSchemeArea theme={dark ? 'dark' : 'light'}>
        <Main dark={dark} />
      </ColorSchemeArea>
    </div>
  );
}

function Bar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="bar">
      <button type="button" className="icon-btn" aria-label="뒤로" onClick={onBack}>
        <span className="chev-l" aria-hidden="true" />
      </button>
      <h1>{title}</h1>
    </header>
  );
}

function ZoneIcon({ icon, zone, size = 40 }: { icon: IconKey; zone: Zone; size?: number }) {
  return (
    <span className={`zone-ic z-${zone}`} style={{ width: size, height: size }}>
      <ItemIcon icon={icon} size={Math.round(size * 0.6)} />
    </span>
  );
}

/** 주기 고르기: 숫자 ± + 단위(일·주·개월) */
function CycleEditor({ every, unit, onChange }: { every: number; unit: Unit; onChange: (every: number, unit: Unit) => void }) {
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="field-row">
        <div className="stepper" role="group" aria-label="주기 숫자">
          <button type="button" aria-label="주기 줄이기" disabled={every <= 1} onClick={() => onChange(clampEvery(every - 1, unit), unit)}>
            −
          </button>
          <output aria-live="polite">{every}</output>
          <button type="button" aria-label="주기 늘리기" disabled={every >= LIMITS[unit]} onClick={() => onChange(clampEvery(every + 1, unit), unit)}>
            +
          </button>
        </div>
        <p className="cycle-now">{cycleLabel(every, unit)}</p>
      </div>
      <SegmentedControl value={unit} onChange={(v: string) => onChange(clampEvery(every, v as Unit), v as Unit)}>
        <SegmentedControl.Item value="day">일</SegmentedControl.Item>
        <SegmentedControl.Item value="week">주</SegmentedControl.Item>
        <SegmentedControl.Item value="month">개월</SegmentedControl.Item>
      </SegmentedControl>
    </div>
  );
}

function ZonePicker({ zone, onChange }: { zone: Zone; onChange: (z: Zone) => void }) {
  return (
    <div className="chips-row" role="group" aria-label="장소">
      {ZONES.map((z) => (
        <button key={z.id} type="button" aria-pressed={zone === z.id} onClick={() => onChange(z.id)}>
          {z.label}
        </button>
      ))}
    </div>
  );
}

/** 날짜 고르기: 보이는 글은 한국어('2026년 6월 4일(목)'), 누르면 휴대폰 날짜 선택창 */
function DateField({ value, max, label, onChange }: { value: string; max: string; label: string; onChange: (v: string) => void }) {
  return (
    <label className="date-field">
      <span className={value ? '' : 'ph'}>{value ? `${value.slice(0, 4)}년 ${dayKo(value)}` : '날짜 고르기'}</span>
      <CalIcon />
      <input type="date" aria-label={label} max={max} value={value} onChange={(e) => onChange(e.target.value > max ? max : e.target.value)} />
    </label>
  );
}

const TONE: Record<Group, Group> = { now: 'now', soon: 'soon', ok: 'ok' };

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stack, setStack] = useState<Screen[]>([{ k: 'home' }]);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [zone, setZone] = useState<Zone | 'all'>('all');
  const [just, setJust] = useState('');
  // 첫 사용 안내
  const [onbStep, setOnbStep] = useState<'pick' | 'when'>('pick');
  const [picked, setPicked] = useState<string[]>([]);
  const [agos, setAgos] = useState<Record<string, Ago>>({});
  // 달력
  const [ym, setYm] = useState('');
  const [selDay, setSelDay] = useState('');
  // 직접 만들기
  const [draft, setDraft] = useState({ name: '', icon: 'box' as IconKey, zone: 'etc' as Zone, every: 1, unit: 'month' as Unit, last: '', memo: '' });
  // 시트 안 값
  const [addAgo, setAddAgo] = useState<Ago>('today');
  const [otherDay, setOtherDay] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [nameDraft, setNameDraft] = useState<{ id: string; v: string } | null>(null);

  const today = kstDay(now);
  const screen = stack[stack.length - 1];
  const items = data.items;

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      const r = restore(raw, kstDay(Date.now()));
      // 읽지 못한·옮긴 원본은 덮어쓰기 전에 따로 보관한다
      if (r.keep) void saveItem(BACKUP_KEY, r.keep);
      setData(r.data);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (loaded) void saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);

  // 자정이 지나면 남은 날을 새로 계산(켜 둔 채로 있어도, 앱으로 돌아와도)
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = window.setTimeout(tick, msToMidnight(now) + 500);
    const vis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [now]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undo ? 5000 : 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!just) return;
    const t = window.setTimeout(() => setJust(''), 1000);
    return () => window.clearTimeout(t);
  }, [just]);

  const go = (s: Screen) => {
    setStack((st) => [...st, s]);
    setToast(null);
    window.scrollTo(0, 0);
  };
  const back = () => {
    setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
    window.scrollTo(0, 0);
  };
  const onboarding = loaded && !data.onboarded;
  const inOnbWhen = onboarding && onbStep === 'when';

  useBackNav(!!sheet || stack.length > 1 || inOnbWhen, () => {
    if (sheet) {
      setSheet(null);
      return stack.length > 1 || inOnbWhen;
    }
    if (inOnbWhen) {
      setOnbStep('pick');
      return false;
    }
    back();
    return stack.length > 2;
  });

  const setItems = (fn: (list: Item[]) => Item[]) => setData((d) => ({ ...d, items: fn(d.items) }));
  const patchItem = (id: string, p: Partial<Item>) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)));

  // ── 교체했어요 ──
  const replace = (it: Item, day: string = today) => {
    const next = markReplaced(it, day, today);
    const after = items.map((x) => (x.id === it.id ? next : x));
    setItems(() => after);
    haptic('success');
    setJust(it.id);
    const wasNow = countByGroup(items, today).now;
    const leftNow = countByGroup(after, today).now;
    const tail = wasNow > 0 && leftNow === 0 ? ' 오늘 바꿀 건 모두 끝났어요' : ` 다음은 ${dayKoFull(dueDate(next), today)}`;
    // 되돌리기는 이 항목의 기록만 되돌린다(그사이 바꾼 다른 설정은 그대로)
    const prev = { history: it.history, last: it.last };
    setToast({ msg: `${it.name} 교체를 기록했어요.${tail}`, undo: () => patchItem(it.id, prev), id: Date.now() });
  };
  const undo = () => {
    if (toast?.undo) {
      haptic('tickWeak');
      toast.undo();
    }
    setToast(null);
  };
  const full = items.length >= ITEMS_MAX;
  const fullToast = () => setToast({ msg: `항목은 ${ITEMS_MAX}개까지 챙길 수 있어요. 안 쓰는 항목을 지워 주세요` });

  // ── 첫 사용 안내 ──
  const popular = CATALOG.filter((c) => c.popular);
  const togglePick = (id: string) => {
    haptic('tickWeak');
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  const finishOnb = () => {
    const list = picked.map((id, i) => itemFromCatalog(catalogById(id)!, agoDay(today, agos[id] ?? 'today'), newId(Date.now() + i)));
    setData((d) => ({ ...d, items: [...d.items, ...list], onboarded: true }));
    haptic('success');
    window.scrollTo(0, 0);
    setToast({ msg: `${list.length}개로 교체 달력을 만들었어요` });
  };
  const skipOnb = () => {
    setData((d) => ({ ...d, onboarded: true }));
    window.scrollTo(0, 0);
  };

  // ── 공유 ──
  const msg = useMemo(() => shareMessage(items, today), [items, today]);
  const doShare = async () => {
    const link = await appLink();
    const r = await shareText(`${msg}\n\n${link}`);
    if (r === 'shared' || r === 'copied') haptic('success');
    setShareNote({ shared: '보냈어요', copied: '글을 복사했어요. 가족 대화방에 붙여 넣어 주세요', cancelled: '', failed: '보내지 못했어요. 잠시 뒤 다시 해 주세요' }[r]);
  };

  if (!loaded) return <div className="app page boot" aria-busy="true" />;

  const toastEl = toast && (
    <div className="toast" role="status" key={toast.id}>
      <span>{toast.msg}</span>
      {toast.undo && (
        <button type="button" className="toast-undo" onClick={undo}>
          되돌리기
        </button>
      )}
    </div>
  );

  const cur = screen.k === 'item' ? items.find((x) => x.id === screen.id) : undefined;

  const sheets = (
    <>
      <BottomSheet
        open={sheet === 'share'}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>이번 주 교체 목록 보내기</BottomSheet.Header>}
        cta={<BottomSheet.CTA onClick={doShare}>가족에게 보내기</BottomSheet.CTA>}
      >
        {sheet === 'share' && (
          <div className="sheet" style={{ display: 'grid', gap: 10 }}>
            <pre className="share-pre">{msg}</pre>
            <p className="hint">이름과 날짜만 보내요. 메모는 넣지 않아요.</p>
            <p className="note-line" role="status" style={{ margin: 0 }}>
              {shareNote}
            </p>
          </div>
        )}
      </BottomSheet>
      <BottomSheet open={sheet === 'about'} onClose={() => setSheet(null)} header={<BottomSheet.Header>주기와 저장 안내</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => setSheet(null)}>확인했어요</BottomSheet.CTA>}>
        {sheet === 'about' && (
          <div className="sheet" style={{ display: 'grid', gap: 12 }}>
            <p>목록의 주기는 흔히 안내되는 보통 주기예요. 제품과 쓰는 양에 따라 달라서, 제품 설명서나 제조사 안내에 맞춰 바꿔 주세요.</p>
            <p>달 단위 주기는 같은 날짜로 계산하고, 그런 날이 없으면 그달 마지막 날로 맞춰요. 1월 31일에 바꾸고 1개월마다면 다음은 2월 28일(윤년은 29일)이에요.</p>
            <p>모든 기록은 이 기기에만 저장돼요. 서버로 보내지 않고, 로그인도 필요 없어요.</p>
          </div>
        )}
      </BottomSheet>
      <BottomSheet
        open={sheet === 'delete'}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>{cur ? `${josa(cur.name, '을/를')} 지울까요?` : '지울까요?'}</BottomSheet.Header>}
        cta={
          <BottomSheet.CTA
            onClick={() => {
              if (!cur) return;
              const gone = cur;
              const at = items.findIndex((x) => x.id === gone.id);
              setItems((l) => l.filter((x) => x.id !== gone.id));
              setSheet(null);
              back();
              setToast({
                msg: `${josa(gone.name, '을/를')} 지웠어요`,
                undo: () => setItems((l) => (l.some((x) => x.id === gone.id) ? l : [...l.slice(0, at), gone, ...l.slice(at)])),
                id: Date.now(),
              });
            }}
          >
            지우기
          </BottomSheet.CTA>
        }
      >
        {sheet === 'delete' && <div className="sheet"><p>교체 기록도 함께 지워져요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.</p></div>}
      </BottomSheet>
      <BottomSheet
        open={sheet === 'date'}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>언제 바꿨나요?</BottomSheet.Header>}
        cta={
          <BottomSheet.CTA
            disabled={!otherDay}
            onClick={() => {
              if (!cur || !otherDay) return;
              setSheet(null);
              replace(cur, otherDay);
            }}
          >
            {otherDay ? `${dayKo(otherDay)}에 바꾼 걸로 기록하기` : '날짜를 골라 주세요'}
          </BottomSheet.CTA>
        }
      >
        {sheet === 'date' && (
          <div className="sheet" style={{ display: 'grid', gap: 8 }}>
            <DateField label="바꾼 날짜" max={today} value={otherDay} onChange={setOtherDay} />
            <p className="hint">오늘 이후 날짜는 고를 수 없어요.</p>
          </div>
        )}
      </BottomSheet>
      <BottomSheet
        open={typeof sheet === 'object' && sheet?.k === 'addCat'}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>{typeof sheet === 'object' && sheet ? `${sheet.c.name}, 마지막으로 언제 바꿨나요?` : ''}</BottomSheet.Header>}
        cta={
          <BottomSheet.CTA
            onClick={() => {
              if (!(typeof sheet === 'object' && sheet)) return;
              if (full) {
                setSheet(null);
                fullToast();
                return;
              }
              const it = itemFromCatalog(sheet.c, agoDay(today, addAgo), newId());
              setItems((l) => [...l, it]);
              setSheet(null);
              haptic('success');
              setToast({ msg: `${josa(it.name, '을/를')} 넣었어요. 다음은 ${dayKoFull(dueDate(it), today)}` });
            }}
          >
            추가하기
          </BottomSheet.CTA>
        }
      >
        {typeof sheet === 'object' && sheet && (
          <div className="sheet" style={{ display: 'grid', gap: 10 }}>
            <div className="ago" role="group" aria-label="마지막으로 바꾼 때">
              {AGO.map((a) => (
                <button key={a.id} type="button" aria-pressed={addAgo === a.id} onClick={() => setAddAgo(a.id)}>
                  {a.label}
                </button>
              ))}
            </div>
            <p className="hint">
              {cycleLabel(sheet.c.every, sheet.c.unit)} · {CYCLE_NOTE}. 기억이 안 나면 '오늘'로 두세요.
            </p>
          </div>
        )}
      </BottomSheet>
    </>
  );

  // ── 첫 사용 안내 ──
  if (onboarding) {
    if (onbStep === 'when') {
      return (
        <div className="app page has-cta">
          <Bar title="마지막 교체일" onBack={() => setOnbStep('pick')} />
          <div className="onb-top" style={{ paddingTop: 4 }}>
            <span className="step">2 / 2</span>
            <h1>마지막으로 언제 바꿨나요?</h1>
            <p>대강이면 충분해요. 기억이 안 나면 '오늘'로 두고, 다음에 바꿀 때 눌러 주세요.</p>
          </div>
          <ul className="when-list">
            {picked.map((id) => {
              const c = catalogById(id)!;
              const a = agos[id] ?? 'today';
              return (
                <li key={id} className="card when">
                  <div className="when-head">
                    <ZoneIcon icon={c.icon} zone={c.zone} size={36} />
                    <span style={{ flex: 1, minWidth: 0 }}>{c.name}</span>
                  </div>
                  <div className="ago" role="group" aria-label={`${c.name} 마지막으로 바꾼 때`}>
                    {AGO.map((x) => (
                      <button key={x.id} type="button" aria-pressed={a === x.id} onClick={() => setAgos((s) => ({ ...s, [id]: x.id }))}>
                        {x.label}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="note-foot">주기는 {CYCLE_NOTE}</p>
          <div className="cta">
            <Button display="block" size="xlarge" onClick={finishOnb}>
              교체 달력 만들기
            </Button>
          </div>
        </div>
      );
    }
    return (
      <div className="app page has-cta">
        <div className="onb-top">
          <CalendarDrop size={88} />
          <span className="step">1 / 2</span>
          <h1>무엇부터 챙길까요?</h1>
          <p>자주 잊는 것 3~5개만 골라도 충분해요. 바꿀 날이 되면 첫 화면 맨 위에 보여 드려요.</p>
        </div>
        <ul className="pick-grid">
          {popular.map((c) => {
            const on = picked.includes(c.id);
            return (
              <li key={c.id}>
                <button type="button" className="pick" aria-pressed={on} onClick={() => togglePick(c.id)}>
                  <ZoneIcon icon={c.icon} zone={c.zone} size={36} />
                  <b>{c.name}</b>
                  <small>
                    {zoneLabel(c.zone)} · {cycleLabel(c.every, c.unit)}
                  </small>
                  <span className="tick" aria-hidden="true">
                    <CheckMark />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="note-foot">주기는 {CYCLE_NOTE}</p>
        <div className="links">
          <button type="button" className="text-btn muted" onClick={skipOnb}>
            고르지 않고 시작하기
          </button>
        </div>
        <div className="cta">
          <Button
            display="block"
            size="xlarge"
            disabled={!picked.length}
            onClick={() => {
              setOnbStep('when');
              window.scrollTo(0, 0);
            }}
          >
            {picked.length ? `${picked.length}개 고르고 다음` : '챙길 것을 골라 주세요'}
          </Button>
        </div>
      </div>
    );
  }

  // ── 항목 자세히 ──
  if (screen.k === 'item') {
    if (!cur) {
      return (
        <div className="app page">
          <Bar title="항목" onBack={back} />
          <div className="empty-box">
            <h2>이 항목은 지워졌어요</h2>
            <Button size="large" onClick={back}>
              목록으로 돌아가기
            </Button>
          </div>
          {toastEl}
        </div>
      );
    }
    const left = daysLeft(cur, today);
    const g = groupOf(left);
    const ratio = usedRatio(cur, today);
    const cat = cur.catalogId ? catalogById(cur.catalogId) : undefined;
    const isDefault = !cat || (cat.every === cur.every && cat.unit === cur.unit);
    const avg = averageGap(cur.history);
    const total = daysBetween(cur.last, dueDate(cur));
    const nm = nameDraft?.id === cur.id ? nameDraft.v : cur.name;
    return (
      <div className="app page has-cta">
        <Bar title={cur.name} onBack={back} />
        <section className="card detail-hero" aria-label="다음 교체">
          <UseRing ratio={ratio} tone={TONE[g]} size={112}>
            <span className={`z-${cur.zone}`}>
              <ItemIcon icon={cur.icon} size={48} />
            </span>
          </UseRing>
          <p className={`big ${g}`}>{leftLine(left)}</p>
          <p className="s">
            다음 교체 {dayKoFull(dueDate(cur), today)} · {cycleLabel(cur.every, cur.unit)}
          </p>
          <div className="bar-line">
            <div className={`ubar ${g}`} role="progressbar" aria-label="주기 사용" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)}>
              <i style={{ width: `${ratio * 100}%` }} />
            </div>
            <div className="ubar-legend">
              <span>{dayKo(cur.last, false)} 바꿈</span>
              <span>
                {total}일 중 {Math.min(total, Math.max(0, daysBetween(cur.last, today)))}일 지남
              </span>
            </div>
          </div>
        </section>

        <section className="card field" aria-label="주기">
          <h2>얼마마다 바꾸나요?</h2>
          <CycleEditor every={cur.every} unit={cur.unit} onChange={(every, unit) => patchItem(cur.id, { every, unit })} />
          <p className="note-chip">{cat ? `${CYCLE_NOTE} · 목록 기준 ${cycleLabel(cat.every, cat.unit)}` : '제품 설명서 기준으로 정해 주세요'}</p>
          {!isDefault && cat && (
            <button type="button" className="text-btn" style={{ justifySelf: 'start', paddingLeft: 0 }} onClick={() => patchItem(cur.id, { every: cat.every, unit: cat.unit })}>
              보통 주기로 되돌리기
            </button>
          )}
        </section>

        <section className="card field" aria-label="마지막 교체일">
          <h2>마지막으로 바꾼 날</h2>
          <DateField
            label="마지막으로 바꾼 날"
            max={today}
            value={cur.last}
            onChange={(d) => {
              if (!d) return;
              const history = normalizeHistory([d, ...cur.history.slice(1)]);
              patchItem(cur.id, { history, last: history[0] });
            }}
          />
          <p className="hint">잘못 눌렀을 때 고쳐요. 새로 바꿨다면 아래 '오늘 교체했어요'를 눌러요.</p>
        </section>

        <section className="card field" aria-label="교체 기록">
          <h2>교체 기록 <span className="hint" style={{ display: 'inline' }}>최근 10개</span></h2>
          {avg !== null && <p className="hint avg" style={{ color: 'var(--accent-ink)', fontWeight: 700 }}>평균 {avg}일마다 바꿨어요</p>}
          <ul className="hist">
            {cur.history.map((d, i) => {
              const prev = cur.history[i + 1];
              return (
                <li key={d}>
                  <span className="d">
                    {dayKoFull(d, today)}
                    {i === 0 && <span className="latest">최근</span>}
                  </span>
                  {prev && <span className="gap">{daysBetween(prev, d)}일 만에</span>}
                  {cur.history.length > 1 && (
                    <button type="button" className="x" aria-label={`${dayKo(d, false)} 기록 지우기`} onClick={() => patchItem(cur.id, removeHistory(cur, d))}>
                      ×
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {cur.history.length < 2 && <p className="hint">한 번 더 바꾸면 몇 일 만에 바꿨는지 보여 드려요.</p>}
        </section>

        <section className="card field" style={{ padding: '16px 0' }} aria-label="이름과 메모">
          <h2 className="pad-x">이름 · 장소 · 메모</h2>
          <TextField
            variant="box"
            label="이름"
            labelOption="sustain"
            value={nm}
            maxLength={NAME_MAX}
            onChange={(e) => {
              // 바로 저장(휴대폰 뒤로 가기로 나가도 남게). 비우는 중에는 이전 이름을 둔다
              setNameDraft({ id: cur.id, v: e.target.value });
              const v = cleanName(e.target.value);
              if (v) patchItem(cur.id, { name: v });
            }}
            onBlur={() => {
              const v = cleanName(nm);
              if (v && v !== cur.name) patchItem(cur.id, { name: v });
              setNameDraft(null);
            }}
          />
          <div className="pad-x">
            <ZonePicker zone={cur.zone} onChange={(z) => patchItem(cur.id, { zone: z })} />
          </div>
          <TextField
            variant="box"
            label="메모(선택)"
            labelOption="sustain"
            placeholder="예: 필터 모델명, 산 곳"
            value={cur.memo}
            maxLength={MEMO_MAX}
            onChange={(e) => patchItem(cur.id, { memo: e.target.value.slice(0, MEMO_MAX) })}
            onBlur={() => patchItem(cur.id, { memo: cleanMemo(cur.memo) })}
          />
          <p className="hint pad-x">한 줄 글로 적어 둬요. {cur.memo.length}/{MEMO_MAX}</p>
        </section>

        <div className="links">
          <button type="button" className="text-btn danger" onClick={() => setSheet('delete')}>
            이 항목 지우기
          </button>
        </div>

        <div className="cta">
          <Button display="block" size="xlarge" onClick={() => replace(cur)}>
            오늘 교체했어요
          </Button>
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              setOtherDay('');
              setSheet('date');
            }}
          >
            다른 날 바꿨어요
          </button>
        </div>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 항목 추가(목록) ──
  if (screen.k === 'add') {
    const have = new Set(items.map((x) => x.catalogId).filter(Boolean));
    return (
      <div className="app page">
        <Bar title="항목 추가" onBack={back} />
        <p className="lead">고르면 바로 달력에 들어가요. 주기는 {CYCLE_NOTE}.</p>
        <button
          type="button"
          className="make-own"
          onClick={() => {
            setDraft({ name: '', icon: 'box', zone: zone === 'all' ? 'etc' : zone, every: 1, unit: 'month', last: today, memo: '' });
            go({ k: 'custom' });
          }}
        >
          <span className="zone-ic">
            <Plus />
          </span>
          <span className="cat-text">
            <b>직접 만들기</b>
            <span>목록에 없는 것도 이름과 주기만 정하면 돼요</span>
          </span>
          <span className="chev-r" aria-hidden="true" />
        </button>
        {ZONES.map((z) => {
          const list = CATALOG.filter((c) => c.zone === z.id);
          return (
            <section key={z.id} className="cat-group" aria-label={z.label}>
              <h2>{z.label}</h2>
              <div className="cat-list">
                {list.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="cat-row"
                    aria-label={`${c.name} 추가, ${cycleLabel(c.every, c.unit)}${have.has(c.id) ? ', 이미 있음' : ''}`}
                    onClick={() => {
                      setAddAgo('today');
                      setSheet({ k: 'addCat', c });
                    }}
                  >
                    <ZoneIcon icon={c.icon} zone={c.zone} />
                    <span className="cat-text">
                      <b>{c.name}</b>
                      <span>{cycleLabel(c.every, c.unit)}</span>
                    </span>
                    <span className={`cat-add ${have.has(c.id) ? 'has' : ''}`} aria-hidden="true">
                      {have.has(c.id) ? '하나 더' : '추가'}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
        <p className="note-foot">같은 것을 여러 개 챙길 수도 있어요(예: 가족 칫솔).</p>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 직접 만들기 ──
  if (screen.k === 'custom') {
    const name = cleanName(draft.name);
    return (
      <div className="app page has-cta">
        <Bar title="직접 만들기" onBack={back} />
        <section className="card field" style={{ padding: '16px 0' }} aria-label="이름">
          <TextField variant="box" label="이름" labelOption="sustain" placeholder="예: 전기밥솥 패킹" value={draft.name} maxLength={NAME_MAX} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
          <div className="pad-x" style={{ display: 'grid', gap: 8 }}>
            <p className="label" style={{ margin: 0 }}>그림</p>
            <div className="icon-grid" role="group" aria-label="그림 고르기">
              {ICONS.map((ic) => (
                <button key={ic} type="button" aria-pressed={draft.icon === ic} aria-label={`그림 ${ICONS.indexOf(ic) + 1}`} onClick={() => setDraft((d) => ({ ...d, icon: ic }))}>
                  <ItemIcon icon={ic} size={24} />
                </button>
              ))}
            </div>
            <p className="label" style={{ margin: '6px 0 0' }}>장소</p>
            <ZonePicker zone={draft.zone} onChange={(z) => setDraft((d) => ({ ...d, zone: z }))} />
          </div>
        </section>
        <section className="card field" aria-label="주기">
          <h2>얼마마다 바꾸나요?</h2>
          <CycleEditor every={draft.every} unit={draft.unit} onChange={(every, unit) => setDraft((d) => ({ ...d, every, unit }))} />
          <p className="note-chip">제품 설명서 기준으로 정해 주세요</p>
        </section>
        <section className="card field" aria-label="마지막 교체일">
          <h2>마지막으로 바꾼 날</h2>
          <DateField label="마지막으로 바꾼 날" max={today} value={draft.last} onChange={(v) => setDraft((d) => ({ ...d, last: v || today }))} />
        </section>
        <section className="card field" style={{ padding: '16px 0' }} aria-label="메모">
          <TextField variant="box" label="메모(선택)" labelOption="sustain" placeholder="예: 필터 모델명, 산 곳" value={draft.memo} maxLength={MEMO_MAX} onChange={(e) => setDraft((d) => ({ ...d, memo: e.target.value.slice(0, MEMO_MAX) }))} />
        </section>
        <div className="cta">
          <Button
            display="block"
            size="xlarge"
            disabled={!name}
            onClick={() => {
              if (full) return fullToast();
              const last = draft.last || today;
              const it: Item = { id: newId(), name, icon: draft.icon, zone: draft.zone, every: draft.every, unit: draft.unit, last, history: [last], memo: cleanMemo(draft.memo) };
              setItems((l) => [...l, it]);
              haptic('success');
              setStack([{ k: 'home' }]);
              window.scrollTo(0, 0);
              setToast({ msg: `${josa(it.name, '을/를')} 넣었어요. 다음은 ${dayKoFull(dueDate(it), today)}` });
            }}
          >
            {name ? `${cycleLabel(draft.every, draft.unit)} 챙기기` : '이름을 적어 주세요'}
          </Button>
        </div>
        {toastEl}
      </div>
    );
  }

  // ── 달력 ──
  if (screen.k === 'month') {
    const m = ym || monthKey(today);
    const grid = monthGrid(m);
    const entries = monthEntries(items, m, today);
    const byDay = new Map<string, MonthEntry[]>();
    for (const e of entries) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
    const shown = selDay ? entries.filter((e) => e.day === selDay) : entries;
    const [yy, mm] = m.split('-').map(Number);
    const dueN = entries.filter((e) => e.kind !== 'done').length;
    const doneN = entries.filter((e) => e.kind === 'done').length;
    const isPast = m < monthKey(today);
    const KIND = { due: '예정', overdue: '지났어요', done: '바꿨어요' };
    return (
      <div className="app page">
        <Bar title="교체 달력" onBack={back} />
        <div className="month-nav">
          <button type="button" className="icon-btn" aria-label="이전 달" onClick={() => { setYm(shiftMonth(m, -1)); setSelDay(''); }}>
            <span className="chev-l" aria-hidden="true" />
          </button>
          <h2 aria-live="polite">
            {yy}년 {mm}월
          </h2>
          <button type="button" className="icon-btn" aria-label="다음 달" disabled={m >= shiftMonth(monthKey(today), 24)} onClick={() => { setYm(shiftMonth(m, 1)); setSelDay(''); }}>
            <span className="chev-r big" aria-hidden="true" />
          </button>
        </div>
        <div className="cal">
          <div className="cal-week" aria-hidden="true">
            {['일', '월', '화', '수', '목', '금', '토'].map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="cal-days">
            {Array.from({ length: grid.lead }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {grid.days.map((d) => {
              const es = byDay.get(d) ?? [];
              const n = Number(d.slice(8));
              return (
                <button
                  key={d}
                  type="button"
                  className={`cal-day ${d === today ? 'today' : ''}`}
                  aria-pressed={selDay === d}
                  disabled={!es.length}
                  aria-label={`${dayKo(d)}${d === today ? ' 오늘' : ''}${es.length ? `, ${es.map((e) => `${e.item.name} ${e.kind === 'overdue' && daysLeft(e.item, today) === 0 ? '오늘 교체' : KIND[e.kind]}`).join(', ')}` : ''}`}
                  onClick={() => setSelDay(selDay === d ? '' : d)}
                >
                  {n}
                  <span className="cal-dots" aria-hidden="true">
                    {es.slice(0, 4).map((e, i) => (
                      <i key={i} className={e.kind} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="cal-legend" aria-hidden="true">
            <span>
              <i style={{ background: 'var(--now)' }} />
              지났어요
            </span>
            <span>
              <i style={{ background: 'var(--soon)' }} />
              바꿀 예정
            </span>
            <span>
              <i style={{ background: 'var(--ok)' }} />
              바꿨어요
            </span>
          </div>
        </div>
        <p className="month-sum" role="status">
          {selDay ? `${dayKo(selDay)} · ${shown.length}개` : isPast ? `${mm}월에 바꾼 것 ${doneN}개` : `${mm}월에 바꿀 것 ${dueN}개${doneN ? ` · 바꾼 것 ${doneN}개` : ''}`}
        </p>
        {shown.length ? (
          <ul className="mlist">
            {shown.map((e, i) => (
              <li key={`${e.item.id}${e.day}${e.kind}${i}`}>
                <button type="button" className="mrow" onClick={() => go({ k: 'item', id: e.item.id })}>
                  <span className="when-d">{e.kind === 'overdue' ? '오늘' : `${Number(e.day.slice(5, 7))}/${Number(e.day.slice(8))}`}</span>
                  <ZoneIcon icon={e.item.icon} zone={e.item.zone} size={36} />
                  <span className="nm">{e.item.name}</span>
                  <span className={`tag ${e.kind}`}>{e.kind === 'overdue' && daysLeft(e.item, today) === 0 ? '오늘' : KIND[e.kind]}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty-box">
            <CalendarDrop size={64} />
            <p>{items.length ? (isPast ? '이 달에 남긴 교체 기록이 없어요.' : '이 달에는 바꿀 게 없어요. 다음 달도 넘겨 보세요.') : '챙길 항목을 넣으면 바꿀 날이 달력에 표시돼요.'}</p>
          </div>
        )}
        <p className="note-foot">예정일은 지금 주기로 미리 셈한 날이에요. 바꾸면 그날부터 다시 세요.</p>
        {toastEl}
      </div>
    );
  }

  // ── 홈 ──
  const counts = countByGroup(items, today);
  const visible = zone === 'all' ? items : items.filter((x) => x.zone === zone);
  const groups = groupItems(visible, today);
  const first = sortByUrgency(items, today)[0];
  const zoneCount = (z: Zone) => items.filter((x) => x.zone === z).length;
  const headline = !items.length
    ? '챙길 것을 넣어 주세요'
    : counts.now
      ? `오늘 바꿀 게 ${counts.now}개 있어요`
      : counts.soon
        ? `이번 주에 ${counts.soon}개 바꿀 차례예요`
        : '모두 여유 있어요';
  const kicker = first ? `다음: ${first.name} · ${dChip(daysLeft(first, today))}` : '정수기 필터, 칫솔, 수세미…';

  const card = (it: Item) => {
    const left = daysLeft(it, today);
    const g = groupOf(left);
    return (
      <li key={it.id} className={`card item ${g} ${just === it.id ? 'just' : ''}`}>
        <button type="button" className="item-main" onClick={() => go({ k: 'item', id: it.id })} aria-label={`${it.name}, ${leftLine(left)}, ${zoneLabel(it.zone)}, ${cycleLabel(it.every, it.unit)}. 자세히 보기`}>
          <UseRing ratio={usedRatio(it, today)} tone={TONE[g]}>
            <span className={`z-${it.zone}`}>
              <ItemIcon icon={it.icon} size={24} />
            </span>
          </UseRing>
          <span className="item-text">
            <span className="item-name">{it.name}</span>
            <span className="item-sub">
              {zoneLabel(it.zone)} · {cycleLabel(it.every, it.unit)}
            </span>
          </span>
          <span className={`dchip ${g}`} aria-hidden="true">
            {dChip(left)}
          </span>
        </button>
        <div className="item-foot">
          <span className="item-next">{left <= 0 ? `${dayKo(it.last, false)}에 바꿨어요` : `다음 ${dayKoFull(dueDate(it), today)}`}</span>
          <button type="button" className={`done-btn ${g === 'now' ? 'primary' : ''}`} onClick={() => replace(it)} aria-label={`${it.name} 오늘 교체했어요`}>
            <CheckMark />
            교체했어요
          </button>
        </div>
      </li>
    );
  };

  return (
    <div className="app page">
      <header className="top">
        <h1>우리집 교체 달력</h1>
        <button type="button" className="icon-btn" aria-label="주기와 저장 안내" onClick={() => setSheet('about')} style={{ color: 'var(--sub2)', fontWeight: 800 }}>
          ?
        </button>
      </header>

      {items.length ? (
        <>
          <section className="card hero" aria-label="요약">
            <div>
              <p className="hero-kicker">{kicker}</p>
              <p className="hero-line">{headline}</p>
            </div>
            <CalendarDrop size={56} />
            <div className="stats">
              <div className="stat now">
                <span>오늘</span>
                <b>{counts.now}</b>
              </div>
              <div className="stat soon">
                <span>7일 안</span>
                <b>{counts.soon}</b>
              </div>
              <div className="stat ok">
                <span>여유</span>
                <b>{counts.ok}</b>
              </div>
            </div>
          </section>
          <div className="quick">
            <button type="button" onClick={() => { setYm(monthKey(today)); setSelDay(''); go({ k: 'month' }); }}>
              <CalIcon />
              이번 달 보기
            </button>
            <button type="button" onClick={() => { setShareNote(''); setSheet('share'); }}>
              <ShareIcon />
              가족에게 보내기
            </button>
          </div>
          <div className="zones" role="group" aria-label="장소로 보기">
            <button type="button" aria-pressed={zone === 'all'} onClick={() => setZone('all')}>
              전체<small>{items.length}</small>
            </button>
            {ZONES.map((z) => (
              <button key={z.id} type="button" aria-pressed={zone === z.id} onClick={() => setZone(z.id)}>
                {z.label}
                <small>{zoneCount(z.id)}</small>
              </button>
            ))}
          </div>
          {visible.length ? (
            (['now', 'soon', 'ok'] as Group[]).map((g) =>
              groups[g].length ? (
                <section key={g} aria-label={GROUP_LABEL[g]}>
                  <h2 className={`sec-head ${g}`}>
                    <i className="dot" aria-hidden="true" />
                    {GROUP_LABEL[g]} <span>{groups[g].length}</span>
                  </h2>
                  <ul className="items">{groups[g].map(card)}</ul>
                </section>
              ) : null,
            )
          ) : (
            <div className="empty-box">
              <h2>{zone !== 'all' && zoneLabel(zone)}에는 아직 챙기는 게 없어요</h2>
              <p>목록에서 고르거나 직접 만들 수 있어요.</p>
              <Button size="large" variant="weak" className="weak-btn" onClick={() => go({ k: 'add' })}>
                {zone !== 'all' && zoneLabel(zone)} 항목 추가하기
              </Button>
            </div>
          )}
          <div className="add-row">
            <Button display="block" size="large" variant="weak" className="weak-btn" onClick={() => go({ k: 'add' })}>
              항목 추가하기
            </Button>
          </div>
        </>
      ) : (
        <div className="empty-box" style={{ marginTop: 12 }}>
          <CalendarDrop size={96} />
          <h2>아직 챙기는 게 없어요</h2>
          <p>정수기 필터나 칫솔처럼 자주 잊는 것을 넣으면, 바꿀 날이 다가올 때 첫 화면 맨 위에 보여 드려요.</p>
          <Button size="large" onClick={() => go({ k: 'add' })}>
            첫 항목 추가하기
          </Button>
        </div>
      )}
      <p className="note-foot">주기는 {CYCLE_NOTE} · 기록은 이 기기에만 저장돼요</p>
      {sheets}
      {toastEl}
    </div>
  );
}

