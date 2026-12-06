import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { FEE_LABEL, MIN_DIGITS, WON_DIGITS, checkFee, digitsOnly, estimateFee, nextStepIn, ruleLine, withCommas, won, type FeeInput, type FreeMode } from './lib/fee';
import { FLOORS, LEN, addRecord, clip, endSpot, exitAt, finalizeSpot, findPreset, floorLabel, groupByDay, newId, newSpot, removeById, shareMessage, spotRule, spotWhere, upsertPreset, type Preset, type Rec, type Spot } from './lib/spot';
import { BACKUP_KEY, STORE_KEY, emptyData, restore, serialize, type Data } from './lib/store';
import { addClock, clock, durationLabel, elapsedMin, exitLine, minutesUntil, resolvePast, whenLabel } from './lib/time';
import { useBackNav } from './lib/backNav';
import { copyText, haptic, inToss, loadItem, saveItem, shareText } from './lib/toss';
import { EmptyBay, PinCar } from './Art';

type Screen = 'home' | 'edit' | 'records' | 'presets';
type Sheet = null | { k: 'end' } | { k: 'cancel' } | { k: 'delRec'; id: string } | { k: 'delPreset'; id: string };
type Toast = { msg: string; undo?: Data };

const TICK_MS = 30_000;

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

/** 숫자 칸(분·원): 숫자만 받고, 원은 쉼표를 찍어 보여 준다 */
function NumField({ label, value, onChange, unit, placeholder, error }: { label: string; value: string; onChange: (v: string) => void; unit: '분' | '원'; placeholder: string; error?: string }) {
  return (
    <TextField
      variant="box"
      label={label}
      labelOption="sustain"
      inputMode="numeric"
      suffix={unit}
      value={unit === '원' ? withCommas(value) : value}
      placeholder={placeholder}
      hasError={!!error}
      help={error}
      aria-invalid={error ? true : undefined}
      onChange={(e) => onChange(digitsOnly(e.target.value, unit === '원' ? WON_DIGITS : MIN_DIGITS))}
    />
  );
}

