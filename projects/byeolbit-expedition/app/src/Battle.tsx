// 위쪽 전투 화면: 별 요정 원정대(가장 높은 5명)가 먹구름에 별빛을 쏜다. 그림·움직임은 보기용이고 계산은 lib/game.ts가 한다.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BOSS_TIME, ENEMIES_PER_STAGE, enemyHp as maxHp, isBossStage } from './lib/balance';
import { fmt } from './lib/format';
import { partyPower, type GameState } from './lib/game';
import { enemyInfo, unitInfo } from './lib/units';
import { CandyIcon, CloudSprite, UnitSprite } from './Sprites';

const SLOTS = [
  { x: 34, y: 60 },
  { x: 21, y: 44 },
  { x: 21, y: 76 },
  { x: 8, y: 56 },
  { x: 8, y: 84 },
];
const TARGET = { x: 72, y: 52 };

export interface Float {
  id: number;
  text: string;
}

interface Props {
  s: GameState;
  running: boolean;
  floats: Float[];
  killKey: number;
  reducedMotion: boolean;
  onChallenge: () => void;
}

export function Battle({ s, running, floats, killKey, reducedMotion, onChallenge }: Props) {
  const party = s.grid.filter((t) => t > 0).sort((a, b) => b - a).slice(0, SLOTS.length);
  const boss = isBossStage(s.stage);
  const info = enemyInfo(s.stage);
  const hp = Math.max(0, s.enemyHp / maxHp(s.stage));
  const [bolts, setBolts] = useState<{ id: number; slot: number; color: string }[]>([]);
  const seq = useRef(0);
  const partyKey = party.join(',');

  useEffect(() => {
    if (!running || reducedMotion || partyKey === '') return;
    const tiers = partyKey.split(',').map(Number);
    const id = setInterval(() => {
      const slot = Math.floor(Math.random() * tiers.length);
      const b = { id: ++seq.current, slot, color: unitInfo(tiers[slot]).deep };
      setBolts((prev) => [...prev.slice(-7), b]);
    }, 200);
    return () => clearInterval(id);
  }, [running, reducedMotion, partyKey]);

  const enemyName = `${boss ? '큰 ' : ''}${info.name}`;
  return (
    <section className={`battle${boss ? ' is-boss' : ''}`} aria-label="전투">
      <div className="sky-stars" aria-hidden="true" />
      <div className="hill" aria-hidden="true" />
      <div className="stage-badge">
        <strong data-testid="stage">스테이지 {s.stage}</strong>
        {boss ? (
          <span className="boss-label">큰 먹구름!</span>
        ) : (
          <span className="dots" aria-label={`${s.killsInStage}/${ENEMIES_PER_STAGE}`}>
            {Array.from({ length: ENEMIES_PER_STAGE }, (_, i) => (
              <i key={i} className={i < s.killsInStage ? 'on' : ''} />
            ))}
          </span>
        )}
        {s.farming && <span className="farm-label">반복 중</span>}
      </div>
      {boss && (
        <div className="boss-timer" aria-label={`남은 시간 ${Math.ceil(s.bossLeft)}초`}>
          <div className={`boss-timer-fill${s.bossLeft < 10 ? ' low' : ''}`} style={{ width: `${(s.bossLeft / BOSS_TIME) * 100}%` }} />
          <span>{Math.ceil(s.bossLeft)}초</span>
        </div>
      )}
      {party.map((t, i) => (
        <div key={i} className="party-unit" style={{ left: `${SLOTS[i].x}%`, top: `${SLOTS[i].y}%`, animationDelay: `${i * -0.37}s` }}>
          <UnitSprite tier={t} size={i === 0 ? 64 : 50} />
        </div>
      ))}
      {bolts.map((b) => (
        <span
          key={b.id}
          className="bolt"
          style={
            {
              '--x0': `${SLOTS[b.slot]?.x ?? 20}%`,
              '--y0': `${SLOTS[b.slot]?.y ?? 50}%`,
              '--x1': `${TARGET.x}%`,
              '--y1': `${TARGET.y}%`,
              background: b.color,
            } as CSSProperties
          }
          onAnimationEnd={() => setBolts((prev) => prev.filter((x) => x.id !== b.id))}
        />
      ))}
      <div className="enemy" style={{ left: `${TARGET.x}%`, top: `${TARGET.y}%` }}>
        <div className="enemy-hp" aria-label={`${enemyName} 남은 단단함 ${Math.round(hp * 100)}%`}>
          <div style={{ width: `${hp * 100}%` }} />
        </div>
        <div key={killKey} className={`enemy-body${s.spawnWait > 0 ? ' spawning' : ''}`}>
          <CloudSprite info={info} boss={boss} size={boss ? 128 : 96} />
        </div>
        <div className="enemy-name">{enemyName}</div>
        {killKey > 0 && !reducedMotion && <div key={`p${killKey}`} className="pop" aria-hidden="true" />}
      </div>
      <div className="floats" aria-hidden="true">
        {floats.map((f) => (
          <span key={f.id} className="float" style={{ left: `${(f.id % 3) * 22 - 22}px` }}>
            <CandyIcon size={14} />+{f.text}
          </span>
        ))}
      </div>
      {s.farming && (
        <div className="farm-bar">
          <span>세지면 다시 도전해요</span>
          <button type="button" className="challenge" onClick={onChallenge}>
            보스 도전
          </button>
        </div>
      )}
      <div className="power" aria-label="원정대 세기">
        별빛 <b>{fmt(partyPower(s))}</b>/초
      </div>
    </section>
  );
}

