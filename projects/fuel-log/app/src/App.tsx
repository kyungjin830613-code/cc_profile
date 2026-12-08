import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { CarIcon, ChevDown, CloseIcon, ListIcon, PlusIcon, PumpArt, WrenchIcon } from './Art';
import { dateText, monthKey, monthName, shiftMonth, todayKst } from './lib/dates';
import { exampleEntries, exampleMaint } from './lib/examples';
import { FUELS, FUEL_INFO, LIMITS, analyze, blankForm, check, cleanMemo, forecast, monthly, priceTrend, stats, toForm, unitOf, type Entry, type Form, type Fuel, type Row } from './lib/fuel';
import { EVERY_MAX, KIND_MAX, MAINT_MAX, MAINT_PRESETS, dueText, dues, type Maint } from './lib/maint';
import { commas, eff1, josa, km, parseNum, perKmWon, qty2, roundTo, tidy, unitWon, won } from './lib/num';
import { APP_TITLE, DISCLAIMER, exportCsv, monthSummary } from './lib/share';
import { BACKUP_KEY, CAR_NAME_MAX, MAX_CARS, STORE_KEY, addCar, cleanCarName, emptyData, removeCar, restore, serialize, upsertEntry, type Car, type Data } from './lib/store';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareText as sendText } from './lib/toss';

type Screen = 'home' | 'entry' | 'log' | 'maint';
type Sheet = null | { k: 'cars' } | { k: 'car'; id: string | null } | { k: 'delCar'; id: string } | { k: 'share' } | { k: 'export' } | { k: 'about' } | { k: 'maint' };
type Toast = { msg: string; undo?: Data };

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
    const accent = dark ? '#ffa56b' : '#b84612';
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

