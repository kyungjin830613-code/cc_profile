import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Badge, BottomSheet, Button, ColorSchemeArea, ProgressBar, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import {
  ADD_OFFSETS,
  HOUSE_LABEL,
  MOVE_IN_DAYS,
  MOVE_IN_ID,
  PACK_LABEL,
  TENURE_LABEL,
  TITLE_MAX,
  buildItems,
  cleanTitle,
  groupByDay,
  hiddenTemplates,
  moveInAlert,
  offsetLabel,
  phaseBig,
  phaseLine,
  phaseOf,
  progressOf,
  shareMessage,
  todayPlan,
  type House,
  type Item,
  type Pack,
  type Profile,
  type Tenure,
} from './lib/checklist';
import { addDays, daysBetween, isDay, kstDay, msToMidnight, prettyDay } from './lib/dates';
import { CUSTOM_MAX, STORE_KEY, emptyData, newCustomId, restore, serialize, type Data } from './lib/store';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareText } from './lib/toss';
import { BoxArt } from './Art';

type Sheet = null | 'add' | 'hidden' | 'reset';
type Toast = { msg: string; undo?: Data };
type Filter = 'all' | 'open';

const PACK_DESC: Record<Pack, string> = {
  full: '업체가 짐을 싸고 옮기고 정리까지 해요',
  half: '큰 짐은 업체가, 잔짐은 내가 싸요',
  basic: '짐은 내가 싸고, 업체는 옮기기만 해요',
};
/** 이사 날짜로 고를 수 있는 범위: 오늘 기준 60일 전 ~ 1년 뒤 */
const MIN_BACK = 60;
const MAX_AHEAD = 365;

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

