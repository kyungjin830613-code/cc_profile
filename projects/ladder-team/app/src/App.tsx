import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { CloseIcon, LadderArt, ListIcon, PlusIcon, ShieldIcon, ShuffleIcon } from './Art';
import { LadderView } from './LadderView';
import { reducedMotion } from './lib/look';
import { LABEL_MAX, LADDER_MAX, LADDER_MIN, PASS, buildLadder, labelsFor, outcomes, type LadderPreset } from './lib/ladder';
import { EXAMPLE_MORE, EXAMPLE_NAMES, NAME_MAX, NAMES_MAX, addNames, josa, namesSummary } from './lib/names';
import { codeOf, makeSeed, prettyCode, seedOf } from './lib/rng';
import { APP_TITLE, FAIR_NOTE, ladderText, orderText, teamsText } from './lib/share';
import { BACKUP_KEY, LIST_PRESETS, LIST_TITLE_MAX, LISTS_MAX, STORE_KEY, emptyData, restore, saveList, serialize, sigOf, type Data, type Mode, type SavedList } from './lib/store';
import { PAIR_MAX, TEAM_LOOK, TEAM_MAX, TEAM_MIN, checkTeams, livePairs, makeOrder, makeTeams, teamCount, teamName, type PairKind } from './lib/teams';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareText as sendText } from './lib/toss';

type Screen = 'home' | 'lists';
type Sheet = null | { k: 'share' } | { k: 'code' } | { k: 'pair' } | { k: 'save' } | { k: 'about' };
type Toast = { msg: string; undo?: Data };

