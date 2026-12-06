// 식구·집안일 고치기 시트. 시트마다 자기 초안(draft)을 들고 있다가 '저장하기'에서만 바깥에 알린다.
import { useState } from 'react';
import { BottomSheet, TextField } from '@toss/tds-mobile';
import { Avatar, CheckMark, Dots } from './Art';
import { WEEKDAYS } from './lib/dates';
import { ANIMALS, ANIMAL_NAME, COLORS, COLOR_HEX, COLOR_NAME, CHORE_MAX, NAME_MAX, WEIGHT_NAME, cleanName, freqLabel, type Animal, type Chore, type Color, type Freq, type FreqKind, type Member, type Weight } from './lib/model';

const cut = (s: string, max: number) => Array.from(s).slice(0, max).join('');

function DayPick({ value, onChange, single, label }: { value: number[]; onChange: (v: number[]) => void; single?: boolean; label: (d: string) => string }) {
  return (
    <div className="day-pick" role={single ? 'radiogroup' : 'group'}>
      {WEEKDAYS.map((w, i) => {
        const on = value.includes(i);
        return (
          <button
            key={w}
            type="button"
            role={single ? 'radio' : 'checkbox'}
            aria-checked={on}
            aria-label={label(w)}
            className={on ? 'on' : ''}
            onClick={() => onChange(single ? [i] : on ? value.filter((x) => x !== i) : [...value, i].sort((a, b) => a - b))}
          >
            {w}
          </button>
        );
      })}
    </div>
  );
}

function Stepper({ value, min, max, onChange, unit, label }: { value: number; min: number; max: number; onChange: (n: number) => void; unit: string; label: string }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`${label} 줄이기`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        −
      </button>
      <b aria-live="polite">
        {value}
        {unit}
      </b>
      <button type="button" aria-label={`${label} 늘리기`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        +
      </button>
    </div>
  );
}

// ── 식구 ──
export type MemberDraft = Omit<Member, 'id'>;

export function MemberSheet({
  open,
  member,
  fallback,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  member: Member | null;
  fallback: { animal: Animal; color: Color };
  canDelete: boolean;
  onClose: () => void;
  onSave: (d: MemberDraft) => void;
  onDelete: () => void;
}) {
  const [d, setD] = useState<MemberDraft>(() => (member ? { name: member.name, animal: member.animal, color: member.color, off: member.off } : { name: '', ...fallback, off: [] }));
  const name = cleanName(d.name, NAME_MAX);
  const isNew = !member;
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      header={<BottomSheet.Header>{isNew ? '식구 더하기' : `${member.name} 고치기`}</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={!name} onClick={() => onSave({ ...d, name })}>
          {isNew ? '식구 더하기' : '저장하기'}
        </BottomSheet.CTA>
      }
    >
      <div className="sheet editor">
        <TextField variant="box" label={`이름 (${NAME_MAX}자까지)`} labelOption="sustain" value={d.name} placeholder="예: 엄마, 민지" onChange={(e) => setD({ ...d, name: cut(e.target.value, NAME_MAX) })} />
        <p className="field-label" id="animal-label">
          얼굴
        </p>
        <div className="animal-pick" role="radiogroup" aria-labelledby="animal-label">
          {ANIMALS.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={d.animal === a} aria-label={ANIMAL_NAME[a]} className={d.animal === a ? 'on' : ''} onClick={() => setD({ ...d, animal: a })}>
              <Avatar animal={a} color={d.color} size={44} />
            </button>
          ))}
        </div>
        <p className="field-label" id="color-label">
          색
        </p>
        <div className="color-pick" role="radiogroup" aria-labelledby="color-label">
          {COLORS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={d.color === c} aria-label={COLOR_NAME[c]} className={d.color === c ? 'on' : ''} style={{ background: COLOR_HEX[c] }} onClick={() => setD({ ...d, color: c })}>
              {d.color === c && <CheckMark />}
            </button>
          ))}
        </div>
        <p className="field-label">집안일을 못 하는 요일</p>
        <DayPick value={d.off} onChange={(off) => setD({ ...d, off })} label={(w) => `${w}요일 쉬어요`} />
        <p className="hint">{d.off.length === 7 ? '매일 쉬면 이 식구에게는 맡기지 않아요. 모두 쉬는 날만 예외예요.' : d.off.length ? `${d.off.map((i) => WEEKDAYS[i]).join('·')}요일에는 맡기지 않아요.` : '야근·학원처럼 못 하는 요일을 고르면 그날은 맡기지 않아요.'}</p>
        {!isNew && canDelete && (
          <button type="button" className="text-btn danger" onClick={onDelete}>
            이 식구 빼기
          </button>
        )}
        {!isNew && !canDelete && <p className="hint">당번표는 2명부터라 더 뺄 수 없어요.</p>}
      </div>
    </BottomSheet>
  );
}

// ── 집안일 ──
type ChoreDraft = { name: string; kind: FreqKind; times: number; days: number[]; bday: number; date: number; weight: Weight };

const SUGGEST: [string, Weight][] = [
  ['설거지', 2],
  ['빨래 돌리기', 2],
  ['빨래 개기', 1],
  ['청소기 돌리기', 2],
  ['분리수거', 2],
  ['음식물 쓰레기', 1],
  ['화장실 청소', 3],
  ['장보기', 2],
  ['반려동물 밥', 1],
  ['이불 빨래', 3],
];

// TDS 세그먼트는 5칸이면 좁은 화면에서 글자가 세로로 꺾여서, 줄바꿈되는 버튼 묶음으로 만든다
const KINDS: [FreqKind, string][] = [
  ['daily', '매일'],
  ['weekly', '주 n회'],
  ['days', '요일 지정'],
  ['biweekly', '격주'],
  ['monthly', '매월'],
];