function Check({ on, title, onToggle }: { on: boolean; title: string; onToggle: () => void }) {
  return (
    <button type="button" className={`check${on ? ' on' : ''}`} role="checkbox" aria-checked={on} aria-label={title} onClick={onToggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 12.5l4 4 8-9" />
      </svg>
    </button>
  );
}

function Row({ it, done, open, onToggle, onOpen, onHide, onDelete, compact }: { it: Item; done: boolean; open: boolean; onToggle: () => void; onOpen: () => void; onHide: () => void; onDelete: () => void; compact?: boolean }) {
  // 펼치면 설명·근거·빼기/지우기가 있으므로 모든 줄에 화살표
  const hasMore = !compact;
  return (
    <li className={`row${done ? ' done' : ''}${open ? ' open' : ''}`}>
      <Check on={done} title={it.title} onToggle={onToggle} />
      <div className="row-body">
        {compact ? (
          <span className="row-title">{it.title}</span>
        ) : (
          <button type="button" className="row-title-btn" aria-expanded={open} onClick={onOpen}>
            <span className="row-title">{it.title}</span>
            <span className="row-tags">
              {it.law && <span className="tag law">공식 안내</span>}
              {it.custom && <span className="tag mine">내가 추가</span>}
              {hasMore && <span className={`chev${open ? ' up' : ''}`} aria-hidden="true" />}
            </span>
          </button>
        )}
        {open && !compact && (
          <div className="row-more">
            {it.note && <p className="row-note">{it.note}</p>}
            {it.law && (
              <div className="law-box">
                <p>{it.law.text}</p>
                <p className="src">확인한 곳: {it.law.sources.join(' · ')}</p>
              </div>
            )}
            <div className="row-actions">
              {it.custom ? (
                <button type="button" className="text-btn danger" onClick={onDelete}>
                  지우기
                </button>
              ) : (
                <button type="button" className="text-btn" onClick={onHide}>
                  우리 집엔 필요 없어요
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </li>
  );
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

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Profile | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [openId, setOpenId] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [toast, setToast] = useState<Toast | null>(null);
  const [addTitle, setAddTitle] = useState('');
  const [addOffset, setAddOffset] = useState(-7);
  const [addErr, setAddErr] = useState('');
  const [setupErr, setSetupErr] = useState('');
  const today = kstDay(now);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    let alive = true;
    loadItem(STORE_KEY).then((raw) => {
      if (!alive) return;
      const d = restore(raw);
      setData(d);
      if (!d.profile) setDraft({ moveDate: addDays(kstDay(Date.now()), 30), house: 'apt', pack: 'full', tenure: 'lease' });
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (loaded) void saveItem(STORE_KEY, serialize(data));
  }, [data, loaded]);

  // 자정이 지나면 D-day·오늘 할 일을 새로 계산(켜 둔 채로 있어도, 앱으로 돌아와도)
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = window.setTimeout(tick, msToMidnight(now) + 500);
    const iv = window.setInterval(tick, 60_000);
    const vis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [now]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const profile = data.profile;
  const setup = !profile || editing;
  const items = useMemo(() => (profile ? buildItems(profile, data.custom, data.hidden) : []), [profile, data.custom, data.hidden]);
  const prog = progressOf(items, data.done);
  const phase = profile ? phaseOf(profile.moveDate, today) : null;
  const plan = todayPlan(items, data.done, today);
  const alert = profile ? moveInAlert(items, data.done, profile.moveDate, today) : null;
  const groups = groupByDay(filter === 'open' ? items.filter((i) => !data.done[i.id]) : items);
  const hiddenList = profile ? hiddenTemplates(profile, data.hidden) : [];

  useBackNav(!!sheet || (editing && !!profile), () => {
    if (sheet) setSheet(null);
    else setEditing(false);
    return false;
  });

  const startSetup = () => {
    setDraft(profile ?? { moveDate: addDays(today, 30), house: 'apt', pack: 'full', tenure: 'lease' });
    setSetupErr('');
    setEditing(true);
  };

  const saveSetup = () => {
    if (!draft) return;
    if (!isDay(draft.moveDate)) return setSetupErr('이사 날짜를 골라 주세요');
    const diff = daysBetween(today, draft.moveDate);
    if (diff < -MIN_BACK) return setSetupErr(`이미 ${MIN_BACK}일 넘게 지난 날짜예요`);
    if (diff > MAX_AHEAD) return setSetupErr('1년 안의 날짜로 골라 주세요');
    haptic('success');
    setData((d) => ({ ...d, profile: { ...draft } }));
    setEditing(false);
    setSetupErr('');
    window.scrollTo(0, 0);
  };

  const toggle = (id: string) => {
    const on = !data.done[id];
    haptic(on ? 'success' : 'tickWeak');
    setData((d) => {
      const done = { ...d.done };
      if (done[id]) delete done[id];
      else done[id] = today;
      return { ...d, done };
    });
  };

  const hide = (id: string) => {
    const before = data;
    setData((d) => ({ ...d, hidden: [...d.hidden, id] }));
    setOpenId('');
    setToast({ msg: '목록에서 뺐어요', undo: before });
  };
  const remove = (id: string) => {
    const before = data;
    setData((d) => {
      const done = { ...d.done };
      delete done[id];
      return { ...d, custom: d.custom.filter((c) => c.id !== id), done };
    });
    setOpenId('');
    setToast({ msg: '지웠어요', undo: before });
  };

  const openAdd = () => {
    setAddTitle('');
    setAddErr('');
    const off = phase ? daysBetween(profile!.moveDate, today) : -7;
    setAddOffset(ADD_OFFSETS.reduce((a, b) => (Math.abs(b - off) < Math.abs(a - off) ? b : a), ADD_OFFSETS[0]));
    setSheet('add');
  };
  const add = () => {
    const title = cleanTitle(addTitle);
    if (!title) return setAddErr('할 일을 적어 주세요');
    if (data.custom.length >= CUSTOM_MAX) return setAddErr(`직접 추가는 ${CUSTOM_MAX}개까지예요`);
    if (items.some((i) => i.title.replace(/\s/g, '') === title.replace(/\s/g, ''))) return setAddErr('이미 목록에 있는 일이에요');
    const id = newCustomId(Date.now(), Math.random());
    haptic('tickWeak');
    setData((d) => ({ ...d, custom: [...d.custom, { id, title, offset: addOffset }] }));
    setSheet(null);
    setOpenId('');
    setToast({ msg: `${offsetLabel(addOffset)}에 넣었어요` });
  };

  const share = async () => {
    if (!phase) return;
    const link = await appLink();
    const r = await shareText(shareMessage(prog, phase, link));
    if (r === 'copied') setToast({ msg: '공유 글을 복사했어요' });
    else if (r === 'failed') setToast({ msg: '공유하지 못했어요. 다시 해 주세요' });
  };

  const reset = () => {
    const before = data;
    setData({ ...emptyData() });
    setDraft({ moveDate: addDays(today, 30), house: 'apt', pack: 'full', tenure: 'lease' });
    setSheet(null);
    setEditing(false);
    setFilter('all');
    setToast({ msg: '처음부터 다시 시작해요', undo: before });
    window.scrollTo(0, 0);
  };

  const undo = () => {
    if (toast?.undo) setData(toast.undo);
    setToast(null);
  };

  if (!loaded) return <div className="app page boot" />;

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

  if (setup && draft) {
    const diff = isDay(draft.moveDate) ? daysBetween(today, draft.moveDate) : null;
    return (
      <div className="app page has-cta setup">
        {editing && profile && (
          <header className="bar">
            <button className="icon-btn" onClick={() => setEditing(false)} aria-label="뒤로">
              <span aria-hidden="true" className="chev-l" />
            </button>
            <h1>이사 정보 바꾸기</h1>
          </header>
        )}
        {!profile && (
          <div className="hero-art">
            <BoxArt />
            <h1 className="setup-title">이사 준비, 날짜별로 챙겨요</h1>
            <p className="sub">이사 날짜와 형태만 고르면 D-30부터 이사 후까지 할 일을 만들어 드려요.</p>
          </div>
        )}
        <section className="card">
          <TextField
            variant="box"
            type="date"
            label="이사 날짜"
            labelOption="sustain"
            value={draft.moveDate}
            min={addDays(today, -MIN_BACK)}
            max={addDays(today, MAX_AHEAD)}
            onChange={(e) => setDraft({ ...draft, moveDate: e.target.value })}
          />
          {diff !== null && <p className="hint">{diff > 0 ? `오늘부터 ${diff}일 뒤예요` : diff === 0 ? '오늘이에요' : `${-diff}일 전에 이사했어요`}</p>}
        </section>
        <section className="card">
          <p className="label">집 형태</p>
          <SegmentedControl value={draft.house} onChange={(v) => setDraft({ ...draft, house: v as House })}>
            <SegmentedControl.Item value="oneroom">{HOUSE_LABEL.oneroom}</SegmentedControl.Item>
            <SegmentedControl.Item value="apt">{HOUSE_LABEL.apt}</SegmentedControl.Item>
          </SegmentedControl>
          <p className="label">이사 방법</p>
          <SegmentedControl value={draft.pack} onChange={(v) => setDraft({ ...draft, pack: v as Pack })}>
            <SegmentedControl.Item value="full">{PACK_LABEL.full}</SegmentedControl.Item>
            <SegmentedControl.Item value="half">{PACK_LABEL.half}</SegmentedControl.Item>
            <SegmentedControl.Item value="basic">{PACK_LABEL.basic}</SegmentedControl.Item>
          </SegmentedControl>
          <p className="hint">{PACK_DESC[draft.pack]}</p>
          <p className="label">새 집은</p>
          <SegmentedControl value={draft.tenure} onChange={(v) => setDraft({ ...draft, tenure: v as Tenure })}>
            <SegmentedControl.Item value="lease">{TENURE_LABEL.lease}</SegmentedControl.Item>
            <SegmentedControl.Item value="own">{TENURE_LABEL.own}</SegmentedControl.Item>
          </SegmentedControl>
        </section>
        {setupErr && <p className="error center" role="alert">{setupErr}</p>}
        <p className="foot">주소는 묻지 않아요. 모든 기록은 이 기기에만 저장돼요.</p>
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={saveSetup}>
            {profile ? '이대로 바꾸기' : '체크리스트 만들기'}
          </Button>
        </div>
        {toastEl}
      </div>
    );
  }

  if (!profile || !phase) return <div className="app page boot" />;

  // 오늘 날짜의 일을 먼저, 그다음 밀린 일
  const todayRows = [...plan.today, ...plan.late];
  const shownToday = todayRows.slice(0, 4);
  const allDone = prog.total > 0 && prog.done === prog.total;

  return (
    <div className="app page has-cta">
      <header className="top">
        <h1>이사 체크리스트</h1>
        <button type="button" className="text-btn" onClick={startSetup}>
          이사 정보
        </button>
      </header>

      <section className="hero card" aria-label="이사 D-day">
        <div className="hero-head">
          <span className="dday">{phaseBig(phase)}</span>
          <div>
            <p className="hero-line">{phaseLine(phase)}</p>
            <p className="hero-sub">
              {[prettyDay(profile.moveDate), HOUSE_LABEL[profile.house], `${PACK_LABEL[profile.pack]}이사`, TENURE_LABEL[profile.tenure]].map((t, i) => (
                <Fragment key={i}>
                  <span className="seg">
                    {t}
                    {i < 3 && '\u00a0·'}
                  </span>{' '}
                </Fragment>
              ))}
            </p>
          </div>
        </div>
        <ProgressBar progress={prog.total ? prog.done / prog.total : 0} size="normal" color="var(--accent)" animate />
        <p className="prog">
          <b>{prog.pct}%</b> 준비했어요 <span>· {prog.total}개 중 {prog.done}개</span>
        </p>
      </section>

      {alert && (
        <section className={`card alert${alert.over ? ' over' : ''}`} role="note">
          <h2>{alert.over ? '전입신고를 아직 안 했어요' : alert.nth === 0 ? '오늘 전입신고도 챙겨요' : `전입신고, 이사한 지 ${alert.nth}일 지났어요`}</h2>
          <p>
            {alert.over
              ? `전입신고 기한(전입한 날부터 ${MOVE_IN_DAYS}일)이 지났을 수 있어요. 지금이라도 정부24나 주민센터에서 신고해요.`
              : `전입한 날부터 ${MOVE_IN_DAYS}일 안에 해야 해요. 정부24에서 온라인으로도 할 수 있어요.`}
          </p>
          <Button className="weak-btn" size="large" variant="weak" onClick={() => toggle(MOVE_IN_ID)}>
            신고했어요
          </Button>
        </section>
      )}

      <section className="card today" aria-label="오늘 할 일">
        <div className="today-head">
          <h2>{allDone ? '다 끝냈어요!' : todayRows.length ? '오늘 할 일' : '다음 할 일'}</h2>
          {plan.late.length > 0 && (
            <Badge size="small" variant="weak" color="red">{`밀린 일 ${plan.late.length}`}</Badge>
          )}
          {!todayRows.length && plan.next.length > 0 && (
            <Badge size="small" variant="weak" color="elephant">{`${offsetLabel(plan.next[0].offset)} · ${daysBetween(today, plan.next[0].due)}일 뒤`}</Badge>
          )}
        </div>
        {allDone ? (
          <p className="sub">할 일을 모두 체크했어요. 새 집에서 편히 쉬어요.</p>
        ) : (
          <ul className="today-list">
            {(todayRows.length ? shownToday : plan.next.slice(0, 4)).map((it) => (
              <Row key={it.id} it={it} done={!!data.done[it.id]} open={false} compact onToggle={() => toggle(it.id)} onOpen={() => {}} onHide={() => {}} onDelete={() => {}} />
            ))}
          </ul>
        )}
        {todayRows.length > shownToday.length && <p className="hint">아래 목록에 {todayRows.length - shownToday.length}개 더 있어요</p>}
        {!allDone && !todayRows.length && <p className="hint">오늘은 쉬어 가도 괜찮아요.</p>}
      </section>

      <div className="filter">
        <SegmentedControl value={filter} onChange={(v) => setFilter(v as Filter)}>
          <SegmentedControl.Item value="all">전체</SegmentedControl.Item>
          <SegmentedControl.Item value="open">남은 일</SegmentedControl.Item>
        </SegmentedControl>
      </div>

      {groups.length === 0 ? (
        <div className="empty">남은 일이 없어요. 수고했어요!</div>
      ) : (
        groups.map((g) => {
          const isToday = g.due === today;
          const past = g.due < today;
          return (
            <section key={g.offset} className={`day${isToday ? ' is-today' : ''}${past ? ' past' : ''}`}>
              <h3 className="day-head">
                <span className="d">{offsetLabel(g.offset)}</span>
                <span className="date">{prettyDay(g.due)}</span>
                {isToday && <span className="now">오늘</span>}
              </h3>
              <ul className="list rows">
                {g.items.map((it) => (
                  <Row
                    key={it.id}
                    it={it}
                    done={!!data.done[it.id]}
                    open={openId === it.id}
                    onToggle={() => toggle(it.id)}
                    onOpen={() => setOpenId(openId === it.id ? '' : it.id)}
                    onHide={() => hide(it.id)}
                    onDelete={() => remove(it.id)}
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}

      <div className="links">
        {hiddenList.length > 0 && (
          <button type="button" className="text-btn" onClick={() => setSheet('hidden')}>
            뺀 할 일 {hiddenList.length}개 다시 보기
          </button>
        )}
        <button type="button" className="text-btn" onClick={() => setSheet('reset')}>
          처음부터 다시
        </button>
      </div>
      <p className="foot">
        공식 안내는 2026년 12월에 확인한 내용이에요. 자세한 건 정부24·관할 기관에서 확인해요.
        <br />
        주소는 묻지 않아요. 기록은 이 기기에만 저장돼요.
      </p>

      <div className="cta fixed">
        <div className="row2">
          <Button className="weak-btn" display="block" size="large" variant="weak" onClick={share}>
            진행률 공유
          </Button>
          <Button display="block" size="large" onClick={openAdd}>
            할 일 추가
          </Button>
        </div>
      </div>

      <BottomSheet
        open={sheet === 'add'}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>할 일 추가</BottomSheet.Header>}
        cta={<BottomSheet.CTA onClick={add}>넣기</BottomSheet.CTA>}
      >
        <div className="sheet">
          <TextField
            variant="box"
            label="할 일"
            labelOption="sustain"
            value={addTitle}
            maxLength={TITLE_MAX}
            placeholder="예: 커튼 길이 재기"
            onChange={(e) => {
              setAddTitle(e.target.value);
              setAddErr('');
            }}
          />
          <p className="label">언제 할까요?</p>
          <div className="chips" role="radiogroup" aria-label="언제">
            {ADD_OFFSETS.map((o) => (
              <button key={o} type="button" role="radio" aria-checked={addOffset === o} className={`chip${addOffset === o ? ' on' : ''}`} onClick={() => setAddOffset(o)}>
                {offsetLabel(o)}
              </button>
            ))}
          </div>
          <p className="hint">{prettyDay(addDays(profile.moveDate, addOffset))}</p>
          {addErr && <p className="error" role="alert">{addErr}</p>}
        </div>
      </BottomSheet>

      <BottomSheet open={sheet === 'hidden'} onClose={() => setSheet(null)} header={<BottomSheet.Header>뺀 할 일</BottomSheet.Header>}>
        <ul className="sheet hidden-list">
          {hiddenList.map((t) => (
            <li key={t.id}>
              <span>
                <small>{offsetLabel(t.offset)}</small> {t.title}
              </span>
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  setData((d) => ({ ...d, hidden: d.hidden.filter((x) => x !== t.id) }));
                  if (hiddenList.length <= 1) setSheet(null);
                }}
              >
                다시 넣기
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'reset'}
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>처음부터 다시 할까요?</BottomSheet.Header>}
        cta={<BottomSheet.CTA onClick={reset}>다시 시작</BottomSheet.CTA>}
      >
        <p className="sheet sub">체크한 일과 직접 추가한 일이 모두 지워져요.</p>
      </BottomSheet>
      {toastEl}
    </div>
  );
}
