import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button, ColorSchemeArea, ListHeader, ListRow, Paragraph, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { MAX_AMOUNT, MAX_ITEMS, MAX_PEOPLE, MAX_ROUND, roundOf, roundSums, roundingNote, settle, simpleSplit, summaryText, won, type Absorb, type Item } from './lib/settle';
import { STORE_KEY, addPerson, emptySaved, loadPast, removePerson, restore, startNew, todayKst, type Mode, type Saved } from './lib/store';
import { cardMessage, dayLabel, detailCard, drawCard, simpleCard, type CardModel } from './lib/shareCard';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard, shareText } from './lib/toss';

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** 입력 글에서 숫자만(최대 10억) */
const num = (s: string) => {
  const n = Number(s.replace(/[^\d]/g, '').slice(0, 10));
  return Number.isFinite(n) ? Math.min(n, MAX_AMOUNT) : 0;
};

/** 처음 써 보는 사람을 위한 예시 모임 */
function example(d: Saved): Saved {
  return {
    ...d,
    guide: true,
    mode: 'detail',
    title: '금요일 회식',
    names: ['나', '민수', '지영', '현우'],
    unit: 100,
    absorb: 'receiver',
    items: [
      { id: newId(), name: '삼겹살', amount: 128_000, payer: 0, sharers: [], round: 1 },
      { id: newId(), name: '맥주·소주', amount: 36_000, payer: 0, sharers: [0, 1, 3], round: 1 },
      { id: newId(), name: '노래방', amount: 45_000, payer: 1, sharers: [0, 1, 2], round: 2 },
      { id: newId(), name: '편의점 아이스크림', amount: 8_900, payer: 2, sharers: [0, 1, 2], round: 3 },
    ],
  };
}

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

/** 같은 이름이 있으면 (2), (3)을 붙여 헷갈리지 않게 */
function displayNames(raw: string[]): string[] {
  const seen = new Map<string, number>();
  return raw.map((n, i) => {
    const base = n.trim() || `${i + 1}번`;
    const k = (seen.get(base) ?? 0) + 1;
    seen.set(base, k);
    return k > 1 ? `${base}(${k})` : base;
  });
}

interface Form {
  editing: string | null;
  round: number;
  name: string;
  amount: string;
  payer: number;
  /** 이 항목에서 빠지는 사람 */
  excluded: number[];
}
const emptyForm = (round = 1, payer = 0): Form => ({ editing: null, round, name: '', amount: '', payer, excluded: [] });