const WEIGHT_HINT: Record<Weight, string> = { 1: '5분 안팎', 2: '15~30분', 3: '30분 넘게' };

function toDraft(c: Chore | null): ChoreDraft {
  const d: ChoreDraft = { name: c?.name ?? '', kind: c?.freq.kind ?? 'daily', times: 2, days: [5], bday: 6, date: 1, weight: c?.weight ?? 2 };
  const f = c?.freq;
  if (f?.kind === 'weekly') d.times = f.times;
  if (f?.kind === 'days') d.days = f.days;
  if (f?.kind === 'biweekly') d.bday = f.day;
  if (f?.kind === 'monthly') d.date = f.date;
  return d;
}

function draftFreq(d: ChoreDraft, prev: Freq | undefined, weekStart: string): Freq {
  switch (d.kind) {
    case 'daily':
      return { kind: 'daily' };
    case 'weekly':
      return { kind: 'weekly', times: d.times };
    case 'days':
      return d.days.length === 7 ? { kind: 'daily' } : { kind: 'days', days: d.days };
    case 'biweekly':
      // 이미 격주였다면 기준 주를 그대로(짝·홀 주가 갑자기 바뀌지 않게), 처음이면 이번 주부터
      return { kind: 'biweekly', day: d.bday, anchor: prev?.kind === 'biweekly' ? prev.anchor : weekStart };
    case 'monthly':
      return { kind: 'monthly', date: d.date };
  }
}

export function ChoreSheet({
  open,
  chore,
  weekStart,
  onClose,
  onSave,
  onDelete,
}: {
  open: boolean;
  chore: Chore | null;
  weekStart: string;
  onClose: () => void;
  onSave: (c: Omit<Chore, 'id'>) => void;
  onDelete: () => void;
}) {
  const [d, setD] = useState<ChoreDraft>(() => toDraft(chore));
  const name = cleanName(d.name, CHORE_MAX);
  const ok = !!name && (d.kind !== 'days' || d.days.length > 0);
  const isNew = !chore;
  const freq = draftFreq(d, chore?.freq, weekStart);
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      header={<BottomSheet.Header>{isNew ? '집안일 더하기' : `${chore.name} 고치기`}</BottomSheet.Header>}
      cta={
        <BottomSheet.CTA disabled={!ok} onClick={() => onSave({ name, weight: d.weight, freq })}>
          {isNew ? '집안일 더하기' : '저장하기'}
        </BottomSheet.CTA>
      }
    >
      <div className="sheet editor">
        <TextField variant="box" label={`이름 (${CHORE_MAX}자까지)`} labelOption="sustain" value={d.name} placeholder="예: 설거지" onChange={(e) => setD({ ...d, name: cut(e.target.value, CHORE_MAX) })} />
        {isNew && (
          <div className="suggest" aria-label="자주 하는 집안일">
            {SUGGEST.map(([s, w]) => (
              <button key={s} type="button" className={`chip-btn ${d.name === s ? 'on' : ''}`} aria-pressed={d.name === s} onClick={() => setD({ ...d, name: s, weight: w })}>
                {s}
              </button>
            ))}
          </div>
        )}
        <p className="field-label">얼마나 자주</p>
        <div className="kind-pick" role="radiogroup" aria-label="얼마나 자주">
          {KINDS.map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={d.kind === k} className={d.kind === k ? 'on' : ''} onClick={() => setD({ ...d, kind: k })}>
              {label}
            </button>
          ))}
        </div>
        {d.kind === 'weekly' && <Stepper value={d.times} min={1} max={6} unit="회" label="한 주에 몇 번" onChange={(times) => setD({ ...d, times })} />}
        {d.kind === 'days' && <DayPick value={d.days} onChange={(days) => setD({ ...d, days })} label={(w) => `${w}요일에 해요`} />}
        {d.kind === 'biweekly' && <DayPick single value={[d.bday]} onChange={([bday]) => setD({ ...d, bday })} label={(w) => `${w}요일`} />}
        {d.kind === 'monthly' && <Stepper value={d.date} min={1} max={31} unit="일" label="매월 며칠" onChange={(date) => setD({ ...d, date })} />}
        <p className="hint freq-sum" aria-live="polite">
          {d.kind === 'days' && !d.days.length
            ? '요일을 하나 이상 골라 주세요.'
            : d.kind === 'weekly'
              ? `${freqLabel(freq)} — 요일은 한 주에 고르게 펼쳐요.`
              : d.kind === 'biweekly'
                ? `${freqLabel(freq)} — ${chore?.freq.kind === 'biweekly' ? '지금 순서대로 이어가요.' : '이번 주부터 시작해요.'}`
                : d.kind === 'monthly' && d.date >= 29
                  ? `${freqLabel(freq)} — 그 날이 없는 달은 마지막 날에 해요.`
                  : freqLabel(freq)}
        </p>
        <p className="field-label" id="weight-label">
          얼마나 힘든 일인가요?
        </p>
        <div className="weight-pick" role="radiogroup" aria-labelledby="weight-label">
          {([1, 2, 3] as Weight[]).map((w) => (
            <button key={w} type="button" role="radio" aria-checked={d.weight === w} className={d.weight === w ? 'on' : ''} onClick={() => setD({ ...d, weight: w })}>
              <Dots n={w} />
              <b>{WEIGHT_NAME[w]}</b>
              <span>{WEIGHT_HINT[w]}</span>
            </button>
          ))}
        </div>
        <p className="hint">힘든 일은 한 번만 해도 가벼운 일 여러 번만큼 쳐서 고르게 나눠요.</p>
        {!isNew && (
          <button type="button" className="text-btn danger" onClick={onDelete}>
            이 집안일 지우기
          </button>
        )}
      </div>
    </BottomSheet>
  );
}
