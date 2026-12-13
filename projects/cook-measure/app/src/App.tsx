import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { CloseIcon, CupArt, StarIcon } from './Art';
import { amountError, biggerHint, convertAll, numText, parseAmount } from './lib/convert';
import { GROUPS, INGREDIENT, INGREDIENTS, PICK_UNITS, ROUGH_NOTICE, UNIT, UNITS, type UnitId } from './lib/ingredients';
import { EXAMPLE_RECIPE, MAX_SERVINGS, factorText, scaleText, scaledShare } from './lib/scale';
import { BACKUP_KEY, STORE_KEY, TEXT_MAX, addFav, emptyData, newId, removeFav, restore, sameConv, serialize, type Conv, type Data, type Fav } from './lib/store';
import { useBackNav } from './lib/backNav';
import { haptic, inToss, loadItem, saveItem, shareText } from './lib/toss';

export const APP_TITLE = '요리 계량 변환기';

type Tab = 'convert' | 'scale' | 'favs';
type Sheet = null | 'ingredient' | 'table' | 'clearRecipe';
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
    const accent = dark ? '#ffb27a' : '#b94d10';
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

const QUICK = ['1/4', '1/3', '1/2', '1', '2', '3'];
const cut = (s: string, max: number) => Array.from(s).slice(0, max).join('');

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>('convert');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      const r = restore(raw);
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

  // 휴대폰 '뒤로': 시트 → 첫 탭(계량 변환) → 앱 닫기
  useBackNav(tab !== 'convert' || sheet !== null, () => {
    if (sheet) {
      setSheet(null);
      return tab !== 'convert';
    }
    setTab('convert');
    return false;
  });

  const goTab = (t: Tab) => {
    setTab(t);
    setToast(null);
    window.scrollTo(0, 0);
  };

  const last = data.last;
  const setLast = (p: Partial<Conv>) => setData((d) => ({ ...d, last: { ...d.last, ...p } }));
  const ing = INGREDIENT[last.ing] ?? INGREDIENT.water;
  const err = amountError(last.amount);
  const amount = err ? null : parseAmount(last.amount);
  const rows = amount !== null ? convertAll(amount, last.unit, ing.id) : [];
  const isFav = data.favs.some((f) => sameConv(f, last));
  const hint = amount !== null ? biggerHint(amount, last.unit) : null;
  const mainRow = rows.find((r) => r.unit.kind !== UNIT[last.unit].kind) ?? rows[0];

  const toggleFav = () => {
    if (err) return;
    haptic(isFav ? 'tickWeak' : 'success');
    if (isFav) {
      const before = data;
      setData((d) => ({ ...d, favs: d.favs.filter((f) => !sameConv(f, d.last)) }));
      setToast({ msg: '즐겨찾기에서 뺐어요', undo: before });
    } else {
      setData((d) => addFav(d, d.last, newId(), Date.now()));
      setToast({ msg: '즐겨찾기에 담았어요' });
    }
  };

  const openFav = (f: Fav) => {
    haptic();
    setLast({ ing: f.ing, amount: f.amount, unit: f.unit });
    goTab('convert');
  };

  const deleteFav = (f: Fav) => {
    const before = data;
    setData((d) => removeFav(d, f.id));
    setToast({ msg: `${INGREDIENT[f.ing].name} ${f.amount}${UNIT[f.unit].label} 지웠어요`, undo: before });
  };

  // ── 인분 조절 ──
  const recipe = data.recipe;
  const setRecipe = (p: Partial<Data['recipe']>) => setData((d) => ({ ...d, recipe: { ...d.recipe, ...p } }));
  const scaled = useMemo(() => scaleText(recipe.text, recipe.from, recipe.to), [recipe.text, recipe.from, recipe.to]);
  const scaledCount = scaled.filter((l) => l.amount !== null).length;

  const doShare = async () => {
    if (busy || !scaled.length) return;
    setBusy(true);
    const r = await shareText(scaledShare(recipe.title.trim(), recipe.from, recipe.to, scaled, APP_TITLE));
    setBusy(false);
    if (r === 'copied') setToast({ msg: '바뀐 재료를 복사했어요' });
    else if (r === 'failed') setToast({ msg: '보내지 못했어요. 다시 눌러 주세요' });
  };

  const toastEl = toast && (
    <div className="toast" role="status">
      <span>{toast.msg}</span>
      {toast.undo && (
        <button
          type="button"
          className="toast-undo"
          onClick={() => {
            setData(toast.undo!);
            setToast(null);
          }}
        >
          되돌리기
        </button>
      )}
    </div>
  );

  const sheets = (
    <>
      <BottomSheet open={sheet === 'ingredient'} onClose={() => setSheet(null)} header={<BottomSheet.Header>재료 고르기</BottomSheet.Header>}>
        <div className="sheet">
          {GROUPS.map((g) => (
            <div key={g} className="ing-group">
              <p className="field-label">{g}</p>
              <div className="ing-grid">
                {INGREDIENTS.filter((i) => i.group === g).map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    className={`ing-btn ${i.id === ing.id ? 'on' : ''}`}
                    aria-pressed={i.id === ing.id}
                    onClick={() => {
                      haptic();
                      setLast({ ing: i.id });
                      setSheet(null);
                    }}
                  >
                    {i.name}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="hint">목록에 없는 재료는 비슷한 것을 골라 주세요. 예: 맛술·청주 → 물, 굵은 소금 → 설탕과 비슷한 무게.</p>
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === 'table'} onClose={() => setSheet(null)} header={<BottomSheet.Header>계량 기준표 (대략)</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => setSheet(null)}>알겠어요</BottomSheet.CTA>}>
        <div className="sheet">
          <p className="notice">{ROUGH_NOTICE}</p>
          <p className="field-label">단위 (한국 기준)</p>
          <table className="kv-table">
            <tbody>
              {UNITS.filter((u) => u.kind === 'volume' && u.id !== 'ml').map((u) => (
                <tr key={u.id}>
                  <th scope="row">1{u.label}</th>
                  <td>{u.rough ? '약 ' : ''}{numText(u.size, 0)}ml</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="field-label">재료별 1큰술 · 1컵 무게 (대략)</p>
          <table className="kv-table">
            <tbody>
              {INGREDIENTS.map((i) => (
                <tr key={i.id}>
                  <th scope="row">
                    {i.name}
                    {i.note && <small>{i.note}</small>}
                  </th>
                  <td>
                    {numText(15 * i.density, 0)}g · {numText(200 * i.density, 0)}g
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="hint">계량컵 1컵은 미국식(약 240ml)이 아닌 한국 기준 200ml예요. 가루는 체 치지 않고 살살 떠서 위를 깎은 양, 장류는 꾹 누르지 않은 양 기준이에요. 요리책·식품 계량표에서 흔히 쓰는 값을 반올림했어요.</p>
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'clearRecipe'}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>재료 목록을 비울까요?</BottomSheet.Header>}
        cta={
          <BottomSheet.CTA
            onClick={() => {
              const before = data;
              setRecipe({ text: '', title: '' });
              setSheet(null);
              setToast({ msg: '재료 목록을 비웠어요', undo: before });
            }}
          >
            비우기
          </BottomSheet.CTA>
        }
      >
        <div className="sheet">
          <p>적어 둔 재료가 모두 지워져요. 바로 아래 알림에서 되돌릴 수 있어요.</p>
        </div>
      </BottomSheet>
    </>
  );

  if (!loaded) return <div className="app page boot" />;

  return (
    <div className="app page">
      <header className="top">
        <h1>{tab === 'convert' ? '계량 변환' : tab === 'scale' ? '인분 조절' : '즐겨찾기'}</h1>
        <button type="button" className="top-btn" onClick={() => setSheet('table')}>
          기준표
        </button>
      </header>
      <div className="tabs seg">
        <SegmentedControl value={tab} onChange={(v) => goTab(v as Tab)}>
          <SegmentedControl.Item value="convert">계량 변환</SegmentedControl.Item>
          <SegmentedControl.Item value="scale">인분 조절</SegmentedControl.Item>
          <SegmentedControl.Item value="favs">{`즐겨찾기${data.favs.length ? ` ${data.favs.length}` : ''}`}</SegmentedControl.Item>
        </SegmentedControl>
      </div>

      {tab === 'convert' && (
        <>
          {!data.introDone && (
            <section className="card intro">
              <CupArt size={88} />
              <p className="intro-title">“설탕 1컵은 몇 g?” 바로 알려 드려요</p>
              <p>재료와 양, 단위를 고르면 g·ml·컵·큰술·작은술·종이컵·밥숟가락으로 한 번에 바꿔요.</p>
              <Button size="medium" variant="weak" className="weak-btn" onClick={() => setData((d) => ({ ...d, introDone: true }))}>
                알겠어요
              </Button>
            </section>
          )}

          <section className="card">
            <button type="button" className="ing-pick" onClick={() => setSheet('ingredient')} aria-label={`재료: ${ing.name}. 눌러서 바꾸기`}>
              <span className="ing-pick-label">재료</span>
              <b>{ing.name}</b>
              <span className="chev-r" aria-hidden="true" />
            </button>
            {ing.note && <p className="hint">{ing.note}</p>}

            <label className={`field ${err && last.amount.trim() ? 'bad' : ''}`}>
              <span className="field-name">양</span>
              <span className="in-wrap">
                <input
                  value={last.amount}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="예: 1, 1.5, 1/2"
                  aria-invalid={!!err}
                  onChange={(e) => setLast({ amount: cut(e.target.value, 12) })}
                />
                <em aria-hidden="true">{UNIT[last.unit].label}</em>
              </span>
              {err && last.amount.trim() && <span className="err">{err}</span>}
            </label>
            <div className="quick" role="group" aria-label="자주 쓰는 양">
              {QUICK.map((q) => (
                <button key={q} type="button" className={`chip-btn ${last.amount.trim() === q ? 'on' : ''}`} onClick={() => (haptic(), setLast({ amount: q }))}>
                  {q}
                </button>
              ))}
            </div>

            <p className="field-name">단위</p>
            <div className="unit-pick" role="group" aria-label="단위">
              {PICK_UNITS.map((id) => (
                <button key={id} type="button" className={last.unit === id ? 'on' : ''} aria-pressed={last.unit === id} onClick={() => (haptic(), setLast({ unit: id as UnitId }))}>
                  {UNIT[id].label}
                </button>
              ))}
            </div>
          </section>

          <section className="card result" aria-live="polite">
            {amount === null ? (
              <p className="result-need">양을 넣으면 여기에 바뀐 값이 나와요.</p>
            ) : (
              <>
                <div className="result-head">
                  <p className="big-line">
                    {ing.name} {last.amount.trim()}
                    {UNIT[last.unit].label}
                    {mainRow && (
                      <>
                        {' '}= <b>{mainRow.approx ? '약 ' : ''}{mainRow.text}{mainRow.unit.label}</b>
                      </>
                    )}
                  </p>
                  <button type="button" className={`icon-btn star ${isFav ? 'on' : ''}`} aria-pressed={isFav} aria-label={isFav ? '즐겨찾기에서 빼기' : '즐겨찾기에 담기'} onClick={toggleFav}>
                    <StarIcon on={isFav} />
                  </button>
                </div>
                {hint && <p className="hint-line">{hint}</p>}
                <ul className="conv-list">
                  {rows.map((r) => (
                    <li key={r.unit.id}>
                      <b className="conv-val">
                        {r.approx && <small>약 </small>}
                        {r.text}
                        <span className="conv-u">{r.unit.label}</span>
                      </b>
                    </li>
                  ))}
                </ul>
                <p className="hint">{UNIT[last.unit].kind === 'volume' ? 'g 값은' : 'ml·컵·숟가락 값은'} {ing.name} 기준 대략 값이에요. 담는 방법에 따라 달라요.</p>
              </>
            )}
          </section>
        </>
      )}

      {tab === 'scale' && (
        <>
          <section className="card">
            <input className="title-in" value={recipe.title} maxLength={20} placeholder="요리 이름 (안 써도 돼요)" aria-label="요리 이름" onChange={(e) => setRecipe({ title: cut(e.target.value, 20) })} />
            <div className="serv-row">
              <Stepper label="원래" value={recipe.from} onChange={(n) => setRecipe({ from: n })} />
              <Stepper label="바꿀" value={recipe.to} onChange={(n) => setRecipe({ to: n })} />
            </div>
            <p className="factor" role="status">
              재료 양 <b>{factorText(recipe.from, recipe.to)}</b>
            </p>
            <label className="field">
              <span className="field-name">재료 (한 줄에 하나씩)</span>
              <textarea
                className="recipe-in"
                value={recipe.text}
                rows={6}
                placeholder={'간장 2큰술\n물 2와 1/2컵\n두부 1/2모\n소금 약간'}
                onChange={(e) => setRecipe({ text: cut(e.target.value, TEXT_MAX) })}
              />
            </label>
            <div className="row2">
              <Button
                size="medium"
                variant="weak"
                className="weak-btn"
                onClick={() => {
                  haptic();
                  setRecipe({ title: EXAMPLE_RECIPE.title, from: EXAMPLE_RECIPE.servings, to: 4, text: EXAMPLE_RECIPE.text });
                }}
              >
                예시 넣기
              </Button>
              <Button size="medium" variant="weak" className="weak-btn" disabled={!recipe.text.trim()} onClick={() => setSheet('clearRecipe')}>
                비우기
              </Button>
            </div>
          </section>

          {scaled.length > 0 ? (
            <section className="card result">
              <div className="result-head">
                <h2>
                  {recipe.title.trim() ? `${recipe.title.trim()} ` : ''}
                  {recipe.to}인분 재료
                </h2>
                <span className="tag">
                  {recipe.from}→{recipe.to}인분 · {factorText(recipe.from, recipe.to)}
                </span>
              </div>
              <ul className="scaled-list">
                {scaled.map((l, i) => (
                  <li key={i} className={l.amount === null ? 'same' : ''}>
                    <b>{l.text}</b>
                    {l.amount !== null && l.changed && <small>원래 {l.raw}</small>}
                  </li>
                ))}
              </ul>
              {scaledCount < scaled.length && <p className="hint">숫자가 없는 줄(약간·적당량)은 그대로 두었어요.</p>}
              <p className="hint">양은 대략이에요. 간은 맛보며 맞춰 주세요. 끓이는 시간은 양에 따라 달라질 수 있어요.</p>
              <Button display="block" size="large" disabled={busy} onClick={doShare}>
                바뀐 재료 보내기
              </Button>
            </section>
          ) : (
            <section className="empty">
              <CupArt size={96} />
              <p className="empty-title">재료를 적어 주세요</p>
              <p>“간장 2큰술”처럼 한 줄에 하나씩 적으면 인분에 맞게 양을 바꿔 드려요. ‘예시 넣기’로 먼저 봐도 좋아요.</p>
            </section>
          )}
        </>
      )}

      {tab === 'favs' &&
        (data.favs.length === 0 ? (
          <section className="empty">
            <CupArt size={96} />
            <p className="empty-title">아직 즐겨찾기가 없어요</p>
            <p>계량 변환 결과 옆의 별을 누르면 자주 보는 변환을 여기에 모아 둬요. 30개까지 남아요.</p>
            <Button size="medium" variant="weak" className="weak-btn" onClick={() => goTab('convert')}>
              계량 변환하러 가기
            </Button>
          </section>
        ) : (
          <>
            <p className="hint pad-x">눌러서 열면 그 값으로 다시 바꿔 볼 수 있어요.</p>
            <ul className="rec-list">
              {data.favs.map((f) => {
                const a = parseAmount(f.amount);
                const fr = a !== null ? convertAll(a, f.unit, f.ing) : [];
                const top = fr.filter((r) => r.unit.kind !== UNIT[f.unit].kind).slice(0, 1).concat(fr.filter((r) => r.unit.kind === UNIT[f.unit].kind && r.unit.fraction).slice(0, 2));
                const label = `${INGREDIENT[f.ing].name} ${f.amount}${UNIT[f.unit].label}`;
                return (
                  <li key={f.id} className="rec">
                    <button type="button" className="rec-main" onClick={() => openFav(f)}>
                      <b className="rec-title">{label}</b>
                      <span className="rec-names">{top.map((r) => `${r.approx ? '약 ' : ''}${r.text}${r.unit.label}`).join(' · ')}</span>
                    </button>
                    <button type="button" className="icon-btn rec-del" aria-label={`${label} 지우기`} onClick={() => deleteFav(f)}>
                      <CloseIcon />
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ))}

      <p className="foot">
        {APP_TITLE} · 모든 값은 대략이에요 · 로그인 없이 이 휴대폰에만 저장돼요.
      </p>
      {sheets}
      {toastEl}
    </div>
  );
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="serv" role="group" aria-label={`${label} 인분`}>
      <span className="serv-label">{label}</span>
      <div className="stepper">
        <button type="button" aria-label={`${label} 인분 줄이기`} disabled={value <= 1} onClick={() => (haptic(), onChange(Math.max(1, value - 1)))}>
          −
        </button>
        <b aria-live="polite">{value}인분</b>
        <button type="button" aria-label={`${label} 인분 늘리기`} disabled={value >= MAX_SERVINGS} onClick={() => (haptic(), onChange(Math.min(MAX_SERVINGS, value + 1)))}>
          +
        </button>
      </div>
    </div>
  );
}
