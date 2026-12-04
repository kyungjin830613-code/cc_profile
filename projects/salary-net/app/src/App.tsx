import { useEffect, useMemo, useState } from 'react';
import { Button, SegmentedControl, Switch, TextField, useAppearance } from '@toss/tds-mobile';
import { RATES, defaultYear, type RateYear } from './lib/rates';
import {
  MAX_FAMILY,
  TABLE_SALARIES,
  calculate,
  formatAmount,
  manwon,
  nearestRow,
  parseAmount,
  salaryTable,
  segments,
  shareMessage,
  won,
  type Input,
} from './lib/salary';
import { appLink, haptic, inToss, loadItem, saveItem, shareText } from './lib/toss';
import { useBackNav } from './lib/backNav';
import { DEFAULT, STORE_KEY, restore, type Saved } from './lib/store';

type Screen = 'calc' | 'table';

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

const pct = (rate: number, digits = 3) => `${Number((rate * 100).toFixed(digits))}%`;

function Stepper({ label, help, value, min, max, onChange }: { label: string; help: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const go = (d: number) => {
    const v = Math.min(max, Math.max(min, value + d));
    if (v !== value) {
      haptic('tickWeak');
      onChange(v);
    }
  };
  return (
    <div className="step-row">
      <div className="step-text">
        <span className="step-label">{label}</span>
        <span className="step-help">{help}</span>
      </div>
      <div className="stepper" role="group" aria-label={label}>
        <Button size="small" variant="weak" color="dark" aria-label={`${label} 줄이기`} disabled={value <= min} onClick={() => go(-1)}>
          −
        </Button>
        <b aria-live="polite">{value}명</b>
        <Button size="small" variant="weak" color="dark" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => go(1)}>
          +
        </Button>
      </div>
    </div>
  );
}

