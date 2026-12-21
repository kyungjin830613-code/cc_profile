import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { useBackNav } from './lib/backNav';
import { REFS, addSegment, calibrate, clampPpm, formatLength, formatSub, maxPpmFor, mmToPx, nudgePpm, pxToMm, refOf, restore, serialize, snapMm, ticks, totalMm, DEFAULT_PX_PER_MM, type Data, type RefId, type Unit } from './lib/ruler';
import { haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'hwamyeon-ja.v1';
type Screen = 'ruler' | 'calib';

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

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    ro?.observe(el);
    window.addEventListener('resize', read);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', read);
    };
  }, []);
  return [ref, size] as const;
}

function Main() {
  const [data, setData] = useState<Data | null>(null);
  const [screen, setScreen] = useState<Screen>('ruler');
  const [toast, setToast] = useState<string | null>(null);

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
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);
  const patch = useCallback((p: Partial<Data>) => setData((d) => (d ? { ...d, ...p } : d)), []);

  useBackNav(screen === 'calib', () => {
    setScreen('ruler');
    return false;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;
  return (
    <>
      {screen === 'ruler' ? (
        <RulerScreen data={data} patch={patch} onCalib={() => setScreen('calib')} />
      ) : (
        <CalibScreen
          data={data}
          onDone={(ppm, ref) => {
            patch({ ppm, ref, calibrated: true });
            setScreen('ruler');
            setToast('화면 크기를 맞췄어요');
            haptic('success');
          }}
          onCancel={() => setScreen('ruler')}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}

// ───────── 자 ─────────
function RulerScreen({ data, patch, onCalib }: { data: Data; patch: (p: Partial<Data>) => void; onCalib: () => void }) {
  const [ref, size] = useSize<HTMLDivElement>();
  const [mm, setMm] = useState(0);
  const [segs, setSegs] = useState<number[]>([]);
  const dragging = useRef(false);
  const { ppm, unit } = data;
  const maxMm = size.h > 0 ? snapMm(pxToMm(size.h, ppm)) : 0;
  const cur = Math.min(mm, maxMm || mm);
  const y = mmToPx(cur, ppm);
  const total = totalMm(segs, cur);

  const setFromY = (clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    const next = Math.min(maxMm, snapMm(pxToMm(clientY - top, ppm)));
    setMm(next);
  };
  const step = (d: number) => {
    setMm((v) => Math.min(maxMm, Math.max(0, snapMm(v + d))));
    haptic('tickWeak');
  };
  const addSeg = () => {
    if (!(cur > 0)) return;
    setSegs((s) => addSegment(s, cur));
    setMm(0);
    haptic('tickMedium');
  };
  const list = ticks(size.h, ppm, unit);

  return (
    <main className="ruler-page">
      <div className="top">
        <h1>화면 자</h1>
        <button type="button" className="link-btn" onClick={onCalib}>
          {data.calibrated ? '화면 다시 맞추기' : '화면 맞추기'}
        </button>
      </div>
      {!data.calibrated && (
        <button type="button" className="calib-nudge" onClick={onCalib}>
          <b>처음이면 카드나 동전으로 한 번 맞춰 주세요</b>
          <span>휴대폰마다 화면 크기가 달라서, 맞춰야 길이가 정확해요</span>
        </button>
      )}
      <div
        ref={ref}
        className="ruler"
        role="slider"
        tabIndex={0}
        aria-label="잴 길이"
        aria-valuemin={0}
        aria-valuemax={maxMm}
        aria-valuenow={cur}
        aria-valuetext={formatLength(cur, unit)}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          setFromY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (dragging.current) setFromY(e.clientY);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowRight') step(e.shiftKey ? 10 : 1);
          else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') step(e.shiftKey ? -10 : -1);
          else return;
          e.preventDefault();
        }}
      >
        <svg className="ticks" width="100%" height={size.h} aria-hidden="true">
          {list.map((t) => (
            <g key={t.pos}>
              <line x1="0" x2={t.kind === 'major' ? 34 : t.kind === 'mid' ? 24 : 14} y1={t.pos + 0.5} y2={t.pos + 0.5} />
              {t.label && t.pos > 8 && (
                <text x="40" y={t.pos + 5}>
                  {t.label}
                </text>
              )}
            </g>
          ))}
        </svg>
        <div className="unit-tag" aria-hidden="true">
          {unit === 'cm' ? 'cm' : 'inch'}
        </div>
        <div className="fill" style={{ height: y }} aria-hidden="true" />
        <div className="handle" style={{ transform: `translateY(${y}px)` }} aria-hidden="true">
          <span className="knob" />
        </div>
        {cur === 0 && segs.length === 0 && (
          <p className="ruler-hint" aria-hidden="true">
            물건 한쪽 끝을 맨 위 선에 맞추고
            <br />
            다른 쪽 끝까지 손가락으로 끌어 주세요
          </p>
        )}
      </div>
      <section className="panel" aria-live="polite">
        <div className="readout-row">
          <button type="button" className="step" aria-label="0.5mm 줄이기" onClick={() => step(-0.5)}>
            −
          </button>
          <div className="readout">
            <b className="len">{formatLength(segs.length ? total : cur, unit)}</b>
            <small>{segs.length ? `${segs.length}조각 더함 · 지금 ${formatLength(cur, unit)}` : formatSub(cur, unit)}</small>
          </div>
          <button type="button" className="step" aria-label="0.5mm 늘리기" onClick={() => step(0.5)}>
            +
          </button>
        </div>
        <div className="panel-row">
          <div className="seg">
            <SegmentedControl value={unit} onChange={(v: string) => patch({ unit: v as Unit })}>
              <SegmentedControl.Item value="cm">cm</SegmentedControl.Item>
              <SegmentedControl.Item value="in">inch</SegmentedControl.Item>
            </SegmentedControl>
          </div>
          <Button size="large" variant="weak" className="weak-btn" disabled={!(cur > 0)} onClick={addSeg}>
            이어 재기
          </Button>
        </div>
        {segs.length > 0 && (
          <div className="seg-row">
            <span>물건을 선 끝까지 옮겨 놓고 이어서 재요</span>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setSegs([]);
                setMm(0);
              }}
            >
              비우기
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

// ───────── 맞추기 ─────────
function CalibScreen({ data, onDone, onCancel }: { data: Data; onDone: (ppm: number, ref: RefId) => void; onCancel: () => void }) {
  const [refId, setRefId] = useState<RefId>(data.ref);
  const [ppm, setPpm] = useState(data.ppm);
  const [stageRef, stage] = useSize<HTMLDivElement>();
  const r = refOf(refId);
  const avail = Math.max(120, stage.w - 8);
  const cap = stage.w > 0 ? maxPpmFor(r.mm, avail) : 12;
  const shown = Math.min(ppm, cap);
  const px = mmToPx(r.mm, shown);
  const atCap = shown >= cap - 1e-6 && stage.w > 0;

  return (
    <main className="page has-cta calib">
      <div className="top">
        <h1>화면 맞추기</h1>
      </div>
      <p className="hint pad-x">아래 그림 위에 실제 물건을 올려 두고, 크기가 꼭 맞을 때까지 − + 로 조절해 주세요.</p>
      <div className="seg pad-x">
        <SegmentedControl
          value={refId}
          onChange={(v: string) => {
            setRefId(v as RefId);
            haptic('tickWeak');
          }}
        >
          {REFS.map((x) => (
            <SegmentedControl.Item key={x.id} value={x.id}>
              {x.name}
            </SegmentedControl.Item>
          ))}
        </SegmentedControl>
      </div>
      <p className="hint pad-x how">{r.how}</p>
      <div ref={stageRef} className="stage-calib">
        {r.shape === 'card' ? (
          <div className="card-ref" style={{ width: px, height: px * (85.6 / 53.98) }} aria-label={`카드 짧은 변 ${Math.round(px)}픽셀`} role="img">
            <span className="edge-mark" />
          </div>
        ) : (
          <div className="coin-ref" style={{ width: px, height: px }} aria-label={`${r.name} 지름 ${Math.round(px)}픽셀`} role="img" />
        )}
      </div>
      <div className="calib-ctl">
        <button type="button" className="step big" aria-label="작게" onClick={() => setPpm(nudgePpm(shown, -1, cap))}>
          −
        </button>
        <input type="range" aria-label="크기 조절" min={3} max={cap} step={0.01} value={shown} onChange={(e) => setPpm(clampPpm(Number(e.target.value)))} />
        <button type="button" className="step big" aria-label="크게" disabled={atCap} onClick={() => setPpm(nudgePpm(shown, 1, cap))}>
          +
        </button>
      </div>
      {atCap && refId === 'card' && <p className="hint pad-x warn">화면이 작아 카드가 다 들어가지 않으면 동전으로 맞춰 주세요.</p>}
      <div className="calib-links">
        <button type="button" className="link-btn" onClick={() => setPpm(DEFAULT_PX_PER_MM)}>
          처음 값으로
        </button>
        <button type="button" className="link-btn" onClick={onCancel}>
          그만두기
        </button>
      </div>
      <p className="foot">
        맞춘 값은 이 휴대폰에만 저장돼요. 화면 확대·글자 크기를 바꾸면 다시 맞춰 주세요.
        <br />
        손가락으로 재는 도구라 0.5mm 정도 차이가 날 수 있어요.
      </p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" onClick={() => onDone(calibrate(px, r.mm), refId)}>
          다 맞췄어요
        </Button>
      </div>
    </main>
  );
}