function Main() {
  const [data, setData] = useState<Saved>(emptySaved);
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState('');
  const [formMsg, setFormMsg] = useState('');
  const [form, setForm] = useState<Form>(emptyForm);
  const [shareImg, setShareImg] = useState('');
  const lock = useRef(false); // 연타 막기(항목 넣기)
  const sharing = useRef(false);
  const formRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      setData(restore(raw));
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data, loaded]);

  const n = data.names.length;
  const names = useMemo(() => displayNames(data.names), [data.names]);
  const result = useMemo(() => settle(n, data.items, data.unit, data.absorb), [n, data.items, data.unit, data.absorb]);
  const rounds = useMemo(() => roundSums(data.items, n), [data.items, n]);
  const sp = data.simple;
  const simple = simpleSplit(sp.total, sp.people, sp.unit, sp.round);
  const maxRound = data.items.reduce((m, it) => Math.max(m, roundOf(it)), 1);
  const roundChoices = Array.from({ length: Math.min(MAX_ROUND, Math.max(maxRound + 1, form.round)) }, (_, i) => i + 1);
  const payer = Math.min(form.payer, n - 1);
  const excluded = form.excluded.filter((i) => i < n);
  const note = roundingNote(result, names, data.unit, data.absorb);

  const set = (patch: Partial<Saved>) => setData((d) => ({ ...d, ...patch }));
  // 연타해도 바로 앞 값에 더하도록 함수로도 받는다
  const setSimple = (patch: Partial<Saved['simple']> | ((v: Saved['simple']) => Partial<Saved['simple']>)) =>
    setData((d) => ({ ...d, simple: { ...d.simple, ...(typeof patch === 'function' ? patch(d.simple) : patch) } }));
  const setMode = (mode: Mode) => {
    setStatus('');
    setShareImg('');
    set({ mode });
  };
  const closeGuide = () => {
    haptic();
    set({ guide: true });
  };
  const fillExample = () => {
    haptic('success');
    setData((d) => example(d));
    setForm(emptyForm(1, 0));
    setStatus('예시 모임을 채웠어요. 이름과 금액을 바꿔 써 보세요.');
  };

  const setName = (i: number, v: string) => setData((d) => ({ ...d, names: d.names.map((x, j) => (j === i ? v.slice(0, 10) : x)) }));
  const onAddPerson = () => {
    if (n >= MAX_PEOPLE) return;
    haptic();
    setData((d) => ({ ...d, ...addPerson(d) }));
    if (data.items.some((it) => it.sharers.length === 0)) setStatus("새 사람은 '모두' 나누는 항목에도 들어가요. 빠져야 하면 그 항목을 고쳐 주세요.");
  };
  const onRemovePerson = (i: number) => {
    if (n <= 2) return;
    haptic('tickMedium');
    const lost = data.items.filter((it) => it.payer === i).length;
    setData((d) => ({ ...d, ...removePerson(d, i) }));
    setForm((f) => emptyForm(f.round, 0));
    setFormMsg('');
    setStatus(lost ? `${names[i]}님이 낸 항목 ${lost}개도 함께 뺐어요.` : '');
  };

  /** 차수를 고르면 그 차수 마지막 항목의 '빠진 사람'을 그대로 가져온다(2차 안 간 사람 한 번만 고르기) */
  const pickRound = (r: number) => {
    haptic();
    const last = [...data.items].reverse().find((it) => roundOf(it) === r && it.id !== form.editing);
    setForm((f) => ({ ...f, round: r, excluded: f.editing ? f.excluded : last && last.sharers.length ? Array.from({ length: n }, (_, i) => i).filter((i) => !last.sharers.includes(i)) : [] }));
  };
  const toggleExcluded = (i: number) => {
    haptic();
    setForm((f) => ({ ...f, excluded: f.excluded.includes(i) ? f.excluded.filter((x) => x !== i) : [...f.excluded, i] }));
  };

  const submitItem = () => {
    if (lock.current) return;
    const amount = num(form.amount);
    if (!amount) {
      haptic('error');
      setFormMsg('금액을 넣어 주세요.');
      return;
    }
    const sharers = Array.from({ length: n }, (_, i) => i).filter((i) => !excluded.includes(i));
    if (sharers.length === 0) {
      haptic('error');
      setFormMsg('한 명은 나눠 내야 해요. 빠진 사람을 하나 풀어 주세요.');
      return;
    }
    if (!form.editing && data.items.length >= MAX_ITEMS) {
      setFormMsg(`항목은 ${MAX_ITEMS}개까지 넣을 수 있어요.`);
      return;
    }
    lock.current = true;
    setTimeout(() => (lock.current = false), 400);
    const item: Item = {
      id: form.editing ?? newId(),
      name: form.name.trim().slice(0, 20) || `${form.round}차 항목`,
      amount,
      payer,
      sharers: sharers.length === n ? [] : sharers,
      round: form.round,
    };
    setData((d) => ({ ...d, items: form.editing ? d.items.map((x) => (x.id === form.editing ? item : x)) : [...d.items, item] }));
    haptic('success');
    setForm((f) => ({ ...emptyForm(f.round, payer), excluded: f.editing ? [] : f.excluded }));
    setFormMsg('');
    setStatus(form.editing ? `'${item.name}' 항목을 고쳤어요.` : '');
  };
  const editItem = (it: Item) => {
    haptic();
    const sh = it.sharers.length ? it.sharers : [];
    setForm({
      editing: it.id,
      round: roundOf(it),
      name: it.name,
      amount: String(it.amount),
      payer: it.payer,
      excluded: sh.length ? Array.from({ length: n }, (_, i) => i).filter((i) => !sh.includes(i)) : [],
    });
    setFormMsg('');
    formRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };
  const cancelEdit = () => {
    setForm((f) => emptyForm(f.round, payer));
    setFormMsg('');
  };
  const deleteItem = () => {
    if (!form.editing) return;
    haptic('tickMedium');
    const id = form.editing;
    setData((d) => ({ ...d, items: d.items.filter((x) => x.id !== id) }));
    setForm((f) => emptyForm(f.round, payer));
    setStatus('항목을 지웠어요.');
  };
  const onStartNew = () => {
    haptic();
    setData((d) => startNew(d, todayKst(), newId()));
    setForm(emptyForm(1, 0));
    setShareImg('');
    setStatus(data.items.length ? '지금 모임은 아래 지난 모임에 저장했어요.' : '');
  };
  const onLoadPast = (id: string) => {
    haptic();
    setData((d) => loadPast(d, id, todayKst(), newId()));
    setForm(emptyForm(1, 0));
    setShareImg('');
    setStatus('지난 모임을 불러왔어요.');
    window.scrollTo?.(0, 0);
  };
  const deletePast = (id: string) => {
    haptic('tickMedium');
    setData((d) => ({ ...d, history: d.history.filter((h) => h.id !== id) }));
  };

  const doShare = async (model: CardModel, text: string) => {
    if (sharing.current) return;
    sharing.current = true;
    setStatus('정산표 카드를 만들고 있어요…');
    try {
      const url = drawCard(model);
      const r = await shareCard(url, `nbbang-${todayKst()}.png`, cardMessage(text, await appLink()));
      if (r === 'saved-shared' || r === 'web-shared') haptic('success');
      setShareImg(r === 'show-image' || r === 'copied' ? url : '');
      setStatus(
        {
          'saved-shared': '사진첩에 카드를 저장하고 공유했어요.',
          saved: '사진첩에 카드를 저장했어요.',
          'web-shared': '',
          copied: '정산 글을 복사했어요. 카드는 아래 이미지를 길게 눌러 저장해 주세요.',
          'show-image': '아래 이미지를 길게 눌러 저장해 주세요.',
          cancelled: '',
        }[r],
      );
    } catch {
      setStatus('카드를 만들지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      sharing.current = false;
    }
  };
  const simpleText = () =>
    `[N빵] 총 ${won(sp.total)} ÷ ${sp.people}명 = 1인당 ${won(simple.each)}${simple.diff > 0 ? ` (총무 +${won(simple.diff)})` : simple.diff < 0 ? ` (총무가 ${won(-simple.diff)} 더 냄)` : ''}`;
  const detailText = () => summaryText(data.title, names, result, data.unit, rounds, data.absorb);
  const shareSimpleCard = () => doShare(simpleCard(sp.total, sp.people, simple.each, simple.diff, todayKst()), simpleText());
  const shareDetailCard = () => doShare(detailCard(data.title, names, result, rounds, data.unit, data.absorb, todayKst()), detailText());
  const shareDetailText = async () => {
    if (sharing.current) return;
    sharing.current = true;
    try {
      const r = await shareText(`${detailText()}\n\n정산기: ${await appLink()}`);
      setStatus(r === 'shared' ? '' : r === 'copied' ? '정산 글을 복사했어요. 단톡방에 붙여 넣으세요.' : '공유가 막혔어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      sharing.current = false;
    }
  };

  if (!loaded) return <div className="page boot" aria-busy="true" />;

  const statusBlock = (
    <>
      <p className="note" role="status">
        {status}
      </p>
      {shareImg && (
        <figure className="share-img pop">
          <img src={shareImg} alt="정산표 카드" />
          <Button size="small" variant="weak" color="dark" onClick={() => setShareImg('')}>
            카드 닫기
          </Button>
        </figure>
      )}
    </>
  );

  return (
    <div className="page">
      <div className="head">
        <h1>N빵 정산기</h1>
        <Paragraph.Text typography="t6" color="var(--sub)">
          1차·2차, 빠진 사람까지 1분 정산
        </Paragraph.Text>
      </div>

      {!data.guide && (
        <section className="guide pop" aria-label="처음 사용 안내">
          <strong>이렇게 써요</strong>
          <ol>
            <li>
              <b>1</b>같이 간 사람 이름을 적어요
            </li>
            <li>
              <b>2</b>1차·2차 항목마다 낸 사람과 빠진 사람을 골라요
            </li>
            <li>
              <b>3</b>보낼 돈을 확인하고 정산표를 단톡방에 보내요
            </li>
          </ol>
          <p>가입 없이 바로 써요. 계산만 하고, 입력은 이 기기에만 저장돼요.</p>
          <div className="row2">
            <Button size="medium" onClick={fillExample}>
              예시로 채워 보기
            </Button>
            <Button size="medium" variant="weak" onClick={closeGuide}>
              알겠어요
            </Button>
          </div>
        </section>
      )}

      <div className="pad">
        <SegmentedControl value={data.mode} onChange={(v: string) => setMode(v as Mode)}>
          <SegmentedControl.Item value="simple">간단 N빵</SegmentedControl.Item>
          <SegmentedControl.Item value="detail">항목별 정산</SegmentedControl.Item>
        </SegmentedControl>
      </div>

      {data.mode === 'simple' && (
        <>
          <section className="card">
            <div className="tf">
              <TextField
                variant="box"
                label="총 금액"
                aria-label="총 금액"
                labelOption="sustain"
                suffix="원"
                inputMode="numeric"
                placeholder="0"
                value={sp.total ? sp.total.toLocaleString('ko-KR') : ''}
                onChange={(e) => setSimple({ total: num(e.target.value) })}
              />
            </div>
            <div className="setrow">
              <span>인원</span>
              <span className="stepper">
                <Button size="small" variant="weak" color="dark" aria-label="한 명 빼기" disabled={sp.people <= 2} onClick={() => (haptic(), setSimple((v) => ({ people: Math.max(2, v.people - 1) })))}>
                  −
                </Button>
                <b aria-live="polite">{`${sp.people}명`}</b>
                <Button size="small" variant="weak" color="dark" aria-label="한 명 더하기" disabled={sp.people >= 50} onClick={() => (haptic(), setSimple((v) => ({ people: Math.min(50, v.people + 1) })))}>
                  +
                </Button>
              </span>
            </div>
            <p className="label">끝자리 맞추기</p>
            <div className="tf">
              <SegmentedControl value={String(sp.unit)} onChange={(v: string) => setSimple({ unit: Number(v) })}>
                <SegmentedControl.Item value="1">1원</SegmentedControl.Item>
                <SegmentedControl.Item value="100">100원</SegmentedControl.Item>
                <SegmentedControl.Item value="1000">천원</SegmentedControl.Item>
              </SegmentedControl>
            </div>
            {sp.unit > 1 && (
              <>
                <p className="label">끝전은 누가?</p>
                <div className="tf">
                  <SegmentedControl value={sp.round} onChange={(v: string) => setSimple({ round: v === 'down' ? 'down' : 'up' })}>
                    <SegmentedControl.Item value="up">다 같이 조금 더</SegmentedControl.Item>
                    <SegmentedControl.Item value="down">총무가 더</SegmentedControl.Item>
                  </SegmentedControl>
                </div>
              </>
            )}
          </section>
          {sp.total > 0 ? (
            <>
              <section className="result pop" key={`${simple.each}-${sp.people}`} aria-live="polite">
                <Paragraph.Text typography="t6" color="var(--sub2)">
                  1인당
                </Paragraph.Text>
                <strong className="big-num">{won(simple.each)}</strong>
                <span className="result-sub">{simple.diff > 0 ? `총무가 ${won(simple.diff)} 더 걷어요 ☕` : simple.diff < 0 ? `총무가 ${won(-simple.diff)} 더 내요` : '딱 맞게 나눠져요'}</span>
              </section>
              <div className="actions">
                <Button display="block" size="large" onClick={shareSimpleCard}>
                  정산표 카드 보내기
                </Button>
              </div>
            </>
          ) : (
            <div className="empty">
              <span className="empty-emoji" aria-hidden>
                🧮
              </span>
              <p>총 금액을 넣으면 1인당 금액이 바로 나와요.</p>
              <p className="empty-sub">1차·2차가 있거나 술 안 마신 사람이 있으면 '항목별 정산'을 눌러 주세요.</p>
            </div>
          )}
          {statusBlock}
        </>
      )}

      {data.mode === 'detail' && (
        <>
          <section className="card">
            <div className="tf">
              <TextField
                variant="box"
                label="모임 이름 (선택)"
                aria-label="모임 이름 (선택)"
                labelOption="sustain"
                placeholder="예: 금요일 회식"
                maxLength={20}
                value={data.title}
                onChange={(e) => set({ title: e.target.value.slice(0, 20) })}
              />
            </div>
            <p className="label">{`같이 간 사람 (${n}명)`}</p>
            <ul className="people">
              {data.names.map((nm, i) => (
                <li key={i}>
                  <input aria-label={`${i + 1}번째 사람 이름`} value={nm} maxLength={10} placeholder={`${i + 1}번`} onChange={(e) => setName(i, e.target.value)} />
                  <Button size="small" variant="weak" color="dark" aria-label={`${names[i]} 빼기`} onClick={() => onRemovePerson(i)} disabled={n <= 2}>
                    ×
                  </Button>
                </li>
              ))}
            </ul>
            <Button display="block" size="medium" variant="weak" onClick={onAddPerson} disabled={n >= MAX_PEOPLE}>
              {n >= MAX_PEOPLE ? `${MAX_PEOPLE}명까지 넣을 수 있어요` : '사람 추가'}
            </Button>
          </section>

          <ListHeader
            title={
              <ListHeader.TitleParagraph typography="t5" fontWeight="bold">
                {form.editing ? '항목 고치기' : '항목 넣기'}
              </ListHeader.TitleParagraph>
            }
          />
          <section className={`card${form.editing ? ' editing' : ''}`} ref={formRef}>
            <p className="label">몇 차예요?</p>
            <div className="chips" role="group" aria-label="차수">
              {roundChoices.map((r) => (
                <Button key={r} size="small" variant={form.round === r ? 'fill' : 'weak'} color={form.round === r ? 'primary' : 'dark'} aria-pressed={form.round === r} onClick={() => pickRound(r)}>
                  {`${r}차`}
                </Button>
              ))}
            </div>
            <div className="tf">
              <TextField variant="box" label="항목 이름" aria-label="항목 이름" labelOption="sustain" placeholder="예: 삼겹살, 노래방" maxLength={20} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="tf">
              <TextField
                variant="box"
                label="금액"
                aria-label="금액"
                labelOption="sustain"
                suffix="원"
                inputMode="numeric"
                placeholder="0"
                value={form.amount ? num(form.amount).toLocaleString('ko-KR') : ''}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              />
            </div>
            <p className="label">누가 냈어요?</p>
            <div className="chips" role="group" aria-label="낸 사람">
              {names.map((nm, i) => (
                <Button key={i} size="small" variant={payer === i ? 'fill' : 'weak'} color={payer === i ? 'primary' : 'dark'} aria-pressed={payer === i} onClick={() => (haptic(), setForm((f) => ({ ...f, payer: i })))}>
                  {nm}
                </Button>
              ))}
            </div>
            <p className="label">빠진 사람만 눌러 주세요</p>
            <p className="hint">{excluded.length ? `${excluded.map((i) => names[i]).join(', ')} 빼고 ${n - excluded.length}명이 나눠요` : `모두(${n}명) 나눠요. 술 안 마신 사람, 2차 안 간 사람을 빼요.`}</p>
            <div className="chips" role="group" aria-label="빠진 사람">
              {names.map((nm, i) => {
                const out = excluded.includes(i);
                return (
                  <Button key={i} size="small" variant="weak" color={out ? 'danger' : 'dark'} aria-pressed={out} className={out ? 'chip-out' : ''} onClick={() => toggleExcluded(i)}>
                    {out ? `${nm} 빠짐` : nm}
                  </Button>
                );
              })}
            </div>
            {formMsg && (
              <p className="error" role="alert">
                {formMsg}
              </p>
            )}
            <Button display="block" size="large" onClick={submitItem}>
              {form.editing ? '고친 내용 저장' : `${form.round}차에 넣기`}
            </Button>
            {form.editing && (
              <div className="row2">
                <Button size="medium" variant="weak" color="dark" onClick={cancelEdit}>
                  취소
                </Button>
                <Button size="medium" variant="weak" color="danger" onClick={deleteItem}>
                  이 항목 지우기
                </Button>
              </div>
            )}
          </section>

          {data.items.length === 0 ? (
            <div className="empty">
              <span className="empty-emoji" aria-hidden>
                🧾
              </span>
              <p>아직 넣은 항목이 없어요.</p>
              <p className="empty-sub">'1차 삼겹살 128,000원'처럼 넣으면 보낼 돈이 바로 계산돼요.</p>
              <Button size="medium" variant="weak" onClick={fillExample}>
                예시로 채워 보기
              </Button>
            </div>
          ) : (
            <>
              {rounds.map((r) => (
                <div key={r.round}>
                  <ListHeader title={<ListHeader.TitleParagraph typography="t5" fontWeight="bold">{`${r.round}차 · ${won(r.total)}`}</ListHeader.TitleParagraph>} />
                  <ul className="list">
                    {data.items
                      .filter((it) => roundOf(it) === r.round)
                      .map((it) => (
                        <ListRow
                          key={it.id}
                          className={form.editing === it.id ? 'row-editing' : ''}
                          contents={
                            <ListRow.Texts
                              type="2RowTypeA"
                              top={`${it.name} · ${won(it.amount)}`}
                              bottom={`${names[it.payer]} 냄 · ${it.sharers.length ? `${it.sharers.length}명 (${names.filter((_, i) => !it.sharers.includes(i)).join(', ')} 빠짐)` : `모두 ${n}명`}`}
                            />
                          }
                          right={
                            <Button size="small" variant="weak" color="dark" aria-label={`${it.name} 고치기`} onClick={() => editItem(it)}>
                              고치기
                            </Button>
                          }
                        />
                      ))}
                  </ul>
                </div>
              ))}

              <ListHeader
                title={
                  <ListHeader.TitleParagraph typography="t5" fontWeight="bold">
                    {`이렇게 보내면 끝 · 총 ${won(result.total)}`}
                  </ListHeader.TitleParagraph>
                }
              />
              {result.transfers.length ? (
                <ul className="list transfers" key={result.transfers.map((t) => `${t.from}-${t.to}-${t.amount}`).join()}>
                  {result.transfers.map((t, i) => (
                    <ListRow
                      key={i}
                      className="pop"
                      left={<span className="row-emoji">💸</span>}
                      contents={<ListRow.Texts type="1RowTypeA" top={`${names[t.from]} → ${names[t.to]}`} />}
                      right={<b className="amt">{won(t.amount)}</b>}
                    />
                  ))}
                </ul>
              ) : (
                <p className="empty">주고받을 돈이 없어요 👍</p>
              )}
              {result.transfers.length > 0 && <p className="count-line">{`${result.transfers.length}번만 보내면 끝나요 (가장 적은 횟수로 짝지었어요)`}</p>}
              <section className="card">
                <p className="label">보낼 돈 끝자리 (원 단위)</p>
                <div className="tf">
                  <SegmentedControl value={String(data.unit)} onChange={(v: string) => set({ unit: Number(v) })}>
                    <SegmentedControl.Item value="1">1</SegmentedControl.Item>
                    <SegmentedControl.Item value="10">10</SegmentedControl.Item>
                    <SegmentedControl.Item value="100">100</SegmentedControl.Item>
                    <SegmentedControl.Item value="1000">1,000</SegmentedControl.Item>
                  </SegmentedControl>
                </div>
                {data.unit > 1 && (
                  <>
                    <p className="label">끝전은 누가?</p>
                    <div className="tf">
                      <SegmentedControl value={data.absorb} onChange={(v: string) => set({ absorb: (v === 'sender' ? 'sender' : 'receiver') as Absorb })}>
                        <SegmentedControl.Item value="receiver">받는 사람</SegmentedControl.Item>
                        <SegmentedControl.Item value="sender">보내는 사람</SegmentedControl.Item>
                      </SegmentedControl>
                    </div>
                    <p className="hint">{note || '끝전 없이 딱 맞아요.'}</p>
                  </>
                )}
                <details>
                  <summary>사람별로 낼 몫 보기</summary>
                  <table className="kv">
                    <tbody>
                      {names.map((nm, i) => (
                        <tr key={i}>
                          <th>{nm}</th>
                          <td>{`몫 ${won(result.owe[i])} · 낸 돈 ${won(result.paid[i])}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="hint">1원 단위 나머지는 그 항목을 낸 사람이 먼저 맡아요.</p>
                </details>
              </section>
              <div className="actions">
                <Button display="block" size="large" onClick={shareDetailCard}>
                  정산표 카드 보내기
                </Button>
                <Button display="block" size="medium" variant="weak" onClick={shareDetailText}>
                  글로만 보내기
                </Button>
              </div>
              {statusBlock}
              <div className="actions">
                <Button display="block" size="medium" variant="weak" color="dark" onClick={onStartNew}>
                  새 모임 시작 (지금 모임은 기록에 저장)
                </Button>
              </div>
            </>
          )}
          {data.items.length === 0 && statusBlock}

          {data.history.length > 0 && (
            <>
              <ListHeader
                title={
                  <ListHeader.TitleParagraph typography="t5" fontWeight="bold">
                    지난 모임
                  </ListHeader.TitleParagraph>
                }
              />
              <ul className="list">
                {data.history.map((h) => {
                  const total = settle(h.names.length, h.items).total;
                  return (
                    <ListRow
                      key={h.id}
                      contents={<ListRow.Texts type="2RowTypeA" top={h.title || '이름 없는 모임'} bottom={`${h.day ? `${dayLabel(h.day)} · ` : ''}${h.names.length}명 · ${won(total)}`} />}
                      right={
                        <span className="row-btns">
                          <Button size="small" variant="weak" onClick={() => onLoadPast(h.id)} aria-label={`${h.title || '이름 없는 모임'} 불러오기`}>
                            열기
                          </Button>
                          <Button size="small" variant="weak" color="dark" onClick={() => deletePast(h.id)} aria-label={`${h.title || '이름 없는 모임'} 기록 지우기`}>
                            ×
                          </Button>
                        </span>
                      }
                    />
                  );
                })}
              </ul>
              <p className="hint center">최근 5개까지 이 기기에만 남아요.</p>
            </>
          )}
        </>
      )}

      <p className="foot">
        계산만 해 드려요. 실제 송금은 각자 은행·송금 앱에서 해 주세요. 입력한 내용은 이 기기에만 저장돼요.
        {!inToss() && ' 지금은 토스 밖 미리보기 화면이에요.'}
      </p>
    </div>
  );
}
