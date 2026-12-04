// 백업·옮기기: 장부를 글(JSON)이나 표(CSV)로 내보내고, 다시 불러온다.
// 서버 없이 기기 안에서만 처리한다. 불러올 때는 깨진 줄을 건너뛰고, 이미 있는 기록은 겹치지 않게 합친다.
import { EVENT_NAME, RELATION_NAME, cleanName, normName, validEntry, type Direction, type Entry, type EventType, type Relation } from './ledger';

export const BACKUP_APP = 'gyeongjo-memo';
export const BACKUP_VERSION = 2;
/** 한 번에 불러올 수 있는 최대 기록 수(기기 저장 공간 보호) */
export const MAX_ENTRIES = 5000;

export function toBackupJson(entries: Entry[], now = new Date()): string {
  return JSON.stringify({ app: BACKUP_APP, v: BACKUP_VERSION, exportedAt: now.toISOString(), entries });
}

const DIR_NAME: Record<Direction, string> = { received: '받음', gave: '드림' };
const CSV_HEAD = ['날짜', '구분', '이름', '금액(원)', '경조사', '관계', '메모'];

function csvCell(v: string): string {
  // 표 프로그램이 수식으로 읽지 않게 = + - @ 로 시작하면 앞에 ' 를 붙인다
  let s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** 표 프로그램(엑셀·구글 시트)에서 열 수 있는 CSV. 맨 앞 BOM은 한글 깨짐 방지 */
export function toCsv(entries: Entry[]): string {
  const rows = [...entries]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => [e.date, DIR_NAME[e.direction], e.name, String(e.amount), EVENT_NAME[e.event], RELATION_NAME[e.relation], e.memo].map(csvCell).join(','));
  return '﻿' + [CSV_HEAD.join(','), ...rows].join('\r\n');
}

/** CSV 한 덩어리를 줄·칸으로 나눈다(따옴표 안의 쉼표·줄바꿈 처리) */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

const byLabel = <T extends string>(names: Record<T, string>, label: string): T | undefined => {
  const l = label.trim();
  return (Object.keys(names) as T[]).find((k) => names[k] === l || k === l);
};
const DIR_ALIAS: Record<string, Direction> = { 받음: 'received', 받았어요: 'received', received: 'received', 드림: 'gave', 냄: 'gave', 드렸어요: 'gave', 냈어요: 'gave', gave: 'gave' };

let seq = 0;
const importId = () => `i${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function fromCsv(text: string): { entries: Entry[]; bad: number } | null {
  const rows = parseCsvRows(text.replace(/^﻿/, ''));
  if (!rows.length) return null;
  const head = rows[0].map((h) => h.trim());
  const col = (name: string) => head.indexOf(name);
  const ix = { date: col('날짜'), dir: col('구분'), name: col('이름'), amount: col('금액(원)'), event: col('경조사'), relation: col('관계'), memo: col('메모') };
  if (ix.date < 0 || ix.dir < 0 || ix.name < 0 || ix.amount < 0) return null;
  const entries: Entry[] = [];
  let bad = 0;
  for (const r of rows.slice(1)) {
    const get = (i: number) => (i >= 0 && i < r.length ? r[i] : '').replace(/^'(?=[=+\-@])/, '');
    const e = {
      id: importId(),
      name: cleanName(get(ix.name)),
      direction: DIR_ALIAS[get(ix.dir).trim()],
      amount: Number(get(ix.amount).replace(/[,원\s]/g, '')),
      event: byLabel<EventType>(EVENT_NAME, get(ix.event)) ?? 'other',
      relation: byLabel<Relation>(RELATION_NAME, get(ix.relation)) ?? 'acquaintance',
      date: get(ix.date).trim().replace(/[./]/g, '-'),
      memo: get(ix.memo).slice(0, 100),
    };
    if (validEntry(e)) entries.push(e);
    else bad++;
  }
  return { entries, bad };
}

function fromJson(text: string): { entries: Entry[]; bad: number } | null {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  const list = Array.isArray(v) ? v : v && typeof v === 'object' && Array.isArray((v as { entries?: unknown }).entries) ? (v as { entries: unknown[] }).entries : null;
  if (!list) return null;
  const entries: Entry[] = [];
  let bad = 0;
  for (const x of list) {
    if (validEntry(x)) entries.push({ ...x, name: cleanName(x.name) });
    else bad++;
  }
  return { entries, bad };
}

export type ParseResult = { ok: true; entries: Entry[]; bad: number } | { ok: false; reason: string };

/** 붙여 넣은 글이나 파일 내용을 읽는다(JSON 백업 또는 이 앱의 CSV) */
export function parseBackup(text: string): ParseResult {
  const t = (text ?? '').trim();
  if (!t) return { ok: false, reason: '불러올 내용이 비어 있어요.' };
  if (t.length > 3_000_000) return { ok: false, reason: '내용이 너무 길어요.' };
  const r = fromJson(t) ?? fromCsv(t);
  if (!r) return { ok: false, reason: '이 앱의 백업 형식이 아니에요. 백업 글 전체를 그대로 붙여 넣어 주세요.' };
  if (!r.entries.length) return { ok: false, reason: `읽을 수 있는 기록이 없어요.${r.bad ? ` (읽지 못한 줄 ${r.bad}개)` : ''}` };
  if (r.entries.length > MAX_ENTRIES) return { ok: false, reason: `한 번에 ${MAX_ENTRIES.toLocaleString('ko-KR')}건까지 불러올 수 있어요.` };
  return { ok: true, entries: r.entries, bad: r.bad };
}

/** 같은 기록인지: id가 같거나, 이름·날짜·금액·구분·경조사가 모두 같으면 */
const sig = (e: Entry) => [normName(e.name), e.date, e.amount, e.direction, e.event].join('|');

/** 지금 장부에 불러온 기록을 합친다. 겹치는 기록은 건너뛴다. */
export function mergeEntries(current: Entry[], incoming: Entry[]): { entries: Entry[]; added: number; skipped: number } {
  const ids = new Set(current.map((e) => e.id));
  const sigs = new Set(current.map(sig));
  const add: Entry[] = [];
  let skipped = 0;
  for (const e of incoming) {
    const s = sig(e);
    if (ids.has(e.id) || sigs.has(s)) {
      skipped++;
      continue;
    }
    ids.add(e.id);
    sigs.add(s);
    add.push(e);
  }
  return { entries: [...add, ...current], added: add.length, skipped };
}
