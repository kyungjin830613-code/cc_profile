import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { CheckMark, ClockIcon, CloseIcon, PlusIcon, ResetIcon, TagsArt } from './Art';
import { LABELS, MAX_ITEMS, MAX_PACKS, NAME_MAX, PROMO_KINDS, PROMO_NAME, blankItem, compare, evaluate, labelOf, mixedText, needText, type ItemInput, type PromoKind, type Result } from './lib/compare';
import { whenText } from './lib/dates';
import { EXAMPLES, type ExampleId } from './lib/examples';
import { josa, priceText, tidyPrice, won } from './lib/num';
import { APP_TITLE, DISCLAIMER, shareText } from './lib/share';
import { BACKUP_KEY, FIELD_MAX, STORE_KEY, addHistory, cleanName, emptyData, freshItems, fromRecord, newId, restore, serialize, type Data, type Rec } from './lib/store';
import { BASES, FAMILY_NAME, UNITS, UNIT_INFO, qtyText, type Family } from './lib/units';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareText as sendText } from './lib/toss';

type Screen = 'home' | 'history';
type Sheet = null | { k: 'opts'; id: string } | { k: 'share' } | { k: 'clear' } | { k: 'about' };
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
    const accent = dark ? '#5fd39a' : '#13794a';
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

const cut = (s: string, max: number) => Array.from(s).slice(0, max).join('');
/** 숫자 칸: 숫자·쉼표·점·한글 단위(만·천)만 받는다 */
const numOnly = (s: string) => cut(s.replace(/[^\d.,０-９．，만천억백원\s]/g, ''), FIELD_MAX);

