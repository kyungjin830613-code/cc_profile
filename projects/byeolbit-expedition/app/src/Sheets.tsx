// 아래에서 올라오는 창들: 강화, 오늘의 임무, 출석, 귀환, 요정 도감
import type { ReactNode } from 'react';
import { PRESTIGE_MIN_STAGE, UPGRADES, dustAtkMult, dustCoinMult, prestigeGain, type UpgradeId } from './lib/balance';
import {
  ATTEND_DAYS,
  QUESTS,
  QUEST_BONUS_DUST,
  attendReward,
  canAttend,
  canClaimBonus,
  canClaimQuest,
  msToKstMidnight,
  nextAttendDay,
  questProgress,
  questReward,
} from './lib/daily';
import { fmt, fmtDuration } from './lib/format';
import { upgradeCost, upgradeMaxed, type GameState } from './lib/game';
import { UNITS } from './lib/units';
import { CandyIcon, DustIcon, SilhouetteSprite, UnitSprite } from './Sprites';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="dim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="close" aria-label="닫기" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

function Cost({ n }: { n: number }) {
  return (
    <span className="cost">
      <CandyIcon size={16} />
      {fmt(n)}
    </span>
  );
}

export function UpgradeSheet({ s, onBuy }: { s: GameState; onBuy: (id: UpgradeId) => void }) {
  return (
    <ul className="list">
      {UPGRADES.map((u) => {
        const lvl = s.upg[u.id];
        const maxed = upgradeMaxed(s, u.id);
        const cost = upgradeCost(s, u.id);
        const can = !maxed && s.coins >= cost;
        return (
          <li key={u.id} className="row">
            <div className="row-main">
              <div className="row-title">
                {u.name} <span className="lv">Lv.{lvl}</span>
              </div>
              <div className="row-sub">{maxed ? u.desc(lvl) : `${u.desc(lvl)} → ${u.desc(lvl + 1).replace(/^.*?(×|\+|\d단계)/, '$1')}`}</div>
            </div>
            <button type="button" className={`buy${can ? '' : ' off'}`} data-testid={`buy-${u.id}`} disabled={maxed} onClick={() => onBuy(u.id)}>
              {maxed ? '최고' : <Cost n={cost} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function QuestSheet({ s, now, onClaim, onBonus }: { s: GameState; now: number; onClaim: (i: number) => void; onBonus: () => void }) {
  return (
    <>
      <p className="hint">서울 자정에 새 임무가 와요 · {fmtDuration(msToKstMidnight(now) / 1000)} 남음</p>
      <ul className="list">
        {QUESTS.map((q, i) => {
          const p = questProgress(s, i);
          const done = s.quests.claimed[i];
          return (
            <li key={q.key} className="row">
              <div className="row-main">
                <div className="row-title">{q.label}</div>
                <div className="bar" aria-label={`${p}/${q.target}`}>
                  <div style={{ width: `${(p / q.target) * 100}%` }} />
                </div>
                <div className="row-sub">
                  {p}/{q.target} · 보상 <Cost n={questReward(s, i)} />
                </div>
              </div>
              <button type="button" className={`buy${canClaimQuest(s, i) ? '' : ' off'}`} disabled={done || !canClaimQuest(s, i)} onClick={() => onClaim(i)}>
                {done ? '받음' : '받기'}
              </button>
            </li>
          );
        })}
        <li className="row bonus">
          <div className="row-main">
            <div className="row-title">세 임무 모두 받기</div>
            <div className="row-sub">
              보너스 <DustIcon size={15} /> 별가루 {QUEST_BONUS_DUST}개
            </div>
          </div>
          <button type="button" className={`buy${canClaimBonus(s) ? '' : ' off'}`} disabled={s.quests.bonus || !canClaimBonus(s)} onClick={onBonus}>
            {s.quests.bonus ? '받음' : '받기'}
          </button>
        </li>
      </ul>
    </>
  );
}

export function AttendSheet({ s, now, onAttend }: { s: GameState; now: number; onAttend: () => void }) {
  const can = canAttend(s, now);
  const next = nextAttendDay(s, now);
  const stamped = can ? next - 1 : s.attendance.streak;
  return (
    <>
      <p className="hint">7일 연속으로 오면 7일째에 별가루를 드려요. 하루 빠지면 1일째부터.</p>
      <div className="attend">
        {Array.from({ length: ATTEND_DAYS }, (_, i) => {
          const d = i + 1;
          const r = attendReward(s, d);
          const today = can && d === next;
          return (
            <div key={d} className={`day${d <= stamped ? ' stamped' : ''}${today ? ' today' : ''}${d === ATTEND_DAYS ? ' big' : ''}`}>
              <span className="day-n">{d}일째</span>
              <span className="day-r">
                <CandyIcon size={14} />
                {fmt(r.coins)}
              </span>
              {r.dust > 0 && (
                <span className="day-r">
                  <DustIcon size={14} />+{r.dust}
                </span>
              )}
              {d <= stamped && <span className="stamp" aria-label="출석함" />}
            </div>
          );
        })}
      </div>
      <button type="button" className="primary" disabled={!can} onClick={onAttend}>
        {can ? `오늘 출석하기 (${next}일째)` : '오늘은 출석했어요 · 내일 또 만나요'}
      </button>
    </>
  );
}

export function PrestigeSheet({ s, onPrestige }: { s: GameState; onPrestige: () => void }) {
  const gain = prestigeGain(s.runBest);
  const nextAt = s.runBest < PRESTIGE_MIN_STAGE ? PRESTIGE_MIN_STAGE : 20 + (gain + 1) * 5;
  return (
    <>
      <div className="prestige-card">
        <p>
          원정대를 별빛 마을로 <b>귀환</b>시키면 스테이지·요정·강화·별사탕이 처음으로 돌아가는 대신 <b>별가루</b>를 받아요.
        </p>
        <p>
          별가루 1개마다 별빛 <b>+25%</b>, 별사탕 <b>+10%</b>가 영원히 붙어요.
        </p>
      </div>
      <dl className="stats">
        <div>
          <dt>지금 가진 별가루</dt>
          <dd>
            <DustIcon size={16} /> {s.dust}개 (별빛 ×{dustAtkMult(s.dust).toFixed(2)} · 별사탕 ×{dustCoinMult(s.dust).toFixed(1)})
          </dd>
        </div>
        <div>
          <dt>이번 원정 최고</dt>
          <dd>스테이지 {s.runBest}</dd>
        </div>
        <div>
          <dt>지금 귀환하면</dt>
          <dd data-testid="prestige-gain">별가루 +{gain}개</dd>
        </div>
        <div>
          <dt>다음 별가루</dt>
          <dd>스테이지 {nextAt}에서 +{Math.max(1, gain + 1)}개</dd>
        </div>
      </dl>
      <button type="button" className="primary" disabled={gain <= 0} onClick={onPrestige}>
        {gain > 0 ? `귀환하기 (별가루 +${gain})` : `스테이지 ${PRESTIGE_MIN_STAGE}부터 귀환할 수 있어요`}
      </button>
    </>
  );
}

export function CodexSheet({ s }: { s: GameState }) {
  return (
    <>
      <p className="hint">
        만난 요정 {s.maxTier}/{UNITS.length}
      </p>
      <div className="codex">
        {UNITS.map((u) => {
          const seen = u.tier <= s.maxTier;
          return (
            <div key={u.tier} className={`codex-item${seen ? '' : ' locked'}`}>
              {seen ? <UnitSprite tier={u.tier} size={48} /> : <SilhouetteSprite size={48} />}
              <b>
                {u.tier}. {seen ? u.name : '???'}
              </b>
              <span>{seen ? u.line : '합쳐서 만나 보세요'}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}
