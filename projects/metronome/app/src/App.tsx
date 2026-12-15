import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { Engine } from './lib/audio';
import { useBackNav } from './lib/backNav';
import {
  BEATS_MAX,
  BEATS_MIN,
  BPM_MAX,
  BPM_MIN,
  METERS,
  NAME_MAX,
  SONG_MAX,
  SOUNDS,
  SUBS,
  addPractice,
  barDone,
  beatOf,
  bumpBest,
  clampBeats,
  clampBpm,
  cleanName,
  fmtDur,
  kstKey,
  last7,
  makeSong,
  meterLabel,
  restore,
  serialize,
  tapBpm,
  tempoName,
  trainerBpm,
  type Data,
  type Song,
  type Sub,
  type TickKind,
  type Trainer,
} from './lib/metro';
import { haptic, inToss, loadItem, saveItem } from './lib/toss';
import { MetroArt } from './Art';

const STORE_KEY = 'yeonseup-metronome.v1';
type Screen = 'home' | 'songs';
type Sheet = { k: 'sound' } | { k: 'save' } | { k: 'rename'; id: string } | { k: 'delete'; id: string } | null;
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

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
    const accent = dark ? '#ff8fc4' : '#b0246a';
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

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

function Stepper({ value, label, unit, min, max, step = 1, onChange }: { value: number; label: string; unit: string; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`${label} 줄이기`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        −
      </button>
      <b aria-live="polite">
        {value}
        <small>{unit}</small>
      </b>
      <button type="button" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        +
      </button>
    </div>
  );
}

