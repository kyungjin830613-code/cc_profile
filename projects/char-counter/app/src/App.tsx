import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, ProgressBar, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { Chevron, CopyIcon, CutIcon, HelpIcon, ListIcon, PaperArt, PenIcon, PlusIcon, TrashIcon } from './Art';
import { BASES, BASIS_LABEL, BASIS_UNIT, commas, countText, fitIndex, limitState, normalize, removeInvisible, type Basis, type Counts, type NewlineRule } from './lib/count';
import { whenText } from './lib/dates';
import { BACKUP_KEY, MAX_DRAFTS, PRESETS, STORE_KEY, TEXT_MAX, TITLE_MAX, cleanTitle, newDraft, parseLimit, restore, serialize, sortedDrafts, type Data, type Draft } from './lib/store';
import { useBackNav } from './lib/backNav';
import { copyText, haptic, inToss, loadItem, saveItem } from './lib/toss';

export const APP_TITLE = '자소서 글자수';

type Screen = 'list' | 'edit';
type Sheet = { k: 'limit' } | { k: 'rename' } | { k: 'delete'; id: string } | { k: 'over' } | { k: 'help' } | { k: 'clear' } | null;
type Toast = { msg: string; undo?: Data; key: number } | null;

/** 지금 시각(30초마다 갱신). 화면 글('오늘 오후 3:05')에 쓴다 */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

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
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const area = box.current?.firstElementChild as HTMLElement | null;
    if (!area) return;
    const root = document.documentElement.style;
    for (const name of Array.from(area.style)) if (name.startsWith('--')) root.setProperty(name, area.style.getPropertyValue(name));
    const accent = dark ? '#7aa7ff' : '#2a5bd7';
    for (const st of [area.style, root]) st.setProperty('--adaptiveBlue500', accent);
  }, [dark]);
  return (
    <div ref={box}>
      <ColorSchemeArea theme={dark ? 'dark' : 'light'}>
        <Main />
      </ColorSchemeArea>
    </div>
  );
}

const valueOf = (c: Counts, b: Basis) => c[b];

