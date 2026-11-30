import { useEffect, useState, type ReactNode } from 'react';
import { Badge, Button, ColorSchemeArea, ListRow, Paragraph, SegmentedControl, useAppearance } from '@toss/tds-mobile';
import { PLACES, REGIONS, placeById, shortName, type Region } from './lib/places';
import { SLOTS, dayRange, defaultSlot, diffFromYesterday, diffText, dustLevel, DUST_LABEL, fetchForecast, nowSummary, rainFrom, slotSummary, type Forecast, type SlotId } from './lib/weather';
import { BODIES, FEELS, carryItems, effective, learnedOffset, offsetText, outfitFor, totalOffset, type Body, type Feel } from './lib/outfit';
import { addDays, dayOf, emptyData, hasWeekBadge, last7, prettyDay, recordFeel, restore, streak, visit, type Data } from './lib/store';
import { artUri, skyKind, type ArtKind } from './lib/art';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { drawShareCard } from './lib/shareImage';

const STORE_KEY = 'wear.v1';
type Screen = 'intro' | 'place' | 'home' | 'body';
type Load = { state: 'loading' } | { state: 'ok'; fc: Forecast } | { state: 'error'; message: string };
const WEEK = '일월화수목금토';

const INTRO: { img: ArtKind; title: string; body: string }[] = [
  { img: 'sun', title: '아침마다 10초, 오늘 뭐 입지', body: '내 동네 날씨를 보고\n겉옷부터 소품까지 오늘 옷차림을 바로 알려 드려요.' },
  { img: 'trench', title: '출근·낮·퇴근·밤, 시간대별로', body: '아침엔 쌀쌀하고 낮엔 따뜻한 날도 걱정 없어요.\n나가는 시간에 맞춰 옷과 챙길 것을 보여 드려요.' },
  { img: 'scarf', title: '내 몸에 맞춰 똑똑해져요', body: "추위를 잘 타는지 골라 두고, 저녁에 '오늘 옷 어땠어요?'를 눌러 주세요.\n기록이 쌓일수록 추천이 나에게 맞춰져요." },
];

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

const deg = (n: number) => `${Math.round(n)}°`;

function Tile({ label, kind, name, empty }: { label: string; kind: ArtKind; name: string; empty?: boolean }) {
  return (
    <li className={`tile ${empty ? 'empty-tile' : ''}`}>
      <img src={artUri(kind)} alt="" />
      <small>{label}</small>
      <b>{name}</b>
    </li>
  );
}

