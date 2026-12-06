import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { Avatar, CheckMark, Dots, GearIcon, HouseArt, ShuffleIcon } from './Art';
import { ChoreSheet, MemberSheet } from './Editors';
import { WEEKDAYS, addDays, kstDay, md, msToMidnight, short, weekDays, weekRange, weekStartOf, weekdayOf } from './lib/dates';
import { ANIMALS, COLORS, MAX_CHORES, MAX_MEMBERS, MIN_MEMBERS, WEIGHT_NAME, freqLabel, offLabel, type Chore, type Member } from './lib/model';
import { fairness, itemsOn, loads, reassign, regenerate, toggleDone, type Assign, type Plan } from './lib/rotation';
import { shareText, type ShareMode } from './lib/share';
import { BACKUP_KEY, STORE_KEY, applyEdit, emptyData, ensureWeek, isStarted, planOf, restore, serialize, withPlan, type Data } from './lib/store';
import { TEMPLATES, fromTemplate, newId, type TemplateId } from './lib/templates';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareText as sendText } from './lib/toss';

type Screen = 'home' | 'manage';
type Tab = 'today' | 'week';
type Sheet =
  | null
  | { k: 'swap'; key: string; ws: string }
  | { k: 'member'; id: string | null }
  | { k: 'chore'; id: string | null }
  | { k: 'share' }
  | { k: 'reset' }
  | { k: 'about' };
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
    const accent = dark ? '#5ccfc0' : '#0f766e';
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

/** 이번 주와 다음 주 표가 있게(없으면 만든다) */
const ensureNow = (d: Data, day: string) => ensureWeek(ensureWeek(d, weekStartOf(day), day), addDays(weekStartOf(day), 7), day);