function Main() {
  const [data, setData] = useState<Data | null>(null);
  const [screen, setScreen] = useState<Screen>('edit');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const dirty = useRef(false);
  const latest = useRef<Data | null>(null);
  useEffect(() => {
    latest.current = data;
  }, [data]);
  const now = useNow();

  // ── 불러오기 ──
  useEffect(() => {
    let alive = true;
    (async () => {
      const raw = await loadItem(STORE_KEY);
      const now = Date.now();
      const r = restore(raw, now);
      if (r.broken && raw) await saveItem(BACKUP_KEY, raw);
      const d = r.data;
      if (!d.drafts.length) {
        const first = newDraft([], now);
        d.drafts.push(first);
        d.cur = first.id;
      }
      if (!d.cur || !d.drafts.some((x) => x.id === d.cur)) d.cur = sortedDrafts(d.drafts)[0].id;
      if (!alive) return;
      setData(d);
      setSavedAt(raw && !r.broken ? Math.max(...d.drafts.map((x) => x.updated)) : null);
      if (r.broken) setToast({ msg: '저장된 글을 읽지 못해 새로 시작했어요', key: now });
    })();
    return () => {
      alive = false;
    };
  }, []);

  // ── 자동 저장(0.4초 쉬면 저장, 앱을 벗어날 때 바로 저장) ──
  const flush = useCallback(async () => {
    if (!dirty.current || !latest.current) return;
    dirty.current = false;
    await saveItem(STORE_KEY, serialize(latest.current));
    setPending(false);
    setSavedAt(Date.now());
  }, []);
  useEffect(() => {
    if (!data || !dirty.current) return;
    const t = window.setTimeout(flush, 400);
    return () => window.clearTimeout(t);
  }, [data, flush]);
  useEffect(() => {
    const on = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    document.addEventListener('visibilitychange', on);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', on);
      window.removeEventListener('pagehide', flush);
    };
  }, [flush]);

  const update = useCallback((fn: (d: Data) => Data) => {
    setData((d) => (d ? fn(d) : d));
    dirty.current = true;
    setPending(true);
  }, []);

  const draft = data?.drafts.find((x) => x.id === data.cur) ?? null;
  const nl: NewlineRule = data?.nl ?? 1;
  const patchDraft = useCallback(
    (id: string, p: Partial<Draft>, touch = true) => update((d) => ({ ...d, drafts: d.drafts.map((x) => (x.id === id ? { ...x, ...p, ...(touch ? { updated: Date.now() } : {}) } : x)) })),
    [update],
  );

  // ── 알림(되돌리기) ──
  const showToast = (msg: string, undo?: Data) => setToast({ msg, undo, key: Date.now() });
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), toast.undo ? 5000 : 2200);
    return () => window.clearTimeout(t);
  }, [toast]);
  const undo = () => {
    if (!toast?.undo) return;
    const prev = toast.undo;
    update(() => prev);
    setToast(null);
    haptic('tickWeak');
  };

  // ── 휴대폰 뒤로 가기: 시트 닫기 → 쓰기 화면이면 목록으로 ──
  useBackNav(screen === 'edit' || !!sheet, () => {
    if (sheet) {
      setSheet(null);
      return screen === 'edit';
    }
    if (screen === 'edit') setScreen('list');
    return false;
  });

  // 화면이 바뀌면 맨 위로
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  if (!data) return <div className="page boot app" aria-busy="true" />;

  const openDraft = (id: string) => {
    update((d) => ({ ...d, cur: id }));
    setScreen('edit');
  };
  const addDraft = () => {
    if (data.drafts.length >= MAX_DRAFTS) {
      showToast(`문항은 ${MAX_DRAFTS}개까지 만들 수 있어요`);
      return;
    }
    const base = draft ? { limit: draft.limit, basis: draft.basis } : undefined;
    const nd = newDraft(data.drafts, Date.now(), base);
    update((d) => ({ ...d, drafts: [...d.drafts, nd], cur: nd.id }));
    setScreen('edit');
    haptic('tickWeak');
  };
  const deleteDraft = (id: string) => {
    const prev = data;
    const target = data.drafts.find((x) => x.id === id);
    update((d) => {
      let drafts = d.drafts.filter((x) => x.id !== id);
      if (!drafts.length) drafts = [newDraft([], Date.now())];
      const cur = d.cur === id ? sortedDrafts(drafts)[0].id : d.cur;
      return { ...d, drafts, cur };
    });
    setSheet(null);
    setScreen('list');
    showToast(`'${target?.title ?? '문항'}'을 지웠어요`, prev);
  };

  const body =
    screen === 'list' || !draft ? (
      <ListScreen data={data} now={Math.max(now, savedAt ?? 0)} onOpen={openDraft} onAdd={addDraft} onDelete={(id) => setSheet({ k: 'delete', id })} onHelp={() => setSheet({ k: 'help' })} />
    ) : (
      <EditScreen
        draft={draft}
        nl={nl}
        count={data.drafts.length}
        pending={pending}
        savedAt={savedAt}
        now={Math.max(now, savedAt ?? 0)}
        onText={(text) => patchDraft(draft.id, { text })}
        onList={() => setScreen('list')}
        onSheet={setSheet}
        onCopy={async (c) => {
          const ok = await copyText(draft.text);
          if (ok) {
            haptic('success');
            showToast(`복사했어요 · ${BASIS_LABEL[draft.basis]} ${commas(valueOf(c, draft.basis))}${BASIS_UNIT[draft.basis]}`);
          } else {
            const ta = document.querySelector<HTMLTextAreaElement>('.editor');
            ta?.focus();
            ta?.select();
            showToast('글을 모두 골랐어요. 길게 눌러 복사해 주세요');
          }
        }}
        onCleanInvisible={() => {
          const prev = data;
          patchDraft(draft.id, { text: removeInvisible(draft.text) });
          showToast('보이지 않는 문자를 지웠어요', prev);
        }}
      />
    );

  return (
    <div className="app">
      {body}
      {sheet?.k === 'limit' && draft && (
        <LimitSheet
          draft={draft}
          nl={nl}
          onClose={() => setSheet(null)}
          onApply={(limit, basis, nl2) => {
            update((d) => ({ ...d, nl: nl2, drafts: d.drafts.map((x) => (x.id === draft.id ? { ...x, limit, basis } : x)) }));
            setSheet(null);
            haptic('tickWeak');
          }}
        />
      )}
      {sheet?.k === 'rename' && draft && (
        <RenameSheet
          title={draft.title}
          onClose={() => setSheet(null)}
          onSave={(title) => {
            patchDraft(draft.id, { title }, false);
            setSheet(null);
          }}
        />
      )}
      {sheet?.k === 'delete' && (
        <BottomSheet
          open
          onClose={() => setSheet(null)}
          header={<BottomSheet.Header>{`'${data.drafts.find((x) => x.id === sheet.id)?.title ?? '문항'}'을 지울까요?`}</BottomSheet.Header>}
          cta={
            <BottomSheet.CTA color="danger" onClick={() => deleteDraft(sheet.id)}>
              지우기
            </BottomSheet.CTA>
          }
        >
          <div className="sheet">
            <p className="hint">문항과 글이 함께 지워져요. 지운 뒤 5초 안에는 되돌릴 수 있어요.</p>
          </div>
        </BottomSheet>
      )}
      {sheet?.k === 'clear' && draft && (
        <BottomSheet
          open
          onClose={() => setSheet(null)}
          header={<BottomSheet.Header>글을 모두 비울까요?</BottomSheet.Header>}
          cta={
            <BottomSheet.CTA
              color="danger"
              onClick={() => {
                const prev = data;
                patchDraft(draft.id, { text: '' });
                setSheet(null);
                showToast('글을 비웠어요', prev);
              }}
            >
              비우기
            </BottomSheet.CTA>
          }
        >
          <div className="sheet">
            <p className="hint">문항 이름과 글자 수 제한은 그대로 두고 글만 비워요.</p>
          </div>
        </BottomSheet>
      )}
      {sheet?.k === 'over' && draft && draft.limit && (
        <OverSheet
          draft={draft}
          nl={nl}
          onClose={() => setSheet(null)}
          onCut={(text) => {
            const prev = data;
            patchDraft(draft.id, { text });
            setSheet(null);
            showToast('넘친 부분을 지웠어요', prev);
          }}
        />
      )}
      {sheet?.k === 'help' && <HelpSheet nl={nl} onClose={() => setSheet(null)} />}
      {toast && (
        <div className="toast" role="status" key={toast.key}>
          <span>{toast.msg}</span>
          {toast.undo && (
            <button type="button" className="toast-undo" onClick={undo}>
              되돌리기
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────── 쓰기 화면 ───────────── */
function EditScreen(props: {
  draft: Draft;
  nl: NewlineRule;
  count: number;
  pending: boolean;
  savedAt: number | null;
  now: number;
  onText: (t: string) => void;
  onList: () => void;
  onSheet: (s: Sheet) => void;
  onCopy: (c: Counts) => void;
  onCleanInvisible: () => void;
}) {
  const { draft, nl, onText, onSheet } = props;
  const ta = useRef<HTMLTextAreaElement>(null);
  const deferred = useDeferredValue(draft.text);
  const c = useMemo(() => countText(deferred, nl), [deferred, nl]);
  const main = valueOf(c, draft.basis);
  const st = draft.limit ? limitState(main, draft.limit) : null;
  const unit = BASIS_UNIT[draft.basis];

  // 글 길이에 맞춰 칸 높이를 늘린다(칸 안 스크롤 대신 화면 스크롤 → 키보드가 올라와도 편하게)
  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [draft.text, draft.id]);

  const stats: [string, string][] = [
    ['공백 포함', `${commas(c.with)}자`],
    ['공백 제외', `${commas(c.without)}자`],
    ['바이트(한글 2)', commas(c.byte2)],
    ['바이트(UTF-8)', commas(c.byte3)],
    ['줄', `${commas(c.lines)}줄`],
    ['문단', `${commas(c.paragraphs)}개`],
  ];

  return (
    <div className="page edit-page">
      <div className="bar">
        <button type="button" className="icon-btn" aria-label={`문항 목록 (${props.count}개)`} onClick={props.onList}>
          <ListIcon />
        </button>
        <button type="button" className="title-btn" aria-label={`문항 이름 바꾸기: ${draft.title}`} onClick={() => onSheet({ k: 'rename' })}>
          <span className="title-text">{draft.title}</span>
          <PenIcon />
        </button>
        <button type="button" className="icon-btn" aria-label="세는 법 안내" onClick={() => onSheet({ k: 'help' })}>
          <HelpIcon />
        </button>
      </div>

      <section className={`meter ${st?.level ?? 'none'}`} aria-label="글자 수">
        <div className="meter-top">
          <p className="meter-num" aria-live="polite">
            <strong>{commas(main)}</strong>
            {draft.limit ? <span className="meter-limit"> / {commas(draft.limit)}{unit}</span> : <span className="meter-limit">{unit}</span>}
          </p>
          <button type="button" className="basis-btn" onClick={() => onSheet({ k: 'limit' })} aria-label={`기준 바꾸기: ${BASIS_LABEL[draft.basis]}, ${draft.limit ? `제한 ${commas(draft.limit)}${unit}` : '제한 없음'}`}>
            {BASIS_LABEL[draft.basis]}
            <Chevron />
          </button>
        </div>
        {st && (
          <>
            <ProgressBar progress={Math.min(1, st.ratio)} size="normal" color={st.level === 'over' ? 'var(--warn)' : st.level === 'near' || st.level === 'full' ? 'var(--amber)' : 'var(--accent)'} />
            <p className="meter-msg">
              {st.level === 'over' ? (
                <>
                  <b>{commas(st.over)}{unit} 넘었어요</b>
                  <button type="button" className="link-btn" onClick={() => onSheet({ k: 'over' })}>
                    넘친 부분 보기
                  </button>
                </>
              ) : st.level === 'full' ? (
                <b>딱 맞아요</b>
              ) : (
                <>
                  {commas(st.left)}{unit} 남았어요 <span className="pct">· {Math.floor(st.ratio * 100)}%</span>
                </>
              )}
            </p>
          </>
        )}
        {!st && (
          <p className="meter-msg">
            제한 없음 ·{' '}
            <button type="button" className="link-btn" onClick={() => onSheet({ k: 'limit' })}>
              제한 정하기
            </button>
          </p>
        )}
      </section>

      <label className="sr-only" htmlFor="editor">
        {draft.title} 글
      </label>
      <textarea
        id="editor"
        ref={ta}
        className="editor"
        value={draft.text}
        maxLength={TEXT_MAX}
        placeholder={'여기에 자기소개서를 쓰거나 붙여 넣으세요.\n글자 수가 바로 세어져요.'}
        onChange={(e) => onText(e.target.value)}
        autoCapitalize="off"
        autoComplete="off"
        spellCheck={false}
      />

      <div className="actions3">
        <button type="button" className="act" onClick={() => props.onCopy(c)} disabled={!draft.text}>
          <CopyIcon />
          복사
        </button>
        <button type="button" className="act" onClick={() => onSheet({ k: 'over' })} disabled={st?.level !== 'over'}>
          <CutIcon />
          넘친 부분
        </button>
        <button type="button" className="act" onClick={() => onSheet({ k: 'clear' })} disabled={!draft.text}>
          <TrashIcon />
          비우기
        </button>
      </div>

      {c.invisible > 0 && (
        <div className="notice">
          <span>보이지 않는 문자 {c.invisible}개가 섞여 있어요. 사이트마다 세는 값이 달라질 수 있어요.</span>
          <button type="button" className="link-btn" onClick={props.onCleanInvisible}>
            지우기
          </button>
        </div>
      )}

      <dl className="stats">
        {stats.map(([k, v]) => (
          <div key={k} className={`stat${k === BASIS_LABEL[draft.basis] ? ' on' : ''}`}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="foot">
        {props.pending ? '저장하는 중…' : props.savedAt ? `자동 저장됨 · ${whenText(props.savedAt, props.now)}` : '쓰면 자동으로 저장돼요'}
        <br />
        줄바꿈은 {nl}자로 세요. 글은 이 휴대폰에만 저장돼요.
      </p>
    </div>
  );
}

/* ───────────── 문항 목록 ───────────── */
function ListScreen({ data, now, onOpen, onAdd, onDelete, onHelp }: { data: Data; now: number; onOpen: (id: string) => void; onAdd: () => void; onDelete: (id: string) => void; onHelp: () => void }) {
  const list = sortedDrafts(data.drafts);
  return (
    <div className="page list-page">
      <div className="top">
        <div>
          <h1>내 문항</h1>
          <p className="hint">
            {list.length}개 · 최근에 고친 순서
          </p>
        </div>
        <button type="button" className="icon-btn" aria-label="세는 법 안내" onClick={onHelp}>
          <HelpIcon />
        </button>
      </div>
      <ul className="drafts">
        {list.map((d) => {
          const c = countText(d.text, data.nl);
          const v = valueOf(c, d.basis);
          const st = d.limit ? limitState(v, d.limit) : null;
          const first = normalize(d.text).split('\n').find((l) => l.trim()) ?? '';
          return (
            <li key={d.id} className={d.id === data.cur ? 'cur' : ''}>
              <button type="button" className="draft" onClick={() => onOpen(d.id)}>
                <span className="draft-title">{d.title}</span>
                <span className="draft-preview">{first || '아직 쓴 글이 없어요'}</span>
                <span className="draft-meta">
                  <span className={`tag ${st?.level ?? ''}`}>
                    {commas(v)}
                    {d.limit ? `/${commas(d.limit)}` : ''}
                    {BASIS_UNIT[d.basis]}
                  </span>
                  <span>{st?.level === 'over' ? `${commas(st.over)}${BASIS_UNIT[d.basis]} 넘음` : BASIS_LABEL[d.basis]}</span>
                  <span className="dot">·</span>
                  <span>{whenText(d.updated, now)}</span>
                </span>
              </button>
              <button type="button" className="icon-btn del" aria-label={`${d.title} 지우기`} onClick={() => onDelete(d.id)}>
                <TrashIcon />
              </button>
            </li>
          );
        })}
      </ul>
      {list.length === 1 && !list[0].text && (
        <div className="empty">
          <PaperArt />
          <p>지원 동기, 성장 과정, 입사 후 포부처럼 문항마다 따로 써 두면 글자 수 제한도 문항별로 기억해요.</p>
        </div>
      )}
      <div className="pad-x">
        <Button display="block" size="large" onClick={onAdd} disabled={list.length >= MAX_DRAFTS}>
          <span className="btn-in">
            <PlusIcon /> 새 문항
          </span>
        </Button>
        {list.length >= MAX_DRAFTS && <p className="hint center">문항은 {MAX_DRAFTS}개까지예요. 안 쓰는 문항을 지워 주세요.</p>}
      </div>
      <p className="foot">글은 이 휴대폰에만 저장되고 어디에도 보내지 않아요.</p>
    </div>
  );
}

/* ───────────── 시트들 ───────────── */
function LimitSheet({ draft, nl, onClose, onApply }: { draft: Draft; nl: NewlineRule; onClose: () => void; onApply: (limit: number | null, basis: Basis, nl: NewlineRule) => void }) {
  const isPreset = draft.limit === null || PRESETS.includes(draft.limit);
  const [limit, setLimit] = useState<number | null>(draft.limit);
  const [custom, setCustom] = useState(isPreset ? '' : String(draft.limit));
  const [useCustom, setUseCustom] = useState(!isPreset);
  const [basis, setBasis] = useState<Basis>(draft.basis);
  const [rule, setRule] = useState<NewlineRule>(nl);
  const parsed = parseLimit(custom);
  const bad = useCustom && custom.trim() !== '' && parsed === null;
  const final = useCustom ? parsed : limit;
  const canApply = !useCustom || parsed !== null;
  return (
    <BottomSheet
      open
      onClose={onClose}
      header={<BottomSheet.Header>글자 수 제한</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={!canApply} onClick={() => onApply(final, basis, rule)}>
          {final ? `${commas(final)}${BASIS_UNIT[basis]}로 정하기` : '제한 없이 쓰기'}
        </BottomSheet.CTA>
      }
    >
      <div className="sheet">
        <p className="field-label" id="lim-label">
          제한
        </p>
        <div className="chips" role="radiogroup" aria-labelledby="lim-label">
          {PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={!useCustom && limit === n}
              className="chip"
              onClick={() => {
                setUseCustom(false);
                setLimit(n);
              }}
            >
              {commas(n)}
            </button>
          ))}
          <button type="button" role="radio" aria-checked={!useCustom && limit === null} className="chip" onClick={() => { setUseCustom(false); setLimit(null); }}>
            없음
          </button>
          <button type="button" role="radio" aria-checked={useCustom} className="chip" onClick={() => setUseCustom(true)}>
            직접
          </button>
        </div>
        {useCustom && (
          <label className="custom">
            <span className="field-label">직접 넣기(1~100,000)</span>
            <input
              className="input"
              inputMode="numeric"
              enterKeyHint="done"
              autoFocus
              value={custom}
              maxLength={8}
              placeholder="예: 800"
              aria-invalid={bad}
              onChange={(e) => setCustom(e.target.value)}
            />
            {bad && <span className="error">1부터 100,000 사이 숫자로 넣어 주세요</span>}
          </label>
        )}
        <p className="field-label" id="basis-label">
          무엇으로 셀까요?
        </p>
        <div className="basis-grid" role="radiogroup" aria-labelledby="basis-label">
          {BASES.map((b) => (
            <button key={b} type="button" role="radio" aria-checked={basis === b} className="chip wide" onClick={() => setBasis(b)}>
              {BASIS_LABEL[b]}
            </button>
          ))}
        </div>
        <p className="hint">채용 사이트 안내에 '공백 포함'이 많아요. 바이트로 세는 곳은 대부분 한글 2바이트예요.</p>
        <p className="field-label">줄바꿈 세는 법</p>
        <SegmentedControl value={String(rule)} onChange={(v: string) => setRule(v === '2' ? 2 : 1)}>
          <SegmentedControl.Item value="1">1자로</SegmentedControl.Item>
          <SegmentedControl.Item value="2">2자로</SegmentedControl.Item>
        </SegmentedControl>
        <p className="hint">사이트에 붙여 넣었더니 줄 수만큼 더 많게 나오면 '2자로'를 고르세요. 모든 문항에 같이 적용돼요.</p>
      </div>
    </BottomSheet>
  );
}

function RenameSheet({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (t: string) => void }) {
  const [v, setV] = useState(title);
  const t = cleanTitle(v).trim();
  return (
    <BottomSheet
      open
      onClose={onClose}
      header={<BottomSheet.Header>문항 이름</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={!t} onClick={() => onSave(t)}>
          저장
        </BottomSheet.CTA>
      }
    >
      <div className="sheet">
        <input
          className="input"
          aria-label="문항 이름"
          autoFocus
          enterKeyHint="done"
          value={v}
          maxLength={TITLE_MAX * 2}
          placeholder="예: 지원 동기"
          onChange={(e) => setV(cleanTitle(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && t) onSave(t);
          }}
        />
        <div className="chips">
          {['지원 동기', '성장 과정', '성격의 장단점', '입사 후 포부', '직무 역량'].map((s) => (
            <button key={s} type="button" className="chip" onClick={() => setV(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}

function OverSheet({ draft, nl, onClose, onCut }: { draft: Draft; nl: NewlineRule; onClose: () => void; onCut: (t: string) => void }) {
  const text = normalize(draft.text);
  const limit = draft.limit ?? 0;
  const at = fitIndex(text, limit, draft.basis, nl);
  const keep = text.slice(0, at);
  const over = text.slice(at);
  const tail = Array.from(keep).slice(-40).join('');
  const unit = BASIS_UNIT[draft.basis];
  return (
    <BottomSheet
      open
      onClose={onClose}
      header={<BottomSheet.Header>넘친 부분</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA color="danger" disabled={!over} onClick={() => onCut(keep.replace(/\s+$/, ''))}>
          넘친 부분 지우기
        </BottomSheet.CTA>
      }
    >
      <div className="sheet">
        <p className="hint">
          {BASIS_LABEL[draft.basis]} {commas(limit)}
          {unit}까지가 회색, 넘친 부분이 빨간색이에요.
        </p>
        <div className="over-box" tabIndex={0} aria-label="넘친 부분 미리 보기">
          {tail.length < keep.length && '…'}
          <span className="keep">{tail}</span>
          <mark className="over">{over}</mark>
        </div>
        <p className="hint">지운 뒤 5초 안에는 되돌릴 수 있어요. 문장을 직접 줄이는 편이 더 자연스러워요.</p>
      </div>
    </BottomSheet>
  );
}

function HelpSheet({ nl, onClose }: { nl: NewlineRule; onClose: () => void }) {
  return (
    <BottomSheet open onClose={onClose} header={<BottomSheet.Header>이렇게 세요</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={onClose}>알겠어요</BottomSheet.CTA>}>
      <div className="sheet help">
        <ul>
          <li>
            <b>공백 포함</b>: 띄어쓰기·줄바꿈까지 모두. 줄바꿈은 지금 {nl}자로 세요(제한 화면에서 바꿀 수 있어요).
          </li>
          <li>
            <b>공백 제외</b>: 띄어쓰기·탭·줄바꿈·전각 공백을 뺀 글자.
          </li>
          <li>
            <b>바이트(한글 2)</b>: 영문·숫자·기호 1, 한글·한자 2. 이모지는 4.
          </li>
          <li>
            <b>바이트(UTF-8)</b>: 한글 3, 영문 1, 이모지 4.
          </li>
          <li>
            <b>이모지</b>는 겹친 그림(👨‍👩‍👧)·국기도 눈에 보이는 대로 1자.
          </li>
          <li>
            <b>줄</b>은 빈 줄도 한 줄, <b>문단</b>은 빈 줄로 나뉜 덩어리.
          </li>
        </ul>
        <p className="hint">채용 사이트마다 세는 법이 조금씩 달라요. 제출 전에는 사이트에 보이는 글자 수를 꼭 한 번 더 확인해 주세요. 글은 서버로 보내지 않고 이 휴대폰에만 저장해요.</p>
      </div>
    </BottomSheet>
  );
}
