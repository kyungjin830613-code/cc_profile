import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import {
  DAYS,
  DAY_FULL,
  KIDS_MAX,
  NAME_LEN,
  PERIODS,
  SUBJECTS,
  SUBJECT_LEN,
  DEFAULT_ITEMS,
  addExtra,
  addKid,
  allPacked,
  checkedOn,
  clampPeriods,
  cleanName,
  dayLabel,
  hasTable,
  isSchoolDay,
  lessons,
  nextCell,
  nextSchoolDay,
  packList,
  patchKid,
  removeExtra,
  removeKid,
  restore,
  sampleKid,
  serialize,
  setCell,
  shortName,
  streak,
  subjectColor,
  SWITCH_HOUR,
  syncPacked,
  targetDay,
  toText,
  toggleCheck,
  usedSubjects,
  weekDots,
  type Data,
  type Kid,
} from './lib/timetable';
import { copyText, haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'naeil-siganpyo.v1';
type Screen = 'home' | 'edit' | 'items';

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

/** 1분마다 시각을 새로 읽는다(저녁 3시가 지나면 '내일'로 바뀌게) */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    const vis = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
  return now;
}

export default function App() {
  const dark = useDark();
  const box = useRef<HTMLDivElement>(null);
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

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="row-between">
      <span className="row-label">{label}</span>
      <div className="stepper">
        <button type="button" className="step" aria-label={`${label} 줄이기`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          −
        </button>
        <b aria-live="polite">{value}</b>
        <button type="button" className="step" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

/** 입력 칸 + 우리 글자 이름표(TDS 이름표는 초점일 때 파란 글자 대비가 4.5:1에 조금 못 미쳐 직접 붙인다) */
function Field({ label, id, ...rest }: { label: string; id: string } & Parameters<typeof TextField>[0]) {
  return (
    <div className="field">
      <label className="row-label" htmlFor={id}>
        {label}
      </label>
      <TextField id={id} {...rest} />
    </div>
  );
}

function KidTabs({ data, onPick }: { data: Data; onPick: (i: number) => void }) {
  if (data.kids.length < 2) return null;
  return (
    <div className="kid-tabs" role="tablist" aria-label="아이 고르기">
      {data.kids.map((k, i) => (
        <button key={k.id} type="button" role="tab" aria-selected={i === data.cur} className={`kid ${i === data.cur ? 'on' : ''}`} onClick={() => onPick(i)}>
          {k.name}
        </button>
      ))}
    </div>
  );
}

function Main() {
  const now = useNow();
  const [data, setData] = useState<Data | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [toast, setToast] = useState<string | null>(null);
  const [pick, setPick] = useState<'auto' | 'today' | 'next'>('auto');
  const [extra, setExtra] = useState('');
  const [cell, setCellSel] = useState<[number, number] | null>(null);
  const [custom, setCustom] = useState('');
  const [askRemove, setAskRemove] = useState(false);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = restore(raw);
      setData(r.data);
      if (r.broken) setToast('저장된 시간표를 읽지 못해 새로 시작했어요');
    });
  }, []);
  useEffect(() => {
    if (data) saveItem(STORE_KEY, serialize(data));
  }, [data]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);
  // 시간표·준비물을 고친 뒤 보여 주는 날의 '다 챙긴 날' 표시를 목록에 맞춘다
  useEffect(() => {
    if (!data || screen !== 'home') return;
    const k = data.kids[data.cur];
    const { day } = viewDay(k, now, pick);
    if (!day) return;
    const synced = syncPacked(k, day);
    if (synced !== k) setData(patchKid(data, () => synced));
  }, [data, screen, now, pick]);
  const edit = useCallback((fn: (k: Kid) => Kid) => setData((d) => (d ? patchKid(d, fn) : d)), []);

  useBackNav(screen !== 'home', () => {
    setScreen('home');
    setCellSel(null);
    return false;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;
  const kid = data.kids[data.cur];
  const toastEl = toast && (
    <div className="toast" role="status">
      {toast}
    </div>
  );
  const pickKid = (i: number) => {
    setData({ ...data, cur: i });
    setPick('auto');
    setCellSel(null);
    setAskRemove(false);
    haptic('tickWeak');
  };

  // ───────── 시간표 고치기 ─────────
  if (screen === 'edit') {
    const choose = (subject: string) => {
      if (!cell) return;
      edit((k) => setCell(k, cell[0], cell[1], subject));
      haptic('tickWeak');
      setCustom('');
      setCellSel(nextCell(kid, cell[0], cell[1]));
    };
    return (
      <main className="page has-cta">
        <div className="top">
          <h1>시간표 고치기</h1>
        </div>
        <section className="card">
          <div className="row-between">
            <h2>아이</h2>
            {data.kids.length < KIDS_MAX && (
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setData(addKid(data, ''));
                  setCellSel(null);
                  setToast('아이를 더했어요. 이름과 시간표를 넣어 주세요');
                }}
              >
                아이 더하기
              </button>
            )}
          </div>
          <KidTabs data={data} onPick={pickKid} />
          <Field id="kid-name" variant="box" label="이름(별명도 좋아요)" value={kid.name} placeholder="예: 첫째" onChange={(e) => edit((k) => ({ ...k, name: [...e.target.value].slice(0, NAME_LEN).join('') }))} onBlur={() => edit((k) => ({ ...k, name: cleanName(k.name) || '우리 아이' }))} />
          <Stepper label="하루 교시 수" value={kid.periods} min={PERIODS.min} max={PERIODS.max} onChange={(v) => edit((k) => ({ ...k, periods: clampPeriods(v) }))} />
        </section>

        <section className="card grid-card">
          <p className={`mode ${cell ? 'active' : ''}`} role="status">
            {cell ? `${DAY_FULL[cell[0]]} ${cell[1] + 1}교시 과목을 아래에서 골라 주세요` : '칸을 누르고 과목을 고르면 다음 칸으로 넘어가요'}
          </p>
          <div className="tt" style={{ gridTemplateColumns: `1.6rem repeat(5, minmax(44px, 1fr))` }}>
            <span aria-hidden="true" />
            {DAYS.map((d) => (
              <span key={d} className="tt-head">
                {d}
              </span>
            ))}
            {Array.from({ length: kid.periods }, (_, p) => (
              <Row key={p} p={p} kid={kid} cell={cell} onTap={(w) => setCellSel(cell && cell[0] === w && cell[1] === p ? null : [w, p])} />
            ))}
          </div>
          {!hasTable(kid) && (
            <div className="center">
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  edit((k) => sampleKid(k));
                  setCellSel(null);
                  setToast('예시 시간표를 넣었어요. 칸을 눌러 바꿔 보세요');
                }}
              >
                예시 시간표 넣기
              </button>
            </div>
          )}
        </section>

        {cell && (
          <section className="card picker" aria-label="과목 고르기">
            <h2>
              {DAY_FULL[cell[0]]} {cell[1] + 1}교시
            </h2>
            <div className="chips">
              {SUBJECTS.map((s) => (
                <button key={s} type="button" className={`subj c${subjectColor(s)} ${kid.table[cell[0]][cell[1]] === s ? 'on' : ''}`} onClick={() => choose(s)}>
                  {s}
                </button>
              ))}
            </div>
            <div className="add-row">
              <Field id="custom" variant="box" label="목록에 없는 과목" value={custom} placeholder="예: 코딩" onChange={(e) => setCustom([...e.target.value].slice(0, SUBJECT_LEN).join(''))} />
              <Button size="large" variant="weak" className="weak-btn" disabled={!custom.trim()} onClick={() => choose(custom)}>
                넣기
              </Button>
            </div>
            <div className="row2">
              <button type="button" className="ghost" onClick={() => choose('')}>
                빈 시간
              </button>
              <button type="button" className="ghost" onClick={() => setCellSel(null)}>
                닫기
              </button>
            </div>
          </section>
        )}

        {data.kids.length > 1 && (
          <div className="center">
            <button
              type="button"
              className="link-btn danger"
              onClick={() => {
                if (!askRemove) {
                  setAskRemove(true);
                  setTimeout(() => setAskRemove(false), 3000);
                  return;
                }
                const name = kid.name;
                setData(removeKid(data, data.cur));
                setAskRemove(false);
                setCellSel(null);
                setToast(`${name}의 시간표를 지웠어요`);
              }}
            >
              {askRemove ? `한 번 더 누르면 ${kid.name} 시간표를 지워요` : `${kid.name} 시간표 지우기`}
            </button>
          </div>
        )}
        <p className="foot">학기가 바뀌면 칸만 다시 눌러 고치면 돼요.</p>
        <div className="cta fixed">
          <Button
            display="block"
            size="xlarge"
            onClick={() => {
              setCellSel(null);
              setScreen('home');
            }}
          >
            다 했어요
          </Button>
        </div>
        {toastEl}
      </main>
    );
  }

  // ───────── 준비물 정하기 ─────────
  if (screen === 'items') {
    const subjects = usedSubjects(kid);
    return (
      <main className="page has-cta">
        <div className="top">
          <h1>준비물 정하기</h1>
        </div>
        <KidTabs data={data} onPick={pickKid} />
        <section className="card">
          <h2>과목마다 챙길 것</h2>
          <p className="hint">그 과목이 있는 날 준비물에 저절로 들어가요. 쉼표로 나눠 써 주세요.</p>
          {subjects.length === 0 ? (
            <p className="hint">시간표를 먼저 넣으면 과목이 여기에 나와요.</p>
          ) : (
            subjects.map((s) => (
              <Field key={s} id={`item-${s}`} variant="box" label={s} value={kid.items[s] ?? ''} placeholder={DEFAULT_ITEMS[s] ? `예: ${DEFAULT_ITEMS[s]}` : '없으면 비워 두세요'} onChange={(e) => edit((k) => ({ ...k, items: { ...k.items, [s]: e.target.value.slice(0, 80) } }))} />
            ))
          )}
        </section>
        <section className="card">
          <h2>요일마다 챙길 것</h2>
          <p className="hint">예: 월요일 실내화, 금요일 실내화 가져오기</p>
          {DAYS.map((d, w) => (
            <Field key={d} id={`weekly-${w}`} variant="box" label={DAY_FULL[w]} value={kid.weekly[w]} placeholder="없으면 비워 두세요" onChange={(e) => edit((k) => ({ ...k, weekly: k.weekly.map((x, i) => (i === w ? e.target.value.slice(0, 80) : x)) }))} />
          ))}
        </section>
        <p className="foot">이미 다 챙긴 날에 준비물을 더하면 그날은 다시 '덜 챙김'이 돼요.</p>
        <div className="cta fixed">
          <Button display="block" size="xlarge" onClick={() => setScreen('home')}>
            다 했어요
          </Button>
        </div>
        {toastEl}
      </main>
    );
  }

  // ───────── 첫 화면 ─────────
  const { todaySchool, next, mode, day } = viewDay(kid, now, pick);

  if (!day)
    return (
      <main className="page">
        <div className="top">
          <h1>내일 시간표</h1>
        </div>
        <KidTabs data={data} onPick={pickKid} />
        <section className="card welcome">
          <div className="hero" aria-hidden="true" />
          <h2>시간표를 한 번만 넣어 두세요</h2>
          <p className="hint">저녁마다 내일 시간표와 챙길 준비물이 먼저 떠요. 주말에는 월요일 것이 나와요.</p>
          <Button display="block" size="xlarge" onClick={() => setScreen('edit')}>
            시간표 넣기
          </Button>
          <div className="center">
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                edit((k) => sampleKid(k));
                setToast('예시 시간표로 둘러보세요. 언제든 고칠 수 있어요');
              }}
            >
              예시 시간표로 둘러보기
            </button>
          </div>
        </section>
        <p className="foot">가입 없이 쓰고, 시간표는 이 휴대폰에만 저장돼요.</p>
        {toastEl}
      </main>
    );

  const label = dayLabel(day, now);
  const list = packList(kid, day);
  const done = checkedOn(kid, day);
  const doneN = list.filter((x) => done.includes(x.name)).length;
  const packed = allPacked(kid, day);
  const st = streak(kid, day);
  const dots = weekDots(kid, day);
  const ls = lessons(kid, day);

  return (
    <main className="page has-cta">
      <div className="top">
        <h1>내일 시간표</h1>
        <button type="button" className="link-btn" onClick={() => setScreen('edit')}>
          시간표 고치기
        </button>
      </div>
      <KidTabs data={data} onPick={pickKid} />

      {todaySchool && next && (
        <div className="pad seg">
          <SegmentedControl value={mode} onChange={(v: string) => setPick(v as 'today' | 'next')}>
            <SegmentedControl.Item value="today">오늘</SegmentedControl.Item>
            <SegmentedControl.Item value="next">{dayLabel(next, now).short}</SegmentedControl.Item>
          </SegmentedControl>
        </div>
      )}

      <section className="card day-card">
        <div className="day-head">
          <b className="day-short">{label.short}</b>
          <span className="day-long">{label.long}</span>
        </div>
        <ol className="lessons">
          {ls.map(({ period, subject }) => (
            <li key={period} className={subject ? `c${subjectColor(subject)}` : 'free'}>
              <span className="per">{period}교시</span>
              <b>{subject || '빈 시간'}</b>
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <div className="row-between">
          <h2>
            챙길 것 <span className="count">{list.length ? `${doneN}/${list.length}` : ''}</span>
          </h2>
          <button type="button" className="link-btn" onClick={() => setScreen('items')}>
            준비물 정하기
          </button>
        </div>
        {list.length === 0 ? (
          <p className="hint">이날 정해 둔 준비물이 없어요. '준비물 정하기'에서 과목·요일마다 넣거나, 아래에 이날만 챙길 것을 적어 보세요.</p>
        ) : (
          <ul className="pack">
            {list.map((it) => {
              const on = done.includes(it.name);
              return (
                <li key={it.name}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    className={`check ${on ? 'on' : ''}`}
                    onClick={() => {
                      const after = toggleCheck(kid, day, it.name);
                      edit(() => after);
                      if (!on && allPacked(after, day)) {
                        haptic('success');
                        setToast(`가방 다 챙겼어요! ${streak(after, day)}일째`);
                      } else haptic('tickWeak');
                    }}
                  >
                    <span className="box" aria-hidden="true">
                      {on ? '✓' : ''}
                    </span>
                    <span className="item-name">{it.name}</span>
                    <small>{it.from.join(' · ')}</small>
                  </button>
                  {it.from.includes('그날만') && (
                    <button type="button" className="x" aria-label={`${it.name} 빼기`} onClick={() => edit((k) => removeExtra(k, day, it.name))}>
                      ×
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="add-row">
          <Field id="extra" variant="box" label={`${label.short}만 챙길 것`} value={extra} placeholder="예: 우유갑, 줄넘기" onChange={(e) => setExtra(e.target.value.slice(0, 60))} />
          <Button
            size="large"
            variant="weak"
            className="weak-btn"
            disabled={!extra.trim()}
            onClick={() => {
              edit((k) => addExtra(k, day, extra));
              setExtra('');
              haptic('tickWeak');
            }}
          >
            더하기
          </Button>
        </div>
        {packed && <p className="done-msg">가방 다 챙겼어요. 잘 다녀와요!</p>}
      </section>

      <section className="card">
        <div className="row-between">
          <h2>이번 주 가방</h2>
          <span className="count">{st > 0 ? `가방 싸기 ${st}일째` : '오늘부터 시작'}</span>
        </div>
        <div className="dots">
          {dots.map((d) => (
            <div key={d.key} className={`dot ${d.state} ${d.isTarget ? 'target' : ''}`}>
              <span className="ring" aria-hidden="true">
                {d.state === 'packed' ? '✓' : ''}
              </span>
              <span className="dot-label">{d.label}</span>
              <span className="sr-only">{d.state === 'packed' ? '다 챙김' : d.state === 'school' ? '아직' : '수업 없음'}</span>
            </div>
          ))}
        </div>
        <p className="hint">준비물을 다 챙긴 날에 동그라미가 채워져요. 수업 없는 날은 세지 않아요.</p>
      </section>

      <p className="foot">
        휴일·방학·바뀐 시간표는 학교 알림장을 꼭 함께 봐 주세요.
        <br />
        시간표와 준비물은 이 휴대폰에만 저장되고, 어디에도 올라가지 않아요.
      </p>
      <div className="cta fixed">
        <Button
          display="block"
          size="xlarge"
          onClick={async () => {
            const ok = await copyText(toText(kid, day, now));
            setToast(ok ? '시간표와 준비물을 글로 복사했어요' : '복사하지 못했어요. 다시 눌러 주세요');
            if (ok) haptic('success');
          }}
        >
          글로 복사하기
        </Button>
      </div>
      {toastEl}
    </main>
  );
}

/** 첫 화면에 보여 줄 날: 등교일이면 오후 3시 전은 오늘, 그 뒤는 다음 등교일(고르면 고른 쪽) */
function viewDay(kid: Kid, now: Date, pick: 'auto' | 'today' | 'next') {
  const todaySchool = isSchoolDay(kid, now);
  const next = nextSchoolDay(kid, now);
  const mode = !todaySchool ? 'next' : pick === 'auto' ? (now.getHours() < SWITCH_HOUR ? 'today' : 'next') : pick;
  const day = mode === 'today' ? targetDay(kid, new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8)) : next;
  return { todaySchool, next, mode, day };
}

function Row({ p, kid, cell, onTap }: { p: number; kid: Kid; cell: [number, number] | null; onTap: (w: number) => void }) {
  return (
    <>
      <span className="tt-per">{p + 1}</span>
      {DAYS.map((d, w) => {
        const s = kid.table[w][p];
        const on = !!cell && cell[0] === w && cell[1] === p;
        return (
          <button key={d} type="button" className={`tt-cell ${s ? `c${subjectColor(s)}` : 'blank'} ${on ? 'on' : ''}`} aria-pressed={on} aria-label={`${d} ${p + 1}교시 ${s || '빈칸'}`} onClick={() => onTap(w)}>
            {s ? shortName(s) : ''}
          </button>
        );
      })}
    </>
  );
}