function Bar({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  return (
    <header className="bar">
      <button type="button" className="icon-btn" aria-label="뒤로" onClick={onBack}>
        <span className="chev-l" aria-hidden="true" />
      </button>
      <h1>{title}</h1>
      {right}
    </header>
  );
}

/** 지금 한국 날짜(누를 때마다 새로) */
const nowMs = () => Date.now();
const nowDay = () => todayKst(nowMs());
const cut = (s: string, max: number) => Array.from(s).slice(0, max).join('');
/** 숫자 칸: 숫자·쉼표·점·한글 단위(만·천)만 받는다 */
const numOnly = (s: string, max = 12) => cut(s.replace(/[^\d.,０-９．，만천억백\s]/g, ''), max);
/** 막대 위 짧은 돈 글: 12만, 8.4만, 9,500 */
const shortWon = (n: number) => (n >= 10000 ? `${commas(roundTo(n / 10000, n >= 100000 ? 0 : 1))}만` : commas(Math.round(n)));

const STATUS_TEXT: Record<Row['status'], string> = {
  start: '출발점: 다음 가득 주유부터 연비가 나와요',
  seg: '',
  wait: '부분 주유: 다음 가득 주유 때 함께 계산해요',
  before: '첫 가득 주유 전이라 연비에서 빠져요',
  broken: '',
};
const WHY_TEXT = { dist: '주행거리를 확인해 주세요. 이번 구간은 연비에서 빠져요', missed: '기록 못 한 주유가 있어 이번 구간은 연비에서 빠져요', unit: '연료 단위(L·kWh)가 바뀌어 이번 구간은 연비에서 빠져요' };
const ISSUE_TEXT = { down: '앞 기록보다 주행거리가 줄었어요', same: '앞 기록과 주행거리가 같아요', jump: '앞 기록보다 5,000km 넘게 늘었어요' };

type MaintForm = { kind: string; km: string; date: string; every: string; memo: string };

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [stack, setStack] = useState<Screen[]>(['home']);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [form, setForm] = useState<Form | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shareMonth, setShareMonth] = useState<'this' | 'prev'>('this');
  const [carForm, setCarForm] = useState<{ name: string; fuel: Fuel }>({ name: '', fuel: 'gas' });
  const [mForm, setMForm] = useState<MaintForm | null>(null);
  const [mTried, setMTried] = useState(false);
  const saving = useRef(false);
  const screen = stack[stack.length - 1];
  const today = todayKst(now);
  const thisYear = Number(today.slice(0, 4));

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      const r = restore(raw);
      // 읽지 못한(또는 옛 형식) 원본은 덮어쓰기 전에 따로 보관한다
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

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  // 앱으로 돌아오면 '오늘'을 새로
  useEffect(() => {
    const on = () => document.visibilityState === 'visible' && setNow(Date.now());
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  const go = (s: Screen) => {
    setStack((st) => [...st, s]);
    setNow(nowMs());
    setToast(null);
    window.scrollTo(0, 0);
  };
  const back = () => {
    setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
    window.scrollTo(0, 0);
  };

  useBackNav(!!sheet || stack.length > 1, () => {
    if (sheet) {
      setSheet(null);
      return stack.length > 1;
    }
    back();
    return stack.length > 2;
  });

  const car: Car | null = data.cars.find((c) => c.id === data.cur) ?? null;
  const carEntries = useMemo(() => (car ? data.entries.filter((e) => e.car === car.id) : []), [data.entries, car]);
  const an = useMemo(() => analyze(carEntries), [carEntries]);
  const qUnit = car ? unitOf(car.fuel) : 'L';
  const st = useMemo(() => stats(an.segs, qUnit), [an, qUnit]);
  const carMaint = car ? data.maint.filter((m) => m.car === car.id) : [];
  const due = dues(carMaint, an.lastOdo);
  const lastEntry = an.rows.length ? an.rows[an.rows.length - 1].e : null;
  const lastUnit = [...an.rows].reverse().find((r) => unitOf(r.e.fuel) === qUnit && r.e.unit > 0)?.e.unit ?? null;

  const undo = () => {
    if (toast?.undo) {
      haptic('tickWeak');
      setData(toast.undo);
    }
    setToast(null);
  };

  // ── 차 ──
  const startCar = (name: string, fuel: Fuel) => {
    haptic('success');
    setData((d) => (d.cars.length ? d : addCar(d, name || '우리 차', fuel)));
  };
  const startExample = () => {
    haptic('success');
    setData((d) => {
      if (d.cars.length) return d;
      const d1 = addCar(d, '우리 차', 'gas');
      const id = d1.cur!;
      const list = exampleEntries(id, nowDay(), d1.seq + 1);
      const m = exampleMaint(id, nowDay(), `m${d1.seq + list.length + 1}`);
      return { ...d1, entries: list, maint: [m], seq: d1.seq + list.length + 1 };
    });
    setToast({ msg: '예시 기록을 넣었어요. 차 이름을 눌러 지울 수 있어요' });
  };
  const openCarEdit = (id: string | null) => {
    const c = id ? data.cars.find((x) => x.id === id) : null;
    setCarForm({ name: c?.name ?? '', fuel: c?.fuel ?? 'gas' });
    setSheet({ k: 'car', id });
  };
  const saveCar = (id: string | null) => {
    const name = cleanCarName(carForm.name).trim();
    if (id) setData((d) => ({ ...d, cars: d.cars.map((c) => (c.id === id ? { ...c, name: name || c.name, fuel: carForm.fuel } : c)) }));
    else {
      if (data.cars.length >= MAX_CARS) return;
      setData((d) => addCar(d, name, carForm.fuel));
    }
    haptic('tickWeak');
    setSheet(null);
    setToast({ msg: id ? '차 정보를 바꿨어요' : `${name || '새 차'}${josa(name || '새 차', '을', '를')} 더했어요` });
  };
  const deleteCar = (id: string) => {
    const before = data;
    const c = data.cars.find((x) => x.id === id);
    haptic('tickMedium');
    setData((d) => removeCar(d, id));
    setSheet(null);
    setStack(['home']);
    setToast({ msg: `${c?.name ?? '차'}와 기록을 지웠어요`, undo: before });
  };
  const pickCar = (id: string) => {
    haptic('tickWeak');
    setData((d) => ({ ...d, cur: id }));
    setSheet(null);
  };

  // ── 주유 기록 ──
  const openEntry = (e: Entry | null) => {
    if (!car) return;
    setForm(e ? toForm(e) : { ...blankForm(car.fuel, nowDay()), mode: lastEntry && lastEntry.odo === null ? 'trip' : 'odo' });
    setEditId(e?.id ?? null);
    setTried(false);
    saving.current = false;
    go('entry');
  };
  const others = carEntries.filter((e) => e.id !== editId);
  const editing = editId ? carEntries.find((e) => e.id === editId) ?? null : null;
  const chk = form && car ? check(form, others, { id: editId ?? `e${data.seq + 1}`, car: car.id, n: editing?.n ?? data.seq + 1, today }) : null;
  const setF = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));

  const saveEntry = () => {
    if (!chk || !car || saving.current) return;
    setTried(true);
    if (!chk.entry) {
      haptic('error');
      window.setTimeout(() => document.querySelector('.field.bad, .err-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }
    saving.current = true;
    const isNew = !editId;
    const n = isNew ? data.seq + 1 : chk.entry.n;
    const saved: Entry = { ...chk.entry, id: isNew ? `e${n}` : chk.entry.id, n };
    setData((d) => upsertEntry(d, saved));
    haptic('success');
    // 이번에 연비가 나왔는지 알려 준다
    const row = analyze([...others, saved]).rows.find((r) => r.e.id === saved.id);
    setStack(['home']);
    window.scrollTo(0, 0);
    setForm(null);
    setToast({ msg: row?.seg ? `저장했어요. 이번 구간 연비 ${eff1(row.seg.eff)}km/${row.seg.unit}` : isNew ? '저장했어요' : '고쳤어요' });
  };
  const deleteEntry = () => {
    if (!editId) return;
    const before = data;
    const id = editId;
    haptic('tickMedium');
    setData((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== id) }));
    setStack((s) => s.slice(0, -1));
    setForm(null);
    setToast({ msg: '기록을 지웠어요', undo: before });
  };

  // ── 정비 메모 ──
  const openMaint = () => {
    setMForm({ kind: '엔진오일', km: an.lastOdo !== null ? commas(Math.round(an.lastOdo)) : '', date: nowDay(), every: '10,000', memo: '' });
    setMTried(false);
    setSheet({ k: 'maint' });
  };
  const mCheck = (() => {
    if (!mForm) return null;
    const errors: Partial<Record<'kind' | 'km' | 'every' | 'date', string>> = {};
    const kind = cut(mForm.kind.replace(/[\r\n\t]+/g, ' '), KIND_MAX).trim();
    if (!kind) errors.kind = '무엇을 바꿨는지 골라 주세요';
    const k = parseNum(mForm.km);
    if (k === null || k < 0 || k > LIMITS.odo) errors.km = '바꾼 때의 누적 주행거리를 넣어 주세요';
    const ev = mForm.every.trim() ? parseNum(mForm.every) : null;
    if (mForm.every.trim() && (ev === null || ev <= 0 || ev > EVERY_MAX)) errors.every = `1~${commas(EVERY_MAX)}km로 넣어 주세요`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(mForm.date) || mForm.date > today) errors.date = '오늘이나 지난 날짜를 골라 주세요';
    return { errors, ok: !Object.keys(errors).length, kind, km: k ?? 0, every: ev };
  })();
  const saveMaint = () => {
    if (!mCheck || !car || !mForm) return;
    setMTried(true);
    if (!mCheck.ok) return;
    if (data.maint.length >= MAINT_MAX) {
      setToast({ msg: `정비 메모는 ${MAINT_MAX}개까지예요. 지난 것을 지워 주세요` });
      return;
    }
    const { kind, km: kmv, every } = mCheck;
    const date = mForm.date;
    const memo = cleanMemo(mForm.memo);
    setData((d) => {
      const n = d.seq + 1;
      const m: Maint = { id: `m${n}`, car: car.id, kind, km: kmv, date, every, memo };
      return { ...d, seq: n, maint: [...d.maint, m] };
    });
    haptic('success');
    setSheet(null);
    setMForm(null);
    setToast({ msg: '정비 메모를 남겼어요' });
  };
  const deleteMaint = (id: string) => {
    const before = data;
    haptic('tickWeak');
    setData((d) => ({ ...d, maint: d.maint.filter((m) => m.id !== id) }));
    setToast({ msg: '정비 메모를 지웠어요', undo: before });
  };

  // ── 공유·내보내기 ──
  const monthOfShare = shareMonth === 'this' ? monthKey(today) : shiftMonth(monthKey(today), -1);
  const doShare = async (copyOnly: boolean) => {
    if (!car || busy) return;
    setBusy(true);
    const link = copyOnly ? '' : await appLink();
    const text = monthSummary(car, carEntries, monthOfShare, thisYear, link);
    let r: 'shared' | 'copied' | 'failed';
    if (copyOnly) r = await copy(text);
    else r = await sendText(text);
    setBusy(false);
    if (r !== 'failed') haptic('success');
    setSheet(null);
    setToast({ msg: r === 'shared' ? '공유창을 열었어요' : r === 'copied' ? '요약 글을 복사했어요' : '보내지 못했어요. 글을 길게 눌러 복사해 주세요' });
  };
  const doExport = async () => {
    if (!car) return;
    const r = await copy(exportCsv(car, carEntries));
    if (r !== 'failed') haptic('success');
    setSheet(null);
    setToast({ msg: r === 'copied' ? '기록을 복사했어요. 메모장·표 프로그램에 붙여 넣어 보세요' : '복사하지 못했어요. 글을 길게 눌러 복사해 주세요' });
  };

  const setPlan = (v: string) => setData((d) => ({ ...d, plan: numOnly(v, 7) }));

  if (!loaded) return <div className="app page boot" aria-busy="true" />;

  const toastEl = toast && (
    <div className="toast" role="status">
      <span>{toast.msg}</span>
      {toast.undo && (
        <button type="button" className="toast-undo" onClick={undo}>
          되돌리기
        </button>
      )}
    </div>
  );

  // ── 시트들 ──
  const carsSheet = (
    <BottomSheet open={sheet?.k === 'cars'} onClose={() => setSheet(null)} header={<BottomSheet.Header>내 차</BottomSheet.Header>}>
      {sheet?.k === 'cars' && (
        <div className="sheet">
          <ul className="car-list">
            {data.cars.map((c) => (
              <li key={c.id} className={c.id === data.cur ? 'on' : ''}>
                <button type="button" className="car-pick" aria-pressed={c.id === data.cur} onClick={() => pickCar(c.id)}>
                  <CarIcon />
                  <b>{c.name}</b>
                  <span>
                    {FUEL_INFO[c.fuel].name} · 기록 {data.entries.filter((e) => e.car === c.id).length}개
                  </span>
                </button>
                <button type="button" className="text-btn" aria-label={`${c.name} 고치기`} onClick={() => openCarEdit(c.id)}>
                  고치기
                </button>
              </li>
            ))}
          </ul>
          {data.cars.length < MAX_CARS ? (
            <button type="button" className="add-btn" onClick={() => openCarEdit(null)}>
              <PlusIcon />차 더하기
            </button>
          ) : (
            <p className="hint">차는 {MAX_CARS}대까지 기록할 수 있어요.</p>
          )}
        </div>
      )}
    </BottomSheet>
  );

  const carSheet = sheet?.k === 'car' && (
    <BottomSheet
      open
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>{sheet.id ? '차 정보 고치기' : '차 더하기'}</BottomSheet.Header>}
      cta={<BottomSheet.CTA onClick={() => saveCar(sheet.id)}>{sheet.id ? '바꾸기' : '더하기'}</BottomSheet.CTA>}
    >
      <div className="sheet">
        <CarFields value={carForm} onChange={setCarForm} />
        {sheet.id && (
          <button type="button" className="text-btn danger" onClick={() => setSheet({ k: 'delCar', id: sheet.id! })}>
            이 차와 기록 지우기
          </button>
        )}
      </div>
    </BottomSheet>
  );

  const delCar = sheet?.k === 'delCar' ? data.cars.find((c) => c.id === sheet.id) : null;
  const delCarSheet = (
    <BottomSheet
      open={!!delCar}
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>{delCar ? `${delCar.name}${josa(delCar.name, '을', '를')} 지울까요?` : ''}</BottomSheet.Header>}
      cta={<BottomSheet.CTA onClick={() => delCar && deleteCar(delCar.id)}>지우기</BottomSheet.CTA>}
    >
      {delCar && (
        <div className="sheet">
          <p>
            주유 기록 {data.entries.filter((e) => e.car === delCar.id).length}개와 정비 메모 {data.maint.filter((m) => m.car === delCar.id).length}개도 함께 지워요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.
          </p>
        </div>
      )}
    </BottomSheet>
  );

  const shareSheet = sheet?.k === 'share' && car && (
    <BottomSheet
      open
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>달 요약 보내기</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={busy} onClick={() => doShare(false)}>
          공유하기
        </BottomSheet.CTA>
      }
    >
      <div className="sheet">
        <div className="seg">
          <SegmentedControl value={shareMonth} onChange={(v) => setShareMonth(v as 'this' | 'prev')}>
            <SegmentedControl.Item value="this">{`이번 달(${monthName(monthKey(today))})`}</SegmentedControl.Item>
            <SegmentedControl.Item value="prev">{`지난달(${monthName(shiftMonth(monthKey(today), -1))})`}</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        <pre className="share-preview" tabIndex={0} aria-label="보낼 글 미리 보기">
          {monthSummary(car, carEntries, monthOfShare, thisYear)}
        </pre>
        <button type="button" className="text-btn" onClick={() => doShare(true)}>
          글만 복사하기
        </button>
      </div>
    </BottomSheet>
  );

  const exportSheet = sheet?.k === 'export' && car && (
    <BottomSheet open onClose={() => setSheet(null)} header={<BottomSheet.Header>기록을 글로 복사</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={doExport}>복사하기</BottomSheet.CTA>}>
      <div className="sheet">
        <p className="hint">쉼표로 나눈 표(CSV) 모양이에요. 메모장에 붙여 두거나 표 프로그램에 붙여 넣으면 칸이 나뉘어요.</p>
        <pre className="share-preview csv" tabIndex={0} aria-label="복사할 글 미리 보기">
          {exportCsv(car, carEntries)}
        </pre>
      </div>
    </BottomSheet>
  );

  const aboutSheet = (
    <BottomSheet open={sheet?.k === 'about'} onClose={() => setSheet(null)} header={<BottomSheet.Header>이렇게 계산해요</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => setSheet(null)}>알겠어요</BottomSheet.CTA>}>
      {sheet?.k === 'about' && (
        <div className="sheet">
          <ul className="about-list">
            <li>
              <b>가득 → 가득</b>: 가득 채운 날을 출발점으로, 다음에 가득 채울 때까지 달린 거리 ÷ 그사이 넣은 연료(마지막 가득 포함)로 연비를 내요.
            </li>
            <li>부분 주유는 따로 계산하지 않고 다음 가득 주유 때 함께 더해요. 그래서 '가득'인지 '부분'인지 꼭 골라 주세요.</li>
            <li>평균 연비는 전체 거리 ÷ 전체 연료예요. 1km당 비용은 연비가 나온 구간에 낸 돈 ÷ 그 거리예요.</li>
            <li>주행거리가 줄었거나, 기록 못 한 주유가 있거나, 연료 단위가 바뀐 구간은 연비에서 빼요.</li>
            <li>유가는 직접 넣은 값만 써요. 차·운전 습관·날씨에 따라 실제와 다를 수 있어요.</li>
            <li>기록은 이 휴대폰에만 저장돼요. 서버로 보내지 않아요.</li>
          </ul>
        </div>
      )}
    </BottomSheet>
  );

  const mErr = mTried ? mCheck?.errors ?? {} : {};
  const maintSheet = sheet?.k === 'maint' && mForm && (
    <BottomSheet open onClose={() => setSheet(null)} header={<BottomSheet.Header>정비 메모 남기기</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={saveMaint}>남기기</BottomSheet.CTA>}>
      <div className="sheet">
        <p className="field-label" id="kind-label">
          무엇을 바꿨나요?
        </p>
        <div className="chips" role="radiogroup" aria-labelledby="kind-label">
          {MAINT_PRESETS.map((p) => (
            <button key={p.kind} type="button" role="radio" aria-checked={mForm.kind === p.kind} className={`chip-btn ${mForm.kind === p.kind ? 'on' : ''}`} onClick={() => setMForm({ ...mForm, kind: p.kind, every: p.every ? commas(p.every) : mForm.kind === '엔진오일' ? '' : mForm.every })}>
              {p.kind}
            </button>
          ))}
        </div>
        <label className={`field ${mErr.kind ? 'bad' : ''}`}>
          <span className="field-name">직접 쓰기(10자)</span>
          <span className="in-wrap text">
            <input value={mForm.kind} maxLength={KIND_MAX * 2} placeholder="예: 냉각수" onChange={(e) => setMForm({ ...mForm, kind: cut(e.target.value, KIND_MAX) })} />
          </span>
          {mErr.kind && <span className="err">{mErr.kind}</span>}
        </label>
        <div className="fields">
          <NumField label="바꾼 때 주행거리" value={mForm.km} unit="km" error={mErr.km} onChange={(v) => setMForm({ ...mForm, km: numOnly(v) })} onBlur={() => setMForm({ ...mForm, km: tidy(mForm.km, 0) })} />
          <NumField label="교체 주기(선택)" value={mForm.every} unit="km" error={mErr.every} onChange={(v) => setMForm({ ...mForm, every: numOnly(v, 8) })} onBlur={() => setMForm({ ...mForm, every: tidy(mForm.every, 0) })} />
        </div>
        <p className="hint">교체 주기는 차 설명서 기준으로 넣어 주세요. 넣으면 다음 교체 km를 앱 안에서 보여 드려요(알림은 없어요).</p>
        <label className={`field ${mErr.date ? 'bad' : ''}`}>
          <span className="field-name">날짜</span>
          <span className="in-wrap text">
            <input type="date" value={mForm.date} max={today} onChange={(e) => setMForm({ ...mForm, date: e.target.value })} />
          </span>
          {mErr.date && <span className="err">{mErr.date}</span>}
        </label>
        <label className="field">
          <span className="field-name">메모(선택)</span>
          <span className="in-wrap text">
            <input value={mForm.memo} placeholder="예: 와이퍼 고무만" onChange={(e) => setMForm({ ...mForm, memo: cleanMemo(e.target.value) })} />
          </span>
        </label>
      </div>
    </BottomSheet>
  );

  const sheets = (
    <>
      {carsSheet}
      {carSheet}
      {delCarSheet}
      {shareSheet}
      {exportSheet}
      {aboutSheet}
      {maintSheet}
    </>
  );

  // ── 첫 화면(차 없음) ──
  if (!car) {
    return (
      <div className="app page">
        <section className="intro">
          <PumpArt />
          <p className="intro-title">주유할 때 적으면 진짜 연비가 보여요</p>
          <p>가득 → 가득 방식으로 연비를 계산하고, 이번 달 주유비와 1km당 비용을 보여 드려요.</p>
        </section>
        <section className="card">
          <h2>어떤 차를 기록할까요?</h2>
          <CarFields value={carForm} onChange={setCarForm} />
          <Button size="large" display="block" onClick={() => startCar(cleanCarName(carForm.name).trim(), carForm.fuel)}>
            시작하기
          </Button>
        </section>
        <div className="links">
          <button type="button" className="text-btn" onClick={startExample}>
            예시 기록으로 둘러보기
          </button>
          <button type="button" className="text-btn" onClick={() => setSheet({ k: 'about' })}>
            어떻게 계산하나요?
          </button>
        </div>
        <p className="foot">{APP_TITLE} · 로그인 없이 이 휴대폰에만 저장돼요.</p>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 기록 넣기·고치기 ──
  if (screen === 'entry' && form && chk) {
    const u = unitOf(form.fuel);
    const t = chk.trio;
    const show = (k: 'qty' | 'cost' | 'unit') => t.errors[k] || undefined;
    const distErr = chk.errors.dist && (tried || (form.mode === 'odo' ? form.odo : form.trip).trim()) ? chk.errors.dist : undefined;
    const autoLine = t.auto === 'cost' ? `금액 ${won(t.cost!)}` : t.auto === 'qty' ? `주유량 ${qty2(t.qty!)}${u}` : t.auto === 'unit' ? `단가 ${unitWon(t.unit!)}/${u}` : '';
    return (
      <div className={`app page has-cta ${typing ? 'typing' : ''}`} onFocusCapture={(e) => e.target instanceof HTMLInputElement && e.target.type !== 'date' && setTyping(true)} onBlurCapture={(e) => e.target instanceof HTMLInputElement && setTyping(false)}>
        <Bar title={editId ? '기록 고치기' : '주유 기록'} onBack={back} right={<span className="bar-car">{car.name}</span>} />
        <section className="card form">
          <label className={`field ${chk.errors.date ? 'bad' : ''}`}>
            <span className="field-name">날짜</span>
            <span className="in-wrap text">
              <input type="date" value={form.date} max={today} onChange={(e) => setF({ date: e.target.value })} aria-label="주유한 날짜" />
              <em className="date-text" aria-hidden="true">
                {chk.errors.date ? '' : dateText(form.date, thisYear).replace(/^\d+월 \d+일 /, '')}
              </em>
            </span>
            {chk.errors.date && <span className="err">{chk.errors.date}</span>}
          </label>

          <div className="seg">
            <SegmentedControl value={form.mode} onChange={(v) => setF({ mode: v as Form['mode'] })}>
              <SegmentedControl.Item value="odo">누적 주행거리</SegmentedControl.Item>
              <SegmentedControl.Item value="trip">지난 주유 후</SegmentedControl.Item>
            </SegmentedControl>
          </div>
          {form.mode === 'odo' ? (
            <NumField label="계기판 누적 주행거리" value={form.odo} unit="km" error={distErr} onChange={(v) => setF({ odo: numOnly(v) })} onBlur={() => setF({ odo: tidy(form.odo, 1) })} />
          ) : (
            <NumField label="지난 주유 후 달린 거리" value={form.trip} unit="km" error={distErr} onChange={(v) => setF({ trip: numOnly(v, 8) })} onBlur={() => setF({ trip: tidy(form.trip, 1) })} />
          )}
          <p className="hint">{chk.prevOdo !== null ? `앞 기록: ${km(chk.prevOdo)}` : form.mode === 'odo' ? '계기판의 총 주행거리(ODO)를 넣어요' : '트립 거리계를 주유 때마다 0으로 돌려 두면 편해요'}</p>
          {chk.warns.map((w) => (
            <p key={w} className="notice">
              {w}
            </p>
          ))}
        </section>

        <section className="card form">
          <p className="field-label" id="fuel-label">
            연료
          </p>
          <div className="fuel-pick" role="radiogroup" aria-labelledby="fuel-label">
            {FUELS.map((f) => (
              <button key={f} type="button" role="radio" aria-checked={form.fuel === f} className={form.fuel === f ? 'on' : ''} onClick={() => setF({ fuel: f })}>
                {FUEL_INFO[f].name}
              </button>
            ))}
          </div>
          <p className="hint">셋 중 두 가지만 넣으면 나머지를 계산해요.</p>
          <div className="fields three">
            <NumField label={`주유량(${u})`} value={form.qty} unit={u} error={show('qty')} auto={t.auto === 'qty'} onChange={(v) => setF({ qty: numOnly(v, 8) })} onBlur={() => setF({ qty: tidy(form.qty, 2) })} />
            <NumField label="금액" value={form.cost} unit="원" error={show('cost')} auto={t.auto === 'cost'} onChange={(v) => setF({ cost: numOnly(v) })} onBlur={() => setF({ cost: tidy(form.cost, 0) })} />
            <NumField label={`단가(원/${u})`} value={form.unit} unit="원" error={show('unit')} auto={t.auto === 'unit'} onChange={(v) => setF({ unit: numOnly(v, 8) })} onBlur={() => setF({ unit: tidy(form.unit, 1) })} />
          </div>
          {autoLine && (
            <p className="auto-line" role="status">
              → {autoLine} (자동 계산)
            </p>
          )}
          {lastUnit !== null && !form.unit.trim() && unitOf(form.fuel) === qUnit && t.auto !== 'unit' && (
            <div className="chips">
              <button type="button" className="chip-btn" onClick={() => setF({ unit: commas(lastUnit) })}>
                지난 단가 {unitWon(lastUnit)} 넣기
              </button>
            </div>
          )}
          {chk.errors.trio && <p className="err err-box">{chk.errors.trio}</p>}
          {tried && chk.errors.need && <p className="err err-box">{chk.errors.need}</p>}

          <p className="field-label" id="full-label">
            얼마나 넣었나요?
          </p>
          <div className="kind-pick" role="radiogroup" aria-labelledby="full-label">
            <button type="button" role="radio" aria-checked={form.full} className={form.full ? 'on' : ''} onClick={() => setF({ full: true })}>
              가득 채웠어요
            </button>
            <button type="button" role="radio" aria-checked={!form.full} className={!form.full ? 'on' : ''} onClick={() => setF({ full: false })}>
              조금만(부분)
            </button>
          </div>
          {!form.full && <p className="hint">부분 주유는 다음 가득 주유 때 함께 계산해요.</p>}
          {others.length > 0 && (
            <label className="check-row">
              <input type="checkbox" checked={form.missed} onChange={(e) => setF({ missed: e.target.checked })} />
              <span>지난 주유를 기록하지 못했어요</span>
            </label>
          )}
          {form.missed && <p className="hint">이번 구간은 연비에서 빼고, 다음 가득 주유부터 다시 계산해요.</p>}
          <label className="field">
            <span className="field-name">메모(선택, 40자)</span>
            <span className="in-wrap text">
              <input value={form.memo} placeholder="예: 고속도로 위주" enterKeyHint="done" onChange={(e) => setF({ memo: cleanMemo(e.target.value) })} />
            </span>
          </label>
        </section>
        {editId && (
          <div className="links">
            <button type="button" className="text-btn danger" onClick={deleteEntry}>
              이 기록 지우기
            </button>
          </div>
        )}
        {!typing && (
          <div className="cta-bar">
            <Button size="xlarge" display="block" onClick={saveEntry}>
              {editId ? '고치기' : '저장하기'}
            </Button>
          </div>
        )}
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 전체 기록 ──
  if (screen === 'log') {
    const rows = [...an.rows].reverse();
    const months: { key: string; rows: Row[] }[] = [];
    for (const r of rows) {
      const k = monthKey(r.e.date);
      if (months[months.length - 1]?.key !== k) months.push({ key: k, rows: [] });
      months[months.length - 1].rows.push(r);
    }
    return (
      <div className="app page">
        <Bar title={`${car.name} 주유 기록`} onBack={back} />
        {!rows.length ? (
          <section className="empty">
            <PumpArt size={100} />
            <p className="empty-title">아직 기록이 없어요</p>
            <p>주유한 날 '주유 기록하기'를 누르면 여기에 쌓여요.</p>
          </section>
        ) : (
          <>
            <p className="hint pad-x">눌러서 고치거나 지울 수 있어요.</p>
            {months.map((m) => (
              <section key={m.key} className="month-group" aria-label={`${monthName(m.key, thisYear)} 기록`}>
                <h2 className="month-head">
                  <span>{monthName(m.key, thisYear)}</span>
                  <b>{won(m.rows.reduce((a, r) => a + r.e.cost, 0))}</b>
                </h2>
                <ul className="rec-list">
                  {m.rows.map((r) => (
                    <EntryRow key={r.e.id} r={r} thisYear={thisYear} onOpen={() => openEntry(r.e)} />
                  ))}
                </ul>
              </section>
            ))}
            <div className="links">
              <button type="button" className="text-btn" onClick={() => setSheet({ k: 'export' })}>
                기록을 글로 복사(표)
              </button>
            </div>
          </>
        )}
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 정비 메모 ──
  if (screen === 'maint') {
    const list = [...carMaint].sort((a, b) => b.km - a.km || (b.date > a.date ? 1 : -1));
    return (
      <div className="app page has-cta">
        <Bar title="정비 메모" onBack={back} />
        <p className="hint pad-x">
          {an.lastOdo !== null ? `지금 주행거리(마지막 주유 기록): ${km(an.lastOdo)}` : '주유 기록에 누적 주행거리를 넣으면 남은 거리를 계산해요.'}
        </p>
        {due.length > 0 && (
          <section className="card">
            <h2>다음 교체</h2>
            <ul className="due-list">
              {due.map((d) => (
                <li key={d.m.id} className={d.state}>
                  <span className={`dot ${d.state}`} aria-hidden="true" />
                  <span>{dueText(d)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!list.length ? (
          <section className="empty">
            <p className="empty-title">정비 메모가 없어요</p>
            <p>엔진오일 등을 바꾼 날 주행거리와 교체 주기를 적어 두면, 다음 교체까지 남은 거리를 보여 드려요.</p>
          </section>
        ) : (
          <ul className="rec-list">
            {list.map((m) => (
              <li key={m.id} className="rec">
                <div className="rec-main static">
                  <span className="rec-when">{dateText(m.date, thisYear)}</span>
                  <b className="rec-title">
                    {m.kind} · {km(m.km)}
                  </b>
                  <span className="rec-names">
                    {m.every ? `주기 ${km(m.every)} → 다음 ${km(m.km + m.every)}` : '주기 없음'}
                    {m.memo ? ` · ${m.memo}` : ''}
                  </span>
                </div>
                <button type="button" className="icon-btn rec-del" aria-label={`${m.kind} 메모 지우기`} onClick={() => deleteMaint(m.id)}>
                  <CloseIcon />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="cta-bar">
          <Button size="xlarge" display="block" onClick={openMaint}>
            정비 메모 남기기
          </Button>
        </div>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 홈 ──
  const mk = monthKey(today);
  const months = monthly(carEntries, mk, 6);
  const [thisM, prevM] = [months[5], months[4]];
  const maxCost = Math.max(1, ...months.map((m) => m.cost));
  const trend = priceTrend(carEntries, qUnit, 10);
  const planKm = parseNum(data.plan || '500');
  const fc = st.avg !== null && lastUnit !== null && planKm !== null ? forecast(planKm, st.avg, lastUnit) : null;
  const recent3 = [...an.rows].reverse().slice(0, 3);
  const hasStart = an.rows.some((r) => r.status === 'start');
  const firstDue = due.find((d) => d.state === 'over' || d.state === 'soon');
  const diff = thisM.cost - prevM.cost;

  return (
    <div className="app page has-cta">
      <header className="top">
        <button type="button" className="car-btn" aria-label={`${car.name}, 차 바꾸기`} onClick={() => setSheet({ k: 'cars' })}>
          <CarIcon />
          <b>{car.name}</b>
          <span className="car-fuel">{FUEL_INFO[car.fuel].name}</span>
          <ChevDown />
        </button>
        <div className="top-actions">
          <button type="button" className="top-btn" aria-label={`전체 기록 ${carEntries.length}개`} onClick={() => go('log')}>
            <ListIcon />
            <span>기록</span>
          </button>
          <button type="button" className="top-btn" aria-label="정비 메모" onClick={() => go('maint')}>
            <WrenchIcon />
            <span>정비</span>
          </button>
        </div>
      </header>

      {firstDue && (
        <button type="button" className={`due-banner ${firstDue.state}`} onClick={() => go('maint')}>
          <span className={`dot ${firstDue.state}`} aria-hidden="true" />
          <span>{dueText(firstDue)}</span>
          <span className="chev-r" aria-hidden="true" />
        </button>
      )}

      {!carEntries.length ? (
        <section className="empty">
          <PumpArt size={100} />
          <p className="empty-title">첫 주유를 기록해 보세요</p>
          <p>가득 채운 날 기록하면, 다음 가득 주유 때 진짜 연비가 나와요.</p>
        </section>
      ) : (
        <>
          <section className="card eff" aria-label="연비">
            <div className="eff-top">
              <span className="eff-label">최근 연비</span>
              {st.recent ? (
                <p className="big">
                  {eff1(st.recent.eff)}
                  <small>km/{qUnit}</small>
                </p>
              ) : (
                <p className="eff-wait">{hasStart ? '출발점이 생겼어요. 다음 가득 주유 때 연비가 나와요' : '가득 채운 주유를 기록하면 출발점이 생겨요'}</p>
              )}
              {st.recent && (
                <span className="eff-sub">
                  {km(st.recent.dist)} · {qty2(st.recent.qty)}
                  {qUnit} {st.recent.fills > 1 ? `· 부분 주유 ${st.recent.fills - 1}번 포함` : ''}
                </span>
              )}
            </div>
            <div className="stat2">
              <div>
                <span>평균 연비</span>
                <b>{st.avg !== null ? `${eff1(st.avg)}km/${qUnit}` : '-'}</b>
              </div>
              <div>
                <span>1km당 비용</span>
                <b>{st.perKm !== null ? perKmWon(st.perKm) : '-'}</b>
              </div>
            </div>
            {st.count > 0 && <p className="hint">가득 → 가득 {st.count}구간, {km(st.dist)} 기준</p>}
          </section>

          <section className="card" aria-label="달별 주유비">
            <div className="row-head">
              <h2>이번 달 주유비</h2>
              <span className="tag">{monthName(mk)}</span>
            </div>
            <p className="big money">{won(thisM.cost)}</p>
            <p className="sub-line">
              지난달 {won(prevM.cost)}
              {diff !== 0 && (thisM.fills || prevM.fills) ? ` · ${won(Math.abs(diff))} ${diff > 0 ? '더' : '덜'} 썼어요` : ''}
              {thisM.fills ? ` · ${thisM.fills}번 주유` : ''}
            </p>
            <div className="bars" role="img" aria-label={months.map((m) => `${monthName(m.key, thisYear)} ${won(m.cost)}`).join(', ')}>
              {months.map((m) => (
                <div key={m.key} className={`bar-col ${m.key === mk ? 'now' : ''}`}>
                  <span className="bar-val">{m.cost ? shortWon(m.cost) : ''}</span>
                  <span className="bar-track">
                    <i style={{ height: `${m.cost ? Math.max(4, (m.cost / maxCost) * 100) : 0}%` }} />
                  </span>
                  <span className="bar-m">{Number(m.key.slice(5))}월</span>
                </div>
              ))}
            </div>
          </section>

          {trend.length >= 2 && <TrendCard trend={trend} unit={qUnit} thisYear={thisYear} />}

          <section className="card" aria-label="다음 주유까지 예상 비용">
            <h2>다음 주유까지 예상 비용</h2>
            {st.avg === null || lastUnit === null ? (
              <p className="sub-line">연비가 나오면 내 평균 연비로 계산해 드려요.</p>
            ) : (
              <>
                <div className="plan-row">
                  <NumField label="앞으로 달릴 거리" value={data.plan} placeholder="500" unit="km" onChange={setPlan} />
                  <div className="plan-quick">
                    {[300, 500, 800].map((n) => (
                      <button key={n} type="button" className={`chip-btn ${planKm === n ? 'on' : ''}`} onClick={() => setPlan(String(n))}>
                        {n}km
                      </button>
                    ))}
                  </div>
                </div>
                {fc && planKm! <= LIMITS.trip * 4 ? (
                  <p className="fc">
                    약 <b>{won(Math.round(fc.cost / 100) * 100)}</b> · {qty2(roundTo(fc.qty, 1))}
                    {qUnit}
                  </p>
                ) : (
                  <p className="err">1~20,000km로 넣어 주세요</p>
                )}
                <p className="hint">
                  내 평균 연비 {eff1(st.avg)}km/{qUnit} · 지난 단가 {unitWon(lastUnit)}/{qUnit} 기준 예상이에요.
                </p>
              </>
            )}
          </section>

          <section className="card" aria-label="최근 기록">
            <div className="row-head">
              <h2>최근 기록</h2>
              <button type="button" className="text-btn" onClick={() => go('log')}>
                전체 {carEntries.length}개
              </button>
            </div>
            <ul className="rec-list flat">
              {recent3.map((r) => (
                <EntryRow key={r.e.id} r={r} thisYear={thisYear} onOpen={() => openEntry(r.e)} />
              ))}
            </ul>
          </section>
        </>
      )}

      <div className="links">
        {carEntries.length > 0 && (
          <button type="button" className="text-btn" onClick={() => setSheet({ k: 'share' })}>
            달 요약 보내기
          </button>
        )}
        <button type="button" className="text-btn" onClick={() => setSheet({ k: 'about' })}>
          어떻게 계산하나요?
        </button>
      </div>
      <p className="foot">
        {DISCLAIMER} {APP_TITLE} · 로그인 없이 이 휴대폰에만 저장돼요.
      </p>

      <div className="cta-bar">
        <Button size="xlarge" display="block" onClick={() => openEntry(null)}>
          주유 기록하기
        </Button>
      </div>
      {sheets}
      {toastEl}
    </div>
  );
}

async function copy(text: string): Promise<'copied' | 'failed'> {
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

function CarFields({ value, onChange }: { value: { name: string; fuel: Fuel }; onChange: (v: { name: string; fuel: Fuel }) => void }) {
  return (
    <>
      <label className="field">
        <span className="field-name">차 이름({CAR_NAME_MAX}자)</span>
        <span className="in-wrap text">
          <input value={value.name} placeholder="우리 차" aria-label="차 이름" onChange={(e) => onChange({ ...value, name: cleanCarName(e.target.value) })} />
        </span>
      </label>
      <div className="chips" aria-label="자주 쓰는 이름">
        {['우리 차', '출퇴근 차', '주말 차'].map((n) => (
          <button key={n} type="button" className={`chip-btn ${value.name === n ? 'on' : ''}`} onClick={() => onChange({ ...value, name: n })}>
            {n}
          </button>
        ))}
      </div>
      <p className="field-label" id="car-fuel-label">
        연료
      </p>
      <div className="fuel-pick" role="radiogroup" aria-labelledby="car-fuel-label">
        {FUELS.map((f) => (
          <button key={f} type="button" role="radio" aria-checked={value.fuel === f} className={value.fuel === f ? 'on' : ''} onClick={() => onChange({ ...value, fuel: f })}>
            {FUEL_INFO[f].name}
          </button>
        ))}
      </div>
    </>
  );
}

function EntryRow({ r, thisYear, onOpen }: { r: Row; thisYear: number; onOpen: () => void }) {
  const e = r.e;
  const u = unitOf(e.fuel);
  const note = r.issue ? ISSUE_TEXT[r.issue] : r.status === 'broken' ? WHY_TEXT[r.why ?? 'dist'] : r.status === 'wait' && r.why ? WHY_TEXT[r.why] : STATUS_TEXT[r.status];
  const warn = !!r.issue || r.status === 'broken';
  return (
    <li className="rec">
      <button type="button" className="rec-main" onClick={onOpen}>
        <span className="rec-when">
          {dateText(e.date, thisYear)} · {e.odo !== null ? km(e.odo) : `+${km(e.trip ?? 0)}`}
        </span>
        <span className="rec-line">
          <b className="rec-title">
            {qty2(e.qty)}
            {u} · {won(e.cost)}
          </b>
          <span className={`tag ${e.full ? 'full' : ''}`}>{e.full ? '가득' : '부분'}</span>
        </span>
        <span className="rec-names">
          {unitWon(e.unit)}/{u}
          {e.fuel !== 'gas' ? ` · ${FUEL_INFO[e.fuel].name}` : ''}
          {e.memo ? ` · ${e.memo}` : ''}
        </span>
        {r.seg ? (
          <span className="rec-eff">
            연비 <b>{eff1(r.seg.eff)}km/{r.seg.unit}</b> · {km(r.seg.dist)}
          </span>
        ) : (
          note && <span className={`rec-note ${warn ? 'warn' : ''}`}>{note}</span>
        )}
      </button>
    </li>
  );
}

function TrendCard({ trend, unit, thisYear }: { trend: { id: string; date: string; unit: number }[]; unit: string; thisYear: number }) {
  const W = 300;
  const H = 96;
  const P = 10;
  const vals = trend.map((t) => t.unit);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const span = hi - lo || 1;
  const pts = trend.map((t, i) => [P + (i * (W - 2 * P)) / (trend.length - 1), hi === lo ? H / 2 : P + ((hi - t.unit) / span) * (H - 2 * P)] as const);
  const last = trend[trend.length - 1];
  const first = trend[0];
  return (
    <section className="card" aria-label="단가 흐름">
      <div className="row-head">
        <h2>단가 흐름</h2>
        <span className="tag">최근 {trend.length}번</span>
      </div>
      <p className="sub-line">
        지난번 <b>{unitWon(last.unit)}</b>/{unit} · 낮을 때 {unitWon(lo)} · 높을 때 {unitWon(hi)}
      </p>
      <svg className="trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${dateText(first.date, thisYear)} ${unitWon(first.unit)}부터 ${dateText(last.date, thisYear)} ${unitWon(last.unit)}까지 단가 흐름`}>
        <line x1={P} x2={W - P} y1={P} y2={P} className="grid" />
        <line x1={P} x2={W - P} y1={H - P} y2={H - P} className="grid" />
        <polyline points={pts.map((p) => p.join(',')).join(' ')} className="line" />
        {pts.map((p, i) => (
          <circle key={trend[i].id} cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 5 : 3} className={i === pts.length - 1 ? 'dot-last' : 'dot'} />
        ))}
      </svg>
      <div className="trend-axis" aria-hidden="true">
        <span>{dateText(first.date, thisYear).replace(/ \(.\)$/, '')}</span>
        <span>{dateText(last.date, thisYear).replace(/ \(.\)$/, '')}</span>
      </div>
    </section>
  );
}

function NumField({ label, value, unit, error, onChange, onBlur, auto, placeholder }: { label: string; value: string; unit: string; error?: string; onChange: (v: string) => void; onBlur?: () => void; auto?: boolean; placeholder?: string }) {
  return (
    <label className={`field ${error ? 'bad' : ''} ${auto ? 'auto' : ''}`}>
      <span className="field-name">{label}</span>
      <span className="in-wrap">
        <input value={value} inputMode="decimal" autoComplete="off" placeholder={auto ? '자동' : (placeholder ?? '0')} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} />
        <em aria-hidden="true">{unit}</em>
      </span>
      {error && <span className="err">{error}</span>}
    </label>
  );
}
