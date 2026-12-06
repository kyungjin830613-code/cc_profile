import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BottomSheet, Button, ColorSchemeArea, SegmentedControl, TextField, useAppearance } from '@toss/tds-mobile';
import { focusYear, itemsFor, phaseLine, phaseOf, progress, progressLine, rulesOutdated, toggle, RULE_YEAR, type Tool } from './lib/checklist';
import { kstDay, msToMidnight } from './lib/dates';
import { digitsOnly, parseWon, withCommas, won, wonKo } from './lib/money';
import { EXAMPLE, checkInputs, compare, looksLikeYear, sameTaxLine, settleWord, type BaseMode } from './lib/withholding';
import { CARD_EXAMPLE, cardBar, cardResult } from './lib/card';
import { BACKUP_KEY, STORE_KEY, emptyData, restore, serialize, type Data } from './lib/store';
import { cardTexts, drawShareCard, shareMessage } from './lib/shareCard';
import { useBackNav } from './lib/backNav';
import { appLink, haptic, inToss, loadItem, saveItem, shareCard } from './lib/toss';
import { CalendarArt, CardIcon, CheckMark, Ring, ScaleIcon } from './Art';

type Screen = 'home' | 'wh' | 'card' | 'share';
type Sheet = null | 'reset' | 'about';
type Toast = { msg: string; undo?: Data };

export const DISCLAIMER = '참고용 · 정확한 금액은 회사·국세청 안내 확인';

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
    // 입력칸에 커서가 있을 때의 강조색(토스 파랑)을 앱 초록으로
    // (위 이름표의 파랑은 TDS 안에 고정된 색이라 그대로 둔다)
    const accent = dark ? '#5fcfa5' : '#0d7353';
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

