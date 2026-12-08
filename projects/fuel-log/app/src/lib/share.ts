// 공유 글(달 요약)과 기록 내보내기(CSV 모양 글). 사용자가 넣은 값과 그 계산만 담는다.
import { monthName, shiftMonth } from './dates';
import { FUEL_INFO, analyze, monthly, sorted, stats, unitOf, type Entry } from './fuel';
import { commas, eff1, perKmWon, qty2, roundTo, won } from './num';
import type { Car } from './store';

export const APP_TITLE = '주유 연비 기록';
export const DISCLAIMER = '직접 입력한 기록으로 계산했어요.';

/** 이번 달(또는 고른 달) 요약 글 */
export function monthSummary(car: Car, entries: Entry[], key: string, thisYear: number, link = ''): string {
  const unit = unitOf(car.fuel);
  const [cur, prev] = [monthly(entries, key, 1)[0], monthly(entries, shiftMonth(key, -1), 1)[0]];
  const st = stats(analyze(entries).segs, unit);
  const lines = [`[${car.name}] ${monthName(key, thisYear)} 주유 기록`];
  if (cur.fills) lines.push(`주유 ${cur.fills}번 · ${qty2(cur.qty)}${unit} · ${won(cur.cost)}`);
  else lines.push('이달 주유 기록이 없어요');
  if (prev.fills || cur.fills) {
    const diff = cur.cost - prev.cost;
    const pm = monthName(shiftMonth(key, -1), thisYear);
    lines.push(diff === 0 ? `${pm}과 같아요` : `${pm}(${won(prev.cost)})보다 ${won(Math.abs(diff))} ${diff > 0 ? '더 썼어요' : '덜 썼어요'}`);
  }
  if (st.avg !== null) {
    lines.push(`평균 연비 ${eff1(st.avg)}km/${unit} · 1km당 ${perKmWon(st.perKm ?? 0)}`);
    if (st.recent) lines.push(`최근 연비 ${eff1(st.recent.eff)}km/${unit}`);
  }
  lines.push('', DISCLAIMER, `— ${APP_TITLE}`);
  if (link) lines.push(link);
  return lines.join('\n');
}

/** CSV 칸: 쉼표·따옴표·줄바꿈은 따옴표로 감싸고, 표 계산식으로 읽히지 않게 = + - @ 로 시작하면 앞에 ' */
export function csvCell(s: string): string {
  let v = s;
  if (/^[=+\-@]/.test(v)) v = `'${v}`;
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export const CSV_HEAD = '날짜,차,누적 주행거리(km),지난 주유 후(km),주유량,단위,금액(원),단가(원),가득,연료,구간 연비,메모';

/** 차 한 대의 기록을 표 프로그램에 붙여 넣을 수 있는 글로 */
export function exportCsv(car: Car, entries: Entry[]): string {
  const rows = analyze(entries).rows;
  const effOf = new Map(rows.filter((r) => r.seg).map((r) => [r.e.id, r.seg!.eff]));
  const lines = [CSV_HEAD];
  for (const e of sorted(entries)) {
    const u = unitOf(e.fuel);
    lines.push(
      [
        e.date,
        csvCell(car.name),
        e.odo !== null ? String(e.odo) : '',
        e.trip !== null ? String(e.trip) : '',
        String(roundTo(e.qty, 2)),
        u,
        String(Math.round(e.cost)),
        String(roundTo(e.unit, 1)),
        e.full ? '가득' : '부분',
        FUEL_INFO[e.fuel].name,
        effOf.has(e.id) ? `${roundTo(effOf.get(e.id)!, 1)}km/${u}` : '',
        csvCell(e.memo),
      ].join(','),
    );
  }
  return lines.join('\n');
}

export const countText = (n: number) => `${commas(n)}개`;