function Main() {
  const [data, setData] = useState<Data | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(-1);
  const [flashKind, setFlashKind] = useState<TickKind | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [audioOk, setAudioOk] = useState(true);
  const taps = useRef<number[]>([]);
  const engine = useRef<Engine | null>(null);
  const latest = useRef<Data | null>(null);
  const bars = useRef(0);
  const startedAt = useRef(0);
  useEffect(() => {
    latest.current = data;
  }, [data]);

  // 불러오기
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const r = restore(raw);
      setData(r.data);
      if (r.broken) setToast('저장된 설정을 읽지 못해 처음 설정으로 시작했어요');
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

  // 소리 엔진 설정을 화면 값과 맞춘다
  useEffect(() => {
    if (!data) return;
    const s = { bpm: data.bpm, beats: data.beats, sub: data.sub, sound: data.sound, volume: data.volume, accent: data.accent };
    if (!engine.current) engine.current = new Engine(s);
    else engine.current.s = s;
  }, [data]);

  const patch = useCallback((p: Partial<Data>) => setData((d) => (d ? { ...d, ...p } : d)), []);

  /** 연습한 시간을 오늘 칸에 더한다 */
  const flushPractice = useCallback(() => {
    if (!startedAt.current) return;
    const t = Date.now();
    const sec = Math.floor((t - startedAt.current) / 1000);
    if (sec <= 0) return;
    startedAt.current += sec * 1000;
    setData((d) => (d ? { ...d, practice: addPractice(d.practice, kstKey(t), sec) } : d));
    setNow(t);
  }, []);

  const stop = useCallback(() => {
    engine.current?.stop();
    flushPractice();
    startedAt.current = 0;
    setPlaying(false);
    setBeat(-1);
    setFlashKind(null);
  }, [flushPractice]);

  const start = () => {
    const e = engine.current;
    if (!e) return;
    bars.current = 0;
    e.onTick = (tick, kind) => {
      const d = latest.current;
      if (!d) return;
      setBeat(beatOf(tick, d.beats, d.sub));
      if (kind !== 'sub') {
        setFlashKind(kind);
        setTimeout(() => setFlashKind(null), 90);
      }
      if (barDone(tick, d.beats, d.sub)) {
        bars.current++;
        const nb = trainerBpm(d.bpm, bars.current, d.trainer);
        if (nb !== d.bpm) setData((x) => (x ? { ...x, bpm: nb, songs: bumpBest(x.songs, x.cur, nb) } : x));
      }
    };
    const ok = e.start();
    setAudioOk(ok);
    if (!ok) {
      setToast('이 기기에서는 소리를 낼 수 없어요');
      return;
    }
    startedAt.current = Date.now();
    setPlaying(true);
    haptic('tickWeak');
  };

  // 다른 앱으로 가거나 화면이 꺼지면 멈춘다. 켜 둔 동안 15초마다 연습 시간을 저장
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') stop();
      else setNow(Date.now());
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', stop);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', stop);
    };
  }, [stop]);
  // 자정을 넘기면 '오늘'이 바뀌도록 1분마다 시계를 갱신
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(flushPractice, 15000);
    return () => clearInterval(t);
  }, [playing, flushPractice]);
  useEffect(() => () => engine.current?.close(), []);

  // 휴대폰 '뒤로': 시트 → 닫기, 내 곡 → 메트로놈
  useBackNav(screen !== 'home' || sheet !== null, () => {
    if (sheet) {
      setSheet(null);
      return screen !== 'home';
    }
    setScreen('home');
    return false;
  });
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  if (!data) return <main className="page boot" aria-busy="true" />;

  const setBpm = (n: number) => patch({ bpm: clampBpm(n), songs: bumpBest(data.songs, data.cur, clampBpm(n)) });
  const tap = () => {
    const t = Date.now();
    taps.current = [...taps.current, t].slice(-12);
    const b = tapBpm(taps.current);
    haptic('tickWeak');
    if (b) setBpm(b);
  };
  const cur = data.songs.find((s) => s.id === data.cur) ?? null;
  const changed = cur && (cur.bpm !== data.bpm || cur.beats !== data.beats || cur.unit !== data.unit || cur.sub !== data.sub);
  const tn = tempoName(data.bpm);
  const week = last7(data.practice, now);
  const today = week[6].sec;
  const maxSec = Math.max(60, ...week.map((w) => w.sec));
  const setTrainer = (p: Partial<Trainer>) => patch({ trainer: { ...data.trainer, ...p } });
  const loadSong = (s: Song) => {
    patch({ bpm: s.bpm, beats: s.beats, unit: s.unit, sub: s.sub, cur: s.id });
    setScreen('home');
    setToast(`'${s.name}' 설정을 불러왔어요`);
  };
  const sorted = [...data.songs].sort((a, b) => b.updated - a.updated);

  // ───────── 내 곡 ─────────
  if (screen === 'songs')
    return (
      <main className="page">
        <div className="top">
          <h1>내 곡 목록</h1>
        </div>
        <p className="hint pad-x">곡마다 빠르기·박자를 저장해 두고 한 번에 불러와요. ({data.songs.length}/{SONG_MAX})</p>
        <div className="actions">
          <Button
            display="block"
            size="large"
            disabled={data.songs.length >= SONG_MAX}
            onClick={() => {
              setName('');
              setSheet({ k: 'save' });
            }}
          >
            {`지금 설정 저장 (${data.bpm} · ${meterLabel(data.beats, data.unit)})`}
          </Button>
        </div>
        {sorted.length === 0 ? (
          <div className="empty empty-songs">
            <MetroArt size={84} />
            <p className="empty-title">아직 저장한 곡이 없어요</p>
            <p>연습하는 곡의 빠르기를 맞춘 뒤 저장해 두면, 다음엔 한 번에 불러올 수 있어요.</p>
          </div>
        ) : (
          <ul className="song-list">
            {sorted.map((s) => (
              <li key={s.id} className={`song ${s.id === data.cur ? 'cur' : ''}`}>
                <button type="button" className="song-main" aria-label={`${s.name} 불러오기`} onClick={() => loadSong(s)}>
                  <span className="song-name">{s.name}</span>
                  <span className="song-meta">
                    {s.bpm} BPM · {meterLabel(s.beats, s.unit)}
                    {s.sub > 1 ? ` · ${SUBS.find(([n]) => n === s.sub)?.[1]}` : ''}
                    {s.best > s.bpm ? ` · 최고 ${s.best}` : ''}
                  </span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`${s.name} 이름 바꾸기`}
                  onClick={() => {
                    setName(s.name);
                    setSheet({ k: 'rename', id: s.id });
                  }}
                >
                  <PenIcon />
                </button>
                <button type="button" className="icon-btn" aria-label={`${s.name} 지우기`} onClick={() => setSheet({ k: 'delete', id: s.id })}>
                  <TrashIcon />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="foot">곡과 연습 시간은 이 휴대폰에만 저장돼요.</p>
        {renderSheets()}
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </main>
    );

  // ───────── 메트로놈 ─────────
  return (
    <main className="page">
      <div className="top">
        <h1>연습 메트로놈</h1>
        <button type="button" className="top-btn" onClick={() => setScreen('songs')}>
          내 곡 {data.songs.length > 0 ? data.songs.length : ''}
        </button>
      </div>
      {cur && (
        <div className="cur-song">
          <span>
            <b>{cur.name}</b>
            {changed ? ' · 설정 바꿈' : ''}
          </span>
          {changed && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                patch({ songs: data.songs.map((s) => (s.id === cur.id ? { ...s, bpm: data.bpm, beats: data.beats, unit: data.unit, sub: data.sub, best: Math.max(s.best, data.bpm), updated: Date.now() } : s)) });
                setToast(`'${cur.name}'에 저장했어요`);
              }}
            >
              곡에 저장
            </button>
          )}
          <button type="button" className="link-btn" aria-label="곡 불러오기 해제" onClick={() => patch({ cur: null })}>
            해제
          </button>
        </div>
      )}

      <section className={`card dial ${data.flash && flashKind ? `flash-${flashKind}` : ''}`} aria-label="빠르기">
        <div className="dots" aria-hidden="true">
          {Array.from({ length: data.beats }, (_, i) => (
            <span key={i} className={`dot ${i === 0 && data.accent && data.beats > 1 ? 'first' : ''} ${playing && i === beat ? 'now' : ''}`} />
          ))}
        </div>
        <p className="bpm" aria-live="off">
          <b className="bpm-num">{data.bpm}</b>
          <small>BPM</small>
        </p>
        <p className="tempo-name">
          {tn.ko} · {tn.it}
        </p>
        <div className="bpm-row">
          {[-5, -1].map((d) => (
            <button key={d} type="button" className="round" aria-label={`빠르기 ${-d} 줄이기`} disabled={data.bpm <= BPM_MIN} onClick={() => setBpm(data.bpm + d)}>
              {d}
            </button>
          ))}
          {[1, 5].map((d) => (
            <button key={d} type="button" className="round" aria-label={`빠르기 ${d} 늘리기`} disabled={data.bpm >= BPM_MAX} onClick={() => setBpm(data.bpm + d)}>
              +{d}
            </button>
          ))}
        </div>
        <input className="slider" type="range" min={BPM_MIN} max={BPM_MAX} step={1} value={data.bpm} aria-label="빠르기 밀기 막대" aria-valuetext={`${data.bpm} BPM`} onChange={(e) => setBpm(Number(e.target.value))} />
        <div className="play-row">
          <Button display="block" size="xlarge" className={playing ? 'stop-btn' : ''} onClick={() => (playing ? stop() : start())}>
            {playing ? '멈춤' : '시작'}
          </Button>
          <button type="button" className="tap-btn" onClick={tap} aria-label="박자에 맞춰 두드려 빠르기 재기">
            탭으로 재기
          </button>
        </div>
        {!audioOk && <p className="err">소리를 낼 수 없는 환경이에요. 화면 표시만 봐 주세요.</p>}
      </section>

      <section className="card">
        <h2>박자</h2>
        <div className="meter-grid" role="radiogroup" aria-label="박자표">
          {METERS.map((m) => {
            const on = m.beats === data.beats && m.unit === data.unit;
            return (
              <button key={meterLabel(m.beats, m.unit)} type="button" role="radio" aria-checked={on} className={`chip ${on ? 'on' : ''}`} onClick={() => patch({ beats: m.beats, unit: m.unit })}>
                {meterLabel(m.beats, m.unit)}
              </button>
            );
          })}
        </div>
        <div className="row-between">
          <span className="row-label">한 마디 박 수</span>
          <Stepper value={data.beats} label="박 수" unit="박" min={BEATS_MIN} max={BEATS_MAX} onChange={(n) => patch({ beats: clampBeats(n) })} />
        </div>
        <p className="row-label">쪼개기</p>
        <div className="seg">
          <SegmentedControl value={String(data.sub)} onChange={(v: string) => patch({ sub: Number(v) as Sub })}>
            {SUBS.map(([n, label]) => (
              <SegmentedControl.Item key={n} value={String(n)}>
                {label}
              </SegmentedControl.Item>
            ))}
          </SegmentedControl>
        </div>
      </section>

      <section className="card">
        <div className="row-between">
          <h2>점점 빠르게</h2>
          <Switch on={data.trainer.on} onChange={(on) => setTrainer({ on, target: on && data.trainer.target <= data.bpm ? clampBpm(data.bpm + 20) : data.trainer.target })} label="점점 빠르게" />
        </div>
        {data.trainer.on ? (
          <>
            <div className="row-between">
              <span className="row-label">몇 마디마다</span>
              <Stepper value={data.trainer.bars} label="마디 수" unit="마디" min={1} max={16} onChange={(bars) => setTrainer({ bars })} />
            </div>
            <div className="row-between">
              <span className="row-label">얼마나 올릴까</span>
              <Stepper value={data.trainer.step} label="올릴 빠르기" unit="BPM" min={1} max={10} onChange={(step) => setTrainer({ step })} />
            </div>
            <div className="row-between">
              <span className="row-label">목표 빠르기</span>
              <Stepper value={data.trainer.target} label="목표 빠르기" unit="" min={BPM_MIN} max={BPM_MAX} step={5} onChange={(target) => setTrainer({ target })} />
            </div>
            <p className="trainer-line">
              {data.trainer.bars}마디마다 +{data.trainer.step}, {data.trainer.target} BPM에서 멈춰요.
              {data.bpm >= data.trainer.target ? ' 지금 목표에 닿았어요.' : ` ${Math.ceil((data.trainer.target - data.bpm) / data.trainer.step) * data.trainer.bars}마디 남았어요.`}
            </p>
          </>
        ) : (
          <p className="hint">켜 두면 정한 마디마다 조금씩 빨라져요. 손에 익을 때까지 천천히 올려 보세요.</p>
        )}
      </section>

      <section className="card">
        <div className="row-between">
          <h2>오늘 연습</h2>
          <b className="today-time">{fmtDur(today)}</b>
        </div>
        <div className="week" role="img" aria-label={`최근 7일 연습: ${week.map((w) => fmtDur(w.sec)).join(', ')}`}>
          {week.map((w, i) => {
            const dow = new Date(`${w.key}T12:00:00+09:00`).getUTCDay();
            return (
              <div key={w.key} className={`bar ${i === 6 ? 'today' : ''}`}>
                <span style={{ height: `${Math.max(4, (w.sec / maxSec) * 56)}px` }} className={w.sec ? 'has' : ''} />
                <small>{i === 6 ? '오늘' : WEEK[dow]}</small>
              </div>
            );
          })}
        </div>
        <p className="hint">소리를 켜 둔 시간을 더해요(한국 시간 기준).</p>
      </section>

      <div className="actions">
        <Button display="block" size="large" variant="weak" className="weak-btn" onClick={() => setSheet({ k: 'sound' })}>
          소리 설정 ({SOUNDS.find(([id]) => id === data.sound)?.[1]})
        </Button>
      </div>
      <p className="foot">
        아이폰 무음 모드에서는 소리가 작거나 안 날 수 있어요. 그럴 땐 무음을 풀거나 화면 깜빡임을 켜 두세요.
        <br />
        빠르기 이름은 대략적인 범위예요.
      </p>
      {renderSheets()}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );

  function renderSheets() {
    if (!data || !sheet) return null;
    if (sheet.k === 'sound')
      return (
        <BottomSheet open onClose={() => setSheet(null)} header={<BottomSheet.Header>소리 설정</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => setSheet(null)}>닫기</BottomSheet.CTA>}>
          <div className="sheet">
            <p className="row-label">소리</p>
            <div className="sound-grid" role="radiogroup" aria-label="소리">
              {SOUNDS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={data.sound === id}
                  className={`chip ${data.sound === id ? 'on' : ''}`}
                  onClick={() => {
                    patch({ sound: id });
                    engine.current?.preview(id);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="row-label" htmlFor="vol">
              크기 {Math.round(data.volume * 100)}%
            </label>
            <input id="vol" className="slider" type="range" min={10} max={100} step={10} value={Math.round(data.volume * 100)} onChange={(e) => patch({ volume: Number(e.target.value) / 100 })} />
            <div className="row-between">
              <span className="row-label">첫 박 강조</span>
              <Switch on={data.accent} onChange={(accent) => patch({ accent })} label="첫 박 강조" />
            </div>
            <div className="row-between">
              <span className="row-label">화면 깜빡임</span>
              <Switch on={data.flash} onChange={(flash) => patch({ flash })} label="화면 깜빡임" />
            </div>
            <p className="hint">깜빡임은 박자 표시 칸만 은은하게 바뀌어요.</p>
          </div>
        </BottomSheet>
      );
    if (sheet.k === 'save' || sheet.k === 'rename') {
      const isSave = sheet.k === 'save';
      const ok = cleanName(name).trim().length > 0;
      const submit = () => {
        if (!ok) return;
        const t = Date.now();
        if (isSave) {
          const s = makeSong(data, name, t);
          patch({ songs: [s, ...data.songs].slice(0, SONG_MAX), cur: s.id });
          setToast(`'${s.name}'을 저장했어요`);
        } else {
          const nm = cleanName(name).trim();
          patch({ songs: data.songs.map((s) => (s.id === sheet.id ? { ...s, name: nm, updated: t } : s)) });
          setToast('이름을 바꿨어요');
        }
        setSheet(null);
      };
      return (
        <BottomSheet
          open
          onClose={() => setSheet(null)}
          header={<BottomSheet.Header>{isSave ? '지금 설정을 곡으로 저장' : '곡 이름 바꾸기'}</BottomSheet.Header>}
          cta={
            <BottomSheet.CTA disabled={!ok} onClick={submit}>
              {isSave ? '저장' : '바꾸기'}
            </BottomSheet.CTA>
          }
        >
          <div className="sheet">
            <label className="row-label" htmlFor="song-name">
              곡 이름 ({NAME_MAX}자까지)
            </label>
            <TextField id="song-name" variant="box" value={name} placeholder="예: 캐논 변주곡" onChange={(e) => setName(cleanName(e.target.value))} />
            {isSave && (
              <p className="hint">
                {data.bpm} BPM · {meterLabel(data.beats, data.unit)} · 쪼개기 {SUBS.find(([n]) => n === data.sub)?.[1]}
              </p>
            )}
          </div>
        </BottomSheet>
      );
    }
    const s = data.songs.find((x) => x.id === sheet.id);
    return (
      <BottomSheet
        open
        onClose={() => setSheet(null)}
        header={<BottomSheet.Header>{`'${s?.name ?? '곡'}'을 지울까요?`}</BottomSheet.Header>}
        cta={
          <BottomSheet.CTA
            color="danger"
            onClick={() => {
              patch({ songs: data.songs.filter((x) => x.id !== sheet.id), cur: data.cur === sheet.id ? null : data.cur });
              setSheet(null);
              setToast('곡을 지웠어요');
            }}
          >
            지우기
          </BottomSheet.CTA>
        }
      >
        <div className="sheet">
          <p>지운 곡은 되돌릴 수 없어요. 연습 시간 기록은 그대로 남아요.</p>
        </div>
      </BottomSheet>
    );
  }
}

const PenIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);
const TrashIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);