const recTitle = (r: Pick<Spot, 'place' | 'floor' | 'zone'>) => [r.place, spotWhere(r)].filter(Boolean).join(' ') || '위치 메모 없음';

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stack, setStack] = useState<Screen[]>(['home']);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [customFloor, setCustomFloor] = useState(false);
  const [feeOpen, setFeeOpen] = useState(false);
  const [feeErr, setFeeErr] = useState(false);
  const [savePreset, setSavePreset] = useState(false);
  const [note, setNote] = useState('');
  const screen = stack[stack.length - 1];
  const cur = data.current;

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      const r = restore(raw);
      // 읽지 못한 원본은 덮어쓰기 전에 따로 보관한다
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

  // 주차 중에는 30초마다, 앱으로 돌아오면 바로 지난 시간을 새로 계산
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = cur ? window.setInterval(tick, TICK_MS) : 0;
    const vis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [cur]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(''), 3000);
    return () => window.clearTimeout(t);
  }, [note]);

  const go = (s: Screen) => {
    setStack((st) => [...st, s]);
    setToast(null);
    window.scrollTo(0, 0);
  };

  /** 주차 정보 화면을 떠날 때: 글 정리 + (켰으면) 자주 가는 곳 저장 */
  const commitEdit = () => {
    setData((d) => {
      if (!d.current) return d;
      const s = finalizeSpot(d.current);
      let presets = d.presets;
      if (savePreset && s.place) {
        const f = checkFee(s.fee);
        presets = upsertPreset(presets, { id: newId(Date.now()), place: s.place, floor: s.floor, fee: f.ok ? s.fee : findPreset(presets, s.place)?.fee ?? newSpot(0).fee });
      }
      return { ...d, current: s, presets };
    });
    if (savePreset && cur && cur.place.trim()) setToast({ msg: `'${cur.place.trim()}'을 자주 가는 곳에 저장했어요` });
    setSavePreset(false);
    setFeeErr(false);
  };

  const back = () => {
    if (screen === 'edit') commitEdit();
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

  const openEdit = (opts: { fee?: boolean } = {}) => {
    const s = data.current;
    setCustomFloor(!!s && !!s.floor && !(FLOORS as readonly string[]).includes(s.floor));
    setFeeOpen(!!opts.fee || (!!s && !checkFee(s.fee).empty));
    setFeeErr(false);
    setSavePreset(false);
    go('edit');
  };

  // ── 주차 시작 ──
  const park = (preset?: Preset) => {
    const t = Date.now();
    const s = newSpot(t, preset);
    setNow(t);
    setData((d) => ({ ...d, current: s }));
    haptic('success');
    setCustomFloor(!!s.floor && !(FLOORS as readonly string[]).includes(s.floor));
    setFeeOpen(!checkFee(s.fee).empty);
    setFeeErr(false);
    setSavePreset(false);
    setStack(['home', 'edit']);
    window.scrollTo(0, 0);
    setToast({ msg: `${clock(t)} 주차를 기록했어요. 층·구역을 적어 두세요` });
  };

  const upd = (p: Partial<Spot>) => setData((d) => (d.current ? { ...d, current: { ...d.current, ...p } } : d));
  const updFee = (p: Partial<FeeInput>) => setData((d) => (d.current ? { ...d, current: { ...d.current, fee: { ...d.current.fee, ...p } } } : d));

  const applyPreset = (p: Preset) => {
    haptic('tickWeak');
    upd({ place: p.place, floor: p.floor, fee: { ...p.fee } });
    setCustomFloor(!!p.floor && !(FLOORS as readonly string[]).includes(p.floor));
    setFeeOpen(!checkFee(p.fee).empty);
  };

  const finishEdit = () => {
    if (cur) {
      const c = checkFee(cur.fee);
      if (!c.ok && !c.empty) {
        setFeeErr(true);
        setFeeOpen(true);
        haptic('error');
        document.getElementById('fee-sec')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
    }
    haptic('tickWeak');
    back();
  };

  // ── 출차 ──
  const endPark = () => {
    if (!cur) return;
    const before = data;
    const rec = endSpot(cur, Date.now());
    setData((d) => ({ ...d, current: null, records: addRecord(d.records, rec) }));
    setSheet(null);
    setStack(['home']);
    haptic('success');
    setToast({ msg: `출차 완료. ${durationLabel(rec.minutes)} 주차했어요`, undo: before });
  };
  const cancelPark = () => {
    const before = data;
    setData((d) => ({ ...d, current: null }));
    setSheet(null);
    setStack(['home']);
    setToast({ msg: '기록 없이 지웠어요', undo: before });
  };
  const delRec = (id: string) => {
    const before = data;
    setData((d) => ({ ...d, records: removeById(d.records, id) }));
    setSheet(null);
    setToast({ msg: '기록을 지웠어요', undo: before });
  };
  const delPreset = (id: string) => {
    const before = data;
    setData((d) => ({ ...d, presets: removeById(d.presets, id) }));
    setSheet(null);
    setToast({ msg: '자주 가는 곳에서 지웠어요', undo: before });
  };
  const undo = () => {
    if (toast?.undo) {
      haptic('tickWeak');
      setData(toast.undo);
    }
    setToast(null);
  };

  // ── 보내기·복사 ──
  const doShare = async () => {
    if (!cur) return;
    const r = await shareText(shareMessage(finalizeSpot(cur), Date.now()));
    if (r === 'shared') haptic('success');
    setNote({ shared: '', copied: '글을 복사했어요. 메신저에 붙여 넣어요', cancelled: '', failed: '보내지 못했어요. 글을 길게 눌러 복사해 주세요' }[r]);
  };
  const doCopy = async () => {
    if (!cur) return;
    const ok = await copyText(shareMessage(finalizeSpot(cur), Date.now()));
    if (ok) haptic('tickWeak');
    setNote(ok ? '복사했어요' : '복사하지 못했어요. 글을 길게 눌러 복사해 주세요');
  };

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

  const sheetRec = sheet?.k === 'delRec' ? data.records.find((r) => r.id === sheet.id) : undefined;
  const sheetPreset = sheet?.k === 'delPreset' ? data.presets.find((p) => p.id === sheet.id) : undefined;
  const sheets = (
    <>
      <BottomSheet open={sheet?.k === 'end'} onClose={() => setSheet(null)} header={<BottomSheet.Header>출차할까요?</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={endPark}>출차 완료</BottomSheet.CTA>}>
        {sheet?.k === 'end' && cur && (
          <div className="sheet">
            <p>
              {recTitle(cur)}에 {durationLabel(elapsedMin(cur.parkedAt, now))} 주차했어요. 최근 기록에 남기고 지금 주차를 끝내요.
            </p>
          </div>
        )}
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'cancel'} onClose={() => setSheet(null)} header={<BottomSheet.Header>기록 없이 지울까요?</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={cancelPark}>기록 없이 지우기</BottomSheet.CTA>}>
        {sheet?.k === 'cancel' && (
          <div className="sheet">
            <p>잘못 눌렀을 때 써요. 지금 주차를 최근 기록에 남기지 않고 지워요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.</p>
          </div>
        )}
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'delRec'} onClose={() => setSheet(null)} header={<BottomSheet.Header>이 기록을 지울까요?</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => sheet?.k === 'delRec' && delRec(sheet.id)}>지우기</BottomSheet.CTA>}>
        {sheetRec && (
          <div className="sheet">
            <p>
              {recTitle(sheetRec)} · {whenLabel(sheetRec.parkedAt, now)} 기록을 지워요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.
            </p>
          </div>
        )}
      </BottomSheet>
      <BottomSheet open={sheet?.k === 'delPreset'} onClose={() => setSheet(null)} header={<BottomSheet.Header>자주 가는 곳에서 지울까요?</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => sheet?.k === 'delPreset' && delPreset(sheet.id)}>지우기</BottomSheet.CTA>}>
        {sheetPreset && (
          <div className="sheet">
            <p>'{sheetPreset.place}'와 저장한 요금표를 지워요. 지난 기록은 그대로 있어요.</p>
          </div>
        )}
      </BottomSheet>
    </>
  );

  // ── 화면: 주차 정보(입력) ──
  if (screen === 'edit' && cur) {
    const fee = cur.fee;
    const fc = checkFee(fee);
    const errOf = (k: keyof FeeInput) => (feeErr && !fc.ok && fc.field === k ? fc.error : undefined);
    const el = elapsedMin(cur.parkedAt, now);
    const known = findPreset(data.presets, cur.place);
    const floorChip = (f: string, label: string) => {
      const on = !customFloor && cur.floor === f;
      return (
        <button
          key={f}
          type="button"
          role="radio"
          aria-checked={on}
          className={`chip ${on ? 'on' : ''}`}
          onClick={() => {
            haptic('tickWeak');
            setCustomFloor(false);
            upd({ floor: on ? '' : f });
          }}
        >
          {label}
        </button>
      );
    };
    return (
      <div className="app page">
        <Bar title="주차 정보" onBack={back} />
        <section className="card when" aria-label="주차 시각">
          <div className="when-row">
            <div>
              <p className="k">주차한 시각</p>
              <p className="v">
                {whenLabel(cur.parkedAt, now)} <span>· {el ? `${durationLabel(el)} 전` : '방금'}</span>
              </p>
            </div>
            <label className="time-pick">
              <span className="sr">주차한 시각 고치기</span>
              <input
                type="time"
                value={clock(cur.parkedAt)}
                onChange={(e) => {
                  const t = resolvePast(e.target.value, Date.now());
                  if (t !== null) upd({ parkedAt: t });
                }}
              />
              <span aria-hidden="true">고치기</span>
            </label>
          </div>
        </section>

        <h2 className="sec-head">어디에 댔나요? <span>비워 둬도 돼요</span></h2>
        <section className="card form" aria-label="주차 위치">
          {data.presets.length > 0 && (
            <div className="preset-row" aria-label="자주 가는 곳에서 고르기">
              {data.presets.map((p) => (
                <button key={p.id} type="button" className={`chip ${known?.id === p.id ? 'on' : ''}`} onClick={() => applyPreset(p)}>
                  {p.place}
                </button>
              ))}
            </div>
          )}
          <TextField variant="box" label="장소 이름" labelOption="sustain" value={cur.place} maxLength={LEN.place} placeholder="예: 하늘몰, 회사" onChange={(e) => upd({ place: clip(e.target.value, LEN.place) })} />
          <div className="field">
            <p className="field-label" id="floor-label">
              층
            </p>
            <div className="chips-grid" role="radiogroup" aria-labelledby="floor-label">
              {FLOORS.map((f) => floorChip(f, floorLabel(f)))}
              <button
                type="button"
                role="radio"
                aria-checked={customFloor}
                className={`chip ${customFloor ? 'on' : ''}`}
                onClick={() => {
                  haptic('tickWeak');
                  setCustomFloor(true);
                  if ((FLOORS as readonly string[]).includes(cur.floor)) upd({ floor: '' });
                }}
              >
                직접 입력
              </button>
            </div>
          </div>
          {customFloor && <TextField variant="box" label="층 직접 입력" labelOption="sustain" value={cur.floor} maxLength={LEN.floor} placeholder="예: B6, 옥상, M층" onChange={(e) => upd({ floor: clip(e.target.value, LEN.floor) })} />}
          <TextField variant="box" label="구역·기둥 번호" labelOption="sustain" value={cur.zone} maxLength={LEN.zone} placeholder="예: C-12" autoCapitalize="characters" onChange={(e) => upd({ zone: clip(e.target.value.toUpperCase(), LEN.zone) })} />
          <TextField
            variant="box"
            label="짧은 메모"
            labelOption="sustain"
            value={cur.memo}
            maxLength={LEN.memo}
            placeholder="예: 파란 기둥 옆, 출구 가까이"
            help={`${Array.from(cur.memo).length}/${LEN.memo}자`}
            onChange={(e) => upd({ memo: clip(e.target.value, LEN.memo) })}
          />
        </section>

        <h2 className="sec-head">출차 예정 <span>선택</span></h2>
        <section className="card form" aria-label="출차 예정 시각">
          <div className="exit-pick">
            <label className="time-field">
              <span className="field-label">나갈 시각</span>
              <input type="time" value={cur.exit} onChange={(e) => upd({ exit: e.target.value })} />
            </label>
            <div className="quick">
              {[1, 2, 3].map((h) => (
                <button key={h} type="button" className="chip" onClick={() => upd({ exit: addClock(Date.now(), h * 60) })}>
                  +{h}시간
                </button>
              ))}
              {cur.exit && (
                <button type="button" className="chip ghost" onClick={() => upd({ exit: '' })}>
                  지우기
                </button>
              )}
            </div>
          </div>
          {cur.exit && exitAt(cur) !== null && <p className="hint">{exitLine(exitAt(cur)!, now)}</p>}
          <p className="hint">알림은 보내지 않아요. 홈 카드에 남은 시간이 보여요.</p>
        </section>

        <h2 className="sec-head" id="fee-sec">
          요금 미리 계산 <span>선택</span>
        </h2>
        {!feeOpen ? (
          <div className="pad-x">
            <Button display="block" size="large" variant="weak" className="weak-btn" onClick={() => setFeeOpen(true)}>
              주차장 요금표 넣기
            </Button>
          </div>
        ) : (
          <section className="card form" aria-label="요금표">
            <p className="hint">주차장 안내판에 적힌 요금을 넣어요. 앱이 요금표를 찾아 주지는 않아요.</p>
            <NumField label="무료 시간" unit="분" value={fee.freeMin} placeholder="없으면 비워 두기" error={errOf('freeMin')} onChange={(v) => updFee({ freeMin: v })} />
            {fee.freeMin && (
              <SegmentedControl value={fee.freeMode} onChange={(v) => updFee({ freeMode: v as FreeMode })}>
                <SegmentedControl.Item value="grace">처음부터</SegmentedControl.Item>
                <SegmentedControl.Item value="deduct">무료 빼고</SegmentedControl.Item>
              </SegmentedControl>
            )}
            {fee.freeMin && (
              <p className="hint">{fee.freeMode === 'deduct' ? `처음 ${fee.freeMin}분은 빼고 나머지 시간으로 계산해요.` : `${fee.freeMin}분 안에 나가면 0원, 넘으면 들어온 때부터 계산해요.`}</p>
            )}
            <div className="row2">
              <NumField label="기본 시간" unit="분" value={fee.baseMin} placeholder="30" error={errOf('baseMin')} onChange={(v) => updFee({ baseMin: v })} />
              <NumField label="기본 요금" unit="원" value={fee.baseFee} placeholder="1,000" error={errOf('baseFee')} onChange={(v) => updFee({ baseFee: v })} />
            </div>
            <div className="row2">
              <NumField label="추가 단위" unit="분" value={fee.unitMin} placeholder="10" error={errOf('unitMin')} onChange={(v) => updFee({ unitMin: v })} />
              <NumField label="추가 요금" unit="원" value={fee.unitFee} placeholder="500" error={errOf('unitFee')} onChange={(v) => updFee({ unitFee: v })} />
            </div>
            <NumField label="하루 최대 요금(선택)" unit="원" value={fee.dayMax} placeholder="없으면 비워 두기" error={errOf('dayMax')} onChange={(v) => updFee({ dayMax: v })} />
            {fc.ok ? (
              <p className="fee-now" role="status">
                지금 나가면 <b>{won(estimateFee(el, fc.rule))}</b>
                <span>{FEE_LABEL}</span>
              </p>
            ) : (
              !fc.empty && (
                <p className={feeErr ? 'error pad-x' : 'hint pad-x'} role={feeErr ? 'alert' : 'status'}>
                  {fc.error}
                </p>
              )
            )}
            {!fc.empty && (
              <div className="pad-x">
                <button
                  type="button"
                  className="chip ghost"
                  onClick={() => {
                    updFee(newSpot(0).fee);
                    setFeeErr(false);
                  }}
                >
                  요금표 비우기
                </button>
              </div>
            )}
          </section>
        )}

        <div className="pad-x save-preset">
          <button type="button" role="checkbox" aria-checked={savePreset} className="check-row" disabled={!cur.place.trim()} onClick={() => setSavePreset((v) => !v)}>
            <i aria-hidden="true" />
            <span>{known ? `'${known.place}' 자주 가는 곳 정보 바꾸기` : '이 장소를 자주 가는 곳에 저장'}</span>
          </button>
          {!cur.place.trim() && <p className="hint">장소 이름을 넣으면 층·요금표를 저장해 두고 다음에 한 번에 채울 수 있어요.</p>}
        </div>

        <div className="cta">
          <Button display="block" size="xlarge" onClick={finishEdit}>
            다 했어요
          </Button>
        </div>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 화면: 최근 기록 ──
  if (screen === 'records') {
    const groups = groupByDay(data.records);
    return (
      <div className="app page">
        <Bar title="최근 기록" onBack={back} />
        {groups.length === 0 ? (
          <div className="empty-box">
            <EmptyBay />
            <p>아직 기록이 없어요.</p>
            <p className="hint">출차 완료를 누르면 장소·층·주차 시간이 여기에 남아요.</p>
          </div>
        ) : (
          groups.map((g) => (
            <section key={g.day} aria-label={g.label}>
              <h2 className="sec-head">{g.label}</h2>
              <ul className="rec-list">
                {g.items.map((r: Rec) => (
                  <li key={r.id} className="card rec">
                    <div className="rec-main">
                      <p className="rec-title">{recTitle(r)}</p>
                      {r.memo && <p className="rec-memo">{r.memo}</p>}
                      <p className="rec-line">
                        {clock(r.parkedAt)}~{clock(r.endedAt)} · {durationLabel(r.minutes)}
                        {r.feeWon !== null && ` · 예상 ${won(r.feeWon)}`}
                      </p>
                    </div>
                    <button type="button" className="text-btn danger" aria-label={`${recTitle(r)} ${clock(r.parkedAt)} 기록 지우기`} onClick={() => setSheet({ k: 'delRec', id: r.id })}>
                      지우기
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        <p className="foot">최근 20개까지 보관해요. 넘으면 오래된 것부터 지워져요. 요금은 그때 넣은 요금표로 낸 예상이에요.</p>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 화면: 자주 가는 곳 ──
  if (screen === 'presets') {
    return (
      <div className="app page">
        <Bar title="자주 가는 곳" onBack={back} />
        {data.presets.length === 0 ? (
          <div className="empty-box">
            <EmptyBay />
            <p>저장한 곳이 없어요.</p>
            <p className="hint">주차 정보에서 '자주 가는 곳에 저장'을 켜면 장소·층·요금표가 여기에 모여요.</p>
          </div>
        ) : (
          <ul className="rec-list">
            {data.presets.map((p) => {
              const c = checkFee(p.fee);
              return (
                <li key={p.id} className="card rec">
                  <div className="rec-main">
                    <p className="rec-title">{p.place}</p>
                    <p className="rec-line">{[floorLabel(p.floor), c.ok ? ruleLine(c.rule) : '요금표 없음'].filter(Boolean).join(' · ')}</p>
                    {!cur && (
                      <Button size="large" variant="weak" className="weak-btn" onClick={() => park(p)}>
                        여기 주차했어요
                      </Button>
                    )}
                  </div>
                  <button type="button" className="text-btn danger" aria-label={`${p.place} 지우기`} onClick={() => setSheet({ k: 'delPreset', id: p.id })}>
                    지우기
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="foot">최대 10곳까지 저장해요.</p>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 화면: 홈 ──
  const links = (
    <div className="links">
      <button type="button" className="text-btn" onClick={() => go('records')}>
        최근 기록 {data.records.length > 0 && <span className="count">{data.records.length}</span>}
      </button>
      <button type="button" className="text-btn" onClick={() => go('presets')}>
        자주 가는 곳 {data.presets.length > 0 && <span className="count">{data.presets.length}</span>}
      </button>
    </div>
  );
  const foot = <p className="foot">기록은 이 휴대폰에만 저장돼요. 위치(GPS)·사진은 쓰지 않아요.</p>;

  if (cur) {
    const el = elapsedMin(cur.parkedAt, now);
    const where = spotWhere(cur);
    const rule = spotRule(cur);
    const feeState = checkFee(cur.fee);
    const ex = exitAt(cur);
    const late = ex !== null && minutesUntil(ex, now) < 0;
    const step = rule ? nextStepIn(el, rule) : null;
    let feeBox: ReactNode = null;
    if (rule) {
      feeBox = (
        <section className="card feebox" aria-label="예상 요금">
          <div className="fee-head">
            <p className="k">지금 나가면</p>
            <p className="big">{won(estimateFee(el, rule))}</p>
          </div>
          <p className="fee-label">{FEE_LABEL}</p>
          {step !== null && <p className="hint">{step}분 뒤 요금이 올라요</p>}
          <p className="hint">{ruleLine(rule)}</p>
        </section>
      );
    } else {
      feeBox = (
        <button type="button" className="tool" onClick={() => openEdit({ fee: true })}>
          <span className="tool-text">
            <b>{feeState.empty ? '요금 미리 계산' : '요금표를 마저 채워 주세요'}</b>
            <span>{feeState.empty ? '주차장 요금표를 넣으면 지금 나갈 때 요금이 보여요' : feeState.ok ? '' : feeState.error}</span>
          </span>
          <span className="chev-r" aria-hidden="true" />
        </button>
      );
    }
    return (
      <div className="app page">
        <header className="top">
          <h1>주차 위치 메모</h1>
          <span className="pill">주차 중</span>
        </header>
        <section className="card spot" aria-label="지금 주차 위치">
          {cur.place && <p className="spot-place">{cur.place}</p>}
          {where ? <p className="spot-where">{where}</p> : <p className="spot-where none">층·구역을 아직 안 적었어요</p>}
          {cur.memo && <p className="spot-memo">{cur.memo}</p>}
          <dl className="spot-time">
            <div>
              <dt>주차</dt>
              <dd>{whenLabel(cur.parkedAt, now)}</dd>
            </div>
            <div>
              <dt>지난 시간</dt>
              <dd aria-live="polite">{durationLabel(el)}</dd>
            </div>
          </dl>
          {ex !== null && <p className={`exit-line ${late ? 'late' : ''}`}>{exitLine(ex, now)}</p>}
          <Button size="large" variant="weak" className="weak-btn" onClick={() => openEdit()}>
            {where || cur.memo ? '정보 고치기' : '층·구역 적기'}
          </Button>
        </section>
        {feeBox}
        <div className="row2 pad-x share-row">
          <Button size="large" variant="weak" className="weak-btn" onClick={doShare}>
            가족에게 보내기
          </Button>
          <Button size="large" variant="weak" className="weak-btn" onClick={doCopy}>
            글 복사
          </Button>
        </div>
        <p className="share-preview" aria-label="보낼 글">
          {shareMessage(finalizeSpot(cur), now)}
        </p>
        <p className="note" role="status">
          {note}
        </p>
        <div className="cta">
          <Button display="block" size="xlarge" onClick={() => setSheet({ k: 'end' })}>
            출차 완료
          </Button>
        </div>
        {links}
        <div className="links">
          <button type="button" className="text-btn danger" onClick={() => setSheet({ k: 'cancel' })}>
            잘못 눌렀어요(기록 없이 지우기)
          </button>
        </div>
        {foot}
        {sheets}
        {toastEl}
      </div>
    );
  }

  const last = data.records[0];
  return (
    <div className="app page">
      <header className="top">
        <h1>주차 위치 메모</h1>
      </header>
      <section className="card hero" aria-label="주차 기록하기">
        <PinCar size={92} />
        <p className="hero-title">주차 어디 했더라?</p>
        <p className="hero-sub">차에서 내리면 한 번만 눌러요. 시간은 바로 기록되고, 층·구역은 이어서 적으면 돼요.</p>
        <Button display="block" size="xlarge" onClick={() => park()}>
          여기 주차했어요
        </Button>
      </section>
      {data.presets.length > 0 && (
        <>
          <h2 className="sec-head">자주 가는 곳에 주차</h2>
          <div className="preset-cards">
            {data.presets.slice(0, 4).map((p) => (
              <button key={p.id} type="button" className="tool" onClick={() => park(p)}>
                <span className="tool-text">
                  <b>{p.place}</b>
                  <span>{[floorLabel(p.floor), checkFee(p.fee).ok ? '요금표 있음' : ''].filter(Boolean).join(' · ') || '한 번에 채우기'}</span>
                </span>
                <span className="chev-r" aria-hidden="true" />
              </button>
            ))}
          </div>
        </>
      )}
      {last && (
        <>
          <h2 className="sec-head">지난 주차</h2>
          <button type="button" className="tool" style={{ margin: '0 20px', width: 'calc(100% - 40px)' }} onClick={() => go('records')}>
            <span className="tool-text">
              <b>{recTitle(last)}</b>
              <span>
                {whenLabel(last.parkedAt, now)} · {durationLabel(last.minutes)}
                {last.feeWon !== null && ` · 예상 ${won(last.feeWon)}`}
              </span>
            </span>
            <span className="chev-r" aria-hidden="true" />
          </button>
        </>
      )}
      {links}
      {foot}
      {sheets}
      {toastEl}
    </div>
  );
}