const MODE_NAME: Record<Mode, string> = { ladder: '사다리', team: '팀 나누기', order: '순서' };
const CTA_NAME: Record<Mode, string> = { ladder: '사다리 만들기', team: '팀 나누기', order: '순서 정하기' };
const PRESET_NAME: Record<LadderPreset, string> = { duty: '당번', order: '순서', custom: '직접 쓰기' };
const LABEL_IDEAS = ['청소', '정리', '발표', '설거지', '분리수거', PASS];
/** '당번 1명 · 통과 5명', 모두 다르면 '1번 · 2번 · …' */
const labelSummary = (labels: string[]) => {
  const m = new Map<string, number>();
  for (const l of labels) m.set(l, (m.get(l) ?? 0) + 1);
  if (m.size === labels.length) return labels.length > 4 ? `${labels.slice(0, 3).join(' · ')} … ${labels[labels.length - 1]}` : labels.join(' · ');
  return [...m.entries()].map(([l, c]) => `${l} ${c}명`).join(' · ');
};
const cut = (s: string, max: number) => Array.from(s).slice(0, max).join('');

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
    const accent = dark ? '#a9abff' : '#4545c0';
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

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [stack, setStack] = useState<Screen[]>(['home']);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [codeIn, setCodeIn] = useState('');
  const [codeErr, setCodeErr] = useState('');
  const [listTitle, setListTitle] = useState('');
  const [pairKind, setPairKind] = useState<PairKind>('apart');
  const [pairPick, setPairPick] = useState<string[]>([]);
  const [reveal, setReveal] = useState({ key: '', k: 0 }); // 순서 정하기: 몇 번째까지 열렸는지
  const [allOpen, setAllOpen] = useState(false); // 사다리: 모두 열렸는지
  const screen = stack[stack.length - 1];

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

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const go = (s: Screen) => {
    setStack((st) => [...st, s]);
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

  const { names, mode, ladder: lset, team: tset, lists } = data;
  const n = names.length;
  const labels = labelsFor(lset, Math.max(LADDER_MIN, Math.min(LADDER_MAX, n)));
  const sig = sigOf(data, mode, mode === 'ladder' ? labels : undefined);
  const run = data.runs[mode]?.sig === sig ? data.runs[mode] : undefined;

  // 모드별로 지금 만들 수 있는지(안 되면 이유)
  const why: string | null =
    mode === 'ladder'
      ? n < LADDER_MIN
        ? `이름을 ${LADDER_MIN}명 이상 넣어 주세요`
        : n > LADDER_MAX
          ? `사다리는 ${LADDER_MAX}명까지예요. 팀 나누기나 순서 정하기를 써 보세요`
          : null
      : mode === 'team'
        ? checkTeams(names, tset)?.msg ?? null
        : n < 2
          ? '이름을 2명 이상 넣어 주세요'
          : null;

  const ladder = run && mode === 'ladder' ? buildLadder(n, run.seed) : null;
  const teamRes = run && mode === 'team' ? makeTeams(names, tset, run.seed) : null;
  const order = run && mode === 'order' ? makeOrder(names, run.seed) : null;

  // 순서 정하기: 한 명씩 열기(움직임 줄이기면 한 번에). 결과가 바뀌면 처음부터
  const orderKey = order && run ? `${run.seed}|${run.sig}` : '';
  const orderLen = order?.length ?? 0;
  const shown = !order ? 0 : reducedMotion() ? orderLen : reveal.key === orderKey ? reveal.k : 0;
  useEffect(() => {
    if (!orderKey || reducedMotion()) return;
    let k = 0;
    const t = window.setInterval(() => {
      k += 1;
      setReveal((r) => (r.key === orderKey && r.k >= k ? r : { key: orderKey, k }));
      if (k >= orderLen) window.clearInterval(t);
    }, 380);
    return () => window.clearInterval(t);
  }, [orderKey, orderLen]);

  const update = (patch: Partial<Data>) => setData((d) => ({ ...d, ...patch }));

  const shuffleNow = () => {
    if (why) return;
    const seed = makeSeed();
    haptic('tickMedium');
    setAllOpen(false);
    setData((d) => ({ ...d, runs: { ...d.runs, [d.mode]: { seed, sig } } }));
    window.setTimeout(() => document.getElementById('result')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }), 60);
  };

  const addDraft = () => {
    const r = addNames(names, draft);
    if (!draft.trim()) return;
    if (r.added.length) {
      haptic('tickWeak');
      update({ names: r.names });
    }
    setDraft('');
    const msgs: string[] = [];
    if (r.dup.length) msgs.push(`${r.dup.join('·')}${josa(r.dup[r.dup.length - 1], '은', '는')} 이미 있어요`);
    if (r.cut.length) msgs.push(`이름은 ${NAME_MAX}자까지예요`);
    if (r.full) msgs.push(`${NAMES_MAX}명까지 넣을 수 있어요`);
    if (msgs.length) setToast({ msg: msgs.join(' · ') });
  };
  const removeName = (nm: string) => {
    const before = data;
    haptic('tickWeak');
    setData((d) => ({ ...d, names: d.names.filter((x) => x !== nm) }));
    setToast({ msg: `${nm}${josa(nm, '을', '를')} 뺐어요`, undo: before });
  };
  const clearNames = () => {
    const before = data;
    haptic('tickWeak');
    update({ names: [] });
    setToast({ msg: '명단을 비웠어요', undo: before });
  };
  const putExample = () => {
    haptic('tickWeak');
    const r = addNames(names, EXAMPLE_NAMES.join(','));
    update({ names: r.names });
  };
  const loadList = (l: SavedList) => {
    const before = data;
    haptic('tickWeak');
    update({ names: [...l.names] });
    setStack(['home']);
    window.scrollTo(0, 0);
    setToast({ msg: `'${l.title}' 명단을 불러왔어요`, undo: before });
  };
  const deleteList = (l: SavedList) => {
    const before = data;
    haptic('tickWeak');
    setData((d) => ({ ...d, lists: d.lists.filter((x) => x.id !== l.id) }));
    setToast({ msg: `'${l.title}' 명단을 지웠어요`, undo: before });
  };
  const doSaveList = () => {
    if (!n) return;
    const r = saveList(data, listTitle, names);
    setData(r.data);
    haptic('success');
    setSheet(null);
    setToast({ msg: r.replaced ? '같은 이름의 명단을 새로 바꿨어요' : '명단을 저장했어요' });
  };
  const undo = () => {
    if (toast?.undo) {
      haptic('tickWeak');
      setData(toast.undo);
    }
    setToast(null);
  };

  const setPreset = (p: LadderPreset) => {
    haptic('tickWeak');
    setData((d) => {
      const cur = labelsFor(d.ladder, Math.max(LADDER_MIN, Math.min(LADDER_MAX, d.names.length)));
      // 직접 쓰기로 바꿀 때는 지금 보이는 결과 칸을 그대로 옮겨 적는다
      const keep = p === 'custom' && !d.ladder.labels.some((x) => x.trim()) ? cur : d.ladder.labels;
      return { ...d, ladder: { ...d.ladder, preset: p, labels: keep } };
    });
  };
  const setLabel = (i: number, v: string) =>
    setData((d) => {
      const labels = [...d.ladder.labels];
      while (labels.length <= i) labels.push('');
      labels[i] = cut(v.replace(/[\r\n]/g, ''), LABEL_MAX);
      return { ...d, ladder: { ...d.ladder, labels } };
    });
  const fillIdea = (idea: string) => {
    const cnt = Math.max(LADDER_MIN, Math.min(LADDER_MAX, n));
    const cur = lset.labels.slice(0, cnt);
    let i = 0;
    while (i < cnt && cur[i]?.trim()) i++;
    if (i >= cnt) {
      setToast({ msg: '빈 칸이 없어요. 칸을 지우고 넣어 주세요' });
      return;
    }
    setLabel(i, idea);
  };

  const addPair = () => {
    if (pairPick.length !== 2) return;
    const [a, b] = pairPick;
    if (livePairs(names, tset.pairs).length >= PAIR_MAX) {
      setToast({ msg: `조건은 ${PAIR_MAX}개까지예요` });
      return;
    }
    haptic('tickWeak');
    setData((d) => ({ ...d, team: { ...d.team, pairs: [...d.team.pairs.filter((p) => !((p.a === a && p.b === b) || (p.a === b && p.b === a))), { a, b, kind: pairKind }] } }));
    setPairPick([]);
    setSheet(null);
  };
  const removePair = (i: number) => {
    const before = data;
    const lp = livePairs(names, tset.pairs);
    const p = lp[i];
    setData((d) => ({ ...d, team: { ...d.team, pairs: d.team.pairs.filter((x) => !(x.a === p.a && x.b === p.b && x.kind === p.kind)) } }));
    setToast({ msg: '조건을 뺐어요', undo: before });
  };

  const checkCode = () => {
    const seed = seedOf(codeIn);
    if (seed === null) {
      setCodeErr('결과 코드는 6글자예요(예: K7M-2QX). 0·O·1·I는 쓰지 않아요');
      return;
    }
    if (why) {
      setCodeErr(why);
      return;
    }
    haptic('success');
    setAllOpen(false);
    setData((d) => ({ ...d, runs: { ...d.runs, [d.mode]: { seed, sig } } }));
    setSheet(null);
    setToast({ msg: `코드 ${prettyCode(codeOf(seed))}로 다시 만든 결과예요` });
  };

  const resultText = (link = ''): string => {
    if (!run) return '';
    if (ladder) return ladderText(names, labels, outcomes(ladder), run.seed, link);
    if (teamRes?.kind === 'ok') return teamsText(teamRes.teams, run.seed, link);
    if (order) return orderText(order, run.seed, link);
    return '';
  };

  const doShare = async (copyOnly: boolean) => {
    if (!run || busy) return;
    setBusy(true);
    const link = copyOnly ? '' : await appLink();
    const text = resultText(link);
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
    if (r !== 'failed') haptic('success');
    setSheet(null);
    setToast({ msg: r === 'shared' ? '공유창을 열었어요' : r === 'copied' ? '결과 글을 복사했어요' : '공유하지 못했어요. 글을 길게 눌러 복사해 주세요' });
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
  const shareSheet = sheet?.k === 'share' && run && (
    <BottomSheet
      open
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>결과 공유하기</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={busy} onClick={() => doShare(false)}>
          공유하기
        </BottomSheet.CTA>
      }
    >
      <div className="sheet">
        <pre className="share-preview" tabIndex={0} aria-label="공유할 글 미리 보기">
          {resultText()}
        </pre>
        <button type="button" className="text-btn" onClick={() => doShare(true)}>
          글만 복사하기
        </button>
      </div>
    </BottomSheet>
  );

  const codeSheet = (
    <BottomSheet
      open={sheet?.k === 'code'}
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>결과 코드로 확인하기</BottomSheet.Header>}
      cta={<BottomSheet.CTA onClick={checkCode}>이 코드로 보기</BottomSheet.CTA>}
    >
      {sheet?.k === 'code' && (
        <div className="sheet">
          <p>친구가 공유한 결과 코드를 넣으면, 지금 명단·설정으로 같은 결과를 다시 만들어요. 명단 순서와 설정이 같아야 같은 결과가 나와요.</p>
          <label className="field">
            <span className="field-name">결과 코드 6글자</span>
            <input
              className="text-in code-in"
              value={codeIn}
              placeholder="예: K7M-2QX"
              autoComplete="off"
              autoCapitalize="characters"
              enterKeyHint="done"
              aria-invalid={!!codeErr}
              onChange={(e) => {
                setCodeIn(cut(e.target.value, 9));
                setCodeErr('');
              }}
              onKeyDown={(e) => e.key === 'Enter' && checkCode()}
            />
          </label>
          {codeErr && <p className="err">{codeErr}</p>}
        </div>
      )}
    </BottomSheet>
  );

  const pairSheet = (
    <BottomSheet
      open={sheet?.k === 'pair'}
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>짝 조건 더하기</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={pairPick.length !== 2} onClick={addPair}>
          {pairPick.length === 2 ? `${pairPick[0]}·${pairPick[1]} ${pairKind === 'apart' ? '다른 팀으로' : '같은 팀으로'}` : '두 사람을 골라 주세요'}
        </BottomSheet.CTA>
      }
    >
      {sheet?.k === 'pair' && (
        <div className="sheet">
          <div className="kind-pick two" role="radiogroup" aria-label="조건 종류">
            {(['apart', 'together'] as PairKind[]).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={pairKind === k} className={pairKind === k ? 'on' : ''} onClick={() => setPairKind(k)}>
                {k === 'apart' ? '같은 팀 금지' : '꼭 같은 팀'}
              </button>
            ))}
          </div>
          <p className="field-label">두 사람 고르기</p>
          <div className="chips" role="group" aria-label="두 사람 고르기">
            {names.map((nm) => {
              const on = pairPick.includes(nm);
              return (
                <button key={nm} type="button" role="checkbox" aria-checked={on} className={`chip-btn ${on ? 'on' : ''}`} onClick={() => setPairPick((p) => (on ? p.filter((x) => x !== nm) : [...p, nm].slice(-2)))}>
                  {nm}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </BottomSheet>
  );

  const saveSheet = (
    <BottomSheet
      open={sheet?.k === 'save'}
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>지금 명단 저장하기</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={!n} onClick={doSaveList}>
          저장하기
        </BottomSheet.CTA>
      }
    >
      {sheet?.k === 'save' && (
        <div className="sheet">
          <p>
            {n}명: {namesSummary(names, 4)}
          </p>
          <label className="field">
            <span className="field-name">명단 이름</span>
            <input className="text-in" value={listTitle} placeholder="예: 회사 팀" autoComplete="off" enterKeyHint="done" onChange={(e) => setListTitle(cut(e.target.value, LIST_TITLE_MAX))} onKeyDown={(e) => e.key === 'Enter' && doSaveList()} />
          </label>
          <div className="chips" aria-label="자주 쓰는 이름">
            {LIST_PRESETS.map((t) => (
              <button key={t} type="button" className={`chip-btn ${listTitle === t ? 'on' : ''}`} aria-pressed={listTitle === t} onClick={() => setListTitle(t)}>
                {t}
              </button>
            ))}
          </div>
          <p className="hint">명단은 {LISTS_MAX}개까지 이 휴대폰에만 저장돼요. 같은 이름으로 저장하면 새로 바꿔요.</p>
        </div>
      )}
    </BottomSheet>
  );

  const aboutSheet = (
    <BottomSheet open={sheet?.k === 'about'} onClose={() => setSheet(null)} header={<BottomSheet.Header>이렇게 공정하게 섞어요</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => setSheet(null)}>알겠어요</BottomSheet.CTA>}>
      {sheet?.k === 'about' && (
        <div className="sheet">
          <ul className="about-list">
            <li>
              <b>기기의 암호용 난수</b>(crypto.getRandomValues)로 시작값을 뽑아요. 누가 눌러도 결과를 미리 알 수 없어요.
            </li>
            <li>사다리는 가로줄도 무작위지만, 아래 결과 칸의 순서를 한 번 더 고르게 섞어요. 그래서 어느 자리에서 출발해도 모든 결과가 나올 확률이 같아요.</li>
            <li>팀 나누기는 고르게 섞은 뒤 차례로 나눠 줘요. 팀 인원은 많아야 1명 차이예요. 짝 조건이 있으면 조건을 지키는 안에서 섞어요.</li>
            <li>
              <b>결과 코드</b>: 같은 명단(순서까지)·같은 설정에 같은 코드를 넣으면 똑같은 결과가 나와요. 공유한 결과를 친구가 직접 확인할 수 있어요.
            </li>
            <li>재미로 정하는 도구예요. 돈이나 물건을 거는 데 쓰지 말아 주세요.</li>
            <li>명단과 결과는 이 휴대폰에만 저장돼요. 서버로 보내지 않아요.</li>
          </ul>
        </div>
      )}
    </BottomSheet>
  );

  const sheets = (
    <>
      {shareSheet}
      {codeSheet}
      {pairSheet}
      {saveSheet}
      {aboutSheet}
    </>
  );

  // ── 저장한 명단 ──
  if (screen === 'lists') {
    return (
      <div className="app page">
        <Bar title="저장한 명단" onBack={back} />
        {!lists.length ? (
          <section className="empty">
            <LadderArt size={100} />
            <p className="empty-title">아직 저장한 명단이 없어요</p>
            <p>회사 팀·가족·친구 모임처럼 자주 쓰는 명단을 저장해 두면 한 번에 불러올 수 있어요.</p>
          </section>
        ) : (
          <>
            <p className="hint pad-x">눌러서 불러오면 지금 명단이 바뀌어요({LISTS_MAX}개까지).</p>
            <ul className="rec-list">
              {lists.map((l) => (
                <li key={l.id} className="rec">
                  <button type="button" className="rec-main" onClick={() => loadList(l)}>
                    <b className="rec-title">
                      {l.title} <span className="rec-count">{l.names.length}명</span>
                    </b>
                    <span className="rec-names">{namesSummary(l.names, 5)}</span>
                  </button>
                  <button type="button" className="icon-btn rec-del" aria-label={`${l.title} 명단 지우기`} onClick={() => deleteList(l)}>
                    <CloseIcon />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="actions top-gap">
          <Button size="large" display="block" variant="weak" className="weak-btn" disabled={!n} onClick={() => { setListTitle(''); setSheet({ k: 'save' }); }}>
            {n ? `지금 명단(${n}명) 저장하기` : '명단이 비어 있어요'}
          </Button>
        </div>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 홈 ──
  const pairs = livePairs(names, tset.pairs);
  const T = n ? teamCount(n, tset) : 0;
  const ladderCnt = Math.max(LADDER_MIN, Math.min(LADDER_MAX, n));

  const settings =
    mode === 'ladder' ? (
      <section className="card set-card" aria-label="결과 칸">
        <h2>아래 결과 칸</h2>
        <div className="kind-pick" role="radiogroup" aria-label="결과 칸 종류">
          {(['duty', 'order', 'custom'] as LadderPreset[]).map((p) => (
            <button key={p} type="button" role="radio" aria-checked={lset.preset === p} className={lset.preset === p ? 'on' : ''} onClick={() => setPreset(p)}>
              {PRESET_NAME[p]}
            </button>
          ))}
        </div>
        {lset.preset === 'duty' && (
          <div className="step-row">
            <span>당번 몇 명?</span>
            <div className="stepper" role="group" aria-label="당번 수">
              <button type="button" aria-label="당번 줄이기" disabled={lset.duty <= 1} onClick={() => update({ ladder: { ...lset, duty: Math.max(1, Math.min(ladderCnt - 1, lset.duty) - 1) } })}>
                −
              </button>
              <b aria-live="polite">{Math.max(1, Math.min(ladderCnt - 1, lset.duty))}명</b>
              <button type="button" aria-label="당번 늘리기" disabled={lset.duty >= ladderCnt - 1} onClick={() => update({ ladder: { ...lset, duty: Math.min(ladderCnt - 1, lset.duty + 1) } })}>
                +
              </button>
            </div>
          </div>
        )}
        {lset.preset === 'custom' && (
          <>
            <div className="label-grid">
              {Array.from({ length: ladderCnt }, (_, i) => (
                <label key={i} className="label-in">
                  <span aria-hidden="true">{i + 1}</span>
                  <input value={lset.labels[i] ?? ''} placeholder={PASS} aria-label={`결과 칸 ${i + 1}`} autoComplete="off" enterKeyHint="next" onChange={(e) => setLabel(i, e.target.value)} />
                </label>
              ))}
            </div>
            <div className="chips" aria-label="빈 칸에 넣기">
              {LABEL_IDEAS.map((t) => (
                <button key={t} type="button" className="chip-btn small" onClick={() => fillIdea(t)}>
                  + {t}
                </button>
              ))}
            </div>
          </>
        )}
        <p className="hint">
          {labelSummary(labels)} — 칸 순서는 사다리를 만들 때 고르게 섞여요.{lset.preset === 'custom' ? ` 빈 칸은 '${PASS}'.` : ''}
        </p>
      </section>
    ) : mode === 'team' ? (
      <section className="card set-card" aria-label="팀 나누는 방법">
        <h2>어떻게 나눌까요?</h2>
        <div className="seg">
          <SegmentedControl value={tset.by} onChange={(v) => update({ team: { ...tset, by: v === 'size' ? 'size' : 'count' } })}>
            <SegmentedControl.Item value="count">팀 수로</SegmentedControl.Item>
            <SegmentedControl.Item value="size">한 팀 인원으로</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        <div className="step-row">
          <span>{tset.by === 'count' ? '몇 팀?' : '한 팀에 몇 명?'}</span>
          {tset.by === 'count' ? (
            <div className="stepper" role="group" aria-label="팀 수">
              <button type="button" aria-label="팀 수 줄이기" disabled={tset.count <= TEAM_MIN} onClick={() => update({ team: { ...tset, count: tset.count - 1 } })}>
                −
              </button>
              <b aria-live="polite">{tset.count}팀</b>
              <button type="button" aria-label="팀 수 늘리기" disabled={tset.count >= TEAM_MAX} onClick={() => update({ team: { ...tset, count: tset.count + 1 } })}>
                +
              </button>
            </div>
          ) : (
            <div className="stepper" role="group" aria-label="한 팀 인원">
              <button type="button" aria-label="한 팀 인원 줄이기" disabled={tset.size <= 1} onClick={() => update({ team: { ...tset, size: tset.size - 1 } })}>
                −
              </button>
              <b aria-live="polite">{tset.size}명</b>
              <button type="button" aria-label="한 팀 인원 늘리기" disabled={tset.size >= 15} onClick={() => update({ team: { ...tset, size: tset.size + 1 } })}>
                +
              </button>
            </div>
          )}
        </div>
        {n >= 2 && !why && (
          <p className="hint">
            {n}명 → {T}팀 ({Array.from({ length: T }, (_, i) => Math.floor(n / T) + (i < n % T ? 1 : 0)).join('·')}명)
          </p>
        )}
        <div className="pair-head">
          <h3>짝 조건(선택)</h3>
          <button type="button" className="text-btn" disabled={n < 2} onClick={() => { setPairPick([]); setSheet({ k: 'pair' }); }}>
            + 더하기
          </button>
        </div>
        {pairs.length ? (
          <ul className="pair-list">
            {pairs.map((p, i) => (
              <li key={`${p.a}-${p.b}-${p.kind}`} className={p.kind}>
                <span>
                  <b>{p.a}</b>·<b>{p.b}</b> {p.kind === 'apart' ? '같은 팀 금지' : '꼭 같은 팀'}
                </span>
                <button type="button" className="icon-btn" aria-label={`${p.a}·${p.b} 조건 빼기`} onClick={() => removePair(i)}>
                  <CloseIcon />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">예: 지난번 같은 팀이던 두 사람은 떨어뜨리기, 아이와 보호자는 같은 팀</p>
        )}
      </section>
    ) : (
      <section className="card set-card" aria-label="순서 정하기">
        <h2>순서 정하기</h2>
        <p className="hint">발표 순서·청소 순서·자리 순서를 1번부터 정해요. 한 명씩 차례로 열려요.</p>
      </section>
    );

  const resultEl = run && !why && (
    <section id="result" className="card result" aria-label="결과">
      <div className="result-head">
        <h2>{mode === 'ladder' ? (allOpen ? '사다리 결과' : '이름을 눌러 내려가 보세요') : mode === 'team' ? '팀 나누기 결과' : '정해진 순서'}</h2>
      </div>
      {ladder && <LadderView key={`${run.seed}-${run.sig}`} ladder={ladder} names={names} labels={labels} onReveal={() => haptic('tickWeak')} onAllDone={() => { setAllOpen(true); haptic('success'); }} />}
      {teamRes?.kind === 'err' && <p className="notice">{teamRes.msg}</p>}
      {teamRes?.kind === 'ok' && (
        <ul className="teams" key={run.seed}>
          {teamRes.teams.map((t, i) => (
            <li key={i} className={`team c-${TEAM_LOOK[i % TEAM_LOOK.length].color}`} style={{ animationDelay: `${i * 90}ms` }}>
              <div className="team-head">
                <span className="team-emoji" aria-hidden="true">
                  {TEAM_LOOK[i % TEAM_LOOK.length].emoji}
                </span>
                <b>{teamName(i)}</b>
                <span className="team-count">{t.length}명</span>
              </div>
              <p className="team-names">{t.join(' · ')}</p>
            </li>
          ))}
        </ul>
      )}
      {order && (
        <>
          <ol className="order" aria-live="polite">
            {order.map((nm, i) => (
              <li key={`${run.seed}-${i}`} className={i < shown ? 'open' : ''} aria-hidden={i >= shown || undefined}>
                <span className="place">{i + 1}</span>
                <b>{i < shown ? nm : '?'}</b>
              </li>
            ))}
          </ol>
          {shown < order.length && (
            <button type="button" className="chip-btn strong center-self" onClick={() => setReveal({ key: orderKey, k: orderLen })}>
              한 번에 보기
            </button>
          )}
        </>
      )}
      <div className="fair">
        <ShieldIcon />
        <span>
          {FAIR_NOTE} · 코드 <b className="code">{prettyCode(codeOf(run.seed))}</b>
        </span>
      </div>
      <div className="row2">
        <Button size="large" variant="weak" className="weak-btn" onClick={() => { setCodeIn(''); setCodeErr(''); setSheet({ k: 'code' }); }}>
          코드로 확인
        </Button>
        <Button size="large" disabled={teamRes?.kind === 'err'} onClick={() => setSheet({ k: 'share' })}>
          공유하기
        </Button>
      </div>
    </section>
  );

  return (
    <div className="app page">
      <header className="top">
        <h1>사다리·팀 나누기</h1>
        <button type="button" className="top-btn" aria-label={`저장한 명단 ${lists.length}개`} onClick={() => go('lists')}>
          <ListIcon />
          <span>명단</span>
        </button>
      </header>

      <div className="seg mode-seg">
        <SegmentedControl value={mode} onChange={(v) => { haptic('tickWeak'); setAllOpen(false); update({ mode: v as Mode }); }}>
          {(['ladder', 'team', 'order'] as Mode[]).map((m) => (
            <SegmentedControl.Item key={m} value={m}>
              {MODE_NAME[m]}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>

      {!n && (
        <section className="intro">
          <LadderArt />
          <p className="intro-title">당번·팀·순서를 공정하게 정해요</p>
          <p>이름만 넣으면 사다리, 팀 나누기, 순서 정하기를 바로 할 수 있어요.</p>
        </section>
      )}

      <section className="card names-card" aria-label="참가자">
        <div className="names-head">
          <h2>
            참가자 <span className="count">{n}명</span>
          </h2>
          {n > 0 && (
            <button type="button" className="text-btn danger" onClick={clearNames}>
              모두 지우기
            </button>
          )}
        </div>
        {n > 0 && (
          <ul className="name-chips">
            {names.map((nm) => (
              <li key={nm}>
                <button type="button" className="name-chip" aria-label={`${nm} 빼기`} onClick={() => removeName(nm)}>
                  <span>{nm}</span>
                  <CloseIcon size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="add-row">
          <input
            className="text-in"
            value={draft}
            placeholder={n ? '이름 더 넣기' : '이름 넣기'}
            aria-label="이름 넣기. 쉼표로 여러 명을 한 번에 넣을 수 있어요"
            autoComplete="off"
            enterKeyHint="done"
            disabled={n >= NAMES_MAX}
            onChange={(e) => setDraft(cut(e.target.value, 200))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addDraft();
              }
            }}
          />
          <button type="button" className="add-btn" aria-label="이름 더하기" disabled={!draft.trim()} onClick={addDraft}>
            <PlusIcon />
          </button>
        </div>
        {!n && <p className="hint">쉼표로 여러 명을 한 번에 넣을 수 있어요. 예: 지수, 하늘, 도윤</p>}
        {!n ? (
          <div className="chips">
            <button type="button" className="chip-btn" onClick={putExample}>
              예시 6명 넣어 보기
            </button>
            {lists.length > 0 && (
              <button type="button" className="chip-btn" onClick={() => go('lists')}>
                저장한 명단 불러오기
              </button>
            )}
          </div>
        ) : (
          <div className="chips">
            <button type="button" className="chip-btn small" onClick={() => { setListTitle(''); setSheet({ k: 'save' }); }}>
              이 명단 저장
            </button>
            {n < 7 && mode !== 'ladder' && (
              <button type="button" className="chip-btn small" onClick={() => update({ names: addNames(names, EXAMPLE_MORE.join(',')).names })}>
                예시 이름 더 넣기
              </button>
            )}
          </div>
        )}
      </section>

      {settings}

      <div className="actions">
        <Button size="xlarge" display="block" disabled={!!why} onClick={shuffleNow}>
          <span className="cta-in">
            {run ? <ShuffleIcon /> : null}
            {run ? '다시 섞기' : CTA_NAME[mode]}
          </span>
        </Button>
        {why && n > 0 && <p className="err center">{why}</p>}
      </div>

      {resultEl}

      <div className="links">
        <button type="button" className="text-btn" onClick={() => setSheet({ k: 'about' })}>
          어떻게 공정하게 섞나요?
        </button>
        {!resultEl && (
          <button type="button" className="text-btn" onClick={() => { setCodeIn(''); setCodeErr(''); setSheet({ k: 'code' }); }}>
            결과 코드로 확인
          </button>
        )}
      </div>
      <p className="foot">
        {APP_TITLE} · 로그인 없이 이 휴대폰에만 저장돼요.
      </p>
      {sheets}
      {toastEl}
    </div>
  );
}
