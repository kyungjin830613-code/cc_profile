// 저장 공간을 지키는 한도: 최근 90일, 최대 6000개(하루 60개 넘게 기록해도 넉넉함)
import { DAY } from './time';

export const DAYS_KEEP = 90;
export const DAYS_KEEP_MS = DAYS_KEEP * DAY;
export const MAX_ENTRIES = 6000;