const promoSummary = (it: ItemInput) => {
  const parts: string[] = [];
  if (it.packs > 1) parts.push(`${it.packs}개 묶음`);
  if (it.promo === 'nm') parts.push(it.n.trim() && it.m.trim() ? `${it.n.trim()}+${it.m.trim()}` : 'n+m');
  else if (it.promo === 'pct') parts.push(it.off.trim() ? `${it.off.trim()}% 할인` : '% 할인');
  else if (it.promo === 'won') parts.push(it.off.trim() ? `${it.off.trim()}원 할인` : '원 할인');
  else if (it.promo !== 'none') parts.push(it.promo);
  return parts.length ? parts.join(' · ') : '없음';
};

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [stack, setStack] = useState<Screen[]>(['home']);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const screen = stack[stack.length - 1];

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

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(0), 700);
    return () => window.clearTimeout(t);
  }, [flash]);

  // 결과 칸이 화면에 보이면 아래 한 줄 결과는 내려 둔다(같은 말을 두 번 보이지 않게)
  const [resultSeen, setResultSeen] = useState(false);
  useEffect(() => {
    if (!loaded || screen !== 'home' || typeof IntersectionObserver === 'undefined') return;
    const el = document.getElementById('result');
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setResultSeen(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [loaded, screen]);

  const go = (s: Screen) => {
    setStack((st) => [...st, s]);
    setNow(Date.now());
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

  const { items, bases, history } = data;
  const result: Result = compare(items, bases);
  const okResult = result.kind === 'ok' ? result : null;
  const rowOf = (id: string) => okResult?.rows.find((r) => r.id === id);
  const blank = items.every((it) => {
    const e = evaluate(it);
    return !e.ok && e.empty;
  });

  const setItem = (id: string, patch: Partial<ItemInput>) => setData((d) => ({ ...d, items: d.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) }));

  const addItem = () => {
    if (items.length >= MAX_ITEMS) return;
    haptic('tickWeak');
    setData((d) => (d.items.length >= MAX_ITEMS ? d : { ...d, items: [...d.items, blankItem(newId('i', d.items.map((x) => x.id)), d.items[d.items.length - 1]?.unit ?? 'g')] }));
  };
  const removeItem = (id: string) => {
    if (items.length <= 2) return;
    const before = data;
    const idx = items.findIndex((x) => x.id === id);
    haptic('tickWeak');
    setData((d) => (d.items.length <= 2 ? d : { ...d, items: d.items.filter((x) => x.id !== id) }));
    setToast({ msg: `${labelOf(items[idx], idx)}${josa(labelOf(items[idx], idx), '을', '를')} 뺐어요`, undo: before });
  };

  /** 지금 비교를 기록에 남긴 데이터(비교가 될 때만 남는다) */
  const remember = (d: Data, now = Date.now()): Data => addHistory(d, now, newId('r', d.history.map((h) => h.id))).data;

  const reset = () => {
    const before = data;
    haptic('tickMedium');
    setData((d) => ({ ...remember(d), items: freshItems().map((it) => ({ ...it, unit: d.items[0]?.unit ?? 'g' })) }));
    window.scrollTo(0, 0);
    setToast({ msg: okResult ? '기록에 남기고 새로 비교해요' : '모두 비웠어요', undo: before });
  };
  const saveNow = () => {
    const r = addHistory(data, Date.now(), newId('r', history.map((h) => h.id)));
    setData(r.data);
    haptic('success');
    setToast({ msg: r.added ? '최근 기록에 남겼어요' : '이미 기록에 있어요. 시간만 새로 바꿨어요' });
  };
  const loadExample = (id: ExampleId) => {
    const before = data;
    haptic('tickWeak');
    setData((d) => ({ ...d, items: EXAMPLES[id].items.map((it) => ({ ...it })) }));
    setFlash(Date.now());
    setToast({ msg: '예시를 넣었어요. 값을 바꿔 보세요', undo: blank ? undefined : before });
  };
  const openRecord = (rec: Rec) => {
    const before = data;
    haptic('tickWeak');
    setData((d) => ({ ...remember(d), ...fromRecord(rec) }));
    setStack(['home']);
    window.scrollTo(0, 0);
    setToast({ msg: '기록을 불러왔어요', undo: before });
  };
  const deleteRecord = (rec: Rec) => {
    const before = data;
    haptic('tickWeak');
    setData((d) => ({ ...d, history: d.history.filter((h) => h.id !== rec.id) }));
    setToast({ msg: '기록을 지웠어요', undo: before });
  };
  const undo = () => {
    if (toast?.undo) {
      haptic('tickWeak');
      setData(toast.undo);
    }
    setToast(null);
  };
  const setBase = (family: Family, id: string) => {
    haptic('tickWeak');
    setData((d) => ({ ...d, bases: { ...d.bases, [family]: id } }));
  };

  const doShare = async (copyOnly: boolean) => {
    if (!okResult || busy) return;
    setBusy(true);
    const link = copyOnly ? '' : await appLink();
    const text = shareText(items, bases, link);
    let r: 'shared' | 'copied' | 'failed';
    if (copyOnly) {
      try {
        await navigator.clipboard.writeText(text);
        r = 'copied';
      } catch {
        r = 'failed';
      }
    } else r = await sendText(text);
    setBusy(false);
    if (r !== 'failed') {
      haptic('success');
      setData((d) => remember(d));
    }
    setSheet(null);
    setToast({ msg: r === 'shared' ? '공유창을 열었어요' : r === 'copied' ? '결과 글을 복사했어요' : '보내지 못했어요. 글을 길게 눌러 복사해 주세요' });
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

  // ── 시트들 ──
  const optItemIdx = sheet?.k === 'opts' ? items.findIndex((x) => x.id === sheet.id) : -1;
  const optItem = optItemIdx >= 0 ? items[optItemIdx] : null;
  const optEv = optItem ? evaluate(optItem) : null;
  const optsSheet = optItem && (
    <BottomSheet
      open
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>{`${labelOf(optItem, optItemIdx)} 묶음·행사`}</BottomSheet.Header>}
      cta={<BottomSheet.CTA onClick={() => setSheet(null)}>다 했어요</BottomSheet.CTA>}
    >
      <div className="sheet">
        <p className="opt-sum" role="status">
          {optEv?.ok ? `실제로: ${priceText(optEv.cost)} 내고 ${qtyText(optEv.qty, optEv.family)} 받아요` : '가격과 양을 넣으면 실제로 내는 돈과 받는 양을 보여 드려요'}
        </p>
        <p className="field-label" id="packs-label">
          한 묶음에 몇 개?
        </p>
        <div className="stepper" role="group" aria-labelledby="packs-label">
          <button type="button" aria-label="묶음 개수 줄이기" disabled={optItem.packs <= 1} onClick={() => setItem(optItem.id, { packs: Math.max(1, optItem.packs - 1) })}>
            −
          </button>
          <b aria-live="polite">{optItem.packs}개</b>
          <button type="button" aria-label="묶음 개수 늘리기" disabled={optItem.packs >= MAX_PACKS} onClick={() => setItem(optItem.id, { packs: Math.min(MAX_PACKS, optItem.packs + 1) })}>
            +
          </button>
        </div>
        <div className="quick" aria-label="자주 쓰는 묶음">
          {[1, 2, 3, 4, 6, 10].map((n) => (
            <button key={n} type="button" className={`chip-btn ${optItem.packs === n ? 'on' : ''}`} aria-pressed={optItem.packs === n} onClick={() => setItem(optItem.id, { packs: n })}>
              {n === 1 ? '낱개' : `${n}개 묶음`}
            </button>
          ))}
        </div>
        <p className="hint">가격은 묶음 전체 값, 양은 한 개의 양으로 넣어요. 예: 200ml 우유 6개 묶음 7,800원 → 가격 7,800 · 양 200ml · 6개 묶음</p>
        <p className="field-label" id="promo-label">
          행사
        </p>
        <div className="kind-pick" role="radiogroup" aria-labelledby="promo-label">
          {PROMO_KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={optItem.promo === k} className={optItem.promo === k ? 'on' : ''} onClick={() => setItem(optItem.id, { promo: k as PromoKind })}>
              {PROMO_NAME[k]}
            </button>
          ))}
        </div>
        {optItem.promo === 'nm' && (
          <div className="nm-row">
            <NumField label="몇 개 사면" value={optItem.n} unit="개" error={optEv?.errors.n} onChange={(v) => setItem(optItem.id, { n: cut(v.replace(/\D/g, ''), 2) })} numeric />
            <span className="plus-sign" aria-hidden="true">
              +
            </span>
            <NumField label="몇 개 더" value={optItem.m} unit="개" error={optEv?.errors.m} onChange={(v) => setItem(optItem.id, { m: cut(v.replace(/\D/g, ''), 2) })} numeric />
          </div>
        )}
        {optItem.promo === 'pct' && <NumField label="몇 % 할인" value={optItem.off} unit="%" error={optEv?.errors.off} onChange={(v) => setItem(optItem.id, { off: numOnly(v) })} />}
        {optItem.promo === 'won' && <NumField label="한 묶음 값에서 몇 원 할인" value={optItem.off} unit="원" error={optEv?.errors.off} onChange={(v) => setItem(optItem.id, { off: numOnly(v) })} onBlur={() => setItem(optItem.id, { off: tidyPrice(optItem.off) })} />}
      </div>
    </BottomSheet>
  );

  const shareSheet = sheet?.k === 'share' && okResult && (
    <BottomSheet
      open
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>결과 보내기</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={busy} onClick={() => doShare(false)}>
          공유하기
        </BottomSheet.CTA>
      }
    >
      <div className="sheet">
        <pre className="share-preview" tabIndex={0} aria-label="보낼 글 미리 보기">
          {shareText(items, bases)}
        </pre>
        <button type="button" className="text-btn" onClick={() => doShare(true)}>
          글만 복사하기
        </button>
      </div>
    </BottomSheet>
  );

  const clearSheet = (
    <BottomSheet
      open={sheet?.k === 'clear'}
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>기록을 모두 지울까요?</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA
          onClick={() => {
            const before = data;
            setData((d) => ({ ...d, history: [] }));
            setSheet(null);
            setToast({ msg: '기록을 모두 지웠어요', undo: before });
          }}
        >
          모두 지우기
        </BottomSheet.CTA>
      }
    >
      {sheet?.k === 'clear' && (
        <div className="sheet">
          <p>최근 비교 기록 {history.length}개를 지워요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.</p>
        </div>
      )}
    </BottomSheet>
  );

  const aboutSheet = (
    <BottomSheet open={sheet?.k === 'about'} onClose={() => setSheet(null)} header={<BottomSheet.Header>이렇게 계산해요</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => setSheet(null)}>알겠어요</BottomSheet.CTA>}>
      {sheet?.k === 'about' && (
        <div className="sheet">
          <ul className="about-list">
            <li>
              <b>실제로 내는 돈 ÷ 실제로 받는 양</b>을 같은 기준(100g·100ml·1개 등)으로 바꿔 견줘요.
            </li>
            <li>g과 kg, ml와 L는 바꿔서 계산해요. 무게와 부피처럼 종류가 다르면 비교하지 않아요.</li>
            <li>묶음: 가격은 묶음 전체 값, 양은 한 개의 양이에요. 1+1은 한 개 값으로 두 개, 2+1은 두 개 값으로 세 개를 받는다고 계산해요.</li>
            <li>화면에는 원 단위로 반올림해 보여 주지만, 어느 쪽이 싼지는 반올림 전 값으로 정해요.</li>
            <li>{DISCLAIMER} 가게 표시 가격·용량과 다를 수 있으니 살 때 한 번 더 확인해 주세요.</li>
            <li>입력한 값과 기록은 이 휴대폰에만 저장돼요. 서버로 보내지 않아요.</li>
          </ul>
        </div>
      )}
    </BottomSheet>
  );

  const sheets = (
    <>
      {optsSheet}
      {shareSheet}
      {clearSheet}
      {aboutSheet}
    </>
  );

  // ── 최근 기록 ──
  if (screen === 'history') {
    return (
      <div className="app page">
        <Bar title="최근 비교 기록" onBack={back} />
        {!history.length ? (
          <section className="empty">
            <TagsArt size={110} />
            <p className="empty-title">아직 기록이 없어요</p>
            <p>비교한 뒤 '기록에 남기기'나 '새로 비교'를 누르면 여기에 남아요. 최근 20개까지 둬요.</p>
          </section>
        ) : (
          <>
            <p className="hint pad-x">눌러서 다시 열면 그 값으로 이어서 비교해요. 최근 20개까지 남아요.</p>
            <ul className="rec-list">
              {history.map((rec) => {
                const r = compare(rec.items, rec.bases);
                const names = rec.items.map((it, i) => labelOf(it, i)).join(' · ');
                return (
                  <li key={rec.id} className="rec">
                    <button type="button" className="rec-main" onClick={() => openRecord(rec)}>
                      <span className="rec-when">{whenText(rec.at, now)}</span>
                      <b className="rec-title">{r.kind === 'ok' ? r.sentence.text : needText(r)}</b>
                      <span className="rec-names">{names}</span>
                    </button>
                    <button type="button" className="icon-btn rec-del" aria-label={`${whenText(rec.at, now)} 기록 지우기`} onClick={() => deleteRecord(rec)}>
                      <CloseIcon />
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="links">
              <button type="button" className="text-btn danger" onClick={() => setSheet({ k: 'clear' })}>
                기록 모두 지우기
              </button>
            </div>
          </>
        )}
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 홈: 비교 ──
  const famName = (f: Family) => FAMILY_NAME[f];
  const s = okResult?.sentence;
  const maxPer = okResult ? Math.max(...okResult.rows.map((r) => r.per)) : 1;
  const verdictEl = s ? (
    s.same ? (
      <>{s.text}</>
    ) : (
      <>
        <b className="win">{s.win}</b>
        {josa(s.win, '이', '가')} <b>{s.lose}</b>보다 {s.tiny ? (
          <>아주 조금 싸요. 거의 같아요</>
        ) : (
          <>
            {s.base}당 <b className="win">{s.diff}({s.pct})</b> 싸요
          </>
        )}
      </>
    )
  ) : null;

  return (
    <div className={`app page has-cta ${typing ? 'typing' : ''}`} onFocusCapture={(e) => e.target instanceof HTMLInputElement && setTyping(true)} onBlurCapture={(e) => e.target instanceof HTMLInputElement && setTyping(false)}>
      <header className="top">
        <h1>단가 비교</h1>
        <div className="top-actions">
          <button type="button" className="top-btn" aria-label={`최근 기록 ${history.length}개`} onClick={() => go('history')}>
            <ClockIcon />
            <span>기록</span>
          </button>
          <button type="button" className="top-btn" aria-label="새로 비교" onClick={reset}>
            <ResetIcon />
            <span>새로</span>
          </button>
        </div>
      </header>

      {blank && (
        <section className="intro">
          <TagsArt />
          <p className="intro-title">어느 쪽이 더 싼지 바로 알려 드려요</p>
          <p>가격과 양만 넣으면 100g·100ml·1개당 값으로 바꿔 견줘요.</p>
          <div className="quick center" aria-label="예시로 해 보기">
            {(['milk', 'tissue'] as ExampleId[]).map((id) => (
              <button key={id} type="button" className="chip-btn" onClick={() => loadExample(id)}>
                예시: {EXAMPLES[id].title}
              </button>
            ))}
          </div>
        </section>
      )}

      {items.map((it, i) => {
        const ev = evaluate(it);
        const row = rowOf(it.id);
        const label = labelOf(it, i);
        const partly = !ev.ok && !ev.empty && ev.missing.length > 0;
        const famOff = result.kind === 'mixed' && ev.ok;
        return (
          <section key={it.id} className={`card item ${row?.cheapest && !okResult?.allSame ? 'win' : ''} ${flash ? 'flash' : ''}`} aria-label={`${label} 상품`}>
            <div className="item-head">
              <span className="letter" aria-hidden="true">
                {LABELS[i]}
              </span>
              <input
                className="name-in"
                value={it.name}
                placeholder="이름(선택)"
                aria-label={`${LABELS[i]} 상품 이름(선택)`}
                enterKeyHint="next"
                onChange={(e) => setItem(it.id, { name: cleanName(cut(e.target.value, NAME_MAX)) })}
              />
              {row?.cheapest && !okResult?.allSame && (
                <span className="tag good">
                  <CheckMark />
                  가장 싸요
                </span>
              )}
              {items.length > 2 && (
                <button type="button" className="icon-btn small" aria-label={`${label} 빼기`} onClick={() => removeItem(it.id)}>
                  <CloseIcon />
                </button>
              )}
            </div>
            <div className="fields">
              <NumField label="가격" value={it.price} unit="원" error={ev.errors.price} onChange={(v) => setItem(it.id, { price: numOnly(v) })} onBlur={() => setItem(it.id, { price: tidyPrice(it.price) })} />
              <NumField label="양(한 개)" value={it.amount} unit={UNIT_INFO[it.unit].label.replace('(장)', '')} error={ev.errors.amount} onChange={(v) => setItem(it.id, { amount: numOnly(v) })} />
            </div>
            <div className="unit-pick" role="radiogroup" aria-label={`${label} 단위`}>
              {UNITS.map((u) => (
                <button key={u} type="button" role="radio" aria-checked={it.unit === u} className={it.unit === u ? 'on' : ''} onClick={() => setItem(it.id, { unit: u })}>
                  {UNIT_INFO[u].label}
                </button>
              ))}
            </div>
            <button type="button" className={`opt-row ${it.packs > 1 || it.promo !== 'none' ? 'set' : ''}`} onClick={() => setSheet({ k: 'opts', id: it.id })}>
              <span>묶음·행사</span>
              <b>{promoSummary(it)}</b>
              <span className="chev-r" aria-hidden="true" />
            </button>
            {(ev.errors.n || ev.errors.m || ev.errors.off) && <p className="err">행사 칸을 확인해 주세요: {ev.errors.n || ev.errors.m || ev.errors.off}</p>}
            {partly && <p className="item-note">{ev.missing.includes('price') ? '가격' : '양'}을 넣으면 비교에 들어가요</p>}
            {famOff && <p className="item-note warn">{FAMILY_NAME[ev.family]} 단위</p>}
            {row && okResult && (
              <p className="item-per">
                {okResult.base.label}당 <b>{won(row.per)}</b>
                {!row.cheapest && <span> · 가장 싼 것보다 {won(row.more)} 더</span>}
              </p>
            )}
          </section>
        );
      })}

      <div className="add-wrap">
        <button type="button" className="add-btn" disabled={items.length >= MAX_ITEMS} onClick={addItem}>
          <PlusIcon />
          {items.length >= MAX_ITEMS ? `${MAX_ITEMS}개까지 비교할 수 있어요` : '하나 더 비교하기'}
        </button>
      </div>

      {/* ── 결과 ── */}
      <section id="result" className={`card result ${okResult ? '' : 'pending'}`} aria-label="비교 결과" aria-live="polite">
        <div className="result-head">
          <h2>비교 결과</h2>
          {okResult && <span className="tag">{FAMILY_NAME[okResult.family]}</span>}
        </div>
        {result.kind === 'need' && <p className="result-need">{needText(result)}</p>}
        {result.kind === 'mixed' && <p className="notice">{mixedText(result.groups, famName)}</p>}
        {okResult && (
          <>
            {BASES[okResult.family].length > 1 && (
              <div className="seg base-seg" role="group" aria-label="얼마당으로 볼까요">
                <p className="base-label">얼마당 값으로 볼까요?</p>
                <SegmentedControl value={okResult.base.id} onChange={(v) => setBase(okResult.family, v)}>
                  {BASES[okResult.family].map((b) => (
                    <SegmentedControl.Item key={b.id} value={b.id}>
                      {b.label}
                    </SegmentedControl.Item>
                  ))}
                </SegmentedControl>
              </div>
            )}
            <p className="verdict">{verdictEl}</p>
            <ol className="rank">
              {okResult.rows.map((r) => (
                <li key={r.id} className={r.cheapest ? 'best' : ''}>
                  <span className="place" aria-label={`${r.place}번째`}>
                    {r.place}
                  </span>
                  <div className="rank-body">
                    <div className="rank-top">
                      <b className="rank-name">{r.label}</b>
                      <b className="rank-per">{won(r.per)}</b>
                    </div>
                    <span className="rank-bar" aria-hidden="true">
                      <i style={{ width: `${Math.max(4, (r.per / maxPer) * 100)}%` }} />
                    </span>
                    <span className="rank-sub">
                      {r.detail}
                      {r.cheapest ? (okResult.allSame ? ' · 모두 같아요' : ' · 가장 싸요') : ` · ${won(r.more)} 더`}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
            <p className="hint">{DISCLAIMER} 가게 표시와 다를 수 있으니 살 때 한 번 더 확인해 주세요.</p>
            <div className="row2">
              <Button size="large" variant="weak" className="weak-btn" onClick={saveNow}>
                기록 남기기
              </Button>
              <Button size="large" onClick={() => setSheet({ k: 'share' })}>
                결과 보내기
              </Button>
            </div>
          </>
        )}
      </section>

      <div className="links">
        <button type="button" className="text-btn" onClick={() => setSheet({ k: 'about' })}>
          어떻게 계산하나요?
        </button>
        {!blank && (
          <button type="button" className="text-btn" onClick={() => loadExample('detergent')}>
            예시 4가지 넣어 보기
          </button>
        )}
      </div>
      <p className="foot">
        {APP_TITLE} · 로그인 없이 이 휴대폰에만 저장돼요.
      </p>

      {!typing && (
        <div className={`verdict-bar ${okResult ? 'ok' : ''} ${resultSeen ? 'away' : ''}`} aria-hidden={resultSeen || undefined}>
          <p className="vb-text" aria-hidden="true">
            {okResult ? verdictEl : needText(result)}
          </p>
          {okResult && (
            <button type="button" className="vb-btn" onClick={() => document.getElementById('result')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              결과 보기
            </button>
          )}
        </div>
      )}
      {sheets}
      {toastEl}
    </div>
  );
}

function NumField({ label, value, unit, error, onChange, onBlur, numeric }: { label: string; value: string; unit: string; error?: string; onChange: (v: string) => void; onBlur?: () => void; numeric?: boolean }) {
  return (
    <label className={`field ${error ? 'bad' : ''}`}>
      <span className="field-name">{label}</span>
      <span className="in-wrap">
        <input value={value} inputMode={numeric ? 'numeric' : 'decimal'} autoComplete="off" placeholder="0" aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} />
        <em aria-hidden="true">{unit}</em>
      </span>
      {error && <span className="err">{error}</span>}
    </label>
  );
}