const dayName = (day: string) => `${WEEKDAYS[weekdayOf(day)]}요일`;

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stack, setStack] = useState<Screen[]>(['home']);
  const [tab, setTab] = useState<Tab>('today');
  const [weekOff, setWeekOff] = useState<0 | 1>(0);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [pop, setPop] = useState('');
  const [shareMode, setShareMode] = useState<ShareMode>('day');
  const [busy, setBusy] = useState(false);
  const today = kstDay(now);
  const curWs = weekStartOf(today);
  const viewWs = weekOff ? addDays(curWs, 7) : curWs;
  const screen = stack[stack.length - 1];
  const started = isStarted(data);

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
      // 이번 주 표가 없으면 만든다
      setData(ensureNow(r.data, kstDay(Date.now())));
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (loaded) void saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);

  // 자정이 지나면 오늘을 새로 계산(켜 둔 채로 있어도, 앱으로 돌아와도). 새 주가 되면 새 표
  useEffect(() => {
    const tick = () => {
      const n = Date.now();
      const day = kstDay(n);
      setNow(n);
      setData((d) => ensureNow(d, day));
    };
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
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!pop) return;
    const t = window.setTimeout(() => setPop(''), 900);
    return () => window.clearTimeout(t);
  }, [pop]);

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

  const { members, chores } = data;
  const mById = new Map(members.map((m) => [m.id, m]));
  const cById = new Map(chores.map((c) => [c.id, c]));
  const plan: Plan | undefined = planOf(data, curWs);
  const viewPlan: Plan | undefined = planOf(data, viewWs);
  const usedIds = [...members.map((m) => m.id), ...chores.map((c) => c.id), ...data.plans.flatMap((p) => p.items.flatMap((a) => [a.memberId, a.choreId]))];

  const edit = (ms: Member[], cs: Chore[], msg: string, before: Data = data) => {
    setData((d) => ensureNow(applyEdit(d, ms, cs, today), today));
    setSheet(null);
    setToast({ msg, undo: before });
  };
  const undo = () => {
    if (toast?.undo) {
      haptic('tickWeak');
      setData(ensureNow(toast.undo, today));
    }
    setToast(null);
  };

  // ── 시작 ──
  const start = (id: TemplateId) => {
    const t = fromTemplate(id, curWs);
    haptic('success');
    setData(ensureNow({ v: 1, ...t, plans: [] }, today));
    setTab('today');
    setToast({ msg: '이번 주 당번표를 만들었어요. 이름·집안일은 오른쪽 위에서 바꿔요' });
  };
  const startCustom = () => {
    haptic('tickWeak');
    setData({ v: 1, members: [{ id: 'm1', name: '나', animal: 'rabbit', color: 'pink', off: [] }, { id: 'm2', name: '가족', animal: 'bear', color: 'sky', off: [] }], chores: [], plans: [] });
    go('manage');
    setToast({ msg: '이름을 바꾸고 집안일을 더해 보세요' });
  };

  // ── 했어요 ──
  const onDone = (a: Assign) => {
    if (!plan) return;
    const before = data;
    const next = toggleDone(plan, a.key);
    setData((d) => withPlan(d, next));
    const c = cById.get(a.choreId);
    const m = mById.get(a.memberId);
    if (a.done) {
      haptic('tickWeak');
      setToast({ msg: `${c?.name ?? ''} 아직 안 했어요로 바꿨어요`, undo: before });
      return;
    }
    setPop(a.key);
    const todays = itemsOn(next, today);
    const mine = todays.filter((x) => x.memberId === a.memberId);
    if (todays.every((x) => x.done)) {
      haptic('confetti');
      setToast({ msg: '오늘 집안일이 모두 끝났어요. 다들 수고했어요!', undo: before });
    } else if (mine.every((x) => x.done)) {
      haptic('success');
      setToast({ msg: `${m?.name ?? ''}, 오늘 몫 끝! 고마워요`, undo: before });
    } else {
      haptic('tickMedium');
      setToast({ msg: `${c?.name ?? ''} 했어요`, undo: before });
    }
  };

  // ── 바꾸기·다시 나누기 ──
  const swapTo = (ws: string, key: string, memberId: string) => {
    const p = planOf(data, ws);
    if (!p) return;
    const a = p.items.find((x) => x.key === key);
    if (!a || a.memberId === memberId) {
      setSheet(null);
      return;
    }
    const before = data;
    setData((d) => withPlan(d, reassign(p, key, memberId)));
    setSheet(null);
    haptic('tickWeak');
    setToast({ msg: `${cById.get(a.choreId)?.name ?? ''}, ${mById.get(memberId)?.name ?? ''}에게 맡겼어요`, undo: before });
  };
  const toggleIn = (ws: string, key: string) => {
    const p = planOf(data, ws);
    if (!p) return;
    const before = data;
    setData((d) => withPlan(d, toggleDone(p, key)));
    setSheet(null);
    haptic('tickWeak');
    setToast({ msg: '바꿨어요', undo: before });
  };
  const reshuffle = () => {
    if (!viewPlan) return;
    const before = data;
    const lastWeek = planOf(data, addDays(viewWs, -7));
    setData((d) => withPlan(d, regenerate(viewPlan, members, chores, today, lastWeek)));
    haptic('tickMedium');
    setToast({ msg: weekOff ? '다음 주 표를 다시 나눴어요' : '남은 날을 다시 나눴어요. 한 일은 그대로예요', undo: before });
  };

  // ── 공유 ──
  const doShare = async (copyOnly: boolean) => {
    if (!viewPlan || busy) return;
    setBusy(true);
    const link = copyOnly ? '' : await appLink();
    const text = shareText(viewPlan, members, chores, shareMode, link);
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
    setToast({ msg: r === 'shared' ? '공유창을 열었어요' : r === 'copied' ? '글을 복사했어요. 단톡방에 붙여 넣어요' : '보내지 못했어요. 글을 길게 눌러 복사해 주세요' });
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
  const swapSheet = (() => {
    if (sheet?.k !== 'swap') return null;
    const p = planOf(data, sheet.ws);
    const a = p?.items.find((x) => x.key === sheet.key);
    const c = a && cById.get(a.choreId);
    if (!p || !a || !c) return null;
    const t = loads(p, members, chores);
    const canToggle = a.date <= today;
    return (
      <BottomSheet open onClose={() => setSheet(null)} header={<BottomSheet.Header>{`${c.name} · ${md(a.date)}(${WEEKDAYS[weekdayOf(a.date)]})`}</BottomSheet.Header>}>
        <div className="sheet">
          <p className="sheet-sub">누가 할까요? 고르면 바로 바뀌어요.</p>
          <div className="pick-list" role="radiogroup" aria-label="맡을 사람">
            {members.map((m) => {
              const cur = m.id === a.memberId;
              const off = m.off.includes(weekdayOf(a.date));
              const after = cur ? t[m.id] : t[m.id] + c.weight;
              return (
                <button key={m.id} type="button" role="radio" aria-checked={cur} className={`pick ${cur ? 'on' : ''}`} onClick={() => swapTo(sheet.ws, a.key, m.id)}>
                  <Avatar animal={m.animal} color={m.color} size={40} />
                  <span className="pick-text">
                    <b>{m.name}</b>
                    <span>{cur ? `지금 당번 · 이번 주 무게 ${t[m.id]}` : `이번 주 무게 ${t[m.id]} → ${after}`}</span>
                  </span>
                  {off && <span className="tag warn">{WEEKDAYS[weekdayOf(a.date)]}요일 쉬어요</span>}
                  {cur && <span className="tag">지금</span>}
                </button>
              );
            })}
          </div>
          {canToggle && (
            <Button size="large" variant="weak" className="weak-btn" display="block" onClick={() => toggleIn(sheet.ws, a.key)}>
              {a.done ? '아직 안 했어요로 바꾸기' : '했어요로 표시하기'}
            </Button>
          )}
        </div>
      </BottomSheet>
    );
  })();

  const shareSheet = sheet?.k === 'share' && viewPlan && (
    <BottomSheet
      open
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>가족에게 보낼 당번표</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={busy} onClick={() => doShare(false)}>
          단톡방에 보내기
        </BottomSheet.CTA>
      }
    >
      <div className="sheet">
        <div className="seg">
        <SegmentedControl value={shareMode} onChange={(v) => setShareMode(v as ShareMode)}>
          <SegmentedControl.Item value="day">요일별로</SegmentedControl.Item>
          <SegmentedControl.Item value="person">사람별로</SegmentedControl.Item>
        </SegmentedControl>
        </div>
        <pre className="share-preview" tabIndex={0} aria-label="보낼 글 미리 보기">
          {shareText(viewPlan, members, chores, shareMode)}
        </pre>
        <button type="button" className="text-btn" onClick={() => doShare(true)}>
          글만 복사하기
        </button>
      </div>
    </BottomSheet>
  );

  const editMember = sheet?.k === 'member' ? (sheet.id ? mById.get(sheet.id) ?? null : null) : null;
  const freeAnimal = ANIMALS.find((x) => !members.some((m) => m.animal === x)) ?? ANIMALS[0];
  const freeColor = COLORS.find((x) => !members.some((m) => m.color === x)) ?? COLORS[0];
  const memberSheet = sheet?.k === 'member' && (
    <MemberSheet
      key={sheet.id ?? 'new'}
      open
      member={editMember}
      fallback={{ animal: freeAnimal, color: freeColor }}
      canDelete={members.length > MIN_MEMBERS}
      onClose={() => setSheet(null)}
      onSave={(dr) => {
        if (editMember) edit(members.map((m) => (m.id === editMember.id ? { ...m, ...dr } : m)), chores, `${dr.name} 정보를 바꿨어요`);
        else edit([...members, { id: newId('m', usedIds), ...dr }], chores, `${dr.name}을(를) 더했어요. 남은 날 표에 넣었어요`);
      }}
      onDelete={() => editMember && edit(members.filter((m) => m.id !== editMember.id), chores, `${editMember.name}을(를) 뺐어요. 남은 일은 다른 식구에게 나눴어요`)}
    />
  );
  const editChore = sheet?.k === 'chore' ? (sheet.id ? cById.get(sheet.id) ?? null : null) : null;
  const choreSheet = sheet?.k === 'chore' && (
    <ChoreSheet
      key={sheet.id ?? 'new'}
      open
      chore={editChore}
      weekStart={curWs}
      onClose={() => setSheet(null)}
      onSave={(dr) => {
        if (editChore) edit(members, chores.map((c) => (c.id === editChore.id ? { ...c, ...dr } : c)), `${dr.name}을(를) 바꿨어요`);
        else edit(members, [...chores, { id: newId('c', usedIds), ...dr }], `${dr.name}을(를) 더했어요. 이번 주 표에 넣었어요`);
      }}
      onDelete={() => editChore && edit(members, chores.filter((c) => c.id !== editChore.id), `${editChore.name}을(를) 지웠어요`)}
    />
  );

  const resetSheet = (
    <BottomSheet
      open={sheet?.k === 'reset'}
      onClose={() => setSheet(null)}
      header={<BottomSheet.Header>처음부터 다시 시작할까요?</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA
          onClick={() => {
            const before = data;
            setData(emptyData());
            setSheet(null);
            setStack(['home']);
            setTab('today');
            setWeekOff(0);
            setToast({ msg: '모두 지웠어요', undo: before });
          }}
        >
          모두 지우고 처음으로
        </BottomSheet.CTA>
      }
    >
      {sheet?.k === 'reset' && (
        <div className="sheet">
          <p>식구 {members.length}명, 집안일 {chores.length}가지, 당번표를 모두 지우고 첫 화면으로 가요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.</p>
        </div>
      )}
    </BottomSheet>
  );

  const aboutSheet = (
    <BottomSheet open={sheet?.k === 'about'} onClose={() => setSheet(null)} header={<BottomSheet.Header>이렇게 나눠요</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => setSheet(null)}>알겠어요</BottomSheet.CTA>}>
      {sheet?.k === 'about' && (
        <div className="sheet">
          <ul className="about-list">
            <li>
              집안일마다 <b>무게</b>가 있어요. 가벼움 1 · 보통 2 · 힘듦 3. 상이나 선물이 아니라 고르게 나누려고 쓰는 숫자예요.
            </li>
            <li>무거운 일부터, 이번 주 무게 합이 가장 적은 사람에게 맡겨요. 같은 날 일은 여러 사람에게 나눠요.</li>
            <li>못 하는 요일로 고른 날에는 맡기지 않아요. 그날 모두 쉬면 한 사람에게 맡기고 표에 '!'로 알려요.</li>
            <li>지난주에 한 일은 이번 주엔 다른 사람에게 먼저 돌아가요.</li>
            <li>표의 칸을 누르면 사람을 바꿀 수 있고, '다시 나누기'는 이미 한 일과 지난 날을 그대로 두고 남은 칸만 새로 나눠요.</li>
            <li>모든 내용은 이 휴대폰에만 저장돼요. 서버로 보내지 않아요.</li>
          </ul>
        </div>
      )}
    </BottomSheet>
  );

  const sheets = (
    <>
      {swapSheet}
      {shareSheet}
      {memberSheet}
      {choreSheet}
      {resetSheet}
      {aboutSheet}
    </>
  );

  // ── 첫 화면(시작 전) ──
  if (!started && screen === 'home') {
    return (
      <div className="app page">
        <section className="intro">
          <HouseArt size={170} />
          <h1>우리집 집안일, 돌아가며 공평하게</h1>
          <p>누구와 사는지 고르면 이번 주 당번표를 바로 만들어 드려요. 이름과 집안일은 나중에 바꿀 수 있어요.</p>
        </section>
        <h2 className="sec-head">누구와 살고 있나요?</h2>
        <div className="tpl-list">
          {TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="tpl" onClick={() => start(t.id)}>
              <span className="tpl-faces" aria-hidden="true">
                {t.members.map(([n, a, c]) => (
                  <Avatar key={n} animal={a} color={c} size={34} />
                ))}
              </span>
              <span className="tpl-text">
                <b>{t.title}</b>
                <span>{t.sub}</span>
              </span>
              <span className="chev-r" aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="links">
          <button type="button" className="text-btn" onClick={startCustom}>
            처음부터 직접 만들기
          </button>
          <button type="button" className="text-btn" onClick={() => setSheet({ k: 'about' })}>
            어떻게 나누나요?
          </button>
        </div>
        <p className="foot">로그인 없이 이 휴대폰에만 저장돼요.</p>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 식구·집안일 관리 ──
  if (screen === 'manage') {
    return (
      <div className="app page">
        <Bar title="식구·집안일" onBack={back} />
        <h2 className="sec-head">
          식구 <span>{members.length}명</span>
        </h2>
        <ul className="rows card-list">
          {members.map((m) => (
            <li key={m.id}>
              <button type="button" className="row" onClick={() => setSheet({ k: 'member', id: m.id })}>
                <Avatar animal={m.animal} color={m.color} size={40} />
                <span className="row-text">
                  <b>{m.name}</b>
                  <span>{offLabel(m.off)}</span>
                </span>
                <span className="chev-r" aria-hidden="true" />
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="row add" disabled={members.length >= MAX_MEMBERS} onClick={() => setSheet({ k: 'member', id: null })}>
              <span className="plus" aria-hidden="true">
                +
              </span>
              <span className="row-text">
                <b>식구 더하기</b>
                {members.length >= MAX_MEMBERS && <span>{MAX_MEMBERS}명까지 함께 쓸 수 있어요</span>}
              </span>
            </button>
          </li>
        </ul>

        <h2 className="sec-head">
          집안일 <span>{chores.length}가지</span>
        </h2>
        {!chores.length && (
          <p className="empty-line">
            아직 집안일이 없어요. 설거지·분리수거처럼 자주 하는 일을 더하면 이번 주 당번표를 바로 나눠 드려요.
          </p>
        )}
        <ul className="rows card-list">
          {chores.map((c) => (
            <li key={c.id}>
              <button type="button" className="row" onClick={() => setSheet({ k: 'chore', id: c.id })}>
                <Dots n={c.weight} />
                <span className="row-text">
                  <b>{c.name}</b>
                  <span>
                    {freqLabel(c.freq)} · {WEIGHT_NAME[c.weight]}
                  </span>
                </span>
                <span className="chev-r" aria-hidden="true" />
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="row add" disabled={chores.length >= MAX_CHORES} onClick={() => setSheet({ k: 'chore', id: null })}>
              <span className="plus" aria-hidden="true">
                +
              </span>
              <span className="row-text">
                <b>집안일 더하기</b>
                {chores.length >= MAX_CHORES && <span>{MAX_CHORES}가지까지 넣을 수 있어요</span>}
              </span>
            </button>
          </li>
        </ul>
        <p className="hint pad-x">고치면 오늘부터 남은 칸만 다시 맞춰요. 이미 한 일과 지난 날은 그대로예요.</p>
        <div className="links">
          <button type="button" className="text-btn" onClick={() => setSheet({ k: 'about' })}>
            어떻게 나누나요?
          </button>
          <button type="button" className="text-btn danger" onClick={() => setSheet({ k: 'reset' })}>
            처음부터 다시 시작
          </button>
        </div>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 홈: 오늘 / 이번 주 ──
  const header = (
    <>
      <header className="top">
        <h1>우리집 당번표</h1>
        <button type="button" className="top-btn" aria-label="식구·집안일 고치기" onClick={() => go('manage')}>
          <GearIcon />
          <span>식구·집안일</span>
        </button>
      </header>
      <div className="tabs seg">
        <SegmentedControl value={tab} onChange={(v) => setTab(v as Tab)}>
          <SegmentedControl.Item value="today">오늘</SegmentedControl.Item>
          <SegmentedControl.Item value="week">주간 표</SegmentedControl.Item>
        </SegmentedControl>
      </div>
    </>
  );

  const noChores = (
    <section className="empty">
      <HouseArt size={120} />
      <p className="empty-title">아직 집안일이 없어요</p>
      <p>설거지·분리수거처럼 자주 하는 일을 더하면 당번표를 바로 나눠 드려요.</p>
      <Button size="large" onClick={() => go('manage')}>
        집안일 더하기
      </Button>
    </section>
  );

  if (tab === 'today') {
    const todays = plan ? itemsOn(plan, today) : [];
    const done = todays.filter((a) => a.done).length;
    const total = todays.length;
    const allDone = total > 0 && done === total;
    return (
      <div className="app page">
        {header}
        <p className="date-line">
          {md(today)} {dayName(today)}
        </p>
        {!chores.length ? (
          noChores
        ) : !total ? (
          <section className="empty">
            <HouseArt size={120} />
            <p className="empty-title">오늘은 정해진 집안일이 없어요</p>
            <p>푹 쉬어요. 이번 주 남은 날은 주간 표에서 볼 수 있어요.</p>
            <Button size="large" variant="weak" className="weak-btn" onClick={() => setTab('week')}>
              주간 표 보기
            </Button>
          </section>
        ) : (
          <>
            <section className={`card summary ${allDone ? 'all' : ''}`} aria-label="오늘 진행">
              <p className="summary-line">{allDone ? '오늘 집안일이 모두 끝났어요!' : done ? `오늘 할 일 ${total}개 중 ${done}개 했어요` : `오늘 할 일 ${total}개, 하나씩 해 봐요`}</p>
              <div className="pbar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`${total}개 중 ${done}개`}>
                <div style={{ width: `${(done / total) * 100}%` }} />
              </div>
            </section>
            {members.map((m) => {
              const mine = todays.filter((a) => a.memberId === m.id);
              const left = mine.filter((a) => !a.done).length;
              const off = m.off.includes(weekdayOf(today));
              return (
                <section key={m.id} className={`card person ${mine.length && !left ? 'clear' : ''}`} aria-label={`${m.name} 오늘 할 일`}>
                  <div className="person-head">
                    <Avatar animal={m.animal} color={m.color} size={40} />
                    <h2>{m.name}</h2>
                    <span className={`tag ${mine.length && !left ? 'good' : ''}`}>{!mine.length ? (off ? '오늘 쉬는 날' : '오늘은 없어요') : left ? `${left}개 남았어요` : '오늘 몫 끝'}</span>
                  </div>
                  {mine.length > 0 && (
                    <ul className="tasks">
                      {mine.map((a) => {
                        const c = cById.get(a.choreId);
                        if (!c) return null;
                        return (
                          <li key={a.key} className={`task ${a.done ? 'done' : ''} ${pop === a.key ? 'pop' : ''}`}>
                            <button type="button" className="check" role="checkbox" aria-checked={a.done} aria-label={`${m.name} ${c.name} 했어요`} onClick={() => onDone(a)}>
                              <i>
                                <CheckMark />
                              </i>
                              <span className="burst" aria-hidden="true">
                                {Array.from({ length: 8 }, (_, k) => (
                                  <b key={k} style={{ transform: `rotate(${k * 45}deg)` }} />
                                ))}
                              </span>
                            </button>
                            <span className="task-name">{c.name}</span>
                            <span className="task-w">
                              <Dots n={c.weight} />
                              <span>{WEIGHT_NAME[c.weight]}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </>
        )}
        <div className="links">
          <button type="button" className="text-btn" onClick={() => setSheet({ k: 'about' })}>
            어떻게 나누나요?
          </button>
        </div>
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 주간 표 ──
  const p = viewPlan;
  const t = p ? loads(p, members, chores) : {};
  const f = fairness(t);
  const maxLoad = Math.max(1, ...Object.values(t));
  const days = weekDays(viewWs);
  const forcedDays = p ? [...new Set(p.items.filter((a) => a.forced).map((a) => a.date))] : [];
  const names = (ids: string[]) => ids.map((id) => mById.get(id)?.name ?? '').join('·');
  return (
    <div className="app page has-cta">
      {header}
      <div className="week-nav">
        <button type="button" className="icon-btn" aria-label="이번 주 보기" disabled={weekOff === 0} onClick={() => setWeekOff(0)}>
          <span className="chev-l" aria-hidden="true" />
        </button>
        <p>
          <b>{weekOff ? '다음 주' : '이번 주'}</b>
          <span>{weekRange(viewWs)}</span>
        </p>
        <button type="button" className="icon-btn" aria-label="다음 주 보기" disabled={weekOff === 1} onClick={() => {
            setWeekOff(1);
            setData((d) => ensureNow(d, today));
          }}>
          <span className="chev-r big" aria-hidden="true" />
        </button>
      </div>
      {!chores.length || !p ? (
        noChores
      ) : (
        <>
          <section className="card fair" aria-label="집안일 무게 나눔">
            <div className="fair-head">
              <h2>집안일 무게</h2>
              <span className={`tag ${f.level === 'even' ? 'good' : f.level === 'uneven' ? 'warn' : ''}`}>{f.level === 'even' ? '고르게 나눴어요' : f.level === 'slight' ? '조금 차이 나요' : '한쪽으로 몰렸어요'}</span>
            </div>
            <ul className="fair-list">
              {members.map((m) => {
                const v = t[m.id] ?? 0;
                const heavy = f.heavy.includes(m.id) && f.level !== 'even';
                return (
                  <li key={m.id} className={heavy ? 'heavy' : ''}>
                    <Avatar animal={m.animal} color={m.color} size={28} />
                    <span className="fair-name">{m.name}</span>
                    <span className="fair-bar" aria-hidden="true">
                      <i style={{ width: `${(v / maxLoad) * 100}%`, background: 'var(--accent)' }} />
                    </span>
                    <span className="fair-num">
                      {v}
                      {heavy && <em> 많음</em>}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="hint">
              {f.level === 'even'
                ? '가벼움 1 · 보통 2 · 힘듦 3을 더한 값이에요. 가장 많은 사람과 적은 사람 차이가 2 이하면 고른 편이에요.'
                : `${names(f.heavy)} 몫이 ${names(f.light)}보다 ${f.gap} 많아요. 칸을 눌러 바꾸거나 '다시 나누기'를 눌러 보세요.`}
            </p>
          </section>

          <div className="grid-wrap" role="region" aria-label={`${weekRange(viewWs)} 당번표`} tabIndex={0}>
            <table className="grid" style={{ minWidth: 52 + members.length * 72 }}>
              <thead>
                <tr>
                  <th scope="col" className="day-col">
                    <span className="sr">요일</span>
                  </th>
                  {members.map((m) => (
                    <th key={m.id} scope="col">
                      <Avatar animal={m.animal} color={m.color} size={28} />
                      <span>{m.name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((day) => {
                  const list = itemsOn(p, day);
                  const isToday = day === today;
                  const past = day < today;
                  return (
                    <tr key={day} className={`${isToday ? 'today' : ''} ${past ? 'past' : ''}`}>
                      <th scope="row" className="day-col">
                        <b>{WEEKDAYS[weekdayOf(day)]}</b>
                        <span>{isToday ? '오늘' : short(day)}</span>
                      </th>
                      {members.map((m) => (
                        <td key={m.id}>
                          {list
                            .filter((a) => a.memberId === m.id)
                            .map((a) => {
                              const c = cById.get(a.choreId);
                              if (!c) return null;
                              return (
                                <button
                                  key={a.key}
                                  type="button"
                                  className={`chip w${c.weight} ${a.done ? 'done' : ''} ${a.forced ? 'forced' : ''}`}
                                  aria-label={`${dayName(day)} ${c.name}, ${WEIGHT_NAME[c.weight]}, ${m.name}${a.done ? ', 했어요' : ''}${a.forced ? ', 모두 쉬는 날' : ''}. 눌러서 바꾸기`}
                                  onClick={() => setSheet({ k: 'swap', key: a.key, ws: viewWs })}
                                >
                                  {a.done && <CheckMark />}
                                  {a.forced && <em aria-hidden="true">!</em>}
                                  <span>{c.name}</span>
                                  <Dots n={c.weight} />
                                </button>
                              );
                            })}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {forcedDays.length > 0 && (
            <p className="notice" role="note">
              {forcedDays.map((d) => dayName(d)).join('·')}은 모두 쉬는 날이라 한 사람에게 맡겼어요('!' 칸). 눌러서 바꿀 수 있어요.
            </p>
          )}
          <p className="hint pad-x">칸을 누르면 맡을 사람을 바꿀 수 있어요. 점(●)이 많을수록 힘든 일이에요.</p>
          <div className="links">
            <button type="button" className="text-btn with-ic" onClick={reshuffle}>
              <ShuffleIcon />
              {weekOff ? '다음 주 다시 나누기' : '남은 날 다시 나누기'}
            </button>
          </div>
          <div className="cta fixed">
            <Button display="block" size="xlarge" onClick={() => setSheet({ k: 'share' })}>
              가족에게 {weekOff ? '다음 주' : '이번 주'} 표 보내기
            </Button>
          </div>
        </>
      )}
      {sheets}
      {toastEl}
    </div>
  );
}