export default function App() {
  const dark = useDark();
  const [s, setS] = useState<Saved>(DEFAULT);
  const [loaded, setLoaded] = useState(false);
  const [year, setYear] = useState<RateYear>(() => defaultYear());
  const [screen, setScreen] = useState<Screen>('calc');
  const [status, setStatus] = useState('');

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => {
    loadItem(STORE_KEY).then((raw) => {
      setS(restore(raw));
      setLoaded(true);
    });
  }, []);
  useEffect(() => {
    if (loaded) saveItem(STORE_KEY, JSON.stringify(s));
  }, [s, loaded]);
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(''), 2500);
    return () => clearTimeout(t);
  }, [status]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  useBackNav(screen !== 'calc', () => {
    setScreen('calc');
    return false;
  });

  const set = <K extends keyof Saved>(k: K, v: Saved[K]) => setS((d) => ({ ...d, [k]: v }));
  const input: Input = { ...s, year };
  const r = useMemo(() => calculate({ ...s, year }), [s, year]);
  const rates = RATES[year];
  const has = s.amount > 0;
  const segs = segments(r);
  const annualForTable = s.mode === 'year' ? s.amount : s.amount * 12;
  const rows = useMemo(() => (screen === 'table' ? salaryTable({ nonTaxable: s.nonTaxable, family: s.family, children: s.children, year, severanceIncluded: false }) : []), [screen, s.nonTaxable, s.family, s.children, year]);
  const near = has ? nearestRow(TABLE_SALARIES, annualForTable) : -1;

  const share = async () => {
    const res = await shareText(`${shareMessage(input, r)}\n내 실수령액도 계산해 보기: ${await appLink()}`);
    setStatus(res === 'shared' ? '' : res === 'copied' ? '결과 문구를 복사했어요.' : '공유하지 못했어요. 잠시 후 다시 해 주세요.');
  };

  const chip = (on: boolean) => ({ size: 'small' as const, variant: on ? ('fill' as const) : ('weak' as const), color: on ? ('primary' as const) : ('dark' as const) });
  const add = (d: number) => {
    haptic('tickWeak');
    set('amount', Math.min(9_999_999_999, s.amount + d));
  };

  const disclaimer = (
    <div className="disclaimer" role="note">
      <p>
        <b>참고용 계산이에요.</b> 회사 급여명세서와 다를 수 있어요. 상여·수당·회사별 공제(사우회비 등)와 원천징수 비율(80·120%) 선택은 넣지 않았어요.
      </p>
      <p>
        {rates.label} 요율 · 근로소득 간이세액표(2026년 3월 개정) 기준. 실제와 다를 수 있어요.
      </p>
      {rates.notes.map((n) => (
        <p key={n}>{n}</p>
      ))}
      <p>입력한 값은 이 기기에만 저장돼요. 서버로 보내지 않아요.</p>
    </div>
  );

  if (screen === 'table') {
    return (
      <div className="app">
        <div className="page">
          <div className="head">
            <h1>연봉별 실수령액 표</h1>
            <p className="sub">
              가족 {s.family}명{s.children ? `(자녀 ${s.children}명)` : ''} · 비과세 월 {manwon(s.nonTaxable)} · {rates.label}
            </p>
            <p className="sub">퇴직금 별도 연봉을 12달로 나눈 월급 기준이에요.</p>
          </div>
          <div className="table-card">
            <table className="sal-table">
              <thead>
                <tr>
                  <th scope="col">연봉</th>
                  <th scope="col">월 세전</th>
                  <th scope="col">공제</th>
                  <th scope="col">월 실수령</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, k) => (
                  <tr key={row.annual} className={k === near ? 'near' : undefined} aria-current={k === near ? 'true' : undefined}>
                    <th scope="row">{manwon(row.annual).replace('원', '')}</th>
                    <td>{Math.floor(row.monthly / 10_000).toLocaleString('ko-KR')}만</td>
                    <td className="minus">{Math.round(row.deductions / 10_000).toLocaleString('ko-KR')}만</td>
                    <td className="net">{won(row.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {near >= 0 && <p className="note">파란 줄이 입력한 연봉({manwon(annualForTable)})과 가장 가까운 줄이에요.</p>}
          <div className="actions">
            <Button display="block" size="large" variant="weak" onClick={() => setScreen('calc')}>
              계산기로 돌아가기
            </Button>
          </div>
          {disclaimer}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="page">
        <div className="head">
          <h1>월급 실수령액 계산기</h1>
          <p className="sub">4대보험과 세금을 빼고 통장에 들어오는 돈을 계산해요</p>
        </div>

        <section className="card" aria-label="급여 입력">
          <SegmentedControl value={s.mode} onChange={(v: string) => set('mode', v === 'month' ? 'month' : 'year')}>
            <SegmentedControl.Item value="year">연봉으로</SegmentedControl.Item>
            <SegmentedControl.Item value="month">월급으로</SegmentedControl.Item>
          </SegmentedControl>
          <div className="tf">
            <TextField
              variant="box"
              label={s.mode === 'year' ? '세전 연봉' : '세전 월급'}
              labelOption="sustain"
              suffix="원"
              inputMode="numeric"
              placeholder={s.mode === 'year' ? '예: 40,000,000' : '예: 3,000,000'}
              autoComplete="off"
              value={formatAmount(s.amount)}
              help={has ? `${manwon(s.amount)}${s.mode === 'year' ? ` · 월 ${manwon(r.gross)}` : ''}` : '비과세(식대 등)를 포함한 금액을 넣어 주세요'}
              onChange={(e) => set('amount', parseAmount(e.target.value))}
            />
          </div>
          <div className="chips">
            {(s.mode === 'year' ? [1_000_000, 10_000_000] : [100_000, 1_000_000]).map((d) => (
              <Button key={d} {...chip(false)} onClick={() => add(d)}>
                +{manwon(d).replace('원', '')}
              </Button>
            ))}
            {has && (
              <Button {...chip(false)} onClick={() => set('amount', 0)}>
                지우기
              </Button>
            )}
          </div>
          {s.mode === 'year' && (
            <label className="switch-row">
              <span>
                퇴직금이 연봉에 들어 있어요
                <small>켜면 연봉을 13으로 나눠 월급을 계산해요</small>
              </span>
              <Switch checked={s.severanceIncluded} onChange={(_e, c) => set('severanceIncluded', c)} aria-label="퇴직금 포함 연봉" />
            </label>
          )}
          <div className="tf">
            <TextField
              variant="box"
              label="비과세 금액(월)"
              labelOption="sustain"
              suffix="원"
              inputMode="numeric"
              placeholder="0"
              autoComplete="off"
              value={formatAmount(s.nonTaxable)}
              help="식대는 월 20만 원까지 비과세예요. 모르면 20만 원 그대로 두세요."
              onChange={(e) => set('nonTaxable', parseAmount(e.target.value))}
            />
          </div>
          <Stepper label="부양가족 수" help="본인 포함" value={s.family} min={1} max={MAX_FAMILY} onChange={(v) => setS((d) => ({ ...d, family: v, children: Math.min(d.children, v - 1) }))} />
          <Stepper label="8~20세 자녀 수" help="부양가족 수 안에 포함" value={s.children} min={0} max={s.family - 1} onChange={(v) => set('children', v)} />
          {s.family === 1 && <p className="hint">자녀를 넣으려면 부양가족 수를 먼저 늘려 주세요.</p>}
          <div className="year-row">
            <div className="step-text">
              <span className="step-label">요율 기준</span>
              <span className="step-help">{year === 2027 ? '2027년 1월부터 국민연금 10%' : '2026년 국민연금 9.5%'}</span>
            </div>
            <SegmentedControl size="small" value={String(year)} onChange={(v: string) => setYear(v === '2027' ? 2027 : 2026)}>
              <SegmentedControl.Item value="2026">2026년</SegmentedControl.Item>
              <SegmentedControl.Item value="2027">2027년</SegmentedControl.Item>
            </SegmentedControl>
          </div>
        </section>

        {!has ? (
          <div className="empty" role="status">
            <div className="empty-art" aria-hidden="true">
              <svg viewBox="0 0 96 72" width="96" height="72">
                <rect x="6" y="14" width="84" height="52" rx="10" fill="var(--env)" />
                <path d="M6 24 L48 46 L90 24" fill="none" stroke="var(--env-line)" strokeWidth="4" strokeLinejoin="round" />
                <circle cx="48" cy="12" r="10" fill="var(--coin)" />
                <path d="M44 12h8M48 8v8" stroke="var(--coin-ink)" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>
            <p className="empty-title">연봉이나 월급을 넣으면 바로 계산해요</p>
            <p className="sub">예를 들어 연봉 4,000만 원이면</p>
            <Button size="medium" variant="weak" onClick={() => setS((d) => ({ ...d, mode: 'year', amount: 40_000_000 }))}>
              연봉 4,000만 원으로 보기
            </Button>
          </div>
        ) : (
          <section className="result" aria-live="polite" aria-label="계산 결과">
            <p className="kicker">한 달 실수령액</p>
            <p className="big-num">{won(r.net)}</p>
            <p className="sub">
              <span>연 환산 {manwon(r.annualNet)}</span>
              <span>세전 월급 {manwon(r.gross)}</span>
            </p>

            <div className="bar" role="img" aria-label={segs.map((x) => `${x.label} ${Math.round(x.percent)}%`).join(', ')}>
              {segs.map((x) => (x.amount > 0 ? <i key={x.key} className={`seg ${x.key}`} style={{ width: `${x.percent}%` }} /> : null))}
            </div>
            <ul className="legend">
              {segs.map((x) => (
                <li key={x.key}>
                  <i className={`dot ${x.key}`} aria-hidden="true" />
                  {x.label} <b>{x.percent < 1 && x.percent > 0 ? '1% 미만' : `${Math.round(x.percent)}%`}</b>
                </li>
              ))}
            </ul>

            <table className="kv breakdown">
              <tbody>
                <tr>
                  <th>
                    국민연금 <small>{pct(rates.pensionRate / 2)}</small>
                  </th>
                  <td>{won(r.pension)}</td>
                </tr>
                <tr>
                  <th>
                    건강보험 <small>{pct(rates.healthRate / 2)}</small>
                  </th>
                  <td>{won(r.health)}</td>
                </tr>
                <tr>
                  <th>
                    장기요양보험 <small>건강보험료의 {pct(rates.ltcRate / rates.healthRate, 2)}</small>
                  </th>
                  <td>{won(r.ltc)}</td>
                </tr>
                <tr>
                  <th>
                    고용보험 <small>{pct(rates.employmentRate)}</small>
                  </th>
                  <td>{won(r.employment)}</td>
                </tr>
                <tr>
                  <th>
                    소득세 <small>간이세액표{r.childCredit ? ` · 자녀 공제 −${r.childCredit.toLocaleString('ko-KR')}` : ''}</small>
                  </th>
                  <td>{won(r.incomeTax)}</td>
                </tr>
                <tr>
                  <th>
                    지방소득세 <small>소득세의 10%</small>
                  </th>
                  <td>{won(r.localTax)}</td>
                </tr>
                <tr className="sum">
                  <th>공제 합계</th>
                  <td>{won(r.deductions)}</td>
                </tr>
              </tbody>
            </table>
            {r.nonTaxable > 0 && <p className="hint">비과세 {manwon(r.nonTaxable)}은 보험료·세금 계산에서 빼고, 실수령액에는 더했어요.</p>}
            {r.taxable > 0 && r.pensionBase !== Math.floor(r.taxable / 1000) * 1000 && (
              <p className="hint">국민연금은 기준소득월액 {r.pensionBase === rates.pensionCeiling ? '상한' : '하한'} {manwon(r.pensionBase)}으로 계산했어요.</p>
            )}
          </section>
        )}

        <div className="actions">
          <Button display="block" size="large" variant="weak" onClick={() => setScreen('table')}>
            연봉별 실수령액 표 보기
          </Button>
          {has && (
            <Button display="block" size="large" onClick={share}>
              결과 공유하기
            </Button>
          )}
        </div>
        <p className="note" aria-live="polite">
          {status}
        </p>

        <details className="basis">
          <summary>계산 기준 보기</summary>
          <ul>
            <li>국민연금 {pct(rates.pensionRate, 2)}(본인 절반), 기준소득월액 {manwon(rates.pensionFloor)}~{manwon(rates.pensionCeiling)}</li>
            <li>
              건강보험 {pct(rates.healthRate, 2)}(본인 절반), 장기요양 소득의 {pct(rates.ltcRate, 4)}(본인 절반)
            </li>
            <li>고용보험 실업급여 본인 {pct(rates.employmentRate, 2)}</li>
            <li>소득세: 소득세법 시행령 [별표 2] 근로소득 간이세액표(2026.2.27 개정, 원천징수 100%), 8~20세 자녀 1명 20,830원·2명 45,830원·3명부터 1명당 33,330원 공제</li>
            <li>지방소득세: 소득세의 10%. 보험료·세금은 10원 미만 버림</li>
            <li>보험료·세금은 비과세를 뺀 월급으로 계산</li>
          </ul>
        </details>
        {disclaimer}
      </div>
    </div>
  );
}