function Chev() {
  return <span className="chev-r" aria-hidden="true" />;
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

/** 금액 입력칸: 숫자만 받고 쉼표를 찍어 보여 준다. 아래에 '98만 7,500원'처럼 읽기 쉬운 금액 */
function WonField({ label, value, onChange, placeholder, error }: { label: string; value: string; onChange: (digits: string) => void; placeholder: string; error?: boolean }) {
  const n = parseWon(value);
  return (
    <>
      <TextField
        variant="box"
        label={label}
        labelOption="sustain"
        inputMode="numeric"
        value={withCommas(value)}
        placeholder={placeholder}
        aria-invalid={error || undefined}
        onChange={(e) => onChange(digitsOnly(e.target.value))}
      />
      <p className="amount-ko" aria-hidden="true">
        {n !== null && n >= 10_000 ? wonKo(n) : ''}
      </p>
    </>
  );
}

function Main({ dark }: { dark: boolean }) {
  const [data, setData] = useState<Data>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [stack, setStack] = useState<Screen[]>(['home']);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [open, setOpen] = useState<string>('');
  const [shareImg, setShareImg] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [busy, setBusy] = useState(false);
  const today = kstDay(now);
  const screen = stack[stack.length - 1];
  const year = focusYear(today);
  const items = itemsFor(year);
  const checked = data.checks[String(year)] ?? [];
  const prog = progress(checked, items);
  const phase = phaseOf(today);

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

  // 자정이 지나면 남은 날·연도를 새로 계산(켜 둔 채로 있어도, 앱으로 돌아와도)
  useEffect(() => {
    const tick = () => setNow(Date.now());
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
    const t = window.setTimeout(() => setToast(null), 3800);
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

  // ── 체크 ──
  const onCheck = (id: string) => {
    const was = checked.includes(id);
    const next = toggle(checked, id, items);
    setData((d) => ({ ...d, checks: { ...d.checks, [String(year)]: next } }));
    const p = progress(next, items);
    if (!was && p.done === p.total) {
      haptic('success');
      setToast({ msg: `${p.total}개 모두 확인했어요. 준비도 카드를 만들어 봐요` });
    } else haptic('tickWeak');
  };
  const reset = () => {
    const before = data;
    setData((d) => ({ ...d, checks: { ...d.checks, [String(year)]: [] } }));
    setSheet(null);
    setToast({ msg: '체크를 모두 지웠어요', undo: before });
  };
  const undo = () => {
    if (toast?.undo) {
      haptic('tickWeak');
      setData(toast.undo);
    }
    setToast(null);
  };

  // ── 원천징수 비교 ──
  const wh = data.wh;
  const setWh = (p: Partial<Data['wh']>) => setData((d) => ({ ...d, wh: { ...d.wh, ...p } }));
  const decided = parseWon(wh.decided);
  const base = parseWon(wh.base);
  const whCheck = checkInputs(decided, base, wh.mode);
  const whRows = whCheck.ok ? compare(whCheck.decided, whCheck.base) : null;
  const whIsExample = wh.decided === String(EXAMPLE.decided) && wh.base === String(EXAMPLE.base) && wh.mode === EXAMPLE.mode;
  const whTouched = !!(wh.decided || wh.base);
  const fillWhExample = () => {
    haptic('tickWeak');
    setWh({ decided: String(EXAMPLE.decided), base: String(EXAMPLE.base), mode: EXAMPLE.mode });
  };

  // ── 카드 25% ──
  const cd = data.card;
  const setCard = (p: Partial<Data['card']>) => setData((d) => ({ ...d, card: { ...d.card, ...p } }));
  const salary = parseWon(cd.salary);
  const spent = parseWon(cd.spent);
  const cr = salary ? cardResult(salary, spent) : null;
  const cardIsExample = cd.salary === String(CARD_EXAMPLE.salary) && cd.spent === String(CARD_EXAMPLE.spent);
  const fillCardExample = () => {
    haptic('tickWeak');
    setCard({ salary: String(CARD_EXAMPLE.salary), spent: String(CARD_EXAMPLE.spent) });
  };

  // ── 공유 ──
  const line = progressLine(prog.done, prog.total);
  // checked는 렌더마다 새 배열이라 글로 바꿔 비교한다
  const checkedKey = checked.join(',');
  useEffect(() => {
    if (screen !== 'share') return;
    let alive = true;
    const t = window.setTimeout(() => {
      try {
        const url = drawShareCard(cardTexts(year, items, checkedKey ? checkedKey.split(',') : [], line), prog.ratio);
        if (alive) setShareImg(url);
      } catch {
        if (alive) setShareNote('카드를 만들지 못했어요. 잠시 뒤 다시 해 주세요.');
      }
    }, 40);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [screen, year, items, checkedKey, line, prog.ratio]);
  const openShare = () => {
    setShareImg('');
    setShareNote('');
    go('share');
  };
  const doShare = async () => {
    if (!shareImg || busy) return;
    setBusy(true);
    const link = await appLink();
    const r = await shareCard(shareImg, `yeonmal-check-${year}.png`, shareMessage(year, prog.done, prog.total, link));
    setBusy(false);
    if (r !== 'cancelled') haptic('success');
    setShareNote(
      {
        'saved-shared': '카드를 사진첩에 저장하고 공유창을 열었어요',
        saved: '카드를 사진첩에 저장했어요',
        'web-shared': '공유했어요',
        copied: '글을 복사했어요. 카드는 길게 눌러 저장해요',
        'show-image': '카드를 길게 눌러 저장해요',
        cancelled: '',
      }[r],
    );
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

  const disclaimer = <p className="disclaimer">{DISCLAIMER}</p>;
  const toolLabel: Record<Tool, string> = { wh: '80·100·120% 비교해 보기', card: '내 25% 문턱 계산하기' };

  const sheets = (
    <>
      <BottomSheet open={sheet === 'reset'} onClose={() => setSheet(null)} header={<BottomSheet.Header>체크를 모두 지울까요?</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={reset}>모두 지우기</BottomSheet.CTA>}>
        {sheet === 'reset' && (
          <div className="sheet">
            <p>{year}년 몫 체크 {prog.done}개를 지워요. 계산기에 넣은 숫자는 그대로 둬요. 지운 뒤 '되돌리기'로 되살릴 수 있어요.</p>
          </div>
        )}
      </BottomSheet>
      <BottomSheet open={sheet === 'about'} onClose={() => setSheet(null)} header={<BottomSheet.Header>이 앱의 기준과 출처</BottomSheet.Header>} cta={<BottomSheet.CTA onClick={() => setSheet(null)}>확인</BottomSheet.CTA>}>
        {sheet === 'about' && (
          <div className="sheet" style={{ display: 'grid', gap: 12 }}>
            <p>
              {RULE_YEAR}년에 번 소득({RULE_YEAR + 1}년 1~2월 회사 연말정산) 기준이에요. 세무 상담이 아니라 스스로 확인하는 체크리스트이고, 세금을 대신 계산하지 않아요.
            </p>
            <p>규칙과 숫자는 아래 자료 가운데 두 곳 이상에서 같은 내용을 확인한 것만 넣었어요. 내년부터 바뀌는 내용은 넣지 않았어요.</p>
            <ul className="src-list">
              <li>국세청 연말정산 미리보기 안내(대한민국 정책브리핑)</li>
              <li>국세청 원천징수의무자 신고 안내, 국세청 월세 세액공제 안내</li>
              <li>법제처 국가법령정보센터(소득세법·조세특례제한법)</li>
              <li>세정일보·경향신문·SBS Biz·택스워치 등 보도</li>
            </ul>
            <p>입력한 숫자와 체크는 이 기기에만 저장돼요. 서버로 보내지 않아요.</p>
          </div>
        )}
      </BottomSheet>
    </>
  );

  // ── 화면: 원천징수 비교 ──
  if (screen === 'wh') {
    const maxBar = whRows ? Math.max(whCheck.ok ? whCheck.decided : 0, ...whRows.map((r) => r.prepaid), 1) : 1;
    // 두 칸을 다 채웠을 때만 오류를 보인다(첫 칸을 치는 동안 빨간 글씨가 뜨지 않게)
    const errField = wh.decided && wh.base && !whCheck.ok ? whCheck.field : null;
    return (
      <div className="app page">
        <Bar title="80·100·120% 비교" onBack={back} />
        <p className="lead">
          회사가 매달 떼는 세금은 <b>미리 내는 돈</b>이에요. 1년이 끝나면 <b>진짜 세금(결정세액)</b>과 맞춰 보고 남으면 돌려주고, 모자라면 더 걷어요.
        </p>
        <section className="card form" aria-label="숫자 넣기">
          <SegmentedControl value={wh.mode} onChange={(v) => setWh({ mode: v as BaseMode })}>
            <SegmentedControl.Item value="month">매달 금액으로</SegmentedControl.Item>
            <SegmentedControl.Item value="year">1년 합계로</SegmentedControl.Item>
          </SegmentedControl>
          <WonField label="1년 진짜 세금(결정세액, 원)" value={wh.decided} placeholder="예: 3,387,500" error={errField === 'decided'} onChange={(v) => setWh({ decided: v })} />
          <WonField
            label={wh.mode === 'month' ? '100%일 때 매달 떼는 소득세(원)' : '100%일 때 1년 동안 미리 낸 소득세(원)'}
            value={wh.base}
            placeholder={wh.mode === 'month' ? '예: 250,000' : '예: 3,000,000'}
            error={errField === 'base'}
            onChange={(v) => setWh({ base: v })}
          />
          <p className="hint">
            결정세액은 작년 원천징수영수증이나 홈택스 미리보기의 예상값을 넣어요. 매달 떼는 세금은 월급명세서의 '소득세'(지방소득세 빼고)예요. 이미 80%를 골랐다면 명세서 금액 ÷ 0.8이 100% 금액이에요.
          </p>
          {errField && (
            <p className="error" role="alert">
              {!whCheck.ok && whCheck.error}
            </p>
          )}
          {whCheck.ok && looksLikeYear(whCheck.decided, base ?? 0, wh.mode) && <p className="hint">매달 떼는 세금이 1년 세금보다 커요. 1년 합계를 넣었다면 위에서 '1년 합계로'를 골라 주세요.</p>}
          <div className="ex-row">
            <button type="button" className="chip-btn" onClick={fillWhExample}>
              가상 예시 넣기
            </button>
            {whTouched && (
              <button type="button" className="chip-btn" onClick={() => setWh({ decided: '', base: '' })}>
                지우기
              </button>
            )}
            {whIsExample && <span className="ex-tag">가상 예시</span>}
          </div>
        </section>

        {whRows && whCheck.ok ? (
          <>
            <p className="same" role="status">
              {whIsExample && <b>가상 예시 · </b>}
              {sameTaxLine(whCheck.decided, wonKo)}
            </p>
            {whRows.map((r) => (
              <section key={r.rate} className={`card rate ${r.rate === 100 ? 'mine' : ''}`} aria-label={`${r.rate}% 결과`}>
                <div className="rate-head">
                  <h3>{r.rate}%</h3>
                  {r.rate === 100 && <span className="tag">고르지 않으면</span>}
                  <span className="per">매달 {won(r.monthly)}</span>
                </div>
                <div className="rbar" aria-hidden="true">
                  <div className="fill" style={{ width: `${(r.prepaid / maxBar) * 100}%` }} />
                  <div className="mark" style={{ left: `${(whCheck.decided / maxBar) * 100}%` }} />
                </div>
                <dl className="kv">
                  <dt>1년 동안 미리 낸 돈</dt>
                  <dd>{won(r.prepaid)}</dd>
                  <dt>1년 진짜 세금</dt>
                  <dd>{won(whCheck.decided)}</dd>
                </dl>
                <p className={`settle ${r.kind}`}>
                  2월 정산: {r.kind === 'even' ? settleWord(r) : `${wonKo(Math.abs(r.settle))} ${settleWord(r)}`}
                </p>
                {r.rate !== 100 && r.monthlyVs100 !== 0 && (
                  <p className="hint">
                    100%보다 매달 월급이 {wonKo(Math.abs(r.monthlyVs100))} {r.monthlyVs100 > 0 ? '많아요' : '적어요'}.
                  </p>
                )}
                {r.canSplit && <p className="hint">더 낼 세금이 10만 원을 넘어서 1월 공제신고서에 분납을 표시하면 2~4월에 나눠 낼 수 있어요.</p>}
              </section>
            ))}
            <div className="rbar-legend pad-x" aria-hidden="true">
              <span>
                <i />
                미리 낸 돈
              </span>
              <span>
                <i className="line" /> 진짜 세금
              </span>
            </div>
          </>
        ) : (
          <p className="lead" style={{ textAlign: 'center' }}>
            두 숫자를 넣으면 80·100·120%를 나란히 비교해요.
          </p>
        )}
        <ul className="notes">
          <li>지방소득세는 빼고 소득세만 비교해요.</li>
          <li>중간에 입사·퇴사했거나 비율을 바꿨거나 상여가 있으면 실제와 달라요. 원 단위 끝수 처리로 몇 원 차이가 날 수 있어요.</li>
          <li>비율은 회사에 원천징수세액 조정신청서를 내서 바꿔요. 언제부터 적용되는지는 회사 급여 담당에게 확인해요.</li>
        </ul>
        {disclaimer}
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 화면: 카드 25% ──
  if (screen === 'card') {
    const bar = cr && cr.k !== 'none' && spent !== null ? cardBar(cr.threshold, spent) : null;
    return (
      <div className="app page">
        <Bar title="카드 25% 문턱" onBack={back} />
        <p className="lead">
          카드 소득공제는 1년 카드 사용액이 <b>총급여의 25%를 넘은 부분</b>부터 시작해요. 내 문턱이 얼마인지 알아봐요.
        </p>
        <section className="card form" aria-label="숫자 넣기">
          <WonField label="총급여(원)" value={cd.salary} placeholder="예: 50,000,000" onChange={(v) => setCard({ salary: v })} />
          <p className="hint">연봉에서 식대 같은 비과세 수당을 뺀 금액이에요. 원천징수영수증의 '총급여'를 봐도 돼요.</p>
          <WonField label="올해 카드·현금영수증 사용액(선택, 원)" value={cd.spent} placeholder="예: 20,000,000" onChange={(v) => setCard({ spent: v })} />
          <p className="hint">홈택스 미리보기에서 1~9월 사용액을 볼 수 있어요. 10~12월은 예상으로 더해요.</p>
          <div className="ex-row">
            <button type="button" className="chip-btn" onClick={fillCardExample}>
              가상 예시 넣기
            </button>
            {(cd.salary || cd.spent) && (
              <button type="button" className="chip-btn" onClick={() => setCard({ salary: '', spent: '' })}>
                지우기
              </button>
            )}
            {cardIsExample && <span className="ex-tag">가상 예시</span>}
          </div>
        </section>
        {cr ? (
          <section className="card threshold" role="status" aria-label="문턱 결과">
            <p className="k">{cardIsExample ? '가상 예시 · 25% 문턱' : '내 25% 문턱'}</p>
            <p className="big">{wonKo(cr.threshold)}</p>
            <p className="s">총급여 {won(salary ?? 0)}의 25%</p>
            {bar && spent !== null && (
              <div style={{ width: '100%' }}>
                <div className="cbar" aria-hidden="true">
                  <div className="fill" style={{ width: `${Math.min(bar.fill, bar.mark) * 100}%` }} />
                  {bar.fill > bar.mark && <div className="over" style={{ left: `${bar.mark * 100}%`, width: `${(bar.fill - bar.mark) * 100}%` }} />}
                  <div className="mark" style={{ left: `${bar.mark * 100}%` }}>
                    <span>25%</span>
                  </div>
                </div>
              </div>
            )}
            {cr.k === 'over' && (
              <p className="settle refund" style={{ width: '100%' }}>
                문턱을 {wonKo(cr.over)} 넘었어요. 넘은 부분이 공제 대상이에요.
              </p>
            )}
            {cr.k === 'below' && (
              <p className="settle even" style={{ width: '100%' }}>
                {cr.left === 0 ? '딱 문턱이에요. 지금부터 쓰는 돈이 공제 대상이에요.' : `문턱까지 ${wonKo(cr.left)} 남았어요. 문턱 아래는 공제되지 않아요.`}
              </p>
            )}
          </section>
        ) : (
          <p className="lead" style={{ textAlign: 'center' }}>
            총급여를 넣으면 문턱 금액이 나와요.
          </p>
        )}
        <ul className="notes">
          <li>문턱을 넘은 부분의 공제율은 신용카드 15%, 체크카드·현금영수증 30%예요. 문턱을 넘긴 뒤에는 체크카드·현금영수증이 유리해요.</li>
          <li>공제 한도가 있고, 세금이나 보험료처럼 사용액에 안 들어가는 결제도 있어요. 정확한 공제액은 홈택스 미리보기로 확인해요.</li>
          <li>이 계산기는 문턱만 알려 주고 공제 금액은 계산하지 않아요.</li>
        </ul>
        {disclaimer}
        {sheets}
        {toastEl}
      </div>
    );
  }

  // ── 화면: 공유 ──
  if (screen === 'share') {
    return (
      <div className="app page">
        <Bar title="준비도 카드" onBack={back} />
        <div className="shot-wrap">
          {shareImg ? <img className="shot" src={shareImg} alt={`나의 연말정산 준비도 ${prog.total}개 중 ${prog.done}개 카드`} /> : <div className="shot ph" aria-label="카드를 만드는 중" />}
        </div>
        <p className="note-line" role="status">
          {shareNote}
        </p>
        <div className="cta">
          <Button display="block" size="xlarge" disabled={!shareImg || busy} onClick={doShare}>
            {inToss() ? '사진첩에 저장하고 공유하기' : '공유하기'}
          </Button>
        </div>
        <p className="hint pad-x" style={{ textAlign: 'center' }}>
          카드에는 체크 개수와 항목 이름만 들어가요. 금액은 넣지 않아요.
        </p>
        {disclaimer}
        {toastEl}
      </div>
    );
  }

  // ── 화면: 홈 ──
  return (
    <div className="app page">
      <header className="top">
        <h1>연말정산 12월 체크</h1>
        <span className="year-pill">{year}년 몫</span>
      </header>
      {rulesOutdated(year) && (
        <p className="notice" role="note">
          {year}년 몫은 이 앱이 확인한 기준({RULE_YEAR}년 몫)과 다를 수 있어요. 숫자는 국세청 안내로 꼭 확인해 주세요.
        </p>
      )}
      <section className="card hero" aria-label="준비도">
        <Ring done={prog.done} total={prog.total} />
        <div>
          <p className="hero-kicker">{phaseLine(phase)}</p>
          <p className="hero-line">{line}</p>
        </div>
      </section>

      <h2 className="sec-head">
        12월 안에 할 일 <span>{prog.done}/{prog.total}</span>
      </h2>
      <ul className="items">
        {items.map((it) => {
          const on = checked.includes(it.id);
          const isOpen = open === it.id;
          return (
            <li key={it.id} className={`card item ${on ? 'on' : ''}`}>
              <div className="item-top">
                <button type="button" className="check" role="checkbox" aria-checked={on} aria-label={`${it.title} 확인했어요`} onClick={() => onCheck(it.id)}>
                  <i>
                    <CheckMark />
                  </i>
                </button>
                <button type="button" className="item-main" aria-expanded={isOpen} aria-controls={`why-${it.id}`} onClick={() => setOpen(isOpen ? '' : it.id)}>
                  <span className="item-title">{it.title}</span>
                  <span className="why-pill">
                    왜? <i />
                  </span>
                  <span className="item-what">{it.what}</span>
                </button>
              </div>
              {isOpen && (
                <div className="why" id={`why-${it.id}`}>
                  {it.why.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                  {it.tool && (
                    <Button size="large" variant="weak" className="weak-btn" onClick={() => go(it.tool!)}>
                      {toolLabel[it.tool]}
                    </Button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <h2 className="sec-head">계산해 보기</h2>
      <div className="tools">
        <button type="button" className="tool" onClick={() => go('wh')}>
          <ScaleIcon />
          <span className="tool-text">
            <b>원천징수 80·100·120% 비교</b>
            <span>비율마다 2월에 돌려받을지, 더 낼지</span>
          </span>
          <Chev />
        </button>
        <button type="button" className="tool" onClick={() => go('card')}>
          <CardIcon />
          <span className="tool-text">
            <b>카드 25% 문턱 계산</b>
            <span>총급여를 넣으면 공제가 시작되는 금액</span>
          </span>
          <Chev />
        </button>
      </div>

      <section className="card hero" style={{ gridTemplateColumns: 'auto 1fr' }} aria-label="준비도 카드">
        <CalendarArt size={64} />
        <div style={{ display: 'grid', gap: 8 }}>
          <p className="hero-line" style={{ fontSize: '0.9375rem' }}>
            준비도 {prog.done}/{prog.total}, 카드로 저장해 둬요
          </p>
          <Button size="large" onClick={openShare}>
            준비도 카드 만들기
          </Button>
        </div>
      </section>

      <div className="links">
        <button type="button" className="text-btn" onClick={() => setSheet('about')}>
          기준과 출처
        </button>
        {prog.done > 0 && (
          <button type="button" className="text-btn danger" onClick={() => setSheet('reset')}>
            체크 모두 지우기
          </button>
        )}
      </div>
      {disclaimer}
      {sheets}
      {toastEl}
    </div>
  );
}