export default function App() {
  const dark = useDark();
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [screen, setScreen] = useState<Screen>('home');
  const [introStep, setIntroStep] = useState(0);
  const [region, setRegion] = useState<Region>('seoul');
  const [slot, setSlot] = useState<SlotId>(() => defaultSlot(new Date().getHours()));
  const [result, setResult] = useState<(Load & { key: string }) | null>(null);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState('');
  const [shareImg, setShareImg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      const d = restore(raw);
      setData(d);
      const p = placeById(d.place);
      if (p) setRegion(p.region);
      setScreen(!d.onboarded ? 'intro' : p ? 'home' : 'place');
      setLoaded(true);
    });
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, JSON.stringify(data));
  }, [data, loaded]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  const today = dayOf(now);
  const place = placeById(data.place);

  // 날씨 불러오기(동네가 바뀌거나 '다시 시도'를 누르면 다시). 응답이 오기 전에는 '불러오는 중'
  const placeId = place?.id ?? '';
  const loadKey = loaded && placeId ? `${placeId}#${retry}` : '';
  useEffect(() => {
    const p = placeById(placeId);
    if (!loadKey || !p) return;
    let alive = true;
    fetchForecast(p)
      .then((fc) => {
        if (!alive) return;
        setResult({ key: loadKey, state: 'ok', fc });
        setData((d) => visit(d, dayOf(new Date())));
      })
      .catch(() => alive && setResult({ key: loadKey, state: 'error', message: '날씨를 불러오지 못했어요.\n인터넷 연결을 확인하고 다시 시도해 주세요.' }));
    return () => {
      alive = false;
    };
  }, [loadKey, placeId]);
  const load: Load = result && result.key === loadKey ? result : { state: 'loading' };

  const fc = load.state === 'ok' ? load.fc : null;
  const offset = totalOffset(data.body, data.feel);
  const learned = learnedOffset(data.feel);
  const yesterday = addDays(today, -1);

  const view = (() => {
    if (!fc) return null;
    const cur = nowSummary(fc, today, now.getHours());
    const range = dayRange(fc, today);
    const s = slotSummary(fc, today, slot);
    if (!cur || !s) return null;
    const eff = effective(s.feel, offset);
    const level = outfitFor(eff);
    const slotDef = SLOTS.find((x) => x.id === slot)!;
    const gap = range ? range.max - range.min : null;
    const carry = carryItems({ eff, rain: rainFrom(fc, today, slotDef.hours[0]), wind: s.wind, gap, pm10: s.pm10, pm25: s.pm25 });
    const extra = level.extra ?? carry.find((c) => c.kind !== 'cardigan') ?? null;
    const extraItem = extra ? { kind: extra.kind, name: 'name' in extra ? extra.name : extra.label } : null;
    const diff = diffFromYesterday(fc, today, yesterday, slot);
    const dust = dustLevel(cur.pm10 ?? s.pm10, cur.pm25 ?? s.pm25);
    return { cur, range, s, eff, level, carry, extraItem, diff, dust, slotDef, gap };
  })();

  const go = (s: Screen) => {
    setStatus('');
    setShareImg('');
    setScreen(s);
  };

  const finishIntro = () => {
    setData((d) => ({ ...d, onboarded: true }));
    go(place ? 'home' : 'place');
  };

  const choosePlace = (id: string) => {
    haptic('tickWeak');
    setData((d) => ({ ...d, place: id, onboarded: true }));
    go('home');
  };

  const chooseBody = (b: Body) => {
    haptic('tickWeak');
    setData((d) => ({ ...d, body: b }));
  };

  const pickFeel = (f: Feel) => {
    haptic('success');
    setData((d) => recordFeel(d, today, f));
  };

  const share = async () => {
    if (!view || !place || busy) return;
    setBusy(true);
    setStatus('공유 카드를 만드는 중이에요…');
    try {
      const { level, s, range, carry, extraItem, slotDef } = view;
      const url = await drawShareCard({
        dayText: prettyDay(today),
        place: shortName(place),
        slot: `${slotDef.label} ${slotDef.range}`,
        sky: skyKind({ rain: s.rain, temp: s.temp, hour: slotDef.hours[1] }),
        temp: s.temp,
        feel: s.feel,
        max: range?.max ?? null,
        min: range?.min ?? null,
        title: level.title,
        line: level.line,
        items: [
          { label: '겉옷', kind: level.outer?.kind ?? 'hanger', name: level.outer?.name ?? '필요 없어요' },
          { label: '상의', kind: level.top.kind, name: level.top.name },
          { label: '하의', kind: level.bottom.kind, name: level.bottom.name },
          { label: '소품', kind: extraItem?.kind ?? 'hanger', name: extraItem?.name ?? '없어도 돼요' },
        ],
        carry: carry.map((c) => c.label),
      });
      const msg = `[오늘 뭐 입지] ${prettyDay(today)} ${shortName(place)} ${slotDef.label} 체감 ${deg(s.feel)}\n오늘은 '${level.title}'${carry.length ? ` + ${carry.map((c) => c.label).join('·')}` : ''}\n나도 확인하기: ${await appLink()}`;
      const r = await shareCard(url, `wear-${today}.png`, msg);
      if (r === 'saved-shared') setStatus('옷차림 카드를 사진첩에 저장했어요. 공유창에 붙여 보내 보세요.');
      else if (r === 'saved') setStatus('옷차림 카드를 사진첩에 저장했어요.');
      else if (r === 'web-shared') setStatus('');
      else if (r === 'cancelled') setStatus('공유를 취소했어요.');
      else {
        setShareImg(url);
        setStatus(r === 'copied' ? '문구를 복사했어요. 아래 이미지는 길게 눌러 저장할 수 있어요.' : '아래 이미지를 길게 눌러 저장해서 보내 주세요.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return <div className="page" />;

  const foot = (
    <p className="foot">
      날씨 정보: Open-Meteo (CC BY 4.0)
      <br />
      옷차림은 참고용이에요. 기록은 이 기기에만 저장돼요.{!inToss() && ' (지금은 토스 밖 미리보기 화면이에요)'}
    </p>
  );

  let body: ReactNode;

  if (screen === 'intro') {
    const s = INTRO[introStep];
    body = (
      <div className="page has-cta intro">
        <div className="intro-skip">
          <Button size="small" variant="weak" color="dark" onClick={finishIntro}>
            건너뛰기
          </Button>
        </div>
        <section className="intro-body" key={introStep}>
          <img className="intro-img rise" src={artUri(s.img)} alt="" />
          <h1>{s.title}</h1>
          <p>{s.body}</p>
          <div className="dots" aria-label={`${introStep + 1} / ${INTRO.length}`}>
            {INTRO.map((_, i) => (
              <i key={i} className={i === introStep ? 'on' : ''} />
            ))}
          </div>
        </section>
        <div className="actions fixed">
          <Button display="block" size="xlarge" onClick={() => (introStep + 1 < INTRO.length ? setIntroStep(introStep + 1) : finishIntro())}>
            {introStep + 1 < INTRO.length ? '다음' : '시작하기'}
          </Button>
        </div>
      </div>
    );
  } else if (screen === 'place') {
    body = (
      <div className="page place-page">
        <div className="head">
          <h1>{'내 동네를 골라 주세요'}</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            처음 한 번만 고르면 돼요. 위치 권한은 쓰지 않아요.
          </Paragraph.Text>
        </div>
        <div className="pad">
          <SegmentedControl size="small" value={region} onChange={(v) => setRegion(v as Region)}>
            {REGIONS.map((r) => (
              <SegmentedControl.Item key={r.id} value={r.id}>
                {r.label}
              </SegmentedControl.Item>
            ))}
          </SegmentedControl>
        </div>
        <ul className="place-grid" aria-label="동네 목록">
          {PLACES.filter((p) => p.region === region).map((p) => (
            <li key={p.id}>
              <button type="button" className={`place-btn ${data.place === p.id ? 'on' : ''}`} onClick={() => choosePlace(p.id)} aria-pressed={data.place === p.id}>
                {shortName(p)}
              </button>
            </li>
          ))}
        </ul>
        {place && (
          <div className="actions">
            <Button display="block" size="large" variant="weak" color="dark" onClick={() => go('home')}>
              {`그대로 두기 (${shortName(place)})`}
            </Button>
          </div>
        )}
        {foot}
      </div>
    );
  } else if (screen === 'body') {
    body = (
      <div className="page body-page">
        <div className="head">
          <h1>내 체질 설정</h1>
          <Paragraph.Text typography="t6" color="var(--sub)">
            같은 날씨도 사람마다 다르게 느껴요. 고른 체질만큼 체감온도를 보정해 옷을 추천해요.
          </Paragraph.Text>
        </div>
        <div className="body-list">
          {BODIES.map((b) => (
            <button key={b.id} type="button" className={`body-btn ${data.body === b.id ? 'on' : ''}`} onClick={() => chooseBody(b.id)} aria-pressed={data.body === b.id}>
              <b>{b.label}</b>
              <small>{b.hint}</small>
            </button>
          ))}
        </div>
        <section className="card">
          <h2>기록으로 배운 보정</h2>
          <p className="big-learn">{offsetText(learned)}</p>
          <Paragraph.Text typography="t7" color="var(--sub)">
            {`'오늘 옷 어땠어요?' 기록 ${Object.keys(data.feel).length}개 중 최근 10개를 봐요. 추웠어요는 0.5도씩 더 따뜻하게, 더웠어요는 0.5도씩 더 시원하게(최대 2도). 지금 전체 보정: ${offsetText(offset)}`}
          </Paragraph.Text>
          {Object.keys(data.feel).length > 0 && (
            <Button size="medium" variant="weak" color="dark" onClick={() => setData((d) => ({ ...d, feel: {} }))}>
              학습 기록 지우기
            </Button>
          )}
        </section>
        <div className="actions">
          <Button display="block" size="xlarge" onClick={() => go('home')}>
            완료
          </Button>
        </div>
        {foot}
      </div>
    );
  } else {
    const days = data.visits;
    const st = streak(days, today);
    const week = last7(days, today);
    const badge = hasWeekBadge(days);
    const todayFeel = data.feel[today];

    let weather: ReactNode;
    if (!place) {
      weather = (
        <div className="empty">
          <p className="empty-emoji" aria-hidden>
            📍
          </p>
          <p>아직 동네를 고르지 않았어요.</p>
          <Button size="medium" onClick={() => go('place')}>
            내 동네 고르기
          </Button>
        </div>
      );
    } else if (load.state === 'error') {
      weather = (
        <div className="empty" role="alert">
          <img className="empty-img" src={artUri('cloud')} alt="" />
          <p className="pre">{load.message}</p>
          <Button size="medium" onClick={() => setRetry((n) => n + 1)}>
            다시 시도
          </Button>
        </div>
      );
    } else if (!view) {
      weather = (
        <div className="empty loading" aria-busy="true">
          <img className="empty-img spin" src={artUri('sun')} alt="" />
          <p>{load.state === 'ok' ? '오늘 날씨 정보가 아직 없어요. 잠시 뒤 다시 열어 주세요.' : '오늘 날씨를 불러오는 중이에요…'}</p>
          {load.state === 'ok' && (
            <Button size="medium" onClick={() => setRetry((n) => n + 1)}>
              다시 시도
            </Button>
          )}
        </div>
      );
    } else {
      const { cur, range, s, eff, level, carry, extraItem, diff, dust, slotDef } = view;
      weather = (
        <>
          <section className="hero">
            <div className="hero-top">
              <div>
                <Paragraph.Text typography="t7" color="var(--hero-sub)">
                  지금
                </Paragraph.Text>
                <strong className="now-temp">{deg(cur.temp)}</strong>
                <span className="now-feel">{`체감 ${deg(cur.feel)}`}</span>
              </div>
              <img className="sky" src={artUri(skyKind({ rain: cur.rain, temp: cur.temp, hour: now.getHours() }))} alt="" />
            </div>
            <ul className="stats">
              <li>
                <small>최고/최저</small>
                <b>{range ? `${deg(range.max)} / ${deg(range.min)}` : '-'}</b>
              </li>
              <li>
                <small>강수확률</small>
                <b>{`${cur.rain}%`}</b>
              </li>
              <li>
                <small>바람</small>
                <b>{`${cur.wind}m/s`}</b>
              </li>
              <li>
                <small>미세먼지</small>
                <b className={`dust-${dust}`}>{DUST_LABEL[dust]}</b>
              </li>
            </ul>
          </section>

          <div className="pad slots">
            <SegmentedControl size="large" value={slot} onChange={(v) => (haptic('tickWeak'), setSlot(v as SlotId))}>
              {SLOTS.map((x) => (
                <SegmentedControl.Item key={x.id} value={x.id}>
                  {x.label}
                </SegmentedControl.Item>
              ))}
            </SegmentedControl>
          </div>

          <section className="card outfit" aria-label="오늘의 옷차림">
            <div className="outfit-head">
              <div>
                <Paragraph.Text typography="t7" color="var(--sub)">{`${slotDef.label} ${slotDef.range} · 체감 ${deg(s.feel)}${offset ? ` → 내 기준 ${eff}°` : ''}`}</Paragraph.Text>
                <h2 className="outfit-title">{level.title}</h2>
              </div>
              {diff !== null && (
                <span className="nowrap"><Badge size="small" variant="weak" color={diff < 0 ? 'blue' : diff > 0 ? 'red' : 'elephant'}>
                  {diffText(diff)}
                </Badge></span>
              )}
            </div>
            <ul className="tiles">
              <Tile label="겉옷" kind={level.outer?.kind ?? 'hanger'} name={level.outer?.name ?? '필요 없어요'} empty={!level.outer} />
              <Tile label="상의" kind={level.top.kind} name={level.top.name} />
              <Tile label="하의" kind={level.bottom.kind} name={level.bottom.name} />
              <Tile label="소품" kind={extraItem?.kind ?? 'hanger'} name={extraItem?.name ?? '없어도 돼요'} empty={!extraItem} />
            </ul>
            <p className="one-line">{level.line}</p>
            <div className="carry" aria-label="챙길 것">
              <span className="carry-label">챙길 것</span>
              {carry.length ? (
                carry.map((c) => (
                  <span key={c.id} className={`chip chip-${c.id}`}>
                    <img src={artUri(c.kind)} alt="" />
                    {c.label}
                  </span>
                ))
              ) : (
                <span className="chip none">따로 없어요</span>
              )}
            </div>
          </section>

          <div className="actions">
            <Button display="block" size="xlarge" onClick={share} loading={busy}>
              오늘 옷차림 공유하기
            </Button>
          </div>
          <p className="note" role="status">
            {status}
          </p>
          {shareImg && <img className="shot" src={shareImg} alt="공유용 오늘의 옷차림 카드 이미지" />}

          <section className="card feel" aria-label="오늘 옷 어땠어요">
            <h2>오늘 옷 어땠어요?</h2>
            <Paragraph.Text typography="t7" color="var(--sub)">
              {todayFeel ? `'${FEELS.find((f) => f.id === todayFeel)!.label}'로 기록했어요. 내일 추천에 반영돼요. (학습 보정 ${offsetText(learned)})` : '눌러 두면 다음 추천이 내 몸에 맞춰져요.'}
            </Paragraph.Text>
            <div className="row3">
              {FEELS.map((f) => (
                <Button key={f.id} size="medium" display="block" variant={todayFeel === f.id ? 'fill' : 'weak'} color={todayFeel === f.id ? 'primary' : 'dark'} aria-pressed={todayFeel === f.id} onClick={() => pickFeel(f.id)}>
                  {f.label}
                </Button>
              ))}
            </div>
          </section>
        </>
      );
    }

    body = (
      <div className="page home">
        <div className="head head-row">
          <div>
            <Paragraph.Text typography="t6" color="var(--sub)">
              {prettyDay(today)}
            </Paragraph.Text>
            <h1>{place ? `${shortName(place)} 오늘 뭐 입지` : '오늘 뭐 입지'}</h1>
          </div>
          {place && (
            <Button size="small" variant="weak" onClick={() => go('place')}>
              동네 바꾸기
            </Button>
          )}
        </div>

        {weather}

        <section className="card streak" aria-label="연속 확인 도장">
          <div className="streak-top">
            <div className="streak-num">
              <Paragraph.Text typography="t7" color="var(--sub2)">
                연속 확인
              </Paragraph.Text>
              <strong className="big-num">{`${st}일`}</strong>
            </div>
            <Badge size="small" variant={badge ? 'fill' : 'weak'} color={badge ? 'yellow' : 'elephant'}>
              {badge ? '🏅 7일 연속 배지' : '7일 연속이면 배지'}
            </Badge>
          </div>
          <ol className="stamps" aria-label="최근 7일 확인 도장">
            {week.map((w) => {
              const [y, m, dd] = w.day.split('-').map(Number);
              const isToday = w.day === today;
              return (
                <li key={w.day} className={`${w.done ? 'done' : ''} ${isToday ? 'today' : ''}`}>
                  <span className="stamp" aria-label={w.done ? '확인' : '빈 칸'}>
                    {w.done ? '✓' : ''}
                  </span>
                  <small>{isToday ? '오늘' : WEEK[new Date(y, m - 1, dd).getDay()]}</small>
                </li>
              );
            })}
          </ol>
        </section>

        <ul className="list">
          <ListRow
            onClick={() => go('body')}
            right={<span className="chev" aria-hidden>›</span>}
            left={<span className="row-emoji">🧣</span>}
            contents={<ListRow.Texts type="2RowTypeA" top="내 체질 설정" bottom={`${BODIES.find((b) => b.id === data.body)!.label} · ${offsetText(offset)}`} />}
          />
          <ListRow onClick={() => go('place')} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">📍</span>} contents={<ListRow.Texts type="2RowTypeA" top="동네 바꾸기" bottom={place ? place.name : '아직 고르지 않았어요'} />} />
          <ListRow onClick={() => (setIntroStep(0), go('intro'))} right={<span className="chev" aria-hidden>›</span>} left={<span className="row-emoji">💡</span>} contents={<ListRow.Texts type="1RowTypeA" top="사용 방법 다시 보기" />} />
        </ul>
        {foot}
      </div>
    );
  }

  return <ColorSchemeArea theme={dark ? 'dark' : 'light'}>{body}</ColorSchemeArea>;
}
