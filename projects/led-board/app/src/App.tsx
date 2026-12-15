import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { Board } from './Board';
import { useBackNav } from './lib/backNav';
import { BGS, COLORS, PHRASES, SIZES, SPEEDS, TEXT_MAX, addRecent, cleanText, fixColor, readable, restore, serialize, textLen, toggleStar, type Data, type Mode, type Size, type Speed } from './lib/board';
import { haptic, inToss, loadItem, saveItem } from './lib/toss';

const STORE_KEY = 'son-jeonkwangpan.v1';
type Screen = 'home' | 'show';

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

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}
const Row = ({ label, children, sub }: { label: string; children: ReactNode; sub?: string }) => (
  <div className="row-between">
    <span className="row-label">
      {label}
      {sub && <small>{sub}</small>}
    </span>
    {children}
  </div>
);

type WakeLock = { release: () => Promise<void> };

function Main() {
  const [data, setData] = useState<Data | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [controls, setControls] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const lock = useRef<WakeLock | null>(null);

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

  // 전광판을 켠 동안 화면 꺼짐 막기(지원 기기만, 권한 창 없음)
  const releaseLock = useCallback(() => {
    lock.current?.release().catch(() => {});
    lock.current = null;
  }, []);
  useEffect(() => {
    if (screen !== 'show') {
      releaseLock();
      return;
    }
    const ask = () => {
      const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLock> } }).wakeLock;
      wl?.request('screen')
        .then((l) => {
          lock.current = l;
        })
        .catch(() => {});
    };
    ask();
    const onVis = () => {
      if (document.visibilityState === 'visible') ask();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      releaseLock();
    };
  }, [screen, releaseLock]);
  // 전광판 버튼은 3초 뒤 숨김
  useEffect(() => {
    if (!controls) return;
    const t = setTimeout(() => setControls(false), 3000);
    return () => clearTimeout(t);
  }, [controls]);

  useBackNav(screen === 'show', () => {
    setScreen('home');
    return false;
  });

  if (!data) return <main className="page boot" aria-busy="true" />;
  const empty = !data.text.trim();
  const starred = !empty && data.stars.includes(data.text.trim());
  const show = () => {
    if (empty) return;
    patch({ text: data.text.trim(), recent: addRecent(data.recent, data.text) });
    setControls(true);
    setScreen('show');
    haptic('tickWeak');
  };
  const close = () => setScreen('home');

  // ───────── 전광판(전체 화면) ─────────
  if (screen === 'show')
    return (
      <div className={`show ${controls ? 'ctl' : ''}`} style={{ background: BGS.find((b) => b.id === data.bg)?.hex }}>
        <button type="button" className="show-hit" aria-label="전광판 버튼 보이기" onClick={() => setControls((v) => !v)} />
        <Board d={data} turn={data.turn} />
        <div className={`show-bar ${controls ? 'on' : ''}`} aria-hidden={!controls}>
          <button type="button" tabIndex={controls ? 0 : -1} onClick={close}>
            닫기
          </button>
          <button
            type="button"
            tabIndex={controls ? 0 : -1}
            onClick={() => {
              patch({ turn: !data.turn });
              setControls(true);
            }}
          >
            {data.turn ? '세로로' : '가로로'}
          </button>
          <button
            type="button"
            tabIndex={controls ? 0 : -1}
            onClick={() => {
              patch({ mode: data.mode === 'scroll' ? 'still' : 'scroll' });
              setControls(true);
            }}
          >
            {data.mode === 'scroll' ? '멈춤' : '흐르기'}
          </button>
        </div>
      </div>
    );

  // ───────── 만들기 ─────────
  const pickText = (t: string) => {
    patch({ text: t });
    haptic('tickWeak');
  };
  return (
    <main className="page has-cta">
      <div className="top">
        <h1>손 전광판</h1>
      </div>
      <div className="preview">
        <Board d={data} placeholder="문구를 써 주세요" />
      </div>
      {data.turn && <p className="hint pad-x">전광판에서는 글자가 옆으로 돌아가요. 휴대폰을 가로로 들어 주세요.</p>}

      <section className="card">
        <div className="row-between">
          <label className="row-label" htmlFor="led-text">
            문구
          </label>
          <span className="count">
            {textLen(data.text)}/{TEXT_MAX}
          </span>
        </div>
        <TextField id="led-text" variant="box" value={data.text} placeholder="예: 민지야 여기야!" onChange={(e) => patch({ text: cleanText(e.target.value) })} />
        <div className="text-actions">
          <button type="button" className="link-btn" disabled={empty} onClick={() => patch({ text: '' })}>
            지우기
          </button>
          <button
            type="button"
            className={`star-btn ${starred ? 'on' : ''}`}
            disabled={empty}
            aria-pressed={starred}
            onClick={() => {
              patch({ stars: toggleStar(data.stars, data.text) });
              setToast(starred ? '즐겨찾기에서 뺐어요' : '즐겨찾기에 넣었어요');
            }}
          >
            <StarIcon on={starred} />
            {starred ? '즐겨찾기 됨' : '즐겨찾기'}
          </button>
        </div>
      </section>

      {(data.stars.length > 0 || data.recent.length > 0) && (
        <section className="card">
          {data.stars.length > 0 && (
            <>
              <h2>즐겨찾기</h2>
              <div className="chips">
                {data.stars.map((t) => (
                  <button key={t} type="button" className={`phrase ${t === data.text ? 'on' : ''}`} onClick={() => pickText(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </>
          )}
          {data.recent.filter((t) => !data.stars.includes(t)).length > 0 && (
            <>
              <div className="row-between">
                <h2>최근</h2>
                <button type="button" className="link-btn" onClick={() => patch({ recent: [] })}>
                  비우기
                </button>
              </div>
              <div className="chips">
                {data.recent
                  .filter((t) => !data.stars.includes(t))
                  .map((t) => (
                    <button key={t} type="button" className={`phrase ${t === data.text ? 'on' : ''}`} onClick={() => pickText(t)}>
                      {t}
                    </button>
                  ))}
              </div>
            </>
          )}
        </section>
      )}

      <section className="card">
        <h2>바로 쓰는 문구</h2>
        {PHRASES.map((g) => (
          <div key={g.group} className="phrase-group">
            <p className="group-name">{g.group}</p>
            <div className="chips">
              {g.items.map((t) => (
                <button key={t} type="button" className={`phrase ${t === data.text ? 'on' : ''}`} onClick={() => pickText(t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>모양</h2>
        <p className="row-label">글자색</p>
        <div className="swatches" role="radiogroup" aria-label="글자색">
          {COLORS.map((c) => {
            const ok = readable(c.id, data.bg);
            return (
              <button key={c.id} type="button" role="radio" aria-checked={data.color === c.id} aria-label={ok ? c.name : `${c.name}(이 바탕에서는 안 보여요)`} disabled={!ok} className={`swatch ${data.color === c.id ? 'on' : ''}`} onClick={() => patch({ color: c.id })}>
                <span style={{ background: c.hex }} />
              </button>
            );
          })}
        </div>
        {data.bg === 'white' && <p className="hint">흰 바탕에서 잘 안 보이는 색은 고를 수 없어요.</p>}
        <p className="row-label">바탕</p>
        <div className="bg-pick" role="radiogroup" aria-label="바탕">
          {BGS.map((b) => (
            <button key={b.id} type="button" role="radio" aria-checked={data.bg === b.id} className={`bg-btn ${data.bg === b.id ? 'on' : ''}`} onClick={() => patch({ bg: b.id, color: fixColor(data.color, b.id) })}>
              <span className="bg-chip" style={{ background: b.hex }} />
              {b.name}
            </button>
          ))}
        </div>
        <p className="row-label">움직임</p>
        <div className="seg">
          <SegmentedControl value={data.mode} onChange={(v: string) => patch({ mode: v as Mode })}>
            <SegmentedControl.Item value="scroll">흐르기</SegmentedControl.Item>
            <SegmentedControl.Item value="still">멈춤</SegmentedControl.Item>
          </SegmentedControl>
        </div>
        {data.mode === 'scroll' && (
          <>
            <p className="row-label">속도</p>
            <div className="seg">
              <SegmentedControl value={String(data.speed)} onChange={(v: string) => patch({ speed: Number(v) as Speed })}>
                {SPEEDS.map(([n, l]) => (
                  <SegmentedControl.Item key={n} value={String(n)}>
                    {l}
                  </SegmentedControl.Item>
                ))}
              </SegmentedControl>
            </div>
          </>
        )}
        <p className="row-label">크기</p>
        <div className="seg">
          <SegmentedControl value={data.size} onChange={(v: string) => patch({ size: v as Size })}>
            {SIZES.map(([id, l]) => (
              <SegmentedControl.Item key={id} value={id}>
                {l}
              </SegmentedControl.Item>
            ))}
          </SegmentedControl>
        </div>
        <Row label="깜빡임" sub="1초에 한 번">
          <Switch on={data.blink} onChange={(blink) => patch({ blink })} label="깜빡임" />
        </Row>
        <Row label="가로로 보기" sub="휴대폰을 옆으로 들 때">
          <Switch on={data.turn} onChange={(turn) => patch({ turn })} label="가로로 보기" />
        </Row>
        <Row label="LED 점 무늬">
          <Switch on={data.dots} onChange={(dots) => patch({ dots })} label="LED 점 무늬" />
        </Row>
      </section>

      <p className="foot">
        멀리서 잘 보이게 화면 밝기를 올려 주세요.
        <br />
        문구와 설정은 이 휴대폰에만 저장되고, 어디에도 올라가지 않아요.
      </p>
      <div className="cta fixed">
        <Button display="block" size="xlarge" disabled={empty} onClick={show}>
          전광판 켜기
        </Button>
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}

const StarIcon = ({ on }: { on: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6 6.7 19.5l1.1-5.9L3.4 9.5l6-.8z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);
