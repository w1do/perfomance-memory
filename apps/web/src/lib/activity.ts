import type { Preference } from './types';

export type BinMode = 'weeks' | 'months';
export type Bin = {
  key: string;
  label: string;
  short?: string;
  start: number;
  end: number;
  count: number;
};
export type Delta = { dir: 'up' | 'down' | 'flat'; pct: number | null; abs: number };

export const MONTHS_SHORT = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
] as const;

export const MONTHS_FULL = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
] as const;

export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;

export function monthName(month: number, full = false): string {
  const index = ((month % 12) + 12) % 12;
  return (full ? MONTHS_FULL[index] : MONTHS_SHORT[index]) ?? '';
}

const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;

const startOfWeek = (d: Date) => {
  const offset = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset);
};

const pad = (n: number) => String(n).padStart(2, '0');

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

const createdMs = (p: Preference) => new Date(p.created_at).getTime();

const countBetween = (items: Preference[], start: number, end: number) =>
  items.filter((p) => {
    const t = createdMs(p);
    return t >= start && t < end;
  }).length;

export function periodBins(
  items: Preference[],
  mode: BinMode,
  now: Date = new Date(),
  count = 12,
): Bin[] {
  const bins: Bin[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    if (mode === 'months') {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
      bins.push({
        key: monthKey(start),
        label: monthName(start.getMonth()),
        short: monthName(start.getMonth(), true).charAt(0),
        start: start.getTime(),
        end: end.getTime(),
        count: countBetween(items, start.getTime(), end.getTime()),
      });
    } else {
      const current = startOfWeek(now);
      const start = new Date(current.getFullYear(), current.getMonth(), current.getDate() - i * 7);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
      bins.push({
        key: dayKey(start),
        label: `${pad(start.getDate())}.${pad(start.getMonth() + 1)}`,
        start: start.getTime(),
        end: end.getTime(),
        count: countBetween(items, start.getTime(), end.getTime()),
      });
    }
  }
  return bins;
}

export function niceMax(max: number): number {
  return Math.max(4, Math.ceil(max / 4) * 4);
}

export function yTicks(max: number): number[] {
  const step = max / 4;
  return [max, step * 3, step * 2, step, 0].map((v) => Math.round(v));
}

export function deltaOf(cur: number, prev: number): Delta {
  const abs = cur - prev;
  if (abs === 0) return { dir: 'flat', pct: 0, abs: 0 };
  const pct = prev > 0 ? Math.round((abs / prev) * 100) : null;
  return { dir: abs > 0 ? 'up' : 'down', pct, abs };
}

export function deltaLabel(d: Delta): string {
  if (d.dir === 'flat') return '0';
  const arrow = d.dir === 'up' ? '▲' : '▼';
  if (d.pct !== null && d.pct !== 0) return `${arrow} ${d.pct > 0 ? '+' : ''}${d.pct}%`;
  return `${arrow} ${d.abs > 0 ? '+' : ''}${d.abs}`;
}

export function scoreOf(likes: number, dislikes: number): number {
  const active = likes + dislikes;
  if (active <= 0) return 0;
  return Math.round((likes / active) * 100);
}

export function dayCounts(items: Preference[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const p of items) {
    const key = dayKey(new Date(p.created_at));
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

export function calendarMonth(year: number, month: number) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const blanksBefore = (first.getDay() + 6) % 7;
  const days = Array.from({ length: last.getDate() }, (_, i) => new Date(year, month, i + 1));
  const blanksAfter = (7 - ((blanksBefore + days.length) % 7)) % 7;
  return { days, blanksBefore, blanksAfter };
}

export function relativeDay(iso: string, now: Date = new Date()): string {
  const diff = Math.max(0, dayNumber(now) - dayNumber(new Date(iso)));
  if (diff === 0) return 'сегодня';
  if (diff === 1) return 'вчера';
  if (diff < 7) return `${diff} дн. назад`;
  if (diff < 30) return `${Math.floor(diff / 7)} нед. назад`;
  if (diff < 365) return `${Math.floor(diff / 30)} мес. назад`;
  return `${Math.floor(diff / 365)} г. назад`;
}

export function shortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}
